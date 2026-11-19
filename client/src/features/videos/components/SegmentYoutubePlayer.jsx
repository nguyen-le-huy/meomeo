import { Headphones, Music } from "lucide-react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { resolveMediaUrl } from "../../../utils/resolveMediaUrl.js";

let youtubeApiPromise;

function loadYouTubeIframeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);

  youtubeApiPromise ||= new Promise((resolve) => {
    const previousCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      resolve(window.YT);
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    }
  });

  return youtubeApiPromise;
}

const SegmentYoutubePlayer = forwardRef(function SegmentYoutubePlayer(
  {
    className = "",
    continuous,
    disableInteraction = false,
    fitDesktop = false,
    immersive = false,
    mediaType,
    onDurationChange,
    onEndedChange,
    onPlayingChange,
    onReadyChange,
    onTimeChange,
    segment,
    thumbnailUrl,
    title,
    videoUrl,
    youtubeVideoId,
  },
  ref,
) {
  const hostRef = useRef(null);
  const playerRef = useRef(null);
  const htmlMediaRef = useRef(null);
  const boundaryTimerRef = useRef(null);
  const timeTrackerRef = useRef(null);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const resolvedMediaUrl = resolveMediaUrl(videoUrl);
  const isHtml5 = Boolean(videoUrl && !youtubeVideoId);
  const isAudio =
    mediaType === "audio" ||
    /\.(mp3|wav|m4a|aac|ogg|flac)(\?|$)/i.test(videoUrl || "");

  const stopBoundaryTimer = useCallback(() => {
    if (boundaryTimerRef.current) {
      window.clearInterval(boundaryTimerRef.current);
      boundaryTimerRef.current = null;
    }
  }, []);

  const stopTimeTracker = useCallback(() => {
    if (timeTrackerRef.current) {
      window.clearInterval(timeTrackerRef.current);
      timeTrackerRef.current = null;
    }
  }, []);

  const pauseVideo = useCallback(() => {
    stopBoundaryTimer();
    stopTimeTracker();
    if (isHtml5) {
      htmlMediaRef.current?.pause();
    } else {
      playerRef.current?.pauseVideo?.();
    }
    setIsPlaying(false);
    onPlayingChange?.(false);
  }, [isHtml5, onPlayingChange, stopBoundaryTimer, stopTimeTracker]);

  const startTimeTracker = useCallback(() => {
    stopTimeTracker();
    timeTrackerRef.current = window.setInterval(() => {
      const currentTime = isHtml5
        ? Number(htmlMediaRef.current?.currentTime || 0)
        : Number(playerRef.current?.getCurrentTime?.() || 0);
      onTimeChange?.(currentTime);
    }, 250);
  }, [isHtml5, onTimeChange, stopTimeTracker]);

  const playVideo = useCallback(() => {
    stopBoundaryTimer();
    stopTimeTracker();
    if (isHtml5) {
      htmlMediaRef.current?.play()?.catch(() => undefined);
    } else {
      playerRef.current?.playVideo?.();
    }
    setIsPlaying(true);
    onEndedChange?.(false);
    onPlayingChange?.(true);
    if (continuous) startTimeTracker();
  }, [continuous, isHtml5, onEndedChange, onPlayingChange, startTimeTracker, stopBoundaryTimer, stopTimeTracker]);

  const playSegment = useCallback(
    (targetSegment = segment, options = {}) => {
      if (!targetSegment) return;

      const startTime = Number(options.startTime ?? targetSegment.startTime ?? 0);
      const rawEnd = Number(targetSegment.endTime ?? NaN);
      // Only enforce a boundary if endTime is a valid number strictly greater than startTime
      const endTime = !isNaN(rawEnd) && rawEnd > startTime ? rawEnd : null;

      stopBoundaryTimer();
      stopTimeTracker();

      if (isHtml5) {
        const mediaEl = htmlMediaRef.current;
        if (!mediaEl) return;
        mediaEl.currentTime = startTime;
        mediaEl.play()?.catch(() => undefined);
      } else {
        const player = playerRef.current;
        if (!player) return;
        player.seekTo(startTime, true);
        player.playVideo?.();
      }

      setIsPlaying(true);
      onEndedChange?.(false);
      onPlayingChange?.(true);

      if (continuous) {
        startTimeTracker();
      } else if (endTime !== null) {
        boundaryTimerRef.current = window.setInterval(() => {
          const currentTime = isHtml5
            ? Number(htmlMediaRef.current?.currentTime || 0)
            : Number(playerRef.current?.getCurrentTime?.() || 0);
          if (currentTime >= endTime) {
            pauseVideo();
          }
        }, 100);
      }
    },
    [continuous, isHtml5, onEndedChange, onPlayingChange, pauseVideo, segment, startTimeTracker, stopBoundaryTimer, stopTimeTracker],
  );

  const playFrom = useCallback(
    (startTime = 0) => {
      stopBoundaryTimer();
      stopTimeTracker();

      if (isHtml5) {
        const mediaEl = htmlMediaRef.current;
        if (!mediaEl) return;
        mediaEl.currentTime = Number(startTime || 0);
        mediaEl.play()?.catch(() => undefined);
      } else {
        const player = playerRef.current;
        if (!player) return;
        player.seekTo(Number(startTime || 0), true);
        player.playVideo?.();
      }

      setIsPlaying(true);
      onEndedChange?.(false);
      onPlayingChange?.(true);

      if (continuous) {
        startTimeTracker();
      }
    },
    [continuous, isHtml5, onEndedChange, onPlayingChange, startTimeTracker, stopBoundaryTimer, stopTimeTracker],
  );

  // Initialize YouTube Iframe if youtubeVideoId exists
  useEffect(() => {
    if (isHtml5) {
      setIsPlayerReady(false);
      return undefined;
    }

    let isMounted = true;
    setIsPlayerReady(false);
    setIsPlaying(false);
    onEndedChange?.(false);
    onReadyChange?.(false);
    onPlayingChange?.(false);
    stopBoundaryTimer();

    if (!youtubeVideoId || !hostRef.current) return undefined;

    loadYouTubeIframeApi().then((YT) => {
      if (!isMounted || !hostRef.current) return;

      playerRef.current?.destroy?.();
      playerRef.current = new YT.Player(hostRef.current, {
        videoId: youtubeVideoId,
        playerVars: {
          enablejsapi: 1,
          playsinline: 1,
          rel: 0,
          cc_load_policy: 3,
          iv_load_policy: 3,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            if (isMounted) {
              try {
                event.target.unloadModule("captions");
                event.target.unloadModule("cc");
              } catch (error) {
                // Ignore if modules are not loaded
              }
              const d = event.target?.getDuration?.();
              if (d && !isNaN(d)) {
                onDurationChange?.(d);
              }
              setIsPlayerReady(true);
              onReadyChange?.(true);
            }
          },
          onStateChange: (event) => {
            try {
              event.target.unloadModule("captions");
              event.target.unloadModule("cc");
            } catch (error) {
              // Ignore if modules are not loaded
            }

            if (event.data === YT.PlayerState.PAUSED || event.data === YT.PlayerState.ENDED) {
              setIsPlaying(false);
              onPlayingChange?.(false);
              if (continuous) stopTimeTracker();
            }

            if (event.data === YT.PlayerState.ENDED) {
              onEndedChange?.(true);
            }

            if (event.data === YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              onEndedChange?.(false);
              onPlayingChange?.(true);
              if (continuous) startTimeTracker();
            }
          },
        },
      });
    });

    return () => {
      isMounted = false;
      stopBoundaryTimer();
      stopTimeTracker();
      playerRef.current?.destroy?.();
      playerRef.current = null;
    };
  }, [continuous, isHtml5, onDurationChange, onEndedChange, onPlayingChange, onReadyChange, startTimeTracker, stopBoundaryTimer, stopTimeTracker, youtubeVideoId]);

  const setPlaybackRate = useCallback(
    (rate) => {
      if (isHtml5) {
        if (htmlMediaRef.current) {
          htmlMediaRef.current.playbackRate = Number(rate);
        }
      } else {
        playerRef.current?.setPlaybackRate?.(Number(rate));
      }
    },
    [isHtml5],
  );

  const seekTo = useCallback(
    (time) => {
      if (isHtml5) {
        if (htmlMediaRef.current) {
          htmlMediaRef.current.currentTime = Number(time);
        }
      } else {
        playerRef.current?.seekTo?.(Number(time), true);
      }
    },
    [isHtml5],
  );

  const getCurrentTime = useCallback(() => {
    if (isHtml5) {
      return htmlMediaRef.current?.currentTime || 0;
    }
    return playerRef.current?.getCurrentTime?.() || 0;
  }, [isHtml5]);

  useImperativeHandle(
    ref,
    () => ({
      getCurrentTime,
      pauseVideo,
      playFrom,
      playSegment,
      playVideo,
      seekTo,
      setPlaybackRate,
    }),
    [
      getCurrentTime,
      pauseVideo,
      playFrom,
      playSegment,
      playVideo,
      seekTo,
      setPlaybackRate,
    ],
  );

  return (
    <div
      className={[
        "relative w-full max-w-full min-w-0 overflow-hidden bg-[#181715]",
        immersive
          ? "rounded-none border-0 sm:rounded-xl"
          : "rounded-none border-b-4 border-coral md:rounded-xl md:border-4 md:border-[#181715]",
        fitDesktop ? "xl:max-h-full" : "",
        disableInteraction ? "[&_iframe]:pointer-events-none [&_video]:pointer-events-none [&_audio]:pointer-events-none" : "",
        className,
      ].join(" ")}
    >
      {isHtml5 ? (
        isAudio ? (
          /* Custom Audio Player Surface with waveform visualizer */
          <div
            className={[
              "relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#1e1c18] via-[#2a2620] to-[#181715] p-5 text-white",
              immersive ? "aspect-video h-auto w-full" : "h-[210px] w-full md:aspect-video md:h-auto",
              fitDesktop ? "xl:h-full xl:aspect-auto" : "",
            ].join(" ")}
          >
            {/* Ambient background glow */}
            {thumbnailUrl ? (
              <img
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 blur-xl"
                src={thumbnailUrl}
              />
            ) : null}

            <div className="relative z-10 flex flex-col items-center gap-3">
              <div
                className={[
                  "flex h-16 w-16 items-center justify-center rounded-2xl border border-white/20 shadow-xl transition-transform duration-300",
                  isPlaying ? "scale-105 bg-coral text-white" : "bg-white/10 text-white/80",
                ].join(" ")}
              >
                {thumbnailUrl ? (
                  <img
                    alt={title}
                    className="h-full w-full rounded-2xl object-cover"
                    src={thumbnailUrl}
                  />
                ) : (
                  <Headphones className={isPlaying ? "animate-pulse" : ""} size={32} />
                )}
              </div>

              {/* Title & sound waves */}
              <div className="text-center">
                <p className="line-clamp-1 max-w-[260px] text-xs font-bold text-white/90 sm:text-sm">
                  {title || "Audio Lesson"}
                </p>
                {/* Waveform bars animation */}
                <div className="mt-2 flex items-center justify-center gap-1">
                  {[40, 75, 55, 90, 60, 85, 45, 95, 65, 50].map((h, i) => (
                    <span
                      className={[
                        "w-1 rounded-full bg-coral transition-all duration-200",
                        isPlaying ? "animate-pulse" : "opacity-35",
                      ].join(" ")}
                      key={i}
                      style={{
                        height: isPlaying ? `${Math.max(6, (h * 0.22))}px` : "6px",
                        animationDelay: `${i * 120}ms`,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <audio
              controls={!disableInteraction}
              onEnded={() => {
                setIsPlaying(false);
                onPlayingChange?.(false);
                onEndedChange?.(true);
              }}
              onLoadedMetadata={(e) => {
                setIsPlayerReady(true);
                onReadyChange?.(true);
                const dur = e.currentTarget?.duration || htmlMediaRef.current?.duration || 0;
                if (dur && !isNaN(dur)) {
                  onDurationChange?.(dur);
                }
              }}
              onPause={() => {
                setIsPlaying(false);
                onPlayingChange?.(false);
              }}
              onPlay={() => {
                setIsPlaying(true);
                onEndedChange?.(false);
                onPlayingChange?.(true);
              }}
              onTimeUpdate={() => {
                onTimeChange?.(htmlMediaRef.current?.currentTime || 0);
              }}
              preload="metadata"
              ref={htmlMediaRef}
              src={resolvedMediaUrl}
              style={{ display: "none" }}
            />
          </div>
        ) : (
          /* Standard HTML5 Video */
          <video
            className={[
              immersive
                ? "aspect-video h-auto w-full max-w-full min-w-0 object-contain"
                : "h-[210px] w-full max-w-full min-w-0 object-contain md:aspect-video md:h-auto",
              fitDesktop ? "xl:h-full xl:aspect-auto" : "",
            ].join(" ")}
            controls={!disableInteraction}
            onEnded={() => {
              setIsPlaying(false);
              onPlayingChange?.(false);
              onEndedChange?.(true);
            }}
            onLoadedMetadata={(e) => {
              setIsPlayerReady(true);
              onReadyChange?.(true);
              const dur = e.currentTarget?.duration || htmlMediaRef.current?.duration || 0;
              if (dur && !isNaN(dur)) {
                onDurationChange?.(dur);
              }
            }}
            onPause={() => {
              setIsPlaying(false);
              onPlayingChange?.(false);
            }}
            onPlay={() => {
              setIsPlaying(true);
              onEndedChange?.(false);
              onPlayingChange?.(true);
            }}
            onTimeUpdate={() => {
              onTimeChange?.(htmlMediaRef.current?.currentTime || 0);
            }}
            playsInline
            preload="metadata"
            ref={htmlMediaRef}
            src={resolvedMediaUrl}
            title={title}
          />
        )
      ) : (
        <div
          className={[
            immersive
              ? "aspect-video h-auto w-full max-w-full min-w-0 [&>iframe]:h-full [&>iframe]:w-full [&>iframe]:max-w-full"
              : "h-[210px] w-full max-w-full min-w-0 [&>iframe]:h-full [&>iframe]:w-full [&>iframe]:max-w-full md:aspect-video md:h-auto",
            fitDesktop ? "xl:h-full xl:aspect-auto" : "",
            disableInteraction ? "[&>iframe]:pointer-events-none" : "",
          ].join(" ")}
          ref={hostRef}
          title={title}
        />
      )}

      {disableInteraction ? <div aria-hidden="true" className="absolute inset-0 z-10 cursor-default" /> : null}
      <span className="sr-only">
        {isPlayerReady ? "Player ready" : "Player loading"} {isPlaying ? "playing" : "paused"}
      </span>
    </div>
  );
});

export default SegmentYoutubePlayer;
