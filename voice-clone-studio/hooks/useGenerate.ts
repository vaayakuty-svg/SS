"use client";
import { useCallback, useRef, useState } from "react";
import type { ApiErrorBody, ReferenceVoice, VoiceMode, VoiceSettings } from "@/lib/types";

export type GenerateStage = "idle" | "uploading" | "cloning" | "synthesizing" | "finalizing";

export interface GenerateParams {
  text: string;
  modelId: string;
  language: string;
  settings: VoiceSettings;
  reference: ReferenceVoice;
  consent: boolean;
}

export interface GenerateSuccess {
  blob: Blob;
  mimeType: string;
  mode: VoiceMode;
}

/**
 * Sends the generation request with XMLHttpRequest (rather than fetch) so we get
 * real upload/download progress events. Server-side work has no progress signal,
 * so the bar eases forward through the "cloning"/"synthesizing" stages.
 */
export function useGenerate() {
  const [stage, setStage] = useState<GenerateStage>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const reset = () => {
    clearInterval(tickRef.current);
    xhrRef.current = null;
  };

  const cancel = useCallback(() => {
    xhrRef.current?.abort();
  }, []);

  const generate = useCallback((p: GenerateParams): Promise<GenerateSuccess | null> => {
    setError(null);
    setProgress(0);
    setStage("uploading");

    const form = new FormData();
    form.append("text", p.text);
    form.append("modelId", p.modelId);
    form.append("language", p.language);
    form.append("stability", String(p.settings.stability));
    form.append("similarity", String(p.settings.similarity));
    form.append("speed", String(p.settings.speed));
    if (p.reference.kind === "sample") {
      form.append("sampleId", p.reference.sampleId);
    } else {
      const file = p.reference.kind === "upload" ? p.reference.file : p.reference.blob;
      const name = p.reference.kind === "upload" ? p.reference.file.name : "recording.wav";
      form.append("referenceAudio", file, name);
      form.append("consent", String(p.consent));
    }
    const isClone = p.reference.kind !== "sample";

    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;
      xhr.open("POST", "/api/generate");
      xhr.responseType = "blob";

      const startServerPhase = () => {
        setStage(isClone ? "cloning" : "synthesizing");
        const started = Date.now();
        // Longer text → slower easing, so the bar doesn't sit at 92% for ages.
        const tau = 4 + p.text.length / 500;
        clearInterval(tickRef.current);
        tickRef.current = setInterval(() => {
          const t = (Date.now() - started) / 1000;
          // Ease from 30% towards 92% asymptotically.
          setProgress(30 + 62 * (1 - Math.exp(-t / tau)));
          if (isClone && t > 2.5) setStage((s) => (s === "cloning" ? "synthesizing" : s));
        }, 150);
      };

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) setProgress((e.loaded / e.total) * 30);
      };
      xhr.upload.onload = startServerPhase;
      xhr.onprogress = (e) => {
        clearInterval(tickRef.current);
        setStage("finalizing");
        if (e.lengthComputable) setProgress(92 + (e.loaded / e.total) * 8);
      };

      const fail = (msg: string | null) => {
        reset();
        setStage("idle");
        setProgress(0);
        setError(msg);
        resolve(null);
      };

      xhr.onerror = () => fail("Couldn't reach the server. Check your connection and try again.");
      xhr.ontimeout = () => fail("The request timed out. Please try again.");
      xhr.onabort = () => fail(null); // user cancelled: no error banner
      xhr.onload = async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          reset();
          setProgress(100);
          const blob = xhr.response as Blob;
          const mimeType = xhr.getResponseHeader("Content-Type") || blob.type || "audio/mpeg";
          const header = xhr.getResponseHeader("X-Voice-Mode");
          const mode: VoiceMode = header === "live" || header === "free" ? header : "mock";
          setTimeout(() => setStage("idle"), 400);
          resolve({ blob: new Blob([blob], { type: mimeType }), mimeType, mode });
          return;
        }
        let message = `Generation failed (HTTP ${xhr.status}).`;
        try {
          const body = JSON.parse(await (xhr.response as Blob).text()) as ApiErrorBody;
          if (body.error) message = body.error;
        } catch {
          if (xhr.status === 413) message = "The reference audio is too large to upload.";
        }
        fail(message);
      };

      xhr.timeout = 300_000; // long texts (up to 10,000 chars) can take a while
      xhr.send(form);
    });
  }, []);

  return { generate, cancel, stage, progress, error, setError, busy: stage !== "idle" };
}
