import { errorResponse, audioResponse } from "@/lib/server/http";
import { getVoiceProvider, ProviderError } from "@/lib/server/providers";
import { parseGenerateRequest } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // seconds (honoured on Vercel)

/**
 * POST /api/generate  (multipart/form-data)
 *   text, modelId, language, stability, similarity, speed
 *   + either  referenceAudio (File) & consent=true
 *   + or      sampleId (built-in voice)
 * → 200 audio/* body, or JSON { error, code } with a 4xx/5xx status.
 */
export async function POST(req: Request) {
  try {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ProviderError("Malformed request. Please try again.", 400, "bad_request");
    }

    const input = await parseGenerateRequest(form);
    const provider = getVoiceProvider();
    const result = await provider.generate(input);

    return audioResponse(result.audio, result.mimeType, { "X-Voice-Mode": provider.mode });
  } catch (err) {
    return errorResponse(err);
  }
}
