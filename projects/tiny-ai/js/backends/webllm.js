/* Tiny AI — WebLLM / WebGPU backend (pinned library, feature checks, streaming) */
import { MODELS, WEBLLM_URL } from '../config.js';

let engine = null, current = null;

function abortError() {
  try { return new DOMException('Aborted', 'AbortError'); }
  catch (e) { const err = new Error('Aborted'); err.name = 'AbortError'; return err; }
}

export async function generate({ messages, modelId, maxTokens, temperature, system, onProgress, onToken, signal }) {
  if (signal?.aborted) throw abortError();
  if (typeof navigator === 'undefined' || !navigator.gpu) throw new Error('WebGPU non disponibile in questo browser');
  let adapter = null;
  try { adapter = await navigator.gpu.requestAdapter(); } catch (e) {}
  if (!adapter) throw new Error('WebGPU non disponibile in questo browser');
  const meta = MODELS.webgpu.find(m => m.id === modelId);
  if ((meta?.features || []).includes('shader-f16') && !(adapter.features && typeof adapter.features.has === 'function' && adapter.features.has('shader-f16'))) {
    throw new Error('Questo modello richiede shader-f16, non supportato dalla GPU');
  }

  const { CreateMLCEngine, prebuiltAppConfig } = await import(WEBLLM_URL);
  if (!engine || current !== modelId) {
    onProgress?.(engine ? 'Cambio modello…' : `Caricamento ${meta?.label || modelId}…`);
    const opts = { appConfig: prebuiltAppConfig, initProgressCallback: r => onProgress?.(r.text || 'Caricamento…') };
    try {
      if (engine) await engine.reload(modelId, opts);
      else engine = await CreateMLCEngine(modelId, opts);
      current = modelId;
    } catch (e) {
      try { await engine?.unload?.(); } catch (_) {}
      engine = null; current = null;
      throw e;
    }
  }
  if (signal?.aborted) throw abortError();

  const chat = [];
  if (system && String(system).trim()) chat.push({ role: 'system', content: String(system).trim() });
  for (const m of messages || []) if (m && m.content != null) chat.push({ role: m.role || 'user', content: String(m.content) });

  const onAbort = () => { try { engine?.interruptGenerate?.(); } catch (e) {} };
  signal?.addEventListener('abort', onAbort, { once: true });
  onProgress?.('Generazione…');
  let full = '';
  try {
    const result = await engine.chat.completions.create({
      messages: chat,
      max_tokens: maxTokens,
      temperature: temperature ?? 0.7,
      stream: true
    });
    if (result && typeof result[Symbol.asyncIterator] === 'function') {
      for await (const chunk of result) {
        const delta = chunk.choices?.[0]?.delta?.content || '';
        if (delta) { full += delta; onToken?.(delta, full); }
      }
    } else {
      const text = result?.choices?.[0]?.message?.content || '';
      if (text) { full = text; onToken?.(text, text); }
    }
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
  if (signal?.aborted) throw abortError();
  if (!full) throw new Error('Il modello non ha restituito testo');
  return full;
}

export function clear() {
  const old = engine;
  engine = null; current = null;
  try { old?.unload?.()?.catch?.(() => {}); } catch (e) {}
}
