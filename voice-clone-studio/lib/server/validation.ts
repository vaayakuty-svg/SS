import "server-only";
import {
  ACCEPTED_AUDIO_EXTENSIONS,
  ACCEPTED_AUDIO_MIME,
  DEFAULT_SETTINGS,
  LIMITS,
  SETTING_RANGES,
  clamp,
  findModel,
  findSample,
} from "@/lib/catalog";
import { ProviderError, type GenerateInput } from "./providers/types";

const num = (v: FormDataEntryValue | null, fallback: number) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : Number.NaN;
  return Number.isFinite(n) ? n : fallback;
};

/** Parse and validate the multipart form sent by the browser. Throws ProviderError(400) on bad input. */
export async function parseGenerateRequest(form: FormData): Promise<GenerateInput> {
  const text = String(form.get("text") ?? "").trim();
  if (!text) throw new ProviderError("Please enter some text to speak.", 400, "empty_text");
  if ([...text].length > LIMITS.maxTextChars)
    throw new ProviderError(`Text is too long (max ${LIMITS.maxTextChars} characters).`, 400, "text_too_long");

  const modelId = String(form.get("modelId") ?? "");
  const model = findModel(modelId);
  if (!model) throw new ProviderError("Please choose a valid model.", 400, "invalid_model");

  const languageCode = String(form.get("language") ?? "en");
  if (!model.languages.includes(languageCode))
    throw new ProviderError(
      model.provider === "cloudflare"
        ? "Free voices speak English and Spanish only. Malayalam needs an ElevenLabs key."
        : `${model.label} does not support the selected language. Try Eleven v3.`,
      400,
      "unsupported_language",
    );

  const settings = {
    stability: clamp(num(form.get("stability"), DEFAULT_SETTINGS.stability), SETTING_RANGES.stability.min, SETTING_RANGES.stability.max),
    similarity: clamp(num(form.get("similarity"), DEFAULT_SETTINGS.similarity), SETTING_RANGES.similarity.min, SETTING_RANGES.similarity.max),
    speed: clamp(num(form.get("speed"), DEFAULT_SETTINGS.speed), SETTING_RANGES.speed.min, SETTING_RANGES.speed.max),
  };

  const sampleId = form.get("sampleId");
  if (typeof sampleId === "string" && sampleId) {
    if (!findSample(sampleId)) throw new ProviderError("Unknown sample voice.", 400, "invalid_sample");
    return { text, modelId, languageCode, settings, reference: { kind: "sample", sampleId } };
  }

  const file = form.get("referenceAudio");
  if (!file || typeof file === "string")
    throw new ProviderError("Please upload, record or pick a reference voice.", 400, "missing_reference");

  if (form.get("consent") !== "true")
    throw new ProviderError("Please confirm you have permission to clone this voice.", 400, "consent_required");

  if (file.size > LIMITS.maxUploadBytes)
    throw new ProviderError(`Reference audio is too large (max ${LIMITS.maxUploadBytes / 1024 / 1024} MB).`, 413, "file_too_large");
  if (file.size < 1024) throw new ProviderError("Reference audio is empty or too short.", 400, "file_too_small");

  const name = (file.name || "reference.wav").toLowerCase();
  const extOk = ACCEPTED_AUDIO_EXTENSIONS.some((ext) => name.endsWith(ext));
  const mimeOk = (ACCEPTED_AUDIO_MIME as readonly string[]).includes(file.type.split(";")[0]);
  if (!extOk && !mimeOk)
    throw new ProviderError("Unsupported audio format. Use MP3, WAV or M4A.", 415, "unsupported_format");

  return {
    text,
    modelId,
    languageCode,
    settings,
    reference: {
      kind: "audio",
      data: await file.arrayBuffer(),
      fileName: file.name || "reference.wav",
      mimeType: file.type || "application/octet-stream",
    },
  };
}
