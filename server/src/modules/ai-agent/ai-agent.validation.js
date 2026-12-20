import { z } from "zod";

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId");
const providerEnum = z.enum(["auto", "deepseek", "openai"]).optional().default("auto");

export const explainSegmentSchema = z.object({
  body: z.object({
    segmentId: objectIdSchema,
    force: z.boolean().optional().default(false),
    provider: providerEnum,
  }),
});

export const dictationCoachSchema = z.object({
  body: z.object({
    segmentId: objectIdSchema,
    userAnswer: z.string().max(2000).default(""),
    revealedWordIndexes: z.array(z.number().int().nonnegative()).max(200).optional().default([]),
    provider: providerEnum,
  }),
});

export const shadowingCoachSchema = z.object({
  body: z.object({
    segmentId: objectIdSchema,
    pronunciationScore: z.number().min(0).max(100),
    accuracyScore: z.number().min(0).max(100).optional().default(0),
    fluencyScore: z.number().min(0).max(100).optional().default(0),
    completenessScore: z.number().min(0).max(100).optional().default(0),
    recognizedText: z.string().max(2000).optional().default(""),
    words: z
      .array(
        z.object({
          word: z.string(),
          accuracyScore: z.number().optional().default(0),
          errorType: z.string().optional().default("None"),
          color: z.string().optional(),
        }),
      )
      .max(200)
      .optional()
      .default([]),
    provider: providerEnum,
  }),
});

export const videoRoleplaySchema = z.object({
  body: z.object({
    videoId: objectIdSchema,
    action: z.enum(["start", "reply"]),
    persona: z.enum(["partner", "character", "debate"]).optional().default("partner"),
    history: z
      .array(
        z.object({
          role: z.enum(["assistant", "user"]),
          content: z.string().min(1).max(2000),
        }),
      )
      .max(24)
      .optional()
      .default([]),
    userMessage: z.string().max(1500).optional().default(""),
    targetPhrases: z.array(z.string().max(160)).max(12).optional().default([]),
    provider: providerEnum,
  }),
});

export const dictionaryReviewSchema = z.object({
  body: z.object({
    words: z.array(z.string().trim().min(1).max(160)).min(2, "Chọn ít nhất 2 từ để ôn tập").max(15),
    mode: z.enum(["story", "quiz"]).default("story"),
    provider: providerEnum,
  }),
});

export const curateVideoSchema = z.object({
  params: z.object({
    videoId: objectIdSchema,
  }),
  body: z.object({
    mergeSegments: z.boolean().optional().default(true),
    autoTag: z.boolean().optional().default(true),
    extractTakeaways: z.boolean().optional().default(true),
    provider: providerEnum,
  }),
});

export const videoToBlogSchema = z.object({
  params: z.object({
    videoId: objectIdSchema,
  }),
  body: z.object({
    publish: z.boolean().optional().default(false),
    questionCount: z.number().int().min(2).max(8).optional().default(4),
    provider: providerEnum,
  }),
});

export const dictationProgressSchema = z.object({
  body: z.object({
    sessionId: z.string().trim().min(1).max(120),
    provider: providerEnum,
  }),
});

export const virtualTeacherSchema = z.object({
  body: z.object({
    sessionId: z.string().trim().min(1).max(120),
    provider: providerEnum,
  }),
});

export const curatePendingVideosSchema = z.object({
  body: z.object({
    limit: z.number().int().min(1).max(25).optional().default(10),
    provider: providerEnum,
  }),
});

export const speakingExamStartSchema = z.object({
  body: z.object({
    videoId: objectIdSchema.optional(),
    customTopic: z.string().trim().max(240).optional().default(""),
    examStyle: z.enum(["ielts", "interview", "debate"]).optional().default("ielts"),
    maxTurns: z.number().int().min(2).max(5).optional().default(3),
    provider: providerEnum,
  }),
});

export const speakingExamTurnPayloadSchema = z.object({
  videoId: objectIdSchema.optional(),
  topicTitle: z.string().trim().min(1).max(300),
  examStyle: z.enum(["ielts", "interview", "debate"]).optional().default("ielts"),
  turnIndex: z.number().int().min(1).max(6),
  maxTurns: z.number().int().min(2).max(5).default(3),
  currentQuestionEn: z.string().trim().max(1000).optional().default(""),
  history: z
    .array(
      z.object({
        role: z.enum(["assistant", "user"]),
        content: z.string().min(1).max(2500),
      }),
    )
    .max(20)
    .optional()
    .default([]),
  targetVocabulary: z.array(z.string().max(160)).max(12).optional().default([]),
  provider: providerEnum,
});

export const speakingExamEvaluateSchema = z.object({
  body: z.object({
    topicTitle: z.string().trim().min(1).max(300),
    examStyle: z.enum(["ielts", "interview", "debate"]).optional().default("ielts"),
    turns: z
      .array(
        z.object({
          questionEn: z.string().default(""),
          userTranscript: z.string().min(1),
          upgradedC1En: z.string().default(""),
          pronunciationScore: z.number().min(0).max(100).default(75),
          accuracyScore: z.number().min(0).max(100).default(75),
          fluencyScore: z.number().min(0).max(100).default(75),
          prosodyScore: z.number().min(0).max(100).default(75),
          weakWords: z.array(z.string()).optional().default([]),
        }),
      )
      .min(1)
      .max(8),
    provider: providerEnum,
  }),
});

export const speakingExamTtsSchema = z.object({
  body: z.object({
    text: z.string().trim().min(1).max(1200),
    role: z.enum(["examiner", "model_c1"]).optional().default("model_c1"),
  }),
});

