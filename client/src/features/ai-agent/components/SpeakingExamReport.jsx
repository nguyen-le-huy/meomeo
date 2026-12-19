import { useEffect, useRef, useState } from "react";
import {
  Award,
  CheckCircle2,
  Mic,
  Pause,
  RotateCcw,
  Sparkles,
  Target,
  Volume2,
} from "lucide-react";
import { Button } from "../../../components/ui/button.jsx";
import { Badge } from "../../../components/ui/badge.jsx";
import { Card, CardContent } from "../../../components/ui/card.jsx";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { cn } from "../../../utils/cn.js";
import { useSpeakingExamTts } from "../hooks/useAiAgent.js";

function HighlightedC1Text({ text }) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return (
    <p className="text-sm font-medium leading-relaxed text-coal dark:text-[#faf9f5] sm:text-[15px]">
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <span
              className="mx-0.5 rounded bg-notion-lavender px-1.5 py-0.5 font-semibold text-notion-lavender-ink dark:bg-[#2e214d] dark:text-[#e3dbff]"
              key={idx}
            >
              {part.slice(2, -2)}
            </span>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
}

function getWordColorClass(color) {
  if (color === "red") return "text-red-600 underline decoration-red-400/70 decoration-wavy dark:text-red-400";
  if (color === "yellow") return "text-amber-700 dark:text-amber-300";
  return "text-coal dark:text-[#faf9f5]";
}

const DIMENSION_META = [
  {
    key: "fluency",
    title: "Fluency & Coherence",
    subtitle: "Độ trôi chảy & Mạch lạc",
    cardClass: "bg-notion-sky/65 text-notion-charcoal dark:bg-[#15283a] dark:text-[#cfe2ff]",
    badgeClass: "bg-white/80 text-notion-sky-ink dark:bg-white/10 dark:text-[#cfe2ff]",
  },
  {
    key: "lexical",
    title: "Lexical Resource",
    subtitle: "Vốn từ vựng & Collocations",
    cardClass: "bg-notion-lavender/70 text-notion-charcoal dark:bg-[#251c3a] dark:text-[#dfd6f7]",
    badgeClass: "bg-white/80 text-notion-lavender-ink dark:bg-white/10 dark:text-[#dfd6f7]",
  },
  {
    key: "grammar",
    title: "Grammatical Range",
    subtitle: "Độ đa dạng & Chuẩn ngữ pháp",
    cardClass: "bg-notion-peach/70 text-notion-charcoal dark:bg-[#3a2616] dark:text-[#f8d4c4]",
    badgeClass: "bg-white/80 text-notion-peach-ink dark:bg-white/10 dark:text-[#f8d4c4]",
  },
  {
    key: "pronunciation",
    title: "Pronunciation & Prosody",
    subtitle: "Phát âm & Ngữ điệu (Azure)",
    cardClass: "bg-notion-mint/70 text-notion-charcoal dark:bg-[#14301c] dark:text-[#c4efe7]",
    badgeClass: "bg-white/80 text-notion-mint-ink dark:bg-white/10 dark:text-[#c4efe7]",
  },
];

export default function SpeakingExamReport({ report, completedTurns = [], topicTitle, onRestart }) {
  const [playingId, setPlayingId] = useState(null);
  const [synthesizedMap, setSynthesizedMap] = useState({});
  const audioRef = useRef(null);
  const ttsMutation = useSpeakingExamTts();

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      window.speechSynthesis?.cancel?.();
    };
  }, []);

  function stopCurrentAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    window.speechSynthesis?.cancel?.();
    setPlayingId(null);
  }

  function playAudioUrl(url, id, fallbackText) {
    if (playingId === id) {
      stopCurrentAudio();
      return;
    }
    stopCurrentAudio();

    if (url) {
      const audio = new Audio(url);
      audioRef.current = audio;
      setPlayingId(id);
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      audio.play().catch(() => setPlayingId(null));
      return;
    }

    if (fallbackText && window.speechSynthesis) {
      const utter = new SpeechSynthesisUtterance(fallbackText);
      utter.lang = "en-US";
      utter.rate = 0.96;
      setPlayingId(id);
      utter.onend = () => setPlayingId(null);
      utter.onerror = () => setPlayingId(null);
      window.speechSynthesis.speak(utter);
    }
  }

  async function handlePlayModelC1(turn, idx) {
    const id = `c1-${idx}`;
    if (playingId === id) {
      stopCurrentAudio();
      return;
    }

    const existingUrl = turn.comparison?.modelC1AudioUrl || synthesizedMap[idx];
    const cleanText =
      turn.comparison?.cleanC1Text ||
      String(turn.comparison?.upgradedC1En || "").replace(/\*\*([^*]+)\*\*/g, "$1");

    if (existingUrl) {
      playAudioUrl(existingUrl, id, cleanText);
      return;
    }

    try {
      const data = await ttsMutation.mutateAsync({ text: cleanText, role: "model_c1" });
      if (data?.audioUrl) {
        setSynthesizedMap((prev) => ({ ...prev, [idx]: data.audioUrl }));
        playAudioUrl(data.audioUrl, id, cleanText);
        return;
      }
    } catch {
      // fallback to browser speechSynthesis
    }
    playAudioUrl("", id, cleanText);
  }

  return (
    <div className="space-y-8">
      {/* Top Overall Band Banner */}
      <Card className="border-2 border-notion-primary/35 bg-canvas p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-notion-primary text-white">
                <Award size={13} className="mr-1" /> Báo cáo Chẩn đoán Speaking
              </Badge>
              <Badge variant="secondary">CEFR {report.cefrLevel}</Badge>
              <span className="text-xs font-medium text-ink-muted">
                {completedTurns.length} lượt vấn đáp • {topicTitle}
              </span>
            </div>
            <h2 className="text-2xl font-semibold tracking-[-0.5px] text-coal dark:text-[#faf9f5] sm:text-3xl">
              Ước tính Band {Number(report.overallBand).toFixed(1)} • Tổng điểm {report.overallScore}/100
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-ink-body dark:text-[#d5d2ca]">
              {report.examinerClosingVi}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Button onClick={onRestart} type="button">
              <RotateCcw size={15} />
              Thi lại lượt mới
            </Button>
          </div>
        </div>

        {/* 4-Dimension Scorecard */}
        <div className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {DIMENSION_META.map((meta) => {
            const dim = report.dimensions?.[meta.key] || { score: 70, band: 6.0, feedbackVi: "" };
            return (
              <div className={cn("flex flex-col rounded-lg p-4", meta.cardClass)} key={meta.key}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide opacity-80">
                    {meta.subtitle}
                  </span>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", meta.badgeClass)}>
                    Band {Number(dim.band).toFixed(1)}
                  </span>
                </div>
                <p className="mt-1 text-base font-semibold">{meta.title}</p>
                <div className="mt-2.5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold">{dim.score}</span>
                  <span className="text-xs opacity-75">/ 100</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-current opacity-75"
                    style={{ width: `${Math.min(100, Math.max(8, dim.score))}%` }}
                  />
                </div>
                <p className="mt-3 text-xs leading-relaxed opacity-95">{dim.feedbackVi}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Strengths & Priority Fixes */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 size={16} /> Điểm sáng trong phần thi
            </h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-body dark:text-[#d5d2ca]">
              {(report.strengthsVi || []).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-notion-primary dark:text-[#a89cf7]">
              <Target size={16} /> Trọng tâm cần sửa để tăng Band
            </h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-body dark:text-[#d5d2ca]">
              {(report.priorityFixesVi || []).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Side-by-Side Voice Comparison Section */}
      <section className="space-y-4">
        <div>
          <h3 className="text-xl font-semibold tracking-[-0.3px] text-coal dark:text-[#faf9f5] sm:text-2xl">
            Đối chiếu giọng từng câu: Giọng của bạn vs Mẫu bản xứ Band C1
          </h3>
          <p className="mt-1 text-sm text-ink-muted">
            Nghe trực tiếp bản thu của bạn đặt cạnh câu nâng cấp C1 giữ nguyên 100% ý gốc để chỉnh ngữ điệu, từ vựng và cách nối âm.
          </p>
        </div>

        <div className="space-y-5">
          {completedTurns.map((turn, idx) => {
            const userPlayId = `user-${idx}`;
            const c1PlayId = `c1-${idx}`;
            const isPlayingUser = playingId === userPlayId;
            const isPlayingC1 = playingId === c1PlayId;
            const words = turn.userSpeech?.words || [];

            return (
              <Card className="overflow-hidden" key={idx}>
                <div className="border-b border-hairline bg-cream-soft px-5 py-3 dark:border-[#2e2b27] dark:bg-[#252320]">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Câu hỏi lượt {idx + 1}
                  </span>
                  <p className="mt-0.5 text-sm font-semibold text-coal dark:text-[#faf9f5]">
                    “{turn.questionEn}”
                  </p>
                </div>

                <div className="grid divide-y divide-hairline lg:grid-cols-2 lg:divide-x lg:divide-y-0 dark:divide-[#2e2b27]">
                  {/* Left: User's Original Voice & Speech Analysis */}
                  <div className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="border-hairline bg-cream-soft text-coal dark:text-[#faf9f5]">
                          <Mic size={12} className="mr-1" /> Câu bạn nói
                        </Badge>
                        <span className="text-xs font-medium text-ink-muted">
                          Pron {turn.userSpeech?.pronunciationScore ?? "--"}đ • Fluency{" "}
                          {turn.userSpeech?.fluencyScore ?? "--"}đ
                        </span>
                      </div>

                      {turn.userAudioUrl ? (
                        <Button
                          className="h-8 gap-1.5 px-3 text-xs"
                          onClick={() => playAudioUrl(turn.userAudioUrl, userPlayId)}
                          size="sm"
                          type="button"
                          variant={isPlayingUser ? "default" : "outline"}
                        >
                          {isPlayingUser ? <Pause size={13} /> : <Volume2 size={13} />}
                          {isPlayingUser ? "Đang phát..." : "Nghe lại giọng bạn"}
                        </Button>
                      ) : null}
                    </div>

                    <div className="rounded-lg border border-hairline bg-cream-soft/50 p-3.5 dark:border-[#2e2b27] dark:bg-[#181715]">
                      {words.length ? (
                        <p className="flex flex-wrap gap-x-1.5 gap-y-1 text-sm font-medium leading-relaxed sm:text-[15px]">
                          {words.map((w, wIdx) => (
                            <span
                              className={getWordColorClass(w.color)}
                              key={`${w.word}-${wIdx}`}
                              title={`Độ chính xác: ${w.accuracyScore}/100`}
                            >
                              {w.word}
                            </span>
                          ))}
                        </p>
                      ) : (
                        <p className="text-sm font-medium text-coal dark:text-[#faf9f5]">
                          {turn.userSpeech?.transcript}
                        </p>
                      )}
                    </div>

                    {turn.comparison?.errorNotesVi?.length ? (
                      <div className="space-y-1 rounded-lg bg-notion-peach/50 p-3 text-xs text-notion-peach-ink dark:bg-[#2c1d12] dark:text-[#f8d4c4]">
                        <p className="font-semibold">Điểm ngập ngừng / cần chỉnh:</p>
                        <ul className="list-disc space-y-0.5 pl-4">
                          {turn.comparison.errorNotesVi.map((note, nIdx) => (
                            <li key={nIdx}>{note}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>

                  {/* Right: Native C1 Upgraded Voice & Comparison */}
                  <div className="space-y-3 bg-notion-lavender/20 p-5 dark:bg-[#1c1729]/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="secondary" className="gap-1">
                        <Sparkles size={12} /> Bản nâng cấp Band C1 (Giữ nguyên ý)
                      </Badge>

                      <Button
                        className="h-8 gap-1.5 px-3 text-xs"
                        disabled={ttsMutation.isPending && playingId === c1PlayId}
                        onClick={() => handlePlayModelC1(turn, idx)}
                        size="sm"
                        type="button"
                        variant="default"
                      >
                        {ttsMutation.isPending && !turn.comparison?.modelC1AudioUrl && !synthesizedMap[idx] ? (
                          <Spinner size="sm" />
                        ) : isPlayingC1 ? (
                          <Pause size={13} />
                        ) : (
                          <Volume2 size={13} />
                        )}
                        {isPlayingC1 ? "Đang đọc mẫu..." : "Nghe giọng mẫu bản xứ"}
                      </Button>
                    </div>

                    <div className="rounded-lg border border-notion-primary/25 bg-canvas p-3.5 dark:border-[#372b5c] dark:bg-[#181715]">
                      <HighlightedC1Text text={turn.comparison?.upgradedC1En} />
                      {turn.comparison?.upgradedC1Vi ? (
                        <p className="mt-2 border-t border-hairline pt-2 text-xs text-ink-muted dark:border-[#2e2b27]">
                          {turn.comparison.upgradedC1Vi}
                        </p>
                      ) : null}
                    </div>

                    {turn.comparison?.whyBetterVi ? (
                      <div className="rounded-lg bg-notion-mint/55 p-3 text-xs text-notion-mint-ink dark:bg-[#14301c] dark:text-[#c4efe7]">
                        <span className="font-semibold">Vì sao ăn điểm C1: </span>
                        {turn.comparison.whyBetterVi}
                      </div>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
