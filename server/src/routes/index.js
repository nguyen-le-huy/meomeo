import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireRole } from "../middlewares/role.middleware.js";
import authRoutes from "../modules/auth/auth.routes.js";
import userRoutes from "../modules/users/user.routes.js";
import topicRoutes from "../modules/topics/topic.routes.js";
import videoRoutes from "../modules/videos/video.routes.js";
import transcriptRoutes from "../modules/transcripts/transcript.routes.js";
import dictationRoutes from "../modules/dictation/dictation.routes.js";
import shadowingRoutes from "../modules/shadowing/shadowing.routes.js";
import youtubeRoutes from "../modules/youtube/youtube.routes.js";
import bilingualRoutes from "../modules/bilingual/bilingual.routes.js";
import readingRoutes from "../modules/readings/reading.routes.js";
import dictionaryRoutes from "../modules/dictionary/dictionary.routes.js";
import aiAgentRoutes from "../modules/ai-agent/ai-agent.routes.js";

const router = Router();

// Public auth & external webhook routes
router.use("/auth", authRoutes);

// All other API endpoints require an authenticated admin account
router.use(requireAuth, requireRole("admin"));

router.use("/users", userRoutes);
router.use("/topics", topicRoutes);
router.use("/videos", videoRoutes);
router.use("/videos", bilingualRoutes);
router.use("/transcripts", transcriptRoutes);
router.use("/dictation", dictationRoutes);
router.use("/shadowing", shadowingRoutes);
router.use("/youtube", youtubeRoutes);
router.use("/readings", readingRoutes);
router.use("/dictionary", dictionaryRoutes);
router.use("/ai-agent", aiAgentRoutes);

export default router;
