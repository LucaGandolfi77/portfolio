export type TtsEngineId = 'kokoro' | 'piper';
export type KokoroDtype = 'q8' | 'q4' | 'fp32';
export type KokoroDevice = 'auto' | 'webgpu' | 'wasm';

export interface VoiceOption {
  id: string;
  engine: TtsEngineId;
  name: string;
  lang: string;
  gender: 'F' | 'M';
  note: string;
}

export const KOKORO_VOICES: VoiceOption[] = [
  { id: 'af_heart', engine: 'kokoro', name: 'Heart (US)', lang: 'en-US', gender: 'F', note: 'Grade A · Warm & expressive flagship' },
  { id: 'af_bella', engine: 'kokoro', name: 'Bella (US)', lang: 'en-US', gender: 'F', note: 'Grade A- · Clear audiobook narrator' },
  { id: 'af_sky', engine: 'kokoro', name: 'Sky (US)', lang: 'en-US', gender: 'F', note: 'Bright & conversational' },
  { id: 'af_nova', engine: 'kokoro', name: 'Nova (US)', lang: 'en-US', gender: 'F', note: 'Calm studio podcast tone' },
  { id: 'af_nicole', engine: 'kokoro', name: 'Nicole (US)', lang: 'en-US', gender: 'F', note: 'Soft intimate narration' },
  { id: 'am_adam', engine: 'kokoro', name: 'Adam (US)', lang: 'en-US', gender: 'M', note: 'Deep authoritative narrator' },
  { id: 'am_michael', engine: 'kokoro', name: 'Michael (US)', lang: 'en-US', gender: 'M', note: 'Balanced documentary voice' },
  { id: 'bf_emma', engine: 'kokoro', name: 'Emma (UK)', lang: 'en-GB', gender: 'F', note: 'Crisp British narrator' },
  { id: 'bm_george', engine: 'kokoro', name: 'George (UK)', lang: 'en-GB', gender: 'M', note: 'Classic British audiobook' },
  { id: 'bm_daniel', engine: 'kokoro', name: 'Daniel (UK)', lang: 'en-GB', gender: 'M', note: 'Modern British studio' },
];

export const PIPER_VOICES: VoiceOption[] = [
  { id: 'it_IT-paola-medium', engine: 'piper', name: 'Paola (IT)', lang: 'it-IT', gender: 'F', note: 'Italian VITS, 22 kHz (~63 MB + 18 MB phonemizer)' },
  { id: 'it_IT-riccardo-x_low', engine: 'piper', name: 'Riccardo (IT)', lang: 'it-IT', gender: 'M', note: 'Italian VITS, 16 kHz (~28 MB + 18 MB phonemizer)' },
  { id: 'en_US-lessac-medium', engine: 'piper', name: 'Lessac (US)', lang: 'en-US', gender: 'F', note: 'High-clarity US English VITS' },
  { id: 'en_US-ryan-medium', engine: 'piper', name: 'Ryan (US)', lang: 'en-US', gender: 'M', note: 'Natural US Male VITS' },
  { id: 'en_GB-alba-medium', engine: 'piper', name: 'Alba (UK)', lang: 'en-GB', gender: 'F', note: 'Scottish/British VITS' },
  { id: 'es_ES-davefx-medium', engine: 'piper', name: 'DaveFX (ES)', lang: 'es-ES', gender: 'M', note: 'Spanish Castilian VITS' },
  { id: 'fr_FR-siwis-medium', engine: 'piper', name: 'Siwis (FR)', lang: 'fr-FR', gender: 'F', note: 'French studio VITS' },
  { id: 'de_DE-thorsten-medium', engine: 'piper', name: 'Thorsten (DE)', lang: 'de-DE', gender: 'M', note: 'German natural VITS' },
  { id: 'pt_BR-faber-medium', engine: 'piper', name: 'Faber (PT-BR)', lang: 'pt-BR', gender: 'M', note: 'Brazilian Portuguese VITS' },
  { id: 'zh_CN-huayan-medium', engine: 'piper', name: 'Huayan (ZH)', lang: 'zh-CN', gender: 'F', note: 'Mandarin Chinese VITS' },
];

export function getVoicesForEngine(engine: TtsEngineId): VoiceOption[] {
  return engine === 'kokoro' ? KOKORO_VOICES : PIPER_VOICES;
}

/**
 * Pure-JS RIFF WAV parser (16-bit PCM or 32-bit float) -> mono Float32Array + sampleRate.
 */
export function parseWavToFloat32(buffer: ArrayBuffer): { pcm: Float32Array; sampleRate: number } {
  const view = new DataView(buffer);
  const channels = view.getUint16(22, true) || 1;
  const sampleRate = view.getUint32(24, true) || 22050;
  const bitsPerSample = view.getUint16(34, true) || 16;

  // Locate 'data' chunk
  let offset = 12;
  let dataOffset = 44;
  let dataSize = buffer.byteLength - 44;
  while (offset + 8 <= buffer.byteLength) {
    const id = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    );
    const size = view.getUint32(offset + 4, true);
    if (id === 'data') {
      dataOffset = offset + 8;
      dataSize = Math.min(size, buffer.byteLength - dataOffset);
      break;
    }
    offset += 8 + size;
  }

  const bytesPerSample = bitsPerSample / 8;
  const frameCount = Math.floor(dataSize / (bytesPerSample * channels));
  const out = new Float32Array(frameCount);

  if (bitsPerSample === 16) {
    for (let i = 0; i < frameCount; i++) {
      const sample = view.getInt16(dataOffset + i * 2 * channels, true);
      out[i] = sample / 32768;
    }
  } else if (bitsPerSample === 32) {
    for (let i = 0; i < frameCount; i++) {
      out[i] = view.getFloat32(dataOffset + i * 4 * channels, true);
    }
  }

  return { pcm: out, sampleRate };
}
