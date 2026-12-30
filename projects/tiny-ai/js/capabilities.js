/* Tiny AI — device capability detection and model compatibility (pure-ish) */

export function detectCapabilities(nav = typeof navigator !== 'undefined' ? navigator : {}, win = typeof window !== 'undefined' ? window : {}) {
  return {
    webgpu: !!nav.gpu && win.isSecureContext !== false,
    webnn: !!nav.webnn,
    wasm: typeof WebAssembly !== 'undefined',
    cores: nav.hardwareConcurrency || 4,
    memoryGB: nav.deviceMemory || 0,
    online: nav.onLine !== false,
    secure: win.isSecureContext !== false,
    /* Filled by probeGpu() / gpuCapabilities(); false until the adapter is inspected. */
    shaderF16: false,
    gpuName: ''
  };
}

/* Pure adapter inspection, separated from async WebGPU probing for testability. */
export function gpuCapabilities(adapter) {
  if (!adapter) return { webgpu: false, shaderF16: false, gpuName: '' };
  const features = adapter.features;
  const has = f => typeof features?.has === 'function' ? features.has(f) : Array.isArray(features) && features.includes(f);
  const info = adapter.info || {};
  return {
    webgpu: true,
    shaderF16: has('shader-f16'),
    gpuName: [info.vendor, info.architecture, info.description, info.device].filter(Boolean).join(' ')
  };
}

export async function probeGpu(nav = typeof navigator !== 'undefined' ? navigator : {}, win = typeof window !== 'undefined' ? window : {}) {
  const empty = { webgpu: false, shaderF16: false, gpuName: '' };
  if (!nav?.gpu || win?.isSecureContext === false) return empty;
  try {
    const adapter = await nav.gpu.requestAdapter();
    return gpuCapabilities(adapter);
  } catch (e) {
    return empty;
  }
}

/*
 * Returns '' when the model can run, otherwise a stable reason code.
 * `backend` matters: WebLLM always needs WebGPU, Transformers.js can fall back to WASM.
 */
export function modelBlockReason(model, caps, backend = 'transformersjs') {
  if (!model) return 'memory';
  if (model.tier === 'cloud' || backend === 'openrouter') return caps.online === false ? 'offline' : '';

  const webllm = backend === 'webgpu';
  const declared = Array.isArray(model.devices) ? model.devices : null;
  const needsWebgpu = webllm || (model.requires || []).includes('webgpu') || (declared && !declared.includes('wasm'));

  if (needsWebgpu) {
    if (!caps.webgpu) return 'webgpu';
    if ((model.features || []).includes('shader-f16') && caps.shaderF16 !== true) return 'f16';
    if (webllm && caps.memoryGB && model.size && model.size > caps.memoryGB * 1024 * 0.8) return 'memory';
    return '';
  }

  if (declared && !caps.webgpu && !declared.includes('wasm')) return 'webgpu';
  if (declared && !caps.webgpu && caps.wasm === false) return 'wasm';

  if (caps.webgpu && (!declared || declared.includes('webgpu'))) return '';

  /* WASM-only fallback: tier and known RAM decide what is realistic. */
  if (model.tier === 'tiny') return caps.wasm === false ? 'wasm' : '';
  if (model.tier === 'small') return (model.size || 0) <= 500 ? '' : 'memory';
  if (model.tier === 'medium') {
    if (caps.memoryGB >= 4) return '';
    if (caps.memoryGB === 0 && (model.size || 0) <= 800) return '';
    return 'memory';
  }
  if (model.tier === 'large') return caps.memoryGB >= 8 ? '' : 'memory';
  return '';
}

export function fitsDevice(model, caps, backend = 'transformersjs') {
  return !!model && modelBlockReason(model, caps, backend) === '';
}

export function recommendModel(list, caps, backend = 'transformersjs') {
  const usable = (list || []).filter(m => fitsDevice(m, caps, backend));
  if (!usable.length) return null;
  if (backend === 'webgpu') {
    return usable.find(m => !(m.features || []).includes('shader-f16'))
      || usable[0];
  }
  return usable.find(m => m.id.includes('SmolLM2-135M-Instruct-ONNX-GQA'))
    || usable.find(m => m.tier === 'small' && m.id.includes('SmolLM2-135M'))
    || usable.find(m => m.tier === 'small')
    || usable[0];
}

export function formatSize(mb) {
  if (!mb) return '—';
  return mb >= 1000 ? (mb / 1000).toFixed(1) + ' GB' : Math.round(mb) + ' MB';
}
