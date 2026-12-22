import { useCallback, useEffect, useRef, useState } from "react";
import { toArabicDigits } from "../utils/arabicNumerals";
import { MdForward10, MdReplay10 } from "react-icons/md";
import { cacheAudioForOffline } from "../utils/swClient";

interface AudioPlayerProps {
  /** رابط ملف التسجيل الصوتي */
  src?: string | undefined;
  /** اسم اللحن — بيظهر في المشغل وعلى شاشة القفل */
  title?: string | undefined;
  /** المرحلة والمستوى — بيظهر تحت الاسم وعلى شاشة القفل */
  subtitle?: string | undefined;
}

/** مدة التقديم/التأخير عند الضغط على أزرار التقديم والتأخير (بالثواني) */
const SKIP_SECONDS = 10;

/** سرعات التشغيل المتاحة، وزر السرعة بيلف بينها */
const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

function formatTime(value: number) {
  if (!Number.isFinite(value)) return toArabicDigits("0:00");
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60)
    .toString()
    .padStart(2, "0");
  return toArabicDigits(`${minutes}:${seconds}`);
}

export default function AudioPlayer({ src, title, subtitle }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  // سرعة التشغيل: تتطبّق على عنصر الصوت، ولو اتعمل إعادة تحميل على العنصر الجديد
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate, attempt]);

  const cycleSpeed = useCallback(() => {
    setPlaybackRate((current) => {
      const index = PLAYBACK_SPEEDS.indexOf(current);
      return PLAYBACK_SPEEDS[(index + 1) % PLAYBACK_SPEEDS.length];
    });
  }, []);

  // إعادة الحالة لكل لحن جديد
  useEffect(() => {
    setIsPlaying(false);
    setDuration(0);
    setCurrentTime(0);
    setError(null);
    setAttempt(0);
  }, [src]);

  const togglePlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => {
        setError("تعذّر تشغيل التسجيل الصوتي. جرّب تاني بعد التأكد من الاتصال.");
      });
    } else {
      audio.pause();
    }
  }, []);

  // أول تشغيل للتسجيل → نطلب من الـ service worker يخزنه، عشان يشتغل بدون نت بعد كده
  const cacheRequestedFor = useRef<string | null>(null);
  const requestAudioCache = useCallback((url?: string) => {
    if (!url || cacheRequestedFor.current === url) return;
    cacheRequestedFor.current = url;
    cacheAudioForOffline(url);
  }, []);

  const seekBy = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    const next = Math.min(
      Math.max(audio.currentTime + seconds, 0),
      audio.duration,
    );
    audio.currentTime = next;
    setCurrentTime(next);
  }, []);

  // ====== Media Session: التشغيل والشاشة مقفولة ======
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    const session = navigator.mediaSession;

    try {
      session.metadata = new MediaMetadata({
        title: title ?? "تسجيل صوتي",
        artist: subtitle ?? "مكتبة الألحان",
        album: "ESMO — ألحان الكنيسة القبطية",
        artwork: [
          { src: "/photos/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      });
    } catch {
      /* المتصفح مش داعم Metadata */
    }

    const setHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* الإجراء مش مدعوم في المتصفح ده */
      }
    };

    setHandler("play", () => {
      void audioRef.current?.play();
    });
    setHandler("pause", () => {
      audioRef.current?.pause();
    });
    setHandler("seekbackward", (details) => {
      seekBy(-(details.seekOffset ?? SKIP_SECONDS));
    });
    setHandler("seekforward", (details) => {
      seekBy(details.seekOffset ?? SKIP_SECONDS);
    });
    setHandler("seekto", (details) => {
      const audio = audioRef.current;
      if (!audio || details.seekTime == null) return;
      audio.currentTime = details.seekTime;
      setCurrentTime(details.seekTime);
    });

    return () => {
      setHandler("play", null);
      setHandler("pause", null);
      setHandler("seekbackward", null);
      setHandler("seekforward", null);
      setHandler("seekto", null);
      try {
        session.metadata = null;
        session.playbackState = "none";
      } catch {
        /* تجاهل */
      }
    };
  }, [title, subtitle, seekBy]);

  // تحديث حالة التشغيل على شاشة القفل
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    try {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    } catch {
      /* تجاهل */
    }
  }, [isPlaying]);

  // تحديث شريط التقدم على شاشة القفل
  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator) ||
      typeof navigator.mediaSession.setPositionState !== "function"
    ) {
      return;
    }
    if (!Number.isFinite(duration) || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        position: Math.min(Math.max(currentTime, 0), duration),
        playbackRate,
      });
    } catch {
      /* تجاهل */
    }
  }, [currentTime, duration, playbackRate]);

  const progress =
    duration > 0
      ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
      : 0;

  /**
   * ارتفاع المشغل بيتسجّل في متغير CSS على الصفحة، عشان شاشة الكلمات
   * تحجز مساحته لما يظهر توست الخطأ وما يتغطاش آخر سطر.
   */
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const apply = () => {
      document.documentElement.style.setProperty(
        "--hymn-player-height",
        `${el.offsetHeight}px`,
      );
      document.documentElement.dataset.audioState = error ? "error" : "ready";
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--hymn-player-height");
      delete document.documentElement.dataset.audioState;
    };
  }, [error, src]);

  if (!src) {
    return (
      <section
        ref={rootRef}
        className="hymn-audio-player"
        aria-label="مشغل التسجيل الصوتي"
      >
        <p className="hymn-audio-player__unavailable">
          التسجيل الصوتي للحن ده غير متاح حاليًا
        </p>
      </section>
    );
  }

  return (
    <section
      ref={rootRef}
      className="hymn-audio-player"
      aria-label="مشغل التسجيل الصوتي"
    >
      {error ? (
        <div className="hymn-audio-player__error" role="alert">
          <p className="hymn-audio-player__error-text">{error}</p>
          <button
            type="button"
            className="hymn-audio-player__retry"
            onClick={() => {
              setError(null);
              setCurrentTime(0);
              setDuration(0);
              setAttempt((value) => value + 1);
            }}
          >
            إعادة المحاولة
          </button>
        </div>
      ) : (
        <>
          <audio
            key={attempt}
            ref={audioRef}
            preload="metadata"
            src={src}
            onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
            onDurationChange={(event) =>
              setDuration(event.currentTarget.duration)
            }
            onTimeUpdate={(event) =>
              setCurrentTime(event.currentTarget.currentTime)
            }
            onPlay={() => {
              setIsPlaying(true);
              requestAudioCache(src);
            }}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              setCurrentTime(0);
            }}
            onError={() => {
              setIsPlaying(false);
              setError(
                "التسجيل الصوتي مش موجود أو مش بيتحمّل. اتأكد من الاتصال بالإنترنت أو جرّب تاني بعد شوية.",
              );
            }}
          />
          <div className="hymn-audio-player__controls">
            <div className="hymn-audio-player__timeline">
              <span className="hymn-audio-player__time" aria-live="off">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min="0"
                max={duration || 0}
                step="0.1"
                value={Math.min(currentTime, duration || 0)}
                onChange={(event) => {
                  const nextTime = Number(event.target.value);
                  if (audioRef.current) audioRef.current.currentTime = nextTime;
                  setCurrentTime(nextTime);
                }}
                aria-label="موضع التسجيل الصوتي"
                style={
                  {
                    "--progress": `${progress}%`,
                  } as React.CSSProperties
                }
              />
              <span className="hymn-audio-player__time" aria-live="off">
                {formatTime(duration)}
              </span>
            </div>
            <div className="hymn-audio-player__buttons">
              <button
                type="button"
                className="hymn-audio-player__skip"
                onClick={() => seekBy(-SKIP_SECONDS)}
                aria-label={`تأخير ${SKIP_SECONDS} ثواني`}
              >
                <MdReplay10 aria-hidden="true" />
              </button>
              <button
                type="button"
                className="hymn-audio-player__play"
                onClick={togglePlayback}
                aria-label={isPlaying ? "إيقاف التسجيل" : "تشغيل التسجيل"}
                aria-pressed={isPlaying}
              >
                <span
                  className={`hymn-audio-player__play-icon ${isPlaying ? "is-pause" : ""}`}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                className="hymn-audio-player__skip"
                onClick={() => seekBy(SKIP_SECONDS)}
                aria-label={`تقديم ${SKIP_SECONDS} ثواني`}
              >
                <MdForward10 aria-hidden="true" />
              </button>
              <button
                type="button"
                className="hymn-audio-player__speed"
                onClick={cycleSpeed}
                aria-label="سرعة التشغيل"
              >
                {playbackRate}×
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
