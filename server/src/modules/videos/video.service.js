import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { Topic } from "../topics/topic.model.js";
import { TranscriptSegment } from "../transcripts/transcriptSegment.model.js";
import {
  extractYoutubeVideoId,
  getYoutubeMetadata,
  normalizeTranscriptSegments,
} from "../youtube/youtube.service.js";
import {
  deleteYoutubeTranscriptJob,
  enqueueYoutubeTranscript,
} from "../youtube/youtubeTranscriptJob.service.js";
import { VideoLesson } from "./video.model.js";
import { createHttpError } from "../../utils/createHttpError.js";
import { cloudinary } from "../../config/cloudinary.js";
import { deleteR2Object, getR2ObjectStream, putR2Object } from "../../config/r2.js";
import { extractThumbnail, probeVideoDuration } from "../../utils/videoProcessor.js";
import { parseSubtitles } from "../../utils/subtitleParser.js";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildSegment(videoId, segment, index, source = "youtube") {
  const text = segment.text.trim();
  const normalizedText = normalizeText(text);
  const startTime = Number(segment.startTime);
  const endTime = Number(segment.endTime);

  return {
    videoId,
    index: index + 1,
    startTime,
    endTime,
    duration: Math.max(0, endTime - startTime),
    text,
    normalizedText,
    wordCount: normalizedText ? normalizedText.split(" ").length : 0,
    source,
    isPublished: true,
  };
}

async function assertTopic(topicId, options = {}) {
  const filter = { _id: topicId };
  if (!options.admin) filter.isPublished = true;
  const topic = await Topic.findOne(filter);
  if (!topic) throw createHttpError(404, "Topic not found");
  return topic;
}

async function getDefaultTopic() {
  const topic = await Topic.findOne({ slug: "all-videos" });

  if (topic) return topic;

  return Topic.create({
    name: "All videos",
    slug: "all-videos",
    description: "Internal default topic for videos without categories.",
    order: 0,
    isPublished: false,
  });
}

export async function createTranscriptSegments(videoId, segments = [], source = "youtube") {
  const isCustom = source === "manual" || source === "file";
  const normalizedSegments =
    isCustom
      ? segments
          .map((segment) => ({
            startTime: Number(segment.startTime),
            endTime: Number(segment.endTime),
            text: String(segment.text || "").trim(),
          }))
          .filter((segment) => segment.text && Number.isFinite(segment.startTime) && Number.isFinite(segment.endTime) && segment.endTime > segment.startTime)
      : normalizeTranscriptSegments(segments, {
          preserveCueBoundaries: source === "youtube",
        });
  await TranscriptSegment.deleteMany({ videoId });

  if (!normalizedSegments.length) return [];
  return TranscriptSegment.insertMany(
    normalizedSegments.map((segment, index) => buildSegment(videoId, segment, index, source)),
  );
}

export async function getVideos(query = {}, options = {}) {
  const filter = { contentType: { $ne: "movie" } };

  if (!options.admin || !query.includeUnpublished) {
    filter.isPublished = true;
  }
  if (query.topicId) filter.topicId = query.topicId;
  if (query.level) filter.level = query.level;
  if (query.search) {
    const search = { $regex: escapeRegExp(query.search), $options: "i" };
    filter.$or = [{ title: search }, { description: search }];
  }

  return VideoLesson.find(filter).populate("topicId").sort({ createdAt: -1 });
}

export async function getVideosByTopicSlug(slug, options = {}) {
  const topic = await Topic.findOne({ slug, ...(!options.admin ? { isPublished: true } : {}) });
  if (!topic) throw createHttpError(404, "Topic not found");
  return getVideos({ topicId: topic._id, includeUnpublished: options.admin }, options);
}

export async function getVideoById(id, options = {}) {
  const filter = { _id: id };
  if (!options.admin) filter.isPublished = true;
  const video = await VideoLesson.findOne(filter).populate("topicId");
  if (!video) throw createHttpError(404, "Video not found");
  return video;
}

export async function getVideoTranscripts(id, options = {}) {
  await getVideoById(id, options);
  const filter = { videoId: id };
  if (!options.admin) filter.isPublished = true;
  return TranscriptSegment.find(filter).sort({ index: 1 });
}

export async function createVideo(data, adminUser) {
  const topic = data.topicId ? await assertTopic(data.topicId, { admin: true }) : await getDefaultTopic();
  const youtubeVideoId = extractYoutubeVideoId(data.youtubeUrl);
  let metadata;
  let analysisWarning = "";

  try {
    metadata = await getYoutubeMetadata(data.youtubeUrl);
  } catch (error) {
    analysisWarning = `yt-dlp metadata fallback used: ${error.message}`;
    metadata = {
      video: {
        youtubeUrl: data.youtubeUrl,
        youtubeVideoId,
        title: `YouTube video ${youtubeVideoId}`,
        description: "",
        thumbnailUrl: `https://img.youtube.com/vi/${youtubeVideoId}/hqdefault.jpg`,
        duration: 0,
        viewCount: 0,
      },
    };
  }

  const existingVideo = await VideoLesson.findOne({ youtubeVideoId });

  if (existingVideo) {
    throw createHttpError(409, "Video already exists");
  }

  const hasManualTranscripts = Boolean(data.transcripts?.length);
  const transcriptInputs = data.transcripts || [];
  const transcriptStatus = hasManualTranscripts ? "completed" : "pending";
  const requestedPublish = data.isPublished ?? false;

  const video = await VideoLesson.create({
    topicId: topic._id,
    youtubeUrl: metadata.video.youtubeUrl,
    youtubeVideoId: metadata.video.youtubeVideoId,
    title: data.title || metadata.video.title,
    description: data.description || "",
    thumbnailUrl: metadata.video.thumbnailUrl,
    duration: metadata.video.duration,
    viewCount: metadata.video.viewCount || 0,
    level: data.level || "A2",
    language: data.language || "en-US",
    transcriptStatus,
    transcriptLanguage: "en",
    transcriptSource: hasManualTranscripts ? "manual" : "",
    transcriptStage: hasManualTranscripts ? "" : "queued",
    transcriptProgress: hasManualTranscripts ? 100 : 0,
    transcriptError: "",
    publishWhenReady: !hasManualTranscripts && requestedPublish,
    isPublished: hasManualTranscripts && requestedPublish,
    createdBy: adminUser.id,
  });

  const segments = hasManualTranscripts
    ? await createTranscriptSegments(video._id, transcriptInputs, "manual")
    : [];

  if (!hasManualTranscripts) {
    try {
      await enqueueYoutubeTranscript(video._id);
    } catch (error) {
      video.transcriptStatus = "failed";
      video.transcriptStage = "";
      video.transcriptError = `Could not queue transcript processing: ${error.message}`;
      await video.save();
    }
  }

  return {
    video,
    segments,
    transcriptsCount: segments.length,
    analysisWarning,
  };
}

export async function updateVideo(id, data) {
  const video = await getVideoById(id, { admin: true });

  if (data.topicId !== undefined) {
    const topic = data.topicId ? await assertTopic(data.topicId, { admin: true }) : await getDefaultTopic();
    video.topicId = topic._id;
  }
  if (data.youtubeUrl !== undefined) {
    const metadata = await getYoutubeMetadata(data.youtubeUrl);
    video.youtubeUrl = metadata.video.youtubeUrl;
    video.youtubeVideoId = metadata.video.youtubeVideoId;
    if (!data.title) video.title = metadata.video.title;
    video.thumbnailUrl = metadata.video.thumbnailUrl;
    video.duration = metadata.video.duration;
    if (metadata.video.viewCount !== undefined) video.viewCount = metadata.video.viewCount;
  }
  if (data.title !== undefined) video.title = data.title;
  if (data.thumbnailUrl !== undefined) video.thumbnailUrl = data.thumbnailUrl;
  if (data.description !== undefined) video.description = data.description;
  if (data.level !== undefined) video.level = data.level;
  if (data.language !== undefined) video.language = data.language;
  if (data.isPublished !== undefined) {
    if (data.isPublished && video.transcriptStatus !== "completed") {
      throw createHttpError(400, "Cannot publish video before transcript is completed");
    }
    video.isPublished = data.isPublished;
    if (!data.isPublished) video.publishWhenReady = false;
  }

  await video.save();
  return video;
}

export async function deleteVideo(id) {
  const video = await getVideoById(id, { admin: true });
  await deleteYoutubeTranscriptJob(video._id);
  await TranscriptSegment.deleteMany({ videoId: video._id });

  if (video.source === "upload" && video.fileStorageKey) {
    if (video.storageProvider === "r2") {
      deleteR2Object(video.fileStorageKey).catch((e) =>
        console.warn("[VideoDelete] R2 cleanup error:", e.message),
      );
    } else if (video.storageProvider === "local") {
      fs.unlink(path.resolve(process.cwd(), video.fileStorageKey)).catch(() => undefined);
    }
  }

  await video.deleteOne();
  return { id };
}

export async function publishVideo(id, isPublished) {
  const video = await getVideoById(id, { admin: true });

  if (isPublished) {
    const segmentsCount = await TranscriptSegment.countDocuments({ videoId: video._id });

    if (video.transcriptStatus !== "completed" || segmentsCount < 1) {
      throw createHttpError(400, "Cannot publish video before transcript is completed");
    }
  }

  video.isPublished = isPublished;
  if (!isPublished) video.publishWhenReady = false;
  await video.save();
  return video;
}

export async function analyzeVideoTranscript(id) {
  const video = await getVideoById(id, { admin: true });
  const publishWhenReady = video.isPublished || video.publishWhenReady;
  await TranscriptSegment.deleteMany({ videoId: video._id });
  video.isPublished = false;
  video.publishWhenReady = publishWhenReady;
  video.transcriptStatus = "pending";
  video.transcriptSource = "";
  video.transcriptStage = "queued";
  video.transcriptProgress = 0;
  video.transcriptError = "";
  video.bilingualStatus = "none";
  video.bilingualError = "";
  video.bilingualModel = "";
  video.bilingualGeneratedAt = undefined;
  await video.save();

  try {
    await enqueueYoutubeTranscript(video._id);
  } catch (error) {
    video.transcriptStatus = "failed";
    video.transcriptStage = "";
    video.transcriptError = `Could not queue transcript processing: ${error.message}`;
    await video.save();
    throw error;
  }

  return { video, segments: [], transcriptsCount: 0 };
}

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

async function uploadThumbnailBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "meomeo/video_thumbnails", resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        return resolve(result);
      },
    );
    Readable.from(buffer).pipe(stream);
  });
}

export async function updateVideoThumbnail(id, file) {
  const video = await getVideoById(id, { admin: true });
  const buffer = await fs.readFile(file.path);
  const result = await uploadThumbnailBuffer(buffer);
  await fs.unlink(file.path).catch(() => undefined);
  video.thumbnailUrl = result.secure_url || result.url;
  await video.save();
  return video;
}

export async function createUploadedVideo(file, subtitleFile, thumbnailFile, data, adminUser) {
  if (!file) {
    throw createHttpError(400, "Vui lòng chọn file video hoặc audio");
  }

  try {
    const rawTopicId =
      data.topicId && data.topicId !== "__none__" && data.topicId !== "null" && data.topicId !== "undefined"
        ? data.topicId
        : null;
    const topic = rawTopicId ? await assertTopic(rawTopicId, { admin: true }) : await getDefaultTopic();
    const rawBaseName = path.basename(file.originalname, path.extname(file.originalname));
    const title = ((data.title || "").trim() || rawBaseName || "Media Lesson").slice(0, 300);

    const mime = file.mimetype || "";
    const isAudio = mime.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|flac|wma)$/i.test(file.originalname);
    const mediaType = isAudio ? "audio" : "video";
    const defaultMimeType = isAudio ? "audio/mpeg" : "video/mp4";
    const fileMimeType = mime || defaultMimeType;

    // 1. Lấy duration bằng ffprobe
    const duration = await probeVideoDuration(file.path);

    // 2. Xử lý ảnh bìa (thumbnail)
    let thumbnailUrl = "";
    if (thumbnailFile) {
      try {
        const thumbBuf = await fs.readFile(thumbnailFile.path);
        const uploadRes = await uploadThumbnailBuffer(thumbBuf);
        thumbnailUrl = uploadRes.secure_url;
      } catch (err) {
        console.warn("[MediaUpload] Could not upload custom thumbnail:", err.message);
      }
    } else if (!isAudio) {
      try {
        const targetSecond = Math.min(2, Math.max(0.1, duration > 2 ? 1 : duration / 2));
        const thumbBuffer = await extractThumbnail(file.path, targetSecond);
        if (thumbBuffer) {
          const uploadRes = await uploadThumbnailBuffer(thumbBuffer);
          thumbnailUrl = uploadRes.secure_url;
        }
      } catch (err) {
        console.warn("[MediaUpload] Could not generate thumbnail from video:", err.message);
      }
    } else {
      // Default placeholder for audio lessons
      thumbnailUrl = "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80";
    }

    // 3. Upload file vào Cloudflare R2 (fallback sang Local Storage)
    const extension = path.extname(file.originalname).toLowerCase() || (isAudio ? ".mp3" : ".mp4");
    const slug = slugify(rawBaseName) || "lesson";
    const folder = isAudio ? "audio" : "videos";
    const key = `${folder}/${Date.now()}-${slug}${extension}`;

    let storageProvider = "r2";
    let fileStorageKey = key;

    try {
      const fileBuffer = await fs.readFile(file.path);
      await putR2Object({
        key,
        body: fileBuffer,
        contentType: fileMimeType,
        contentLength: file.size,
      });
    } catch (r2Error) {
      console.warn(`[MediaUpload] R2 upload failed, falling back to local:`, r2Error.message);
      const localDir = path.resolve(process.cwd(), `uploads/${folder}`);
      await fs.mkdir(localDir, { recursive: true });
      const localFileName = `${Date.now()}-${slug}${extension}`;
      const localFilePath = path.join(localDir, localFileName);
      await fs.copyFile(file.path, localFilePath);
      storageProvider = "local";
      fileStorageKey = `uploads/${folder}/${localFileName}`;
    }

    // 4. Xử lý Subtitle / Transcript
    let transcriptInputs = [];
    let transcriptSource = "";

    if (subtitleFile) {
      try {
        const subContent = await fs.readFile(subtitleFile.path, "utf-8");
        transcriptInputs = parseSubtitles(subContent);
        if (transcriptInputs.length > 0) {
          transcriptSource = "file";
        }
      } catch (err) {
        console.warn("[MediaUpload] Subtitle parse error:", err.message);
      }
    }

    if (transcriptInputs.length === 0 && data.transcripts) {
      let parsed = [];
      if (typeof data.transcripts === "string") {
        try {
          parsed = JSON.parse(data.transcripts);
        } catch {
          parsed = [];
        }
      } else if (Array.isArray(data.transcripts)) {
        parsed = data.transcripts;
      }
      if (parsed.length > 0) {
        transcriptInputs = parsed;
        transcriptSource = "manual";
      }
    }

    const hasTranscripts = transcriptInputs.length > 0;
    const transcriptStatus = hasTranscripts ? "completed" : "pending";
    const requestedPublish = data.isPublished === true || data.isPublished === "true";

    // 5. Tạo Document VideoLesson
    const video = await VideoLesson.create({
      topicId: topic._id,
      source: "upload",
      title,
      description: data.description || "",
      thumbnailUrl,
      duration,
      storageProvider,
      fileStorageKey,
      fileMimeType,
      mediaType,
      originalFileName: (file.originalname || "").slice(0, 300),
      fileSize: file.size,
      level: data.level || "A2",
      language: data.language || "en-US",
      transcriptStatus,
      transcriptLanguage: "en",
      transcriptSource: hasTranscripts ? transcriptSource : "",
      transcriptStage: hasTranscripts ? "" : "queued",
      transcriptProgress: hasTranscripts ? 100 : 0,
      transcriptError: "",
      publishWhenReady: !hasTranscripts && requestedPublish,
      isPublished: hasTranscripts && requestedPublish,
      createdBy: adminUser?.id || adminUser?._id,
    });

    video.videoUrl = `/api/videos/${video._id}/stream`;
    await video.save();

    // 6. Tạo TranscriptSegments nếu có
    let segments = [];
    if (hasTranscripts) {
      segments = await createTranscriptSegments(video._id, transcriptInputs, transcriptSource);
    }

    return {
      video,
      segments,
      transcriptsCount: segments.length,
    };
  } finally {
    await fs.unlink(file.path).catch(() => undefined);
    if (subtitleFile?.path) {
      await fs.unlink(subtitleFile.path).catch(() => undefined);
    }
    if (thumbnailFile?.path) {
      await fs.unlink(thumbnailFile.path).catch(() => undefined);
    }
  }
}


export async function getVideoStream(id, range) {
  const video = await VideoLesson.findById(id);
  if (!video) throw createHttpError(404, "Video not found");
  if (video.source !== "upload") {
    throw createHttpError(400, "This video does not have an uploaded file");
  }

  const mimeType = video.fileMimeType || "video/mp4";

  if (video.storageProvider === "r2") {
    const normalizedRange = /^bytes=\d*-\d*$/.test(range || "") ? range : undefined;
    try {
      const object = await getR2ObjectStream(video.fileStorageKey, normalizedRange);
      const headers = {
        "Content-Type": object.ContentType || mimeType,
        "Accept-Ranges": "bytes",
      };
      if (object.ContentLength !== undefined) {
        headers["Content-Length"] = object.ContentLength;
      }
      if (object.ContentRange) {
        headers["Content-Range"] = object.ContentRange;
      }
      return {
        stream: object.Body,
        isPartial: Boolean(normalizedRange && object.ContentRange),
        headers,
      };
    } catch (error) {
      throw createHttpError(502, `Could not stream video from R2: ${error.message}`);
    }
  }

  if (video.storageProvider === "local") {
    const fullPath = path.resolve(process.cwd(), video.fileStorageKey);
    let stat;
    try {
      stat = await fs.stat(fullPath);
    } catch {
      throw createHttpError(404, "Local video file not found");
    }

    const fileSize = stat.size;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;
      const fileStream = fsSync.createReadStream(fullPath, { start, end });
      return {
        stream: fileStream,
        isPartial: true,
        headers: {
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunkSize,
          "Content-Type": mimeType,
        },
      };
    }

    return {
      stream: fsSync.createReadStream(fullPath),
      isPartial: false,
      headers: {
        "Content-Length": fileSize,
        "Accept-Ranges": "bytes",
        "Content-Type": mimeType,
      },
    };
  }

  throw createHttpError(500, "Unknown video storage provider");
}
