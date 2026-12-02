"use client";
import { AlertTriangle, Loader2, Wand2, X } from "lucide-react";
import type { GenerateStage } from "@/hooks/useGenerate";

const STAGE_LABEL: Record<GenerateStage, string> = {
  idle: "",
  uploading: "Uploading reference audio…",
  cloning: "Cloning voice…",
  synthesizing: "Synthesizing speech…",
  finalizing: "Finalizing audio…",
};

interface Props {
  busy: boolean;
  stage: GenerateStage;
  progress: number;
  error: string | null;
  disabledReason: string | null;
  onGenerate: () => void;
  onCancel: () => void;
  onDismissError: () => void;
}

/** Generate button with progress feedback and error display. */
export default function GenerateBar(p: Props) {
  return (
    <div className="space-y-3">
      <Body {...p} />
      {p.error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p className="flex-1">{p.error}</p>
          <button type="button" onClick={p.onDismissError} className="text-red-300 hover:text-red-100" aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function Body(p: Props) {
  if (p.busy) {
    return (
      <div className="rounded-xl border border-studio-border bg-studio-raised p-3" aria-live="polite">
        <div className="mb-2 flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2 text-zinc-200">
            <Loader2 className="h-4 w-4 animate-spin text-violet-300" aria-hidden />
            {STAGE_LABEL[p.stage]}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-zinc-400">{Math.round(p.progress)}%</span>
            <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={p.onCancel}>
              Cancel
            </button>
          </div>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-zinc-800"
          role="progressbar"
          aria-valuenow={Math.round(p.progress)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#8b5cf6,#22d3ee,#8b5cf6)] bg-[length:200%_100%] animate-shimmer transition-[width] duration-200"
            style={{ width: `${p.progress}%` }}
          />
        </div>
      </div>
    );
  }
  return (
    <div>
      <button
        type="button"
        className="btn-primary w-full py-3 text-base"
        onClick={p.onGenerate}
        disabled={!!p.disabledReason}
        title={p.disabledReason ?? "Ctrl/⌘ + Enter"}
      >
        <Wand2 className="h-5 w-5" aria-hidden />
        Generate speech
      </button>
      <p className="mt-2 text-center text-xs text-zinc-500">
        {p.disabledReason ?? (
          <>
            Shortcut: <kbd className="rounded border border-zinc-700 px-1 font-mono">Ctrl/⌘ + Enter</kbd>
          </>
        )}
      </p>
    </div>
  );
}
