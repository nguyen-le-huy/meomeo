import { z } from "zod";
import { callAiJson } from "./ai-agent.llm.js";
import { DictationAttempt } from "../dictation/dictationAttempt.model.js";
import { ShadowingAttempt } from "../shadowing/shadowingAttempt.model.js";
import { DictionaryHistory } from "../dictionary/dictionaryHistory.model.js";
import { TranscriptSegment } from "../transcripts/transcriptSegment.model.js";
import { VideoLesson } from "../videos/video.model.js";
import { createHttpError } from "../../utils/createHttpError.js";

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// 8. Personalized Dictation Progress Coach
// Aggregates DictationAttempt history for a session, asks the LLM to find
// recurring listening-error patterns, and returns a targeted practice plan.
// ---------------------------------------------------------------------------
const dictationProgressOutputSchema = z.object({
  summaryVi: z.string().min(1),
  accuracyTrend: z.object({
    latestScore: z.number().min(0).max(100),
    averageScore: z.number().min(0).max(100),
    direction: z.enum(["improving", "declining", "stable", "not_enough_data"]),
  }),
  errorPatterns: z
    .array(
      z.object({
        pattern: z.string().min(1),
        category: z.string().min(1),
        occurrences: z.number().int().min(1),
        examples: z.array(z.string()).default([]),
        tipVi: z.string().min(1),
      }),
    )
    .default([]),
  recommendedVideoIds: z.array(z.string()).default([]),
  nextStepVi: z.string().min(1),
});

const MAX_ATTEMPTS_FOR_ANALYSIS = 120;

export async function coachDictationProgress({ sessionId, provider = "auto" }) {
  if (!sessionId) throw createHttpError(400, "Thiếu sessionId");

  const [attempts, videos] = await Promise.all([
    DictationAttempt.find({ sessionId }).sort({ createdAt: -1 }).limit(MAX_ATTEMPTS_FOR_ANALYSIS).lean(),
    VideoLesson.find({ isPublished: true })
      .select("title level aiTakeaways.youtubeVideoId youtubeVideoId")
      .sort({ viewCount: -1 })
      .limit(40)
      .lean(),
  ]);

  if (!attempts.length) {
    throw createHttpError(404, "Bạn chưa làm bài dictation nào. Hãy luyện vài câu trước nhé!");
  }

  const scores = attempts.map((a) => a.score || 0);
  const averageScore = Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
  const latestScore = scores[0] || 0;
  const recentAvgCount = Math.min(5, scores.length);
  const olderAvgCount = Math.min(5, Math.max(0, scores.length - recentAvgCount));
  const recentAvg =
    scores.slice(0, recentAvgCount).reduce((sum, s) => sum + s, 0) / Math.max(1, recentAvgCount);
  const olderAvg =
    scores.slice(recentAvgCount, recentAvgCount + olderAvgCount).reduce((sum, s) => sum + s, 0) /
    Math.max(1, olderAvgCount);

  let direction = "stable";
  if (scores.length < 6) direction = "not_enough_data";
  else if (recentAvg - olderAvg >= 5) direction = "improving";
  else if (olderAvg - recentAvg >= 5) direction = "declining";

  // Compact mistake digest for the LLM: per-attempt word pairs.
  const mistakeLines = attempts
    .slice(0, 60)
    .map((attempt, idx) => {
      const mistakes = (attempt.mistakes || [])
        .slice(0, 6)
        .map((m) => `"${m.expected}"→"${m.actual || "(bỏ trống)"}"`);
      if (!mistakes.length) return `${idx + 1}. [${attempt.difficulty}] score=${attempt.score} (đúng hết)`;
      return `${idx + 1}. [${attempt.difficulty}] score=${attempt.score} sai: ${mistakes.join(", ")}`;
    })
    .join("\n");

  const weakSegmentIds = [
    ...new Set(attempts.filter((a) => (a.score || 0) < 70).map((a) => String(a.segmentId))),
  ].slice(0, 20);

  const weakSegments = weakSegmentIds.length
    ? await TranscriptSegment.find({ _id: { $in: weakSegmentIds } })
        .select("text videoId")
        .lean()
    : [];

  const videoCatalog = videos
    .map((v) => `- id: ${v._id} | ${v.title} (Level ${v.level || "B1"})`)
    .join("\n");

  const { data, provider: usedProvider } = await callAiJson({
    provider,
    schema: dictationProgressOutputSchema,
    maxTokens: 3000,
    messages: [
      {
        role: "system",
        content: `Bạn là AI Dictation Progress Coach trên nền tảng LangPro.
Dữ liệu: lịch sử bài nghe chép chính tả của MỘT học viên (mới nhất đứng đầu, "sai" là cặp từ expected→actual).
Nhiệm vụ:
1. Nhận diện 2-4 PATTERN lỗi lặp lại (theo loại: âm cuối -ed/-s, nối âm, từ đồng âm, từ vựng chưa biết, số nhiều, bỏ sót từ chức năng to/of/and...).
2. Cho mỗi pattern: tần suất, vài ví dụ tiêu biểu nhất, và 1 mẹo luyện tập cụ thể.
3. Gợi ý tối đa 3 video phù hợp từ danh mục có sẵn (dùng ĐÚNG "id" trong danh mục, ưu tiên level thấp hơn 1 bậc nếu đang yếu).
4. Đưa ra 1 hành động cụ thể nên làm ngay ("nextStepVi").

Trả về ĐÚNG JSON:
{
  "summaryVi": "Đánh giá tổng quan 2-3 câu về khả năng nghe hiện tại",
  "accuracyTrend": { "latestScore": 72, "averageScore": 65, "direction": "improving" },
  "errorPatterns": [
    {
      "pattern": "Nhầm đuôi âm -ed / -s",
      "category": "word-endings",
      "occurrences": 8,
      "examples": ["work→worked", "want→wanted"],
      "tipVi": "Mẹo luyện tập cụ thể bằng tiếng Việt"
    }
  ],
  "recommendedVideoIds": ["id1", "id2"],
  "nextStepVi": "Hành động nên làm ngay"
}
Lưu ý: latestScore/averageScore là số để bạn điền vào, hãy dùng số thống kê đã cho ở dưới, không bịa.`,
      },
      {
        role: "user",
        content: `Thống kê: tổng ${attempts.length} lần làm, điểm mới nhất ${latestScore}, điểm trung bình ${averageScore}, xu hướng đo được: ${direction}.
Danh mục video đề xuất:
${videoCatalog || "(trống)"}

Câu học viên hay yếu (score < 70):
${weakSegments.map((s) => `"${s.text}"`).join("\n") || "(không có)"}

Lịch sử attempts (mới nhất đầu):
${mistakeLines}`,
      },
    ],
  });

  // Only keep video ids that actually exist in the catalog.
  const validVideoIds = new Set(videos.map((v) => String(v._id)));
  const recommendedVideoIds = (data.recommendedVideoIds || [])
    .map((id) => String(id))
    .filter((id) => validVideoIds.has(id))
    .slice(0, 3);

  const recommendedVideos = recommendedVideoIds.map((id) => {
    const v = videos.find((item) => String(item._id) === id);
    return {
      id: v._id,
      title: v.title,
      level: v.level || "B1",
      thumbnailUrl: `https://i.ytimg.com/vi/${v.youtubeVideoId}/mqdefault.jpg`,
    };
  });

  return {
    ...data,
    accuracyTrend: {
      ...data.accuracyTrend,
      latestScore,
      averageScore,
      direction,
    },
    attemptsAnalyzed: attempts.length,
    recommendedVideos,
    provider: usedProvider,
  };
}

// ---------------------------------------------------------------------------
// 9. Virtual Teacher — combined daily report across dictation, shadowing and
// dictionary lookups, with a study plan. Reads anonymous sessionId only.
// ---------------------------------------------------------------------------
const virtualTeacherOutputSchema = z.object({
  headlineVi: z.string().min(1),
  overallVi: z.string().min(1),
  stats: z.object({
    dictationAttempts: z.number().int().min(0),
    dictationAvgScore: z.number().min(0).max(100),
    shadowingAttempts: z.number().int().min(0),
    shadowingAvgScore: z.number().min(0).max(100),
    dictionaryLookups: z.number().int().min(0),
  }),
  strengthsVi: z.array(z.string().min(1)).default([]),
  weaknessesVi: z.array(z.string().min(1)).default([]),
  plan: z
    .array(
      z.object({
        step: z.string().min(1),
        detailVi: z.string().min(1),
      }),
    )
    .default([]),
  motivationVi: z.string().min(1),
});

export async function getVirtualTeacherReport({ sessionId, provider = "auto" }) {
  if (!sessionId) throw createHttpError(400, "Thiếu sessionId");

  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const [dictationAttempts, shadowingAttempts, lookups] = await Promise.all([
    DictationAttempt.find({ sessionId, createdAt: { $gte: since } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    ShadowingAttempt.find({ sessionId, createdAt: { $gte: since } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    DictionaryHistory.aggregate([
      { $match: { sessionId, updatedAt: { $gte: since } } },
      { $sort: { updatedAt: -1 } },
      { $limit: 40 },
      { $project: { query: 1, normalizedQuery: 1, _id: 0 } },
    ]),
  ]);

  if (!dictationAttempts.length && !shadowingAttempts.length && !lookups.length) {
    throw createHttpError(404, "Chưa có hoạt động học nào trong 14 ngày qua.");
  }

  const dictAvg = dictationAttempts.length
    ? Math.round(dictationAttempts.reduce((sum, a) => sum + (a.score || 0), 0) / dictationAttempts.length)
    : 0;
  const shadAvg = shadowingAttempts.length
    ? Math.round(
        shadowingAttempts.reduce((sum, a) => sum + (a.pronunciationScore || 0), 0) /
          shadowingAttempts.length,
      )
    : 0;

  const dictationMistakeLines = dictationAttempts
    .slice(0, 40)
    .map((attempt, idx) => {
      const mistakes = (attempt.mistakes || [])
        .slice(0, 5)
        .map((m) => `"${m.expected}"→"${m.actual || "(bỏ trống)"}"`);
      return mistakes.length
        ? `${idx + 1}. score=${attempt.score} sai: ${mistakes.join(", ")}`
        : `${idx + 1}. score=${attempt.score} (đúng)`;
    })
    .join("\n");

  const shadowingLines = shadowingAttempts
    .slice(0, 30)
    .map(
      (attempt, idx) =>
        `${idx + 1}. "${attempt.referenceText}" → phát âm ${attempt.pronunciationScore}/100 (chuẩn xác ${attempt.accuracyScore}, trọn vẹn ${attempt.completenessScore})`,
    )
    .join("\n");

  const { data, provider: usedProvider } = await callAiJson({
    provider,
    schema: virtualTeacherOutputSchema,
    maxTokens: 3000,
    messages: [
      {
        role: "system",
        content: `Bạn là "giáo viên ảo" thân thiện trên LangPro — nền tảng học tiếng Anh qua Dictation & Shadowing.
Dữ liệu 14 ngày gần nhất của MỘT học viên (không có tài khoản, chỉ có sessionId). Soạn một BÁO CÁO HỌC TẬP cá nhân bằng tiếng Việt.

Trả về ĐÚNG JSON:
{
  "headlineVi": "Tiêu đề báo cáo ngắn gọn, cá nhân hóa (VD: 'Tuần này bạn nghe tốt hơn rõ rệt!')",
  "overallVi": "Nhận xét tổng quan 2-3 câu",
  "stats": { "dictationAttempts": 12, "dictationAvgScore": 70, "shadowingAttempts": 5, "shadowingAvgScore": 80, "dictionaryLookups": 9 },
  "strengthsVi": ["Điểm mạnh 1", "Điểm mạnh 2"],
  "weaknessesVi": ["Điểm yếu cần cải thiện 1", "Điểm yếu cần cải thiện 2"],
  "plan": [
    { "step": "Bước 1: tiêu đề ngắn", "detailVi": "Chi tiết hành động cụ thể (nghe lại câu X, luyện shadowing video Y...)" }
  ],
  "motivationVi": "1 câu động viên"
}
Lưu ý: điền số liệu thống kê ĐÃ CHO ở dưới vào "stats", không bịa. Kế hoạch 3-4 bước, mỗi bước nêu cụ thể cách luyện với đúng dạng bài của LangPro (Dictation / Shadowing / từ vựng đã tra).`,
      },
      {
        role: "user",
        content: `Dictation: ${dictationAttempts.length} lần, điểm TB ${dictAvg}.
Lịch sử dictation:
${dictationMistakeLines || "(không có)"}

Shadowing: ${shadowingAttempts.length} lần, điểm phát âm TB ${shadAvg}.
Lịch sử shadowing:
${shadowingLines || "(không có)"}

Từ đã tra (${lookups.length}): ${lookups.map((l) => l.query).join(", ") || "(không có)"}`,
      },
    ],
  });

  // Recommend published videos matching the learner's current level band.
  const levelBand =
    dictAvg >= 85 ? ["B2", "C1"] : dictAvg >= 70 ? ["B1", "B2"] : dictAvg >= 50 ? ["A2", "B1"] : ["A1", "A2"];
  const levelVideos = await VideoLesson.find({
    isPublished: true,
    contentType: { $ne: "movie" },
    level: { $in: levelBand },
  })
    .select("title level youtubeVideoId viewCount")
    .sort({ viewCount: -1 })
    .limit(3)
    .lean();

  return {
    ...data,
    stats: {
      dictationAttempts: dictationAttempts.length,
      dictationAvgScore: dictAvg,
      shadowingAttempts: shadowingAttempts.length,
      shadowingAvgScore: shadAvg,
      dictionaryLookups: lookups.length,
    },
    recommendedVideos: levelVideos.map((v) => ({
      id: v._id,
      title: v.title,
      level: v.level || "B1",
      thumbnailUrl: `https://i.ytimg.com/vi/${v.youtubeVideoId}/mqdefault.jpg`,
    })),
    periodDays: 14,
    provider: usedProvider,
  };
}
