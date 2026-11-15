import { CheckCircle2, Clock3, Headphones, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "../../../components/ui/badge.jsx";
import { Button } from "../../../components/ui/button.jsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select.jsx";
import { cn } from "../../../utils/cn.js";
import { formatDuration, getTopicId } from "../utils/videoLibrary.js";
import EditLessonMediaDialog from "./EditLessonMediaDialog.jsx";

function getChannelName(video, topics, rawTopicId) {
  if (video.channelTitle) return video.channelTitle;
  const topic = topics.find((item) => item._id === rawTopicId);
  if (topic?.name) return topic.name;
  if (video.source === "upload") {
    return video.mediaType === "audio" ? "Audio bài học" : "Video bài học";
  }
  return "YouTube";
}

function getRelativeTime(dateValue) {
  const timestamp = new Date(dateValue || Date.now()).getTime();
  const diffMs = Math.max(0, Date.now() - timestamp);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays < 1) return "hôm nay";
  if (diffDays < 30) return `${diffDays} ngày trước`;
  if (diffDays < 365) {
    const months = Math.max(1, Math.floor(diffDays / 30));
    return `${months} tháng trước`;
  }

  const years = Math.max(1, Math.floor(diffDays / 365));
  return `${years} năm trước`;
}

export default function LessonCard({
  deleteVideoMutation,
  isAdmin,
  isNew,
  onSelect,
  publishVideoMutation,
  shadowingSession,
  topics,
  updateVideoMutation,
  video,
}) {
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const isFeatured = isNew;
  const rawTopicId = getTopicId(video);
  const currentTopicValue = topics.some((topic) => topic._id === rawTopicId) ? rawTopicId : "__none__";
  const isShadowingDone = shadowingSession?.status === "completed";
  const channelName = getChannelName(video, topics, rawTopicId);
  const viewCount = Number(video.viewCount || video.studyCount || 0);
  const metaText = `${viewCount.toLocaleString("vi-VN")} lượt xem • ${getRelativeTime(video.createdAt)}`;
  const isAudio =
    video.mediaType === "audio" ||
    video.fileMimeType?.startsWith("audio/") ||
    /\.(mp3|wav|m4a|aac|ogg|flac)(\?|$)/i.test(video.originalFileName || "");

  /* ── UNIFIED CARD LAYOUT: synced aspect-video layout for both audio and video ── */
  return (
    <article
      className={cn(
        "group cursor-pointer rounded-lg bg-transparent font-roboto outline-none transition duration-150 focus-visible:ring-2 focus-visible:ring-coral/35",
        isFeatured && "rounded-xl",
      )}
      data-lesson-card
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="relative aspect-video overflow-hidden rounded-lg bg-cream-strong dark:bg-[#252320]">
        {video.thumbnailUrl ? (
          <img
            alt={video.title}
            className="h-full w-full object-cover transition duration-200 group-hover:brightness-[0.92]"
            loading="lazy"
            src={video.thumbnailUrl}
          />
        ) : isAudio ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1e1c18] via-[#2a2620] to-[#181715] text-coral transition duration-200 group-hover:brightness-110">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-coral/20 text-coral shadow-inner">
              <Headphones size={28} />
            </div>
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-black/10 text-ink-muted">
            <span className="text-xs">Không có ảnh bìa</span>
          </div>
        )}

        {isAudio && (
          <Badge className="absolute left-1.5 top-1.5 gap-1 rounded bg-coral px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">
            <Headphones size={11} strokeWidth={2.4} /> AUDIO
          </Badge>
        )}

        <Badge className="absolute bottom-1.5 right-1.5 gap-1 rounded bg-black/90 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
          <Clock3 size={11} strokeWidth={2.4} /> {formatDuration(video.duration || 0)}
        </Badge>

        {isShadowingDone ? (
          <Badge className="absolute bottom-1.5 left-1.5 gap-1 rounded bg-emerald-700/95 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
            <CheckCircle2 size={14} /> Done · {shadowingSession.averageScore || 0}đ
          </Badge>
        ) : null}

        {isAdmin && (
          <button
            aria-label="Đổi tiêu đề hoặc ảnh bìa"
            className="absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white opacity-0 shadow transition duration-150 hover:scale-105 hover:bg-coral group-hover:opacity-100"
            onClick={(event) => {
              event.stopPropagation();
              setIsEditDialogOpen(true);
            }}
            title="Sửa tiêu đề & ảnh bìa"
            type="button"
          >
            <Pencil size={13} />
          </button>
        )}
      </div>

      <div className="grid grid-cols-[1fr_32px] gap-3 pt-3">
        <div className="min-w-0">
          <h3 className="line-clamp-2 min-h-[40px] text-[15px] font-medium leading-5 text-coal sm:text-base sm:leading-[1.35]">
            {video.title}
          </h3>
          <p className="mt-1 truncate text-sm font-medium leading-5 text-ink-muted">{channelName}</p>
          <p className="truncate text-sm font-medium leading-5 text-ink-muted">{metaText}</p>
          {!video.isPublished && isAdmin ? (
            <Badge className="mt-2 rounded bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-800">Nháp</Badge>
          ) : null}
        </div>

        <button
          aria-label={isAdmin ? "Chỉnh sửa bài học" : "Tùy chọn video"}
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted opacity-80 transition hover:bg-cream-soft hover:text-coal group-hover:opacity-100"
          onClick={(event) => {
            event.stopPropagation();
            if (isAdmin) setIsEditDialogOpen(true);
          }}
          title={isAdmin ? "Sửa tiêu đề & ảnh bìa" : "Tùy chọn"}
          type="button"
        >
          {isAdmin ? <Pencil size={15} /> : <MoreVertical size={19} strokeWidth={2.3} />}
        </button>
      </div>

      {isAdmin ? (
        <div className="mt-3 space-y-2 border-t border-[#e6dfd8] pt-3" onClick={(event) => event.stopPropagation()}>
          <div className="grid grid-cols-2 gap-2">
            <Select
              onValueChange={(value) => {
                updateVideoMutation.mutate({
                  id: video._id,
                  data: { topicId: value === "__none__" ? null : value },
                });
              }}
              value={currentTopicValue}
            >
              <SelectTrigger className="h-9 bg-white text-xs font-semibold">
                <SelectValue placeholder="Chọn topic" />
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

            <Select
              onValueChange={(value) => {
                updateVideoMutation.mutate({
                  id: video._id,
                  data: { language: value },
                });
              }}
              value={video.language || "en-US"}
            >
              <SelectTrigger className="h-9 bg-white text-xs font-semibold">
                <SelectValue placeholder="Ngôn ngữ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en-US">🇺🇸 Tiếng Anh</SelectItem>
                <SelectItem value="zh-CN">🇨🇳 Tiếng Trung</SelectItem>
                <SelectItem value="es-ES">🇪🇸 Tây Ban Nha</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button
              className="gap-1.5 font-semibold text-coal dark:text-white"
              onClick={(event) => {
                event.stopPropagation();
                setIsEditDialogOpen(true);
              }}
              size="sm"
              title="Sửa tiêu đề & ảnh bìa"
              type="button"
              variant="outline"
            >
              <Pencil size={13} /> Sửa
            </Button>
            <Button
              onClick={(event) => {
                event.stopPropagation();
                publishVideoMutation.mutate({ id: video._id, isPublished: !video.isPublished });
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              {video.isPublished ? "Unpublish" : "Publish"}
            </Button>
            <Button
              onClick={(event) => {
                event.stopPropagation();
                if (window.confirm(`Xóa ${isAudio ? "audio" : "video"} này?`)) {
                  deleteVideoMutation.mutate(video._id);
                }
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              <Trash2 size={14} />
            </Button>
          </div>
        </div>
      ) : null}

      {isAdmin ? (
        <div onClick={(event) => event.stopPropagation()}>
          <EditLessonMediaDialog
            isOpen={isEditDialogOpen}
            onClose={() => setIsEditDialogOpen(false)}
            video={video}
          />
        </div>
      ) : null}
    </article>
  );
}

