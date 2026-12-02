"use client";
import { Loader2, Mic, Square } from "lucide-react";
import { LIMITS } from "@/lib/catalog";
import { formatTime } from "@/lib/client/audio";
import { useRecorder, type Recording } from "@/hooks/useRecorder";

const PROMPT =
  "The quick brown fox jumps over the lazy dog. I'm recording this sample in a quiet room so my voice can be cloned clearly.";

/** Microphone recorder with a live timer and input level meter. */
export default function VoiceRecorder({ onRecorded }: { onRecorded: (rec: Recording) => void }) {
  const { status, elapsed, level, error, start, stop } = useRecorder(onRecorded);
  const recording = status === "recording";
  const remaining = Math.max(0, LIMITS.maxRecordSeconds - elapsed);

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-studio-border bg-studio-raised/60 px-4 py-6 text-center">
      <div className="relative">
        {recording && <span className="absolute inset-0 animate-pulse-ring rounded-full bg-red-500/40" aria-hidden />}
        <button
          type="button"
          onClick={recording ? stop : start}
          disabled={status === "requesting" || status === "processing"}
          className={`relative flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-60 ${
            recording ? "bg-red-600 hover:bg-red-500" : "bg-gradient-to-br from-violet-600 to-cyan-500 hover:brightness-110"
          }`}
          aria-label={recording ? "Stop recording" : "Start recording"}
        >
          {status === "requesting" || status === "processing" ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : recording ? (
            <Square className="h-6 w-6 fill-current" />
          ) : (
            <Mic className="h-7 w-7" />
          )}
        </button>
      </div>

      <div aria-live="polite">
        <p className="font-mono text-2xl tabular-nums text-zinc-100">{formatTime(elapsed)}</p>
        <p className="text-xs text-studio-muted">
          {status === "requesting"
            ? "Waiting for microphone permission…"
            : status === "processing"
              ? "Processing recording…"
              : recording
                ? elapsed < LIMITS.minRecommendedSeconds
                  ? `Keep going — at least ${LIMITS.minRecommendedSeconds}s recommended`
                  : `Recording · ${formatTime(remaining)} left`
                : `Tap to record (max ${LIMITS.maxRecordSeconds / 60} min)`}
        </p>
      </div>

      {/* Input level meter */}
      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-zinc-800" aria-hidden>
        <div className="h-full bg-gradient-to-r from-emerald-400 via-yellow-400 to-red-500 transition-[width] duration-75" style={{ width: `${level * 100}%` }} />
      </div>

      {!recording && status === "idle" && (
        <p className="max-w-md text-xs leading-relaxed text-zinc-500">
          Tip: read naturally in a quiet room, e.g. <span className="italic text-zinc-400">&ldquo;{PROMPT}&rdquo;</span>
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
