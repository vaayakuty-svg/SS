# Wodraq iron holder: website and reel

- `site/`: static website. No build step; upload the folder to any host. Needs internet for three.js (jsDelivr).
  - `scene.js`: the 3D model, lights, particles, and wood finishes (`FINISHES`)
  - `app.js`: scroll timeline, captions, intro, finish picker
  - `index.html`: all the text. **The measurements in the `specs` section are samples; replace them.**
- `reel/`: 1080x1920 reel made from the same model.
  - `node render.js frames 0 960` renders frames, `python3 soundtrack.py track.wav` makes the audio (needs numpy), then
    `ffmpeg -framerate 30 -i frames/%04d.jpg -i track.wav -c:v libx264 -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest wodraq-reel.mp4`

## Cloudflare

Live at https://wodraq.looku.workers.dev. After changing `site/`, run `cd wodraq && npx wrangler deploy`.

Preview locally: `npx serve wodraq` and open `/site/`.
