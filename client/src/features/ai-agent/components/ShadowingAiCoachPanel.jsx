import { useEffect, useState } from "react";
import { Sparkles, Volume2, X } from "lucide-react";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { useShadowingCoach } from "../hooks/useAiAgent.js";

export default function ShadowingAiCoachPanel({ segment, assessmentResult }) {
  const coachMutation = useShadowingCoach();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
    coachMutation.reset();
  }, [segment?._id, assessmentResult?.attemptId, assessmentResult?.pronunciationScore]);

  if (!segment?._id || !assessmentResult) return null;

  function handleCoach() {
    setOpen(true);
    coachMutation.mutate({
      segmentId: segment._id,
      pronunciationScore: assessmentResult.pronunciationScore ?? 0,
      accuracyScore: assessmentResult.accuracyScore ?? 0,
      fluencyScore: assessmentResult.fluencyScore ?? 0,
      completenessScore: assessmentResult.completenessScore ?? 0,
      recognizedText: assessmentResult.recognizedText || "",
      words: assessmentResult.words || [],
    });
  }

  const data = coachMutation.data;
  const errorMessage = coachMutation.error?.response?.data?.message || coachMutation.error?.message;

  return (
    <div className="space-y-2.5 pt-1">
      <button
        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-notion-mint px-3 text-xs font-medium text-notion-mint-ink transition-opacity hover:opacity-90 dark:bg-[#14301c] dark:text-[#c4efe7]"
        disabled={coachMutation.isPending}
        onClick={handleCoach}
        type="button"
      >
        {coachMutation.isPending ? <Spinner size="sm" /> : <Volume2 size={13} />}
        <span>AI Huấn luyện khẩu hình & ngữ điệu</span>
      </button>

      {open && (data || errorMessage) ? (
        <div className="rounded-lg border border-hairline bg-notion-mint/50 p-3.5 text-xs text-notion-charcoal dark:border-[#1c3d25] dark:bg-[#112417] dark:text-[#d6f5e3]">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-notion-mint-ink dark:text-[#7ee2a8]">
              <Sparkles size={13} /> AI Shadowing Coach
            </span>
            <button
              aria-label="Đóng hướng dẫn AI"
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
              <p className="text-[13px] font-medium leading-relaxed">{data.overallFeedbackVi}</p>

              {data.wordFixes?.length ? (
                <div className="grid gap-2">
                  {data.wordFixes.map((fix, idx) => (
                    <div
                      className="rounded-md bg-white/85 p-2.5 dark:bg-black/25"
                      key={`${fix.word}-${idx}`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">{fix.word}</span>
                        {fix.ipa ? (
                          <span className="rounded bg-cream-soft px-1.5 py-0.5 font-mono text-[11px] text-coal dark:bg-white/10 dark:text-white">
                            {fix.ipa}
                          </span>
                        ) : null}
                        <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          • {fix.issueVi}
                        </span>
                      </div>
                      <p className="mt-1 leading-relaxed opacity-95">{fix.mouthTipVi}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {data.rhythmAndLinkingVi ? (
                <p className="border-t border-black/10 pt-2 font-medium dark:border-white/10">
                  Nhịp điệu & Nối âm: {data.rhythmAndLinkingVi}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
