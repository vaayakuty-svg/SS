// Packs site/ into one Cloudflare Worker (dist/worker.mjs). deploy.sh runs this on every deploy.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { extname, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), site = join(here, 'site');
const type = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const files = {};
for (const f of readdirSync(site, { recursive: true })) {
  const t = type[extname(f)]; if (!t) continue;
  const b = readFileSync(join(site, f)); files['/' + f.replaceAll('\\', '/')] = [t, createHash('sha256').update(b).digest('hex').slice(0, 16), b.toString('base64')];
}
mkdirSync(join(here, 'dist'), { recursive: true });
writeFileSync(join(here, 'dist/worker.mjs'), `const F=${JSON.stringify(files)};
export default { fetch(req) {
  let p = new URL(req.url).pathname; if (p === '/') p = '/index.html';
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  const f = Object.hasOwn(F, p) && F[p]; if (!f) return new Response('Not found', { status: 404 });
  const h = { 'content-type': f[0], etag: '"' + f[1] + '"', 'cache-control': /woff2|jpeg/.test(f[0]) ? 'public, max-age=86400' : 'public, max-age=0, must-revalidate', 'x-content-type-options': 'nosniff' };
  if ((req.headers.get('if-none-match') || '').includes(f[1])) return new Response(null, { status: 304, headers: h });
  return new Response(req.method === 'HEAD' ? null : Uint8Array.from(atob(f[2]), c => c.charCodeAt(0)), { headers: h });
} };
`);
