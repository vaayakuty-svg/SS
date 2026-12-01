"use client";
import { AudioLines, Copy, FlaskConical, History, Trash2 } from "lucide-react";
import type { HistoryItem } from "@/lib/types";
import { formatBytes } from "@/lib/client/audio";
import AudioPlayer from "./AudioPlayer";

interface Props {
  history: HistoryItem[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onReuseText: (item: HistoryItem) => void;
}

export function fileNameFor(item: HistoryItem) {
  const ext = item.mimeType.includes("wav") ? "wav" : item.mimeType.includes("ogg") ? "ogg" : "mp3";
  const stamp = new Date(item.createdAt).toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const voice = item.voiceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "voice";
  return `voiceclone-${voice}-${stamp}.${ext}`;
}

/** Step 3: the latest output with a full player + download, and session history below. */
export default function OutputPanel({ history, currentId, onSelect, onDelete, onClear, onReuseText }: Props) {
  const current = history.find((h) => h.id === currentId) ?? history[0];

  return (
    <div className="space-y-5">
      <section className="card" aria-labelledby="output-title">
        <h2 id="output-title" className="card-title mb-4">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-500/20 text-xs text-violet-200">3</span>
          Generated audio
        </h2>

        {current ? (
          <div className="space-y-3">
            <AudioPlayer key={current.id} src={current.url} downloadName={fileNameFor(current)} label="generated audio" />
            <div className="flex flex-wrap items-center gap-2 text-xs text-studio-muted">
              <Tag>{current.voiceName}</Tag>
              <Tag>{current.languageLabel}</Tag>
              <Tag>{current.modelLabel}</Tag>
              <Tag>{formatBytes(current.sizeBytes)}</Tag>
              {current.mode === "mock" && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-amber-300">
                  <FlaskConical className="h-3 w-3" aria-hidden /> Mock audio
                </span>
              )}
            </div>
            <p className="line-clamp-3 text-sm leading-relaxed text-zinc-300" lang="">
              &ldquo;{current.text}&rdquo;
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-studio-border py-12 text-center">
            <AudioLines className="h-10 w-10 text-zinc-600" aria-hidden />
            <p className="text-sm text-zinc-400">Your generated speech will appear here.</p>
            <p className="max-w-xs text-xs text-zinc-500">Pick a reference voice, type some text and hit Generate.</p>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="history-title">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="history-title" className="card-title">
            <History className="h-4 w-4 text-zinc-400" aria-hidden /> Session history
            {history.length > 0 && <span className="text-xs font-normal text-zinc-500">({history.length})</span>}
          </h2>
          {history.length > 0 && (
            <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={onClear}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Clear
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-zinc-500">No generations yet. History is kept only for this browser session.</p>
        ) : (
          <ul className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
            {history.map((item) => (
              <li
                key={item.id}
                className={`rounded-xl border p-3 transition ${
                  item.id === current?.id ? "border-violet-500/50 bg-violet-500/[0.06]" : "border-studio-border bg-studio-raised/50"
                }`}
              >
                <button type="button" onClick={() => onSelect(item.id)} className="mb-2 block w-full text-left">
                  <p className="truncate text-sm text-zinc-200">{item.text}</p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    {new Date(item.createdAt).toLocaleTimeString()} · {item.voiceName} · {item.languageLabel}
                    {item.mode === "mock" ? " · mock" : ""}
                  </p>
                </button>
                <div className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <AudioPlayer src={item.url} compact downloadName={fileNameFor(item)} label={`history item from ${new Date(item.createdAt).toLocaleTimeString()}`} />
                  </div>
                  <button type="button" className="icon-btn" onClick={() => onReuseText(item)} aria-label="Reuse this text and settings" title="Reuse text & settings">
                    <Copy className="h-4 w-4" />
                  </button>
                  <button type="button" className="icon-btn hover:text-red-300" onClick={() => onDelete(item.id)} aria-label="Delete from history" title="Delete">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-zinc-300">{children}</span>;
}
