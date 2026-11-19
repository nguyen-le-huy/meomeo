import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Headphones, Music, Pause, Play, RefreshCw, SkipBack, SkipForward } from "lucide-react";
import { resolveMediaUrl } from "../../../utils/resolveMediaUrl.js";

/** Waveform bar heights — visual only */
const BARS = [30, 55, 80, 45, 95, 60, 75, 40, 88, 52, 70, 35, 92, 48, 65, 78, 42, 85, 58, 73];

function formatTime(sec) {
  if (!sec || isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * AudioHeroPlayer
 * A full podcast-style audio player that exposes the same imperative API
 * as SegmentYoutubePlayer so it's a drop-in replacement.
 *
 * Props:
 *  thumbnailUrl, title, videoUrl (the audio src), mediaType,
 *  segment, activeSegment, continuous,
 *  onPlayingChange, onTimeChange, onEndedChange, onReadyChange, onSeekSegment
 */
const AudioHeroPlayer = forwardRef(function AudioHeroPlayer(
  {
    thumbnailUrl,
    title,
    videoUrl: rawVideoUrl,
    segment,
    activeSegment,
    continuous = false,
    onPlayingChange,
    onTimeChange,
    onEndedChange,
    onReadyChange,
    onSeekSegment,
  },
  ref,
) {
  const audioRef = useRef(null);
  const boundaryTimerRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isReady, setIsReady] = useState(false);

  const videoUrl = resolveMediaUrl(rawVideoUrl);

  // ─── Imperative API (same as SegmentYoutubePlayer) ───────────────────────
  useImperativeHandle(ref, () => ({
    playFrom(startTime) {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = startTime;
      audio.play().catch(() => {});
    },
    playVideo() {
      audioRef.current?.play().catch(() => {});
    },
    pauseVideo() {
      audioRef.current?.pause();
    },
    seekTo(time) {
      if (audioRef.current) audioRef.current.currentTime = time;
    },
    setPlaybackRate(rate) {
      if (audioRef.current) audioRef.current.playbackRate = rate;
    },
    getCurrentTime() {
      return audioRef.current?.currentTime ?? 0;
    },
  }));

  // ─── Segment boundary timer ───────────────────────────────────────────────
  const stopBoundaryTimer = useCallback(() => {
    if (boundaryTimerRef.current) {
      clearInterval(boundaryTimerRef.current);
      boundaryTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!segment || continuous) return;
    stopBoundaryTimer();

    const audio = audioRef.current;
    if (!audio || !isPlaying) return;

    boundaryTimerRef.current = setInterval(() => {
      if (audio.currentTime >= segment.endTime - 0.05) {
        audio.pause();
        stopBoundaryTimer();
      }
    }, 100);

    return stopBoundaryTimer;
  }, [segment, isPlaying, continuous, stopBoundaryTimer]);

  // ─── Handlers ─────────────────────────────────────────────────────────────
  function handleLoadedMetadata() {
    setDuration(audioRef.current?.duration || 0);
    setIsReady(true);
    onReadyChange?.(true);
  }

  function handleTimeUpdate() {
    const t = audioRef.current?.currentTime || 0;
    setCurrentTime(t);
    onTimeChange?.(t);
  }

  function handlePlay() {
    setIsPlaying(true);
    onPlayingChange?.(true);
    onEndedChange?.(false);
  }

  function handlePause() {
    setIsPlaying(false);
    onPlayingChange?.(false);
    stopBoundaryTimer();
  }

  function handleEnded() {
    setIsPlaying(false);
    onPlayingChange?.(false);
    onEndedChange?.(true);
    stopBoundaryTimer();
  }

  function handleTogglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      audio.play().catch(() => {});
    }
  }

  function handleSeek(e) {
    const audio = audioRef.current;
    if (!audio) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * (audio.duration || 0);
  }

  function handleSkip(delta) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + delta));
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex flex-col items-center gap-0 w-full h-full overflow-hidden select-none">
      {/* Hidden audio element */}
      <audio
        ref={audioRef}
        src={videoUrl}
        preload="metadata"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onPlay={handlePlay}
        onPause={handlePause}
        onEnded={handleEnded}
        onError={(e) => {
          console.error("[AudioHeroPlayer] Audio error:", e.target.error, "src:", videoUrl);
        }}
        style={{ display: "none" }}
      />

      {/* Ambient background */}
      <div className="relative w-full flex-1 flex flex-col items-center justify-center gap-4 sm:gap-5 p-4 sm:p-6 overflow-hidden bg-gradient-to-b from-[#13120f] via-[#1c1a15] to-[#0f0e0c]">
        {/* Background glow from thumbnail */}
        {thumbnailUrl && (
          <img
            aria-hidden="true"
            src={thumbnailUrl}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15 blur-3xl scale-110"
          />
        )}

        {/* Album art */}
        <div
          className={[
            "relative z-10 shrink-0 rounded-2xl shadow-2xl transition-transform duration-500 overflow-hidden",
            "w-28 h-28 sm:w-36 sm:h-36 lg:w-44 lg:h-44",
            isPlaying ? "scale-105 shadow-[0_0_60px_rgba(220,80,60,0.35)]" : "scale-100",
          ].join(" ")}
        >
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-coral/30 to-[#2a2318] text-coral">
              <Headphones size={56} />
            </div>
          )}

          {/* Spinning vinyl ring overlay when playing */}
          {isPlaying && (
            <div
              className="absolute inset-0 rounded-2xl border-2 border-white/10 animate-spin"
              style={{ animationDuration: "8s" }}
            />
          )}
        </div>

        {/* Title */}
        <div className="relative z-10 text-center max-w-sm px-2">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-white/40 mb-1">
            Audio bài học
          </p>
          <h2 className="text-sm sm:text-base font-bold text-white leading-snug line-clamp-2">
            {title || "Audio Lesson"}
          </h2>
        </div>

        {/* Waveform visualizer */}
        <div className="relative z-10 flex items-end justify-center gap-[3px] h-7">
          {BARS.map((h, i) => (
            <span
              key={i}
              className="w-[3px] rounded-full transition-all duration-150"
              style={{
                height: isPlaying ? `${Math.max(4, h * 0.3)}px` : "4px",
                background: isPlaying
                  ? `hsl(${10 + i * 4}, 80%, ${55 + (h / 100) * 20}%)`
                  : "rgba(255,255,255,0.18)",
                animationDelay: `${i * 80}ms`,
                animation: isPlaying ? `audioPulse ${0.6 + (i % 4) * 0.15}s ease-in-out infinite alternate` : "none",
              }}
            />
          ))}
        </div>

        {/* Live Lyrics right above timer (modern music player style) */}
        <div className="relative z-10 w-full max-w-lg px-3 text-center min-h-[58px] flex flex-col items-center justify-center">
          {activeSegment ? (
            <div
              key={activeSegment._id || activeSegment.startTime}
              onClick={() => onSeekSegment?.(activeSegment.startTime)}
              className="group cursor-pointer select-none transition-all duration-200 active:scale-[0.98]"
              title="Nhấp để nghe lại câu này"
            >
              <p className="text-sm sm:text-base md:text-lg font-bold text-white drop-shadow-sm leading-snug line-clamp-2 transition-colors group-hover:text-coral">
                {activeSegment.text}
              </p>
              {activeSegment.translationText ? (
                <p className="mt-1 text-xs sm:text-sm font-medium text-[#ffd86b]/95 drop-shadow line-clamp-2 leading-relaxed">
                  {activeSegment.translationText}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-white/35 text-xs sm:text-sm font-medium">
              <Music size={14} className={isPlaying ? "animate-pulse text-coral" : ""} />
              <span>{isPlaying ? "Đang phát audio..." : "Nhấn Play để bắt đầu nghe kèm lời"}</span>
            </div>
          )}
        </div>

        {/* Progress bar */}
        <div className="relative z-10 w-full max-w-sm px-1">
          <div
            className="group relative h-1.5 w-full cursor-pointer rounded-full bg-white/15 overflow-hidden"
            onClick={handleSeek}
            role="slider"
            aria-label="Vị trí phát"
            aria-valuenow={Math.round(currentTime)}
            aria-valuemax={Math.round(duration)}
            tabIndex={0}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-coral to-orange-400 transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex justify-between mt-1.5 text-[11px] font-mono text-white/40">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Controls */}
        <div className="relative z-10 flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            aria-label="Lùi 10 giây"
            onClick={() => handleSkip(-10)}
            className="flex flex-col items-center gap-0.5 text-white/55 hover:text-white transition"
          >
            <SkipBack size={22} />
            <span className="text-[9px] font-bold">10</span>
          </button>

          <button
            type="button"
            aria-label={isPlaying ? "Tạm dừng" : "Phát"}
            onClick={handleTogglePlay}
            className={[
              "flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full shadow-xl transition-all duration-200",
              isPlaying
                ? "bg-coral text-white scale-105 shadow-coral/40"
                : "bg-white text-[#1c1a15] hover:scale-105",
            ].join(" ")}
          >
            {isPlaying ? (
              <Pause size={26} fill="currentColor" />
            ) : (
              <Play size={26} fill="currentColor" className="ml-0.5" />
            )}
          </button>

          <button
            type="button"
            aria-label="Tua 10 giây"
            onClick={() => handleSkip(10)}
            className="flex flex-col items-center gap-0.5 text-white/55 hover:text-white transition"
          >
            <SkipForward size={22} />
            <span className="text-[9px] font-bold">10</span>
          </button>
        </div>

        {/* Status when not ready */}
        {!isReady && (
          <div className="relative z-10 flex items-center gap-2 text-white/40 text-xs">
            <RefreshCw size={12} className="animate-spin" />
            Đang tải audio…
          </div>
        )}
      </div>

      {/* Keyframe for waveform bars */}
      <style>{`
        @keyframes audioPulse {
          from { transform: scaleY(0.6); opacity: 0.7; }
          to   { transform: scaleY(1.3); opacity: 1; }
        }
      `}</style>
    </div>
  );
});

export default AudioHeroPlayer;
