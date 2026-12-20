import { useState } from "react";
import { CheckCircle2, ListChecks, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog.jsx";
import { Button } from "../../../components/ui/button.jsx";
import { Badge } from "../../../components/ui/badge.jsx";
import { useCuratePendingVideos } from "../hooks/useAiAgent.js";

export default function CuratePendingButton() {
  const [open, setOpen] = useState(false);
  const pendingMutation = useCuratePendingVideos();

  return (
    <>
      <Button
        className="h-8 gap-1.5 px-2.5 text-xs font-medium"
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <ListChecks size={13} className="text-notion-primary" />
        <span>AI Quét bài chưa phân loại</span>
      </Button>

      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="max-w-lg p-5 sm:p-6">
          <DialogHeader>
            <Badge variant="secondary" className="w-fit gap-1">
              <ListChecks size={12} /> Bulk Lesson Curator
            </Badge>
            <DialogTitle className="mt-2 text-xl">AI Quét &amp; chuẩn hóa bài chưa phân loại</DialogTitle>
            <DialogDescription>
              Tự động chuẩn hóa các video đã xuất bản nhưng chưa có AI Takeaways (gộp câu, chấm level, gợi ý topic,
              trích từ vựng). Mỗi lượt xử lý tối đa 10 bài.
            </DialogDescription>
          </DialogHeader>

          {pendingMutation.data ? (
            <div className="rounded-lg bg-notion-mint p-3.5 text-xs text-notion-mint-ink dark:bg-emerald-950/60 dark:text-emerald-300">
              <p className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 size={15} /> Đã xử lý {pendingMutation.data.processed} bài
                ({pendingMutation.data.succeeded} thành công, {pendingMutation.data.failed} lỗi)
              </p>
              <p className="mt-1">
                Còn lại chưa phân loại: <strong>{pendingMutation.data.remaining}</strong> bài.
              </p>
              {pendingMutation.data.failed > 0 ? (
                <ul className="mt-2 list-disc space-y-0.5 pl-4 opacity-90">
                  {pendingMutation.data.results
                    .filter((r) => !r.ok)
                    .map((r) => (
                      <li key={String(r.videoId)}>
                        {r.title}: {r.error}
                      </li>
                    ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {pendingMutation.error ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {pendingMutation.error?.response?.data?.message || pendingMutation.error?.message}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button onClick={() => setOpen(false)} type="button" variant="ghost">
              Đóng
            </Button>
            <Button
              isLoading={pendingMutation.isPending}
              onClick={() => pendingMutation.mutate({ limit: 10 })}
              type="button"
            >
              <Sparkles size={15} />
              Chạy AI quét
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
