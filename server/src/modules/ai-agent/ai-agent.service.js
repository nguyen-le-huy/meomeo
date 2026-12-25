import { z } from "zod";
import { callAiJson } from "./ai-agent.llm.js";
import { TranscriptSegment } from "../transcripts/transcriptSegment.model.js";
import { VideoLesson } from "../videos/video.model.js";
import { Topic } from "../topics/topic.model.js";
import { DictionaryHistory } from "../dictionary/dictionaryHistory.model.js";
import { createReading } from "../readings/reading.service.js";
import { createHttpError } from "../../utils/createHttpError.js";

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getWordCount(text) {
  const normalized = normalizeText(text);
  return normalized ? normalized.split(" ").length : 0;
}

// ---------------------------------------------------------------------------
// 1. Explain This Sentence (with MongoDB caching on TranscriptSegment)
// ---------------------------------------------------------------------------
const explainOutputSchema = z.object({
  translationVi: z.string().min(1),
  grammarNote: z.string().min(1),
  nuance: z.string().default(""),
  keyExpressions: z
    .array(
      z.object({
        phrase: z.string().min(1),
        meaningVi: z.string().min(1),
        example: z.string().default(""),
      }),
    )
    .default([]),
});

export async function explainSegment({ segmentId, force = false, provider = "auto" }) {
  const segment = await TranscriptSegment.findById(segmentId);
  if (!segment) throw createHttpError(404, "Không tìm thấy câu phụ đề");

  if (!force && segment.aiExplanation?.grammarNote) {
    return {
      segmentId: segment._id,
      explanation: segment.aiExplanation,
      cached: true,
    };
  }

  const [video, neighbors] = await Promise.all([
    VideoLesson.findById(segment.videoId).select("title level language").lean(),
    TranscriptSegment.find({
      videoId: segment.videoId,
      index: { $gte: Math.max(1, segment.index - 2), $lte: segment.index + 2 },
    })
      .sort({ index: 1 })
      .select("index text translationText")
      .lean(),
  ]);

  const contextLines = neighbors
    .map((item) => `${item.index === segment.index ? ">>> " : ""}[#${item.index}] ${item.text}`)
    .join("\n");

  const { data, provider: usedProvider } = await callAiJson({
    provider,
    schema: explainOutputSchema,
    messages: [
      {
        role: "system",
        content: `Bạn là trợ giảng tiếng Anh bản xứ trên nền tảng LangPro.
Nhiệm vụ: Giải thích thật súc tích, dễ hiểu bằng tiếng Việt cho câu phụ đề được đánh dấu ">>>" trong ngữ cảnh video YouTube.
Trả về ĐÚNG JSON:
{
  "translationVi": "Bản dịch tiếng Việt tự nhiên, sát ngữ cảnh video",
  "grammarNote": "Giải thích ngắn gọn cấu trúc ngữ pháp, rút gọn hoặc cách diễn đạt đáng chú ý trong câu (2-3 câu)",
  "nuance": "Sắc thái giao tiếp (thân mật, trang trọng, hài hước, nhấn mạnh...)",
  "keyExpressions": [
    {
      "phrase": "cụm từ / phrasal verb / idiom / từ vựng hay trong câu",
      "meaningVi": "nghĩa tiếng Việt trong ngữ cảnh này",
      "example": "1 câu ví dụ tiếng Anh ngắn gọn ứng dụng cụm này"
    }
  ]
}`,
      },
      {
        role: "user",
        content: `Video: ${video?.title || "YouTube Lesson"} (Level ${video?.level || "B1"})
Ngữ cảnh phụ đề:
${contextLines}

Hãy phân tích câu: "${segment.text}"`,
      },
    ],
  });

  const payload = {
    ...data,
    provider: usedProvider,
    cachedAt: new Date(),
  };

  segment.aiExplanation = payload;
  await segment.save();

  return {
    segmentId: segment._id,
    explanation: payload,
    cached: false,
  };
}

// ---------------------------------------------------------------------------
// 2. AI Dictation Coach (Connected Speech & Listening Error Diagnosis)
// ---------------------------------------------------------------------------
const dictationCoachOutputSchema = z.object({
  summaryVi: z.string().min(1),
  phenomena: z
    .array(
      z.object({
        type: z.string().min(1),
        targetSpan: z.string().min(1),
        soundsLike: z.string().default(""),
        explanationVi: z.string().min(1),
      }),
    )
    .default([]),
  practiceTipVi: z.string().min(1),
});

export async function coachDictation({ segmentId, userAnswer = "", revealedWordIndexes = [], provider = "auto" }) {
  const segment = await TranscriptSegment.findById(segmentId).lean();
  if (!segment) throw createHttpError(404, "Không tìm thấy câu phụ đề");

  const words = String(segment.text || "").split(/\s+/).filter(Boolean);
  const revealedWords = revealedWordIndexes.map((idx) => words[idx]).filter(Boolean);

  const { data, provider: usedProvider } = await callAiJson({
    provider,
    schema: dictationCoachOutputSchema,
    messages: [
      {
        role: "system",
        content: `Bạn là chuyên gia luyện nghe tiếng Anh (Connected Speech & Phonetics Coach) trên LangPro.
Học viên vừa nghe một câu trong video và gõ lại (Dictation). Hãy đối chiếu câu gốc với câu học viên gõ (và các từ học viên phải bấm xem gợi ý) để chỉ ra TẠI SAO tai họ nghe nhầm hoặc không bắt được âm.
Tập trung vào hiện tượng âm thanh thực tế: nối âm (Linking), nuốt âm (Elision), âm yếu (Weak forms: to/of/and/for/have), Flap T, âm cuối (-ed/-s), đồng âm (Homophones).
Nếu học viên chưa gõ gì hoặc gõ đúng hết, hãy phân tích các điểm nối âm/nuốt âm đáng chú ý nhất trong câu gốc để họ nghe sâu hơn.

Trả về ĐÚNG JSON:
{
  "summaryVi": "Nhận xét ngắn gọn 1-2 câu chỉ ra nguyên nhân chính",
  "phenomena": [
    {
      "type": "Tên hiện tượng (VD: Nối âm / Weak form / Flap T / Nuốt âm cuối)",
      "targetSpan": "Cụm từ trong câu gốc",
      "soundsLike": "Phiên âm hoặc cách đọc thực tế nghe như thế nào (VD: /ˈwɒnə/ hoặc 'kinda')",
      "explanationVi": "Giải thích dễ hiểu vì sao dễ nghe nhầm và cách nhận diện"
    }
  ],
  "practiceTipVi": "1 mẹo cụ thể để nghe lại câu này rõ ngay lập tức"
}`,
      },
      {
        role: "user",
        content: `Câu gốc: "${segment.text}"
Học viên gõ: "${userAnswer || "(chưa gõ hoàn chỉnh)"}"
Các từ phải mở gợi ý: ${revealedWords.length ? revealedWords.join(", ") : "(không có)"}`,
      },
    ],
  });

  return { ...data, provider: usedProvider };
}

// ---------------------------------------------------------------------------
// 3. AI Shadowing Coach (Actionable Mouth/Tongue & Prosody Tips from Azure JSON)
// ---------------------------------------------------------------------------
const shadowingCoachOutputSchema = z.object({
  overallFeedbackVi: z.string().min(1),
  wordFixes: z
    .array(
      z.object({
        word: z.string().min(1),
        ipa: z.string().default(""),
        issueVi: z.string().min(1),
        mouthTipVi: z.string().min(1),
      }),
    )
    .default([]),
  rhythmAndLinkingVi: z.string().min(1),
});

export async function coachShadowing({
  segmentId,
  pronunciationScore,
  accuracyScore,
  fluencyScore,
  completenessScore,
  recognizedText,
  words = [],
  provider = "auto",
}) {
  const segment = await TranscriptSegment.findById(segmentId).lean();
  if (!segment) throw createHttpError(404, "Không tìm thấy câu phụ đề");

  const weakWords = words.filter((w) => (w.accuracyScore ?? 100) < 82 || (w.errorType && w.errorType !== "None"));

  const { data, provider: usedProvider } = await callAiJson({
    provider,
    schema: shadowingCoachOutputSchema,
    messages: [
      {
        role: "system",
        content: `Bạn là huấn luyện viên phát âm (Pronunciation & Shadowing Coach) trên LangPro.
Dựa trên kết quả chấm điểm của Azure Speech cho câu học viên vừa đọc, hãy đưa ra hướng dẫn sửa phát âm thật cụ thể, thân thiện bằng tiếng Việt: cách đặt lưỡi, môi, bật hơi, trọng âm từ và cách nối âm/ngắt nhịp cả câu.

Trả về ĐÚNG JSON:
{
  "overallFeedbackVi": "Nhận xét tổng quan ngắn gọn, khích lệ dựa trên điểm số",
  "wordFixes": [
    {
      "word": "từ cần sửa (ưu tiên từ điểm thấp hoặc bị Omission/Mispronunciation)",
      "ipa": "/phiên âm IPA/",
      "issueVi": "Lỗi đang gặp (VD: thiếu âm cuối, sai nguyên âm, nuốt mất từ)",
      "mouthTipVi": "Hướng dẫn khẩu hình miệng/lưỡi cực kỳ cụ thể để đọc đúng ngay"
    }
  ],
  "rhythmAndLinkingVi": "Hướng dẫn nhấn trọng âm câu (sentence stress) và nối âm để đọc trôi chảy tự nhiên như video gốc"
}`,
      },
      {
        role: "user",
        content: `Câu mẫu: "${segment.text}"
Máy nhận diện được: "${recognizedText || ""}"
Điểm tổng: ${pronunciationScore}/100 (Chuẩn xác: ${accuracyScore}, Lưu loát: ${fluencyScore}, Trọn vẹn: ${completenessScore})
Chi tiết từng từ: ${JSON.stringify(weakWords.length ? weakWords : words.slice(0, 12))}`,
      },
    ],
  });

  return { ...data, provider: usedProvider };
}

// ---------------------------------------------------------------------------
// 4. Roleplay / Debate Agent grounded on Video Transcript
// ---------------------------------------------------------------------------
const roleplayStartOutputSchema = z.object({
  scenarioVi: z.string().min(1),
  replyEn: z.string().min(1),
  replyVi: z.string().min(1),
  targetPhrases: z.array(z.string().min(1)).min(2).max(8),
});

const roleplayReplyOutputSchema = z.object({
  replyEn: z.string().min(1),
  replyVi: z.string().min(1),
  feedback: z.object({
    naturalnessScore: z.number().min(0).max(100),
    rephraseEn: z.string().default(""),
    usedPhrases: z.array(z.string()).default([]),
    coachNoteVi: z.string().min(1),
  }),
});

export async function runVideoRoleplay({
  videoId,
  action,
  persona = "partner",
  history = [],
  userMessage = "",
  targetPhrases = [],
  provider = "auto",
}) {
  const [video, segments] = await Promise.all([
    VideoLesson.findById(videoId).select("title level aiTakeaways").lean(),
    TranscriptSegment.find({ videoId, isPublished: true }).sort({ index: 1 }).select("text").lean(),
  ]);

  if (!video) throw createHttpError(404, "Không tìm thấy video");

  const transcriptExcerpt = segments
    .map((s) => s.text)
    .join(" ")
    .slice(0, 6000);

  const personaDesc =
    persona === "character"
      ? "Bạn nhập vai chính diễn giả / nhân vật trong video để trò chuyện trực tiếp với người học."
      : persona === "debate"
        ? "Bạn là người phản biện sắc sảo nhưng thân thiện, đưa ra góc nhìn đối lập thú vị xoay quanh chủ đề video để kích thích người học bảo vệ quan điểm bằng tiếng Anh."
        : "Bạn là người bạn học tiếng Anh thân thiện vừa xem chung video này, đặt câu hỏi gợi mở để người học chia sẻ suy nghĩ.";

  if (action === "start") {
    const { data, provider: usedProvider } = await callAiJson({
      provider,
      schema: roleplayStartOutputSchema,
      messages: [
        {
          role: "system",
          content: `${personaDesc}
Dựa trên nội dung video dưới đây (trình độ khoảng ${video.level || "B1"}):
1. Chọn ra 4-5 cụm từ/collocations hay thực sự xuất hiện trong transcript để người học thử áp dụng vào cuộc trò chuyện ("targetPhrases").
2. Mở đầu cuộc trò chuyện bằng 1 lời chào + 1 câu hỏi mở ngắn gọn, hấp dẫn bằng tiếng Anh ("replyEn") kèm nghĩa tiếng Việt ("replyVi") và mô tả bối cảnh ngắn ("scenarioVi").

Trả về ĐÚNG JSON:
{
  "scenarioVi": "Mô tả ngắn vai trò của AI trong cuộc hội thoại này (1 câu tiếng Việt)",
  "replyEn": "Lời mở đầu và câu hỏi đầu tiên bằng tiếng Anh (2-3 câu ngắn gọn, tự nhiên)",
  "replyVi": "Bản dịch tiếng Việt của lời mở đầu",
  "targetPhrases": ["phrase 1", "phrase 2", "phrase 3", "phrase 4"]
}`,
        },
        {
          role: "user",
          content: `Tiêu đề video: ${video.title}\nNội dung transcript:\n${transcriptExcerpt || "(Chưa có transcript)"}`,
        },
      ],
    });

    return { ...data, provider: usedProvider };
  }

  if (!userMessage.trim()) {
    throw createHttpError(400, "Vui lòng nhập nội dung trả lời");
  }

  const conversationText = history
    .slice(-10)
    .map((turn) => `${turn.role === "assistant" ? "AI" : "Learner"}: ${turn.content}`)
    .join("\n");

  const { data, provider: usedProvider } = await callAiJson({
    provider,
    schema: roleplayReplyOutputSchema,
    messages: [
      {
        role: "system",
        content: `${personaDesc}
Bạn đang hội thoại tiếng Anh với học viên về video "${video.title}".
Các cụm từ mục tiêu khuyến khích học viên dùng: ${targetPhrases.length ? targetPhrases.join(", ") : "(tự do)"}.

Nhiệm vụ kép ở mỗi lượt:
1. "feedback": Chấm độ tự nhiên cho câu vừa nói của học viên (0-100), gợi ý 1 cách diễn đạt tự nhiên như người bản xứ ("rephraseEn"), ghi nhận những cụm từ mục tiêu họ đã dùng được ("usedPhrases"), và góp ý ngắn gọn bằng tiếng Việt ("coachNoteVi").
2. "replyEn" & "replyVi": Phản hồi tự nhiên nối tiếp ý của học viên và đặt 1 câu hỏi tiếp theo để duy trì hội thoại (2-3 câu, vừa sức trình độ ${video.level || "B1"}).

Trả về ĐÚNG JSON:
{
  "replyEn": "Câu trả lời tiếp theo của AI bằng tiếng Anh",
  "replyVi": "Bản dịch tiếng Việt của câu trả lời AI",
  "feedback": {
    "naturalnessScore": 85,
    "rephraseEn": "Cách nói tự nhiên hơn cho câu của học viên",
    "usedPhrases": ["phrase used"],
    "coachNoteVi": "Nhận xét ngữ pháp / cách dùng từ ngắn gọn bằng tiếng Việt"
  }
}`,
      },
      {
        role: "user",
        content: `Tóm tắt transcript video:\n${transcriptExcerpt.slice(0, 3500)}\n\nLịch sử hội thoại:\n${conversationText}\nLearner: ${userMessage}`,
      },
    ],
  });

  return { ...data, provider: usedProvider };
}

// ---------------------------------------------------------------------------
// 5. Smart Review Agent on Dictionary History (Story & Cloze Quiz)
// ---------------------------------------------------------------------------
const reviewStoryOutputSchema = z.object({
  titleEn: z.string().min(1),
  titleVi: z.string().min(1),
  paragraphs: z
    .array(
      z.object({
        en: z.string().min(1),
        vi: z.string().min(1),
      }),
    )
    .min(1),
  wordNotes: z
    .array(
      z.object({
        word: z.string().min(1),
        meaningVi: z.string().min(1),
      }),
    )
    .default([]),
});

const reviewQuizOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        targetWord: z.string().min(1),
        prompt: z.string().min(1),
        choices: z.array(z.string().min(1)).length(4),
        answer: z.string().min(1),
        explanationVi: z.string().min(1),
      }),
    )
    .min(1),
});

export async function generateDictionaryReview({ words, mode = "story", provider = "auto" }) {
  const uniqueWords = [...new Set(words.map((w) => w.trim()).filter(Boolean))].slice(0, 15);
  const historyDocs = await DictionaryHistory.find({
    normalizedQuery: { $in: uniqueWords.map((w) => w.toLowerCase()) },
  })
    .sort({ updatedAt: -1 })
    .limit(20)
    .lean();

  const meaningMap = new Map();
  for (const doc of historyDocs) {
    const key = doc.normalizedQuery;
    if (!meaningMap.has(key)) {
      meaningMap.set(key, doc.result?.vietnameseMeaning || doc.result?.translation || "");
    }
  }

  const wordListWithHints = uniqueWords
    .map((w) => {
      const hint = meaningMap.get(w.toLowerCase());
      return hint ? `- ${w} (${hint})` : `- ${w}`;
    })
    .join("\n");

  if (mode === "quiz") {
    const { data, provider: usedProvider } = await callAiJson({
      provider,
      schema: reviewQuizOutputSchema,
      messages: [
        {
          role: "system",
          content: `Bạn là chuyên gia thiết kế bài tập từ vựng tiếng Anh theo ngữ cảnh (Contextual Cloze Test) trên LangPro.
Với danh sách từ vựng học viên đã tra gần đây, hãy tạo câu hỏi trắc nghiệm điền vào chỗ trống ("___") trong ngữ cảnh thực tế, sống động để kiểm tra khả năng vận dụng từ.
Quy tắc:
- Mỗi câu hỏi kiểm tra 1 từ trong danh sách (tối đa 10 câu).
- "choices": đúng 4 đáp án khác biệt rõ ràng.
- "answer": khớp chính xác 100% với 1 phần tử trong "choices".
- "explanationVi": Giải thích ngắn gọn nghĩa của câu và dấu hiệu ngữ cảnh vì sao chọn đáp án đó.

Trả về ĐÚNG JSON:
{
  "questions": [
    {
      "targetWord": "từ gốc",
      "prompt": "Câu tiếng Anh có chỗ trống ___ cần điền",
      "choices": ["A", "B", "C", "D"],
      "answer": "A",
      "explanationVi": "Giải thích tiếng Việt dễ hiểu"
    }
  ]
}`,
        },
        {
          role: "user",
          content: `Tạo bộ câu hỏi trắc nghiệm ngữ cảnh cho các từ đã tra sau:\n${wordListWithHints}`,
        },
      ],
    });

    return { mode: "quiz", ...data, provider: usedProvider };
  }

  const { data, provider: usedProvider } = await callAiJson({
    provider,
    schema: reviewStoryOutputSchema,
    messages: [
      {
        role: "system",
        content: `Bạn là tác giả viết truyện ngắn song ngữ giúp ghi nhớ từ vựng siêu tốc trên LangPro.
Hãy sáng tác một câu chuyện ngắn hoặc đoạn hội thoại thú vị, hài hước, dễ nhớ có sử dụng TẤT CẢ các từ/cụm từ học viên đã tra.
Quy tắc:
- Trong phần tiếng Anh ("en"), BẮT BUỘC bọc mỗi từ mục tiêu trong cặp dấu sao kép **word** để giao diện làm nổi bật.
- Chia thành 2-4 đoạn ngắn ("paragraphs"), mỗi đoạn có câu tiếng Anh ("en") và bản dịch tiếng Việt tự nhiên ("vi").
- Kèm danh sách "wordNotes" tóm tắt nghĩa của từng từ trong ngữ cảnh câu chuyện.

Trả về ĐÚNG JSON:
{
  "titleEn": "Short catchy English title",
  "titleVi": "Tiêu đề tiếng Việt",
  "paragraphs": [
    { "en": "Paragraph with **target word** highlighted...", "vi": "Bản dịch tiếng Việt tương ứng..." }
  ],
  "wordNotes": [
    { "word": "target word", "meaningVi": "nghĩa trong truyện" }
  ]
}`,
      },
      {
        role: "user",
        content: `Viết truyện ngắn song ngữ chứa trọn bộ các từ sau:\n${wordListWithHints}`,
      },
    ],
  });

  return { mode: "story", ...data, provider: usedProvider };
}

// ---------------------------------------------------------------------------
// 6. Autonomous Lesson Curator Agent (Smart Segment Merger + Auto-Tag + Takeaways)
// ---------------------------------------------------------------------------
const segmentMergeBatchSchema = z.object({
  groups: z
    .array(
      z.object({
        indices: z.array(z.number().int()).min(1),
        text: z.string().min(1),
      }),
    )
    .min(1),
});

const curationAnalysisSchema = z.object({
  suggestedLevel: z.enum(["A1", "A2", "B1", "B2", "C1"]),
  suggestedTopicSlug: z.string().default(""),
  summaryVi: z.string().min(1),
  keyPoints: z.array(z.string().min(1)).min(2).max(6),
  vocabulary: z
    .array(
      z.object({
        term: z.string().min(1),
        partOfSpeech: z.string().default(""),
        meaningVi: z.string().min(1),
        contextSentence: z.string().default(""),
      }),
    )
    .min(3)
    .max(10),
});

function deterministicMergeFallback(batch) {
  const groups = [];
  let buffer = [];

  for (const seg of batch) {
    buffer.push(seg);
    const combinedWords = buffer.reduce((acc, item) => acc + getWordCount(item.text), 0);
    const endsSentence = /[.!?]["')\]]*$/.test(seg.text.trim());
    if ((endsSentence && combinedWords >= 5) || combinedWords >= 18) {
      groups.push(buffer);
      buffer = [];
    }
  }
  if (buffer.length) {
    if (groups.length && buffer.reduce((acc, item) => acc + getWordCount(item.text), 0) < 4) {
      groups[groups.length - 1].push(...buffer);
    } else {
      groups.push(buffer);
    }
  }

  return groups.map((items) => ({
    items,
    text: items
      .map((i) => i.text.trim())
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  }));
}

async function smartMergeSegmentsForVideo(video, segments, provider) {
  if (segments.length <= 1) return { merged: false, beforeCount: segments.length, afterCount: segments.length };

  const BATCH_SIZE = 45;
  const mergedSpecs = [];

  for (let start = 0; start < segments.length; start += BATCH_SIZE) {
    const batch = segments.slice(start, start + BATCH_SIZE);
    const byLocalIdx = new Map(batch.map((seg, i) => [i + 1, seg]));

    try {
      const payloadLines = batch.map((seg, i) => ({ idx: i + 1, text: seg.text, dur: Number((seg.endTime - seg.startTime).toFixed(1)) }));
      const { data } = await callAiJson({
        provider,
        schema: segmentMergeBatchSchema,
        maxTokens: 4000,
        messages: [
          {
            role: "system",
            content: `You are a transcript segment optimizer for an English Dictation & Shadowing platform (LangPro).
YouTube auto-captions often split sentences into tiny 2-5 word fragments without punctuation.
Group consecutive fragments by their "idx" so each resulting segment is a natural, complete sentence or clause (ideally 7-18 words, 3-9 seconds) suitable for Dictation and Shadowing.
CRITICAL RULES:
1. Every input "idx" from 1 to N MUST appear EXACTLY ONCE, in strictly ascending consecutive order! Never skip or reorder indices.
2. Preserve 100% of the spoken words — only fix capitalization and add proper punctuation (commas, periods, question marks).
3. If an input segment is already a complete well-sized sentence, keep it as a 1-element group {"indices": [k], "text": "..."}.

Return ONLY valid JSON:
{
  "groups": [
    { "indices": [1, 2], "text": "Complete punctuated sentence here." }
  ]
}`,
          },
          {
            role: "user",
            content: JSON.stringify(payloadLines),
          },
        ],
      });

      const seen = new Set();
      let valid = true;
      let expectedNext = 1;
      const batchMerged = [];

      for (const grp of data.groups) {
        const items = [];
        for (const idx of grp.indices) {
          if (idx !== expectedNext || seen.has(idx) || !byLocalIdx.has(idx)) {
            valid = false;
            break;
          }
          seen.add(idx);
          expectedNext += 1;
          items.push(byLocalIdx.get(idx));
        }
        if (!valid) break;
        batchMerged.push({ items, text: grp.text.trim() });
      }

      if (valid && seen.size === batch.length) {
        mergedSpecs.push(...batchMerged);
      } else {
        mergedSpecs.push(...deterministicMergeFallback(batch));
      }
    } catch {
      mergedSpecs.push(...deterministicMergeFallback(batch));
    }
  }

  if (mergedSpecs.length === segments.length) {
    // Still update punctuation if changed
    await Promise.all(
      mergedSpecs.map((spec, idx) => {
        const seg = spec.items[0];
        seg.index = idx + 1;
        seg.text = spec.text;
        seg.normalizedText = normalizeText(spec.text);
        seg.wordCount = getWordCount(spec.text);
        return seg.save();
      }),
    );
    return { merged: false, beforeCount: segments.length, afterCount: mergedSpecs.length };
  }

  const newDocs = mergedSpecs.map((spec, idx) => {
    const first = spec.items[0];
    const last = spec.items[spec.items.length - 1];
    const allTranslated = spec.items.every((item) => item.translationText?.trim());
    const joinedVi = allTranslated
      ? spec.items
          .map((item) => item.translationText.trim())
          .join(" ")
          .replace(/\s+/g, " ")
      : "";

    return {
      videoId: video._id,
      index: idx + 1,
      startTime: first.startTime,
      endTime: Math.max(first.startTime, last.endTime),
      duration: Math.max(0, last.endTime - first.startTime),
      text: spec.text,
      normalizedText: normalizeText(spec.text),
      wordCount: getWordCount(spec.text),
      source: "edited",
      isPublished: true,
      translationText: joinedVi,
      translationLanguage: first.translationLanguage || "vi",
      translationStatus: joinedVi ? "translated" : "none",
      translatedAt: joinedVi ? new Date() : undefined,
    };
  });

  await TranscriptSegment.deleteMany({ videoId: video._id });
  await TranscriptSegment.insertMany(newDocs);

  const translatedCount = newDocs.filter((d) => d.translationStatus === "translated").length;
  video.bilingualTotalCount = newDocs.length;
  video.bilingualTranslatedCount = translatedCount;
  if (translatedCount === 0) {
    video.bilingualStatus = "none";
    video.bilingualProgress = 0;
  } else if (translatedCount < newDocs.length) {
    video.bilingualProgress = Math.round((translatedCount / newDocs.length) * 100);
  }
  await video.save();

  return {
    merged: true,
    beforeCount: segments.length,
    afterCount: newDocs.length,
  };
}

export async function curateVideoLesson(
  videoId,
  { mergeSegments = true, autoTag = true, extractTakeaways = true, provider = "auto" } = {},
) {
  const video = await VideoLesson.findById(videoId);
  if (!video) throw createHttpError(404, "Không tìm thấy video");

  let segments = await TranscriptSegment.find({ videoId: video._id }).sort({ index: 1 });
  if (!segments.length) {
    throw createHttpError(400, "Video chưa có transcript để AI chuẩn hóa. Hãy phân tích transcript trước.");
  }

  let mergeStats = { merged: false, beforeCount: segments.length, afterCount: segments.length };
  if (mergeSegments) {
    mergeStats = await smartMergeSegmentsForVideo(video, segments, provider);
    segments = await TranscriptSegment.find({ videoId: video._id }).sort({ index: 1 });
  }

  let matchedTopic = null;

  if (autoTag || extractTakeaways) {
    const topics = await Topic.find({ isPublished: true }).select("name slug description").lean();
    const totalWords = segments.reduce((sum, s) => sum + (s.wordCount || getWordCount(s.text)), 0);
    const totalDurationSec =
      video.duration || Math.max(1, (segments[segments.length - 1]?.endTime || 60) - (segments[0]?.startTime || 0));
    const estimatedWpm = Math.round((totalWords / Math.max(15, totalDurationSec)) * 60);
    const fullTranscript = segments
      .map((s) => s.text)
      .join(" ")
      .slice(0, 8000);

    const topicOptionsText = topics.length
      ? topics.map((t) => `- slug: "${t.slug}" (${t.name})`).join("\n")
      : "(không có topic)";

    const { data } = await callAiJson({
      provider,
      schema: curationAnalysisSchema,
      messages: [
        {
          role: "system",
          content: `Bạn là AI Content Curator cho nền tảng học tiếng Anh qua YouTube LangPro.
Phân tích transcript video để:
1. Chấm trình độ CEFR ("A1", "A2", "B1", "B2", "C1") dựa trên độ phức tạp từ vựng, cấu trúc câu và tốc độ nói (${estimatedWpm} WPM).
2. Chọn "suggestedTopicSlug" phù hợp nhất từ danh sách topic hiện có (hoặc "" nếu không khớp).
3. Viết tóm tắt nội dung hấp dẫn bằng tiếng Việt ("summaryVi", 2-3 câu) và 3-4 ý chính ("keyPoints" bằng tiếng Việt).
4. Trích xuất 6-8 collocations / phrasal verbs / idioms / từ vựng đắt giá nhất thực sự xuất hiện trong bài ("vocabulary").

Trả về ĐÚNG JSON:
{
  "suggestedLevel": "B1",
  "suggestedTopicSlug": "slug-neu-khop",
  "summaryVi": "Tóm tắt nội dung video bằng tiếng Việt...",
  "keyPoints": ["Ý chính 1", "Ý chính 2", "Ý chính 3"],
  "vocabulary": [
    {
      "term": "cụm từ / từ vựng",
      "partOfSpeech": "idiom / phrasal verb / noun / verb...",
      "meaningVi": "nghĩa tiếng Việt dễ hiểu",
      "contextSentence": "Câu gốc trong video chứa từ này"
    }
  ]
}`,
        },
        {
          role: "user",
          content: `Tiêu đề video: ${video.title}
Tốc độ nói ước tính: ${estimatedWpm} WPM
Danh sách Topic hiện có:
${topicOptionsText}

Transcript:
${fullTranscript}`,
        },
      ],
    });

    if (autoTag) {
      video.level = data.suggestedLevel;
      if (data.suggestedTopicSlug) {
        matchedTopic = topics.find((t) => t.slug === data.suggestedTopicSlug) || null;
        if (matchedTopic) {
          video.topicId = matchedTopic._id;
        }
      }
    }

    if (extractTakeaways) {
      video.aiTakeaways = {
        summaryVi: data.summaryVi,
        suggestedLevel: data.suggestedLevel,
        estimatedWpm,
        keyPoints: data.keyPoints,
        vocabulary: data.vocabulary,
        generatedAt: new Date(),
      };
    }

    await video.save();
  }

  return {
    videoId: video._id,
    beforeSegmentCount: mergeStats.beforeCount,
    afterSegmentCount: mergeStats.afterCount,
    merged: mergeStats.merged,
    level: video.level,
    topicName: matchedTopic?.name || null,
    aiTakeaways: video.aiTakeaways,
  };
}

// ---------------------------------------------------------------------------
// 7. Video -> Blog Post Agent (Spoken Transcript -> Bilingual Editorial Article + Quiz)
// ---------------------------------------------------------------------------
const videoToBlogOutputSchema = z.object({
  title: z.string().min(1).max(180),
  summary: z.string().min(1).max(500),
  level: z.preprocess((value) => {
    const raw = String(value ?? "").toUpperCase();
    const match = raw.match(/\b(A1|A2|B1|B2|C1|C2)\b/);
    if (!match) return value;
    const code = { A1: "A2", C2: "C1" }[match[1]] || match[1];
    return `TOEIC ${code}`;
  }, z.enum(["TOEIC A2", "TOEIC B1", "TOEIC B2", "TOEIC C1"])),
  bodyHtml: z.string().min(1),
  paragraphs: z.array(z.string().min(1)).min(2),
  translatedTitle: z.string().min(1).max(220),
  translatedSummary: z.string().min(1).max(800),
  translatedBodyHtml: z.string().min(1),
  translatedParagraphs: z.array(z.string().min(1)).min(2),
  questions: z
    .array(
      z.object({
        prompt: z.string().min(1),
        choices: z.array(z.string().min(1)).length(4),
        answer: z.string().min(1),
        explanation: z.string().min(1),
      }),
    )
    .min(2),
});

export async function convertVideoToBlog(
  videoId,
  { publish = false, questionCount = 4, provider = "auto" } = {},
  adminUser,
) {
  const [video, segments] = await Promise.all([
    VideoLesson.findById(videoId).lean(),
    TranscriptSegment.find({ videoId }).sort({ index: 1 }).select("text").lean(),
  ]);

  if (!video) throw createHttpError(404, "Không tìm thấy video");
  if (!segments.length) {
    throw createHttpError(400, "Video chưa có transcript để chuyển thành bài Blog.");
  }

  const transcriptText = segments
    .map((s) => s.text)
    .join(" ")
    .slice(0, 9000);

  const { data } = await callAiJson({
    provider,
    schema: videoToBlogOutputSchema,
    maxTokens: 8000,
    messages: [
      {
        role: "system",
        content: `Bạn là biên tập viên cao cấp của chuyên mục Blog học tiếng Anh trên LangPro.
Hãy biên tập lại transcript văn nói (spoken English) từ video YouTube thành một bài báo tiếng Anh chuẩn văn viết (editorial written English) mạch lạc, cuốn hút, chia tiểu mục rõ ràng — kèm bản dịch tiếng Việt song hành và đúng ${questionCount} câu hỏi đọc hiểu.

Quy tắc định dạng:
1. "bodyHtml" và "translatedBodyHtml" chỉ sử dụng các thẻ ngữ nghĩa sạch: <h2> cho tiêu đề phụ, <p> cho đoạn văn, <blockquote> cho câu trích dẫn ấn tượng.
2. "paragraphs" và "translatedParagraphs" có cùng số lượng phần tử tương ứng từng khối văn bản (plain text).
3. Mỗi câu hỏi trong "questions" có đúng 4 đáp án "choices", "answer" khớp chính xác 1 trong 4 đáp án, và "explanation" bắt đầu bằng: 🔍 Dẫn chứng trong bài: "..." kèm lời giải tiếng Việt.

Trả về ĐÚNG JSON:
{
  "title": "Editorial English Title (<=180 chars)",
  "summary": "Engaging 1-2 sentence English summary (<=500 chars)",
  "level": "TOEIC B1",
  "bodyHtml": "<h2>...</h2><p>...</p><blockquote>...</blockquote>",
  "paragraphs": ["Heading or paragraph 1", "Paragraph 2"],
  "translatedTitle": "Tiêu đề tiếng Việt",
  "translatedSummary": "Tóm tắt tiếng Việt",
  "translatedBodyHtml": "<h2>...</h2><p>...</p><blockquote>...</blockquote>",
  "translatedParagraphs": ["Tiêu đề hoặc đoạn 1", "Đoạn 2"],
  "questions": [
    {
      "prompt": "Question?",
      "choices": ["A", "B", "C", "D"],
      "answer": "B",
      "explanation": "🔍 Dẫn chứng trong bài: \\"...\\" — Giải thích tiếng Việt."
    }
  ]
}`,
      },
      {
        role: "user",
        content: `Chuyển video YouTube sau thành bài Blog hoàn chỉnh:
Tiêu đề gốc: ${video.title}
Trình độ gợi ý: ${video.level || "B1"}

Transcript gốc:
${transcriptText}`,
      },
    ],
  });

  const fallbackImage =
    video.thumbnailUrl ||
    video.posterUrl ||
    (video.youtubeVideoId ? `https://i.ytimg.com/vi/${video.youtubeVideoId}/hqdefault.jpg` : "") ||
    "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1200&q=80";

  const reading = await createReading(
    {
      title: data.title,
      summary: data.summary,
      author: "LangPro AI Editor",
      authorRole: "YouTube Edition",
      level: data.level,
      imageUrl: fallbackImage,
      imageCredit: "YouTube / LangPro Library",
      imageCaption: video.title,
      bodyHtml: data.bodyHtml,
      paragraphs: data.paragraphs,
      translatedTitle: data.translatedTitle,
      translatedSummary: data.translatedSummary,
      translatedBodyHtml: data.translatedBodyHtml,
      translatedParagraphs: data.translatedParagraphs,
      questions: data.questions.slice(0, questionCount),
      isPublished: Boolean(publish),
    },
    adminUser || { id: video.createdBy },
  );

  return { reading };
}

// ---------------------------------------------------------------------------
// 8. Bulk curate published lessons that have not been AI-curated yet
// (lets admin process all "Chưa phân loại" videos with one click).
// ---------------------------------------------------------------------------
export async function curatePendingVideos({ limit = 10, provider = "auto" } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 25);
  const pending = await VideoLesson.find({
    isPublished: true,
    transcriptStatus: "completed",
    contentType: { $ne: "movie" },
    "aiTakeaways.generatedAt": { $exists: false },
  })
    .select("_id title")
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  const results = [];
  for (const video of pending) {
    try {
      const result = await curateVideoLesson(video._id, {
        mergeSegments: true,
        autoTag: true,
        extractTakeaways: true,
        provider,
      });
      results.push({
        videoId: video._id,
        title: video.title,
        ok: true,
        afterSegmentCount: result.afterSegmentCount,
        level: result.level,
        topicName: result.topicName,
      });
    } catch (error) {
      results.push({
        videoId: video._id,
        title: video.title,
        ok: false,
        error: error?.message || "Curate failed",
      });
    }
  }

  const remaining = await VideoLesson.countDocuments({
    isPublished: true,
    transcriptStatus: "completed",
    contentType: { $ne: "movie" },
    "aiTakeaways.generatedAt": { $exists: false },
  });

  return {
    processed: results.length,
    succeeded: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    remaining,
    results,
  };
}
