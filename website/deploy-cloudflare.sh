#!/usr/bin/env bash
# Puts the site on Cloudflare Pages as one small worker (page + one script).
# Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, plus node and curl.
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="${1:-gripco}"; TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
npx -y esbuild@0.25.0 src/main.js --bundle --minify --format=esm --target=es2022 --log-level=warning --outfile="$TMP/app.js" \
  --alias:three=./vendor/three.module.min.js --alias:three/utils=./vendor/BufferGeometryUtils.js --alias:three/orbit=./vendor/OrbitControls.js
node - "$TMP" <<'JS'
const fs = require('fs'), dir = process.argv[2], app = fs.readFileSync(dir + '/app.js', 'utf8');
const name = '/app.' + require('crypto').createHash('sha256').update(app).digest('hex').slice(0, 10) + '.js';
const html = fs.readFileSync('index.html', 'utf8').replace(/<script type="importmap">.*?<\/script>\n/s, '').replace('./src/main.js', name);
fs.writeFileSync(dir + '/_worker.js', `const APP=${JSON.stringify(app)};const HTML=${JSON.stringify(html)};
export default{fetch(req){const p=new URL(req.url).pathname,send=(b,t,c,s=200)=>new Response(req.method==='HEAD'?null:b,{status:s,headers:{'content-type':t,'cache-control':c,'x-content-type-options':'nosniff'}});
if(req.method!=='GET'&&req.method!=='HEAD')return send('Method not allowed','text/plain','no-store',405);
if(p===${JSON.stringify(name)})return send(APP,'text/javascript; charset=utf-8','public, max-age=31536000, immutable');
if(p==='/'||p==='/index.html')return send(HTML,'text/html; charset=utf-8','public, max-age=300');
return send('Not found','text/plain','no-store',404)}};`);
JS
[ -n "${DRY:-}" ] && { cp "$TMP/_worker.js" "$DRY"; exit; }
curl -sS --fail-with-body -X POST "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/$PROJECT/deployments" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -F 'manifest={}' -F branch=main -F "_worker.js=@$TMP/_worker.js;type=application/javascript"
