/* Tiny AI — orchestration and model lifecycle */
import { MODELS, BACKENDS, PRESETS, DEFAULT_SETTINGS } from './config.js';
import { detect, initLang, setLang, getLang, t } from './i18n.js';
import { profile, save, setSettings, setApiKey, newConversation, activeConversation,
  selectConversation, deleteConversation, pushMessage, clearMessages } from './storage.js';
import { detectCapabilities, probeGpu, fitsDevice, modelBlockReason, recommendModel } from './capabilities.js';
import { verifyAll } from './verify.js';
import { ui } from './ui.js';
import * as transformers from './backends/transformers.js';
import * as webllm from './backends/webllm.js';
import * as openrouter from './backends/openrouter.js';
import * as local from './backends/local.js';
import * as glass from './glass.js';

const $ = id => document.getElementById(id);
let caps = detectCapabilities();
let abort = null;
let busy = false;
let lastTokensPerSec = 0;

const REASON_KEYS = {
  webgpu: 'needWebgpu', f16: 'needF16', memory: 'needMemory',
  offline: 'offline', wasm: 'needWasm'
};

function currentModel() {
  return (MODELS[profile.settings.backend] || []).find(m => m.id === profile.settings.model) || null;
}

/* The device selector only affects Transformers.js; WebLLM always needs WebGPU. */
function effectiveCaps(backend = profile.settings.backend, base = caps) {
  if (backend === 'transformersjs' && profile.settings.device === 'wasm') return { ...base, webgpu: false };
  return base;
}
function uiFits(model, c = caps, backend = profile.settings.backend) {
  return fitsDevice(model, effectiveCaps(backend, c), backend);
}
function uiWhy(model, c = caps, backend = profile.settings.backend) {
  const reason = modelBlockReason(model, effectiveCaps(backend, c), backend);
  return reason ? t(REASON_KEYS[reason] || 'unavailable') : '';
}

function ensureSelection({ onlyIfMissing = false } = {}) {
  const backend = profile.settings.backend;
  if (backend === 'server') {
    if (profile.settings.model) setSettings({ model: '' });
    return;
  }
  const list = MODELS[backend] || [];
  if (!list.length) return;
  const cur = list.find(m => m.id === profile.settings.model);
  if (onlyIfMissing ? cur : (cur && uiFits(cur, caps, backend))) return;
  const best = recommendModel(list, effectiveCaps(backend), backend);
  if (best && best.id !== profile.settings.model) setSettings({ model: best.id });
}

function renderAll() {
  ui.renderBackends(profile.settings.backend);
  ui.renderModels(profile.settings.backend, profile.settings.model, caps);
  ui.renderConversations(profile.activeId);
  ui.renderMessages(activeConversation().messages);
  ui.renderCapabilities(caps);
  $('temperature').value = profile.settings.temperature;
  $('temperatureVal').textContent = (+profile.settings.temperature).toFixed(2);
  $('maxTokens').value = profile.settings.maxTokens;
  $('device').value = profile.settings.device;
  $('systemPrompt').value = profile.settings.system || '';
  $('apiKey').value = profile.apiKey;
  $('serverUrl').value = profile.settings.serverUrl || '';
  $('serverModel').value = profile.settings.serverModel || '';
  $('showAdvanced').checked = !!profile.settings.showAdvanced;
  const serverSection = $('serverSection');
  if (serverSection) serverSection.hidden = !(profile.settings.showAdvanced || profile.settings.backend === 'server');
  document.body.dataset.theme = profile.settings.theme || 'dark';
}

function setBackend(id) {
  if (!BACKENDS.some(b => b.id === id)) return;
  const list = MODELS[id] || [];
  const best = recommendModel(list, effectiveCaps(id), id) || list[0] || null;
  setSettings({ backend: id, model: best?.id || '' });
  transformers.clear(); webllm.clear();
  renderAll();
  if (id === 'openrouter') refreshOpenRouterModels();
}
function setModel(id) {
  if (profile.settings.backend !== 'server' && !(MODELS[profile.settings.backend] || []).some(m => m.id === id)) return;
  setSettings({ model: id });
  transformers.clear(); webllm.clear();
  ui.renderModels(profile.settings.backend, id, caps);
}
function preset(id) {
  const p = PRESETS.find(x => x.id === id); if (!p) return;
  setSettings({ temperature: p.temperature, maxTokens: p.maxTokens, system: p.system });
  renderAll(); ui.toast(p[getLang()]);
}

async function refreshOpenRouterModels() {
  await openrouter.refreshModels();
  if (profile.settings.backend !== 'openrouter') return;
  const list = MODELS.openrouter || [];
  if (!list.some(m => m.id === profile.settings.model)) {
    const best = recommendModel(list, effectiveCaps('openrouter'), 'openrouter');
    if (best) setSettings({ model: best.id });
  }
  renderAll();
}

function stop() { abort?.abort(); abort = null; ui.hideTyping(); ui.removeStreaming(); busy = false; $('sendBtn').textContent = t('send'); }

async function send() {
  if (busy) { stop(); return; }
  const text = $('prompt').value.trim();
  if (!text) return;
  const backend = profile.settings.backend;
  const model = currentModel();
  if (backend !== 'server' && !model) { ui.toast(t('noModels')); return; }
  if (backend === 'server' && (!profile.settings.serverUrl || !profile.settings.serverModel)) { ui.toast(t('serverNotConfigured')); return; }

  busy = true;
  $('prompt').value = ''; $('prompt').style.height = 'auto';
  $('sendBtn').textContent = t('stop');
  abort = new AbortController();
  const signal = abort.signal;

  pushMessage('user', text);
  ui.renderMessages(activeConversation().messages);
  ui.typing(t('thinking'));

  const started = performance.now();
  let out = '', streamStarted = false;
  const onToken = (delta, full) => {
    if (!streamStarted) { streamStarted = true; ui.hideTyping(); }
    ui.appendStreaming(full);
  };
  try {
    const common = {
      messages: activeConversation().messages.filter(m => m.role !== 'system').map(({ role, content }) => ({ role, content })),
      modelId: profile.settings.model,
      maxTokens: profile.settings.maxTokens,
      temperature: profile.settings.temperature,
      system: profile.settings.system,
      signal, onToken
    };
    switch (backend) {
      case 'transformersjs':
        out = await transformers.generate({ ...common, device: profile.settings.device, onProgress: m => ui.typing(m) });
        break;
      case 'webgpu':
        out = await webllm.generate({ ...common, onProgress: m => ui.typing(m) });
        break;
      case 'openrouter':
        out = await openrouter.generate({ ...common, apiKey: profile.apiKey });
        break;
      case 'server':
        out = await local.serverGenerate({
          ...common,
          serverUrl: profile.settings.serverUrl,
          serverModel: profile.settings.serverModel
        });
        break;
    }
    ui.hideTyping();
    lastTokensPerSec = Math.max(1, Math.round(out.length / 4 / Math.max(0.1, (performance.now() - started) / 1000)));
    const label = model?.label || (backend === 'server' ? profile.settings.serverModel : '') || 'AI';
    const meta = `${label} · ${lastTokensPerSec} ${t('tokensPerSec')}`;
    ui.finishStreaming(meta);
    pushMessage('assistant', out, meta);
    ui.renderMessages(activeConversation().messages);
  } catch (e) {
    ui.hideTyping(); ui.removeStreaming();
    if (e.name === 'AbortError') ui.toast(t('stop'));
    else { pushMessage('system', t('errors') + ': ' + (e.message || e)); ui.renderMessages(activeConversation().messages); }
  } finally {
    busy = false; abort = null;
    $('sendBtn').textContent = t('send');
    $('prompt').focus();
  }
}

async function verify() {
  ui.dialog(t('verify'), `<p>${ui.esc(t('verifyHint'))}</p>`, [
    { label: t('cancel') },
    { label: t('verify'), primary: true, fn: async () => {
      ui.typing('Verifica…');
      const res = await verifyAll(profile.settings.backend, {
        signal: AbortSignal.timeout?.(30000),
        apiKey: profile.apiKey,
        serverUrl: profile.settings.serverUrl,
        serverModel: profile.settings.serverModel
      });
      ui.hideTyping();
      const rows = res.length ? res.map(r => {
        const label = r.label || String(r.id || '').split('/').pop() || '—';
        const detail = r.error || r.detail || (r.modelType ? `ONNX ${(r.dtypes || []).join(', ')} · ${r.modelType}` : '');
        const icon = r.skipped ? '•' : r.ok ? '✅' : '❌';
        return `<li><b>${ui.esc(label)}</b>: ${icon}${detail ? ' ' + ui.esc(detail) : ''}</li>`;
      }).join('') : `<li>${ui.esc(t('noModels'))}</li>`;
      ui.dialog(t('verify'), `<ul>${rows}</ul>`, [{ label: t('ok'), primary: true }]);
    } }
  ]);
}

async function clearCache() {
  ui.dialog(t('confirmClear'), `<p>${t('confirmClear')}</p>`, [
    { label: t('cancel') },
    { label: t('ok'), primary: true, fn: async () => {
      let n = 0;
      for (const key of await caches.keys()) {
        if (/webllm|mlc|transformers|onnx|huggingface/i.test(key)) { await caches.delete(key); n++; }
      }
      try {
        for (const db of await indexedDB.databases()) {
          if (/webllm|mlc|transformers/i.test(db.name || '')) { indexedDB.deleteDatabase(db.name); n++; }
        }
      } catch (e) {}
      transformers.clear(); webllm.clear();
      ui.toast(`Cache: ${n}`);
    } }
  ]);
}

async function refreshCapabilities() {
  const gpu = await probeGpu();
  caps = { ...caps, ...gpu };
  ensureSelection();
  renderAll();
}

initLang(detect());
ui.initUI({
  send, stop,
  newChat: () => { newConversation(); renderAll(); },
  clearChat: () => { clearMessages(); renderAll(); },
  setBackend, setModel, preset,
  lang: () => setLang(getLang() === 'en' ? 'it' : 'en'),
  theme: () => { setSettings({ theme: (profile.settings.theme === 'dark' ? 'light' : 'dark') }); document.body.dataset.theme = profile.settings.theme; },
  advanced: v => { setSettings({ showAdvanced: v }); renderAll(); },
  temperature: v => setSettings({ temperature: v }),
  maxTokens: v => setSettings({ maxTokens: v }),
  system: v => setSettings({ system: v }),
  device: v => { setSettings({ device: v }); transformers.clear(); webllm.clear(); ensureSelection(); renderAll(); },
  apiKey: v => setApiKey(v),
  serverUrl: v => setSettings({ serverUrl: v }),
  serverModel: v => setSettings({ serverModel: v }),
  verify, clearCache,
  fits: uiFits,
  why: uiWhy,
  selectConv: id => { selectConversation(id); renderAll(); },
  deleteConv: id => { deleteConversation(id); renderAll(); },
  renderAll
});

/* Migrate old/removed selections without overriding a valid saved WebLLM model before GPU probing. */
if (!BACKENDS.some(b => b.id === profile.settings.backend)) {
  setSettings({ backend: DEFAULT_SETTINGS.backend, model: DEFAULT_SETTINGS.model });
}
if (profile.settings.backend === 'server') ensureSelection({ onlyIfMissing: false });
else if (profile.settings.backend !== 'openrouter') ensureSelection({ onlyIfMissing: true });
else if (!profile.settings.model) ensureSelection({ onlyIfMissing: true });

renderAll();
glass.enable(document.querySelector('.topbar'), 22, 16);
glass.enable(document.querySelector('.model-bar'), 20, 14);

refreshCapabilities();
if (profile.settings.backend === 'openrouter') refreshOpenRouterModels();
window.addEventListener('online', () => { caps = { ...caps, online: true }; ensureSelection(); renderAll(); });
window.addEventListener('offline', () => { caps = { ...caps, online: false }; renderAll(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
