import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpegStatic from "ffmpeg-static";
import OpenAI from "openai";
import speechSdk from "microsoft-cognitiveservices-speech-sdk";
import { config } from "../../config/env.js";
import { createHttpError } from "../../utils/createHttpError.js";

function getFfmpegBinary() {
  return process.env.FFMPEG_PATH || ffmpegStatic || "ffmpeg";
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(getFfmpegBinary(), args);
    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", () => {
      reject(createHttpError(500, "ffmpeg is required to process audio"));
    });

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(createHttpError(400, `Không xử lý được file ghi âm: ${stderr.slice(0, 220)}`));
    });
  });
}

function getWordColor(score, errorType) {
  if (errorType && errorType !== "None") return "red";
  if (score >= 85) return "green";
  if (score >= 65) return "yellow";
  return "red";
}

async function assessWavWithAzureUnscripted(wavBuffer, locale = "en-US") {
  if (!config.azureSpeech.key || !config.azureSpeech.region) {
    return null;
  }

  const speechConfig = speechSdk.SpeechConfig.fromSubscription(
    config.azureSpeech.key,
    config.azureSpeech.region,
  );
  speechConfig.speechRecognitionLanguage = locale;

  const pushStream = speechSdk.AudioInputStream.createPushStream(
    speechSdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1),
  );
  // Strip 44-byte WAV header so PCM push stream receives clean raw PCM frames
  const pcmPayload = wavBuffer.length > 44 ? wavBuffer.subarray(44) : wavBuffer;
  pushStream.write(pcmPayload.buffer.slice(pcmPayload.byteOffset, pcmPayload.byteOffset + pcmPayload.byteLength));
  pushStream.close();

  const audioConfig = speechSdk.AudioConfig.fromStreamInput(pushStream);
  const pronunciationConfig = new speechSdk.PronunciationAssessmentConfig(
    "",
    speechSdk.PronunciationAssessmentGradingSystem.HundredMark,
    speechSdk.PronunciationAssessmentGranularity.Word,
    false,
  );
  pronunciationConfig.enableProsodyAssessment = true;

  const recognizer = new speechSdk.SpeechRecognizer(speechConfig, audioConfig);
  pronunciationConfig.applyTo(recognizer);

  const utterances = [];

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        recognizer.stopContinuousRecognitionAsync(
          () => {
            recognizer.close();
            resolve(value);
          },
          () => {
            recognizer.close();
            resolve(value);
          },
        );
      } catch {
        resolve(value);
      }
    };

    const timer = setTimeout(() => {
      finish(utterances.length ? utterances : null);
    }, 22000);

    recognizer.recognized = (_sender, event) => {
      if (event.result?.reason === speechSdk.ResultReason.RecognizedSpeech) {
        const rawJson = event.result.properties.getProperty(
          speechSdk.PropertyId.SpeechServiceResponse_JsonResult,
        );
        if (rawJson) {
          try {
            const parsed = JSON.parse(rawJson);
            const best = parsed?.NBest?.[0];
            if (best && (best.Display || best.Lexical)) {
              utterances.push(best);
            }
          } catch {
            // ignore malformed chunk
          }
        }
      }
    };

    recognizer.canceled = () => {
      finish(utterances.length ? utterances : null);
    };

    recognizer.sessionStopped = () => {
      finish(utterances.length ? utterances : null);
    };

    recognizer.startContinuousRecognitionAsync(
      () => {},
      () => finish(null),
    );
  });
}

function aggregateAzureUtterances(utterances) {
  if (!utterances?.length) return null;

  const texts = [];
  const allWords = [];
  let weightedPron = 0;
  let weightedAcc = 0;
  let weightedFlu = 0;
  let weightedProsody = 0;
  let totalWeight = 0;

  for (const u of utterances) {
    const text = String(u.Display || u.Lexical || "").trim();
    if (text) texts.push(text);

    const words = Array.isArray(u.Words) ? u.Words : [];
    const weight = Math.max(1, words.length);
    const pa = u.PronunciationAssessment || {};

    weightedPron += Number(pa.PronScore || pa.AccuracyScore || 0) * weight;
    weightedAcc += Number(pa.AccuracyScore || 0) * weight;
    weightedFlu += Number(pa.FluencyScore || 0) * weight;
    weightedProsody += Number(pa.ProsodyScore || pa.FluencyScore || 0) * weight;
    totalWeight += weight;

    for (const w of words) {
      const wPa = w.PronunciationAssessment || {};
      const accuracyScore = Math.round(Number(wPa.AccuracyScore || 0));
      const errorType = wPa.ErrorType || "None";
      allWords.push({
        word: w.Word || "",
        accuracyScore,
        errorType,
        color: getWordColor(accuracyScore, errorType),
      });
    }
  }

  const transcript = texts.join(" ").replace(/\s+/g, " ").trim();
  if (!transcript) return null;

  return {
    transcript,
    pronunciationScore: Math.round(weightedPron / totalWeight),
    accuracyScore: Math.round(weightedAcc / totalWeight),
    fluencyScore: Math.round(weightedFlu / totalWeight),
    prosodyScore: Math.round(weightedProsody / totalWeight),
    words: allWords,
    source: "azure",
  };
}

async function transcribeWithOpenAiWhisper(wavPath) {
  if (!config.openAi.apiKey) return null;
  const client = new OpenAI({ apiKey: config.openAi.apiKey });
  const response = await client.audio.transcriptions.create({
    file: createReadStream(wavPath),
    model: config.openAi.transcriptionModel || "whisper-1",
    language: "en",
  });
  const transcript = String(response?.text || "").trim();
  if (!transcript) return null;

  const words = transcript
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => ({
      word: w,
      accuracyScore: 82,
      errorType: "None",
      color: "green",
    }));

  return {
    transcript,
    pronunciationScore: 80,
    accuracyScore: 82,
    fluencyScore: 80,
    prosodyScore: 78,
    words,
    source: "whisper",
  };
}

export async function transcribeAndAssessFreeSpeech(audioFile, locale = "en-US") {
  if (!audioFile?.buffer?.length) {
    throw createHttpError(400, "Không nhận được dữ liệu âm thanh.");
  }

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "langpro-speaking-"));
  const inputPath = path.join(workDir, `in-${randomUUID()}`);
  const wavPath = path.join(workDir, "speech.wav");

  try {
    await fs.writeFile(inputPath, audioFile.buffer);
    await runFfmpeg([
      "-y",
      "-i",
      inputPath,
      "-ac",
      "1",
      "-ar",
      "16000",
      "-sample_fmt",
      "s16",
      wavPath,
    ]);

    const wavBuffer = await fs.readFile(wavPath);

    const azureUtterances = await assessWavWithAzureUnscripted(wavBuffer, locale);
    const aggregated = aggregateAzureUtterances(azureUtterances);
    if (aggregated?.transcript) {
      return aggregated;
    }

    const whisperFallback = await transcribeWithOpenAiWhisper(wavPath);
    if (whisperFallback?.transcript) {
      return whisperFallback;
    }

    throw createHttpError(
      422,
      "Không nghe rõ câu trả lời. Bạn hãy nói gần mic hơn một chút nhé.",
    );
  } finally {
    await fs.rm(workDir, { force: true, recursive: true });
  }
}

async function synthesizeWithAzureTts(text, voice = "en-US-AndrewMultilingualNeural") {
  if (!config.azureSpeech.key || !config.azureSpeech.region) return null;

  const speechConfig = speechSdk.SpeechConfig.fromSubscription(
    config.azureSpeech.key,
    config.azureSpeech.region,
  );
  speechConfig.speechSynthesisVoiceName = voice;
  speechConfig.speechSynthesisOutputFormat =
    speechSdk.SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3;

  const synthesizer = new speechSdk.SpeechSynthesizer(speechConfig, null);

  return new Promise((resolve) => {
    synthesizer.speakTextAsync(
      text,
      (result) => {
        synthesizer.close();
        if (
          result?.reason === speechSdk.ResultReason.SynthesizingAudioCompleted &&
          result.audioData?.byteLength
        ) {
          const base64 = Buffer.from(result.audioData).toString("base64");
          resolve(`data:audio/mp3;base64,${base64}`);
        } else {
          resolve(null);
        }
      },
      () => {
        synthesizer.close();
        resolve(null);
      },
    );
  });
}

async function synthesizeWithOpenAiTts(text, voice = "nova") {
  if (!config.openAi.apiKey) return null;
  try {
    const client = new OpenAI({ apiKey: config.openAi.apiKey });
    const mp3Response = await client.audio.speech.create({
      model: "gpt-4o-mini-tts",
      voice,
      input: text,
      response_format: "mp3",
    });
    const arrayBuffer = await mp3Response.arrayBuffer();
    if (!arrayBuffer?.byteLength) return null;
    return `data:audio/mp3;base64,${Buffer.from(arrayBuffer).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function synthesizeSpeechDataUrl(text, { role = "examiner" } = {}) {
  const cleanText = String(text || "").trim();
  if (!cleanText) return "";

  const azureVoice =
    role === "model_c1" ? "en-US-AvaMultilingualNeural" : "en-US-AndrewMultilingualNeural";
  const azureAudio = await synthesizeWithAzureTts(cleanText, azureVoice);
  if (azureAudio) return azureAudio;

  const openAiVoice = role === "model_c1" ? "nova" : "onyx";
  const openAiAudio = await synthesizeWithOpenAiTts(cleanText, openAiVoice);
  return openAiAudio || "";
}
