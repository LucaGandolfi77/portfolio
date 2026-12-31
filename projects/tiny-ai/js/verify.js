/* Tiny AI — live model verification against HF API, pinned WebLLM config and OpenRouter */

import { HF_API, WEBLLM_CONFIG, OPENROUTER, LIB_VERSIONS, MODELS } from './config.js';

async function json(url, opts = {}) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

const ONNX_FILES = {
  q4f16: 'onnx/model_q4f16.onnx',
  q4: 'onnx/model_q4.onnx',
  fp16: 'onnx/model_fp16.onnx'
};

/* Which declared ONNX dtypes are actually present in a HF tree listing. */
export function availableOnnxDtypes(tree, dtypes = Object.keys(ONNX_FILES)) {
  const files = new Set((Array.isArray(tree) ? tree : []).map(f => typeof f === 'string' ? f : f?.path).filter(Boolean));
  const present = [], missing = [];
  for (const dtype of dtypes) {
    (files.has(ONNX_FILES[dtype]) ? present : missing).push(dtype);
  }
  return { present, missing };
}

export async function verifyTransformersModel(id, opts = {}) {
  const meta = MODELS.transformersjs.find(m => m.id === id);
  const base = { id, label: meta?.label || id.split('/').pop() };
  try {
    const [info, cfgRes, tree] = await Promise.all([
      json(HF_API + id, { signal: opts.signal }),
      fetch(`https://huggingface.co/${id}/resolve/main/config.json`, { signal: opts.signal }),
      json(`https://huggingface.co/api/models/${id}/tree/main/onnx`, { signal: opts.signal })
    ]);
    if (!info?.id) return { ...base, ok: false, error: 'Model not found' };
    if (info.gated === true || info.private === true) return { ...base, ok: false, error: 'Gated or private model' };
    if (!cfgRes.ok) return { ...base, ok: false, error: 'config.json HTTP ' + cfgRes.status };
    const cfg = await cfgRes.json();
    const declared = meta?.dtypes?.length ? meta.dtypes : ['q4f16', 'q4', 'fp16'];
    const { present, missing } = availableOnnxDtypes(tree, declared);
    if (!present.length) return { ...base, ok: false, modelType: cfg.model_type || '', error: 'No ONNX weights for declared dtypes: ' + declared.join(', ') };
    if (missing.length) return { ...base, ok: false, modelType: cfg.model_type || '', dtypes: present, error: 'Missing ONNX weights: ' + missing.join(', ') };

    let hasChatTemplate = true;
    if (meta?.chat !== false) {
      const tokRes = await fetch(`https://huggingface.co/${id}/resolve/main/tokenizer_config.json`, { signal: opts.signal });
      if (!tokRes.ok) return { ...base, ok: false, modelType: cfg.model_type || '', dtypes: present, error: 'tokenizer_config.json HTTP ' + tokRes.status };
      const tok = await tokRes.json();
      const ct = tok.chat_template;
      hasChatTemplate = Array.isArray(ct) ? ct.length > 0 : !!ct;
    }
    if (meta?.chat && !hasChatTemplate) return { ...base, ok: false, modelType: cfg.model_type || '', dtypes: present, error: 'Missing chat template' };
    return { ...base, ok: true, modelType: cfg.model_type || '', dtypes: present, pipeline: info.pipeline_tag || '' };
  } catch (e) {
    return { ...base, ok: false, error: e.message || 'unreachable' };
  }
}

/* Parse the pinned src/config.ts without executing it. */
export function parseWebllmConfig(text) {
  const entries = new Map();
  const starts = [...String(text || '').matchAll(/model_id:\s*["']([^"']+)["']/g)];
  for (let i = 0; i < starts.length; i++) {
    const id = starts[i][1];
    const from = starts[i].index;
    const to = i + 1 < starts.length ? starts[i + 1].index : Math.min(text.length, from + 3000);
    const segment = text.slice(from, to);
    const vram = /vram_required_MB:\s*(\d+)/.exec(segment);
    const feats = /required_features:\s*\[([^\]]*)\]/.exec(segment);
    const features = feats ? [...feats[1].matchAll(/["']([^"']+)["']/g)].map(m => m[1]) : [];
    entries.set(id, { vram: vram ? Number(vram[1]) : 0, features });
  }
  return entries;
}

let webllmConfigText = null;
async function getWebllmConfig(opts = {}) {
  if (webllmConfigText) return webllmConfigText;
  const res = await fetch(WEBLLM_CONFIG, { signal: opts.signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  webllmConfigText = await res.text();
  return webllmConfigText;
}

function checkWebllmModel(id, text) {
  const meta = MODELS.webgpu.find(m => m.id === id);
  const base = { id, label: meta?.label || id };
  const entries = parseWebllmConfig(text);
  const entry = entries.get(id);
  if (!entry) return { ...base, ok: false, error: `Not in WebLLM ${LIB_VERSIONS.webllm}` };
  if (meta) {
    if (meta.size && entry.vram && meta.size !== entry.vram) {
      return { ...base, ok: false, vram: entry.vram, error: `Catalog VRAM ${meta.size} MB ≠ WebLLM ${entry.vram} MB` };
    }
    const expected = [...(meta.features || [])].sort().join(',');
    const actual = [...entry.features].sort().join(',');
    if (expected !== actual) {
      return { ...base, ok: false, vram: entry.vram, error: `Catalog features [${expected}] ≠ WebLLM [${actual}]` };
    }
  }
  return { ...base, ok: true, vram: entry.vram, features: entry.features };
}

export async function verifyWebllmModel(id, opts = {}) {
  try {
    const text = opts.configText || await getWebllmConfig(opts);
    return checkWebllmModel(id, text);
  } catch (e) {
    return { id, ok: false, error: e.message || 'unreachable' };
  }
}

export async function verifyOpenRouter(opts = {}) {
  try {
    const [modelsRes, keyRes] = await Promise.all([
      fetch(OPENROUTER + '/models', { signal: opts.signal }),
      opts.apiKey ? fetch(OPENROUTER + '/key', { signal: opts.signal, headers: { Authorization: 'Bearer ' + opts.apiKey } }) : Promise.resolve(null)
    ]);
    if (!modelsRes.ok) return [{ id: 'openrouter', label: 'OpenRouter', ok: false, error: 'HTTP ' + modelsRes.status }];
    const data = await modelsRes.json();
    const live = new Set((data.data || []).map(m => m.id));
    const results = MODELS.openrouter.map(m => {
      const present = live.has(m.id);
      return { id: m.id, label: m.label || m.id, ok: present, error: present ? undefined : 'Model not available (removed or no longer free)' };
    });
    if (keyRes) {
      let detail = '';
      if (keyRes.ok) {
        const kd = await keyRes.json().catch(() => ({}));
        const limit = kd.data?.limit;
        detail = limit == null ? 'valid' : 'valid · limit ' + limit;
      }
      results.push({
        id: 'openrouter-key', label: 'OpenRouter API key', ok: keyRes.ok,
        detail: keyRes.ok ? detail : undefined,
        error: keyRes.ok ? undefined : 'HTTP ' + keyRes.status
      });
    }
    return results;
  } catch (e) {
    return [{ id: 'openrouter', label: 'OpenRouter', ok: false, error: e.message || 'unreachable' }];
  }
}

export async function verifyServer(opts = {}) {
  const serverUrl = (opts.serverUrl || '').trim();
  const model = (opts.serverModel || '').trim();
  const base = { id: 'server', label: model || 'Local server' };
  if (!serverUrl || !model) return { ...base, ok: false, error: 'Missing server URL or model name' };
  let url;
  try { url = new URL(serverUrl); } catch (e) { return { ...base, ok: false, error: 'Invalid server URL' }; }
  if (!/^https?:$/.test(url.protocol)) return { ...base, ok: false, error: 'Server URL must be http(s)' };
  const openai = /\/v1(\/|$)/.test(url.pathname) || /\/chat\/completions$/.test(url.pathname);
  try {
    if (openai) {
      const res = await fetch(url.origin + '/v1/models', { signal: opts.signal });
      if (!res.ok) return { ...base, ok: false, error: 'HTTP ' + res.status };
      const data = await res.json();
      const ids = (data.data || []).map(m => m.id);
      if (ids.length && !ids.includes(model)) return { ...base, ok: false, error: 'Model not installed on server' };
      return { ...base, ok: true, detail: 'OpenAI-compatible server' };
    }
    const res = await fetch(url.origin + '/api/tags', { signal: opts.signal });
    if (!res.ok) return { ...base, ok: false, error: 'HTTP ' + res.status };
    const data = await res.json();
    const names = (data.models || []).map(m => m.name || m.model).filter(Boolean);
    const found = names.includes(model) || names.some(n => n.startsWith(model + ':'));
    if (!found) return { ...base, ok: false, error: 'Model not installed: ' + model };
    return { ...base, ok: true, detail: 'Ollama · ' + names.length + ' model(s)' };
  } catch (e) {
    return { ...base, ok: false, error: 'Server unreachable or CORS blocked: ' + (e.message || 'network error') };
  }
}

export async function verifyAll(backend = 'transformersjs', opts = {}) {
  const list = MODELS[backend] || [];
  if (backend === 'webgpu') {
    try {
      const text = await getWebllmConfig(opts);
      return list.map(m => checkWebllmModel(m.id, text));
    } catch (e) {
      return list.map(m => ({ id: m.id, label: m.label || m.id, ok: false, error: e.message || 'unreachable' }));
    }
  }
  if (backend === 'openrouter') return verifyOpenRouter(opts);
  if (backend === 'server') return [await verifyServer(opts)];
  return Promise.all(list.map(m => verifyTransformersModel(m.id, opts)));
}
