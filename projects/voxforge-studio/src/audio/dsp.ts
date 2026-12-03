export interface AudioChunkSegment {
  pcm: Float32Array;
  pauseAfterMs: number;
}

export function trimEdgeSilence(
  pcm: Float32Array,
  threshold = 0.007,
  sampleRate = 24000,
): Float32Array {
  const pad = Math.floor(sampleRate * 0.025);
  let start = 0;
  let end = pcm.length - 1;

  while (start < end && Math.abs(pcm[start]) < threshold) start++;
  while (end > start && Math.abs(pcm[end]) < threshold) end--;

  if (start >= end) return new Float32Array(0);
  const s = Math.max(0, start - pad);
  const e = Math.min(pcm.length, end + pad);
  return pcm.subarray(s, e);
}

export function concatChunksWithPauses(
  segments: AudioChunkSegment[],
  sampleRate: number,
  trimSilence = true,
): Float32Array {
  const processed = segments.map((seg) => ({
    pcm: trimSilence ? trimEdgeSilence(seg.pcm, 0.007, sampleRate) : seg.pcm,
    pauseSamples: Math.max(0, Math.round((seg.pauseAfterMs / 1000) * sampleRate)),
  }));

  let totalSamples = 0;
  for (let i = 0; i < processed.length; i++) {
    totalSamples += processed[i].pcm.length;
    if (i < processed.length - 1) totalSamples += processed[i].pauseSamples;
  }

  const out = new Float32Array(totalSamples);
  let offset = 0;
  for (let i = 0; i < processed.length; i++) {
    const p = processed[i];
    out.set(p.pcm, offset);
    offset += p.pcm.length;
    if (i < processed.length - 1) offset += p.pauseSamples;
  }
  return out;
}

/**
 * Broadcast-grade RMS loudness leveling + soft-knee limiter (-1 dBFS ceiling).
 */
export function normalizeAndLimit(
  pcm: Float32Array,
  targetRmsDb = -16,
  peakCeiling = 0.94,
): Float32Array {
  if (pcm.length === 0) return pcm;

  let sumSq = 0;
  let activeCount = 0;
  for (let i = 0; i < pcm.length; i++) {
    const v = pcm[i];
    if (Math.abs(v) > 0.01) {
      sumSq += v * v;
      activeCount++;
    }
  }

  const rms = activeCount > 0 ? Math.sqrt(sumSq / activeCount) : 0;
  const targetRms = Math.pow(10, targetRmsDb / 20);
  const gain = rms > 1e-5 ? Math.min(4.0, targetRms / rms) : 1.0;

  const out = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    const scaled = pcm[i] * gain;
    // Soft-knee limiter via tanh above 0.85
    if (Math.abs(scaled) > 0.85) {
      const sign = scaled < 0 ? -1 : 1;
      const excess = Math.abs(scaled) - 0.85;
      out[i] = sign * Math.min(peakCeiling, 0.85 + Math.tanh(excess * 4.0) * (peakCeiling - 0.85));
    } else {
      out[i] = scaled;
    }
  }
  return out;
}

export function resampleLinear(
  pcm: Float32Array,
  srcRate: number,
  dstRate: number,
): Float32Array {
  if (srcRate === dstRate || pcm.length === 0) return pcm;
  const ratio = srcRate / dstRate;
  const outLen = Math.max(1, Math.round(pcm.length / ratio));
  const out = new Float32Array(outLen);

  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = pcm[idx] ?? 0;
    const s1 = pcm[idx + 1] ?? s0;
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

export function float32ToInt16(pcm: Float32Array): Int16Array {
  const out = new Int16Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

export function computeWaveformPeaks(pcm: Float32Array, buckets = 140): number[] {
  if (pcm.length === 0) return Array(buckets).fill(0.05);
  const step = Math.max(1, Math.floor(pcm.length / buckets));
  const peaks: number[] = [];
  for (let b = 0; b < buckets; b++) {
    const start = b * step;
    const end = Math.min(pcm.length, start + step);
    let max = 0;
    for (let i = start; i < end; i += 4) {
      const a = Math.abs(pcm[i]);
      if (a > max) max = a;
    }
    peaks.push(Math.max(0.04, Math.min(1, max)));
  }
  return peaks;
}

export function encodeWavBlob(pcm: Float32Array, sampleRate: number): Blob {
  const int16 = float32ToInt16(pcm);
  const buf = new ArrayBuffer(44 + int16.byteLength);
  const view = new DataView(buf);
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + int16.byteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, int16.byteLength, true);
  new Int16Array(buf, 44).set(int16);
  return new Blob([buf], { type: 'audio/wav' });
}
