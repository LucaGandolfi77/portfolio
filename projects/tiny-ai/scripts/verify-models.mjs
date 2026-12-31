#!/usr/bin/env node
/* Live catalogue check against Hugging Face, pinned WebLLM and OpenRouter.
 * Run manually: node projects/tiny-ai/scripts/verify-models.mjs
 */
import { MODELS, LIB_VERSIONS, OPENROUTER } from '../js/config.js';
import { verifyAll } from '../js/verify.js';
import { pickFreeModels } from '../js/backends/openrouter.js';

const timeout = (ms = 30000) => (AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
let failed = 0;

async function checkBackend(backend, title) {
  console.log(`\n${title}`);
  const results = await verifyAll(backend, { signal: timeout(45000) });
  for (const r of results) {
    if (!r.ok) failed++;
    const detail = r.ok
      ? (r.error || r.detail || [r.modelType, r.dtypes?.length ? 'ONNX ' + r.dtypes.join('/') : '', r.vram ? r.vram + ' MB VRAM' : ''].filter(Boolean).join(' · '))
      : (r.error || 'failed');
    console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${r.label || r.id}${detail ? ' — ' + detail : ''}`);
  }
}

await checkBackend('transformersjs', `Transformers.js ${LIB_VERSIONS.transformers} (Hugging Face API + ONNX files + chat templates)`);
await checkBackend('webgpu', `WebLLM ${LIB_VERSIONS.webllm} (pinned v${LIB_VERSIONS.webllm}/src/config.ts)`);
await checkBackend('openrouter', 'OpenRouter fallback IDs');

console.log('\nOpenRouter live free catalogue');
try {
  const res = await fetch(OPENROUTER + '/models', { signal: timeout(30000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const free = pickFreeModels(await res.json());
  console.log(free.length ? free.map(m => `  ${m.id}`).join('\n') : '  (none)');
  if (!free.length) failed++;
} catch (e) {
  failed++;
  console.log('FAIL ' + (e.message || 'unreachable'));
}

console.log(`\n${failed ? failed + ' check(s) failed' : 'All live catalogue checks passed'} (${MODELS.transformersjs.length} Transformers.js, ${MODELS.webgpu.length} WebLLM)`);
if (failed) process.exitCode = 1;
