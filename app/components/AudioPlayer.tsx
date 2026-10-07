import { useEffect, useRef, useState } from "react";

interface AudioPlayerProps {
  src?: string;
}

function formatTime(value: number) {
  if (!Number.isFinite(value)) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function AudioPlayer({ src }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    setIsPlaying(false);
    setDuration(0);
    setCurrentTime(0);
  }, [src]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play();
    } else {
      audio.pause();
    }
  };

  if (!src) {
    return (
      <section className="hymn-audio-player" aria-label="مشغل التسجيل الصوتي">
        <p className="hymn-audio-player__unavailable">
          التسجيل الصوتي غير متاح حاليًا
        </p>
      </section>
    );
  }

  return (
    <section className="hymn-audio-player" aria-label="مشغل التسجيل الصوتي">
      <audio
        ref={audioRef}
        preload="metadata"
        src={src}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) =>
          setCurrentTime(event.currentTarget.currentTime)
        }
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />
      <div className="hymn-audio-player__controls">
        <button
          type="button"
          className="hymn-audio-player__play"
          onClick={togglePlayback}
          aria-label={isPlaying ? "إيقاف التسجيل" : "تشغيل التسجيل"}
        >
          <span
            className={`hymn-audio-player__play-icon ${isPlaying ? "is-pause" : ""}`}
            aria-hidden="true"
          />
        </button>
        <div className="hymn-audio-player__timeline">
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
          />
          <div className="hymn-audio-player__times" aria-live="off">
            <span>{formatTime(duration)}</span>
            <span>{formatTime(currentTime)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
