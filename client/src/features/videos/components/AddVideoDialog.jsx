import {
  Captions,
  FileAudio,
  FileVideo,
  Film,
  Headphones,
  Image as ImageIcon,
  Plus,
  SquarePlay,
  UploadCloud,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../../components/ui/button.jsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../../components/ui/dialog.jsx";
import { Input } from "../../../components/ui/input.jsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select.jsx";
import { Textarea } from "../../../components/ui/textarea.jsx";
import { levels } from "../constants/videoLibrary.constants.js";
import { useUploadVideo } from "../hooks/useVideoLearning.js";
import { parseManualTranscript } from "../utils/manualTranscript.js";

const initialForm = {
  topicId: "__none__",
  youtubeUrl: "",
  title: "",
  description: "",
  level: "A2",
  language: "en-US",
  isPublished: true,
};

export default function AddVideoDialog({ createVideoMutation, onVideoCreated, topics }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState("youtube"); // "youtube" | "upload"
  const [videoForm, setVideoForm] = useState(initialForm);
  const [transcriptText, setTranscriptText] = useState("");
  const [transcriptError, setTranscriptError] = useState("");

  // Upload states
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState("");
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState("");
  const [subtitleFile, setSubtitleFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");

  const fileInputRef = useRef(null);
  const thumbnailInputRef = useRef(null);
  const subtitleInputRef = useRef(null);
  const transcriptFileInputRef = useRef(null);
  const uploadVideoMutation = useUploadVideo();

  const isAudioFile = Boolean(
    mediaFile &&
      (mediaFile.type?.startsWith("audio/") ||
        /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(mediaFile.name)),
  );

  // Create preview URL for media file
  useEffect(() => {
    if (!mediaFile) {
      setMediaPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(mediaFile);
    setMediaPreviewUrl(url);

    // Auto-fill title if empty
    if (!videoForm.title.trim()) {
      const baseName = mediaFile.name.replace(/\.[^/.]+$/, "");
      setVideoForm((current) => ({ ...current, title: baseName }));
    }

    return () => URL.revokeObjectURL(url);
  }, [mediaFile]);

  // Create preview URL for custom thumbnail
  useEffect(() => {
    if (!thumbnailFile) {
      setThumbnailPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(thumbnailFile);
    setThumbnailPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [thumbnailFile]);

  function resetDialog() {
    setVideoForm(initialForm);
    setTranscriptText("");
    setTranscriptError("");
    setMediaFile(null);
    setThumbnailFile(null);
    setSubtitleFile(null);
    setUploadProgress(0);
    setUploadError("");
  }

  function handleMediaFileSelect(file) {
    if (!file) return;
    setUploadError("");
    setMediaFile(file);
  }

  function handleThumbnailSelect(file) {
    if (!file) return;
    setThumbnailFile(file);
  }

  async function handleTranscriptFileSelect(file) {
    if (!file) return;
    try {
      const raw = (await file.text()).replace(/^\uFEFF/, "").replace(/\r/g, "");
      const text = raw.replace(/^WEBVTT[^\n]*\n+/, "").replace(/(^|\n\n)(NOTE|STYLE)[^\n]*(\n[^\n]+)*/g, "$1");
      const result = parseManualTranscript(text);
      if (result.error) {
        setTranscriptError(result.error);
        return;
      }
      setTranscriptText(text.trim());
      setTranscriptError("");
    } catch {
      setTranscriptError("Không đọc được file phụ đề.");
    }
  }

  function handleSubtitleFileSelect(file) {
    if (!file) return;
    setSubtitleFile(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTranscriptError("");
    setUploadError("");

    const manualTranscripts = parseManualTranscript(transcriptText);
    if (manualTranscripts.error) {
      setTranscriptError(manualTranscripts.error);
      return;
    }

    if (mode === "youtube") {
      try {
        const response = await createVideoMutation.mutateAsync({
          ...videoForm,
          topicId: videoForm.topicId === "__none__" ? undefined : videoForm.topicId,
          title: videoForm.title || undefined,
          description: videoForm.description || undefined,
          transcripts: manualTranscripts.segments.length ? manualTranscripts.segments : undefined,
        });
        const video = response.data.data.video;
        resetDialog();
        setIsOpen(false);
        onVideoCreated(video);
      } catch (err) {
        // Handled by createVideoMutation.error
      }
    } else {
      // mode === "upload"
      if (!mediaFile) {
        setUploadError("Vui lòng chọn file video hoặc audio");
        return;
      }

      try {
        const formData = new FormData();
        formData.append("video", mediaFile);
        if (thumbnailFile) {
          formData.append("thumbnail", thumbnailFile);
        }
        if (subtitleFile) {
          formData.append("subtitle", subtitleFile);
        }
        if (videoForm.title.trim()) {
          formData.append("title", videoForm.title.trim());
        }
        if (videoForm.topicId !== "__none__") {
          formData.append("topicId", videoForm.topicId);
        }
        formData.append("level", videoForm.level);
        formData.append("language", videoForm.language);
        if (videoForm.description.trim()) {
          formData.append("description", videoForm.description.trim());
        }
        formData.append("isPublished", String(videoForm.isPublished));

        if (manualTranscripts.segments.length > 0) {
          formData.append("transcripts", JSON.stringify(manualTranscripts.segments));
        }

        setUploadProgress(0);
        const response = await uploadVideoMutation.mutateAsync({
          formData,
          onProgress: setUploadProgress,
        });

        const video = response.data.data.video;
        resetDialog();
        setIsOpen(false);
        onVideoCreated(video);
      } catch (err) {
        setUploadError(
          err.response?.data?.message || err.message || "Tải video/audio lên thất bại.",
        );
      }
    }
  }

  const isBusy = createVideoMutation.isPending || uploadVideoMutation.isPending;

  return (
    <Dialog
      onOpenChange={(value) => {
        if (!isBusy) {
          setIsOpen(value);
          if (!value) resetDialog();
        }
      }}
      open={isOpen}
    >
      <DialogTrigger asChild>
        <Button className="rounded-lg">
          <Plus size={16} /> Thêm bài học
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] w-full max-w-full overflow-y-auto overflow-x-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Thêm bài học Video / Audio</DialogTitle>
          <DialogDescription>
            Thêm từ YouTube URL hoặc tải trực tiếp file video (.mp4, .webm...) / audio (.mp3, .wav...) từ máy tính của bạn.
          </DialogDescription>
        </DialogHeader>

        {/* Tab switcher */}
        <div className="grid min-w-0 max-w-full grid-cols-2 rounded-lg bg-cream-soft p-1 dark:bg-[#252320]">
          <button
            className={`flex min-w-0 items-center justify-center gap-2 rounded-lg py-2 text-xs font-black transition-all ${
              mode === "youtube"
                ? "bg-white text-coal shadow-sm dark:bg-[#181715] dark:text-[#faf9f5]"
                : "text-ink-muted hover:text-coal dark:hover:text-[#faf9f5]"
            }`}
            onClick={() => setMode("youtube")}
            type="button"
          >
            <SquarePlay className="shrink-0 text-red-600" size={16} />
            <span className="truncate">YouTube URL</span>
          </button>
          <button
            className={`flex min-w-0 items-center justify-center gap-2 rounded-lg py-2 text-xs font-black transition-all ${
              mode === "upload"
                ? "bg-white text-coal shadow-sm dark:bg-[#181715] dark:text-[#faf9f5]"
                : "text-ink-muted hover:text-coal dark:hover:text-[#faf9f5]"
            }`}
            onClick={() => setMode("upload")}
            type="button"
          >
            <UploadCloud className="shrink-0 text-coral" size={16} />
            <span className="truncate">Tải file Video / Audio</span>
          </button>
        </div>

        <form className="grid min-w-0 max-w-full gap-3.5 overflow-hidden" onSubmit={handleSubmit}>
          {mode === "youtube" ? (
            <Input
              className="min-w-0 w-full"
              onChange={(event) => setVideoForm((current) => ({ ...current, youtubeUrl: event.target.value }))}
              placeholder="YouTube URL (https://www.youtube.com/watch?v=...)"
              required
              value={videoForm.youtubeUrl}
            />
          ) : (
            /* Upload File Box */
            <div className="min-w-0 max-w-full space-y-3 overflow-hidden">
              <input
                accept="video/mp4,video/webm,video/x-matroska,video/quicktime,audio/mpeg,audio/mp3,audio/wav,audio/m4a,audio/aac,audio/ogg,audio/flac,.mp4,.webm,.mkv,.mov,.mp3,.wav,.m4a,.aac,.ogg,.flac"
                className="hidden"
                onChange={(e) => handleMediaFileSelect(e.target.files?.[0])}
                ref={fileInputRef}
                type="file"
              />

              {!mediaFile ? (
                <div
                  className="flex min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#d8e1ed] bg-canvas p-6 text-center transition hover:border-coral/50 hover:bg-cream-soft/30 dark:border-[#38342f] dark:bg-[#1f1e1b]"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleMediaFileSelect(e.dataTransfer.files?.[0]);
                  }}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-coral/10 text-coral dark:bg-coral/20">
                    <UploadCloud size={26} />
                  </div>
                  <p className="mt-2 text-sm font-bold text-coal dark:text-[#faf9f5]">
                    Click để chọn file hoặc kéo thả vào đây
                  </p>
                  <p className="mt-1 text-xs font-medium text-ink-muted">
                    Hỗ trợ Video (MP4, WebM, MKV) hoặc Audio (MP3, WAV, M4A, AAC) — Tối đa 500MB
                  </p>
                </div>
              ) : (
                <div className="min-w-0 max-w-full overflow-hidden rounded-xl border border-[#d8e1ed] bg-canvas p-3 dark:border-[#38342f] dark:bg-[#1f1e1b]">
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-coral/10 text-coral">
                        {isAudioFile ? <Headphones size={20} /> : <Film size={20} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate text-sm font-bold text-coal dark:text-[#faf9f5]"
                          title={mediaFile.name}
                        >
                          {mediaFile.name}
                        </p>
                        <p className="truncate text-xs font-medium text-ink-muted">
                          {isAudioFile ? "Audio file" : "Video file"} • {(mediaFile.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        onClick={() => fileInputRef.current?.click()}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Đổi file
                      </Button>
                      <button
                        className="rounded-lg p-1 text-ink-muted hover:bg-cream-soft hover:text-coal"
                        onClick={() => {
                          setMediaFile(null);
                          setThumbnailFile(null);
                        }}
                        type="button"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>

                  {mediaPreviewUrl ? (
                    isAudioFile ? (
                      <div className="mt-3 min-w-0 max-w-full overflow-hidden rounded-lg bg-white p-3 shadow-inner dark:bg-[#181715]">
                        <audio
                          className="w-full max-w-full min-w-0"
                          controls
                          preload="metadata"
                          src={mediaPreviewUrl}
                        />
                      </div>
                    ) : (
                      <div className="mt-3 aspect-video w-full max-w-full overflow-hidden rounded-lg bg-black">
                        <video
                          className="h-full w-full object-contain"
                          controls
                          playsInline
                          preload="metadata"
                          src={mediaPreviewUrl}
                        />
                      </div>
                    )
                  ) : null}
                </div>
              )}

              {/* Custom Thumbnail for Audio (optional) */}
              {isAudioFile ? (
                <div className="min-w-0 max-w-full overflow-hidden rounded-xl border border-[#d8e1ed] bg-canvas p-3 dark:border-[#38342f] dark:bg-[#1f1e1b]">
                  <input
                    accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    className="hidden"
                    onChange={(e) => handleThumbnailSelect(e.target.files?.[0])}
                    ref={thumbnailInputRef}
                    type="file"
                  />
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <ImageIcon className="shrink-0 text-coral" size={18} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-coal dark:text-[#faf9f5]">
                          Ảnh bìa bài học (Tùy chọn)
                        </p>
                        <p className="truncate text-[11px] text-ink-muted">
                          Chọn ảnh đại diện cho bài học Audio (.jpg, .png)
                        </p>
                      </div>
                    </div>

                    {thumbnailFile ? (
                      <div className="flex shrink-0 items-center gap-2 max-w-[50%]">
                        {thumbnailPreviewUrl ? (
                          <img
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-lg object-cover"
                            src={thumbnailPreviewUrl}
                          />
                        ) : null}
                        <span
                          className="truncate text-xs font-bold text-coal dark:text-[#faf9f5]"
                          title={thumbnailFile.name}
                        >
                          {thumbnailFile.name}
                        </span>
                        <button
                          className="shrink-0 rounded p-1 text-ink-muted hover:text-coal"
                          onClick={() => setThumbnailFile(null)}
                          type="button"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <Button
                        className="shrink-0"
                        onClick={() => thumbnailInputRef.current?.click()}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Chọn ảnh bìa
                      </Button>
                    )}
                  </div>
                </div>
              ) : null}

              {/* Subtitle upload option */}
              <div className="min-w-0 max-w-full overflow-hidden rounded-xl border border-[#d8e1ed] bg-canvas p-3 dark:border-[#38342f] dark:bg-[#1f1e1b]">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Captions className="shrink-0 text-coral" size={18} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-coal dark:text-[#faf9f5]">
                        File phụ đề (.srt hoặc .vtt)
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">
                        Tùy chọn: Nhập phụ đề có sẵn để tạo phân đoạn học
                      </p>
                    </div>
                  </div>
                  <input
                    accept=".srt,.vtt,text/vtt"
                    className="hidden"
                    onChange={(e) => handleSubtitleFileSelect(e.target.files?.[0])}
                    ref={subtitleInputRef}
                    type="file"
                  />
                  {subtitleFile ? (
                    <div className="flex shrink-0 items-center gap-2 max-w-[50%]">
                      <span
                        className="truncate text-xs font-bold text-emerald-600"
                        title={subtitleFile.name}
                      >
                        {subtitleFile.name}
                      </span>
                      <button
                        className="shrink-0 rounded p-1 text-ink-muted hover:text-coal"
                        onClick={() => setSubtitleFile(null)}
                        type="button"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <Button
                      className="shrink-0"
                      onClick={() => subtitleInputRef.current?.click()}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Chọn file phụ đề
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid min-w-0 max-w-full gap-3 md:grid-cols-[minmax(0,1fr)_120px_140px]">
            <Input
              className="min-w-0 w-full"
              onChange={(event) => setVideoForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="Title bài học"
              value={videoForm.title}
            />
            <Select
              onValueChange={(value) => setVideoForm((current) => ({ ...current, level: value }))}
              value={videoForm.level}
            >
              <SelectTrigger className="w-full min-w-0">
                <SelectValue placeholder="Level" />
              </SelectTrigger>
              <SelectContent>
                {levels.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              onValueChange={(value) => setVideoForm((current) => ({ ...current, language: value }))}
              value={videoForm.language}
            >
              <SelectTrigger className="w-full min-w-0">
                <SelectValue placeholder="Ngôn ngữ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en-US">🇺🇸 Tiếng Anh</SelectItem>
                <SelectItem value="zh-CN">🇨🇳 Tiếng Trung</SelectItem>
                <SelectItem value="es-ES">🇪🇸 Tây Ban Nha</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Select
            onValueChange={(value) => setVideoForm((current) => ({ ...current, topicId: value }))}
            value={videoForm.topicId}
          >
            <SelectTrigger className="w-full min-w-0">
              <SelectValue placeholder="Topic" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Chưa phân loại</SelectItem>
              {topics.map((topic) => (
                <SelectItem key={topic._id} value={topic._id}>
                  {topic.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Textarea
            className="min-w-0 w-full"
            onChange={(event) => setVideoForm((current) => ({ ...current, description: event.target.value }))}
            placeholder="Mô tả ngắn"
            value={videoForm.description}
          />

          <div className="min-w-0 max-w-full space-y-2 overflow-hidden rounded-xl border border-[#d8e1ed] bg-canvas p-3 dark:border-[#38342f] dark:bg-[#1f1e1b]">
            <div className="min-w-0">
              <p className="text-sm font-black text-coal dark:text-[#faf9f5]">Transcript thủ công</p>
              <p className="mt-1 text-xs font-semibold text-ink-muted">
                Mỗi dòng gồm thời gian bắt đầu, thời gian kết thúc và nội dung. Ví dụ:
                <br />
                <span className="font-mono">00:01 - 00:04 Hello everyone</span>
                <br />
                <span className="font-mono">4.5 | 7.2 | This is a sentence</span>
              </p>
            </div>
            <Textarea
              className="min-h-32 min-w-0 w-full max-w-full break-all bg-white font-mono text-sm dark:bg-[#181715]"
              onChange={(event) => {
                setTranscriptText(event.target.value);
                setTranscriptError("");
              }}
              placeholder={`00:01 - 00:04 Hello everyone\n00:04 - 00:07 Welcome back to class`}
              value={transcriptText}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-muted">
              <span>{parseManualTranscript(transcriptText).segments.length || 0} segment thủ công</span>
              <input
                accept=".srt,.vtt,text/vtt"
                className="hidden"
                onChange={(e) => {
                  handleTranscriptFileSelect(e.target.files?.[0]);
                  e.target.value = "";
                }}
                ref={transcriptFileInputRef}
                type="file"
              />
              <Button
                onClick={() => transcriptFileInputRef.current?.click()}
                size="sm"
                type="button"
                variant="outline"
              >
                Tải file .srt / .vtt
              </Button>
              <Button
                onClick={() => {
                  setTranscriptText("");
                  setTranscriptError("");
                }}
                size="sm"
                type="button"
                variant="ghost"
              >
                Xóa transcript
              </Button>
            </div>
            {transcriptError ? <p className="text-sm font-bold text-red-600">{transcriptError}</p> : null}
          </div>

          {/* Upload Progress Bar */}
          {uploadVideoMutation.isPending ? (
            <div className="min-w-0 max-w-full space-y-1.5 overflow-hidden rounded-lg border border-coral/20 bg-coral/5 p-3">
              <div className="flex items-center justify-between text-xs font-bold text-coral">
                <span>Đang tải file {isAudioFile ? "audio" : "video"} lên máy chủ...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-coral/20">
                <div
                  className="h-full bg-coral transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          ) : null}

          {/* Errors */}
          {createVideoMutation.error ? (
            <p className="text-sm font-bold text-red-600">
              {createVideoMutation.error.response?.data?.message || "Không thêm được video/audio."}
            </p>
          ) : null}

          {uploadError ? <p className="text-sm font-bold text-red-600">{uploadError}</p> : null}

          <Button
            className="w-full min-w-0 truncate"
            disabled={
              isBusy ||
              (mode === "youtube" ? !videoForm.youtubeUrl.trim() : !mediaFile)
            }
            isLoading={isBusy}
            type="submit"
          >
            {mode === "youtube"
              ? "Thêm video và xem song ngữ"
              : uploadVideoMutation.isPending
                ? `Đang tải lên (${uploadProgress}%)...`
                : `Tải ${isAudioFile ? "audio" : "video"} lên và tạo bài học`}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
