import { useEffect, useMemo, useState } from "react";
import { BookOpenText, CheckCircle2, HelpCircle, Sparkles, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog.jsx";
import { Button } from "../../../components/ui/button.jsx";
import { Badge } from "../../../components/ui/badge.jsx";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { cn } from "../../../utils/cn.js";
import { useDictionaryReview } from "../hooks/useAiAgent.js";

function HighlightedStoryParagraph({ text }) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return (
    <p className="text-sm font-medium leading-relaxed text-coal dark:text-[#faf9f5] sm:text-base">
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          const clean = part.slice(2, -2);
          return (
            <span
              className="mx-0.5 rounded bg-notion-lavender px-1.5 py-0.5 font-semibold text-notion-lavender-ink dark:bg-[#2d2047] dark:text-[#e2d9ff]"
              key={idx}
            >
              {clean}
            </span>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
}

export default function DictionarySmartReviewDialog({ candidateWords = [], selectedWords = [] }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("story");
  const [activeWords, setActiveWords] = useState([]);
  const [quizAnswers, setQuizAnswers] = useState({});

  const reviewMutation = useDictionaryReview();

  const normalizedCandidates = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const raw of [...selectedWords, ...candidateWords]) {
      const w = String(raw || "").trim();
      if (!w || w.split(/\s+/).length > 6) continue;
      const key = w.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(w);
      }
      if (list.length >= 15) break;
    }
    return list;
  }, [candidateWords, selectedWords]);

  useEffect(() => {
    if (!open) return;
    const initial =
      selectedWords.length >= 2
        ? selectedWords.slice(0, 12)
        : normalizedCandidates.slice(0, Math.min(8, normalizedCandidates.length));
    setActiveWords(initial);
  }, [open, normalizedCandidates, selectedWords]);

  function toggleWord(word) {
    setActiveWords((prev) => {
      if (prev.includes(word)) return prev.filter((item) => item !== word);
      if (prev.length >= 12) return prev;
      return [...prev, word];
    });
  }

  function handleGenerate(targetMode = mode) {
    if (activeWords.length < 2) return;
    setMode(targetMode);
    setQuizAnswers({});
    reviewMutation.mutate({
      words: activeWords,
      mode: targetMode,
    });
  }

  if (normalizedCandidates.length < 2) return null;

  const result = reviewMutation.data;
  const errorMessage = reviewMutation.error?.response?.data?.message || reviewMutation.error?.message;
  const quizQuestions = result?.mode === "quiz" ? result.questions || [] : [];
  const answeredCount = Object.keys(quizAnswers).length;
  const correctCount = quizQuestions.filter((q, idx) => quizAnswers[idx] === q.answer).length;

  return (
    <>
      <Button
        className="gap-1.5"
        onClick={() => setOpen(true)}
        type="button"
      >
        <Sparkles size={15} />
        <span>Ôn tập thông minh AI</span>
        {selectedWords.length >= 2 ? (
          <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-xs">
            {selectedWords.length}
          </span>
        ) : null}
      </Button>

      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto p-5 sm:p-6">
          <DialogHeader>
            <Badge variant="secondary" className="w-fit gap-1">
              <Sparkles size={12} /> Smart Vocabulary Review
            </Badge>
            <DialogTitle className="mt-2 text-xl">Ôn tập ngữ cảnh từ kho Từ đã tra</DialogTitle>
            <DialogDescription>
              Chọn từ 2–12 từ vựng để AI sáng tác truyện ngắn song ngữ hoặc tạo bài trắc nghiệm điền từ theo ngữ cảnh.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-hairline bg-cream-soft p-3.5 dark:border-[#2e2b27] dark:bg-[#252320]">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-coal dark:text-[#faf9f5]">
                Từ vựng đưa vào bài ôn ({activeWords.length}/12)
              </span>
              <button
                className="font-medium text-notion-primary hover:underline dark:text-[#a89cf7]"
                onClick={() =>
                  setActiveWords(
                    activeWords.length === Math.min(12, normalizedCandidates.length)
                      ? normalizedCandidates.slice(0, 2)
                      : normalizedCandidates.slice(0, 12),
                  )
                }
                type="button"
              >
                {activeWords.length === Math.min(12, normalizedCandidates.length)
                  ? "Bỏ bớt"
                  : "Chọn tối đa"}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {normalizedCandidates.map((word) => {
                const active = activeWords.includes(word);
                return (
                  <button
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-notion-primary bg-notion-primary text-white"
                        : "border-hairline bg-canvas text-ink-body hover:bg-cream dark:border-[#38342f] dark:bg-[#181715]",
                    )}
                    key={word}
                    onClick={() => toggleWord(word)}
                    type="button"
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={activeWords.length < 2 || reviewMutation.isPending}
              onClick={() => handleGenerate("story")}
              type="button"
              variant={mode === "story" ? "default" : "outline"}
            >
              <BookOpenText size={15} />
              Tạo truyện song ngữ
            </Button>
            <Button
              disabled={activeWords.length < 2 || reviewMutation.isPending}
              onClick={() => handleGenerate("quiz")}
              type="button"
              variant={mode === "quiz" ? "default" : "outline"}
            >
              <HelpCircle size={15} />
              Trắc nghiệm ngữ cảnh
            </Button>
          </div>

          {activeWords.length < 2 ? (
            <p className="text-xs text-amber-600">Hãy chọn ít nhất 2 từ để bắt đầu.</p>
          ) : null}

          {reviewMutation.isPending ? (
            <div className="flex flex-col items-center justify-center gap-2.5 py-10 text-sm text-ink-muted">
              <Spinner />
              <span>
                {mode === "story"
                  ? "AI đang sáng tác truyện chêm từ..."
                  : "AI đang thiết kế câu hỏi ngữ cảnh..."}
              </span>
            </div>
          ) : null}

          {errorMessage ? (
            <p className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {errorMessage}
            </p>
          ) : null}

          {!reviewMutation.isPending && result?.mode === "story" ? (
            <div className="space-y-4 rounded-lg border border-hairline bg-canvas p-4 dark:border-[#2e2b27] dark:bg-[#1a1917]">
              <div>
                <h3 className="text-lg font-semibold text-coal dark:text-[#faf9f5]">{result.titleEn}</h3>
                <p className="text-sm text-ink-muted">{result.titleVi}</p>
              </div>
              <div className="space-y-3.5">
                {(result.paragraphs || []).map((p, idx) => (
                  <div className="space-y-1 border-l-2 border-notion-primary/40 pl-3" key={idx}>
                    <HighlightedStoryParagraph text={p.en} />
                    <p className="text-xs leading-relaxed text-ink-muted sm:text-sm">{p.vi}</p>
                  </div>
                ))}
              </div>
              {result.wordNotes?.length ? (
                <div className="rounded-lg bg-notion-mint/55 p-3 dark:bg-[#14301c]">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-notion-mint-ink dark:text-[#9ef0bc]">
                    Từ vựng trong truyện
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {result.wordNotes.map((note, idx) => (
                      <span
                        className="rounded bg-white/85 px-2 py-1 text-xs text-coal dark:bg-black/30 dark:text-[#faf9f5]"
                        key={idx}
                      >
                        <strong>{note.word}</strong>: {note.meaningVi}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {!reviewMutation.isPending && result?.mode === "quiz" ? (
            <div className="space-y-4">
              {answeredCount > 0 ? (
                <div className="flex items-center justify-between rounded-lg bg-notion-sky/65 px-3.5 py-2.5 text-xs font-semibold text-notion-sky-ink dark:bg-[#15283a] dark:text-[#cfe2ff]">
                  <span>Tiến độ: {answeredCount}/{quizQuestions.length} câu</span>
                  <span>Đúng: {correctCount}/{answeredCount}</span>
                </div>
              ) : null}

              {quizQuestions.map((q, qIdx) => {
                const chosen = quizAnswers[qIdx];
                const isAnswered = chosen !== undefined;
                const isRight = chosen === q.answer;

                return (
                  <div
                    className="rounded-lg border border-hairline bg-canvas p-4 dark:border-[#2e2b27] dark:bg-[#1a1917]"
                    key={qIdx}
                  >
                    <p className="text-sm font-semibold text-coal dark:text-[#faf9f5]">
                      Câu {qIdx + 1}: {q.prompt}
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {q.choices.map((choice) => {
                        const isThisChoice = chosen === choice;
                        const isCorrectChoice = choice === q.answer;
                        return (
                          <button
                            className={cn(
                              "flex items-center justify-between rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors",
                              !isAnswered &&
                                "border-hairline hover:border-notion-primary hover:bg-cream-soft dark:border-[#38342f]",
                              isAnswered &&
                                isCorrectChoice &&
                                "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200",
                              isAnswered &&
                                isThisChoice &&
                                !isCorrectChoice &&
                                "border-red-400 bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200",
                              isAnswered && !isThisChoice && !isCorrectChoice && "opacity-60",
                            )}
                            disabled={isAnswered}
                            key={choice}
                            onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: choice }))}
                            type="button"
                          >
                            <span>{choice}</span>
                            {isAnswered && isCorrectChoice ? <CheckCircle2 size={14} /> : null}
                            {isAnswered && isThisChoice && !isCorrectChoice ? <XCircle size={14} /> : null}
                          </button>
                        );
                      })}
                    </div>
                    {isAnswered ? (
                      <p
                        className={cn(
                          "mt-2.5 rounded-md px-3 py-2 text-xs leading-relaxed",
                          isRight
                            ? "bg-notion-mint/60 text-notion-mint-ink dark:bg-emerald-950/40 dark:text-emerald-300"
                            : "bg-notion-peach/60 text-notion-peach-ink dark:bg-[#3a2616] dark:text-[#f8d4c4]",
                        )}
                      >
                        {q.explanationVi}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
