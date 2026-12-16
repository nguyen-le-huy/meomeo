import { useState } from "react";
import { BookOpen, Check, Copy, FileText, Languages, Sparkles, X } from "lucide-react";
import { Button } from "../../../components/ui/button.jsx";
import { cn } from "../../../utils/cn.js";

export default function ReadingTranslationModal({
  isOpen,
  onClose,
  originalHtml,
  result,
  onApply,
}) {
  const [translationMode, setTranslationMode] = useState("separate"); // "separate" | "bilingual" | "replace"
  const [applyMeta, setApplyMeta] = useState(true);

  if (!isOpen || !result) return null;

  const { translatedTitle, translatedSummary, translatedHtml, bilingualHtml } = result;

  // Compute what preview HTML will look like in the selected mode
  let finalHtml = translatedHtml;
  if (translationMode === "bilingual") {
    finalHtml = bilingualHtml || `${originalHtml}\n\n<hr class="my-6" />\n\n${translatedHtml}`;
  } else {
    finalHtml = translatedHtml;
  }

  function handleApply(e) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    onApply({
      html: finalHtml,
      mode: translationMode,
      translatedTitle,
      translatedSummary,
      translatedHtml,
      applyMeta,
    });
  }

  function handleClose(e) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    onClose();
  }

  return (
    <div
      aria-modal="true"
      className="absolute inset-0 z-50 flex flex-col overflow-hidden rounded-lg bg-canvas text-coal shadow-2xl dark:bg-[#1f1e1b] dark:text-[#faf9f5]"
      onClick={(e) => e.stopPropagation()}
      role="dialog"
    >
      {/* Header */}
      <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-[#e5e3df] bg-canvas px-5 py-3.5 dark:border-[#2e2b27] dark:bg-[#1f1e1b]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-coral/10 text-coral">
            <Languages size={18} />
          </div>
          <div>
            <h3 className="font-display text-lg font-medium sm:text-xl">
              Bản dịch bài viết bằng AI (EN → VI)
            </h3>
            <p className="text-xs text-ink-muted">
              Quản lý 2 phiên bản độc lập: Bản gốc tiếng Anh để luyện đọc và Bản dịch tiếng Việt để đối chiếu.
            </p>
          </div>
        </div>
        <button
          aria-label="Đóng"
          className="rounded-lg p-2 text-ink-muted transition hover:bg-cream-soft hover:text-coal dark:hover:bg-[#252320] dark:hover:text-white"
          onClick={handleClose}
          type="button"
        >
          <X size={20} />
        </button>
      </div>

      {/* Mode Selector & Metadata info */}
      <div className="shrink-0 border-b border-[#e5e3df] bg-cream-soft px-5 py-3 dark:border-[#2e2b27] dark:bg-[#252320]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black uppercase tracking-[0.12em] text-ink-muted">
              Chế độ áp dụng:
            </span>
            <div className="flex rounded-lg border border-[#c8c4be] bg-canvas p-0.5 dark:border-[#38342f] dark:bg-[#181715]">
              <button
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition",
                  translationMode === "separate"
                    ? "bg-coral text-white shadow-xs"
                    : "text-ink-muted hover:text-coal dark:hover:text-white",
                )}
                onClick={() => setTranslationMode("separate")}
                type="button"
              >
                <Copy size={13} />
                <span>Lưu bản VI riêng (Khuyên dùng)</span>
              </button>
              <button
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold transition",
                  translationMode === "bilingual"
                    ? "bg-coral text-white shadow-xs"
                    : "text-ink-muted hover:text-coal dark:hover:text-white",
                )}
                onClick={() => setTranslationMode("bilingual")}
                type="button"
              >
                Song ngữ (Anh - Việt)
              </button>
              <button
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold transition",
                  translationMode === "replace"
                    ? "bg-coral text-white shadow-xs"
                    : "text-ink-muted hover:text-coal dark:hover:text-white",
                )}
                onClick={() => setTranslationMode("replace")}
                type="button"
              >
                Thay thế bản hiện tại
              </button>
            </div>
          </div>

          {translatedTitle ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-ink-muted">Tiêu đề dịch:</span>
              <span className="font-bold text-coral truncate max-w-[280px]" title={translatedTitle}>
                {translatedTitle}
              </span>
            </div>
          ) : null}
        </div>

        {translationMode === "separate" ? (
          <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            💡 Hệ thống sẽ lưu bản dịch vào <strong>Bản tiếng Việt (VI) riêng biệt</strong>. Bản gốc tiếng Anh (EN) vẫn được giữ nguyên 100%. Người đọc có thể dễ dàng chuyển đổi qua lại giữa EN và VI bất kỳ lúc nào.
          </p>
        ) : null}

        {translatedSummary ? (
          <p className="mt-2 text-xs text-ink-muted">
            <span className="font-semibold">Tóm tắt tiếng Việt: </span>
            {translatedSummary}
          </p>
        ) : null}
      </div>

      {/* Two-column preview body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        {/* Left — Original English */}
        <div className="flex min-h-0 flex-col border-b border-[#e5e3df] md:border-b-0 md:border-r dark:border-[#2e2b27]">
          <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between border-b border-[#e5e3df] bg-[#fff8f0] px-5 py-2.5 dark:border-[#2e2b27] dark:bg-amber-950/40">
            <div className="flex items-center gap-2">
              <FileText className="text-amber-500" size={15} />
              <span className="text-xs font-black uppercase tracking-[0.12em] text-amber-700 dark:text-amber-400">
                1. Bản gốc tiếng Anh (EN)
              </span>
            </div>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
              Original
            </span>
          </div>
          <div
            className="prose prose-sm max-w-none flex-1 overflow-y-auto overscroll-contain px-5 py-4 font-serif text-[16px] leading-7 text-coal dark:text-[#faf9f5] [&_a]:text-blue-600 [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: originalHtml || "<em>(Không có nội dung)</em>" }}
          />
        </div>

        {/* Right — Translated / Bilingual Preview */}
        <div className="flex min-h-0 flex-col">
          <div className="sticky top-0 z-10 flex shrink-0 items-center justify-between border-b border-[#e5e3df] bg-emerald-50 px-5 py-2.5 dark:border-[#2e2b27] dark:bg-emerald-950/40">
            <div className="flex items-center gap-2">
              <BookOpen className="text-emerald-600" size={15} />
              <span className="text-xs font-black uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-400">
                {translationMode === "separate"
                  ? "2. Bản dịch tiếng Việt (VI)"
                  : translationMode === "bilingual"
                    ? "Bản xem trước song ngữ"
                    : "Bản xem trước tiếng Việt"}
              </span>
            </div>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
              {translationMode === "separate" ? "Vietnamese Version" : translationMode === "bilingual" ? "Bilingual" : "Replace"}
            </span>
          </div>
          <div
            className="prose prose-sm max-w-none flex-1 overflow-y-auto overscroll-contain px-5 py-4 font-serif text-[16px] leading-7 text-coal dark:text-[#faf9f5] [&_.bilingual-vi]:text-[#57534e] [&_.bilingual-vi]:dark:text-[#a09d96] [&_.bilingual-vi]:italic [&_.bilingual-vi]:mt-1 [&_blockquote]:border-l-4 [&_blockquote]:border-coral/40 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h2]:text-2xl [&_h2]:font-bold"
            dangerouslySetInnerHTML={{ __html: finalHtml }}
          />
        </div>
      </div>

      {/* Footer */}
      <div className="sticky bottom-0 z-20 flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#e5e3df] bg-canvas px-5 py-4 dark:border-[#2e2b27] dark:bg-[#1f1e1b]">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-coal select-none dark:text-white">
          <input
            checked={applyMeta}
            className="h-4 w-4 accent-coral"
            onChange={(e) => setApplyMeta(e.target.checked)}
            type="checkbox"
          />
          Cập nhật tiêu đề và tóm tắt tiếng Việt vào Bản dịch (VI)
        </label>
        <div className="flex gap-2">
          <Button onClick={handleClose} type="button" variant="outline">
            <X size={15} /> Hủy
          </Button>
          <Button onClick={handleApply} type="button">
            <Check size={15} /> Áp dụng vào bài viết
          </Button>
        </div>
      </div>
    </div>
  );
}
