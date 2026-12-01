import { getServerConfig } from "@/lib/server/config";

export const dynamic = "force-dynamic";

/** GET /api/health → { ok, mode } — handy for checking which mode the server is in. */
export function GET() {
  const { mode } = getServerConfig();
  return Response.json({ ok: true, mode });
}
