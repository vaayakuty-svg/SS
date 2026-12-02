"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_SETTINGS, LIMITS, findLanguage, findModel, modelsForLanguage, modelsForMode } from "@/lib/catalog";
import type { HistoryItem, ReferenceVoice, VoiceMode, VoiceSettings } from "@/lib/types";
import { useGenerate } from "@/hooks/useGenerate";
import ConsentNotice from "./ConsentNotice";
import GenerateBar from "./GenerateBar";
import Header from "./Header";
import OutputPanel from "./OutputPanel";
import PromptPanel from "./PromptPanel";
import ReferenceVoicePanel from "./ReferenceVoicePanel";

/**
 * Top-level client component. Owns all studio state and wires the panels together.
 */
export default function Studio({ mode }: { mode: VoiceMode }) {
  const [reference, setReference] = useState<ReferenceVoice | null>(null);
  const [consent, setConsent] = useState(false);
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("en");
  const [modelId, setModelId] = useState(modelsForMode(mode)[0].id);
  const [settings, setSettings] = useState<VoiceSettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const { generate, cancel, stage, progress, error, setError, busy } = useGenerate();

  // Switching language auto-selects a compatible model (e.g. Malayalam → Eleven v3).
  const changeLanguage = (code: string) => {
    setLanguage(code);
    if (!findModel(modelId)?.languages.includes(code)) setModelId(modelsForLanguage(code, mode)[0]?.id ?? modelsForMode(mode)[0].id);
  };

  // A new uploaded/recorded voice needs fresh consent.
  const changeReference = (ref: ReferenceVoice | null) => {
    const sameAudio = ref && ref.kind !== "sample" && reference && reference.kind !== "sample" && ref.url === reference.url;
    if (!sameAudio) setConsent(false);
    setReference(ref);
  };

  const charCount = [...text.trim()].length;
  const disabledReason = !reference
    ? "Choose a reference voice first."
    : mode === "free" && reference.kind !== "sample"
      ? "Free mode can't clone your own voice. Pick a sample voice, or add an ElevenLabs key."
    : !findModel(modelId)?.languages.includes(language)
      ? mode === "free"
        ? "Free voices speak English and Spanish only. Malayalam needs an ElevenLabs key."
        : "The selected model doesn't support this language."
    : reference.kind !== "sample" && !consent
      ? "Confirm you have permission to clone this voice."
      : charCount === 0
        ? "Enter some text to speak."
        : charCount > LIMITS.maxTextChars
          ? `Text exceeds ${LIMITS.maxTextChars} characters.`
          : null;

  const onGenerate = useCallback(async () => {
    if (disabledReason || busy || !reference) return;
    const result = await generate({ text: text.trim(), modelId, language, settings, reference, consent });
    if (!result) return;
    const item: HistoryItem = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      text: text.trim(),
      voiceName: reference.name,
      languageCode: language,
      languageLabel: findLanguage(language)?.label ?? language,
      modelId,
      modelLabel: findModel(modelId)?.label ?? modelId,
      settings,
      mode: result.mode,
      url: URL.createObjectURL(result.blob),
      mimeType: result.mimeType,
      sizeBytes: result.blob.size,
    };
    setHistory((h) => [item, ...h]);
    setCurrentId(item.id);
  }, [disabledReason, busy, reference, generate, text, modelId, language, settings, consent]);

  // Ctrl/Cmd + Enter to generate.
  const onGenerateRef = useRef(onGenerate);
  onGenerateRef.current = onGenerate;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void onGenerateRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Release object URLs when the page unloads.
  const historyRef = useRef(history);
  historyRef.current = history;
  useEffect(() => () => historyRef.current.forEach((h) => URL.revokeObjectURL(h.url)), []);

  const deleteItem = (id: string) => {
    setHistory((h) => {
      const item = h.find((x) => x.id === id);
      if (item) URL.revokeObjectURL(item.url);
      return h.filter((x) => x.id !== id);
    });
    if (currentId === id) setCurrentId(null);
  };

  const clearHistory = () => {
    history.forEach((h) => URL.revokeObjectURL(h.url));
    setHistory([]);
    setCurrentId(null);
  };

  const reuse = (item: HistoryItem) => {
    setText(item.text);
    setSettings(item.settings);
    setLanguage(item.languageCode);
    setModelId(item.modelId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 sm:py-8 lg:py-10">
      <Header mode={mode} />
      <ConsentNotice />

      {mode === "free" && (
        <p className="rounded-xl border border-sky-500/20 bg-sky-500/[0.06] px-4 py-2.5 text-xs text-sky-200/90">
          Free mode: the sample voices speak for real (English &amp; Spanish) using Cloudflare Workers AI. Cloning your own
          voice and Malayalam need an ElevenLabs key (<code className="font-mono">VOICE_API_KEY</code>).
        </p>
      )}

      {mode === "mock" && (
        <p className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-2.5 text-xs text-amber-200/90">
          Running without <code className="font-mono">VOICE_API_KEY</code>: generations return synthetic test audio (not real
          speech) so you can try the full workflow. Set it in <code className="font-mono">.env.local</code> (or as a Cloudflare secret) to go live.
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <ReferenceVoicePanel mode={mode} reference={reference} onChange={changeReference} consent={consent} onConsentChange={setConsent} />
          <PromptPanel
            mode={mode}
            text={text}
            onTextChange={setText}
            language={language}
            onLanguageChange={changeLanguage}
            modelId={modelId}
            onModelChange={setModelId}
            settings={settings}
            onSettingsChange={setSettings}
            disabled={busy}
          />
          <GenerateBar
            busy={busy}
            stage={stage}
            progress={progress}
            error={error}
            disabledReason={disabledReason}
            onGenerate={onGenerate}
            onCancel={cancel}
            onDismissError={() => setError(null)}
          />
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <OutputPanel
            history={history}
            currentId={currentId}
            onSelect={setCurrentId}
            onDelete={deleteItem}
            onClear={clearHistory}
            onReuseText={reuse}
          />
        </div>
      </div>

      <footer className="pt-4 text-center text-xs text-zinc-600">
        Generated audio stays in your browser for this session only. Use responsibly.
      </footer>
    </main>
  );
}
