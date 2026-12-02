# 🎙️ Voice Clone Studio

A modern, dark-mode studio for **instant voice cloning** and **multilingual text-to-speech** (English, Malayalam, Hindi, Tamil and more), built with Next.js 15 (App Router), TypeScript and Tailwind CSS.

- **Reference voice:** upload MP3/WAV/M4A, record in the browser (live timer, level meter, preview), or pick a built-in sample voice
- **Prompt box:** character counter, language and model selectors, and stability, similarity and speed sliders
- **Generation:** a server API route calls **ElevenLabs Instant Voice Cloning + TTS**, showing upload and processing progress, a cancel button and friendly error messages
- **Output:** a custom waveform player, a **Download Audio** button and session history (replay, download, reuse, delete)
- **Free mode (Cloudflare):** with no API key, the sample voices speak for real (English & Spanish) through Deepgram Aura-2 on Cloudflare Workers AI. There is no cloning in this mode. On the Workers Free plan, the daily 10,000-neuron allowance covers roughly 3,500 characters of speech per day (resets at 00:00 UTC). Workers Paid lifts this (about $0.03 per 1,000 characters).
- **Mock mode:** with neither a key nor Cloudflare AI (e.g. `npm run dev`), the full UI still works with synthetic test audio
- **Consent:** an ethics notice, plus a required permission checkbox before cloning an uploaded or recorded voice

> ⚠️ Only clone voices you have explicit permission to use.

---

## Quick start

```bash
cd voice-clone-studio
npm install
cp .env.example .env.local      # optionally add VOICE_API_KEY
npm run dev                     # http://localhost:3000
```

Production: `npm run build && npm start`. Requires **Node.js 18.17+**.

> Microphone recording needs a secure context: `http://localhost` or HTTPS.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VOICE_API_KEY` | *(empty)* | ElevenLabs API key. **Empty means mock mode.** It needs the *Text to Speech* and *Voices (write)* permissions. |
| `VOICE_PROVIDER` | `auto` | `auto` picks ElevenLabs when a key is set, otherwise free Cloudflare AI voices when available, otherwise mock. `free` forces Cloudflare voices. `mock` forces mock mode. `elevenlabs` requires a key. |
| `ELEVENLABS_DELETE_CLONED_VOICES` | `true` | Deletes the temporary clone after each generation, so it doesn't use a voice slot. |
| `ELEVENLABS_BASE_URL` | `https://api.elevenlabs.io` | Overrides the API host, e.g. for a data-residency region. |
| `ELEVENLABS_OUTPUT_FORMAT` | `mp3_44100_128` | Output format requested from ElevenLabs. |
| `SITE_PASSWORD` | *(empty)* | If set, the whole site asks for this password (any username). Recommended for a public deployment with a real key. |

The key is only read on the server. It never reaches the browser. The header badge shows **Live** or **Mock**, and `GET /api/health` returns the current mode.

> Instant Voice Cloning requires a paid ElevenLabs plan. Built-in sample voices work on any plan.

## How it works

```
Browser                                   Next.js server                     ElevenLabs
───────                                   ──────────────                     ──────────
upload / record (→ 24 kHz mono WAV)
POST /api/generate (multipart) ───────▶  validate (text, model, language,
  XHR upload progress                     size, type, consent)
                                          provider.generate()
                                            ├─ POST /v1/voices/add ───────▶  instant clone → voice_id
                                            ├─ POST /v1/text-to-speech/{id} ▶ MP3
                                            └─ DELETE /v1/voices/{id} ────▶  cleanup
◀──────────── audio bytes (X-Voice-Mode) ─┘
blob URL → waveform player, download, history
```

Sample voices use ElevenLabs default voices directly, so they skip the cloning step. Sample previews use each voice's free `preview_url`.

### Models and languages

| Model | Languages | Notes |
|---|---|---|
| `eleven_multilingual_v2` | EN, HI, TA, AR, ES, FR, DE, JA | Most stable |
| `eleven_v3` | All, **including Malayalam** | Most expressive. Stability snaps to 0, 0.5 or 1. Speed is ignored. |
| `eleven_flash_v2_5` | EN, HI, TA, AR, ES, FR, DE, JA | Lowest latency |

When you pick a language, the app automatically switches to a model that supports it. Picking Malayalam selects Eleven v3. You can edit languages and models in `lib/catalog.ts`.

## Project structure

```
voice-clone-studio/
├── app/
│   ├── layout.tsx, page.tsx, globals.css
│   └── api/
│       ├── generate/route.ts         # POST: reference + text → audio
│       ├── voices/preview/route.ts   # GET: sample voice preview
│       └── health/route.ts           # GET: { ok, mode }
├── components/
│   ├── Studio.tsx                    # top-level state and wiring
│   ├── ReferenceVoicePanel.tsx       # Upload / Record / Samples tabs
│   ├── FileDropzone.tsx, VoiceRecorder.tsx, SampleVoices.tsx
│   ├── PromptPanel.tsx, Slider.tsx   # text, language, model, voice controls
│   ├── GenerateBar.tsx               # button, progress, errors
│   ├── OutputPanel.tsx               # result and session history
│   ├── AudioPlayer.tsx               # custom waveform player and download
│   └── Header.tsx, ConsentNotice.tsx
├── hooks/
│   ├── useRecorder.ts                # MediaRecorder, timer, level meter, WAV
│   └── useGenerate.ts                # XHR with progress stages and cancel
├── lib/
│   ├── catalog.ts                    # languages, models, sample voices, limits
│   ├── types.ts, wav.ts
│   ├── client/audio.ts               # decode/resample, waveform peaks, formatting
│   └── server/
│       ├── config.ts, validation.ts, http.ts, mock-synth.ts
│       └── providers/                # VoiceProvider interface
│           ├── elevenlabs.ts
│           ├── mock.ts
│           └── index.ts              # picks a provider from env
├── .env.example
└── package.json
```

### Adding another provider

To add another provider, for example a self-hosted XTTS or F5-TTS server:

1. Implement `VoiceProvider` (`generate` and `previewSample`) in `lib/server/providers/`.
2. Throw `ProviderError(message, status, code)` for errors that should be shown to the user.
3. Return the new provider from `getVoiceProvider()`.

## Deploying to Cloudflare Workers

The app runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare).

```bash
npx wrangler login                      # once
npx wrangler secret put VOICE_API_KEY   # optional; without it the site runs in mock mode
npx wrangler secret put SITE_PASSWORD   # optional; password-protects the site
npm run deploy                          # build + deploy (wrangler.jsonc)
```

`npm run deploy:embedded` is an alternative that bundles the static files (about 1 MB) into the worker itself (`wrangler.embedded.jsonc` + `cloudflare/embedded-worker.js`). Use it only where Wrangler's separate static-asset upload step isn't possible. `npm run preview` runs the worker locally in Cloudflare's runtime.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript checks |
| `npm run preview` / `npm run deploy` | Cloudflare local preview / deploy |

## Notes and limits

- Text is capped at 10,000 characters. Long texts are split at sentence boundaries into chunks (300 chars for free voices, 2,500 for ElevenLabs), voiced in parallel and joined into one MP3. Uploads are capped at 10 MB. Recordings are capped at 2 minutes.
- For good clones, use 30 s – 2 min of clean, single-speaker speech with no music.
- History is kept in memory for the current tab only. Refreshing the page clears it.
- On Vercel, `/api/generate` sets `maxDuration = 60`. Long texts on slow plans may need a higher limit.
- On Cloudflare, the free Workers plan's CPU limit is enough for live mode, where ElevenLabs does the work. Mock-mode synthesis of very long texts may need the paid plan.
