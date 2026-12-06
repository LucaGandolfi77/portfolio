/* Tiny AI — Transformers.js backend (ONNX, WebGPU → WASM fallback) with streaming and stop */
import { MODELS, TRANSFORMERS_URL } from '../config.js';
import { t } from '../i18n.js';

let pipe = null, pipeModel = null, stopper = null;
const UNSUPPORTED = new Set(['bart', 't5', 'blenderbot']); /* encoder-decoder: not text-generation */

function dtypeOrder(dev) {
  /* WebGPU prefers fp16-activations quantisation; WASM prefers plain q4. */
  return dev === 'webgpu' ? ['q4f16', 'q4', 'fp16', 'q8'] : ['q4', 'q4f16', 'q8', 'fp16'];
}

export async function generate({ messages, modelId, maxTokens, temperature, system, device, onProgress, onToken, signal }) {
  const lib = await import(/* @vite-ignore */ TRANSFORMERS_URL);
  const { pipeline, env, TextStreamer, InterruptableStoppingCriteria } = lib;
  env.allowLocalModels = false;

  const hasGpu = typeof navigator !== 'undefined' && !!navigator.gpu;
  const devices = hasGpu && (device || 'auto') !== 'wasm' ? ['webgpu', 'wasm'] : ['wasm'];

  if (!pipe || pipeModel !== modelId) {
    const meta = MODELS.transformersjs.find(m => m.id === modelId);
    onProgress?.(t('loadingModel', { name: meta?.label || modelId }));
    let lastError = null;

    try {
      const cfg = await fetch(`https://huggingface.co/${modelId}/resolve/main/config.json`, { signal });
      if (cfg.ok) {
        const type = (await cfg.json()).model_type;
        if (UNSUPPORTED.has(type)) throw new Error(t('archUnsupported', { type }));
      }
    } catch (e) { if (e.name === 'AbortError' || /Architectur|Architecture|architettura/i.test(e.message)) throw e; }

    for (const dev of devices) {
      for (const dtype of dtypeOrder(dev)) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        try {
          onProgress?.(`${dev} · ${dtype}`);
          pipe = await pipeline('text-generation', modelId, {
            dtype, device: dev,
            progress_callback: r => {
              if (r.status === 'progress' && typeof r.progress === 'number') {
                onProgress?.(t('downloading', { file: (r.file || '').split('/').pop(), pct: Math.round(r.progress) }));
              }
            }
          });
          pipeModel = modelId;
          lastError = null;
          break;
        } catch (e) {
          lastError = e;
          try { await pipe?.dispose?.(); } catch (_) {}
          pipe = null; pipeModel = null;
        }
      }
      if (pipe) break;
    }
    if (!pipe) throw new Error(lastError?.message || t('modelError'));
  }

  /* Prompt: chat template when the tokenizer has one, otherwise plain text. */
  const chat = system ? [{ role: 'system', content: system }, ...messages] : messages;
  const tok = pipe.tokenizer;
  const hasTemplate = tok && typeof tok.chat_template === 'string' && tok.chat_template.length > 0;
  const input = hasTemplate ? chat : chat.map(m => m.content).join('\n') + '\n';

  onProgress?.(t('generating'));
  stopper = InterruptableStoppingCriteria ? new InterruptableStoppingCriteria() : null;
  signal?.addEventListener('abort', () => stopper?.interrupt(), { once: true });
  let full = '';
  const streamer = TextStreamer ? new TextStreamer(tok, {
    skip_prompt: true, skip_special_tokens: true,
    callback_function: piece => { full += piece; onToken?.(piece, full); }
  }) : undefined;

  const opts = { max_new_tokens: maxTokens, return_full_text: false, streamer };
  if (stopper) opts.stopping_criteria = stopper;
  if (temperature > 0) { opts.do_sample = true; opts.temperature = temperature; opts.top_p = 0.95; } else opts.do_sample = false;
  const out = await pipe(input, opts);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  let text = full;
  if (!text) {
    const g = Array.isArray(out) && out[0] ? out[0].generated_text : out;
    text = Array.isArray(g) ? (g[g.length - 1]?.content ?? '') : String(g ?? '');
  }
  return String(text).trim();
}

export function clear() { pipe = null; pipeModel = null; stopper = null; }
