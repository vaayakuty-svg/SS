"use client";
import { RotateCcw, Sparkles } from "lucide-react";
import { DEFAULT_SETTINGS, LANGUAGES, LIMITS, SETTING_RANGES, findModel, modelsForMode } from "@/lib/catalog";
import type { VoiceMode, VoiceSettings } from "@/lib/types";
import Slider from "./Slider";

interface Props {
  mode: VoiceMode;
  text: string;
  onTextChange: (t: string) => void;
  language: string;
  onLanguageChange: (code: string) => void;
  modelId: string;
  onModelChange: (id: string) => void;
  settings: VoiceSettings;
  onSettingsChange: (s: VoiceSettings) => void;
  disabled?: boolean;
}

/** Step 2: the text prompt, language/model selectors and voice controls. */
export default function PromptPanel(p: Props) {
  const count = [...p.text].length;
  const over = count > LIMITS.maxTextChars;
  const model = findModel(p.modelId);
  const models = modelsForMode(p.mode);
  const fixedSettings = model?.provider === "cloudflare";
  const sample = LANGUAGES.find((l) => l.code === p.language)?.sample ?? "";

  return (
    <section className="card" aria-labelledby="prompt-title">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="prompt-title" className="card-title">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-500/20 text-xs text-violet-200">2</span>
          Text to speak
        </h2>
        <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => p.onTextChange(sample)} disabled={p.disabled}>
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Sample text
        </button>
      </div>

      <div className="relative">
        <label htmlFor="tts-text" className="sr-only">
          Text to convert to speech
        </label>
        <textarea
          id="tts-text"
          value={p.text}
          onChange={(e) => p.onTextChange(e.target.value)}
          disabled={p.disabled}
          rows={6}
          lang={p.language}
          placeholder="Type or paste what you want the voice to say…"
          className={`input min-h-[9rem] resize-y pb-7 leading-relaxed ${over ? "border-red-500/70 focus:border-red-500 focus:ring-red-500/30" : ""}`}
          aria-describedby="char-count"
        />
        <span
          id="char-count"
          className={`pointer-events-none absolute bottom-2 right-3 font-mono text-[11px] ${over ? "text-red-400" : "text-zinc-500"}`}
        >
          {count.toLocaleString()} / {LIMITS.maxTextChars.toLocaleString()}
        </span>
      </div>

      {p.mode === "free" && count > 3000 && (
        <p className="mt-2 text-xs text-amber-300">
          Free voices allow about 3,500 characters per day in total. Long texts need an ElevenLabs key or Cloudflare
          Workers Paid.
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="language" className="label mb-1.5 block">
            Language
          </label>
          <select id="language" className="input" value={p.language} onChange={(e) => p.onLanguageChange(e.target.value)} disabled={p.disabled}>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} disabled={!models.some((m) => m.languages.includes(l.code))}>
                {l.label}
                {l.native ? ` · ${l.native}` : ""}
                {!models.some((m) => m.languages.includes(l.code)) ? " (needs ElevenLabs key)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="model" className="label mb-1.5 block">
            Model
          </label>
          <select id="model" className="input" value={p.modelId} onChange={(e) => p.onModelChange(e.target.value)} disabled={p.disabled}>
            {models.map((m) => (
              <option key={m.id} value={m.id} disabled={!m.languages.includes(p.language)}>
                {m.label}
                {!m.languages.includes(p.language) ? " (language not supported)" : ""}
              </option>
            ))}
          </select>
          {model && <p className="mt-1 text-[11px] text-zinc-500">{model.description}</p>}
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-studio-border bg-black/20 p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="label">Voice controls</span>
          <button
            type="button"
            className="btn-ghost px-2 py-1 text-xs"
            onClick={() => p.onSettingsChange(DEFAULT_SETTINGS)}
            disabled={p.disabled}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Slider
            id="stability"
            label="Stability"
            hint="Lower is more expressive; higher is more consistent."
            {...SETTING_RANGES.stability}
            step={model?.discreteStability ? 0.5 : SETTING_RANGES.stability.step}
            value={p.settings.stability}
            onChange={(v) => p.onSettingsChange({ ...p.settings, stability: v })}
            format={(v) => `${Math.round(v * 100)}%`}
            leftLabel="Expressive"
            rightLabel="Stable"
            disabled={p.disabled || fixedSettings}
          />
          <Slider
            id="similarity"
            label="Similarity"
            hint="How closely to match the reference voice."
            {...SETTING_RANGES.similarity}
            value={p.settings.similarity}
            onChange={(v) => p.onSettingsChange({ ...p.settings, similarity: v })}
            format={(v) => `${Math.round(v * 100)}%`}
            leftLabel="Low"
            rightLabel="High"
            disabled={p.disabled || fixedSettings}
          />
          <Slider
            id="speed"
            label="Speed"
            hint="Speaking rate."
            {...SETTING_RANGES.speed}
            value={p.settings.speed}
            onChange={(v) => p.onSettingsChange({ ...p.settings, speed: v })}
            format={(v) => `${v.toFixed(2)}×`}
            leftLabel="Slower"
            rightLabel="Faster"
            disabled={p.disabled || fixedSettings || (model ? !model.supportsSpeed : false)}
          />
        </div>
        {fixedSettings ? (
          <p className="mt-3 text-[11px] text-zinc-500">Free voices use fixed settings. The sliders work with an ElevenLabs key.</p>
        ) : model && !model.supportsSpeed && (
          <p className="mt-3 text-[11px] text-zinc-500">{model.label} ignores the speed setting.</p>
        )}
      </div>
    </section>
  );
}
