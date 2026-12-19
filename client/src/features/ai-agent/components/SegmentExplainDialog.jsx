import { useEffect, useState } from "react";
import { BookOpen, RefreshCw, Sparkles } from "lucide-react";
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
import { useExplainSegment } from "../hooks/useAiAgent.js";

export function SegmentExplainDialog({ open, onOpenChange, segment }) {
  const explainMutation = useExplainSegment();
  const [explanation, setExplanation] = useState(segment?.aiExplanation || null);
  const [isCached, setIsCached] = useState(Boolean(segment?.aiExplanation?.grammarNote));

  useEffect(() => {
    if (!open || !segment?._id) return;

    if (segment.aiExplanation?.grammarNote) {
      setExplanation(segment.aiExplanation);
      setIsCached(true);
      return;
    }

    setExplanation(null);
    explainMutation.mutate(
      { segmentId: segment._id, force: false },
      {
        onSuccess: (data) => {
          setExplanation(data.explanation);
          setIsCached(Boolean(data.cached));
          segment.aiExplanation = data.explanation;
        },
      },
    );
  }, [open, segment?._id]);

  function handleRegenerate() {
    if (!segment?._id || explainMutation.isPending) return;
    explainMutation.mutate(
      { segmentId: segment._id, force: true },
      {
        onSuccess: (data) => {
          setExplanation(data.explanation);
          setIsCached(false);
          segment.aiExplanation = data.explanation;
        },
      },
    );
  }

  const errorMessage =
    explainMutation.error?.response?.data?.message || explainMutation.error?.message;

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[88vh] max-w-xl overflow-y-auto p-5 sm:p-6">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <Badge variant="secondary" className="gap-1">
              <Sparkles size={13} /> Trợ giảng AI
            </Badge>
            {explanation ? (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-ink-muted">
                  {isCached ? "Đã lưu cache" : `AI (${explanation.provider || "auto"})`}
                </span>
                <Button
                  className="h-7 px-2 text-xs"
                  disabled={explainMutation.isPending}
                  onClick={handleRegenerate}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <RefreshCw className={cn("h-3 w-3", explainMutation.isPending && "animate-spin")} />
                  Phân tích lại
                </Button>
              </div>
            ) : null}
          </div>
          <DialogTitle className="mt-2 text-xl">Giải thích câu trong ngữ cảnh</DialogTitle>
          <DialogDescription className="sr-only">
            Phân tích ngữ pháp, từ vựng và sắc thái giao tiếp cho câu phụ đề.
          </DialogDescription>
        </DialogHeader>

        {segment ? (
          <div className="rounded-lg border border-hairline bg-cream-soft p-3.5 dark:border-[#2e2b27] dark:bg-[#252320]">
            <p className="text-base font-semibold leading-relaxed text-coal dark:text-[#faf9f5]">
              {segment.text}
            </p>
            {(explanation?.translationVi || segment.translationText) ? (
              <p className="mt-1.5 text-sm text-ink-body dark:text-[#d5d2ca]">
                {explanation?.translationVi || segment.translationText}
              </p>
            ) : null}
          </div>
        ) : null}

        {explainMutation.isPending && !explanation ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-10 text-sm text-ink-muted">
            <Spinner />
            <span>AI đang phân tích ngữ cảnh câu...</span>
          </div>
        ) : null}

        {errorMessage ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {errorMessage}
          </div>
        ) : null}

        {explanation ? (
          <div className="space-y-4">
            <div className="rounded-lg bg-notion-sky/65 p-4 text-notion-charcoal dark:bg-[#15283a] dark:text-[#cfe2ff]">
              <p className="text-xs font-semibold uppercase tracking-wider text-notion-sky-ink dark:text-[#8ec5ff]">
                Ngữ pháp & Cấu trúc
              </p>
              <p className="mt-1.5 text-sm leading-relaxed">{explanation.grammarNote}</p>
              {explanation.nuance ? (
                <p className="mt-2 border-t border-black/10 pt-2 text-xs font-medium opacity-90 dark:border-white/10">
                  Sắc thái: {explanation.nuance}
                </p>
              ) : null}
            </div>

            {explanation.keyExpressions?.length ? (
              <div className="space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <BookOpen size={13} /> Cụm từ & Cách diễn đạt hay
                </p>
                <div className="grid gap-2.5">
                  {explanation.keyExpressions.map((item, idx) => (
                    <div
                      className="rounded-lg border border-hairline bg-canvas p-3.5 dark:border-[#2e2b27] dark:bg-[#1a1917]"
                      key={`${item.phrase}-${idx}`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="rounded bg-notion-lavender px-2 py-0.5 text-sm font-semibold text-notion-lavender-ink dark:bg-[#251c3a] dark:text-[#dfd6f7]">
                          {item.phrase}
                        </span>
                        <span className="text-sm font-medium text-coal dark:text-[#faf9f5]">
                          {item.meaningVi}
                        </span>
                      </div>
                      {item.example ? (
                        <p className="mt-2 text-xs italic leading-relaxed text-ink-muted">
                          VD: “{item.example}”
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function ExplainSentenceButton({
  segment,
  label = "Giải thích",
  compact = false,
  className,
}) {
  const [open, setOpen] = useState(false);

  if (!segment?._id) return null;

  return (
    <>
      <button
        aria-label="AI giải thích câu này"
        className={cn(
          "inline-flex items-center gap-1 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-notion-primary/40",
          compact
            ? "h-7 px-2 bg-notion-lavender/80 text-notion-lavender-ink hover:bg-notion-lavender dark:bg-[#251c3a] dark:text-[#dfd6f7]"
            : "h-8 px-2.5 bg-notion-lavender text-notion-lavender-ink hover:opacity-90 dark:bg-[#251c3a] dark:text-[#dfd6f7]",
          className,
        )}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title="AI giải thích ngữ pháp & cụm từ"
        type="button"
      >
        <Sparkles size={13} />
        {label ? <span>{label}</span> : null}
      </button>
      {open ? <SegmentExplainDialog onOpenChange={setOpen} open={open} segment={segment} /> : null}
    </>
  );
}
