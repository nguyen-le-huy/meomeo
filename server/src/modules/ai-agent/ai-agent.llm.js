import OpenAI from "openai";
import { config } from "../../config/env.js";
import { createHttpError } from "../../utils/createHttpError.js";

const clientCache = new Map();

function getProviderClient(provider) {
  if (clientCache.has(provider)) return clientCache.get(provider);

  if (provider === "deepseek") {
    if (!config.deepSeek.apiKey) return null;
    const client = new OpenAI({
      apiKey: config.deepSeek.apiKey,
      baseURL: config.deepSeek.baseUrl || "https://api.deepseek.com",
      timeout: 90000,
      maxRetries: 1,
    });
    clientCache.set(provider, client);
    return client;
  }

  if (provider === "openai") {
    if (!config.openAi.apiKey) return null;
    const client = new OpenAI({
      apiKey: config.openAi.apiKey,
      timeout: 90000,
      maxRetries: 1,
    });
    clientCache.set(provider, client);
    return client;
  }

  return null;
}

function buildCandidates(requestedProvider = "auto") {
  const deepSeekModels = [
    ...new Set(
      [
        config.deepSeek.readingAiModel,
        config.openAi.translationModel?.startsWith("deepseek") ? config.openAi.translationModel : null,
        "deepseek-chat",
      ].filter(Boolean),
    ),
  ];
  const openAiModels = [
    ...new Set([config.openAi.readingAiModel, config.openAi.dictionaryModel, "gpt-4o-mini"].filter(Boolean)),
  ];

  const candidates = [];

  const pushDeepSeek = () => {
    const client = getProviderClient("deepseek");
    if (!client) return;
    for (const model of deepSeekModels) {
      candidates.push({ provider: "deepseek", model, client });
    }
  };

  const pushOpenAi = () => {
    const client = getProviderClient("openai");
    if (!client) return;
    for (const model of openAiModels) {
      candidates.push({ provider: "openai", model, client });
    }
  };

  if (requestedProvider === "deepseek") {
    pushDeepSeek();
  } else if (requestedProvider === "openai") {
    pushOpenAi();
  } else {
    pushDeepSeek();
    pushOpenAi();
  }

  return candidates;
}

function extractJsonObject(rawText) {
  const cleaned = String(rawText || "")
    .replace(/```(?:json)?\s*([\s\S]*?)```/gi, "$1")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Malformed JSON output from AI");
  }
}

export async function callAiJson({ messages, schema, provider = "auto", temperature = 0.3, maxTokens }) {
  const candidates = buildCandidates(provider);
  if (!candidates.length) {
    throw createHttpError(
      503,
      "Chưa cấu hình API key cho AI (OPENAI_API_KEY hoặc DEEPSEEK_API_KEY).",
    );
  }

  let lastError = null;

  for (const candidate of candidates) {
    try {
      const request = {
        model: candidate.model,
        messages,
        response_format: { type: "json_object" },
      };

      if (candidate.provider === "deepseek") {
        request.temperature = temperature;
        if (maxTokens) request.max_tokens = maxTokens;
        if (candidate.model !== "deepseek-reasoner") {
          request.thinking = { type: "disabled" };
        }
      } else if (!candidate.model.startsWith("gpt-5")) {
        request.temperature = temperature;
        if (maxTokens) request.max_tokens = maxTokens;
      }

      let parsedJson;
      let lastParseError = null;
      // Retry the same candidate once on empty/truncated/malformed JSON output.
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          const completion = await candidate.client.chat.completions.create(request);
          const choice = completion.choices?.[0];
          const content = choice?.message?.content;
          if (!content) throw new Error("Empty completion response");
          if (choice.finish_reason === "length") {
            throw new Error("AI output truncated (max_tokens reached)");
          }
          parsedJson = extractJsonObject(content);
          lastParseError = null;
          break;
        } catch (err) {
          lastParseError = err;
          if (err?.status) break; // API/network errors: move on to next candidate
        }
      }
      if (lastParseError) throw lastParseError;
      if (schema) {
        const validated = schema.safeParse(parsedJson);
        if (!validated.success) {
          console.warn(
            `[AI Agent][${candidate.provider}:${candidate.model}] Schema mismatch:`,
            JSON.stringify(validated.error.flatten()),
          );
          throw new Error("AI response did not match expected schema");
        }
        return {
          data: validated.data,
          provider: candidate.provider,
          model: candidate.model,
        };
      }

      return {
        data: parsedJson,
        provider: candidate.provider,
        model: candidate.model,
      };
    } catch (error) {
      lastError = error;
      console.warn(
        `[AI Agent] Candidate ${candidate.provider}:${candidate.model} failed:`,
        error?.message || error,
      );
    }
  }

  console.error("[AI Agent] All AI candidates failed:", lastError?.message || lastError);
  throw createHttpError(
    502,
    "Không thể kết nối hoặc xử lý phản hồi từ AI. Vui lòng thử lại sau giây lát.",
  );
}
