import "server-only";
import { getServerConfig } from "../config";
import { ElevenLabsProvider } from "./elevenlabs";
import { MockProvider } from "./mock";
import type { VoiceProvider } from "./types";

export * from "./types";

/** Pick the provider based on environment configuration. */
export function getVoiceProvider(): VoiceProvider {
  const config = getServerConfig();
  if (config.missingKeyForForcedProvider) {
    console.warn("[voice] VOICE_PROVIDER=elevenlabs but VOICE_API_KEY is empty — falling back to mock mode.");
  }
  return config.mode === "live" ? new ElevenLabsProvider(config) : new MockProvider();
}
