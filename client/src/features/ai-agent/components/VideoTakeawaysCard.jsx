import { useState } from "react";
import { BookMarked, ChevronDown, ChevronUp, Sparkles } from "lucide-react";

export default function VideoTakeawaysCard({ aiTakeaways }) {
  const [expanded, setExpanded] = useState(true);

  if (!aiTakeaways || (!aiTakeaways.summaryVi && !aiTakeaways.vocabulary?.length)) {
    return null;
  }

  return (
    <section className="mb-8 rounded-lg bg-notion-yellow/65 p-5 text-notion-charcoal dark:bg-[#2d2611] dark:text-[#f7e8be]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-notion-yellow-ink dark:bg-white/10 dark:text-[#f7e8be]">
            <Sparkles size={13} /> AI Tổng hợp bài học
          </span>
          {aiTakeaways.estimatedWpm ? (
            <span className="text-xs font-medium opacity-80">
              Tốc độ nói ~{aiTakeaways.estimatedWpm} WPM
            </span>
          ) : null}
        </div>
        <button
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10"
          onClick={() => setExpanded((v) => !v)}
          type="button"
        >
          {expanded ? (
            <>
              Thu gọn <ChevronUp size={14} />
            </>
          ) : (
            <>
              Mở rộng <ChevronDown size={14} />
            </>
          )}
        </button>
      </div>

      {aiTakeaways.summaryVi ? (
        <p className="mt-3 text-sm font-medium leading-relaxed">{aiTakeaways.summaryVi}</p>
      ) : null}

      {expanded ? (
        <div className="mt-4 space-y-4">
          {aiTakeaways.keyPoints?.length ? (
            <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed sm:text-sm">
              {aiTakeaways.keyPoints.map((point, idx) => (
                <li key={idx}>{point}</li>
              ))}
            </ul>
          ) : null}

          {aiTakeaways.vocabulary?.length ? (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider opacity-80">
                <BookMarked size={13} /> Collocations & Từ vựng đắt giá ({aiTakeaways.vocabulary.length})
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {aiTakeaways.vocabulary.map((item, idx) => (
                  <div
                    className="rounded-lg bg-white/85 p-3 text-xs text-coal shadow-xs dark:bg-black/30 dark:text-[#faf9f5]"
                    key={`${item.term}-${idx}`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                      <span className="text-sm font-semibold text-notion-primary dark:text-[#a89cf7]">
                        {item.term}
                      </span>
                      {item.partOfSpeech ? (
                        <span className="rounded bg-cream-soft px-1.5 py-0.5 text-[10px] font-medium text-ink-muted dark:bg-white/10">
                          {item.partOfSpeech}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 font-medium">{item.meaningVi}</p>
                    {item.contextSentence ? (
                      <p className="mt-1 italic text-ink-muted">“{item.contextSentence}”</p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
