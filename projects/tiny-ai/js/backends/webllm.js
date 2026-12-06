/* Tiny AI — WebLLM / WebGPU backend with streaming and stop */
import { WEBLLM_URL } from '../config.js';
import { t } from '../i18n.js';

let engine = null, current = null;

export async function generate({ messages, modelId, maxTokens, temperature, system, onProgress, onToken, signal }) {
  const { CreateMLCEngine, prebuiltAppConfig } = await import(/* @vite-ignore */ WEBLLM_URL);
  if (!engine || current !== modelId) {
    onProgress?.(engine ? t('switchingModel') : t('loadingModel', { name: modelId }));
    const opts = { appConfig: prebuiltAppConfig, initProgressCallback: r => onProgress?.(r.text || t('loading')) };
    if (engine) await engine.reload(modelId, opts);
    else engine = await CreateMLCEngine(modelId, opts);
    current = modelId;
  }
  onProgress?.(t('generating'));
  const chat = system ? [{ role: 'system', content: system }, ...messages] : messages;
  const onAbort = () => { try { engine?.interruptGenerate(); } catch (_) {} };
  signal?.addEventListener('abort', onAbort, { once: true });
  let full = '';
  const stream = await engine.chat.completions.create({
    messages: chat, max_tokens: maxTokens, temperature: temperature ?? 0.7, stream: true
  });
  for await (const chunk of stream) {
    const delta = chunk.choices?.[0]?.delta?.content || '';
    if (delta) { full += delta; onToken?.(delta, full); }
  }
  signal?.removeEventListener('abort', onAbort);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  return full || t('modelEmpty');
}

export function clear() { engine = null; current = null; }
