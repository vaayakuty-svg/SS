// Renders frames [from, to) of the reel to JPEG. Needs Playwright and network access to jsDelivr for three.js.
// node render.js <out-dir> <from> <to> [fps=30]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const [, , out, from, to, fps = 30] = process.argv, root = path.join(__dirname, '..');
const type = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2' };
(async () => {
  const srv = http.createServer((q, a) => { const f = path.join(root, q.url.split('?')[0]); if (!fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': type[path.extname(f)] || 'text/plain' }); a.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  if (process.env.THREE_DIR) await p.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', r => r.fulfill({ path: path.join(process.env.THREE_DIR, r.request().url().split('three@0.180.0/')[1]), contentType: 'text/javascript' }));
  await p.goto(`http://localhost:${srv.address().port}/reel/reel.html`); await p.waitForFunction('window.ok');
  for (let i = +from; i < +to; i++) { const f = path.join(out, String(i).padStart(4, '0') + '.jpg'); if (fs.existsSync(f)) continue; await p.evaluate(t => frame(t), i / fps); await p.screenshot({ path: f + '.tmp', type: 'jpeg', quality: 94 }); fs.renameSync(f + '.tmp', f); }
  await b.close(); srv.close();
})();
