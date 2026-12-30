/**
 * model.js — local, cached MediaPipe Tasks Vision HandLandmarker loader.
 * Downloads bundle + WASM + hand model with real progress, stores bytes in
 * Cache Storage for instant/offline next runs, tries GPU then falls back CPU.
 */

const CACHE_NAME = 'rps-vision-v1';
const VISION = new URL('../../_vision/', import.meta.url).href;

const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11
]);

export function detectSimd(wasm = globalThis.WebAssembly) {
  try { return !!(wasm && wasm.validate && wasm.validate(SIMD_PROBE)); } catch { return false; }
}

export function fileManifest(simd = true) {
  return {
    engine: {
      url: VISION + 'mediapipe/vision_bundle.js',
      bytes: 139953,
      type: 'text/javascript',
      phase: 'engine'
    },
    loader: {
      url: VISION + (simd ? 'mediapipe/wasm/vision_wasm_internal.js' : 'mediapipe/wasm/vision_wasm_nosimd_internal.js'),
      bytes: simd ? 203819 : 203672,
      type: 'text/javascript',
      phase: 'wasm'
    },
    wasm: {
      url: VISION + (simd ? 'mediapipe/wasm/vision_wasm_internal.wasm' : 'mediapipe/wasm/vision_wasm_nosimd_internal.wasm'),
      bytes: simd ? 9502124 : 9376240,
      type: 'application/wasm',
      phase: 'wasm'
    },
    model: {
      url: VISION + 'models/hand_landmarker.task',
      bytes: 7819105,
      type: 'application/octet-stream',
      phase: 'model'
    }
  };
}

async function openCache() {
  try {
    if (typeof caches === 'undefined') return null;
    return await caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

async function fetchCached(url, { bytes, type, signal, cache, onChunk }) {
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit) {
        const buffer = await hit.arrayBuffer();
        onChunk?.(buffer.byteLength, buffer.byteLength, true);
        return { buffer, cached: true };
      }
    } catch {
      /* ignore corrupt cache and fetch */
    }
  }
  const response = await fetch(url, { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const total = Number(response.headers.get('content-length')) || bytes || 0;
  let buffer;
  if (response.body && typeof response.body.getReader === 'function' && onChunk) {
    const reader = response.body.getReader();
    const chunks = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onChunk(loaded, total, false);
    }
    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
  } else {
    buffer = await response.arrayBuffer();
    onChunk?.(buffer.byteLength, buffer.byteLength || total, false);
  }
  if (cache) {
    try {
      await cache.put(url, new Response(buffer, { headers: { 'Content-Type': type } }));
    } catch {
      /* storage full / private mode: continue without persistent cache */
    }
  }
  return { buffer, cached: false };
}

function concatBlobUrl(buffer, type) {
  return URL.createObjectURL(new Blob([buffer], { type }));
}

/**
 * Load the local HandLandmarker.
 * @param {object} opts
 * @param {(p:{phase:string,percent:number,loaded:number,total:number,cached:boolean})=>void} opts.onProgress
 * @param {AbortSignal} opts.signal
 * @param {boolean} opts.fresh delete the model cache first (retry after error)
 */
export async function loadHandModel({ onProgress = () => {}, signal, fresh = false } = {}) {
  let cache = await openCache();
  if (fresh && cache) {
    try { await caches.delete(CACHE_NAME); } catch { /* ignore */ }
    cache = await openCache();
  }
  const simd = detectSimd();
  const manifest = fileManifest(simd);
  const entries = Object.entries(manifest);
  const total = entries.reduce((sum, [, meta]) => sum + meta.bytes, 0);
  const progressByKey = Object.fromEntries(entries.map(([key, meta]) => [key, { loaded: 0, total: meta.bytes }]));
  let allCached = true;
  let anyFetched = false;
  let phase = 'engine';

  const emit = () => {
    const loaded = Object.values(progressByKey).reduce((sum, item) => sum + item.loaded, 0);
    onProgress({
      phase,
      percent: Math.min(1, total ? loaded / total : 0),
      loaded,
      total,
      cached: allCached && !anyFetched
    });
  };

  emit();
  const buffers = {};
  for (const [key, meta] of entries) {
    if (signal?.aborted) throw new DOMException('Loading aborted', 'AbortError');
    phase = meta.phase;
    emit();
    const result = await fetchCached(meta.url, {
      bytes: meta.bytes,
      type: meta.type,
      signal,
      cache,
      onChunk(loaded, chunkTotal, cached) {
        progressByKey[key] = { loaded, total: chunkTotal || meta.bytes };
        emit();
      }
    });
    if (!result.cached) {
      allCached = false;
      anyFetched = true;
    }
    buffers[key] = result.buffer;
  }

  phase = 'init';
  emit();
  if (signal?.aborted) throw new DOMException('Loading aborted', 'AbortError');

  const urls = {
    bundle: concatBlobUrl(buffers.engine, 'text/javascript'),
    loader: concatBlobUrl(buffers.loader, 'text/javascript'),
    wasm: concatBlobUrl(buffers.wasm, 'application/wasm')
  };
  let vision;
  try {
    vision = await import(/* @vite-ignore */ urls.bundle);
  } catch (error) {
    Object.values(urls).forEach((url) => { try { URL.revokeObjectURL(url); } catch {} });
    throw error;
  }
  const fileset = {
    wasmLoaderPath: urls.loader,
    wasmBinaryPath: urls.wasm
  };
  const modelBytes = new Uint8Array(buffers.model);
  const baseOptions = (delegate) => ({
    modelAssetBuffer: modelBytes,
    delegate
  });
  const options = (delegate) => ({
    baseOptions: baseOptions(delegate),
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.55,
    minTrackingConfidence: 0.55
  });

  let landmarker = null;
  let delegate = 'GPU';
  try {
    landmarker = await createWithTimeout(vision.HandLandmarker, fileset, options('GPU'), 20000);
  } catch {
    delegate = 'CPU';
    landmarker = await createWithTimeout(vision.HandLandmarker, fileset, options('CPU'), 20000);
  }

  const close = () => {
    try { landmarker?.close?.(); } catch {}
    Object.values(urls).forEach((url) => { try { URL.revokeObjectURL(url); } catch {} });
  };

  onProgress({ phase: 'done', percent: 1, loaded: total, total, cached: allCached });
  return { landmarker, delegate, cached: allCached, simd, close };
}

function createWithTimeout(TaskClass, fileset, options, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Model initialization timed out'));
    }, timeoutMs);
    Promise.resolve()
      .then(() => TaskClass.createFromOptions(fileset, options))
      .then((value) => {
        if (settled) { try { value?.close?.(); } catch {} return; }
        settled = true;
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      });
  });
}
