# മിനി കേരളം
A miniature 3D Kerala that friends walk through together. Live: https://mini-kerala.looku.workers.dev

- `public/index.html`: the page (three.js scene, walking, controls, names)
- `public/world.jstxt` (served as `/world.js`): the look: sky, water, ground, surface detail, shade, wind, grass, day/dusk/night
- `public/person.glb.gz`: the walking person
- `public/cars.jstxt` (served as `/cars.js`): the two cars, driving, seats. `public/cars.glb.gz`: their models, made by `tools/cars.py`
- `public/roads.jstxt` (served as `/roads.js`): hills and centre lines of the hill road and the ring road, made by `tools/roads.py`. The page shapes the ground and draws the asphalt from it. `kerala.glb.gz`, `ground.bin` and `solid.bin` were built for these same roads, so they must be rebuilt when the roads move.
- `public/solid.bin`: one bit per ground cell, things a car cannot pass (trees, people, poles)
- `src/worker.js`: Cloudflare Worker plus one Durable Object that relays positions over WebSocket. It also decides who sits in which car. Only the two parking places are stored. At most 24 people at once.
- `public/kerala.glb.gz`: the model. `public/ground.bin`: 400x400 walkable-height map (int16, mm).

After changing a file, raise `VERSION` in `src/worker.js` and every `?v=` in `index.html` together.
Open with `?q=0`, `?q=1` or `?q=2` to force a quality level.

Deploy: `npx wrangler deploy`
