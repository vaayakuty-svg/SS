import { errorResponse, audioResponse } from "@/lib/server/http";
import { getVoiceProvider, ProviderError } from "@/lib/server/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/voices/preview?id=<sampleId> → short audio preview of a built-in voice. */
export async function GET(req: Request) {
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (!id) throw new ProviderError("Missing voice id.", 400, "bad_request");
    const provider = getVoiceProvider();
    const result = await provider.previewSample(id);
    return audioResponse(result.audio, result.mimeType, { "X-Voice-Mode": provider.mode });
  } catch (err) {
    return errorResponse(err);
  }
}
