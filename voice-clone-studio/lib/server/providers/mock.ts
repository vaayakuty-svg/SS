import "server-only";
import { findSample } from "@/lib/catalog";
import { encodeWav } from "@/lib/wav";
import { hash32, synthesizeSpeechLike } from "../mock-synth";
import { ProviderError, type AudioResult, type GenerateInput, type VoiceProvider } from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Mock provider — used automatically when VOICE_API_KEY is empty.
 * Simulates latency and returns a synthetic WAV so the UI is fully testable.
 */
export class MockProvider implements VoiceProvider {
  readonly mode = "mock" as const;

  async generate(input: GenerateInput): Promise<AudioResult> {
    let basePitchHz: number;
    let seed = hash32(input.text);

    if (input.reference.kind === "sample") {
      const sample = findSample(input.reference.sampleId);
      if (!sample) throw new ProviderError("Unknown sample voice.", 400, "invalid_sample");
      basePitchHz = sample.mockPitchHz;
      await sleep(900);
    } else {
      // Derive a stable pseudo "voice" from the reference audio bytes.
      const refHash = hash32(input.reference.data);
      basePitchHz = 95 + (refHash % 130); // 95–225 Hz
      seed ^= refHash;
      await sleep(1800); // cloning takes longer
    }

    const { samples, sampleRate } = synthesizeSpeechLike(input.text, {
      basePitchHz,
      speed: input.settings.speed,
      stability: input.settings.stability,
      seed,
    });
    return { audio: encodeWav(samples, sampleRate), mimeType: "audio/wav" };
  }

  async previewSample(sampleId: string): Promise<AudioResult> {
    const sample = findSample(sampleId);
    if (!sample) throw new ProviderError("Unknown sample voice.", 404, "invalid_sample");
    const { samples, sampleRate } = synthesizeSpeechLike(`Hi, I'm ${sample.name}. This is a mock preview.`, {
      basePitchHz: sample.mockPitchHz,
      speed: 1,
      stability: 0.5,
      seed: hash32(sample.id),
    });
    return { audio: encodeWav(samples, sampleRate), mimeType: "audio/wav" };
  }
}
