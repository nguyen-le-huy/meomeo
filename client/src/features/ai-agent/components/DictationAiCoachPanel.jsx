import { useEffect, useState } from "react";
import { Ear, Sparkles, X } from "lucide-react";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { useDictationCoach } from "../hooks/useAiAgent.js";

export default function DictationAiCoachPanel({ segment, userAnswer = "", revealedWordIndexes = [] }) {
  const coachMutation = useDictationCoach();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
    coachMutation.reset();
  }, [segment?._id]);

  if (!segment?._id) return null;

  function handleAnalyze() {
    setOpen(true);
    coachMutation.mutate({
      segmentId: segment._id,
      userAnswer,
      revealedWordIndexes,
    });
  }

  const data = coachMutation.data;
  const errorMessage = coachMutation.error?.response?.data?.message || coachMutation.error?.message;

  return (
    <div className="space-y-2.5">
      <button
        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-notion-peach px-3 text-xs font-medium text-notion-peach-ink transition-opacity hover:opacity-90 dark:bg-[#3a2616] dark:text-[#f8d4c4]"
        disabled={coachMutation.isPending}
        onClick={handleAnalyze}
        type="button"
      >
        {coachMutation.isPending ? <Spinner size="sm" /> : <Ear size={13} />}
        <span>AI Phân tích nối âm & lỗi nghe</span>
      </button>

      {open && (data || errorMessage) ? (
        <div className="rounded-lg border border-hairline bg-notion-peach/55 p-3.5 text-xs text-notion-charcoal dark:border-[#3a2616] dark:bg-[#2a1c12] dark:text-[#f8d4c4]">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-notion-peach-ink dark:text-[#ffb899]">
              <Sparkles size={13} /> AI Dictation Coach
            </span>
            <button
              aria-label="Đóng gợi ý AI"
              className="rounded p-0.5 opacity-65 hover:opacity-100"
              onClick={() => setOpen(false)}
              type="button"
            >
              <X size={14} />
            </button>
          </div>

          {errorMessage ? (
            <p className="mt-1.5 text-red-700 dark:text-red-300">{errorMessage}</p>
          ) : null}

          {data ? (
            <div className="mt-2 space-y-2.5">
              <p className="text-[13px] font-medium leading-relaxed">{data.summaryVi}</p>

              {data.phenomena?.length ? (
                <div className="grid gap-2">
                  {data.phenomena.map((item, idx) => (
                    <div
                      className="rounded-md bg-white/80 p-2.5 dark:bg-black/25"
                      key={`${item.targetSpan}-${idx}`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-notion-peach px-1.5 py-0.5 text-[11px] font-semibold text-notion-peach-ink dark:bg-[#4a2e18] dark:text-[#ffd2bd]">
                          {item.type}
                        </span>
                        <span className="font-semibold">“{item.targetSpan}”</span>
                        {item.soundsLike ? (
                          <span className="font-mono text-[11px] opacity-80">→ {item.soundsLike}</span>
                        ) : null}
                      </div>
                      <p className="mt-1 leading-relaxed opacity-90">{item.explanationVi}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {data.practiceTipVi ? (
                <p className="border-t border-black/10 pt-2 font-medium dark:border-white/10">
                  Mẹo nghe lại: {data.practiceTipVi}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
