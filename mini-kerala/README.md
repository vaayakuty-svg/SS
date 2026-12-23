# മിനി കേരളം
A miniature 3D Kerala that friends walk through together. Live: https://mini-kerala.looku.workers.dev

- `public/index.html`: the page (three.js scene, walking, controls, names)
- `src/worker.js`: Cloudflare Worker plus one Durable Object that relays positions over WebSocket. Nothing is stored. At most 24 people at once.
- `public/kerala.glb.gz`: the model. `public/ground.bin`: 400x400 walkable-height map (int16, mm).

Deploy: `npx wrangler deploy`
