import { AudioWaveform, Cloud, FlaskConical, Radio } from "lucide-react";
import type { VoiceMode } from "@/lib/types";

export default function Header({ mode }: { mode: VoiceMode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 shadow-lg shadow-violet-900/40">
          <AudioWaveform className="h-5 w-5 text-white" aria-hidden />
        </div>
        <div>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl">Voice Clone Studio</h1>
          <p className="text-xs text-studio-muted sm:text-sm">Instant voice cloning &amp; multilingual text-to-speech</p>
        </div>
      </div>

      {mode === "live" ? (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <Radio className="h-3.5 w-3.5" aria-hidden /> Live · ElevenLabs
        </span>
      ) : mode === "free" ? (
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300"
          title="Real speech via Cloudflare Workers AI. Add an ElevenLabs key for cloning and Malayalam."
        >
          <Cloud className="h-3.5 w-3.5" aria-hidden /> Free voices · Cloudflare AI
        </span>
      ) : (
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300"
          title="No VOICE_API_KEY set. Output is synthetic test audio, not real speech."
        >
          <FlaskConical className="h-3.5 w-3.5" aria-hidden /> Mock mode
        </span>
      )}
    </header>
  );
}
