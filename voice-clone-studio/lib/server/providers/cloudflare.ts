import "server-only";
import { findSample } from "@/lib/catalog";
import type { AiBinding } from "../config";
import { ProviderError, type AudioResult, type GenerateInput, type VoiceProvider } from "./types";

/** Deepgram Aura-2 models on Workers AI, by language. */
const AURA_MODELS: Record<string, string> = {
  en: "@cf/deepgram/aura-2-en",
  es: "@cf/deepgram/aura-2-es",
};

/**
 * Free provider: real text-to-speech through Cloudflare Workers AI (env.AI binding),
 * used when no ElevenLabs key is set. Built-in voices only — it cannot clone a voice.
 */
export class CloudflareAiProvider implements VoiceProvider {
  readonly mode = "free" as const;

  constructor(private readonly ai: AiBinding) {}

  async generate(input: GenerateInput): Promise<AudioResult> {
    if (input.reference.kind !== "sample") {
      throw new ProviderError(
        "Cloning your own voice needs an ElevenLabs key. In free mode, pick one of the sample voices.",
        400,
        "cloning_unavailable",
      );
    }
    const sample = findSample(input.reference.sampleId);
    if (!sample) throw new ProviderError("Unknown sample voice.", 400, "invalid_sample");
    return this.speak(input.text, input.languageCode, sample.auraSpeaker);
  }

  async previewSample(sampleId: string): Promise<AudioResult> {
    const sample = findSample(sampleId);
    if (!sample) throw new ProviderError("Unknown sample voice.", 404, "invalid_sample");
    return this.speak(`Hi, I'm ${sample.name}. This is how I sound.`, "en", sample.auraSpeaker);
  }

  private async speak(text: string, language: string, speaker: string): Promise<AudioResult> {
    const model = AURA_MODELS[language];
    if (!model)
      throw new ProviderError("Free voices speak English and Spanish only. Malayalam needs an ElevenLabs key.", 400, "unsupported_language");

    // English voices are chosen per sample; the Spanish model uses its default voice.
    const params: Record<string, unknown> = { text, encoding: "mp3" };
    if (language === "en") params.speaker = speaker;

    let result: unknown;
    try {
      result = await this.ai.run(model, params, { returnRawResponse: true });
    } catch (err) {
      console.error("[workers-ai] run failed", err);
      throw mapAiError(err);
    }

    // With returnRawResponse the binding gives back a Response; handle a bare stream too.
    const res = result instanceof Response ? result : new Response(result as BodyInit);
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[workers-ai] error response", res.status, body.slice(0, 300));
      throw mapAiError(new Error(body || `HTTP ${res.status}`));
    }
    const audio = new Uint8Array(await res.arrayBuffer());
    if (audio.byteLength < 100) throw new ProviderError("The free voice service returned no audio. Please try again.", 502, "empty_audio");
    return { audio, mimeType: "audio/mpeg" };
  }
}

function mapAiError(err: unknown): ProviderError {
  const msg = err instanceof Error ? err.message : String(err);
  if (/limit|quota|neurons|429|capacity/i.test(msg))
    return new ProviderError("Today's free voice allowance is used up or busy. Please try again later.", 429, "ai_limit");
  return new ProviderError("The free voice service had a problem. Please try again.", 502, "ai_error");
}
