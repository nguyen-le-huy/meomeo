import { z } from "zod";
import { callAiJson } from "./ai-agent.llm.js";
import { synthesizeSpeechDataUrl, transcribeAndAssessFreeSpeech } from "./ai-agent.speech.js";
import { VideoLesson } from "../videos/video.model.js";
import { TranscriptSegment } from "../transcripts/transcriptSegment.model.js";
import { createHttpError } from "../../utils/createHttpError.js";

const examStartOutputSchema = z.object({
  topicTitle: z.string().min(1),
  examinerIntroVi: z.string().min(1),
  questionEn: z.string().min(1),
  questionVi: z.string().min(1),
  targetVocabulary: z.array(z.string().min(1)).min(3).max(8),
});

const examTurnOutputSchema = z.object({
  upgradedC1En: z.string().min(1),
  upgradedC1Vi: z.string().min(1),
  errorNotesVi: z.array(z.string()).default([]),
  whyBetterVi: z.string().min(1),
  usedTargetWords: z.array(z.string()).default([]),
  examinerReplyEn: z.string().min(1),
  examinerReplyVi: z.string().min(1),
});

const dimensionSchema = z.object({
  score: z.number().min(0).max(100),
  band: z.number().min(1).max(9),
  feedbackVi: z.string().min(1),
});

const examEvaluateOutputSchema = z.object({
  overallBand: z.number().min(1).max(9),
  cefrLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  overallScore: z.number().min(0).max(100),
  dimensions: z.object({
    fluency: dimensionSchema,
    lexical: dimensionSchema,
    grammar: dimensionSchema,
    pronunciation: dimensionSchema,
  }),
  strengthsVi: z.array(z.string().min(1)).min(1).max(5),
  priorityFixesVi: z.array(z.string().min(1)).min(1).max(5),
  examinerClosingVi: z.string().min(1),
});

function getExamStylePrompt(examStyle) {
  if (examStyle === "debate") {
    return "Bạn là giám khảo tranh biện tiếng Anh sắc sảo, luôn đặt câu hỏi phản biện ngắn gọn để thử thách lập luận của thí sinh.";
  }
  if (examStyle === "interview") {
    return "Bạn là người phỏng vấn giao tiếp thực chiến thân thiện, tự nhiên, tập trung vào phản xạ đời sống và công việc.";
  }
  return "Bạn là giám khảo thi vấn đáp IELTS Speaking Part 2 & Part 3 chuyên nghiệp, chuẩn mực nhưng cởi mở.";
}

function stripHighlightMarkers(text) {
  return String(text || "").replace(/\*\*([^*]+)\*\*/g, "$1").trim();
}

export async function startSpeakingExam({
  videoId,
  customTopic = "",
  examStyle = "ielts",
  maxTurns = 3,
  provider = "auto",
}) {
  let contextBlock = "";
  let defaultTopic = customTopic || "Technology, Daily Habits & Modern Life";

  if (videoId) {
    const [video, segments] = await Promise.all([
      VideoLesson.findById(videoId).select("title level aiTakeaways").lean(),
      TranscriptSegment.find({ videoId, isPublished: true }).sort({ index: 1 }).limit(80).select("text").lean(),
    ]);
    if (video) {
      defaultTopic = video.title;
      const excerpt = segments
        .map((s) => s.text)
        .join(" ")
        .slice(0, 4500);
      contextBlock = `Video bài học gốc: "${video.title}" (Level ${video.level || "B1"})\nNội dung transcript trích lược:\n${excerpt}`;
    }
  }

  const { data } = await callAiJson({
    provider,
    schema: examStartOutputSchema,
    messages: [
      {
        role: "system",
        content: `${getExamStylePrompt(examStyle)}
Bạn đang mở đầu buổi thi vấn đáp tiếng Anh trực tiếp (${maxTurns} lượt hỏi đáp) trên LangPro.
Nhiệm vụ:
1. Xác định "topicTitle" ngắn gọn, hấp dẫn.
2. Chọn 4-6 cụm từ/collocations band B2-C1 liên quan trực tiếp tới chủ đề ("targetVocabulary") để gợi ý thí sinh vận dụng.
3. Chào thí sinh ngắn gọn và đặt câu hỏi mở đầu tiên bằng tiếng Anh tự nhiên để đọc thành tiếng ("questionEn", dài 1-2 câu rõ ràng) kèm bản dịch tiếng Việt ("questionVi") và 1 câu hướng dẫn ngắn tiếng Việt ("examinerIntroVi").

Trả về ĐÚNG JSON:
{
  "topicTitle": "Chủ đề buổi vấn đáp",
  "examinerIntroVi": "Mô tả ngắn bối cảnh phòng thi (1 câu tiếng Việt)",
  "questionEn": "Hello and welcome to your speaking session. Let's talk about ... First, how do you think ...?",
  "questionVi": "Bản dịch tiếng Việt của lời chào và câu hỏi",
  "targetVocabulary": ["collocation 1", "collocation 2", "collocation 3", "collocation 4"]
}`,
      },
      {
        role: "user",
        content: contextBlock || `Chủ đề thí sinh chọn: ${defaultTopic}`,
      },
    ],
  });

  const examinerAudioUrl = await synthesizeSpeechDataUrl(data.questionEn, { role: "examiner" });

  return {
    ...data,
    examStyle,
    maxTurns,
    examinerAudioUrl,
  };
}

export async function processSpeakingExamTurn(audioFile, payload) {
  const speechMetrics = await transcribeAndAssessFreeSpeech(audioFile, "en-US");
  const isFinalTurn = payload.turnIndex >= payload.maxTurns;

  const weakWords = (speechMetrics.words || [])
    .filter((w) => w.color !== "green")
    .map((w) => `${w.word} (${w.accuracyScore}đ)`)
    .slice(0, 10);

  const historyText = (payload.history || [])
    .slice(-8)
    .map((h) => `${h.role === "assistant" ? "Examiner" : "Candidate"}: ${h.content}`)
    .join("\n");

  const { data } = await callAiJson({
    provider: payload.provider || "auto",
    schema: examTurnOutputSchema,
    messages: [
      {
        role: "system",
        content: `${getExamStylePrompt(payload.examStyle)}
Chủ đề phòng thi: "${payload.topicTitle}". Lượt hiện tại: ${payload.turnIndex}/${payload.maxTurns}.
Các từ vựng gợi ý: ${(payload.targetVocabulary || []).join(", ") || "(tự do)"}.

Bạn có 2 nhiệm vụ quan trọng cho câu trả lời giọng nói vừa rồi của thí sinh:
1. ĐỐI CHIẾU & NÂNG CẤP LÊN BAND C1 BẢN XỨ:
   - "upgradedC1En": Viết lại chính ý tưởng thí sinh vừa nói sang tiếng Anh tự nhiên, trôi chảy chuẩn người bản xứ Band 8.0-8.5 (C1). Bọc 1-3 cụm từ/cấu trúc đắt giá đã nâng cấp trong cặp dấu sao kép **như thế này** để giao diện highlight (lưu ý vẫn là câu nói tự nhiên để đọc TTS!).
   - "upgradedC1Vi": Dịch nghĩa tiếng Việt của câu mẫu C1.
   - "errorNotesVi": Mảng 1-3 điểm ngập ngừng, lỗi ngữ pháp, dùng từ chưa tự nhiên hoặc phát âm yếu trong câu gốc của thí sinh (tiếng Việt ngắn gọn).
   - "whyBetterVi": Giải thích 1 câu vì sao bản C1 nghe tự nhiên và ăn điểm hơn.
   - "usedTargetWords": Những cụm từ trong danh sách gợi ý mà thí sinh đã dùng được (nếu có).

2. PHẢN HỒI CỦA GIÁM KHẢO ("examinerReplyEn" & "examinerReplyVi"):
   ${
     isFinalTurn
       ? "- Đây là lượt cuối cùng: hãy phản hồi ngắn gọn, ghi nhận phần trả lời của thí sinh và khép lại buổi phỏng vấn một cách chuyên nghiệp, ấm áp (không đặt thêm câu hỏi mới)."
       : "- Phản hồi tự nhiên 1 câu trước ý kiến của thí sinh, sau đó hỏi xoáy sâu thêm (follow-up question) dựa trực tiếp trên chi tiết thí sinh vừa nhắc tới!"
   }

Trả về ĐÚNG JSON:
{
  "upgradedC1En": "Well, from my perspective, **it goes without saying that** ...",
  "upgradedC1Vi": "Bản dịch tiếng Việt của câu nâng cấp C1",
  "errorNotesVi": ["Lỗi ngữ pháp / từ vựng / phát âm 1", "Điểm cần lưu ý 2"],
  "whyBetterVi": "Giải thích ngắn gọn điểm nâng cấp đắt giá",
  "usedTargetWords": [],
  "examinerReplyEn": "That's an interesting point. Following up on what you mentioned about...",
  "examinerReplyVi": "Bản dịch tiếng Việt lời giám khảo"
}`,
      },
      {
        role: "user",
        content: `Lịch sử trước đó:\n${historyText}\n${
          payload.currentQuestionEn ? `Câu hỏi hiện tại: ${payload.currentQuestionEn}\n` : ""
        }Thí sinh vừa nói: "${speechMetrics.transcript}"
Chỉ số âm thanh Azure: Pronunciation ${speechMetrics.pronunciationScore}/100, Fluency ${speechMetrics.fluencyScore}/100, Prosody ${speechMetrics.prosodyScore}/100.
Các từ phát âm chưa chuẩn: ${weakWords.length ? weakWords.join(", ") : "(phát âm rõ)"}`,
      },
    ],
  });

  const cleanC1Text = stripHighlightMarkers(data.upgradedC1En);

  const [examinerAudioUrl, modelC1AudioUrl] = await Promise.all([
    synthesizeSpeechDataUrl(data.examinerReplyEn, { role: "examiner" }),
    synthesizeSpeechDataUrl(cleanC1Text, { role: "model_c1" }),
  ]);

  return {
    turnIndex: payload.turnIndex,
    isCompleted: isFinalTurn,
    userSpeech: speechMetrics,
    comparison: {
      upgradedC1En: data.upgradedC1En,
      cleanC1Text,
      upgradedC1Vi: data.upgradedC1Vi,
      errorNotesVi: data.errorNotesVi,
      whyBetterVi: data.whyBetterVi,
      usedTargetWords: data.usedTargetWords,
      modelC1AudioUrl,
    },
    examiner: {
      replyEn: data.examinerReplyEn,
      replyVi: data.examinerReplyVi,
      audioUrl: examinerAudioUrl,
    },
  };
}

export async function evaluateSpeakingExam({ topicTitle, examStyle = "ielts", turns, provider = "auto" }) {
  const avgPronunciation = Math.round(
    turns.reduce((acc, t) => acc + (t.pronunciationScore || 0), 0) / turns.length,
  );
  const avgFluency = Math.round(
    turns.reduce((acc, t) => acc + (t.fluencyScore || 0), 0) / turns.length,
  );
  const avgAccuracy = Math.round(
    turns.reduce((acc, t) => acc + (t.accuracyScore || 0), 0) / turns.length,
  );
  const avgProsody = Math.round(
    turns.reduce((acc, t) => acc + (t.prosodyScore || 0), 0) / turns.length,
  );

  const transcriptDigest = turns
    .map(
      (t, idx) =>
        `Turn ${idx + 1}:
- Question: ${t.questionEn}
- Candidate said: "${t.userTranscript}"
- Acoustic scores: Pron=${t.pronunciationScore}, Fluency=${t.fluencyScore}, Acc=${t.accuracyScore}, Prosody=${t.prosodyScore}
- Mispronounced words: ${t.weakWords?.length ? t.weakWords.join(", ") : "none"}`,
    )
    .join("\n\n");

  const { data } = await callAiJson({
    provider,
    schema: examEvaluateOutputSchema,
    messages: [
      {
        role: "system",
        content: `Bạn là Trưởng ban Giám khảo Speaking (IELTS & Communication Diagnostic Examiner) trên LangPro.
Hãy tổng hợp dữ liệu âm thanh thực tế từ Azure Speech (Trung bình Pronunciation: ${avgPronunciation}/100, Fluency: ${avgFluency}/100, Accuracy: ${avgAccuracy}/100, Prosody: ${avgProsody}/100) cùng toàn bộ nội dung trả lời của thí sinh để xuất Bảng Chẩn Đoán 4 Tiêu Chí chuẩn xác, khách quan:
1. "fluency" (Fluency & Coherence - Độ trôi chảy & mạch lạc)
2. "lexical" (Lexical Resource - Vốn từ vựng & Collocations)
3. "grammar" (Grammatical Range & Accuracy - Độ đa dạng & chính xác ngữ pháp)
4. "pronunciation" (Pronunciation & Intonation - Phát âm & Ngữ điệu, bám sát điểm Azure ${avgPronunciation}/100)

Quy tắc điểm:
- "band" và "overallBand" chấm theo thang IELTS 1.0 - 9.0 (bước 0.5, ví dụ 5.5, 6.0, 6.5, 7.0, 7.5...).
- "score" và "overallScore" theo thang 0 - 100.
- Nhận xét bằng tiếng Việt cụ thể, trích dẫn trực tiếp từ/câu thí sinh đã nói để chứng minh.

Trả về ĐÚNG JSON:
{
  "overallBand": 6.5,
  "cefrLevel": "B2",
  "overallScore": 76,
  "dimensions": {
    "fluency": { "score": 75, "band": 6.5, "feedbackVi": "..." },
    "lexical": { "score": 74, "band": 6.5, "feedbackVi": "..." },
    "grammar": { "score": 72, "band": 6.0, "feedbackVi": "..." },
    "pronunciation": { "score": ${avgPronunciation}, "band": 6.5, "feedbackVi": "..." }
  },
  "strengthsVi": ["Điểm mạnh 1", "Điểm mạnh 2"],
  "priorityFixesVi": ["Bài tập/hướng khắc phục ưu tiên 1", "Hướng khắc phục 2", "Hướng khắc phục 3"],
  "examinerClosingVi": "Lời tổng kết khích lệ từ giám khảo"
}`,
      },
      {
        role: "user",
        content: `Chủ đề bài thi: ${topicTitle} (Chế độ: ${examStyle})\n\nChi tiết các lượt nói:\n${transcriptDigest}`,
      },
    ],
  });

  return {
    ...data,
    acousticSummary: {
      avgPronunciation,
      avgFluency,
      avgAccuracy,
      avgProsody,
    },
  };
}

export async function synthesizeExamSpeech({ text, role = "model_c1" }) {
  const audioUrl = await synthesizeSpeechDataUrl(stripHighlightMarkers(text), { role });
  if (!audioUrl) {
    throw createHttpError(502, "Không tạo được âm thanh giọng mẫu lúc này.");
  }
  return { audioUrl };
}
