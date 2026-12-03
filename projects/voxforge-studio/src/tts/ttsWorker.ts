import { KokoroTTS } from 'kokoro-js';
import type { KokoroDevice, KokoroDtype } from './voices';
import type { SpeechChunk } from '../parsers/chunker';

export type WorkerRequest =
  | {
      type: 'synthesize';
      chunks: SpeechChunk[];
      voice: string;
      speed: number;
      dtype: KokoroDtype;
      device: KokoroDevice;
    }
  | { type: 'cancel' };

export type WorkerResponse =
  | { type: 'status'; message: string; progress?: number; activeDevice?: string }
  | { type: 'chunk'; index: number; total: number; pcm: Float32Array; sampleRate: number; pauseAfterMs: number }
  | { type: 'done'; sampleRate: number }
  | { type: 'cancelled' }
  | { type: 'error'; error: string };

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

let cachedTts: KokoroTTS | null = null;
let cachedKey = '';
let cancelled = false;

async function detectDevice(requested: KokoroDevice): Promise<'webgpu' | 'wasm'> {
  if (requested === 'wasm') return 'wasm';
  const nav = self.navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown | null> } };
  if (nav?.gpu) {
    try {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'webgpu';
    } catch {
      // fall through to wasm
    }
  }
  return 'wasm';
}

async function getModel(dtype: KokoroDtype, deviceReq: KokoroDevice): Promise<{ tts: KokoroTTS; device: 'webgpu' | 'wasm' }> {
  const device = await detectDevice(deviceReq);
  const effDtype: KokoroDtype = device === 'webgpu' && dtype === 'q8' ? 'fp32' : dtype;
  const key = `${effDtype}:${device}`;
  if (cachedTts && cachedKey === key) return { tts: cachedTts, device };

  const post = (msg: WorkerResponse) => self.postMessage(msg);
  post({
    type: 'status',
    message: `Loading Kokoro-82M (${effDtype.toUpperCase()} · ${device.toUpperCase()}) from Hugging Face (cached locally)...`,
    progress: 0,
    activeDevice: device,
  });

  try {
    cachedTts = await KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: effDtype,
      device,
      progress_callback: (info) => {
        if ('progress' in info && typeof info.progress === 'number') {
          const fname = 'file' in info && typeof info.file === 'string' ? info.file : 'Kokoro-82M';
          post({
            type: 'status',
            message: `Downloading ${fname} (${Math.round(info.progress)}%)`,
            progress: info.progress / 100,
            activeDevice: device,
          });
        }
      },
    });
    cachedKey = key;
    return { tts: cachedTts, device };
  } catch (err) {
    // Fallback to WASM q8 if WebGPU initialization fails on a browser/GPU
    if (device === 'webgpu') {
      post({ type: 'status', message: 'WebGPU unavailable for Kokoro, falling back to WASM (q8)...', progress: 0, activeDevice: 'wasm' });
      cachedTts = await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info) => {
          if ('progress' in info && typeof info.progress === 'number') {
            const fname = 'file' in info && typeof info.file === 'string' ? info.file : 'Kokoro-82M';
            post({
              type: 'status',
              message: `Downloading ${fname} (${Math.round(info.progress)}%)`,
              progress: info.progress / 100,
              activeDevice: 'wasm',
            });
          }
        },
      });
      cachedKey = 'q8:wasm';
      return { tts: cachedTts, device: 'wasm' };
    }
    throw err;
  }
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'cancel') {
    cancelled = true;
    return;
  }

  cancelled = false;
  try {
    const { tts, device } = await getModel(msg.dtype, msg.device);
    let sampleRate = 24000;

    for (let i = 0; i < msg.chunks.length; i++) {
      if (cancelled) {
        self.postMessage({ type: 'cancelled' } satisfies WorkerResponse);
        return;
      }
      const chunk = msg.chunks[i];
      self.postMessage({
        type: 'status',
        message: `Synthesizing segment ${i + 1} / ${msg.chunks.length} (${device.toUpperCase()})`,
        progress: i / Math.max(1, msg.chunks.length),
        activeDevice: device,
      } satisfies WorkerResponse);

      const raw = await tts.generate(chunk.text, {
        voice: msg.voice as keyof typeof tts.voices,
        speed: msg.speed,
      });
      sampleRate = raw.sampling_rate || 24000;
      const pcmCopy = new Float32Array(raw.audio);
      self.postMessage(
        {
          type: 'chunk',
          index: i,
          total: msg.chunks.length,
          pcm: pcmCopy,
          sampleRate,
          pauseAfterMs: chunk.pauseAfterMs,
        } satisfies WorkerResponse,
        [pcmCopy.buffer],
      );
    }

    self.postMessage({ type: 'done', sampleRate } satisfies WorkerResponse);
  } catch (err) {
    self.postMessage({
      type: 'error',
      error: err instanceof Error ? err.message : String(err),
    } satisfies WorkerResponse);
  }
};
