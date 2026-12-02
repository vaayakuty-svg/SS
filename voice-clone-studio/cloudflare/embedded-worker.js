/**
 * Wrapper worker: serves the embedded static assets, otherwise defers to the
 * OpenNext worker. Used by wrangler.embedded.jsonc.
 */
import openNext from "../.open-next/worker.js";
import { ASSETS } from "../.open-next/embedded-assets.js";

export * from "../.open-next/worker.js";

function serveAsset(pathname) {
  const asset = ASSETS[pathname];
  if (!asset) return null;
  const body = asset.text ?? Uint8Array.from(atob(asset.b64), (c) => c.charCodeAt(0));
  return new Response(body, {
    headers: {
      "Content-Type": asset.type,
      "Cache-Control": pathname.startsWith("/_next/static/")
        ? "public, max-age=31536000, immutable"
        : "public, max-age=0, must-revalidate",
    },
  });
}

// Stand-in for the ASSETS binding that OpenNext may call.
const assetsBinding = {
  async fetch(input) {
    const url = new URL(typeof input === "string" ? input : input.url);
    return serveAsset(url.pathname) ?? new Response("Not found", { status: 404 });
  },
};

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (request.method === "GET" || request.method === "HEAD") {
      const res = serveAsset(pathname);
      if (res) return res;
    }
    return openNext.fetch(request, { ...env, ASSETS: assetsBinding }, ctx);
  },
};
