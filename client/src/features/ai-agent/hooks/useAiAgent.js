import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  curatePendingVideosRequest,
  curateVideoRequest,
  dictationCoachRequest,
  dictationProgressCoachRequest,
  dictionaryReviewRequest,
  explainSegmentRequest,
  shadowingCoachRequest,
  speakingExamEvaluateRequest,
  speakingExamStartRequest,
  speakingExamTtsRequest,
  speakingExamTurnRequest,
  videoRoleplayRequest,
  videoToBlogRequest,
  virtualTeacherRequest,
} from "../services/aiAgentApi.js";

export function useExplainSegment() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await explainSegmentRequest(payload);
      return response.data.data;
    },
  });
}

export function useDictationCoach() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await dictationCoachRequest(payload);
      return response.data.data;
    },
  });
}

export function useShadowingCoach() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await shadowingCoachRequest(payload);
      return response.data.data;
    },
  });
}

export function useVideoRoleplay() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await videoRoleplayRequest(payload);
      return response.data.data;
    },
  });
}

export function useDictionaryReview() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await dictionaryReviewRequest(payload);
      return response.data.data;
    },
  });
}

export function useCurateVideo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await curateVideoRequest(payload);
      return response.data.data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["videos"] });
      queryClient.invalidateQueries({ queryKey: ["video", variables.videoId] });
      queryClient.invalidateQueries({ queryKey: ["video-segments", variables.videoId] });
      queryClient.invalidateQueries({ queryKey: ["bilingual-video", variables.videoId] });
    },
  });
}

export function useVideoToBlog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await videoToBlogRequest(payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["readings"] });
    },
  });
}

export function useCuratePendingVideos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await curatePendingVideosRequest(payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["videos"] });
    },
  });
}

export function useDictationProgressCoach() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await dictationProgressCoachRequest(payload);
      return response.data.data;
    },
  });
}

export function useVirtualTeacher() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await virtualTeacherRequest(payload);
      return response.data.data;
    },
  });
}

export function useSpeakingExamStart() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await speakingExamStartRequest(payload);
      return response.data.data;
    },
  });
}

export function useSpeakingExamTurn() {
  return useMutation({
    mutationFn: async (formData) => {
      const response = await speakingExamTurnRequest(formData);
      return response.data.data;
    },
  });
}

export function useSpeakingExamEvaluate() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await speakingExamEvaluateRequest(payload);
      return response.data.data;
    },
  });
}

export function useSpeakingExamTts() {
  return useMutation({
    mutationFn: async (payload) => {
      const response = await speakingExamTtsRequest(payload);
      return response.data.data;
    },
  });
}
