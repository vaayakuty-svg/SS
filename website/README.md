# Gripco website

Interactive 3D site for the shop: orbit the model, open the roof, step inside each area, move from day to night, and prepare a booking for WhatsApp. Malayalam and English.

- **Shop details:** `src/config.js` (WhatsApp, phone, address, hours, map). Empty fields stay hidden.
- **Wording:** `src/text.js`
- **3D model:** `src/scene.js` (building), `src/car.js`, `src/sky.js` (time of day)

No build step. Run locally with `python3 -m http.server` in this folder, then open http://localhost:8000. To put it online, upload this folder to any static host.

Three.js r180 is included in `vendor/` (MIT licence).

## Live site

https://gripco.pages.dev (Cloudflare Pages). After a change, run `./deploy-cloudflare.sh` to update it.
