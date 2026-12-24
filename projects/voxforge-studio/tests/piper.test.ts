import { beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeWavBlob } from '../src/audio/dsp';

const created: { voiceId: string; reusedInstance: boolean; wasmPaths?: { onnxWasm?: string } }[] = [];

vi.mock('@mintplex-labs/piper-tts-web', () => {
  class TtsSession {
    static _instance: TtsSession | undefined;
    voiceId = '';
    static async create(opts: { voiceId: string; wasmPaths?: { onnxWasm?: string } }) {
      // Mirrors piper-tts-web 1.0.5: an existing singleton is reused and only its voiceId changes.
      const reusedInstance = !!TtsSession._instance;
      if (!TtsSession._instance) TtsSession._instance = new TtsSession();
      TtsSession._instance.voiceId = opts.voiceId;
      created.push({ voiceId: opts.voiceId, reusedInstance, wasmPaths: opts.wasmPaths });
      return TtsSession._instance;
    }
    async predict() {
      return encodeWavBlob(new Float32Array(2205).fill(0.1), 22050);
    }
  }
  return { TtsSession };
});

import { piperWasmPaths, TtsManager } from '../src/tts/ttsManager';

const opts = (voice: string) => ({
  engine: 'piper' as const,
  voice,
  speed: 1,
  dtype: 'q8' as const,
  device: 'wasm' as const,
  trimSilence: false,
  onStatus: () => {},
});
const chunks = [{ index: 0, text: 'Ciao a tutti.', pauseAfterMs: 0 }];

describe('Piper engine', () => {
  beforeEach(() => {
    created.length = 0;
  });

  it('does not point onnxruntime at the cdnjs 1.18.0 folder that 404s', () => {
    const paths = piperWasmPaths();
    expect(paths.onnxWasm).toBeUndefined();
    expect(paths.piperWasm).toMatch(/piper_phonemize\.wasm$/);
    expect(paths.piperData).toMatch(/piper_phonemize\.data$/);
  });

  it('loads a fresh session when the voice changes instead of reusing the first model', async () => {
    const mgr = new TtsManager();
    await mgr.synthesize(chunks, opts('it_IT-riccardo-x_low'));
    await mgr.synthesize(chunks, opts('it_IT-riccardo-x_low'));
    await mgr.synthesize(chunks, opts('it_IT-paola-medium'));
    expect(created.map((c) => c.reusedInstance)).toEqual([false, true, false]);
    expect(created[0].wasmPaths?.onnxWasm).toBeUndefined();
  });
});
