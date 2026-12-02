"use client";
import { UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { ACCEPTED_AUDIO_EXTENSIONS, ACCEPTED_AUDIO_MIME, LIMITS } from "@/lib/catalog";

interface Props {
  onFile: (file: File) => void;
  onError: (msg: string) => void;
}

/** Drag-and-drop / click-to-browse upload for reference audio. */
export default function FileDropzone({ onFile, onError }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handle = (file: File | undefined) => {
    if (!file) return;
    const name = file.name.toLowerCase();
    const okType =
      ACCEPTED_AUDIO_EXTENSIONS.some((ext) => name.endsWith(ext)) ||
      (ACCEPTED_AUDIO_MIME as readonly string[]).includes(file.type);
    if (!okType) return onError("Unsupported file type. Please choose an MP3, WAV or M4A file.");
    if (file.size > LIMITS.maxUploadBytes)
      return onError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${LIMITS.maxUploadBytes / 1024 / 1024} MB.`);
    onFile(file);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), inputRef.current?.click())}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handle(e.dataTransfer.files?.[0]);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-studio-accent/60 ${
        dragging ? "border-violet-400 bg-violet-500/10" : "border-studio-border hover:border-zinc-600 hover:bg-zinc-900/60"
      }`}
    >
      <UploadCloud className="h-8 w-8 text-violet-300" aria-hidden />
      <p className="text-sm font-medium text-zinc-200">Drop an audio file or click to browse</p>
      <p className="text-xs text-studio-muted">MP3, WAV or M4A · up to {LIMITS.maxUploadBytes / 1024 / 1024} MB · 30 s – 2 min of clear speech works best</p>
      <input
        ref={inputRef}
        type="file"
        accept={[...ACCEPTED_AUDIO_EXTENSIONS, "audio/*"].join(",")}
        className="hidden"
        onChange={(e) => {
          handle(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
