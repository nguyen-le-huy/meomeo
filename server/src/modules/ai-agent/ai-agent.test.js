import test from "node:test";
import assert from "node:assert/strict";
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
  speakingExamTurnPayloadSchema,
  videoRoleplaySchema,
  videoToBlogSchema,
  virtualTeacherSchema,
} from "./ai-agent.validation.js";

const validId = "507f1f77bcf86cd799439011";

test("ai-agent validation schemas accept valid payloads and apply defaults", () => {
  const explain = explainSegmentSchema.parse({ body: { segmentId: validId } });
  assert.equal(explain.body.force, false);
  assert.equal(explain.body.provider, "auto");

  const dictation = dictationCoachSchema.parse({
    body: { segmentId: validId, userAnswer: "what is happen to me", revealedWordIndexes: [2] },
  });
  assert.deepEqual(dictation.body.revealedWordIndexes, [2]);

  const shadowing = shadowingCoachSchema.parse({
    body: {
      segmentId: validId,
      pronunciationScore: 74,
      words: [{ word: "world", accuracyScore: 55, errorType: "Mispronunciation" }],
    },
  });
  assert.equal(shadowing.body.words.length, 1);

  const roleplay = videoRoleplaySchema.parse({
    body: { videoId: validId, action: "start", persona: "debate" },
  });
  assert.equal(roleplay.body.persona, "debate");

  const review = dictionaryReviewSchema.parse({
    body: { words: ["resilient", "breakthrough", "nuance"], mode: "quiz" },
  });
  assert.equal(review.body.mode, "quiz");

  const curate = curateVideoSchema.parse({
    params: { videoId: validId },
    body: {},
  });
  assert.equal(curate.body.mergeSegments, true);
  assert.equal(curate.body.autoTag, true);
  assert.equal(curate.body.extractTakeaways, true);

  const toBlog = videoToBlogSchema.parse({
    params: { videoId: validId },
    body: { publish: true },
  });
  assert.equal(toBlog.body.questionCount, 4);
  assert.equal(toBlog.body.publish, true);
});

test("dictationProgressSchema and virtualTeacherSchema validate sessionId and provider defaults", () => {
  const progress = dictationProgressSchema.parse({ body: { sessionId: "guest-123" } });
  assert.equal(progress.body.sessionId, "guest-123");
  assert.equal(progress.body.provider, "auto");

  const teacher = virtualTeacherSchema.parse({ body: { sessionId: "guest-123", provider: "deepseek" } });
  assert.equal(teacher.body.provider, "deepseek");

  assert.throws(() => dictationProgressSchema.parse({ body: { sessionId: "" } }));
  assert.throws(() => virtualTeacherSchema.parse({ body: {} }));
  assert.throws(() => virtualTeacherSchema.parse({ body: { sessionId: "x", provider: "unknown" } }));
});

test("curatePendingVideosSchema applies default limit and rejects out-of-range limit", () => {
  const parsed = curatePendingVideosSchema.parse({ body: {} });
  assert.equal(parsed.body.limit, 10);
  assert.equal(parsed.body.provider, "auto");

  assert.throws(() => curatePendingVideosSchema.parse({ body: { limit: 0 } }));
  assert.throws(() => curatePendingVideosSchema.parse({ body: { limit: 26 } }));
});

test("dictionaryReviewSchema rejects fewer than 2 words", () => {
  assert.throws(() => {
    dictionaryReviewSchema.parse({ body: { words: ["onlyone"], mode: "story" } });
  });
});

test("speaking-exam schemas validate start, turn payload, evaluate, and tts requests", () => {
  const start = speakingExamStartSchema.parse({
    body: { videoId: validId, examStyle: "debate" },
  });
  assert.equal(start.body.maxTurns, 3);
  assert.equal(start.body.examStyle, "debate");

  const turnPayload = speakingExamTurnPayloadSchema.parse({
    topicTitle: "AI & Future of Work",
    turnIndex: 2,
    maxTurns: 3,
    history: [{ role: "assistant", content: "How is AI changing your job?" }],
  });
  assert.equal(turnPayload.turnIndex, 2);

  const evaluate = speakingExamEvaluateSchema.parse({
    body: {
      topicTitle: "AI & Future of Work",
      turns: [
        {
          questionEn: "How is AI changing your job?",
          userTranscript: "It helps me write code much faster.",
          pronunciationScore: 82,
          fluencyScore: 79,
        },
      ],
    },
  });
  assert.equal(evaluate.body.turns.length, 1);

  const tts = speakingExamTtsSchema.parse({
    body: { text: "From my perspective, AI significantly boosts productivity." },
  });
  assert.equal(tts.body.role, "model_c1");
});
