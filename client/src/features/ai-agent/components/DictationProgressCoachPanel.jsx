import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, LineChart, Sparkles, X } from "lucide-react";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { getGuestSessionId } from "../../../utils/sessionId.js";
import { useDictationProgressCoach } from "../hooks/useAiAgent.js";

const trendLabels = {
  improving: "Đang tiến bộ 📈",
  declining: "Đang chững lại 📉",
  stable: "Ổn định",
  not_enough_data: "Cần thêm dữ liệu",
};

export default function DictationProgressCoachPanel({ refreshKey }) {
  const navigate = useNavigate();
  const coachMutation = useDictationProgressCoach();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    coachMutation.reset();
    setOpen(false);
  }, [refreshKey]);

  function handleAnalyze() {
    setOpen(true);
    coachMutation.mutate({ sessionId: getGuestSessionId() });
  }

  const data = coachMutation.data;
  const errorMessage =
    coachMutation.error?.response?.data?.message || coachMutation.error?.message;

  return (
    <div className="space-y-2.5">
      <button
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline bg-white px-3 text-xs font-medium text-coal transition-colors hover:bg-cream-soft dark:border-[#2e2b27] dark:bg-[#1f1e1b] dark:text-[#faf9f5]"
        disabled={coachMutation.isPending}
        onClick={handleAnalyze}
        type="button"
      >
        {coachMutation.isPending ? <Spinner size="sm" /> : <LineChart size={13} className="text-notion-primary" />}
        <span>AI Phân tích tiến độ nghe của tôi</span>
      </button>

      {open && (data || errorMessage) ? (
        <div className="rounded-lg border border-hairline bg-cream-soft/70 p-3.5 text-xs text-notion-charcoal dark:border-[#2e2b27] dark:bg-[#1a1917] dark:text-[#faf9f5]">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-notion-primary dark:text-[#a89cf7]">
              <Sparkles size={13} /> Dictation Progress Coach
            </span>
            <button
              aria-label="Đóng phân tích tiến độ"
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
            <div className="mt-2 space-y-3">
              <p className="text-[13px] font-medium leading-relaxed">{data.summaryVi}</p>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold shadow-xs dark:bg-black/30">
                  {data.attemptsAnalyzed} lần làm
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold shadow-xs dark:bg-black/30">
                  TB {data.accuracyTrend?.averageScore}/100
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold shadow-xs dark:bg-black/30">
                  {trendLabels[data.accuracyTrend?.direction] || data.accuracyTrend?.direction}
                </span>
              </div>

              {data.errorPatterns?.length ? (
                <div className="grid gap-2">
                  {data.errorPatterns.map((item, idx) => (
                    <div
                      className="rounded-md bg-white/85 p-2.5 dark:bg-black/25"
                      key={`${item.pattern}-${idx}`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-notion-peach px-1.5 py-0.5 text-[11px] font-semibold text-notion-peach-ink dark:bg-[#4a2e18] dark:text-[#ffd2bd]">
                          {item.category}
                        </span>
                        <span className="font-semibold">{item.pattern}</span>
                        <span className="text-[11px] opacity-70">· {item.occurrences} lần</span>
                      </div>
                      {item.examples?.length ? (
                        <p className="mt-1 font-mono text-[11px] opacity-80">
                          {item.examples.join(" · ")}
                        </p>
                      ) : null}
                      <p className="mt-1 leading-relaxed opacity-90">{item.tipVi}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {data.recommendedVideos?.length ? (
                <div>
                  <p className="mb-1.5 font-semibold">Video gợi ý luyện tiếp:</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {data.recommendedVideos.map((video) => (
                      <button
                        className="flex items-center gap-2 rounded-md border border-hairline bg-white p-1.5 text-left hover:bg-cream-soft dark:border-[#2e2b27] dark:bg-black/25"
                        key={String(video.id)}
                        onClick={() => navigate(`/videos/${video.id}?mode=dictation`)}
                        type="button"
                      >
                        <img
                          alt={video.title}
                          className="h-10 w-16 shrink-0 rounded object-cover"
                          src={video.thumbnailUrl}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 font-semibold leading-snug">{video.title}</span>
                          <span className="flex items-center gap-1 text-[11px] opacity-70">
                            Level {video.level} <ArrowUpRight size={10} />
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {data.nextStepVi ? (
                <p className="border-t border-black/10 pt-2 font-medium dark:border-white/10">
                  Bước tiếp theo: {data.nextStepVi}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
