import { TranscriptSegment } from "../transcripts/transcriptSegment.model.js";
import { VideoLesson } from "../videos/video.model.js";
import { transcribeAudioFileWithOpenAI } from "../speech/openaiTranscription.service.js";
import {
  analyzeYoutubeUrl,
  downloadYoutubeAudio,
  normalizeTranscriptSegments,
  requiresAudioWordAlignment,
} from "./youtube.service.js";
import { YoutubeTranscriptJob } from "./youtubeTranscriptJob.model.js";
import { getYoutubeTranscriptQueueStatuses } from "./youtubeTranscriptJob.service.js";
import { config } from "../../config/env.js";
import { curateVideoLesson } from "../ai-agent/ai-agent.service.js";

const pollIntervalMs = 2000;
const staleLockMs = 20 * 60 * 1000;
const queueStatuses = getYoutubeTranscriptQueueStatuses();
let pollTimer;
let workerBusy = false;

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function segmentSource(transcriptSource) {
  if (transcriptSource === "youtube_auto") return "youtube_auto";
  if (transcriptSource === "openai_whisper") return "openai_whisper";
  if (transcriptSource === "azure_speech") return "azure_speech";
  return "youtube";
}

function getRecognitionPhrases(video) {
  return String(video.title || "")
    .split(/[|–—-]/)
    .map((part) => part.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim())
    .filter((part) => part.length >= 2 && part.length <= 80);
}

async function updateVideoStage(videoId, transcriptStage, transcriptProgress) {
  await VideoLesson.updateOne(
    { _id: videoId, transcriptSource: { $ne: "manual" } },
    { $set: { transcriptStatus: "processing", transcriptStage, transcriptProgress, transcriptError: "" } },
  );
}

async function replaceSegments(video, segments, transcriptSource, language) {
  const latestVideo = await VideoLesson.findById(video._id);
  if (!latestVideo || latestVideo.transcriptSource === "manual") return false;

  const normalizedSegments = normalizeTranscriptSegments(segments, {
    profile: transcriptSource === "youtube_auto" ? "youtube_auto" : "default",
    preserveCueBoundaries: transcriptSource === "youtube_manual",
  });
  if (!normalizedSegments.length) throw new Error("No usable transcript segments were generated.");

  await TranscriptSegment.deleteMany({ videoId: video._id });
  await TranscriptSegment.insertMany(
    normalizedSegments.map((segment, index) => {
      const text = String(segment.text || "").trim();
      const normalized = normalizeText(text);
      const startTime = Number(segment.startTime);
      const endTime = Number(segment.endTime);
      return {
        videoId: video._id,
        index: index + 1,
        startTime,
        endTime,
        duration: Math.max(0, endTime - startTime),
        text,
        normalizedText: normalized,
        wordCount: normalized ? normalized.split(" ").length : 0,
        source: segmentSource(transcriptSource),
        isPublished: true,
      };
    }),
  );

  latestVideo.transcriptStatus = "completed";
  latestVideo.transcriptSource = transcriptSource;
  latestVideo.transcriptLanguage = language || "en";
  latestVideo.transcriptStage = "";
  latestVideo.transcriptProgress = 100;
  latestVideo.transcriptError = "";
  if (latestVideo.publishWhenReady) {
    latestVideo.isPublished = true;
    latestVideo.publishedAt = latestVideo.publishedAt || new Date();
  }
  latestVideo.publishWhenReady = false;
  await latestVideo.save();

  if (config.ai.autoCurate && latestVideo.contentType === "lesson") {
    scheduleAutoCuration(latestVideo._id);
  }
  return true;
}

function scheduleAutoCuration(videoId) {
  // Fire-and-forget: never block the transcript job on LLM latency.
  setImmediate(async () => {
    try {
      await curateVideoLesson(videoId, { mergeSegments: true, autoTag: true, extractTakeaways: true });
      console.log(`[AI AutoCurate] Video ${videoId} curated`);
    } catch (error) {
      console.warn(`[AI AutoCurate] Video ${videoId} skipped:`, error?.message || error);
    }
  });
}

async function processJob(job) {
  const video = await VideoLesson.findById(job.videoId);
  if (!video) return;
  if (video.transcriptSource === "manual") return;

  await updateVideoStage(video._id, "fetching_youtube_subtitle", 15);
  const analyzed = await analyzeYoutubeUrl(video.youtubeUrl);

  if (analyzed.transcripts?.length) {
    await updateVideoStage(video._id, "creating_segments", 85);
    await replaceSegments(
      video,
      analyzed.transcripts,
      analyzed.transcriptSource === "auto" ? "youtube_auto" : "youtube_manual",
      analyzed.transcriptLanguage,
    );
    return;
  }

  if (!analyzed.canFallbackToAudio) {
    throw new Error(
      analyzed.transcriptError || "YouTube subtitle analysis failed before audio fallback.",
    );
  }

  if (Number(analyzed.video?.duration || 0) >= 2 * 60 * 60) {
    throw new Error("Video is too long for OpenAI Whisper transcription in this pipeline (maximum 2 hours).");
  }

  await updateVideoStage(video._id, "downloading_audio", 35);
  const downloaded = await downloadYoutubeAudio(video.youtubeUrl);

  try {
    await updateVideoStage(video._id, "transcribing_audio", 60);
    const transcription = await transcribeAudioFileWithOpenAI(downloaded.audioPath, {
      prompt: getRecognitionPhrases(video).join(". "),
    });
    if (requiresAudioWordAlignment(transcription.segments)) {
      throw new Error("OpenAI Whisper did not return word timestamps required to synchronize long transcript cues.");
    }
    await updateVideoStage(video._id, "creating_segments", 90);
    await replaceSegments(video, transcription.segments, "openai_whisper", transcription.language);
  } finally {
    await downloaded.cleanup();
  }
}

async function claimNextJob() {
  const now = new Date();
  const staleBefore = new Date(Date.now() - staleLockMs);
  return YoutubeTranscriptJob.findOneAndUpdate(
    {
      $or: [
        { status: queueStatuses.queued, nextAttemptAt: { $lte: now } },
        { status: queueStatuses.processing, lockedAt: { $lte: staleBefore } },
      ],
    },
    { $set: { status: queueStatuses.processing, lockedAt: now }, $inc: { attempts: 1 } },
    { new: true, sort: { createdAt: 1 } },
  );
}

async function finishJob(job) {
  await YoutubeTranscriptJob.updateOne(
    { _id: job._id, status: queueStatuses.processing },
    { $set: { status: "completed", completedAt: new Date(), lastError: "" }, $unset: { lockedAt: 1 } },
  );
}

async function failJob(job, error) {
  const message = String(error?.message || "Transcript processing failed").slice(0, 1000);
  const shouldRetry = job.attempts < job.maxAttempts;
  const retryDelayMs = Math.min(60_000, 5_000 * 2 ** Math.max(0, job.attempts - 1));

  await YoutubeTranscriptJob.updateOne(
    { _id: job._id },
    shouldRetry
      ? {
          $set: {
            status: queueStatuses.queued,
            nextAttemptAt: new Date(Date.now() + retryDelayMs),
            lastError: message,
          },
          $unset: { lockedAt: 1 },
        }
      : {
          $set: { status: "failed", completedAt: new Date(), lastError: message },
          $unset: { lockedAt: 1 },
        },
  );

  await VideoLesson.updateOne(
    { _id: job.videoId, transcriptSource: { $ne: "manual" } },
    {
      $set: {
        transcriptStatus: shouldRetry ? "pending" : "failed",
        transcriptStage: shouldRetry ? "queued" : "",
        transcriptError: shouldRetry ? `${message} Retrying automatically...` : message,
      },
    },
  );
}

async function poll() {
  if (workerBusy) return;
  workerBusy = true;

  try {
    const job = await claimNextJob();
    if (!job) return;

    try {
      await processJob(job);
      await finishJob(job);
    } catch (error) {
      console.error(`[YouTube transcript] Job ${job._id} failed:`, error.message);
      await failJob(job, error);
    }
  } catch (error) {
    console.error("[YouTube transcript] Worker poll failed:", error.message);
  } finally {
    workerBusy = false;
  }
}

export function startYoutubeTranscriptWorker() {
  if (pollTimer) return;
  pollTimer = setInterval(poll, pollIntervalMs);
  pollTimer.unref?.();
  void poll();
  console.log("YouTube transcript worker started");
}
