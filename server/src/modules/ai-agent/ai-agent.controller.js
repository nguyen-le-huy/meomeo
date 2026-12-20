import { asyncHandler } from "../../utils/asyncHandler.js";
import { successResponse } from "../../utils/apiResponse.js";
import { createHttpError } from "../../utils/createHttpError.js";
import {
  coachDictation,
  coachShadowing,
  convertVideoToBlog,
  curatePendingVideos,
  curateVideoLesson,
  explainSegment,
  generateDictionaryReview,
  runVideoRoleplay,
} from "./ai-agent.service.js";
import { coachDictationProgress, getVirtualTeacherReport } from "./ai-agent.progress.service.js";
import {
  evaluateSpeakingExam,
  processSpeakingExamTurn,
  startSpeakingExam,
  synthesizeExamSpeech,
} from "./ai-agent.speaking.service.js";
import { speakingExamTurnPayloadSchema } from "./ai-agent.validation.js";

export const explainSegmentController = asyncHandler(async (req, res) => {
  const result = await explainSegment(req.validated.body);
  return successResponse(res, "Đã phân tích câu phụ đề", result);
});

export const dictationCoachController = asyncHandler(async (req, res) => {
  const result = await coachDictation(req.validated.body);
  return successResponse(res, "Đã phân tích lỗi nghe", result);
});

export const shadowingCoachController = asyncHandler(async (req, res) => {
  const result = await coachShadowing(req.validated.body);
  return successResponse(res, "Đã tạo hướng dẫn phát âm", result);
});

export const videoRoleplayController = asyncHandler(async (req, res) => {
  const result = await runVideoRoleplay(req.validated.body);
  return successResponse(res, "Phản hồi hội thoại AI", result);
});

export const dictionaryReviewController = asyncHandler(async (req, res) => {
  const result = await generateDictionaryReview(req.validated.body);
  return successResponse(res, "Đã tạo bài ôn tập từ vựng", result);
});

export const curateVideoController = asyncHandler(async (req, res) => {
  const result = await curateVideoLesson(req.validated.params.videoId, req.validated.body);
  return successResponse(res, "Đã chuẩn hóa học liệu bằng AI", result);
});

export const curatePendingVideosController = asyncHandler(async (req, res) => {
  const result = await curatePendingVideos(req.validated.body);
  return successResponse(res, "Đã chuẩn hóa các bài chưa phân loại bằng AI", result);
});

export const videoToBlogController = asyncHandler(async (req, res) => {
  const result = await convertVideoToBlog(req.validated.params.videoId, req.validated.body, req.user);
  return successResponse(res, "Đã tạo bài Blog từ video", result, 201);
});

export const dictationProgressCoachController = asyncHandler(async (req, res) => {
  const result = await coachDictationProgress(req.validated.body);
  return successResponse(res, "Đã phân tích tiến độ dictation", result);
});

export const virtualTeacherController = asyncHandler(async (req, res) => {
  const result = await getVirtualTeacherReport(req.validated.body);
  return successResponse(res, "Đã tạo báo cáo giáo viên ảo", result);
});

export const speakingExamStartController = asyncHandler(async (req, res) => {
  const result = await startSpeakingExam(req.validated.body);
  return successResponse(res, "Đã khởi tạo phòng thi Speaking", result);
});

export const speakingExamTurnController = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw createHttpError(400, "Thiếu file âm thanh ghi âm câu trả lời.");
  }

  let parsedPayload = {};
  try {
    parsedPayload = typeof req.body?.payload === "string" ? JSON.parse(req.body.payload) : req.body;
  } catch {
    throw createHttpError(400, "Dữ liệu payload không hợp lệ.");
  }

  const validated = speakingExamTurnPayloadSchema.safeParse(parsedPayload);
  if (!validated.success) {
    throw createHttpError(400, "Tham số lượt thi không hợp lệ.");
  }

  const result = await processSpeakingExamTurn(req.file, validated.data);
  return successResponse(res, "Đã xử lý lượt trả lời Speaking", result);
});

export const speakingExamEvaluateController = asyncHandler(async (req, res) => {
  const result = await evaluateSpeakingExam(req.validated.body);
  return successResponse(res, "Đã tổng hợp báo cáo chẩn đoán 4 tiêu chí", result);
});

export const speakingExamTtsController = asyncHandler(async (req, res) => {
  const result = await synthesizeExamSpeech(req.validated.body);
  return successResponse(res, "Đã tạo giọng đọc mẫu", result);
});
