import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  ListChecks,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Button } from "../../../components/ui/button.jsx";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { getGuestSessionId } from "../../../utils/sessionId.js";
import { useVirtualTeacher } from "../hooks/useAiAgent.js";

export default function VirtualTeacherCard() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const teacherMutation = useVirtualTeacher();

  function handleOpen() {
    setOpen(true);
    teacherMutation.mutate({ sessionId: getGuestSessionId() });
  }

  const data = teacherMutation.data;
  const errorMessage =
    teacherMutation.error?.response?.data?.message || teacherMutation.error?.message;

  return (
    <div className="mx-auto w-full max-w-[1280px] px-2 py-10 sm:py-14">
      <div className="rounded-xl border border-hairline bg-gradient-to-br from-notion-lavender/40 to-notion-sky/20 p-5 shadow-[0_12px_30px_rgba(20,20,19,0.06)] sm:p-7 dark:border-[#2e2b27] dark:from-[#251c3a] dark:to-[#15283a]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-lg bg-white/80 text-notion-lavender-ink shadow-xs dark:bg-white/10 dark:text-[#dfd6f7]">
              <GraduationCap size={22} />
            </span>
            <div>
              <h2 className="text-lg font-semibold sm:text-xl">Giáo viên ảo AI</h2>
              <p className="text-xs text-ink-muted sm:text-sm">
                Tổng hợp 14 ngày học Dictation, Shadowing &amp; từ vựng của bạn thành kế hoạch cá nhân
              </p>
            </div>
          </div>
          <Button
            disabled={teacherMutation.isPending}
            isLoading={teacherMutation.isPending}
            onClick={handleOpen}
            type="button"
            variant={open ? "outline" : "default"}
          >
            {teacherMutation.isPending ? (
              <Spinner size="sm" />
            ) : (
              <Sparkles size={15} className="text-notion-primary" />
            )}
            {open ? "Làm mới báo cáo" : "Xem báo cáo của tôi"}
          </Button>
        </div>

        {open && errorMessage ? (
          <p className="mt-5 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
            {errorMessage}
          </p>
        ) : null}

        {open && data ? (
          <div className="mt-6 space-y-5">
            <div>
              <p className="flex items-center gap-2 text-base font-semibold sm:text-lg">
                <TrendingUp size={17} className="text-notion-primary" />
                {data.headlineVi}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-body">{data.overallVi}</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { label: "Dictation", value: data.stats.dictationAttempts, sub: `TB ${data.stats.dictationAvgScore} điểm` },
                { label: "Shadowing", value: data.stats.shadowingAttempts, sub: `TB ${data.stats.shadowingAvgScore} điểm` },
                { label: "Từ đã tra", value: data.stats.dictionaryLookups, sub: "trong 14 ngày" },
                { label: "Dictation TB", value: `${data.stats.dictationAvgScore}`, sub: "/100 điểm" },
              ].map((item) => (
                <div
                  className="rounded-lg bg-white/85 p-3 text-center shadow-xs dark:bg-black/30"
                  key={item.label}
                >
                  <p className="text-2xl font-bold text-notion-primary dark:text-[#a89cf7]">
                    {item.value}
                  </p>
                  <p className="text-xs font-semibold">{item.label}</p>
                  <p className="text-[11px] text-ink-muted">{item.sub}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {data.strengthsVi?.length ? (
                <div className="rounded-lg bg-white/85 p-3.5 shadow-xs dark:bg-black/30">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 size={14} /> Điểm mạnh
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {data.strengthsVi.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {data.weaknessesVi?.length ? (
                <div className="rounded-lg bg-white/85 p-3.5 shadow-xs dark:bg-black/30">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    <TrendingUp size={14} /> Cần cải thiện
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {data.weaknessesVi.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {data.plan?.length ? (
              <div className="rounded-lg bg-white/85 p-3.5 shadow-xs dark:bg-black/30">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
                  <ListChecks size={14} /> Kế hoạch luyện tập
                </p>
                <ol className="space-y-2.5">
                  {data.plan.map((item, idx) => (
                    <li className="flex gap-2.5" key={idx}>
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-notion-primary text-xs font-bold text-white">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{item.step}</p>
                        <p className="text-sm text-ink-body">{item.detailVi}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {data.recommendedVideos?.length ? (
              <div className="rounded-lg bg-white/85 p-3.5 shadow-xs dark:bg-black/30">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
                  <BookOpen size={14} /> Video phù hợp với trình độ của bạn
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {data.recommendedVideos.map((video) => (
                    <button
                      className="group overflow-hidden rounded-lg border border-hairline text-left transition-shadow hover:shadow-md dark:border-[#2e2b27]"
                      key={String(video.id)}
                      onClick={() => navigate(`/videos/${video.id}?mode=dictation`)}
                      type="button"
                    >
                      <img
                        alt={video.title}
                        className="h-24 w-full object-cover"
                        src={video.thumbnailUrl}
                      />
                      <div className="p-2.5">
                        <p className="line-clamp-2 text-xs font-semibold leading-snug">{video.title}</p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-muted">
                          Level {video.level} <ArrowUpRight size={11} />
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <p className="text-sm font-medium italic opacity-80">{data.motivationVi}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
