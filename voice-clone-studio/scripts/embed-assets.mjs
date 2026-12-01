/**
 * Embeds the OpenNext static assets (.open-next/assets) into a JS module so the
 * worker can serve them itself, without Workers Static Assets.
 *
 * Only needed for environments where the separate asset-upload step of
 * `wrangler deploy` is not possible. The normal path is `npm run deploy`.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, extname } from "node:path";

const root = ".open-next/assets";
const TYPES = {
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else files.push(full);
  }
};
walk(root);

const map = {};
for (const file of files) {
  const path = "/" + relative(root, file).split("\\").join("/");
  if (path === "/BUILD_ID") continue;
  const ext = extname(file);
  const type = TYPES[ext] ?? "application/octet-stream";
  const binary = !type.startsWith("text/") && !type.includes("javascript") && !type.includes("json") && !type.includes("svg");
  map[path] = binary
    ? { type, b64: readFileSync(file).toString("base64") }
    : { type, text: readFileSync(file, "utf8") };
}

writeFileSync(".open-next/embedded-assets.js", `export const ASSETS = ${JSON.stringify(map)};\n`);
console.log(`Embedded ${Object.keys(map).length} assets into .open-next/embedded-assets.js`);
