import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { upload } from "../../middlewares/upload.middleware.js";
import {
  curatePendingVideosController,
  curateVideoController,
  dictationCoachController,
  dictationProgressCoachController,
  dictionaryReviewController,
  explainSegmentController,
  shadowingCoachController,
  speakingExamEvaluateController,
  speakingExamStartController,
  speakingExamTtsController,
  speakingExamTurnController,
  videoRoleplayController,
  videoToBlogController,
  virtualTeacherController,
} from "./ai-agent.controller.js";
import {
  curatePendingVideosSchema,
  curateVideoSchema,
  dictationCoachSchema,
  dictationProgressSchema,
  dictionaryReviewSchema,
  explainSegmentSchema,
  shadowingCoachSchema,
  speakingExamEvaluateSchema,
  speakingExamStartSchema,
  speakingExamTtsSchema,
  videoRoleplaySchema,
  videoToBlogSchema,
  virtualTeacherSchema,
} from "./ai-agent.validation.js";

const router = Router();

// Learner-facing AI endpoints
router.post("/explain-segment", validate(explainSegmentSchema), explainSegmentController);
router.post("/dictation-coach", validate(dictationCoachSchema), dictationCoachController);
router.post("/dictation-progress-coach", validate(dictationProgressSchema), dictationProgressCoachController);
router.post("/virtual-teacher", validate(virtualTeacherSchema), virtualTeacherController);
router.post("/shadowing-coach", validate(shadowingCoachSchema), shadowingCoachController);
router.post("/video-roleplay", validate(videoRoleplaySchema), videoRoleplayController);
router.post("/dictionary-review", validate(dictionaryReviewSchema), dictionaryReviewController);

// Realtime Voice-to-Voice Speaking Examiner endpoints
router.post("/speaking-exam/start", validate(speakingExamStartSchema), speakingExamStartController);
router.post("/speaking-exam/turn", upload.single("audio"), speakingExamTurnController);
router.post("/speaking-exam/evaluate", validate(speakingExamEvaluateSchema), speakingExamEvaluateController);
router.post("/speaking-exam/tts", validate(speakingExamTtsSchema), speakingExamTtsController);

// Admin-only content curation endpoints
router.post("/curate-video/:videoId", requireAuth, requireRole("admin"), validate(curateVideoSchema), curateVideoController);
router.post("/curate-pending", requireAuth, requireRole("admin"), validate(curatePendingVideosSchema), curatePendingVideosController);
router.post("/video-to-blog/:videoId", requireAuth, requireRole("admin"), validate(videoToBlogSchema), videoToBlogController);

export default router;
