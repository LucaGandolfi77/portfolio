/* Tiny AI — Transformers.js backend (ONNX, pinned library, per-device dtypes) */
import { MODELS, TRANSFORMERS_URL } from '../config.js';

let pipe = null, pipeModel = null, pipeDevice = null;

function abortError() {
  try { return new DOMException('Aborted', 'AbortError'); }
  catch (e) { const err = new Error('Aborted'); err.name = 'AbortError'; return err; }
}

function dtypeOrder(device, meta) {
  const preferred = device === 'webgpu' ? ['q4f16', 'fp16', 'q4'] : ['q4', 'q8'];
  const declared = meta?.dtypes?.length ? meta.dtypes : (device === 'webgpu' ? ['q4f16', 'q4'] : ['q4']);
  return preferred.filter(d => declared.includes(d));
}

async function disposePipe() {
  const old = pipe;
  pipe = null; pipeModel = null; pipeDevice = null;
  try { await old?.dispose?.(); } catch (e) {}
}

function buildInput(pipeObj, messages, system) {
  const chat = [];
  if (system && String(system).trim()) chat.push({ role: 'system', content: String(system).trim() });
  for (const m of messages || []) {
    if (!m || m.content == null) continue;
    chat.push({ role: m.role || 'user', content: String(m.content) });
  }
  const tok = pipeObj.tokenizer;
  const canTemplate = tok && typeof tok.apply_chat_template === 'function' && tok.chat_template;
  if (canTemplate) return chat;
  return chat.map(m => `${m.role === 'assistant' ? 'Assistant' : m.role === 'system' ? 'System' : 'User'}: ${m.content}`).join('\n') + '\nAssistant:';
}

async function loadPipeline(lib, { modelId, device, dtype, onProgress, signal }) {
  const { pipeline, env } = lib;
  env.allowLocalModels = false;
  return pipeline('text-generation', modelId, {
    dtype, device,
    progress_callback: r => {
      if (signal?.aborted) throw abortError();
      if (r.status === 'progress' && typeof r.progress === 'number') {
        onProgress?.(`Download ${r.file || ''} ${Math.round(r.progress)}%`);
      } else if (r.status === 'ready') onProgress?.('Modello pronto');
    }
  });
}

export async function generate({ messages, modelId, maxTokens, temperature, device, system, onProgress, onToken, signal }) {
  if (signal?.aborted) throw abortError();
  const lib = await import(TRANSFORMERS_URL);
  const want = device || 'auto';
  const meta = MODELS.transformersjs.find(m => m.id === modelId);
  const hasGpu = typeof navigator !== 'undefined' && !!navigator.gpu;
  const hasWasm = typeof WebAssembly !== 'undefined';
  const declared = meta?.devices?.length ? meta.devices : ['webgpu', 'wasm'];

  let candidates;
  if (want === 'webgpu') {
    if (!hasGpu) throw new Error('WebGPU non disponibile in questo browser');
    candidates = ['webgpu'];
  } else if (want === 'wasm') {
    candidates = ['wasm'];
  } else {
    candidates = hasGpu ? ['webgpu', 'wasm'] : ['wasm'];
  }
  candidates = candidates.filter(d => declared.includes(d) && (d === 'webgpu' ? hasGpu : hasWasm));
  if (!candidates.length) {
    if (want === 'wasm' && declared.length && !declared.includes('wasm')) throw new Error('Questo modello richiede WebGPU');
    throw new Error('Nessun dispositivo compatibile con il modello selezionato');
  }

  const reusable = pipe && pipeModel === modelId && pipeDevice && (
    want === 'auto' ? candidates.includes(pipeDevice) : pipeDevice === want
  );

  if (!reusable) {
    await disposePipe();
    onProgress?.(`Caricamento ${meta?.label || modelId}…`);
    let lastError = null, loaded = false;
    for (const dev of candidates) {
      for (const dtype of dtypeOrder(dev, meta)) {
        if (signal?.aborted) throw abortError();
        try {
          onProgress?.(`${dev} · ${dtype} — download in corso…`);
          const candidate = await loadPipeline(lib, { modelId, device: dev, dtype, onProgress, signal });
          if (signal?.aborted) {
            try { await candidate?.dispose?.(); } catch (e) {}
            throw abortError();
          }
          pipe = candidate;
          pipeModel = modelId;
          pipeDevice = dev;
          lastError = null;
          loaded = true;
          break;
        } catch (e) {
          if (e?.name === 'AbortError') throw e;
          lastError = e;
        }
      }
      if (loaded) break;
    }
    if (!pipe) throw new Error(lastError?.message || 'Impossibile caricare il modello');
  }
  if (signal?.aborted) throw abortError();

  const input = buildInput(pipe, messages, system);
  let streamed = '';
  const { TextStreamer, InterruptableStoppingCriteria } = lib;
  const criteria = typeof InterruptableStoppingCriteria === 'function' ? new InterruptableStoppingCriteria() : null;
  const onAbort = () => { try { criteria?.interrupt(); } catch (e) {} };
  if (criteria) signal?.addEventListener('abort', onAbort, { once: true });

  const genOpts = { max_new_tokens: maxTokens, return_full_text: false };
  if (criteria) genOpts.stopping_criteria = criteria;
  if (onToken && typeof TextStreamer === 'function') {
    genOpts.streamer = new TextStreamer(pipe.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: text => {
        if (!text) return;
        streamed += text;
        onToken(text, streamed);
      }
    });
  }
  if (temperature != null) {
    if (Number(temperature) > 0) {
      genOpts.do_sample = true;
      genOpts.temperature = Number(temperature);
    } else {
      genOpts.do_sample = false;
    }
  }

  onProgress?.('Generazione…');
  let out;
  try {
    out = await pipe(input, genOpts);
  } finally {
    if (criteria) signal?.removeEventListener('abort', onAbort);
  }
  if (signal?.aborted) throw abortError();
  const raw = Array.isArray(out) && out[0] ? out[0].generated_text : out;
  const text = typeof raw === 'string' ? raw : '';
  return String(text || streamed).trim();
}

export function clear() {
  const old = pipe;
  pipe = null; pipeModel = null; pipeDevice = null;
  try { old?.dispose?.()?.catch?.(() => {}); } catch (e) {}
}
