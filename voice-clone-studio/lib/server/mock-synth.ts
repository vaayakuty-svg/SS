import "server-only";

/**
 * Synthesises a deterministic, "speech-like" signal (voiced syllables with simple
 * vowel formants and a natural pitch contour). It is NOT real speech — it exists
 * so the whole UI (players, waveform, download, history) can be tested with no
 * API key. Rhythm follows the input text; pitch follows the selected voice.
 */
export interface MockSynthOptions {
  basePitchHz: number;
  speed: number; // 0.7–1.2
  stability: number; // 0–1, lower = more pitch variation
  seed: number;
  sampleRate?: number;
  maxSeconds?: number;
}

// Approximate F1/F2 formants for a handful of vowels (Hz).
const VOWELS: Array<[number, number]> = [
  [730, 1090], // a
  [270, 2290], // i
  [530, 1840], // e
  [300, 870], // u
  [570, 840], // o
];

export function synthesizeSpeechLike(text: string, opts: MockSynthOptions): { samples: Float32Array; sampleRate: number } {
  const sampleRate = opts.sampleRate ?? 22050;
  const maxSamples = Math.floor((opts.maxSeconds ?? 45) * sampleRate);
  const rand = mulberry32(opts.seed);
  const speed = Math.max(0.5, opts.speed);
  const jitter = 0.04 + (1 - opts.stability) * 0.14;

  // Plan: a list of syllables and pauses derived from the text.
  type Seg = { type: "syl"; dur: number; vowel: [number, number]; pitch: number } | { type: "pause"; dur: number };
  const plan: Seg[] = [];
  const tokens = text.split(/(\s+|[.,!?;:।|]+)/u).filter((t) => t.length > 0);
  let sentencePos = 0;

  for (const tok of tokens) {
    if (/^\s+$/u.test(tok)) {
      plan.push({ type: "pause", dur: 0.07 / speed });
      continue;
    }
    if (/^[.,!?;:।|]+$/u.test(tok)) {
      const strong = /[.!?।|]/u.test(tok);
      plan.push({ type: "pause", dur: (strong ? 0.38 : 0.18) / speed });
      if (strong) sentencePos = 0;
      continue;
    }
    const letters = [...tok].filter((ch) => /[\p{L}\p{N}]/u.test(ch)).length;
    const syllables = Math.min(8, Math.max(1, Math.round(letters / 2.6)));
    for (let i = 0; i < syllables; i++) {
      // Declination: pitch drifts down across a sentence, with random accents.
      const declination = 1 - Math.min(0.18, sentencePos * 0.012);
      const accent = 1 + (rand() - 0.5) * 2 * jitter + (i === 0 ? 0.05 : 0);
      plan.push({
        type: "syl",
        dur: (0.12 + rand() * 0.08) / speed,
        vowel: VOWELS[Math.floor(rand() * VOWELS.length)],
        pitch: opts.basePitchHz * declination * accent,
      });
      plan.push({ type: "pause", dur: 0.012 / speed });
      sentencePos++;
    }
  }

  const total = Math.min(
    maxSamples,
    Math.ceil(plan.reduce((sum, s) => sum + s.dur, 0.3) * sampleRate),
  );
  const out = new Float32Array(total);
  let pos = Math.floor(0.15 * sampleRate);
  let phase = 0;
  let prevPitch = opts.basePitchHz;

  for (const seg of plan) {
    const n = Math.floor(seg.dur * sampleRate);
    if (pos + n >= total) break;
    if (seg.type === "pause") {
      pos += n;
      continue;
    }
    const [f1, f2] = seg.vowel;
    const attack = Math.floor(0.018 * sampleRate);
    const release = Math.floor(0.035 * sampleRate);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      // Glide from the previous syllable's pitch, add a little vibrato.
      const f0 = prevPitch + (seg.pitch - prevPitch) * Math.min(1, t * 4) + Math.sin((pos + i) * 0.0012) * 1.5;
      phase += (2 * Math.PI * f0) / sampleRate;
      let v = 0;
      for (let h = 1; h <= 14; h++) {
        const f = f0 * h;
        if (f > sampleRate / 2) break;
        const gain =
          Math.exp(-(((f - f1) / 160) ** 2)) + 0.65 * Math.exp(-(((f - f2) / 260) ** 2)) + 0.04;
        v += (gain / Math.sqrt(h)) * Math.sin(phase * h);
      }
      let env = 1;
      if (i < attack) env = 0.5 - 0.5 * Math.cos((Math.PI * i) / attack);
      else if (i > n - release) env = 0.5 - 0.5 * Math.cos((Math.PI * (n - i)) / release);
      // Short noise burst at the onset hints at a consonant.
      const consonant = i < 0.02 * sampleRate ? (rand() * 2 - 1) * 0.08 : 0;
      out[pos + i] += v * env * 0.35 + consonant;
    }
    prevPitch = seg.pitch;
    pos += n;
  }

  // Normalise to a comfortable peak.
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] = (out[i] / peak) * 0.8;

  return { samples: out, sampleRate };
}

/** Small deterministic PRNG so the same input yields the same audio. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a hash over bytes or a string — used to derive a stable seed/pitch. */
export function hash32(input: ArrayBuffer | string): number {
  let h = 0x811c9dc5;
  if (typeof input === "string") {
    for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 0x01000193);
  } else {
    const bytes = new Uint8Array(input);
    // Sample at most ~64k bytes for speed.
    const step = Math.max(1, Math.floor(bytes.length / 65536));
    for (let i = 0; i < bytes.length; i += step) h = Math.imul(h ^ bytes[i], 0x01000193);
  }
  return h >>> 0;
}
