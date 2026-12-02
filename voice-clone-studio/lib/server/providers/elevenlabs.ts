import "server-only";
import { clamp, findModel, findSample } from "@/lib/catalog";
import type { VoiceSettings } from "@/lib/types";
import type { ServerConfig } from "../config";
import { mapLimit, splitText } from "../text-chunks";
import { ProviderError, type AudioResult, type GenerateInput, type VoiceProvider } from "./types";

/**
 * Per-request character budget. ElevenLabs' own limits vary by model (v3 is the
 * smallest), so long texts are split into chunks of this size and joined.
 */
const MAX_CHARS_PER_REQUEST = 2500;
/** Low concurrency: ElevenLabs plans allow only a few simultaneous requests. */
const MAX_PARALLEL = 2;

/**
 * ElevenLabs provider.
 *
 * Flow for an uploaded/recorded reference:
 *   1. POST /v1/voices/add            → Instant Voice Clone, returns voice_id
 *   2. POST /v1/text-to-speech/{id}   → synthesised audio (MP3)
 *   3. DELETE /v1/voices/{id}         → optional clean-up so clones don't use voice slots
 *
 * Built-in sample voices skip steps 1 and 3 and use ElevenLabs' premade voices directly.
 */
export class ElevenLabsProvider implements VoiceProvider {
  readonly mode = "live" as const;

  constructor(private readonly config: ServerConfig) {}

  async generate(input: GenerateInput): Promise<AudioResult> {
    let voiceId: string;
    let temporaryVoice = false;

    if (input.reference.kind === "sample") {
      const sample = findSample(input.reference.sampleId);
      if (!sample) throw new ProviderError("Unknown sample voice.", 400, "invalid_sample");
      voiceId = sample.elevenLabsVoiceId;
    } else {
      voiceId = await this.createInstantClone(input.reference);
      temporaryVoice = true;
    }

    try {
      return await this.textToSpeech(voiceId, input);
    } finally {
      if (temporaryVoice && this.config.elevenLabs.deleteClonedVoices) {
        // Best effort: a failed clean-up must not fail the user's request.
        this.request(`/v1/voices/${encodeURIComponent(voiceId)}`, { method: "DELETE" }).catch((err) =>
          console.warn("[elevenlabs] failed to delete temporary voice", voiceId, err),
        );
      }
    }
  }

  async previewSample(sampleId: string): Promise<AudioResult> {
    const sample = findSample(sampleId);
    if (!sample) throw new ProviderError("Unknown sample voice.", 404, "invalid_sample");

    // Voice metadata includes a free, pre-rendered preview clip — no credits used.
    const res = await this.request(`/v1/voices/${sample.elevenLabsVoiceId}`, { method: "GET" });
    const voice = (await res.json()) as { preview_url?: string };
    if (!voice.preview_url) throw new ProviderError("No preview available for this voice.", 404, "no_preview");

    const audioRes = await fetch(voice.preview_url);
    if (!audioRes.ok) throw new ProviderError("Could not load the voice preview.", 502, "preview_failed");
    return {
      audio: new Uint8Array(await audioRes.arrayBuffer()),
      mimeType: audioRes.headers.get("content-type") || "audio/mpeg",
    };
  }

  // ── internals ───────────────────────────────────────────────

  private async createInstantClone(ref: Extract<GenerateInput["reference"], { kind: "audio" }>) {
    const form = new FormData();
    form.append("name", `voice-clone-studio-${Date.now()}`);
    form.append("description", "Temporary Instant Voice Clone created by Voice Clone Studio.");
    form.append("files", new Blob([ref.data], { type: ref.mimeType }), ref.fileName);

    const res = await this.request("/v1/voices/add", { method: "POST", body: form });
    const json = (await res.json()) as { voice_id?: string };
    if (!json.voice_id) throw new ProviderError("Voice cloning returned no voice ID.", 502, "clone_failed");
    return json.voice_id;
  }

  private async textToSpeech(voiceId: string, input: GenerateInput): Promise<AudioResult> {
    const model = findModel(input.modelId);
    if (!model || model.provider !== "elevenlabs") throw new ProviderError("Please choose an ElevenLabs model.", 400, "invalid_model");

    const chunks = splitText(input.text, MAX_CHARS_PER_REQUEST);
    const parts = await mapLimit(chunks, MAX_PARALLEL, (text) => this.synthesizeChunk(voiceId, text, model, input));
    if (parts.length === 1) return parts[0];
    // MP3 frames can simply be concatenated.
    const audio = new Uint8Array(parts.reduce((n, p) => n + p.audio.byteLength, 0));
    let offset = 0;
    for (const p of parts) {
      audio.set(p.audio, offset);
      offset += p.audio.byteLength;
    }
    return { audio, mimeType: parts[0].mimeType };
  }

  private async synthesizeChunk(
    voiceId: string,
    text: string,
    model: NonNullable<ReturnType<typeof findModel>>,
    input: GenerateInput,
  ): Promise<AudioResult> {
    const body: Record<string, unknown> = {
      text,
      model_id: model.id,
      voice_settings: buildVoiceSettings(input.settings, model.supportsSpeed, model.discreteStability),
    };
    if (model.supportsLanguageCode) body.language_code = input.languageCode;

    const qs = new URLSearchParams({ output_format: this.config.elevenLabs.outputFormat });
    const res = await this.request(`/v1/text-to-speech/${encodeURIComponent(voiceId)}?${qs}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify(body),
    });

    return {
      audio: new Uint8Array(await res.arrayBuffer()),
      mimeType: res.headers.get("content-type") || "audio/mpeg",
    };
  }

  /** fetch() wrapper: adds auth, a timeout, and converts failures to ProviderError. */
  private async request(path: string, init: RequestInit): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(`${this.config.elevenLabs.baseUrl}${path}`, {
        ...init,
        headers: { "xi-api-key": this.config.apiKey, ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(90_000),
        cache: "no-store",
      });
    } catch (err) {
      const timedOut = err instanceof Error && err.name === "TimeoutError";
      throw new ProviderError(
        timedOut ? "The voice service took too long to respond. Please try again." : "Could not reach the voice service.",
        timedOut ? 504 : 502,
        timedOut ? "upstream_timeout" : "upstream_unreachable",
      );
    }
    if (!res.ok) throw await toProviderError(res);
    return res;
  }
}

function buildVoiceSettings(s: VoiceSettings, supportsSpeed: boolean, discreteStability: boolean) {
  let stability = clamp(s.stability, 0, 1);
  // Eleven v3 accepts only 0.0 (Creative), 0.5 (Natural) or 1.0 (Robust).
  if (discreteStability) stability = Math.round(stability * 2) / 2;

  const settings: Record<string, number | boolean> = {
    stability,
    similarity_boost: clamp(s.similarity, 0, 1),
    use_speaker_boost: true,
  };
  if (supportsSpeed) settings.speed = clamp(s.speed, 0.7, 1.2);
  return settings;
}

/** Translate ElevenLabs error responses into friendly, actionable messages. */
async function toProviderError(res: Response): Promise<ProviderError> {
  let detailMessage = "";
  let detailStatus = "";
  try {
    const json = (await res.json()) as { detail?: unknown };
    const d = json.detail;
    if (typeof d === "string") detailMessage = d;
    else if (Array.isArray(d)) detailMessage = d.map((x) => (x as { msg?: string }).msg).filter(Boolean).join("; ");
    else if (d && typeof d === "object") {
      detailMessage = String((d as { message?: string }).message ?? "");
      detailStatus = String((d as { status?: string }).status ?? "");
    }
  } catch {
    /* non-JSON body */
  }
  console.warn("[elevenlabs] upstream error", res.status, detailStatus, detailMessage);

  // Checked before the generic 401 branch: ElevenLabs reports quota errors with HTTP 401.
  if (detailStatus === "quota_exceeded")
    return new ProviderError("Your voice API account is out of credits for this request.", 402, "quota_exceeded");
  if (res.status === 401) {
    if (detailStatus === "missing_permissions")
      return new ProviderError(
        "Your API key is missing a required permission (Text to Speech and Voices write).",
        502,
        "missing_permissions",
      );
    return new ProviderError("The voice API key is invalid. Check VOICE_API_KEY in your .env.local.", 502, "invalid_api_key");
  }
  if (detailStatus === "voice_limit_reached")
    return new ProviderError(
      "Your account has no free voice slots. Delete some cloned voices or set ELEVENLABS_DELETE_CLONED_VOICES=true.",
      409,
      "voice_limit_reached",
    );
  if (res.status === 429)
    return new ProviderError("Too many requests right now. Please wait a moment and try again.", 429, "rate_limited");
  if (res.status === 400 || res.status === 422)
    return new ProviderError(
      detailMessage ? `The voice service rejected the request: ${detailMessage}` : "The voice service rejected the request.",
      400,
      detailStatus || "upstream_validation",
    );
  if (res.status === 403)
    return new ProviderError(
      detailMessage || "Your plan does not allow this action (Instant Voice Cloning may require a paid plan).",
      403,
      detailStatus || "forbidden",
    );
  return new ProviderError("The voice service had a problem. Please try again shortly.", 502, "upstream_error");
}
