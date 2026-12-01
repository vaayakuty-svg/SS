"use client";
import { Check, Loader2, Pause, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SAMPLE_VOICES } from "@/lib/catalog";

interface Props {
  selectedId: string | null;
  onSelect: (id: string, name: string) => void;
}

/** Grid of built-in voices with a quick preview button each. */
export default function SampleVoices({ selectedId, onSelect }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => audioRef.current?.pause(), []);

  const preview = async (id: string) => {
    setError(null);
    if (playingId === id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    setLoadingId(id);
    try {
      const res = await fetch(`/api/voices/preview?id=${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "Preview failed");
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setPlayingId(null);
      await audio.play();
      setPlayingId(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview failed");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {SAMPLE_VOICES.map((v) => {
          const selected = selectedId === v.id;
          return (
            <div
              key={v.id}
              className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                selected ? "border-violet-500/70 bg-violet-500/10" : "border-studio-border bg-studio-raised/60 hover:border-zinc-600"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(v.id, v.name)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none"
                aria-pressed={selected}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${v.gradient} text-sm font-semibold text-white`}>
                  {selected ? <Check className="h-5 w-5" /> : v.name[0]}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-zinc-100">{v.name}</span>
                  <span className="block truncate text-xs text-studio-muted">{v.description}</span>
                </span>
              </button>
              <button type="button" className="icon-btn" onClick={() => preview(v.id)} aria-label={`Preview ${v.name}`}>
                {loadingId === v.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : playingId === v.id ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-zinc-500">Built-in voices skip cloning — handy for quickly testing the pipeline.</p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
