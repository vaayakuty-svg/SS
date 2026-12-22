#!/bin/sh
# Publishes site/ to https://wodraq.pages.dev
# Needs CLOUDFLARE_API_TOKEN (Pages: Edit) and CLOUDFLARE_ACCOUNT_ID.
set -e
cd "$(dirname "$0")"
node build-worker.mjs
curl -sS --fail-with-body -X POST "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/wodraq/deployments" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -F 'manifest={}' -F 'branch=main' \
  -F '_worker.js=@dist/worker.mjs;type=application/javascript+module;filename=_worker.js' >/dev/null
echo "Deployed: https://wodraq.pages.dev"
