/**
 * Static catalog: languages, models, built-in sample voices and limits.
 * Imported by both the client (to render selectors) and the server (to validate).
 */
import type { VoiceSettings } from "./types";

export const LIMITS = {
  /** Max characters per generation. Longer texts are split into chunks server-side. */
  maxTextChars: 10000,
  /** Max reference audio upload size. */
  maxUploadBytes: 10 * 1024 * 1024,
  /** Recording limits (seconds). ElevenLabs recommends 1–2 min of clean speech. */
  maxRecordSeconds: 120,
  minRecommendedSeconds: 10,
} as const;

export const ACCEPTED_AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a", ".webm", ".ogg"] as const;
export const ACCEPTED_AUDIO_MIME = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/aac",
  "audio/webm",
  "audio/ogg",
] as const;

export interface Language {
  code: string; // ISO 639-1
  label: string;
  native?: string;
  sample: string; // example prompt shown in the UI
}

export const LANGUAGES: Language[] = [
  { code: "en", label: "English", sample: "Hello! This is a quick test of my cloned voice. How does it sound?" },
  {
    code: "ml",
    label: "Malayalam",
    native: "മലയാളം",
    sample: "നമസ്കാരം! ഇത് എന്റെ ശബ്ദത്തിന്റെ ഒരു ചെറിയ പരീക്ഷണമാണ്. എങ്ങനെയുണ്ട്?",
  },
  { code: "hi", label: "Hindi", native: "हिन्दी", sample: "नमस्ते! यह मेरी आवाज़ का एक छोटा सा परीक्षण है।" },
  { code: "ta", label: "Tamil", native: "தமிழ்", sample: "வணக்கம்! இது என் குரலின் ஒரு சிறிய சோதனை." },
  { code: "ar", label: "Arabic", native: "العربية", sample: "مرحبا! هذا اختبار سريع لصوتي." },
  { code: "es", label: "Spanish", native: "Español", sample: "¡Hola! Esta es una prueba rápida de mi voz clonada." },
  { code: "fr", label: "French", native: "Français", sample: "Bonjour ! Ceci est un petit test de ma voix clonée." },
  { code: "de", label: "German", native: "Deutsch", sample: "Hallo! Das ist ein kurzer Test meiner geklonten Stimme." },
  { code: "ja", label: "Japanese", native: "日本語", sample: "こんにちは！これは私のクローン音声の簡単なテストです。" },
];

export interface Model {
  id: string; // ElevenLabs model_id, or our own id for Cloudflare
  /** Which backend runs this model. */
  provider: "elevenlabs" | "cloudflare";
  label: string;
  description: string;
  /** Language codes this model can speak. */
  languages: string[];
  /** Whether the API accepts an explicit `language_code` for this model. */
  supportsLanguageCode: boolean;
  /** Whether `voice_settings.speed` is honoured. */
  supportsSpeed: boolean;
  /** v3 only accepts discrete stability values (0, 0.5, 1). */
  discreteStability: boolean;
}

const COMMON = ["en", "hi", "ta", "ar", "es", "fr", "de", "ja"];

export const MODELS: Model[] = [
  {
    id: "eleven_multilingual_v2",
    provider: "elevenlabs",
    label: "Multilingual v2",
    description: "Most stable & lifelike, 29 languages",
    languages: COMMON,
    supportsLanguageCode: false,
    supportsSpeed: true,
    discreteStability: false,
  },
  {
    id: "eleven_v3",
    provider: "elevenlabs",
    label: "Eleven v3",
    description: "Most expressive, 70+ languages incl. Malayalam",
    languages: LANGUAGES.map((l) => l.code),
    supportsLanguageCode: true,
    supportsSpeed: false,
    discreteStability: true,
  },
  {
    id: "eleven_flash_v2_5",
    provider: "elevenlabs",
    label: "Flash v2.5",
    description: "Ultra-low latency, 32 languages",
    languages: COMMON,
    supportsLanguageCode: true,
    supportsSpeed: true,
    discreteStability: false,
  },
  {
    // Free mode: Deepgram Aura-2 running on Cloudflare Workers AI (no API key needed).
    id: "cf_aura_2",
    provider: "cloudflare",
    label: "Aura-2 (free)",
    description: "Real voices via Cloudflare Workers AI · English & Spanish · no cloning",
    languages: ["en", "es"],
    supportsLanguageCode: false,
    supportsSpeed: false,
    discreteStability: false,
  },
];

/** Models offered in a given mode (free mode only has the Cloudflare model). */
export const modelsForMode = (mode: "live" | "free" | "mock") =>
  MODELS.filter((m) => (mode === "free" ? m.provider === "cloudflare" : m.provider === "elevenlabs"));

/**
 * Built-in sample voices. These map to ElevenLabs *default* (premade) voices, so
 * they work instantly on any account without cloning. In mock mode the
 * `mockPitchHz` value shapes the synthetic output instead.
 * If a voice ID is ever retired, replace it with one from GET /v1/voices.
 */
export interface SampleVoice {
  id: string;
  name: string;
  description: string;
  elevenLabsVoiceId: string;
  /** Deepgram Aura-2 English speaker used in free mode. */
  auraSpeaker: string;
  mockPitchHz: number;
  gradient: string; // Tailwind classes for the avatar
}

export const SAMPLE_VOICES: SampleVoice[] = [
  {
    id: "sarah",
    name: "Sarah",
    description: "Warm, confident · female",
    elevenLabsVoiceId: "EXAVITQu4vr4xnSDxMaL",
    auraSpeaker: "asteria",
    mockPitchHz: 205,
    gradient: "from-pink-500 to-violet-500",
  },
  {
    id: "george",
    name: "George",
    description: "Mature storyteller · male",
    elevenLabsVoiceId: "JBFqnCBsd6RMkjVDRZzb",
    auraSpeaker: "zeus",
    mockPitchHz: 105,
    gradient: "from-amber-500 to-orange-600",
  },
  {
    id: "charlotte",
    name: "Charlotte",
    description: "Calm, polished · female",
    elevenLabsVoiceId: "XB0fDUnXU5powFXDhCwa",
    auraSpeaker: "athena",
    mockPitchHz: 190,
    gradient: "from-cyan-400 to-blue-600",
  },
  {
    id: "brian",
    name: "Brian",
    description: "Deep narrator · male",
    elevenLabsVoiceId: "nPczCjzI2devNBz1zQrb",
    auraSpeaker: "orion",
    mockPitchHz: 95,
    gradient: "from-emerald-400 to-teal-600",
  },
];

export const DEFAULT_SETTINGS: VoiceSettings = { stability: 0.5, similarity: 0.75, speed: 1.0 };

export const SETTING_RANGES = {
  stability: { min: 0, max: 1, step: 0.05 },
  similarity: { min: 0, max: 1, step: 0.05 },
  speed: { min: 0.7, max: 1.2, step: 0.05 },
} as const;

export const findModel = (id: string) => MODELS.find((m) => m.id === id);
export const findLanguage = (code: string) => LANGUAGES.find((l) => l.code === code);
export const findSample = (id: string) => SAMPLE_VOICES.find((s) => s.id === id);

/** First model that supports a language (used when the user switches language). */
export const modelsForLanguage = (code: string, mode: "live" | "free" | "mock" = "live") =>
  modelsForMode(mode).filter((m) => m.languages.includes(code));

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
