/* Tiny AI — OpenRouter backend with live free-model discovery and SSE streaming */
import { OPENROUTER, MODELS } from '../config.js';

/* Pure filter used by discovery and tests. Keeps free, text-in/text-out chat models. */
export function pickFreeModels(payload) {
  const rows = Array.isArray(payload) ? payload : (payload?.data || []);
  const out = [], seen = new Set();
  for (const m of rows) {
    if (!m || typeof m.id !== 'string' || !m.id.endsWith(':free') || seen.has(m.id)) continue;
    const p = m.pricing || {};
    if (p.prompt == null || p.completion == null) continue;
    if (Number(p.prompt) !== 0 || Number(p.completion) !== 0) continue;
    const arch = m.architecture || {};
    const modality = typeof arch.modality === 'string' ? arch.modality : '';
    const inputs = Array.isArray(arch.input_modalities) ? arch.input_modalities : modality.split('->')[0].split('+');
    const outputs = Array.isArray(arch.output_modalities) ? arch.output_modalities : modality.split('->')[1]?.split('+') || [];
    if (!inputs.includes('text') || !outputs.includes('text')) continue;
    seen.add(m.id);
    const label = String(m.name || m.id).replace(/\s*\(free\)\s*$/i, '').trim();
    out.push({ id: m.id, label, tier: 'cloud', context: m.context_length || 0, verified: true });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

let lastRefresh = 0, pending = null;
const TTL = 10 * 60 * 1000;

export async function refreshModels({ force = false } = {}) {
  if (!force && Date.now() - lastRefresh < TTL) return MODELS.openrouter;
  if (pending) return pending;
  pending = (async () => {
    try {
      const res = await fetch(OPENROUTER + '/models');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const free = pickFreeModels(data);
      if (free.length) MODELS.openrouter = free;
    } catch (e) {
      /* Keep the last verified fallback list. */
    } finally {
      lastRefresh = Date.now();
      pending = null;
    }
    return MODELS.openrouter;
  })();
  return pending;
}

export async function generate({ messages, modelId, maxTokens, apiKey, system, temperature, onToken, signal }) {
  if (!apiKey) throw new Error('Inserisci una chiave API OpenRouter (gratis su openrouter.ai/keys)');
  const body = {
    model: modelId,
    messages: system ? [{ role: 'system', content: system }, ...messages] : messages,
    max_tokens: maxTokens, temperature: temperature ?? 0.7, stream: true
  };
  const res = await fetch(OPENROUTER + '/chat/completions', {
    method: 'POST', signal,
    headers: {
      'Authorization': 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
      'HTTP-Referer': location.href,
      'X-Title': 'Tiny AI Chat'
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'OpenRouter HTTP ' + res.status);
  }
  if (!res.body) {
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'OpenRouter error');
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('OpenRouter returned an empty response');
    onToken?.(content, content);
    return content;
  }

  const reader = res.body.getReader(), decoder = new TextDecoder();
  let buffer = '', full = '';
  const handleLine = raw => {
    const line = raw.replace(/\r$/, '');
    if (!line.startsWith('data:')) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') return;
    let chunk;
    try { chunk = JSON.parse(payload); } catch (e) { return; }
    if (chunk.error) throw new Error(chunk.error.message || 'OpenRouter stream error');
    const delta = chunk.choices?.[0]?.delta?.content ?? chunk.choices?.[0]?.text ?? '';
    if (delta) { full += delta; onToken?.(delta, full); }
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) handleLine(line);
    }
    buffer += decoder.decode();
    if (buffer.trim()) handleLine(buffer);
  } finally {
    try { await reader.cancel(); } catch (e) {}
  }
  if (!full) throw new Error('OpenRouter returned an empty response');
  return full;
}
