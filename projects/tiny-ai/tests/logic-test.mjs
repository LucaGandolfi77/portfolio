import { test, eq, ok, summary } from '../../../games/_kit/test-harness.js';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};
globalThis.window = { addEventListener() {}, dispatchEvent() {}, isSecureContext: true };
globalThis.document = { documentElement: { lang: '' }, querySelectorAll: () => [] };

const { MODELS, BACKENDS, TIERS, PRESETS, STR, DEFAULT_SETTINGS,
  LIB_VERSIONS, TRANSFORMERS_URL, WEBLLM_URL, WEBLLM_CONFIG } = await import(join(ROOT, 'js/config.js'));
const caps = await import(join(ROOT, 'js/capabilities.js'));
const md = await import(join(ROOT, 'js/markdown.js'));
const storage = await import(join(ROOT, 'js/storage.js'));
const verify = await import(join(ROOT, 'js/verify.js'));
const openrouter = await import(join(ROOT, 'js/backends/openrouter.js'));

let passed = 0, total = 0;
const cases = [];
const run = (n, fn) => cases.push([n, fn]);

// ---- verified model catalogue ----
run('all local model ids exist and are marked verified', () => {
  ['transformersjs','webgpu'].forEach(b => {
    ok(MODELS[b].length >= 10, b);
    MODELS[b].forEach(m => ok(m.verified === true, m.id));
  });
});
run('default is a real instruct chat model, not TinyStories', () => {
  const m = MODELS.transformersjs.find(x => x.id === DEFAULT_SETTINGS.model);
  ok(m, 'default model in catalogue');
  eq(m.chat, true);
  ok(!DEFAULT_SETTINGS.model.includes('TinyStories'));
  ok(!MODELS.transformersjs.some(x => x.id.includes('TinyStories')), 'no story-only models');
  ok(MODELS.transformersjs.some(x => x.id === 'onnx-community/SmolLM2-135M-Instruct-ONNX-GQA'));
  ok(!MODELS.transformersjs.some(x => x.id === 'onnx-community/SmolLM2-135M-Instruct-ONNX'));
});
run('broken or obsolete models were replaced', () => {
  const ids = MODELS.transformersjs.map(m => m.id);
  ok(!ids.includes('onnx-community/Qwen3.5-2B-ONNX'), 'multimodal Qwen removed');
  ok(!ids.includes('onnx-community/Qwen3-0.6B-ONNX'), 'old Qwen replaced by OPT variant');
  ok(ids.includes('onnx-community/Qwen3-0.6B-ONNX-OPT'));
  ok(ids.includes('onnx-community/LFM3-1.7B-ONNX'));
  ok(ids.includes('onnx-community/functiongemma-270m-it-ONNX'));
  ok(ids.includes('onnx-community/Qwen2.5-0.5B-Instruct'));
  ok(ids.includes('onnx-community/Qwen3.5-0.8B-Text-ONNX'));
  const qwen4b = MODELS.transformersjs.find(m => m.id === 'onnx-community/Qwen3-4B-ONNX');
  ok(qwen4b && qwen4b.devices.length === 1 && qwen4b.devices[0] === 'webgpu', 'Qwen3 4B is WebGPU-only');
});
run('Transformers.js metadata is coherent (no invalid dtypes)', () => {
  const validDtypes = new Set(['q4f16','q4','fp16']);
  const validDevices = new Set(['webgpu','wasm']);
  for (const m of MODELS.transformersjs) {
    eq(m.chat, true, m.id);
    ok(TIERS[m.tier], m.id + ' tier');
    ok(m.size > 0, m.id + ' size');
    ok(Array.isArray(m.dtypes) && m.dtypes.length > 0, m.id + ' dtypes');
    ok(m.dtypes.every(d => validDtypes.has(d)), m.id + ' valid dtypes');
    ok(!m.dtypes.includes('q8f16'), m.id + ' no q8f16');
    ok(Array.isArray(m.devices) && m.devices.length > 0, m.id + ' devices');
    ok(m.devices.every(d => validDevices.has(d)), m.id + ' valid devices');
    if (m.devices.includes('wasm')) ok(m.dtypes.includes('q4'), m.id + ' WASM requires q4');
    if (!m.devices.includes('wasm')) ok(m.dtypes.includes('q4f16'), m.id + ' WebGPU-only needs q4f16');
  }
});
run('WebLLM metadata has accurate VRAM, tiers and feature requirements', () => {
  for (const m of MODELS.webgpu) {
    eq(m.vram, true, m.id);
    ok(m.size > 0, m.id + ' vram size');
    const expectedTier = m.size < 500 ? 'small' : m.size < 2000 ? 'medium' : 'large';
    eq(m.tier, expectedTier, m.id + ' tier from VRAM');
    ok((m.features || []).every(f => f === 'shader-f16'), m.id + ' features');
  }
  const byId = id => MODELS.webgpu.find(m => m.id === id);
  eq(byId('Qwen3-0.6B-q4f16_1-MLC').size, 1403);
  ok(byId('SmolLM2-135M-Instruct-q0f16-MLC').features.includes('shader-f16'));
  ok(byId('Qwen3.5-0.8B-q4f16_1-MLC'));
  ok(byId('Qwen3.5-2B-q4f16_1-MLC'));
  ok(byId('gemma-4-E2B-it-q4f16_1-MLC'));
  ok(byId('SmolLM3-3B-q4f16_1-MLC'));
  ok(!byId('LFM3-1.7B-q4f16_1-MLC'), 'LFM3 is not in WebLLM 0.2.89');
});
run('OpenRouter fallback is free; discovery keeps only free text models', () => {
  ok(MODELS.openrouter.length >= 3);
  ok(MODELS.openrouter.every(m => m.id.endsWith(':free')));
  const picked = openrouter.pickFreeModels({ data: [
    { id:'a/chat:free', name:'A Chat (free)', pricing:{ prompt:'0', completion:'0' }, architecture:{ modality:'text->text' } },
    { id:'b/paid:free', name:'B Paid', pricing:{ prompt:'0.1', completion:'0' }, architecture:{ modality:'text->text' } },
    { id:'c/image:free', name:'C Image', pricing:{ prompt:'0', completion:'0' }, architecture:{ modality:'text->image' } },
    { id:'d/audio:free', name:'D Audio', pricing:{ prompt:'0', completion:'0' }, architecture:{ modality:'audio->text' } },
    { id:'e/multimodal:free', name:'E Vision (free)', pricing:{ prompt:'0', completion:'0' }, architecture:{ modality:'text+image->text' } },
    { id:'a/chat:free', name:'Duplicate', pricing:{ prompt:'0', completion:'0' }, architecture:{ modality:'text->text' } }
  ] });
  eq(picked.length, 2);
  eq(picked.map(x => x.id).join(','), 'a/chat:free,e/multimodal:free');
  eq(picked[0].label, 'A Chat');
  eq(picked[0].tier, 'cloud');
});
run('backends include local, cloud and advanced server; 4 presets', () => {
  eq(BACKENDS.length, 4);
  ok(BACKENDS.some(b => b.id === 'transformersjs'));
  ok(BACKENDS.some(b => b.id === 'webgpu'));
  ok(BACKENDS.some(b => b.id === 'openrouter'));
  ok(BACKENDS.some(b => b.id === 'server' && b.advanced));
  ok(!BACKENDS.some(b => b.id === 'webllm'), 'fake WebLLM socket removed');
  eq(BACKENDS.filter(b => b.advanced).length, 1);
  eq(PRESETS.length, 4);
});
run('library versions are pinned', () => {
  eq(LIB_VERSIONS.transformers, '4.4.0');
  eq(LIB_VERSIONS.webllm, '0.2.89');
  ok(TRANSFORMERS_URL.includes('@huggingface/transformers@4.4.0'));
  ok(!/transformers@4$/.test(TRANSFORMERS_URL));
  ok(WEBLLM_URL.includes('@mlc-ai/web-llm@0.2.89'));
  ok(WEBLLM_CONFIG.includes('/v0.2.89/'));
});

// ---- verification helpers ----
run('availableOnnxDtypes checks exact model files', () => {
  const tree = [{ path:'onnx/model_q4f16.onnx' }, { path:'onnx/model_q4.onnx_data' }, { path:'onnx/model_q4.onnx' }];
  const r = verify.availableOnnxDtypes(tree, ['q4f16','q4','fp16']);
  eq(r.present.join(','), 'q4f16,q4');
  eq(r.missing.join(','), 'fp16');
  const multimodal = [{ path:'onnx/decoder_model_merged_q4f16.onnx' }, { path:'onnx/vision_encoder_q4.onnx' }];
  eq(verify.availableOnnxDtypes(multimodal, ['q4f16','q4']).present.length, 0);
});
run('parseWebllmConfig reads VRAM and required features', () => {
  const sample = `
    {
      model: "x",
      model_id: "Alpha-1B-q4f16_1-MLC",
      vram_required_MB: 1234,
      required_features: ["shader-f16"],
    },
    {
      model: "y",
      model_id: "Beta-2B-q4f16_1-MLC",
      vram_required_MB: 2048,
    }`;
  const entries = verify.parseWebllmConfig(sample);
  eq(entries.size, 2);
  eq(entries.get('Alpha-1B-q4f16_1-MLC').vram, 1234);
  eq(entries.get('Alpha-1B-q4f16_1-MLC').features.join(','), 'shader-f16');
  eq(entries.get('Beta-2B-q4f16_1-MLC').vram, 2048);
  eq(entries.get('Beta-2B-q4f16_1-MLC').features.length, 0);
});

// ---- capabilities ----
run('capability detection has expected fields', () => {
  const c = caps.detectCapabilities({ gpu: true, hardwareConcurrency: 8, deviceMemory: 8, onLine: true }, { isSecureContext: true });
  eq(c.webgpu, true); eq(c.cores, 8); eq(c.memoryGB, 8); eq(c.shaderF16, false);
});
run('gpuCapabilities detects shader-f16 from adapter features', () => {
  const yes = caps.gpuCapabilities({ features: new Set(['shader-f16']), info: { vendor: 'apple', architecture: 'metal' } });
  eq(yes.webgpu, true); eq(yes.shaderF16, true); ok(yes.gpuName.includes('apple'));
  const no = caps.gpuCapabilities({ features: new Set() });
  eq(no.webgpu, true); eq(no.shaderF16, false);
  eq(caps.gpuCapabilities(null).webgpu, false);
});
run('WebLLM models require WebGPU and their adapter features', () => {
  const withF16 = { ...caps.detectCapabilities({ gpu: true, deviceMemory: 8 }, {}), webgpu: true, shaderF16: true };
  const withoutF16 = { ...withF16, shaderF16: false };
  const noGpu = caps.detectCapabilities({ deviceMemory: 8 }, {});
  const tiny = MODELS.webgpu.find(m => m.id === 'SmolLM2-135M-Instruct-q0f16-MLC');
  const gemma = MODELS.webgpu.find(m => m.id === 'gemma3-1b-it-q4f16_1-MLC');
  ok(!caps.fitsDevice(tiny, noGpu, 'webgpu'), 'no WebGPU');
  ok(!caps.fitsDevice(tiny, withoutF16, 'webgpu'), 'missing shader-f16');
  ok(caps.fitsDevice(tiny, withF16, 'webgpu'), 'f16 adapter');
  ok(caps.fitsDevice(gemma, withoutF16, 'webgpu'), 'model without f16 requirement');
  eq(caps.modelBlockReason(tiny, withoutF16, 'webgpu'), 'f16');
  eq(caps.modelBlockReason(tiny, noGpu, 'webgpu'), 'webgpu');
});
run('WebGPU-only Transformers models stay disabled on WASM', () => {
  const qwen4 = MODELS.transformersjs.find(m => m.id === 'onnx-community/Qwen3-4B-ONNX');
  const noGpu8 = { ...caps.detectCapabilities({ deviceMemory: 8, hardwareConcurrency: 8 }, {}), wasm: true };
  ok(!caps.fitsDevice(qwen4, noGpu8, 'transformersjs'));
  eq(caps.modelBlockReason(qwen4, noGpu8, 'transformersjs'), 'webgpu');
  ok(caps.fitsDevice(qwen4, { ...noGpu8, webgpu: true }, 'transformersjs'));
  const tiny = MODELS.transformersjs.find(m => m.id === 'onnx-community/SmolLM2-135M-Instruct-ONNX-GQA');
  ok(caps.fitsDevice(tiny, noGpu8, 'transformersjs'), '135M works on WASM');
  ok(!caps.fitsDevice({ ...tiny, tier: 'large', size: 2600 }, caps.detectCapabilities({ deviceMemory: 2 }, {}), 'transformersjs'));
});
run('cloud models need network; recommendation respects WebGPU features', () => {
  const cloud = MODELS.openrouter[0];
  ok(caps.fitsDevice(cloud, caps.detectCapabilities({ onLine: false }, {}), 'openrouter') === false);
  ok(caps.fitsDevice(cloud, caps.detectCapabilities({ onLine: true }, {}), 'openrouter'));
  const c = { ...caps.detectCapabilities({ gpu: true, deviceMemory: 8 }, {}), webgpu: true, shaderF16: false };
  const rec = caps.recommendModel(MODELS.webgpu, c, 'webgpu');
  ok(rec && !(rec.features || []).includes('shader-f16'), 'picks a model runnable without shader-f16');
  const cWasm = caps.detectCapabilities({ deviceMemory: 2 }, {});
  const recT = caps.recommendModel(MODELS.transformersjs, cWasm, 'transformersjs');
  ok(recT && recT.id.includes('SmolLM2-135M-Instruct-ONNX-GQA'));
});
run('formatSize shows MB and GB', () => {
  eq(caps.formatSize(15), '15 MB');
  eq(caps.formatSize(1500), '1.5 GB');
});

// ---- markdown safety ----
run('markdown escapes HTML', () => {
  const out = md.render('<script>alert(1)</script>');
  ok(out.includes('&lt;script&gt;'));
  ok(!out.includes('<script>'));
});
run('markdown renders code blocks', () => {
  const out = md.render('```js\nconst x = 1;\n```');
  ok(out.includes('code-block'));
  ok(out.includes('data-copy'));
});

// ---- storage ----
run('conversations and settings persist', () => {
  store.clear(); storage.resetAll();
  storage.newConversation();
  storage.pushMessage('user', 'Ciao');
  storage.pushMessage('assistant', 'Salve!');
  eq(storage.profile.conversations.length, 1);
  eq(storage.activeConversation().messages.length, 2);
  eq(storage.activeConversation().title, 'Ciao');
  storage.setSettings({ temperature: 0.3, serverUrl: 'http://127.0.0.1:11434/api/chat', serverModel: 'llama3.2' });
  eq(storage.profile.settings.temperature, 0.3);
  eq(storage.profile.settings.serverUrl, 'http://127.0.0.1:11434/api/chat');
  eq(storage.profile.settings.serverModel, 'llama3.2');
});
run('deleteConversation removes it', () => {
  storage.resetAll();
  storage.newConversation();
  storage.deleteConversation(storage.profile.activeId);
  eq(storage.profile.conversations.length, 0);
});

// ---- structure ----
run('EN/IT dictionaries aligned', () => {
  eq(Object.keys(STR.en).sort().join(','), Object.keys(STR.it).sort().join(','));
  ok(Object.values(STR.en).every(v => typeof v === 'string' && v.length));
  ok(Object.values(STR.it).every(v => typeof v === 'string' && v.length));
});
run('modules, backends and SW assets exist', () => {
  ['config','i18n','storage','capabilities','verify','markdown','glass','ui','main'].forEach(n =>
    ok(existsSync(join(ROOT, 'js', n + '.js')), 'js/' + n + '.js'));
  ['transformers','webllm','openrouter','local'].forEach(n =>
    ok(existsSync(join(ROOT, 'js/backends', n + '.js')), 'backends/' + n));
  ['icon.svg','icons/icon-192.png','icons/icon-512.png','css/app.css'].forEach(p =>
    ok(existsSync(join(ROOT, p)), p));
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  ['capabilities','verify','backends/openrouter.js','backends/transformers.js','backends/webllm.js','backends/local.js'].forEach(f =>
    ok(sw.includes(f), f));
});
run('HTML has canonical, shell, server settings and no CDN fonts', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  ok(html.includes('rel="canonical"'));
  ok(html.includes('data-project-shell'));
  ok(!html.includes('fonts.googleapis.com'));
  ok(html.indexOf('<script src="../_shared/shell.js"') < html.indexOf('</html>'));
  ok(html.includes('id="serverUrl"') && html.includes('id="serverModel"'));
});
run('manifest has icons and scope', () => {
  const m = JSON.parse(readFileSync(join(ROOT, 'manifest.webmanifest'), 'utf8'));
  eq(m.scope, './'); ok(m.icons.length >= 2);
});

for (const [n, fn] of cases) { total++; if (test(n, fn)) passed++; }
summary(passed, total);
