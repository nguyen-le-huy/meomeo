import { Check, Headphones, Image as ImageIcon, Link as LinkIcon, RotateCcw, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert } from "../../../components/ui/alert.jsx";
import { Button } from "../../../components/ui/button.jsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog.jsx";
import { Input } from "../../../components/ui/input.jsx";
import { Spinner } from "../../../components/ui/spinner.jsx";
import { useUpdateVideo, useUpdateVideoThumbnail } from "../hooks/useVideoLearning.js";

export default function EditLessonMediaDialog({ isOpen, onClose, video }) {
  const [title, setTitle] = useState("");
  const [imageMode, setImageMode] = useState("url"); // "url" | "upload"
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  const updateVideoMutation = useUpdateVideo();
  const updateThumbnailMutation = useUpdateVideoThumbnail();

  const isAudio =
    video?.mediaType === "audio" ||
    video?.fileMimeType?.startsWith("audio/") ||
    /\.(mp3|wav|m4a|aac|ogg|flac)(\?|$)/i.test(video?.originalFileName || "");

  useEffect(() => {
    if (isOpen && video) {
      setTitle(video.title || "");
      setThumbnailUrl(video.thumbnailUrl || "");
      setPreviewUrl(video.thumbnailUrl || "");
      setSelectedFile(null);
      setImageMode(video.thumbnailUrl ? "url" : "upload");
      setError("");
    }
  }, [isOpen, video]);

  useEffect(() => {
    if (!selectedFile) return;
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  function handleUrlChange(value) {
    setThumbnailUrl(value);
    setPreviewUrl(value);
    setSelectedFile(null);
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/") && !/\.(jpg|jpeg|png|webp)$/i.test(file.name)) {
      setError("Vui lòng chọn file ảnh hợp lệ (.jpg, .png, .webp)");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Dung lượng ảnh tối đa là 10MB");
      return;
    }

    setError("");
    setSelectedFile(file);
    setImageMode("upload");
  }

  function handleResetToOriginal() {
    setTitle(video?.title || "");
    setThumbnailUrl(video?.thumbnailUrl || "");
    setPreviewUrl(video?.thumbnailUrl || "");
    setSelectedFile(null);
    setError("");
  }

  const isPending = updateVideoMutation.isPending || updateThumbnailMutation.isPending;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Tiêu đề bài học không được để trống");
      return;
    }

    setError("");

    try {
      if (selectedFile) {
        // Upload thumbnail first
        await updateThumbnailMutation.mutateAsync({ id: video._id, file: selectedFile });

        // If title changed, update title too
        if (title.trim() !== (video.title || "").trim()) {
          await updateVideoMutation.mutateAsync({
            id: video._id,
            data: { title: title.trim() },
          });
        }
      } else {
        // URL mode or only title changed
        const updateData = { title: title.trim() };
        if (thumbnailUrl.trim() !== (video.thumbnailUrl || "").trim()) {
          updateData.thumbnailUrl = thumbnailUrl.trim();
        }
        await updateVideoMutation.mutateAsync({ id: video._id, data: updateData });
      }

      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Không thể cập nhật bài học. Vui lòng thử lại.";
      setError(msg);
    }
  }

  return (
    <Dialog onOpenChange={(open) => { if (!open && !isPending) onClose(); }} open={isOpen}>
      <DialogContent className="max-w-lg overflow-hidden p-0">
        <DialogHeader className="border-b border-[#e6dfd8] bg-canvas px-5 py-4 dark:border-[#2e2b27]">
          <DialogTitle className="text-xl font-bold">
            Chỉnh sửa {isAudio ? "Audio" : "Video"}
          </DialogTitle>
          <DialogDescription>
            Cập nhật tiêu đề hiển thị và ảnh đại diện (thumbnail) của thẻ bài học.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4 p-5" onSubmit={handleSubmit}>
          {error && <Alert variant="error">{error}</Alert>}

          {/* Tiêu đề */}
          <div className="space-y-1.5">
            <label className="text-xs font-black uppercase tracking-[0.12em] text-ink-muted">
              Tiêu đề bài học <span className="text-coral">*</span>
            </label>
            <Input
              disabled={isPending}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nhập tiêu đề hiển thị cho bài học"
              required
              value={title}
            />
          </div>

          {/* Ảnh bìa / Thumbnail Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-[0.12em] text-ink-muted">
                Ảnh đại diện (Thumbnail)
              </label>
              {(title !== video?.title || previewUrl !== video?.thumbnailUrl || selectedFile) && (
                <button
                  className="flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-coral"
                  onClick={handleResetToOriginal}
                  type="button"
                >
                  <RotateCcw size={12} /> Khôi phục ban đầu
                </button>
              )}
            </div>

            {/* Live Preview Card */}
            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[#e6dfd8] bg-cream-strong shadow-inner dark:border-[#2e2b27] dark:bg-[#252320]">
              {previewUrl ? (
                <img
                  alt="Thumbnail preview"
                  className="h-full w-full object-cover"
                  onError={() => {
                    if (imageMode === "url") {
                      setError("Không thể tải ảnh từ URL đã nhập. Vui lòng kiểm tra lại đường link.");
                    }
                  }}
                  src={previewUrl}
                />
              ) : isAudio ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1e1c18] via-[#2a2620] to-[#181715] text-coral">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-coral/20 text-coral shadow-inner">
                    <Headphones size={28} />
                  </div>
                  <span className="mt-2 text-xs font-semibold text-ink-muted">Chưa có ảnh bìa</span>
                </div>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center text-ink-muted">
                  <ImageIcon size={32} />
                  <span className="mt-1 text-xs">Chưa có ảnh bìa</span>
                </div>
              )}

              {/* Tag indicator */}
              <div className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-0.5 text-[11px] font-bold text-white">
                Preview
              </div>
            </div>

            {/* Toggle Modes: Upload vs URL */}
            <div className="flex rounded-lg border border-[#e6dfd8] p-1 dark:border-[#2e2b27]">
              <button
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition ${
                  imageMode === "url"
                    ? "bg-coral text-white shadow-sm"
                    : "text-ink-muted hover:text-coal dark:hover:text-white"
                }`}
                onClick={() => setImageMode("url")}
                type="button"
              >
                <LinkIcon size={14} /> Gán link ảnh (URL)
              </button>
              <button
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition ${
                  imageMode === "upload"
                    ? "bg-coral text-white shadow-sm"
                    : "text-ink-muted hover:text-coal dark:hover:text-white"
                }`}
                onClick={() => setImageMode("upload")}
                type="button"
              >
                <Upload size={14} /> Tải ảnh từ máy
              </button>
            </div>

            {/* Mode: URL input */}
            {imageMode === "url" && (
              <div className="space-y-1">
                <Input
                  disabled={isPending}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  placeholder="https://example.com/image.jpg"
                  value={thumbnailUrl}
                />
                <p className="text-[11px] text-ink-muted">
                  Dán trực tiếp URL ảnh từ mạng (Google, Imgur, CDN...).
                </p>
              </div>
            )}

            {/* Mode: File Upload */}
            {imageMode === "upload" && (
              <div className="space-y-2">
                <input
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                  ref={fileInputRef}
                  type="file"
                />
                <div
                  className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#d8d0c6] p-4 text-center transition hover:border-coral hover:bg-cream-soft dark:border-[#2e2b27] dark:hover:bg-[#252320]"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="text-coral" size={24} />
                  <p className="mt-1 text-sm font-semibold text-coal dark:text-white">
                    {selectedFile ? selectedFile.name : "Nhấn để chọn ảnh từ thiết bị"}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Hỗ trợ JPG, PNG, WebP (Tối đa 10MB)
                  </p>
                </div>

                {selectedFile && (
                  <div className="flex items-center justify-between rounded-md bg-cream-soft px-3 py-1.5 text-xs dark:bg-[#252320]">
                    <span className="truncate font-semibold text-coal dark:text-white">
                      Đã chọn: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(0)} KB)
                    </span>
                    <button
                      className="ml-2 text-ink-muted hover:text-coral"
                      onClick={() => {
                        setSelectedFile(null);
                        setPreviewUrl(thumbnailUrl);
                      }}
                      type="button"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end gap-2 border-t border-[#e6dfd8] pt-4 dark:border-[#2e2b27]">
            <Button disabled={isPending} onClick={onClose} type="button" variant="outline">
              Huỷ
            </Button>
            <Button disabled={isPending || !title.trim()} type="submit">
              {isPending ? (
                <>
                  <Spinner size="sm" /> Đang lưu...
                </>
              ) : (
                <>
                  <Check size={16} /> Lưu thay đổi
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
