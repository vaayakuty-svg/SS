import type { VoiceMode, VoiceSettings } from "@/lib/types";

/** Reference voice as received by the server. */
export type ProviderReference =
  | { kind: "audio"; data: ArrayBuffer; fileName: string; mimeType: string }
  | { kind: "sample"; sampleId: string };

export interface GenerateInput {
  text: string;
  modelId: string;
  languageCode: string;
  settings: VoiceSettings;
  reference: ProviderReference;
}

export interface AudioResult {
  audio: Uint8Array;
  mimeType: string;
}

/**
 * Every TTS backend implements this interface, so adding another vendor
 * (e.g. a self-hosted XTTS/F5-TTS server) means adding one file in this folder.
 */
export interface VoiceProvider {
  readonly mode: VoiceMode;
  generate(input: GenerateInput): Promise<AudioResult>;
  previewSample(sampleId: string): Promise<AudioResult>;
}

/** An error that is safe to show to the user, with an HTTP status and a stable code. */
export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly status: number = 500,
    public readonly code: string = "provider_error",
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
