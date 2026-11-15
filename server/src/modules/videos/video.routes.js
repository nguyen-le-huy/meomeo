import { Router } from "express";
import os from "node:os";
import multer from "multer";
import {
  analyzeVideoTranscriptController,
  createUploadedVideoController,
  createVideoController,
  deleteVideoController,
  getVideoDetailController,
  getVideoStreamController,
  getVideoTranscriptsController,
  getVideosController,
  publishVideoController,
  updateVideoController,
  updateVideoThumbnailController,
} from "./video.controller.js";
import {
  createVideoSchema,
  publishVideoSchema,
  updateVideoSchema,
  videoIdParamSchema,
  videoQuerySchema,
} from "./video.validation.js";
import { optionalAuth, requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";

const videoUpload = multer({
  dest: os.tmpdir(),
  limits: {
    fileSize: 500 * 1024 * 1024,
  },
  fileFilter(req, file, cb) {
    if (file.fieldname === "video") {
      const isVideo = file.mimetype.startsWith("video/") || /\.(mp4|mkv|webm|mov|m4v)$/i.test(file.originalname);
      const isAudio = file.mimetype.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|flac|wma)$/i.test(file.originalname);
      if (!isVideo && !isAudio) {
        return cb(new Error("Chỉ chấp nhận file video (.mp4, .webm, .mkv, .mov) hoặc file audio (.mp3, .wav, .m4a, .aac, .ogg, .flac)"));
      }
    }
    if (file.fieldname === "thumbnail") {
      if (!file.mimetype.startsWith("image/") && !/\.(jpg|jpeg|png|webp)$/i.test(file.originalname)) {
        return cb(new Error("Chỉ chấp nhận file ảnh (.jpg, .png, .webp) làm thumbnail"));
      }
    }
    if (file.fieldname === "subtitle") {
      if (!/\.(srt|vtt)$/i.test(file.originalname)) {
        return cb(new Error("Chỉ chấp nhận file phụ đề (.srt, .vtt)"));
      }
    }
    cb(null, true);
  },
});

const router = Router();

router.get("/", optionalAuth, validate(videoQuerySchema), getVideosController);
router.get("/:id", optionalAuth, validate(videoIdParamSchema), getVideoDetailController);
router.get("/:id/stream", optionalAuth, validate(videoIdParamSchema), getVideoStreamController);
router.get("/:id/transcripts", optionalAuth, validate(videoIdParamSchema), getVideoTranscriptsController);
router.post("/", requireAuth, requireRole("admin"), validate(createVideoSchema), createVideoController);
router.post(
  "/upload",
  requireAuth,
  requireRole("admin"),
  videoUpload.fields([
    { name: "video", maxCount: 1 },
    { name: "subtitle", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]),
  createUploadedVideoController,
);
router.patch("/:id", requireAuth, requireRole("admin"), validate(updateVideoSchema), updateVideoController);
router.patch(
  "/:id/thumbnail",
  requireAuth,
  requireRole("admin"),
  validate(videoIdParamSchema),
  videoUpload.single("thumbnail"),
  updateVideoThumbnailController,
);
router.delete("/:id", requireAuth, requireRole("admin"), validate(videoIdParamSchema), deleteVideoController);
router.post(
  "/:id/analyze-transcript",
  requireAuth,
  requireRole("admin"),
  validate(videoIdParamSchema),
  analyzeVideoTranscriptController,
);
router.patch("/:id/publish", requireAuth, requireRole("admin"), validate(publishVideoSchema), publishVideoController);

export default router;
