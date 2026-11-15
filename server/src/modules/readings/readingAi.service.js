import OpenAI from "openai";
import * as cheerio from "cheerio";
import { z } from "zod";
import { config } from "../../config/env.js";
import { createHttpError } from "../../utils/createHttpError.js";

// ---------------------------------------------------------------------------
// Provider config
// ---------------------------------------------------------------------------

export const AI_PROVIDERS = {
  openai: {
    label: "OpenAI",
    model: () => process.env.OPENAI_READING_AI_MODEL || "gpt-5.4-mini-2026-03-17",
    getClient: () => {
      if (!config.openAi.apiKey) throw createHttpError(500, "OPENAI_API_KEY is not configured");
      return new OpenAI({ apiKey: config.openAi.apiKey });
    },
  },
  deepseek: {
    label: "DeepSeek",
    model: () => process.env.DEEPSEEK_READING_AI_MODEL || "deepseek-flash",
    getClient: () => {
      if (!config.deepSeek.apiKey) throw createHttpError(500, "DEEPSEEK_API_KEY is not configured");
      return new OpenAI({
        apiKey: config.deepSeek.apiKey,
        baseURL: config.deepSeek.baseUrl || "https://api.deepseek.com",
      });
    },
  },
};

// ---------------------------------------------------------------------------
// HTML pre-cleaner (cheerio) — strips script/iframe/inline-style/links
// Saves tokens + prevents XSS / prompt injection
// ---------------------------------------------------------------------------
function preCleanHtml(raw) {
  const $ = cheerio.load(raw, { decodeEntities: false });

  $("script, style, iframe, noscript, link[rel='stylesheet']").remove();

  $("*").each((_, el) => {
    if (el.type !== "tag") return;
    delete el.attribs.style;
    delete el.attribs.class;
    delete el.attribs.id;
    delete el.attribs.onclick;
    delete el.attribs.onload;
    delete el.attribs.onerror;
  });

  // Flatten <a> — keep text, drop link
  $("a").each((_, el) => {
    $(el).replaceWith($(el).text());
  });

  return $("body").html() || $.text();
}

// ---------------------------------------------------------------------------
// Zod output schemas
// ---------------------------------------------------------------------------
const cleanedHtmlOutputSchema = z.object({
  cleanedHtml: z.string().min(1),
  paragraphs: z.array(z.string().min(1)),
  metadata: z.object({
    suggestedTitle: z.string().max(180),
    suggestedSummary: z.string().max(500),
    suggestedLevel: z.string(),
    wordCount: z.number().int().nonnegative(),
    estimatedReadingMinutes: z.number().int().min(1),
  }),
});

const questionsOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        prompt: z.string().min(1),
        choices: z.array(z.string().min(1)).length(4),
        answer: z.string().min(1),
        explanation: z.string().min(1),
      }),
    )
    .min(1),
});

// ---------------------------------------------------------------------------
// Core LLM caller — provider-aware, 1 retry
// ---------------------------------------------------------------------------
async function callLlm(messages, provider = "openai") {
  const providerCfg = AI_PROVIDERS[provider];
  if (!providerCfg) throw createHttpError(400, `Unknown AI provider: ${provider}`);

  const client = providerCfg.getClient();
  const model = providerCfg.model();

  for (let attempt = 0; attempt <= 1; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw createHttpError(502, "AI service returned an empty response");

      try {
        return JSON.parse(content);
      } catch {
        throw createHttpError(502, "AI service returned malformed JSON. Please try again.");
      }
    } catch (error) {
      if (attempt === 0) continue; // retry once
      if (error.statusCode) throw error;
      console.error(`[ReadingAI][${provider}] LLM error:`, error?.message || error);
      const isNetwork =
        error.code === "ECONNREFUSED" ||
        error.code === "ETIMEDOUT" ||
        error.type === "request-timeout" ||
        error.status === 502 ||
        error.status === 503 ||
        error.status === 504;
      throw createHttpError(
        isNetwork ? 502 : 500,
        "Không thể kết nối với dịch vụ AI. Vui lòng thử lại sau giây lát.",
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Public service functions
// ---------------------------------------------------------------------------
export async function cleanFormatWithAi(rawContent, provider = "openai") {
  const preClean = preCleanHtml(rawContent);

  const raw = await callLlm(
    [
      {
        role: "system",
        content: `You are a semantic HTML formatter for an English learning platform called Meomeo.
Your job:
1. PRESERVE 100% of the original words, sentences, and paragraphs — no rewrites, no paraphrasing, no summaries, no additions.
2. Remove ALL inline CSS, class attributes, div wrappers, span wrappers, hyperlinks.
3. Restructure the content using only: <p> for paragraphs, <h2> for subheadings, <blockquote> for pull quotes.
4. Extract metadata: a short suggested title (<=180 chars), a short summary (<=500 chars), a CEFR/TOEIC level suggestion (one of: "TOEIC A2", "TOEIC B1", "TOEIC B2", "TOEIC C1"), word count, estimated reading minutes (at 200 wpm, minimum 1).
5. Also return a "paragraphs" array — the plain-text content of each paragraph/heading in order.

Return ONLY valid JSON matching exactly:
{
  "cleanedHtml": "<h2>...</h2><p>...</p>...",
  "paragraphs": ["First paragraph text", "Second paragraph text"],
  "metadata": {
    "suggestedTitle": "...",
    "suggestedSummary": "...",
    "suggestedLevel": "TOEIC B1",
    "wordCount": 123,
    "estimatedReadingMinutes": 1
  }
}`,
      },
      {
        role: "user",
        content: `Format and extract metadata from this article content:\n\n${preClean}`,
      },
    ],
    provider,
  );

  const parsed = cleanedHtmlOutputSchema.safeParse(raw);
  if (!parsed.success) {
    console.error("[ReadingAI] clean-format Zod error:", JSON.stringify(parsed.error.flatten()));
    throw createHttpError(502, "AI service returned an unexpected response format. Please try again.");
  }

  return parsed.data;
}

export async function generateQuestionsWithAi(content, count, level, provider = "openai") {
  const raw = await callLlm(
    [
      {
        role: "system",
        content: `You are a reading comprehension quiz generator for English learners on the Meomeo platform.
Rules:
1. Generate exactly ${count} multiple-choice questions based ONLY on the provided article text.
2. Each question must have exactly 4 choices (A, B, C, D) that are clearly distinct.
3. The "answer" field must be an exact copy of the correct choice string.
4. The "explanation" field MUST include a direct quote from the article as evidence, formatted as: 🔍 Dẫn chứng trong bài: "[exact quote from the article]" followed by a brief Vietnamese explanation.
5. Target difficulty level: ${level}.
6. Do NOT make up information not present in the article.

Return ONLY valid JSON:
{
  "questions": [
    {
      "prompt": "Question text?",
      "choices": ["Choice A", "Choice B", "Choice C", "Choice D"],
      "answer": "Choice B",
      "explanation": "🔍 Dẫn chứng trong bài: \\"exact quote\\" — brief explanation in Vietnamese."
    }
  ]
}`,
      },
      {
        role: "user",
        content: `Generate ${count} reading comprehension questions at ${level} level for this article:\n\n${content}`,
      },
    ],
    provider,
  );

  const parsed = questionsOutputSchema.safeParse(raw);
  if (!parsed.success) {
    console.error("[ReadingAI] generate-questions Zod error:", JSON.stringify(parsed.error.flatten()));
    throw createHttpError(502, "AI service returned an unexpected response format. Please try again.");
  }

  return { questions: parsed.data.questions.slice(0, count) };
}
