import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Languages, MessageSquareText, Mic, MicOff, RotateCcw, Send, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog.jsx";
import { Button } from "../../../components/ui/button.jsx";
import { Badge } from "../../../components/ui/badge.jsx";
import { Input } from "../../../components/ui/input.jsx";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { cn } from "../../../utils/cn.js";
import { useVideoRoleplay } from "../hooks/useAiAgent.js";

const PERSONAS = [
  { id: "partner", label: "Bạn cùng học" },
  { id: "character", label: "Nhập vai nhân vật" },
  { id: "debate", label: "Phản biện" },
];

export default function VideoRoleplayDialog({ videoId, videoTitle, triggerClassName, compact = false }) {
  const [open, setOpen] = useState(false);
  const [persona, setPersona] = useState("partner");
  const [scenarioVi, setScenarioVi] = useState("");
  const [targetPhrases, setTargetPhrases] = useState([]);
  const [usedPhraseSet, setUsedPhraseSet] = useState(() => new Set());
  const [turns, setTurns] = useState([]);
  const [draft, setDraft] = useState("");
  const [showVi, setShowVi] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const scrollEndRef = useRef(null);

  const roleplayMutation = useVideoRoleplay();

  function startSession(nextPersona = persona) {
    if (!videoId) return;
    setTurns([]);
    setScenarioVi("");
    setTargetPhrases([]);
    setUsedPhraseSet(new Set());
    roleplayMutation.mutate(
      { videoId, action: "start", persona: nextPersona },
      {
        onSuccess: (data) => {
          setScenarioVi(data.scenarioVi || "");
          setTargetPhrases(data.targetPhrases || []);
          setTurns([
            {
              id: `ai-${Date.now()}`,
              role: "assistant",
              en: data.replyEn,
              vi: data.replyVi,
            },
          ]);
        },
      },
    );
  }

  useEffect(() => {
    if (open && turns.length === 0 && !roleplayMutation.isPending) {
      startSession(persona);
    }
  }, [open]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns.length, roleplayMutation.isPending]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
    };
  }, []);

  function handlePersonaChange(nextPersona) {
    if (nextPersona === persona || roleplayMutation.isPending) return;
    setPersona(nextPersona);
    startSession(nextPersona);
  }

  function toggleVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      window.alert("Trình duyệt hiện tại không hỗ trợ nhận diện giọng nói trực tiếp.");
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || "";
      if (spoken) {
        setDraft((prev) => (prev ? `${prev} ${spoken}` : spoken));
      }
    };
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  function handleSend(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || roleplayMutation.isPending || !videoId) return;

    const userTurnId = `user-${Date.now()}`;
    const historyForApi = turns.map((t) => ({
      role: t.role,
      content: t.en,
    }));

    setDraft("");
    setTurns((prev) => [...prev, { id: userTurnId, role: "user", en: message, feedback: null }]);

    roleplayMutation.mutate(
      {
        videoId,
        action: "reply",
        persona,
        history: historyForApi,
        userMessage: message,
        targetPhrases,
      },
      {
        onSuccess: (data) => {
          if (data.feedback?.usedPhrases?.length) {
            setUsedPhraseSet((prev) => {
              const next = new Set(prev);
              data.feedback.usedPhrases.forEach((p) => next.add(p.toLowerCase()));
              return next;
            });
          }

          setTurns((prev) => [
            ...prev.map((t) => (t.id === userTurnId ? { ...t, feedback: data.feedback } : t)),
            {
              id: `ai-${Date.now()}`,
              role: "assistant",
              en: data.replyEn,
              vi: data.replyVi,
            },
          ]);
        },
      },
    );
  }

  const errorMessage =
    roleplayMutation.error?.response?.data?.message || roleplayMutation.error?.message;

  return (
    <>
      <Button
        className={cn("h-8 gap-1.5 px-2.5 text-xs font-medium", triggerClassName)}
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <MessageSquareText size={14} />
        {!compact ? <span>Thảo luận AI</span> : <span className="hidden sm:inline">Thảo luận AI</span>}
      </Button>

      {videoId ? (
        <Button
          asChild
          className={cn("h-8 gap-1.5 px-2.5 text-xs font-medium", triggerClassName)}
          size="sm"
          variant="outline"
        >
          <Link title="Vào Phòng thi Vấn đáp Speaking theo video này" to={`/speaking-exam?videoId=${videoId}`}>
            <Mic size={14} />
            {!compact ? <span>Thi Speaking</span> : <span className="hidden sm:inline">Thi Speaking</span>}
          </Link>
        </Button>
      ) : null}

      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="flex h-[85vh] max-h-[760px] max-w-2xl flex-col gap-3 p-4 sm:p-6">
          <DialogHeader className="shrink-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div className="flex flex-wrap items-center gap-1.5">
                {PERSONAS.map((item) => (
                  <button
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      persona === item.id
                        ? "border-coal bg-coal text-white dark:border-[#faf9f5] dark:bg-[#faf9f5] dark:text-[#181715]"
                        : "border-hairline text-ink-muted hover:bg-cream-soft dark:border-[#2e2b27]",
                    )}
                    disabled={roleplayMutation.isPending}
                    key={item.id}
                    onClick={() => handlePersonaChange(item.id)}
                    type="button"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  className="h-7 px-2 text-xs"
                  onClick={() => setShowVi((v) => !v)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <Languages size={13} />
                  {showVi ? "Ẩn dịch" : "Hiện dịch"}
                </Button>
                <Button
                  className="h-7 px-2 text-xs"
                  disabled={roleplayMutation.isPending}
                  onClick={() => startSession(persona)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <RotateCcw size={13} />
                  Làm mới
                </Button>
              </div>
            </div>
            <DialogTitle className="line-clamp-1 text-lg sm:text-xl">
              Thảo luận tiếng Anh: {videoTitle || "Video Lesson"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {scenarioVi || "Luyện phản xạ hội thoại và vận dụng cụm từ hay từ video vừa học."}
            </DialogDescription>
          </DialogHeader>

          {targetPhrases.length > 0 ? (
            <div className="shrink-0 rounded-lg bg-cream-soft p-2.5 dark:bg-[#252320]">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Thử dùng các cụm từ trong video ({usedPhraseSet.size}/{targetPhrases.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {targetPhrases.map((phrase) => {
                  const used =
                    usedPhraseSet.has(phrase.toLowerCase()) ||
                    turns.some((t) => t.role === "user" && t.en.toLowerCase().includes(phrase.toLowerCase()));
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
                      {used ? <CheckCircle2 size={12} /> : <Sparkles size={11} />}
                      {phrase}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto rounded-lg border border-hairline bg-cream-soft/50 p-3 dark:border-[#2e2b27] dark:bg-[#181715]">
            {turns.map((turn) => (
              <div
                className={cn("flex flex-col", turn.role === "user" ? "items-end" : "items-start")}
                key={turn.id}
              >
                <div
                  className={cn(
                    "max-w-[86%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed",
                    turn.role === "user"
                      ? "bg-notion-primary text-white"
                      : "border border-hairline bg-canvas text-coal dark:border-[#2e2b27] dark:bg-[#22201d] dark:text-[#faf9f5]",
                  )}
                >
                  <p className="font-medium">{turn.en}</p>
                  {turn.role === "assistant" && showVi && turn.vi ? (
                    <p className="mt-1.5 border-t border-hairline pt-1.5 text-xs text-ink-muted dark:border-[#2e2b27]">
                      {turn.vi}
                    </p>
                  ) : null}
                </div>

                {turn.role === "user" && turn.feedback ? (
                  <div className="mt-1.5 max-w-[86%] rounded-lg bg-notion-yellow/60 p-2.5 text-xs text-notion-charcoal dark:bg-[#332b12] dark:text-[#f7e8be]">
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span>AI Coach • Độ tự nhiên: {turn.feedback.naturalnessScore}/100</span>
                    </div>
                    {turn.feedback.rephraseEn ? (
                      <p className="mt-1">
                        <span className="font-semibold">Cách nói tự nhiên hơn:</span> “{turn.feedback.rephraseEn}”
                      </p>
                    ) : null}
                    <p className="mt-1 opacity-90">{turn.feedback.coachNoteVi}</p>
                  </div>
                ) : null}
              </div>
            ))}

            {roleplayMutation.isPending ? (
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Spinner size="sm" />
                <span>AI đang suy nghĩ...</span>
              </div>
            ) : null}

            {errorMessage ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                {errorMessage}
              </p>
            ) : null}

            <div ref={scrollEndRef} />
          </div>

          <form className="flex shrink-0 items-center gap-2" onSubmit={handleSend}>
            <Button
              aria-label={isListening ? "Dừng thu giọng" : "Nói bằng giọng"}
              className={cn(isListening && "border-red-400 bg-red-50 text-red-600")}
              onClick={toggleVoiceInput}
              size="icon"
              title="Nhập bằng giọng nói tiếng Anh"
              type="button"
              variant="outline"
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </Button>
            <Input
              className="h-10 flex-1"
              disabled={roleplayMutation.isPending}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Trả lời bằng tiếng Anh (hoặc bấm mic để nói)..."
              value={draft}
            />
            <Button
              className="h-10 px-4"
              disabled={!draft.trim() || roleplayMutation.isPending}
              type="submit"
            >
              <Send size={15} />
              <span className="hidden sm:inline">Gửi</span>
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
