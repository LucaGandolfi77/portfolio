/* Tiny AI — advanced local backend (Ollama / OpenAI-compatible HTTP endpoint) */

function buildChat(messages, system) {
  const chat = [];
  if (system && String(system).trim()) chat.push({ role: 'system', content: String(system).trim() });
  for (const m of messages || []) if (m && m.content != null) chat.push({ role: m.role || 'user', content: String(m.content) });
  return chat;
}

async function readBody(res, fallbackError) {
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let detail = text;
    try {
      const data = JSON.parse(text);
      detail = data.error?.message || data.error || data.detail || text;
    } catch (e) {}
    throw new Error(detail || `${fallbackError} HTTP ${res.status}`);
  }
}

async function readLines(res, onLine) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) onLine(line);
    }
    buffer += decoder.decode();
    if (buffer.trim()) onLine(buffer);
  } finally {
    try { await reader.cancel(); } catch (e) {}
  }
}

function streamParser(handleJson) {
  return line => {
    const raw = line.trim();
    if (!raw) return;
    if (/^(event|:)/.test(raw)) return;
    const payload = raw.startsWith('data:') ? raw.slice(5).trim() : raw;
    if (!payload || payload === '[DONE]') return;
    let obj;
    try { obj = JSON.parse(payload); } catch (e) { return; }
    handleJson(obj);
  };
}

async function ollamaChat({ url, model, chat, maxTokens, temperature, onToken, signal }) {
  const body = {
    model,
    messages: chat,
    stream: true,
    options: { num_predict: maxTokens }
  };
  if (temperature != null) body.options.temperature = Number(temperature);
  let res;
  try {
    res = await fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    throw new Error('Server non raggiungibile o CORS non abilitato');
  }
  await readBody(res, 'Server');
  let full = '';
  if (!res.body) {
    const data = await res.json();
    const text = data.message?.content || data.response || '';
    if (text) { full = text; onToken?.(text, text); }
  } else {
    await readLines(res, streamParser(obj => {
      if (obj.error) throw new Error(typeof obj.error === 'string' ? obj.error : (obj.error.message || 'Server error'));
      const delta = obj.message?.content ?? obj.response ?? '';
      if (delta) { full += delta; onToken?.(delta, full); }
    }));
  }
  if (!full) throw new Error('Il server non ha restituito testo');
  return full;
}

async function openaiChat({ url, model, chat, maxTokens, temperature, onToken, signal }) {
  const body = {
    model,
    messages: chat,
    max_tokens: maxTokens,
    temperature: temperature ?? 0.7,
    stream: true
  };
  let res;
  try {
    res = await fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    throw new Error('Server non raggiungibile o CORS non abilitato');
  }
  await readBody(res, 'Server');
  const type = (res.headers.get('content-type') || '').toLowerCase();
  let full = '';
  if (!res.body || !type.includes('text/event-stream')) {
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'Server error');
    const text = data.choices?.[0]?.message?.content || '';
    if (text) { full = text; onToken?.(text, text); }
  } else {
    await readLines(res, streamParser(obj => {
      if (obj.error) throw new Error(obj.error.message || 'Server error');
      const delta = obj.choices?.[0]?.delta?.content || '';
      if (delta) { full += delta; onToken?.(delta, full); }
    }));
  }
  if (!full) throw new Error('Il server non ha restituito testo');
  return full;
}

export async function serverGenerate({ messages, maxTokens, temperature, system, serverUrl, serverModel, onToken, signal }) {
  const rawUrl = String(serverUrl || '').trim();
  const model = String(serverModel || '').trim();
  if (!rawUrl || !model) throw new Error('Configura URL e modello del server locale nelle Impostazioni');
  let url;
  try { url = new URL(rawUrl); } catch (e) { throw new Error('URL server non valido'); }
  if (!/^https?:$/.test(url.protocol)) throw new Error('URL server non valido');
  const chat = buildChat(messages, system);
  const openai = /\/v1(\/|$)/.test(url.pathname) || /\/chat\/completions$/.test(url.pathname);
  if (openai) {
    if (/\/v1\/?$/.test(url.pathname)) url.pathname = url.pathname.replace(/\/?$/, '/chat/completions');
    return openaiChat({ url: url.href, model, chat, maxTokens, temperature, onToken, signal });
  }
  if (!url.pathname || url.pathname === '/') url.pathname = '/api/chat';
  return ollamaChat({ url: url.href, model, chat, maxTokens, temperature, onToken, signal });
}
