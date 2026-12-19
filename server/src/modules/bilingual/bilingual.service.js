import { VideoLesson } from "../videos/video.model.js";
import { TranscriptSegment } from "../transcripts/transcriptSegment.model.js";
import { translateSegmentsInBatches } from "./openaiTranslation.service.js";
import { config } from "../../config/env.js";
import { createHttpError } from "../../utils/createHttpError.js";

async function prepareVietsubGeneration(videoId, options = {}) {
  const video = await VideoLesson.findById(videoId);
  if (!video) throw createHttpError(404, "Video not found");

  if (video.transcriptStatus !== "completed") {
    throw createHttpError(400, "Cannot generate Vietnamese subtitles before transcript is completed");
  }
  if (video.bilingualStatus === "processing") {
    throw createHttpError(409, "Vietnamese subtitle generation is already in progress");
  }

  const filter = { videoId: video._id, isPublished: true };

  if (!options.force) {
    filter.$or = [
      { translationText: "" },
      { translationText: { $exists: false } },
      { translationStatus: { $in: ["none", "failed"] } },
    ];
  }

  const segments = await TranscriptSegment.find(filter).sort({ index: 1 });
  if (!segments.length) {
    throw createHttpError(400, "No transcript segments need translation");
  }

  const totalCount = await TranscriptSegment.countDocuments({ videoId: video._id, isPublished: true });
  const initialTranslated = await TranscriptSegment.countDocuments({
    videoId: video._id,
    isPublished: true,
    translationStatus: { $in: ["translated", "edited"] },
  });

  let currentTranslated = initialTranslated;
  const model = options.model || config.openAi.translationModel;
  const claimedVideo = await VideoLesson.findOneAndUpdate(
    { _id: video._id, bilingualStatus: { $ne: "processing" } },
    {
      $set: {
        bilingualStatus: "processing",
        bilingualError: "",
        bilingualModel: model,
        bilingualTotalCount: totalCount,
        bilingualTranslatedCount: currentTranslated,
        bilingualProgress: totalCount > 0 ? Math.round((currentTranslated / totalCount) * 100) : 0,
      },
    },
    { new: true },
  );
  if (!claimedVideo) {
    throw createHttpError(409, "Vietnamese subtitle generation is already in progress");
  }

  return {
    video: claimedVideo,
    segments,
    totalCount,
    currentTranslated,
    model,
    targetLanguage: options.targetLanguage || config.openAi.translationTargetLanguage,
  };
}

async function runPreparedVietsubGeneration(prepared) {
  const {
    video,
    segments,
    totalCount,
    model,
    targetLanguage,
  } = prepared;
  let { currentTranslated } = prepared;

  try {
    const result = await translateSegmentsInBatches(segments, {
      model,
      targetLanguage,
      onChunkCompleted: async ({ chunkSegments, chunkTranslatedCount }) => {
        if (chunkSegments.length) {
          await Promise.all(chunkSegments.map((segment) => segment.save()));
        }
        currentTranslated += chunkTranslatedCount;
        video.bilingualTranslatedCount = currentTranslated;
        video.bilingualProgress = totalCount > 0 ? Math.min(100, Math.round((currentTranslated / totalCount) * 100)) : 100;
        await video.save();
      },
    });

    video.bilingualStatus = result.translatedCount > 0 ? "completed" : "failed";
    video.bilingualGeneratedAt = new Date();
    video.bilingualError = result.translatedCount > 0 ? "" : "No subtitles were translated";
    video.bilingualTranslatedCount = currentTranslated;
    video.bilingualProgress = result.translatedCount > 0 ? 100 : video.bilingualProgress;
    await video.save();

    return { video, model, translatedCount: result.translatedCount, failedCount: result.failedCount, segments: result.segments };
  } catch (error) {
    console.error("[Vietsub] Lỗi OpenAI:", error.message);
    video.bilingualStatus = "failed";
    video.bilingualError = error.message;
    await video.save();
    throw error;
  }
}

export async function startVietsubGeneration(videoId, options = {}, hooks = {}) {
  const prepared = await prepareVietsubGeneration(videoId, options);

  setImmediate(() => {
    runPreparedVietsubGeneration(prepared)
      .then(async (result) => {
        await hooks.onCompleted?.(result);
      })
      .catch((error) => {
        console.error(`[Vietsub] Background job failed for video ${videoId}:`, error.message);
      });
  });

  return {
    accepted: true,
    model: prepared.model,
    totalCount: prepared.totalCount,
    translatedCount: prepared.currentTranslated,
    progress: prepared.video.bilingualProgress || 0,
  };
}

export async function getBilingualVideoData(videoId, options = {}) {
  const filter = { _id: videoId };
  if (!options.admin) {
    filter.isPublished = true;
    filter.deletedAt = { $exists: false };
  }

  const video = await VideoLesson.findOne(filter).populate("topicId");
  if (!video) throw createHttpError(404, "Video not found");
  if (!options.admin && video.source === "bunny" && (video.streamStatus !== "ready" || !video.topicId?.isPublished)) {
    throw createHttpError(404, "Video not found");
  }

  const segmentFilter = { videoId: video._id };
  if (!options.admin) segmentFilter.isPublished = true;

  const segments = await TranscriptSegment.find(segmentFilter).sort({ index: 1 });

  const publicSegments = segments.map((s) => ({
    _id: s._id,
    index: s.index,
    startTime: s.startTime,
    endTime: s.endTime,
    duration: s.duration,
    text: s.text,
    translationText: options.admin || ["translated", "edited"].includes(s.translationStatus) ? s.translationText : "",
    translationLanguage: s.translationLanguage,
    translationStatus: s.translationStatus,
    isPublished: s.isPublished,
    aiExplanation: s.aiExplanation || null,
  }));

  return {
    video: {
      _id: video._id,
      title: video.title,
      youtubeUrl: video.youtubeUrl,
      youtubeVideoId: video.youtubeVideoId,
      videoUrl: video.videoUrl || (video.source === "upload" ? `/api/videos/${video._id}/stream` : ""),
      source: video.source,
      mediaType: video.mediaType || (video.fileMimeType?.startsWith("audio/") ? "audio" : "video"),
      fileMimeType: video.fileMimeType || "",
      originalFileName: video.originalFileName || "",
      contentType: video.contentType,
      bunnyVideoId: video.bunnyVideoId,
      bunnyLibraryId: video.bunnyLibraryId,
      streamStatus: video.streamStatus,
      posterUrl: video.posterUrl,
      backdropUrl: video.backdropUrl,
      thumbnailUrl: video.thumbnailUrl,
      duration: video.duration,
      level: video.level,
      transcriptStatus: video.transcriptStatus,
      transcriptSource: video.transcriptSource,
      transcriptStage: video.transcriptStage,
      transcriptProgress: video.transcriptProgress,
      transcriptError: video.transcriptError,
      bilingualStatus: video.bilingualStatus,
      bilingualSourceLanguage: video.bilingualSourceLanguage,
      bilingualTargetLanguage: video.bilingualTargetLanguage,
      bilingualModel: video.bilingualModel,
      bilingualProgress: video.bilingualProgress || 0,
      bilingualTranslatedCount: video.bilingualTranslatedCount || 0,
      aiTakeaways: video.aiTakeaways || null,
      bilingualTotalCount: video.bilingualTotalCount || 0,
      bilingualGeneratedAt: video.bilingualGeneratedAt,
    },
    segments: publicSegments,
  };
}
