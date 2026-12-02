import "server-only";
import type { ApiErrorBody } from "@/lib/types";
import { ProviderError } from "./providers/types";

/** Convert any thrown value into a JSON error response with a user-friendly message. */
export function errorResponse(err: unknown): Response {
  if (err instanceof ProviderError) {
    return Response.json({ error: err.message, code: err.code } satisfies ApiErrorBody, { status: err.status });
  }
  console.error("[api] unexpected error", err);
  return Response.json(
    { error: "Something went wrong on our side. Please try again.", code: "internal_error" } satisfies ApiErrorBody,
    { status: 500 },
  );
}

export function audioResponse(audio: Uint8Array, mimeType: string, extra: Record<string, string> = {}): Response {
  return new Response(audio as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(audio.byteLength),
      "Cache-Control": "no-store",
      ...extra,
    },
  });
}
