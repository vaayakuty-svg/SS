# മിനി കേരളം
A miniature 3D Kerala where friends fight timed matches, drive and walk together. Live: https://mini-kerala.looku.workers.dev

- `public/index.html`: the page (three.js scene, walking, controls, names)
- `public/world.jstxt` (served as `/world.js`): the look: sky, water, ground, surface detail, shade, wind, grass, day/dusk/night
- `public/person.glb.gz`: the walking person
- `public/cars.jstxt` (served as `/cars.js`): the two cars, driving, seats. `public/cars.glb.gz`: their models, made by `tools/cars.py`
- `public/roads.jstxt` (served as `/roads.js`): hills and centre lines of the hill road and the ring road, made by `tools/roads.py`. The page shapes the ground and draws the asphalt from it. `kerala.glb.gz`, `ground.bin` and `solid.bin` were built for these same roads, so they must be rebuilt when the roads move.
- `public/solid.bin`: one bit per ground cell, things a car cannot pass (trees, people, poles)
- `public/moves.jstxt` (served as `/moves.js`): how people move: walking, running, aiming, flying, falling, and the swing of the mundu
- `public/person.glb.gz`: the person, jointed at hips, knees, ankles, spine, neck, shoulders and elbows, made by `tools/person.py`
- `public/*.png.bin`, `public/shot.jpg.bin`: icons (made by `tools/icon.js`) and picture for installing the page as an app; manifest and service worker are in `src/worker.js`
- `public/arena.jstxt` (served as `/arena.js`): the match on screen: guns, jet packs, bombs, things to pick up, effects, sounds
- `public/roof.bin`: roof height (int16, mm) of every wall cell of `ground.bin`, in order; players can land on roofs
- `src/bots.js`: computer players and the floor/line-of-sight map. `src/spots.json`: places where players appear, made by `tools/spots.js`
- `src/worker.js`: Cloudflare Worker plus one Durable Object that relays positions over WebSocket. It also decides who sits in which car. Only the two parking places are stored. At most 24 people at once.
- `public/kerala.glb.gz`: the model. `public/ground.bin`: 400x400 walkable-height map (int16, mm).

Four ways in: create a room (4-digit code, up to 10 players, kept for ten minutes after the last one leaves), join with a code (`/?room=1234` fills it in), play alone against three computer players, or walk freely in the open world. Matches last 2, 3 or 5 minutes. The server decides hits, health and points; a running match is kept in memory only, so a deploy ends it.

After changing a file, raise `VERSION` in `src/worker.js` and every `?v=` in `index.html` together.
Open with `?q=0`, `?q=1` or `?q=2` to force a quality level.

Deploy: `npx wrangler deploy`
