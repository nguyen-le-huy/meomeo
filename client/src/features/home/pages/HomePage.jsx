import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, Captions, Headphones, Mic } from "lucide-react";
import VideoLibraryContent from "../../videos/components/VideoLibraryContent.jsx";
import VirtualTeacherCard from "../../ai-agent/components/VirtualTeacherCard.jsx";

const lessonCategories = [
  {
    title: "Học qua YouTube",
    description: "Shadowing, dictation, song ngữ",
    to: "/youtube",
    icon: Headphones,
    className: "bg-notion-peach text-notion-charcoal dark:bg-[#3a2616] dark:text-[#f8d4c4]",
    badgeClassName: "bg-white/70 text-notion-peach-ink dark:bg-white/10 dark:text-[#f8d4c4]",
  },
  {
    title: "Phòng thi Speaking",
    description: "Vấn đáp AI trực tiếp & đối chiếu giọng C1",
    to: "/speaking-exam",
    icon: Mic,
    className: "bg-notion-lavender text-notion-charcoal dark:bg-[#251c3a] dark:text-[#dfd6f7]",
    badgeClassName: "bg-white/70 text-notion-lavender-ink dark:bg-white/10 dark:text-[#dfd6f7]",
  },
  {
    title: "Blog",
    description: "Đọc bài viết và luyện đọc hiểu",
    to: "/reading",
    icon: BookOpen,
    className: "bg-notion-sky text-notion-charcoal dark:bg-[#15283a] dark:text-[#cfe2ff]",
    badgeClassName: "bg-white/70 text-notion-sky-ink dark:bg-white/10 dark:text-[#cfe2ff]",
  },
  {
    title: "Từ đã tra",
    description: "Lịch sử và sổ tay từ vựng",
    to: "/dictionary/history",
    icon: Captions,
    className: "bg-notion-yellow text-notion-charcoal dark:bg-[#3a3110] dark:text-[#f7e8be]",
    badgeClassName: "bg-white/70 text-notion-yellow-ink dark:bg-white/10 dark:text-[#f7e8be]",
  },
];

function getGreeting(date = new Date()) {
  const hour = date.getHours();

  if (hour >= 4 && hour < 12) return "Chào buổi sáng";
  if (hour >= 12 && hour < 14) return "Chào buổi trưa";
  if (hour >= 14 && hour < 18) return "Chào buổi chiều";
  if (hour >= 18 && hour < 22) return "Chào buổi tối";

  return "Chào buổi tối";
}

export default function HomePage() {
  const navigate = useNavigate();
  const [greeting, setGreeting] = useState(() => getGreeting());

  useEffect(() => {
    const intervalId = window.setInterval(() => setGreeting(getGreeting()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <section className="min-h-full bg-canvas px-4 py-8 text-coal sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1280px]">
        <div className="flex flex-col items-center border-b border-hairline px-2 pb-12 pt-10 text-center sm:pb-16 sm:pt-16 lg:pb-20">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-notion-lavender px-2.5 py-1 text-[13px] font-semibold text-notion-lavender-ink dark:bg-[#251c3a] dark:text-[#dfd6f7]">
            <Mic size={14} /> Dictation &amp; Shadowing
          </span>
          <h1 className="mt-5 max-w-5xl text-[34px] font-semibold leading-[1.1] tracking-[-1px] sm:text-5xl lg:text-[56px] lg:leading-[1.05] lg:tracking-[-1.5px] xl:text-[64px]">
            {greeting}!<br />Sẵn sàng luyện tập hôm nay?
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-body sm:text-lg">
            Luyện nghe chép chính tả (Dictation) &amp; phát âm (Shadowing) qua video mỗi ngày.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              className="rounded-lg bg-notion-primary px-[18px] py-2.5 text-sm font-medium text-white hover:bg-notion-primary-pressed active:bg-notion-primary-pressed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-notion-primary/40"
              onClick={() => navigate("/youtube")}
              type="button"
            >
              Bắt đầu luyện tập
            </button>
            <button
              className="rounded-lg border border-[#c8c4be] bg-transparent px-[18px] py-2.5 text-sm font-medium text-coal hover:bg-cream-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-notion-primary/40 dark:border-[#4a463f]"
              onClick={() => navigate("/speaking-exam")}
              type="button"
            >
              Phòng thi Speaking AI
            </button>
          </div>
        </div>

        <VirtualTeacherCard />

        <div className="border-b border-hairline py-12 sm:py-16">
          <h2 className="mb-6 text-2xl font-semibold tracking-[-0.5px] sm:text-4xl">Chọn loại bài học</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {lessonCategories.map((category) => {
              const Icon = category.icon;
              return (
                <button
                  className={`group flex min-h-[176px] flex-col rounded-lg p-4 text-left shadow-[0_4px_12px_rgba(15,15,15,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-notion-primary/40 sm:p-6 ${category.className}`}
                  key={category.to}
                  onClick={() => navigate(category.to)}
                  type="button"
                >
                  <span className="flex items-center justify-between">
                    <span className={`grid h-9 w-9 place-items-center rounded-lg ${category.badgeClassName}`}>
                      <Icon size={18} />
                    </span>
                    <ArrowUpRight size={18} className="opacity-60" />
                  </span>
                  <span className="mt-auto block pt-6 text-lg font-semibold leading-tight sm:text-[22px]">{category.title}</span>
                  <span className="mt-1.5 block text-xs leading-4 opacity-75 sm:text-[13px]">{category.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <VideoLibraryContent className="mt-12" />
      </div>
    </section>
  );
}
