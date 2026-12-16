import { useState } from "react";
import { BookOpen, Check, FileText, X } from "lucide-react";
import { Button } from "../../../components/ui/button.jsx";

export default function ReadingPreviewDiffModal({ isOpen, onClose, originalHtml, result, onApply }) {
  const [applyMeta, setApplyMeta] = useState(true);

  if (!isOpen || !result) return null;

  const { cleanedHtml, metadata } = result;

  function handleApply(e) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    onApply(result, applyMeta);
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
      <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-[#e5e3df] bg-canvas px-5 py-4 dark:border-[#2e2b27] dark:bg-[#1f1e1b]">
        <div>
          <h3 className="font-display text-xl font-medium sm:text-2xl">
            So sánh nội dung — Trước & Sau chuẩn hóa AI
          </h3>
          <p className="text-xs text-ink-muted sm:text-sm">
            Kiểm tra kết quả trước khi áp dụng. Nội dung bài viết chưa thay đổi cho đến khi bạn bấm &ldquo;Áp dụng&rdquo;.
          </p>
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

      {/* Metadata row */}
      <div className="shrink-0 border-b border-[#e5e3df] bg-cream-soft px-5 py-3 dark:border-[#2e2b27] dark:bg-[#252320]">
        <p className="mb-2 text-xs font-black uppercase tracking-[0.12em] text-ink-muted">
          Thông tin AI trích xuất tự động
        </p>
        <div className="flex flex-wrap gap-4 text-sm">
          <span>
            <span className="font-semibold text-ink-muted">Tiêu đề: </span>
            <span className="font-bold text-coal dark:text-white">{metadata?.suggestedTitle}</span>
          </span>
          <span>
            <span className="font-semibold text-ink-muted">Cấp độ: </span>
            <span className="font-bold text-coral">{metadata?.suggestedLevel}</span>
          </span>
          <span>
            <span className="font-semibold text-ink-muted">Từ: </span>
            <span className="font-bold text-coal dark:text-white">{metadata?.wordCount}</span>
          </span>
          <span>
            <span className="font-semibold text-ink-muted">Đọc: </span>
            <span className="font-bold text-coal dark:text-white">~{metadata?.estimatedReadingMinutes} phút</span>
          </span>
        </div>
        <p className="mt-1 text-sm text-ink-muted">
          <span className="font-semibold">Tóm tắt: </span>
          {metadata?.suggestedSummary}
        </p>
      </div>

      {/* Two-column diff body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        {/* Left — original */}
        <div className="flex min-h-0 flex-col border-b border-[#e5e3df] md:border-b-0 md:border-r dark:border-[#2e2b27]">
          <div className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b border-[#e5e3df] bg-[#fff8f0] px-5 py-2.5 dark:border-[#2e2b27] dark:bg-amber-950/40">
            <FileText className="text-amber-500" size={15} />
            <span className="text-xs font-black uppercase tracking-[0.12em] text-amber-700 dark:text-amber-400">
              Bản gốc
            </span>
          </div>
          <div
            className="prose prose-sm max-w-none flex-1 overflow-y-auto overscroll-contain px-5 py-4 font-serif text-[16px] leading-7 text-coal dark:text-[#faf9f5] [&_a]:text-blue-600 [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: originalHtml || "<em>(Không có nội dung)</em>" }}
          />
        </div>

        {/* Right — cleaned */}
        <div className="flex min-h-0 flex-col">
          <div className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b border-[#e5e3df] bg-emerald-50 px-5 py-2.5 dark:border-[#2e2b27] dark:bg-emerald-950/40">
            <BookOpen className="text-emerald-600" size={15} />
            <span className="text-xs font-black uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-400">
              Bản AI chuẩn hóa
            </span>
          </div>
          <div
            className="prose prose-sm max-w-none flex-1 overflow-y-auto overscroll-contain px-5 py-4 font-serif text-[16px] leading-7 text-coal dark:text-[#faf9f5] [&_blockquote]:border-l-4 [&_blockquote]:border-coral/40 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h2]:text-2xl [&_h2]:font-bold"
            dangerouslySetInnerHTML={{ __html: cleanedHtml }}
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
          Áp dụng cả tiêu đề, tóm tắt và cấp độ vào form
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
