import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Mic,
  Radio,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { Button } from "../../../components/ui/button.jsx";
import { Badge } from "../../../components/ui/badge.jsx";
import { Card, CardContent } from "../../../components/ui/card.jsx";
import { Input } from "../../../components/ui/input.jsx";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { cn } from "../../../utils/cn.js";
import {
  useSpeakingExamEvaluate,
  useSpeakingExamStart,
  useSpeakingExamTurn,
} from "../hooks/useAiAgent.js";
import { useVadVoiceRecorder } from "../hooks/useVadVoiceRecorder.js";
import SpeakingExamReport from "../components/SpeakingExamReport.jsx";

const PRESET_TOPICS = [
  "Artificial Intelligence & The Future of Work",
  "Daily Habits, Focus & Personal Productivity",
  "Social Media, Attention & Modern Relationships",
  "Travel, Cultural Differences & Global Mindset",
];

const EXAM_STYLES = [
  {
    id: "ielts",
    title: "IELTS Speaking Part 2–3",
    desc: "Giám khảo hỏi xoáy sâu theo chuẩn chấm 4 tiêu chí IELTS",
  },
  {
    id: "interview",
    title: "Phỏng vấn phản xạ tự nhiên",
    desc: "Trò chuyện thực chiến xoay quanh công việc và đời sống",
  },
  {
    id: "debate",
    title: "Tranh biện tư duy (Debate)",
    desc: "Giám khảo phản biện quan điểm để rèn lập luận sắc bén",
  },
];

function formatTimer(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function SpeakingExamPage() {
  const [searchParams] = useSearchParams();
  const videoId = searchParams.get("videoId") || "";

  const [stage, setStage] = useState("setup"); // setup | live | evaluating | report
  const [examStyle, setExamStyle] = useState("ielts");
  const [maxTurns, setMaxTurns] = useState(3);
  const [selectedPreset, setSelectedPreset] = useState(videoId ? "__video__" : PRESET_TOPICS[0]);
  const [customTopicInput, setCustomTopicInput] = useState("");
  const [autoVad, setAutoVad] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);

  const [topicTitle, setTopicTitle] = useState("");
  const [examinerIntroVi, setExaminerIntroVi] = useState("");
  const [targetVocabulary, setTargetVocabulary] = useState([]);
  const [usedVocabSet, setUsedVocabSet] = useState(() => new Set());
  const [currentQuestionEn, setCurrentQuestionEn] = useState("");
  const [currentQuestionVi, setCurrentQuestionVi] = useState("");
  const [turnIndex, setTurnIndex] = useState(1);
  const [completedTurns, setCompletedTurns] = useState([]);
  const [conversationLog, setConversationLog] = useState([]);
  const [isExaminerSpeaking, setIsExaminerSpeaking] = useState(false);
  const [sessionSec, setSessionSec] = useState(0);
  const [report, setReport] = useState(null);

  const examinerAudioRef = useRef(null);
  const completedTurnsRef = useRef([]);
  const stageRef = useRef(stage);
  const currentQuestionRef = useRef("");
  const turnIndexRef = useRef(1);
  const topicTitleRef = useRef("");
  const conversationLogRef = useRef([]);

  const startMutation = useSpeakingExamStart();
  const turnMutation = useSpeakingExamTurn();
  const evaluateMutation = useSpeakingExamEvaluate();

  useEffect(() => {
    completedTurnsRef.current = completedTurns;
  }, [completedTurns]);
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);
  useEffect(() => {
    currentQuestionRef.current = currentQuestionEn;
  }, [currentQuestionEn]);
  useEffect(() => {
    turnIndexRef.current = turnIndex;
  }, [turnIndex]);
  useEffect(() => {
    topicTitleRef.current = topicTitle;
  }, [topicTitle]);
  useEffect(() => {
    conversationLogRef.current = conversationLog;
  }, [conversationLog]);

  useEffect(() => {
    if (stage !== "live") return undefined;
    const id = window.setInterval(() => setSessionSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  const stopExaminerVoice = useCallback(() => {
    if (examinerAudioRef.current) {
      examinerAudioRef.current.pause();
      examinerAudioRef.current = null;
    }
    window.speechSynthesis?.cancel?.();
    setIsExaminerSpeaking(false);
  }, []);

  const triggerEvaluation = useCallback(
    async (turnsToScore = completedTurnsRef.current) => {
      if (!turnsToScore.length) return;
      stopExaminerVoice();
      setStage("evaluating");

      try {
        const evalPayload = {
          topicTitle: topicTitleRef.current || "Speaking Assessment",
          examStyle,
          turns: turnsToScore.map((t) => ({
            questionEn: t.questionEn,
            userTranscript: t.userSpeech.transcript,
            upgradedC1En: t.comparison?.upgradedC1En || "",
            pronunciationScore: t.userSpeech.pronunciationScore ?? 75,
            accuracyScore: t.userSpeech.accuracyScore ?? 75,
            fluencyScore: t.userSpeech.fluencyScore ?? 75,
            prosodyScore: t.userSpeech.prosodyScore ?? 75,
            weakWords: (t.userSpeech.words || [])
              .filter((w) => w.color === "red")
              .map((w) => w.word),
          })),
        };
        const evalData = await evaluateMutation.mutateAsync(evalPayload);
        setReport(evalData);
        setStage("report");
      } catch {
        setStage("live");
      }
    },
    [evaluateMutation, examStyle, stopExaminerVoice],
  );

  const playExaminerVoice = useCallback(
    (audioUrl, fallbackText, onDone) => {
      stopExaminerVoice();
      if (audioUrl) {
        const audio = new Audio(audioUrl);
        examinerAudioRef.current = audio;
        setIsExaminerSpeaking(true);
        audio.onended = () => {
          setIsExaminerSpeaking(false);
          onDone?.();
        };
        audio.onerror = () => {
          setIsExaminerSpeaking(false);
          onDone?.();
        };
        audio.play().catch(() => {
          setIsExaminerSpeaking(false);
          onDone?.();
        });
        return;
      }

      if (fallbackText && window.speechSynthesis) {
        const utter = new SpeechSynthesisUtterance(fallbackText);
        utter.lang = "en-US";
        utter.rate = 0.98;
        setIsExaminerSpeaking(true);
        utter.onend = () => {
          setIsExaminerSpeaking(false);
          onDone?.();
        };
        utter.onerror = () => {
          setIsExaminerSpeaking(false);
          onDone?.();
        };
        window.speechSynthesis.speak(utter);
        return;
      }

      onDone?.();
    },
    [stopExaminerVoice],
  );

  const recorderRef = useRef(null);

  const handleTurnRecorded = useCallback(
    async ({ blob, localAudioUrl }) => {
      if (stageRef.current !== "live") return;

      const askedQuestion = currentQuestionRef.current;
      const activeTurnIdx = turnIndexRef.current;
      const extension = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";

      const formData = new FormData();
      formData.append("audio", blob, `turn-${activeTurnIdx}.${extension}`);
      formData.append(
        "payload",
        JSON.stringify({
          ...(videoId && selectedPreset === "__video__" ? { videoId } : {}),
          topicTitle: topicTitleRef.current || "English Speaking Exam",
          examStyle,
          turnIndex: activeTurnIdx,
          maxTurns,
          currentQuestionEn: askedQuestion,
          history: conversationLogRef.current.map((item) => ({
            role: item.role,
            content: item.en,
          })),
          targetVocabulary,
        }),
      );

      try {
        const res = await turnMutation.mutateAsync(formData);

        if (res.comparison?.usedTargetWords?.length) {
          setUsedVocabSet((prev) => {
            const next = new Set(prev);
            res.comparison.usedTargetWords.forEach((w) => next.add(w.toLowerCase()));
            return next;
          });
        }

        const newTurnRecord = {
          turnIndex: activeTurnIdx,
          questionEn: askedQuestion,
          userAudioUrl: localAudioUrl,
          userSpeech: res.userSpeech,
          comparison: res.comparison,
        };

        const updatedTurns = [...completedTurnsRef.current, newTurnRecord];
        setCompletedTurns(updatedTurns);

        setConversationLog((prev) => [
          ...prev,
          {
            id: `u-${Date.now()}`,
            role: "user",
            en: res.userSpeech.transcript,
            pronScore: res.userSpeech.pronunciationScore,
          },
          {
            id: `a-${Date.now() + 1}`,
            role: "assistant",
            en: res.examiner.replyEn,
            vi: res.examiner.replyVi,
          },
        ]);

        if (res.isCompleted) {
          playExaminerVoice(res.examiner.audioUrl, res.examiner.replyEn, () => {
            triggerEvaluation(updatedTurns);
          });
        } else {
          setTurnIndex(activeTurnIdx + 1);
          setCurrentQuestionEn(res.examiner.replyEn);
          setCurrentQuestionVi(res.examiner.replyVi);
          playExaminerVoice(res.examiner.audioUrl, res.examiner.replyEn, () => {
            if (stageRef.current === "live") {
              recorderRef.current?.startRecording?.();
            }
          });
        }
      } catch {
        // Error displayed in live room so candidate can record again
      }
    },
    [examStyle, maxTurns, playExaminerVoice, selectedPreset, targetVocabulary, triggerEvaluation, turnMutation, videoId],
  );

  const recorder = useVadVoiceRecorder({
    autoVad,
    silenceMs: 1750,
    maxDurationSec: 60,
    onRecorded: handleTurnRecorded,
  });
  recorderRef.current = recorder;

  useEffect(() => {
    return () => {
      stopExaminerVoice();
    };
  }, [stopExaminerVoice]);

  async function handleStartExam() {
    const useVideo = Boolean(videoId && selectedPreset === "__video__");
    const chosenTopic =
      selectedPreset === "__custom__"
        ? customTopicInput.trim() || PRESET_TOPICS[0]
        : selectedPreset === "__video__"
          ? ""
          : selectedPreset;

    setCompletedTurns([]);
    setConversationLog([]);
    setUsedVocabSet(new Set());
    setReport(null);
    setTurnIndex(1);
    setSessionSec(0);

    const data = await startMutation.mutateAsync({
      ...(useVideo ? { videoId } : {}),
      customTopic: chosenTopic,
      examStyle,
      maxTurns,
    });

    setTopicTitle(data.topicTitle);
    setExaminerIntroVi(data.examinerIntroVi);
    setTargetVocabulary(data.targetVocabulary || []);
    setCurrentQuestionEn(data.questionEn);
    setCurrentQuestionVi(data.questionVi);
    setConversationLog([
      {
        id: `a-${Date.now()}`,
        role: "assistant",
        en: data.questionEn,
        vi: data.questionVi,
      },
    ]);
    setStage("live");

    playExaminerVoice(data.examinerAudioUrl, data.questionEn, () => {
      if (stageRef.current === "live") {
        recorder.startRecording();
      }
    });
  }

  function handleBargeInSpeakNow() {
    stopExaminerVoice();
    if (!recorder.isRecording && !turnMutation.isPending) {
      recorder.startRecording();
    }
  }

  function handleResetToSetup() {
    stopExaminerVoice();
    recorder.stopRecording({ cancel: true });
    setStage("setup");
    setReport(null);
  }

  const activeError =
    recorder.error ||
    startMutation.error?.response?.data?.message ||
    turnMutation.error?.response?.data?.message ||
    evaluateMutation.error?.response?.data?.message;

  return (
    <section className="min-h-full bg-canvas px-4 py-8 text-coal sm:px-6 lg:px-10">
      <div className="mx-auto max-w-5xl">
        {/* Top Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          {videoId ? (
            <Button asChild size="sm" variant="ghost">
              <Link to={`/videos/${videoId}/bilingual`}>
                <ArrowLeft size={16} /> Quay lại bài học Video
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm" variant="ghost">
              <Link to="/">
                <ArrowLeft size={16} /> Trang chủ
              </Link>
            </Button>
          )}

          {stage === "live" ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 dark:bg-red-950/60 dark:text-red-300">
                <Radio size={13} className="animate-pulse" /> LIVE • {formatTimer(sessionSec)}
              </span>
              <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-coal dark:bg-[#252320] dark:text-[#faf9f5]">
                Lượt {turnIndex} / {maxTurns}
              </span>
              {completedTurns.length >= 1 ? (
                <Button
                  disabled={turnMutation.isPending || evaluateMutation.isPending}
                  onClick={() => {
                    recorder.stopRecording({ cancel: true });
                    triggerEvaluation(completedTurns);
                  }}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Kết thúc & Chấm điểm ngay
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* STAGE 1: SETUP */}
        {stage === "setup" ? (
          <Card className="p-6 sm:p-8">
            <div className="max-w-2xl">
              <Badge variant="secondary" className="gap-1.5">
                <Sparkles size={13} /> Realtime Voice-to-Voice Examiner
              </Badge>
              <h1 className="mt-3 text-3xl font-semibold tracking-[-0.75px] text-coal dark:text-[#faf9f5] sm:text-4xl">
                Phòng thi Vấn đáp Speaking & Đối chiếu giọng C1
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-body dark:text-[#d5d2ca] sm:text-base">
                Giám khảo AI hỏi trực tiếp bằng giọng nói, tự động bắt nhịp khi bạn ngừng nói (VAD) để hỏi xoáy sâu, và xuất bảng điểm 4 tiêu chí kèm bản thu đối chiếu giọng bạn với giọng mẫu bản xứ Band C1.
              </p>
            </div>

            <div className="mt-7 space-y-6">
              {/* Topic choice */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  1. Chọn chủ đề vấn đáp
                </label>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {videoId ? (
                    <button
                      className={cn(
                        "rounded-lg border p-3.5 text-left transition-colors sm:col-span-2",
                        selectedPreset === "__video__"
                          ? "border-notion-primary bg-notion-lavender/45 dark:bg-[#251c3a]"
                          : "border-hairline hover:bg-cream-soft dark:border-[#2e2b27]",
                      )}
                      onClick={() => setSelectedPreset("__video__")}
                      type="button"
                    >
                      <span className="text-xs font-semibold uppercase text-notion-primary dark:text-[#b4a7ff]">
                        Gắn với Video bài học hiện tại
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-coal dark:text-[#faf9f5]">
                        Thi vấn đáp dựa trên nội dung & từ vựng của Video bạn đang học
                      </p>
                    </button>
                  ) : null}

                  {PRESET_TOPICS.map((topic) => (
                    <button
                      className={cn(
                        "rounded-lg border p-3.5 text-left text-sm font-medium transition-colors",
                        selectedPreset === topic
                          ? "border-notion-primary bg-notion-lavender/45 text-coal dark:bg-[#251c3a] dark:text-[#faf9f5]"
                          : "border-hairline text-ink-body hover:bg-cream-soft dark:border-[#2e2b27]",
                      )}
                      key={topic}
                      onClick={() => setSelectedPreset(topic)}
                      type="button"
                    >
                      {topic}
                    </button>
                  ))}

                  <button
                    className={cn(
                      "rounded-lg border p-3.5 text-left text-sm font-medium transition-colors sm:col-span-2",
                      selectedPreset === "__custom__"
                        ? "border-notion-primary bg-notion-lavender/45 text-coal dark:bg-[#251c3a] dark:text-[#faf9f5]"
                        : "border-hairline text-ink-body hover:bg-cream-soft dark:border-[#2e2b27]",
                    )}
                    onClick={() => setSelectedPreset("__custom__")}
                    type="button"
                  >
                    Tự nhập chủ đề bất kỳ bạn muốn luyện...
                  </button>
                </div>

                {selectedPreset === "__custom__" ? (
                  <Input
                    className="mt-2"
                    onChange={(e) => setCustomTopicInput(e.target.value)}
                    placeholder="VD: Remote work vs Office work, Job interview for Software Engineer..."
                    value={customTopicInput}
                  />
                ) : null}
              </div>

              {/* Exam Style */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  2. Phong cách giám khảo
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {EXAM_STYLES.map((style) => (
                    <button
                      className={cn(
                        "rounded-lg border p-4 text-left transition-colors",
                        examStyle === style.id
                          ? "border-notion-primary bg-notion-sky/45 dark:bg-[#15283a]"
                          : "border-hairline hover:bg-cream-soft dark:border-[#2e2b27]",
                      )}
                      key={style.id}
                      onClick={() => setExamStyle(style.id)}
                      type="button"
                    >
                      <p className="text-sm font-semibold text-coal dark:text-[#faf9f5]">{style.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">{style.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Turns & VAD Settings */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-hairline bg-cream-soft p-4 dark:border-[#2e2b27] dark:bg-[#252320]">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-coal dark:text-[#faf9f5]">Độ dài bài thi:</span>
                  {[2, 3, 4].map((n) => (
                    <button
                      className={cn(
                        "rounded-md border px-3 py-1.5 text-xs font-semibold",
                        maxTurns === n
                          ? "border-coal bg-coal text-white dark:border-[#faf9f5] dark:bg-[#faf9f5] dark:text-[#181715]"
                          : "border-hairline bg-canvas text-ink-body",
                      )}
                      key={n}
                      onClick={() => setMaxTurns(n)}
                      type="button"
                    >
                      {n} lượt hỏi (~{n} phút)
                    </button>
                  ))}
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-coal dark:text-[#faf9f5]">
                  <input
                    checked={autoVad}
                    onChange={(e) => setAutoVad(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Tự động bắt nhịp khi ngừng nói (Auto-VAD)</span>
                </label>
              </div>

              {activeError ? (
                <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                  {activeError}
                </p>
              ) : null}

              <div className="flex justify-end">
                <Button
                  className="h-11 px-6 text-sm"
                  isLoading={startMutation.isPending}
                  onClick={handleStartExam}
                  size="lg"
                  type="button"
                >
                  <Mic size={17} />
                  Vào Phòng thi & Nghe câu hỏi đầu tiên
                </Button>
              </div>
            </div>
          </Card>
        ) : null}

        {/* STAGE 2: LIVE VOICE-TO-VOICE ROOM */}
        {stage === "live" ? (
          <div className="space-y-5">
            {/* Topic & Target Vocab Header */}
            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-notion-primary dark:text-[#b4a7ff]">
                    Chủ đề: {topicTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">{examinerIntroVi}</p>
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-hairline px-2.5 py-1 text-xs font-medium">
                    <input
                      checked={autoVad}
                      onChange={(e) => setAutoVad(e.target.checked)}
                      type="checkbox"
                    />
                    Auto-VAD
                  </label>
                  <Button
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setShowSubtitles((v) => !v)}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    {showSubtitles ? <EyeOff size={13} /> : <Eye size={13} />}
                    {showSubtitles ? "Ẩn phụ đề" : "Hiện phụ đề"}
                  </Button>
                </div>
              </div>

              {targetVocabulary.length > 0 ? (
                <div className="mt-3 border-t border-hairline pt-3 dark:border-[#2e2b27]">
                  <span className="mr-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Collocations gợi ý ăn điểm:
                  </span>
                  <div className="mt-1.5 inline-flex flex-wrap gap-1.5">
                    {targetVocabulary.map((phrase) => {
                      const used = usedVocabSet.has(phrase.toLowerCase());
                      return (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
                            used
                              ? "bg-notion-mint text-notion-mint-ink dark:bg-emerald-950/70 dark:text-emerald-300"
                              : "bg-notion-lavender text-notion-lavender-ink dark:bg-[#251c3a] dark:text-[#dfd6f7]",
                          )}
                          key={phrase}
                        >
                          {used ? <CheckCircle2 size={11} /> : null}
                          {phrase}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </Card>

            {/* Center Voice Stage */}
            <Card className="border-2 border-notion-primary/30 p-6 text-center sm:p-8">
              <div className="mx-auto max-w-2xl space-y-5">
                {/* Current Question Display */}
                <div className="space-y-1.5">
                  <Badge variant="secondary">
                    {isExaminerSpeaking
                      ? "Giám khảo đang nói..."
                      : turnMutation.isPending
                        ? "Đang chấm phát âm & phân tích câu trả lời..."
                        : recorder.isRecording
                          ? "Lượt của bạn — Hãy trả lời bằng tiếng Anh"
                          : "Sẵn sàng trả lời"}
                  </Badge>

                  {showSubtitles ? (
                    <div className="pt-2">
                      <p className="text-lg font-semibold leading-snug text-coal dark:text-[#faf9f5] sm:text-xl">
                        “{currentQuestionEn}”
                      </p>
                      {currentQuestionVi ? (
                        <p className="mt-1.5 text-xs text-ink-muted sm:text-sm">{currentQuestionVi}</p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="pt-2 text-sm italic text-ink-muted">
                      (Đang ẩn chữ câu hỏi để luyện nghe phản xạ như thi thật)
                    </p>
                  )}
                </div>

                {/* Live Audio Waveform Bars */}
                <div className="flex h-20 items-center justify-center gap-1.5">
                  {recorder.bars.map((level, idx) => {
                    const activeHeight = isExaminerSpeaking
                      ? 22 + ((idx * 17) % 38)
                      : recorder.isRecording
                        ? Math.round(12 + level * 64)
                        : 10;
                    return (
                      <span
                        className={cn(
                          "w-2 rounded-full transition-all duration-100",
                          isExaminerSpeaking
                            ? "animate-pulse bg-notion-primary"
                            : recorder.isRecording
                              ? recorder.hasDetectedSpeech
                                ? "bg-emerald-500"
                                : "bg-notion-primary/70"
                              : "bg-hairline dark:bg-[#38342f]",
                        )}
                        key={idx}
                        style={{ height: `${activeHeight}px` }}
                      />
                    );
                  })}
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {isExaminerSpeaking ? (
                    <Button onClick={handleBargeInSpeakNow} type="button" variant="outline">
                      <Mic size={15} />
                      Ngắt lời & Trả lời ngay
                    </Button>
                  ) : turnMutation.isPending ? (
                    <div className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted">
                      <Spinner size="sm" />
                      <span>Azure Speech & Giám khảo AI đang xử lý...</span>
                    </div>
                  ) : recorder.isRecording ? (
                    <div className="flex flex-col items-center gap-2">
                      <Button
                        className="h-11 px-6"
                        onClick={() => recorder.stopRecording({ cancel: false })}
                        type="button"
                      >
                        <Square size={14} />
                        Xong lượt nói ({formatTimer(recorder.elapsedSec)})
                      </Button>
                      <span className="text-xs text-ink-muted">
                        {autoVad
                          ? recorder.hasDetectedSpeech
                            ? "Đã bắt được giọng nói — sẽ tự động gửi sau ~1.7s khi bạn dừng nói"
                            : "Hãy bắt đầu nói vào mic..."
                          : "Bấm nút trên ngay khi bạn trả lời xong"}
                      </span>
                    </div>
                  ) : (
                    <>
                      <Button
                        onClick={() => playExaminerVoice("", currentQuestionEn)}
                        type="button"
                        variant="outline"
                      >
                        <Volume2 size={15} />
                        Nghe lại câu hỏi
                      </Button>
                      <Button className="h-11 px-6" onClick={() => recorder.startRecording()} type="button">
                        <Mic size={16} />
                        Bấm để Trả lời
                      </Button>
                    </>
                  )}
                </div>

                {activeError ? (
                  <p className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                    {activeError}
                  </p>
                ) : null}
              </div>
            </Card>

            {/* Live Transcript History */}
            {conversationLog.length > 0 ? (
              <Card className="p-4 sm:p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Nhật ký phỏng vấn trực tiếp
                </p>
                <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
                  {conversationLog.map((entry) => (
                    <div
                      className={cn(
                        "rounded-lg p-3 text-sm",
                        entry.role === "assistant"
                          ? "bg-cream-soft text-coal dark:bg-[#252320] dark:text-[#faf9f5]"
                          : "bg-notion-lavender/55 text-notion-charcoal dark:bg-[#251c3a] dark:text-[#e6e0f5]",
                      )}
                      key={entry.id}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold opacity-75">
                        <span>{entry.role === "assistant" ? "Giám khảo AI" : "Bạn trả lời"}</span>
                        {entry.pronScore !== undefined ? <span>Phát âm: {entry.pronScore}/100</span> : null}
                      </div>
                      <p className="mt-1 font-medium">{showSubtitles || entry.role === "user" ? entry.en : "•••"}</p>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </div>
        ) : null}

        {/* STAGE 3: EVALUATING */}
        {stage === "evaluating" ? (
          <Card className="flex flex-col items-center justify-center gap-3 p-14 text-center">
            <Spinner />
            <h2 className="text-lg font-semibold text-coal dark:text-[#faf9f5]">
              Hội đồng Giám khảo AI đang tổng hợp Bảng chẩn đoán 4 tiêu chí...
            </h2>
            <p className="max-w-md text-sm text-ink-muted">
              Đang kết hợp điểm phát âm/ngữ điệu từ Azure Speech với phân tích từ vựng, ngữ pháp và bản thu đối chiếu Band C1.
            </p>
          </Card>
        ) : null}

        {/* STAGE 4: 4-DIMENSION REPORT & SIDE-BY-SIDE VOICE COMPARISON */}
        {stage === "report" && report ? (
          <SpeakingExamReport
            completedTurns={completedTurns}
            onRestart={handleResetToSetup}
            report={report}
            topicTitle={topicTitle}
          />
        ) : null}
      </div>
    </section>
  );
}
