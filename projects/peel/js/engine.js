/*
 * Peel — browser engine facade.
 * Two lazy model packs share one inference worker:
 *  - MODNet (people, automatic): 25.9 MB
 *  - MobileSAM (tap a dog/object): 14.1 MB vision encoder + 4.7 MB decoder
 * Models are self-hosted, downloaded once with progress and kept in CacheStorage.
 */

import { resizeRgbaBox, rgbaToNchw, targetDimensions } from './matte.js';

export const MODEL_URL = new URL('../models/modnet.onnx', import.meta.url).href;
export const SAM_VISION_URL = new URL('../models/mobilesam_vision_quantized.onnx', import.meta.url).href;
export const SAM_DECODER_URL = new URL('../models/mobilesam_decoder_quantized.onnx', import.meta.url).href;
export const ENGINE_CACHE = 'peel-engine-v1';
export const MODEL_BYTES = 25888640;
export const SAM_VISION_BYTES = 14106884;
export const SAM_DECODER_BYTES = 4675484;
export const TAP_BYTES = SAM_VISION_BYTES + SAM_DECODER_BYTES;

async function openCache() {
  try {
    if (typeof caches === 'undefined') return null;
    return await caches.open(ENGINE_CACHE);
  } catch {
    return null;
  }
}

async function cacheHas(urls) {
  try {
    if (typeof caches === 'undefined' || !(await caches.has(ENGINE_CACHE))) return false;
    const cache = await caches.open(ENGINE_CACHE);
    for (const url of urls) {
      if (!(await cache.match(url))) return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** True when the people model is already in local cache (home hint can hide). */
export async function isEngineCached() {
  return cacheHas([MODEL_URL]);
}

/** True when both MobileSAM files are cached and tap mode works offline. */
export async function isTapCached() {
  return cacheHas([SAM_VISION_URL, SAM_DECODER_URL]);
}

/**
 * Fetch one model into the engine cache. `onProgress` receives {loaded,total}
 * relative to this file, both for cache hits and downloaded bytes.
 */
async function getModelBuffer(url, expectedBytes, onProgress = () => {}) {
  const cache = await openCache();
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit) {
        const buffer = await hit.arrayBuffer();
        onProgress({ loaded: buffer.byteLength, total: buffer.byteLength || expectedBytes });
        return { buffer, cached: true };
      }
    } catch {
      /* fall through to network */
    }
  }

  const response = await fetch(url);
  if (!response.ok) throw new Error(`model-http-${response.status}`);
  const total = Number(response.headers.get('content-length')) || expectedBytes;
  let buffer;
  if (response.body && response.body.getReader) {
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    let lastReport = 0;
    onProgress({ loaded: 0, total });
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      const now = Date.now();
      if (now - lastReport > 60) {
        lastReport = now;
        onProgress({ loaded: received, total });
      }
    }
    onProgress({ loaded: received, total: total || received });
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = bytes.buffer;
  } else {
    buffer = await response.arrayBuffer();
    onProgress({ loaded: buffer.byteLength, total: buffer.byteLength });
  }

  if (cache) {
    try {
      await cache.put(url, new Response(buffer.slice(0), {
        headers: { 'Content-Type': 'application/octet-stream' }
      }));
    } catch {
      /* cache may be full or blocked in private mode; analysis still works */
    }
  }
  return { buffer, cached: false };
}

/**
 * Give the service worker a brief moment to take control before the large
 * runtime files are fetched, so the first run already ends up offline-ready.
 */
async function waitForWorkerControl(timeoutMs = 2200) {
  if (!('serviceWorker' in navigator)) return;
  let timer;
  try {
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => { timer = setTimeout(resolve, timeoutMs); })
    ]);
    clearTimeout(timer);
    if (navigator.serviceWorker.controller) return;
    await new Promise((resolve) => {
      const done = () => { clearTimeout(timer); resolve(); };
      timer = setTimeout(done, 900);
      navigator.serviceWorker.addEventListener('controllerchange', done, { once: true });
    });
  } catch {
    clearTimeout(timer);
  }
}

export class PeelEngine {
  constructor() {
    this.worker = null;
    this.loaded = false;
    this.loading = null;
    this.samLoaded = false;
    this.samLoading = null;
    this.seq = 0;
    this.pending = new Map();
  }

  _ensureWorker() {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('./engine-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (event) => {
      const message = event.data || {};
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.type === 'error') {
        if (message.scope === 'init') {
          this.loaded = false;
          this.loading = null;
          this._disposeWorker();
        }
        pending.reject(new Error(message.message || 'engine-error'));
      } else if (message.type === 'ready') {
        pending.resolve(message.info || {});
      } else if (message.type === 'result' || message.type === 'samReady' || message.type === 'samResult') {
        pending.resolve(message);
      }
    };
    worker.onerror = (event) => {
      const error = new Error(event && event.message ? event.message : 'worker-load-failed');
      for (const pending of this.pending.values()) pending.reject(error);
      this.pending.clear();
      this.loaded = false;
      this.loading = null;
      this.samLoaded = false;
      this.samLoading = null;
      this._disposeWorker();
    };
    this.worker = worker;
    return worker;
  }

  _disposeWorker() {
    if (this.worker) {
      try { this.worker.terminate(); } catch { /* ignore */ }
    }
    this.worker = null;
  }

  _call(type, payload = {}, transfer = []) {
    const id = ++this.seq;
    const worker = this._ensureWorker();
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ type, id, ...payload }, transfer);
    });
  }

  /** Load MODNet (people). Progress phases: download, cached, init. */
  async load(onProgress = () => {}) {
    if (this.loaded) return;
    if (this.loading) return this.loading;
    this.loading = (async () => {
      await waitForWorkerControl();
      const { buffer, cached } = await getModelBuffer(MODEL_URL, MODEL_BYTES, ({ loaded, total }) => {
        onProgress({ phase: 'download', loaded, total });
      });
      onProgress({ phase: cached ? 'cached' : 'init', cached, loaded: MODEL_BYTES, total: MODEL_BYTES });
      this._ensureWorker();
      await this._call('init', { model: buffer }, [buffer]);
      this.loaded = true;
    })();
    try {
      await this.loading;
    } catch (error) {
      this.loaded = false;
      this.loading = null;
      throw error;
    }
  }

  /** Load MobileSAM (tap). Progress phases: download (combined bytes), init. */
  async loadSam(onProgress = () => {}) {
    if (this.samLoaded) return;
    if (this.samLoading) return this.samLoading;
    this.samLoading = (async () => {
      await waitForWorkerControl();
      const cachedAll = await isTapCached();
      const files = [
        [SAM_VISION_URL, SAM_VISION_BYTES],
        [SAM_DECODER_URL, SAM_DECODER_BYTES]
      ];
      let base = 0;
      if (!cachedAll) onProgress({ phase: 'download', loaded: 0, total: TAP_BYTES, cached: false });
      const buffers = [];
      for (const [url, expected] of files) {
        const { buffer } = await getModelBuffer(url, expected, ({ loaded }) => {
          if (!cachedAll) onProgress({ phase: 'download', loaded: Math.min(TAP_BYTES, base + loaded), total: TAP_BYTES, cached: false });
        });
        base += expected;
        buffers.push(buffer);
      }
      if (!cachedAll) onProgress({ phase: 'download', loaded: TAP_BYTES, total: TAP_BYTES, cached: false });
      onProgress({ phase: 'init', cached: cachedAll });
      this._ensureWorker();
      await this._call('initSam', { vision: buffers[0], decoder: buffers[1] }, [buffers[0], buffers[1]]);
      this.samLoaded = true;
    })();
    try {
      await this.samLoading;
    } catch (error) {
      this.samLoaded = false;
      this.samLoading = null;
      throw error;
    }
  }

  /** Run MODNet on an RGBA buffer at working resolution. */
  async run(rgba, width, height) {
    await this.load();
    const dims = targetDimensions(width, height, 512, 32);
    const resized = resizeRgbaBox(rgba, width, height, dims.width, dims.height);
    const data = rgbaToNchw(resized, dims.width, dims.height);
    const result = await this._call('run', { data: data.buffer, width: dims.width, height: dims.height }, [data.buffer]);
    if (!result.matte) throw new Error('empty-matte');
    return {
      matte: new Float32Array(result.matte),
      width: dims.width,
      height: dims.height
    };
  }

  /**
   * Compute MobileSAM embeddings for a photo, once. `rgba` is a disposable
   * RGBA buffer at the resized SAM dimensions (longest edge 1024).
   */
  async samEmbed(key, rgba, rw, rh) {
    await this.loadSam();
    const copy = new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength).slice();
    await this._call('samEmbed', { key, rgba: copy.buffer, rw, rh }, [copy.buffer]);
    return key;
  }

  /** Decode one tap at normalised image coordinates [0..1] against cached embeddings. */
  async samDecode(key, nx, ny) {
    if (!this.samLoaded) throw new Error('tap-not-ready');
    const result = await this._call('samDecode', { key, nx, ny });
    if (!result || !Array.isArray(result.masks) || !result.masks.length) throw new Error('sam-empty-output');
    return {
      key,
      scores: result.scores,
      logits: result.masks.map((buffer) => new Float32Array(buffer)),
      rw: result.rw,
      rh: result.rh
    };
  }
}

export const engine = new PeelEngine();
