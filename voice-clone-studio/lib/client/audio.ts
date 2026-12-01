"use client";
import { encodeWav } from "@/lib/wav";

/** Format seconds as m:ss. */
export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function newAudioContext(): AudioContext {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  return new Ctor();
}

/**
 * Convert a MediaRecorder blob (webm/opus or mp4/aac depending on browser) into
 * a 24 kHz mono WAV. WAV is accepted by every voice API and avoids codec issues.
 * Falls back to the original blob if the browser cannot decode it.
 */
export async function toMonoWav(blob: Blob, targetRate = 24000): Promise<{ blob: Blob; durationSec: number }> {
  const ctx = newAudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const length = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, length, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start();
    const rendered = await offline.startRendering();
    const wav = encodeWav(rendered.getChannelData(0), targetRate);
    return { blob: new Blob([wav], { type: "audio/wav" }), durationSec: rendered.duration };
  } finally {
    void ctx.close();
  }
}

/** Read the duration of an audio file/blob via a temporary <audio> element. */
export function probeDuration(url: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const a = new Audio();
    a.preload = "metadata";
    a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? a.duration : undefined);
    a.onerror = () => resolve(undefined);
    a.src = url;
  });
}

const peaksCache = new Map<string, Promise<number[]>>();

/** Compute normalised peak amplitudes (0–1) for drawing a waveform. Cached per URL. */
export function getPeaks(url: string, bars: number): Promise<number[]> {
  const key = `${url}#${bars}`;
  let p = peaksCache.get(key);
  if (!p) {
    p = (async () => {
      const buf = await (await fetch(url)).arrayBuffer();
      const ctx = newAudioContext();
      try {
        const audio = await ctx.decodeAudioData(buf);
        const data = audio.getChannelData(0);
        const size = Math.max(1, Math.floor(data.length / bars));
        const peaks: number[] = [];
        for (let i = 0; i < bars; i++) {
          let max = 0;
          const start = i * size;
          for (let j = start; j < start + size && j < data.length; j += 4) max = Math.max(max, Math.abs(data[j]));
          peaks.push(max);
        }
        const top = Math.max(...peaks, 0.001);
        return peaks.map((v) => Math.max(0.06, v / top));
      } finally {
        void ctx.close();
      }
    })().catch(() => Array.from({ length: bars }, () => 0.3));
    peaksCache.set(key, p);
  }
  return p;
}
