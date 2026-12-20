import { apiClient } from "../../../services/apiClient.js";

export function explainSegmentRequest(payload) {
  return apiClient.post("/ai-agent/explain-segment", payload);
}

export function dictationCoachRequest(payload) {
  return apiClient.post("/ai-agent/dictation-coach", payload);
}

export function shadowingCoachRequest(payload) {
  return apiClient.post("/ai-agent/shadowing-coach", payload);
}

export function videoRoleplayRequest(payload) {
  return apiClient.post("/ai-agent/video-roleplay", payload);
}

export function dictionaryReviewRequest(payload) {
  return apiClient.post("/ai-agent/dictionary-review", payload);
}

export function curateVideoRequest({ videoId, ...body }) {
  return apiClient.post(`/ai-agent/curate-video/${videoId}`, body);
}

export function curatePendingVideosRequest(body) {
  return apiClient.post("/ai-agent/curate-pending", body);
}

export function dictationProgressCoachRequest(payload) {
  return apiClient.post("/ai-agent/dictation-progress-coach", payload);
}

export function virtualTeacherRequest(payload) {
  return apiClient.post("/ai-agent/virtual-teacher", payload);
}

export function videoToBlogRequest({ videoId, ...body }) {
  return apiClient.post(`/ai-agent/video-to-blog/${videoId}`, body);
}

export function speakingExamStartRequest(payload) {
  return apiClient.post("/ai-agent/speaking-exam/start", payload);
}

export function speakingExamTurnRequest(formData) {
  return apiClient.post("/ai-agent/speaking-exam/turn", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
}

export function speakingExamEvaluateRequest(payload) {
  return apiClient.post("/ai-agent/speaking-exam/evaluate", payload);
}

export function speakingExamTtsRequest(payload) {
  return apiClient.post("/ai-agent/speaking-exam/tts", payload);
}
