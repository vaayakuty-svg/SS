import "server-only";
import { findSample } from "@/lib/catalog";
import type { AiBinding } from "../config";
import { ProviderError, type AudioResult, type GenerateInput, type VoiceProvider } from "./types";

/**
 * Aura-2 rejects requests over 2,000 characters, and its response time grows with
 * text length (~5 s per 100 chars). Small sentence-aligned chunks voiced in parallel
 * keep long texts fast.
 */
const MAX_CHARS_PER_REQUEST = 300;
const MAX_PARALLEL = 8;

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

  /** Long text is split at sentence boundaries, voiced piece by piece, and the MP3s are joined. */
  private async speak(text: string, language: string, speaker: string): Promise<AudioResult> {
    const chunks = splitText(text, MAX_CHARS_PER_REQUEST);
    const parts = await mapLimit(chunks, MAX_PARALLEL, (chunk) => this.speakChunk(chunk, language, speaker));
    const total = parts.reduce((n, p) => n + p.byteLength, 0);
    const audio = new Uint8Array(total);
    let offset = 0;
    for (const p of parts) {
      audio.set(p, offset); // MP3 frames can simply be concatenated
      offset += p.byteLength;
    }
    return { audio, mimeType: "audio/mpeg" };
  }

  private async speakChunk(text: string, language: string, speaker: string): Promise<Uint8Array> {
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
    return audio;
  }
}

/** Like Promise.all over `items`, but with at most `limit` calls running at once. Keeps order. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Split text into chunks of at most `max` characters, preferring sentence, then word boundaries. */
export function splitText(text: string, max: number): string[] {
  const sentences = text.match(/[^.!?।\n]+[.!?।]*[\s]*|\n+/gu) ?? [text];
  const chunks: string[] = [];
  let current = "";
  const push = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };
  for (const sentence of sentences) {
    if ((current + sentence).length <= max) {
      current += sentence;
      continue;
    }
    push();
    if (sentence.length <= max) {
      current = sentence;
      continue;
    }
    // A single very long sentence: fall back to word boundaries, then hard cuts.
    for (const word of sentence.split(/(\s+)/)) {
      if ((current + word).length > max) push();
      if (word.length > max) {
        for (let i = 0; i < word.length; i += max) chunks.push(word.slice(i, i + max));
      } else current += word;
    }
  }
  push();
  return chunks.length ? chunks : [text.slice(0, max)];
}

function mapAiError(err: unknown): ProviderError {
  const msg = err instanceof Error ? err.message : String(err);
  if (/character limit|too long|413/i.test(msg))
    return new ProviderError("That text is too long for the free voice. Try a shorter text.", 413, "text_too_long");
  if (/quota|neurons|daily|429|capacity|rate limit/i.test(msg))
    return new ProviderError("Today's free voice allowance is used up or busy. Please try again later.", 429, "ai_limit");
  return new ProviderError("The free voice service had a problem. Please try again.", 502, "ai_error");
}
