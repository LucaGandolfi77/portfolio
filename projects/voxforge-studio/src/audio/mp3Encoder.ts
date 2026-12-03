import * as lamejs from '@breezystack/lamejs';
import { float32ToInt16, normalizeAndLimit, resampleLinear } from './dsp';
import type { Mp3Preset } from './mp3Presets';

export interface EncodedMp3Result {
  preset: Mp3Preset;
  blob: Blob;
  bytes: number;
  rawWavBytes: number;
  compressionRatio: number;
  durationSec: number;
  encodeMs: number;
}

export function encodePcmToMp3(
  rawPcm: Float32Array,
  srcSampleRate: number,
  preset: Mp3Preset,
  applyMastering = true,
  onProgress?: (pct: number) => void,
): EncodedMp3Result {
  const t0 = performance.now();
  const mastered = applyMastering ? normalizeAndLimit(rawPcm) : rawPcm;
  const resampled = resampleLinear(mastered, srcSampleRate, preset.sampleRate);
  const int16 = float32ToInt16(resampled);

  const encoder = new lamejs.Mp3Encoder(preset.channels, preset.sampleRate, preset.kbps);
  const blockSize = 1152;
  const chunks: Uint8Array[] = [];

  for (let i = 0; i < int16.length; i += blockSize) {
    const slice = int16.subarray(i, i + blockSize);
    const buf =
      preset.channels === 2
        ? encoder.encodeBuffer(slice, slice)
        : encoder.encodeBuffer(slice);
    if (buf.length > 0) chunks.push(new Uint8Array(buf));
    if (onProgress && i % (blockSize * 20) === 0) {
      onProgress(Math.min(0.99, i / Math.max(1, int16.length)));
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) chunks.push(new Uint8Array(tail));

  const blob = new Blob(chunks as unknown as BlobPart[], { type: 'audio/mpeg' });
  const rawWavBytes = rawPcm.length * 2 + 44;
  const durationSec = rawPcm.length / srcSampleRate;
  onProgress?.(1);

  return {
    preset,
    blob,
    bytes: blob.size,
    rawWavBytes,
    compressionRatio: rawWavBytes / Math.max(1, blob.size),
    durationSec,
    encodeMs: Math.round(performance.now() - t0),
  };
}
