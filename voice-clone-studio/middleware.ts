import { NextResponse, type NextRequest } from "next/server";

/**
 * Optional password protection (HTTP Basic Auth).
 * Set SITE_PASSWORD (e.g. as a Cloudflare secret) to require a password for
 * the whole site, so strangers can't spend your voice API credits.
 * Any username is accepted; only the password is checked.
 */
export function middleware(req: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return NextResponse.next();

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      if (safeEqual(decoded.slice(decoded.indexOf(":") + 1), password)) return NextResponse.next();
    } catch {
      /* malformed header */
    }
  }
  return new NextResponse("Password required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Voice Clone Studio", charset="UTF-8"' },
  });
}

/** Constant-time string comparison. */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const config = { matcher: ["/((?!_next/static|favicon.ico).*)"] };
