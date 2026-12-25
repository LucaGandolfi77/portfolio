import { concatChunksWithPauses, type AudioChunkSegment } from '../audio/dsp';
import type { SpeechChunk } from '../parsers/chunker';
import { parseWavToFloat32, type KokoroDevice, type KokoroDtype, type TtsEngineId } from './voices';
import type { WorkerRequest, WorkerResponse } from './ttsWorker';

export interface SynthesisOptions {
  engine: TtsEngineId;
  voice: string;
  speed: number;
  dtype: KokoroDtype;
  device: KokoroDevice;
  trimSilence: boolean;
  onStatus: (message: string, progress: number, activeDevice?: string) => void;
}

export interface SynthesisResult {
  pcm: Float32Array;
  sampleRate: number;
  durationSec: number;
  chunkCount: number;
}

export class TtsManager {
  private worker: Worker | null = null;
  private cancelled = false;
  private piperVoiceLoaded: string | null = null;

  cancel(): void {
    this.cancelled = true;
    this.worker?.postMessage({ type: 'cancel' } satisfies WorkerRequest);
  }

  async synthesize(chunks: SpeechChunk[], opts: SynthesisOptions): Promise<SynthesisResult> {
    this.cancelled = false;
    if (chunks.length === 0) throw new Error('No text to synthesize.');

    if (opts.engine === 'kokoro') {
      return this.runKokoro(chunks, opts);
    }
    return this.runPiper(chunks, opts);
  }

  private runKokoro(chunks: SpeechChunk[], opts: SynthesisOptions): Promise<SynthesisResult> {
    if (!this.worker) {
      this.worker = new Worker(new URL('./ttsWorker.ts', import.meta.url), { type: 'module' });
    }
    const worker = this.worker;

    return new Promise<SynthesisResult>((resolve, reject) => {
      const segments: AudioChunkSegment[] = [];

      worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
        const msg = ev.data;
        if (msg.type === 'status') {
          opts.onStatus(msg.message, msg.progress ?? 0, msg.activeDevice);
        } else if (msg.type === 'chunk') {
          segments.push({ pcm: msg.pcm, pauseAfterMs: msg.pauseAfterMs });
          opts.onStatus(
            `Synthesized ${msg.index + 1} / ${msg.total} segments`,
            (msg.index + 1) / Math.max(1, msg.total),
          );
        } else if (msg.type === 'done') {
          const merged = concatChunksWithPauses(segments, msg.sampleRate, opts.trimSilence);
          resolve({
            pcm: merged,
            sampleRate: msg.sampleRate,
            durationSec: merged.length / msg.sampleRate,
            chunkCount: segments.length,
          });
        } else if (msg.type === 'cancelled') {
          reject(new Error('Synthesis cancelled by user.'));
        } else if (msg.type === 'error') {
          reject(new Error(msg.error));
        }
      };

      worker.onerror = (e) => reject(new Error(e.message || 'Kokoro worker error'));

      worker.postMessage({
        type: 'synthesize',
        chunks,
        voice: opts.voice,
        speed: opts.speed,
        dtype: opts.dtype,
        device: opts.device,
      } satisfies WorkerRequest);
    });
  }

  private async runPiper(chunks: SpeechChunk[], opts: SynthesisOptions): Promise<SynthesisResult> {
    opts.onStatus(`Loading Piper VITS voice (${opts.voice})...`, 0.02, 'WASM');
    const piper = await import('@mintplex-labs/piper-tts-web');

    // piper-tts-web keeps a singleton session: a later create() with another voiceId
    // silently reuses the first model. Drop it so a voice change really loads the new voice.
    const sessionClass = piper.TtsSession as unknown as { _instance?: unknown };
    if (this.piperVoiceLoaded && this.piperVoiceLoaded !== opts.voice) {
      sessionClass._instance = undefined;
    }

    const session = await piper.TtsSession.create({
      voiceId: opts.voice,
      wasmPaths: piperWasmPaths(),
      progress: (p) => {
        if (p.total > 0) {
          const ratio = p.loaded / p.total;
          opts.onStatus(`Downloading Piper voice (${Math.round(ratio * 100)}%)`, ratio * 0.2, 'WASM');
        }
      },
    });

    this.piperVoiceLoaded = opts.voice;

    const segments: AudioChunkSegment[] = [];
    let sampleRate = 22050;

    for (let i = 0; i < chunks.length; i++) {
      if (this.cancelled) throw new Error('Synthesis cancelled by user.');
      opts.onStatus(
        `Synthesizing segment ${i + 1} / ${chunks.length} (Piper VITS)`,
        0.2 + (i / chunks.length) * 0.8,
        'WASM',
      );
      const wavBlob = await session.predict(chunks[i].text);
      const parsed = parseWavToFloat32(await wavBlob.arrayBuffer());
      sampleRate = parsed.sampleRate;
      segments.push({ pcm: parsed.pcm, pauseAfterMs: chunks[i].pauseAfterMs });
    }

    const merged = concatChunksWithPauses(segments, sampleRate, opts.trimSilence);
    return {
      pcm: merged,
      sampleRate,
      durationSec: merged.length / sampleRate,
      chunkCount: segments.length,
    };
  }
}

/**
 * piper-tts-web defaults onnxWasm to cdnjs onnxruntime-web 1.18.0, but the bundled
 * onnxruntime-web is newer and asks that folder for a .mjs file that 1.18.0 never had,
 * so every Piper voice failed with "no available backend found" (404).
 * Leaving onnxWasm undefined lets the bundled runtime load its own wasm, served from this site.
 * The espeak-ng phonemizer (piperData/piperWasm) still comes from jsDelivr: only static files
 * are downloaded, the book text never leaves the device.
 */
export function piperWasmPaths(): { onnxWasm: string; piperData: string; piperWasm: string } {
  const base = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize';
  return {
    onnxWasm: undefined as unknown as string,
    piperData: `${base}.data`,
    piperWasm: `${base}.wasm`,
  };
}
