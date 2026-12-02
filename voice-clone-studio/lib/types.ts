/**
 * Types shared between the browser and the server.
 */

/**
 * "live" = ElevenLabs key configured (cloning + all languages).
 * "free" = no key, but Cloudflare Workers AI is available (real speech, built-in voices only).
 * "mock" = neither; synthetic test audio so the UI can be tried.
 */
export type VoiceMode = "live" | "free" | "mock";

/** User-adjustable synthesis controls (all normalised; see lib/catalog.ts for ranges). */
export interface VoiceSettings {
  /** 0–1. Lower = more expressive/variable, higher = more consistent. */
  stability: number;
  /** 0–1. How closely the output should match the reference voice. */
  similarity: number;
  /** 0.7–1.2. Speaking rate multiplier. */
  speed: number;
}

/** Where the voice for a generation comes from. */
export type ReferenceVoice =
  | { kind: "upload"; file: File; url: string; name: string; durationSec?: number }
  | { kind: "recording"; blob: Blob; url: string; name: string; durationSec: number }
  | { kind: "sample"; sampleId: string; name: string };

/** A finished generation kept in session history. */
export interface HistoryItem {
  id: string;
  createdAt: number;
  text: string;
  voiceName: string;
  languageCode: string;
  languageLabel: string;
  modelId: string;
  modelLabel: string;
  settings: VoiceSettings;
  mode: VoiceMode;
  /** Object URL pointing at the generated audio blob. */
  url: string;
  mimeType: string;
  sizeBytes: number;
}

/** Error payload returned by the API routes. */
export interface ApiErrorBody {
  error: string;
  code: string;
}
