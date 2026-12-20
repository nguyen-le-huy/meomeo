import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2, Newspaper, Sparkles, Wand2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog.jsx";
import { Button } from "../../../components/ui/button.jsx";
import { Badge } from "../../../components/ui/badge.jsx";
import { cn } from "../../../utils/cn.js";
import { useCurateVideo, useVideoToBlog } from "../hooks/useAiAgent.js";
import CuratePendingButton from "./CuratePendingButton.jsx";

export default function AdminVideoAiTools({ videoId, hasSegments = true, className }) {
  const [curateOpen, setCurateOpen] = useState(false);
  const [blogOpen, setBlogOpen] = useState(false);

  const [mergeSegments, setMergeSegments] = useState(true);
  const [autoTag, setAutoTag] = useState(true);
  const [extractTakeaways, setExtractTakeaways] = useState(true);
  const [publishBlog, setPublishBlog] = useState(true);
  const [questionCount, setQuestionCount] = useState(4);

  const curateMutation = useCurateVideo();
  const blogMutation = useVideoToBlog();

  if (!videoId) return null;

  function handleRunCuration() {
    curateMutation.mutate({
      videoId,
      mergeSegments,
      autoTag,
      extractTakeaways,
    });
  }

  function handleRunVideoToBlog() {
    blogMutation.mutate({
      videoId,
      publish: publishBlog,
      questionCount,
    });
  }

  const curateError = curateMutation.error?.response?.data?.message || curateMutation.error?.message;
  const blogError = blogMutation.error?.response?.data?.message || blogMutation.error?.message;
  const createdBlog = blogMutation.data?.reading;

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Button
        className="h-8 gap-1.5 px-2.5 text-xs font-medium"
        disabled={!hasSegments}
        onClick={() => setCurateOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <Wand2 size={13} className="text-notion-primary" />
        <span>AI Chuẩn hóa bài</span>
      </Button>

      <Button
        className="h-8 gap-1.5 px-2.5 text-xs font-medium"
        disabled={!hasSegments}
        onClick={() => setBlogOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <Newspaper size={13} className="text-notion-primary" />
        <span>Chuyển thành Blog</span>
      </Button>

      <CuratePendingButton />

      {/* Dialog 1: Autonomous Lesson Curator */}
      <Dialog onOpenChange={setCurateOpen} open={curateOpen}>
        <DialogContent className="max-w-lg p-5 sm:p-6">
          <DialogHeader>
            <Badge variant="secondary" className="w-fit gap-1">
              <Sparkles size={12} /> Autonomous Lesson Curator
            </Badge>
            <DialogTitle className="mt-2 text-xl">AI Chuẩn hóa học liệu YouTube</DialogTitle>
            <DialogDescription>
              Tự động gộp phụ đề bị cắt vụn, chấm trình độ CEFR và rút trích từ vựng trọng tâm cho bài học.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-hairline p-3 hover:bg-cream-soft dark:border-[#2e2b27]">
              <input
                checked={mergeSegments}
                className="mt-1"
                onChange={(e) => setMergeSegments(e.target.checked)}
                type="checkbox"
              />
              <div>
                <p className="text-sm font-semibold text-coal dark:text-[#faf9f5]">
                  Gộp câu phụ đề vụn & chuẩn hóa dấu câu
                </p>
                <p className="text-xs text-ink-muted">
                  Gộp các dòng sub 2–4 chữ của YouTube thành câu trọn nghĩa để học Dictation & Shadowing mượt hơn.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-hairline p-3 hover:bg-cream-soft dark:border-[#2e2b27]">
              <input
                checked={autoTag}
                className="mt-1"
                onChange={(e) => setAutoTag(e.target.checked)}
                type="checkbox"
              />
              <div>
                <p className="text-sm font-semibold text-coal dark:text-[#faf9f5]">
                  Tự động chấm Level CEFR (A1–C1) & gợi ý Topic
                </p>
                <p className="text-xs text-ink-muted">
                  Đánh giá dựa trên độ khó từ vựng và tốc độ nói thực tế (WPM).
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-hairline p-3 hover:bg-cream-soft dark:border-[#2e2b27]">
              <input
                checked={extractTakeaways}
                className="mt-1"
                onChange={(e) => setExtractTakeaways(e.target.checked)}
                type="checkbox"
              />
              <div>
                <p className="text-sm font-semibold text-coal dark:text-[#faf9f5]">
                  Trích xuất Tóm tắt & Collocations đắt giá
                </p>
                <p className="text-xs text-ink-muted">
                  Tạo thẻ tổng hợp ý chính và 6–8 cụm từ hay ghim trên đầu trang Đọc phụ đề.
                </p>
              </div>
            </label>
          </div>

          {curateError ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {curateError}
            </p>
          ) : null}

          {curateMutation.data ? (
            <div className="rounded-lg bg-notion-mint p-3.5 text-xs text-notion-mint-ink dark:bg-emerald-950/60 dark:text-emerald-300">
              <p className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 size={15} /> Đã chuẩn hóa thành công!
              </p>
              <p className="mt-1">
                Số câu phụ đề: {curateMutation.data.beforeSegmentCount} →{" "}
                <strong>{curateMutation.data.afterSegmentCount}</strong> • Level:{" "}
                <strong>{curateMutation.data.level}</strong>
                {curateMutation.data.topicName ? ` • Topic: ${curateMutation.data.topicName}` : ""}
              </p>
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button onClick={() => setCurateOpen(false)} type="button" variant="ghost">
              Đóng
            </Button>
            <Button
              disabled={(!mergeSegments && !autoTag && !extractTakeaways) || curateMutation.isPending}
              isLoading={curateMutation.isPending}
              onClick={handleRunCuration}
              type="button"
            >
              <Sparkles size={15} />
              Chạy AI Chuẩn hóa
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog 2: Video -> Blog Post Agent */}
      <Dialog onOpenChange={setBlogOpen} open={blogOpen}>
        <DialogContent className="max-w-lg p-5 sm:p-6">
          <DialogHeader>
            <Badge variant="secondary" className="w-fit gap-1">
              <Newspaper size={12} /> Video → Blog Agent
            </Badge>
            <DialogTitle className="mt-2 text-xl">Chuyển Video thành bài Blog song ngữ</DialogTitle>
            <DialogDescription>
              AI biên tập lại lời thoại video thành bài báo tiếng Anh chuẩn văn viết, dịch sang tiếng Việt và tạo bộ câu hỏi đọc hiểu.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-hairline p-3 dark:border-[#2e2b27]">
              <div>
                <p className="text-sm font-semibold text-coal dark:text-[#faf9f5]">Số câu hỏi đọc hiểu</p>
                <p className="text-xs text-ink-muted">Kèm dẫn chứng trích trực tiếp từ bài viết</p>
              </div>
              <div className="flex gap-1">
                {[3, 4, 5].map((num) => (
                  <button
                    className={cn(
                      "h-8 w-8 rounded-md border text-xs font-semibold",
                      questionCount === num
                        ? "border-coal bg-coal text-white dark:border-[#faf9f5] dark:bg-[#faf9f5] dark:text-[#181715]"
                        : "border-hairline text-ink-muted hover:bg-cream-soft",
                    )}
                    key={num}
                    onClick={() => setQuestionCount(num)}
                    type="button"
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-hairline p-3 hover:bg-cream-soft dark:border-[#2e2b27]">
              <input
                checked={publishBlog}
                onChange={(e) => setPublishBlog(e.target.checked)}
                type="checkbox"
              />
              <div>
                <p className="text-sm font-semibold text-coal dark:text-[#faf9f5]">
                  Xuất bản ngay lên chuyên mục Blog
                </p>
                <p className="text-xs text-ink-muted">
                  Nếu bỏ chọn, bài viết sẽ lưu ở trạng thái Bản nháp trong trang quản lý Blog.
                </p>
              </div>
            </label>
          </div>

          {blogError ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {blogError}
            </p>
          ) : null}

          {createdBlog ? (
            <div className="rounded-lg bg-notion-mint p-3.5 text-xs text-notion-mint-ink dark:bg-emerald-950/60 dark:text-emerald-300">
              <p className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 size={15} /> Đã tạo bài Blog: “{createdBlog.title}”
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link
                  className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1.5 font-semibold text-coal shadow-xs hover:bg-cream-soft"
                  onClick={() => setBlogOpen(false)}
                  to={createdBlog.isPublished ? `/reading/${createdBlog.slug}` : "/admin/readings"}
                >
                  Mở bài Blog vừa tạo <ArrowUpRight size={13} />
                </Link>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button onClick={() => setBlogOpen(false)} type="button" variant="ghost">
              Đóng
            </Button>
            <Button
              isLoading={blogMutation.isPending}
              onClick={handleRunVideoToBlog}
              type="button"
            >
              <Sparkles size={15} />
              Tạo bài Blog bằng AI
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
