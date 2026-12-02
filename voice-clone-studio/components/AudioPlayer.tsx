"use client";
import { Download, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatTime, getPeaks } from "@/lib/client/audio";

interface AudioPlayerProps {
  src: string;
  /** Compact variant for reference previews and history rows. */
  compact?: boolean;
  /** When set, shows a Download button that saves the file with this name. */
  downloadName?: string;
  autoPlay?: boolean;
  label?: string;
}

/**
 * Custom audio player: play/pause, clickable waveform scrubber (with an
 * accessible range input on top), elapsed/total time and optional download.
 */
export default function AudioPlayer({ src, compact, downloadName, autoPlay, label = "Audio" }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const bars = compact ? 48 : 96;
  const [peaks, setPeaks] = useState<number[]>(() => Array.from({ length: bars }, () => 0.15));

  useEffect(() => {
    let alive = true;
    setTime(0);
    setPlaying(false);
    getPeaks(src, bars).then((p) => alive && setPeaks(p));
    return () => {
      alive = false;
    };
  }, [src, bars]);

  // Only one player should be audible at a time.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onOtherPlay = (e: Event) => e.target !== a && a.pause();
    document.addEventListener("play", onOtherPlay, true);
    return () => document.removeEventListener("play", onOtherPlay, true);
  }, []);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setPlaying(false));
    else a.pause();
  };

  const seek = (t: number) => {
    const a = audioRef.current;
    if (!a || !Number.isFinite(t)) return;
    a.currentTime = t;
    setTime(t);
  };

  const pct = duration > 0 ? time / duration : 0;

  return (
    <div className={`flex items-center gap-3 ${compact ? "" : "rounded-xl border border-studio-border bg-studio-raised p-3"}`}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        autoPlay={autoPlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
      />

      <button
        type="button"
        onClick={toggle}
        className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-cyan-500 text-white shadow-md transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
          compact ? "h-9 w-9" : "h-11 w-11"
        }`}
        aria-label={playing ? `Pause ${label}` : `Play ${label}`}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className={`relative ${compact ? "h-8" : "h-12"}`}>
          <div className="pointer-events-none absolute inset-0 flex items-center gap-[2px]" aria-hidden>
            {peaks.map((p, i) => (
              <span
                key={i}
                className={`flex-1 rounded-full transition-colors ${i / peaks.length < pct ? "bg-gradient-to-t from-violet-500 to-cyan-400" : "bg-zinc-700"}`}
                style={{ height: `${Math.round(p * 100)}%` }}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.01}
            value={time}
            onChange={(e) => seek(Number(e.target.value))}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label={`Seek ${label}`}
            aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
          />
        </div>
        <div className="mt-1 flex justify-between font-mono text-[11px] text-zinc-500">
          <span>{formatTime(time)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {downloadName && (
        <a
          href={src}
          download={downloadName}
          className={compact ? "icon-btn" : "btn-secondary shrink-0"}
          aria-label={`Download ${label}`}
          title="Download audio"
        >
          <Download className="h-4 w-4" />
          {!compact && <span className="hidden sm:inline">Download Audio</span>}
        </a>
      )}
    </div>
  );
}
