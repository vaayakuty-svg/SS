"use client";
import { FileAudio, Library, Mic, Upload, X } from "lucide-react";
import { useState } from "react";
import type { ReferenceVoice, VoiceMode } from "@/lib/types";
import { formatBytes, formatTime, probeDuration } from "@/lib/client/audio";
import AudioPlayer from "./AudioPlayer";
import FileDropzone from "./FileDropzone";
import SampleVoices from "./SampleVoices";
import VoiceRecorder from "./VoiceRecorder";

type Tab = "upload" | "record" | "samples";

interface Props {
  mode: VoiceMode;
  reference: ReferenceVoice | null;
  onChange: (ref: ReferenceVoice | null) => void;
  consent: boolean;
  onConsentChange: (v: boolean) => void;
}

const TABS: { id: Tab; label: string; icon: typeof Upload }[] = [
  { id: "upload", label: "Upload", icon: Upload },
  { id: "record", label: "Record", icon: Mic },
  { id: "samples", label: "Samples", icon: Library },
];

/** Step 1: choose the voice to clone (upload, record, or built-in sample). */
export default function ReferenceVoicePanel({ mode, reference, onChange, consent, onConsentChange }: Props) {
  // Free mode cannot clone, so start on the built-in voices.
  const [tab, setTab] = useState<Tab>(mode === "free" ? "samples" : "upload");
  const [error, setError] = useState<string | null>(null);

  const replace = (next: ReferenceVoice | null) => {
    // Free the old object URL to avoid leaking memory.
    if (reference && reference.kind !== "sample") URL.revokeObjectURL(reference.url);
    setError(null);
    onChange(next);
  };

  const needsConsent = reference && reference.kind !== "sample";

  return (
    <section className="card" aria-labelledby="ref-title">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="ref-title" className="card-title">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-500/20 text-xs text-violet-200">1</span>
          Reference voice
        </h2>
      </div>

      <div role="tablist" aria-label="Reference voice source" className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-studio-raised p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium transition ${
              tab === id ? "bg-zinc-800 text-white shadow" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {mode === "free" && tab !== "samples" && (
        <p className="mb-3 rounded-lg border border-sky-500/20 bg-sky-500/[0.06] px-3 py-2 text-xs text-sky-200/90">
          Cloning your own voice needs an ElevenLabs key. In free mode, use the <strong>Samples</strong> tab.
        </p>
      )}

      <div role="tabpanel">
        {tab === "upload" && (
          <FileDropzone
            onError={setError}
            onFile={async (file) => {
              const url = URL.createObjectURL(file);
              replace({ kind: "upload", file, url, name: file.name });
              const durationSec = await probeDuration(url);
              if (durationSec) onChange({ kind: "upload", file, url, name: file.name, durationSec });
            }}
          />
        )}
        {tab === "record" && (
          <VoiceRecorder
            onRecorded={(rec) =>
              replace({
                kind: "recording",
                blob: rec.blob,
                url: rec.url,
                durationSec: rec.durationSec,
                name: `Recording ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
              })
            }
          />
        )}
        {tab === "samples" && (
          <SampleVoices
            selectedId={reference?.kind === "sample" ? reference.sampleId : null}
            onSelect={(sampleId, name) => replace({ kind: "sample", sampleId, name })}
          />
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      )}

      {/* Selected reference summary + preview */}
      {reference && (
        <div className="mt-4 rounded-xl border border-studio-border bg-black/20 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <FileAudio className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden />
              <span className="truncate text-sm font-medium text-zinc-100">{reference.name}</span>
              <span className="shrink-0 text-xs text-studio-muted">
                {reference.kind === "sample"
                  ? "Built-in voice"
                  : [
                      reference.durationSec ? formatTime(reference.durationSec) : null,
                      formatBytes(reference.kind === "upload" ? reference.file.size : reference.blob.size),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
              </span>
            </div>
            <button type="button" className="icon-btn" onClick={() => replace(null)} aria-label="Remove reference voice">
              <X className="h-4 w-4" />
            </button>
          </div>

          {reference.kind !== "sample" && (
            <>
              <AudioPlayer src={reference.url} compact label="reference audio" />
              {reference.durationSec !== undefined && reference.durationSec < 10 && (
                <p className="mt-2 text-xs text-amber-300">
                  Short samples clone less accurately — 30 seconds or more of clean speech is recommended.
                </p>
              )}
            </>
          )}

          {needsConsent && (
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => onConsentChange(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-600 bg-zinc-800 accent-violet-500"
              />
              <span>
                This is my voice, or I have the speaker&apos;s explicit permission to clone it.
              </span>
            </label>
          )}
        </div>
      )}
    </section>
  );
}
