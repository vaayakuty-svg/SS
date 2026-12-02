import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { VoiceMode } from "@/lib/types";

/** Minimal shape of the Workers AI binding we use. */
export interface AiBinding {
  run(model: string, input: Record<string, unknown>, options?: { returnRawResponse?: boolean }): Promise<unknown>;
}

/** The Workers AI binding (env.AI) when running on Cloudflare, otherwise undefined. */
export function getAiBinding(): AiBinding | undefined {
  try {
    return (getCloudflareContext().env as { AI?: AiBinding }).AI;
  } catch {
    return undefined; // not running on Cloudflare (e.g. `npm run dev`)
  }
}

/**
 * Server-side configuration, read from environment variables at request time.
 * Never import this from client components (enforced by "server-only").
 */
export function getServerConfig() {
  const apiKey = (process.env.VOICE_API_KEY ?? "").trim();
  const provider = (process.env.VOICE_PROVIDER ?? "auto").trim().toLowerCase();

  const ai = getAiBinding();

  // Priority: ElevenLabs key → free Cloudflare AI voices → mock.
  let mode: VoiceMode;
  if (provider === "mock") mode = "mock";
  else if (provider === "free") mode = ai ? "free" : "mock";
  else if (apiKey) mode = "live";
  else if (provider === "elevenlabs") mode = "mock";
  else mode = ai ? "free" : "mock";

  return {
    mode,
    apiKey,
    ai,
    /** True when VOICE_PROVIDER=elevenlabs was requested but no key is present. */
    missingKeyForForcedProvider: provider === "elevenlabs" && !apiKey,
    elevenLabs: {
      baseUrl: (process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io").replace(/\/+$/, ""),
      outputFormat: process.env.ELEVENLABS_OUTPUT_FORMAT || "mp3_44100_128",
      deleteClonedVoices: (process.env.ELEVENLABS_DELETE_CLONED_VOICES ?? "true").toLowerCase() !== "false",
    },
  };
}

export type ServerConfig = ReturnType<typeof getServerConfig>;
