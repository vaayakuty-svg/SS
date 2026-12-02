"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { LIMITS } from "@/lib/catalog";
import { toMonoWav } from "@/lib/client/audio";

export type RecorderStatus = "idle" | "requesting" | "recording" | "processing";

export interface Recording {
  blob: Blob;
  url: string;
  durationSec: number;
}

const PREFERRED_MIME = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

/**
 * Microphone recording via MediaRecorder, with a live timer, an input level
 * meter and automatic conversion to WAV when stopped.
 */
export function useRecorder(onComplete: (rec: Recording) => void) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const cleanup = useCallback(() => {
    clearInterval(timerRef.current);
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    setLevel(0);
  }, []);

  useEffect(() => () => {
    if (mediaRef.current?.state === "recording") mediaRef.current.onstop = null;
    mediaRef.current?.state === "recording" && mediaRef.current.stop();
    cleanup();
  }, [cleanup]);

  const stop = useCallback(() => {
    if (mediaRef.current?.state === "recording") mediaRef.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(
        window.isSecureContext === false
          ? "Microphone access needs a secure connection (https:// or localhost)."
          : "Your browser does not support audio recording. Try Chrome, Edge, Firefox or Safari.",
      );
      return;
    }

    setStatus("requesting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setError(
        name === "NotAllowedError"
          ? "Microphone permission was denied. Allow access in your browser's site settings and try again."
          : name === "NotFoundError"
            ? "No microphone was found. Connect one and try again."
            : "Could not start the microphone. Is another app using it?",
      );
      setStatus("idle");
      return;
    }
    streamRef.current = stream;

    // Live input level meter.
    try {
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += ((v - 128) / 128) ** 2;
        setLevel(Math.min(1, Math.sqrt(sum / data.length) * 4));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      /* meter is optional */
    }

    const mimeType = PREFERRED_MIME.find((m) => MediaRecorder.isTypeSupported?.(m));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    mediaRef.current = recorder;
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    recorder.onstop = async () => {
      cleanup();
      setStatus("processing");
      const raw = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      try {
        const { blob, durationSec } = await toMonoWav(raw);
        onCompleteRef.current({ blob, url: URL.createObjectURL(blob), durationSec });
      } catch {
        // Browser could not decode its own recording; send the original container instead.
        onCompleteRef.current({ blob: raw, url: URL.createObjectURL(raw), durationSec: (Date.now() - startedAt) / 1000 });
      }
      setStatus("idle");
    };

    const startedAt = Date.now();
    setElapsed(0);
    timerRef.current = setInterval(() => {
      const secs = (Date.now() - startedAt) / 1000;
      setElapsed(secs);
      if (secs >= LIMITS.maxRecordSeconds) stop();
    }, 200);
    recorder.start(250);
    setStatus("recording");
  }, [cleanup, stop]);

  return { status, elapsed, level, error, start, stop };
}
