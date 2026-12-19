/**
 * models.js — on-demand model packs for MIRA.
 *
 * Nothing here runs at start-up. A pack is fetched only when the user settles
 * on an effect that needs it. Every file is streamed with progress, can be
 * cancelled, and is kept in its own Cache Storage bucket so the next use (and
 * offline use) reads it locally. Effects that need the same pack share one
 * download: the per-file request is reference-counted, so cancelling one
 * effect never aborts a download another effect is still waiting for.
 *
 * DOM-free: fetch and caches are injected, so Node tests can drive it.
 */

export const MODEL_CACHE = 'mira-models-v1';

const VISION = '../../_vision/';

/* Byte sizes are checked against the files on disk by tests/models.test.mjs. */
export const FILES = {
  bundle: { path: VISION + 'mediapipe/vision_bundle.js', bytes: 139953, type: 'text/javascript' },
  loaderSimd: { path: VISION + 'mediapipe/wasm/vision_wasm_internal.js', bytes: 203819, type: 'text/javascript' },
  wasmSimd: { path: VISION + 'mediapipe/wasm/vision_wasm_internal.wasm', bytes: 9502124, type: 'application/wasm' },
  loaderPlain: { path: VISION + 'mediapipe/wasm/vision_wasm_nosimd_internal.js', bytes: 203672, type: 'text/javascript' },
  wasmPlain: { path: VISION + 'mediapipe/wasm/vision_wasm_nosimd_internal.wasm', bytes: 9376240, type: 'application/wasm' },
  face: { path: VISION + 'models/face_landmarker.task', bytes: 3758596, type: 'application/octet-stream' },
  hands: { path: VISION + 'models/hand_landmarker.task', bytes: 7819105, type: 'application/octet-stream' },
  segment: { path: VISION + 'models/selfie_segmenter.tflite', bytes: 249537, type: 'application/octet-stream' },
  props: { path: '../assets/props3d.json?v=1', bytes: 121186, type: 'application/json' }
};

/**
 * Packs the effects ask for. `engine` is the shared MediaPipe runtime; the
 * three detectors depend on it. `props` is the Blender-built 3D prop pack.
 */
export const PACKS = {
  engine: { id: 'engine', label: 'AI engine', files: ['bundle', 'loader', 'wasm'], deps: [] },
  face: { id: 'face', label: 'Face model', files: ['face'], deps: ['engine'] },
  hands: { id: 'hands', label: 'Hand model', files: ['hands'], deps: ['engine'] },
  segment: { id: 'segment', label: 'Portrait model', files: ['segment'], deps: ['engine'] },
  props: { id: 'props', label: '3D props', files: ['props'], deps: [] }
};

/** The SIMD feature test from wasm-feature-detect (a v128 constant). */
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11
]);

export function detectSimd(wasm = globalThis.WebAssembly) {
  try { return !!(wasm && wasm.validate && wasm.validate(SIMD_PROBE)); } catch (error) { return false; }
}

/** Resolve a pack's abstract file keys (loader/wasm depend on SIMD). */
export function fileKeys(packId, simd = true) {
  const pack = PACKS[packId];
  if (!pack) return [];
  return pack.files.map((key) => {
    if (key === 'loader') return simd ? 'loaderSimd' : 'loaderPlain';
    if (key === 'wasm') return simd ? 'wasmSimd' : 'wasmPlain';
    return key;
  });
}

/** Packs plus their dependencies, dependencies first, without duplicates. */
export function expandPacks(ids) {
  const out = [];
  const visit = (id) => {
    const pack = PACKS[id];
    if (!pack || out.includes(id)) return;
    pack.deps.forEach(visit);
    out.push(id);
  };
  (ids || []).forEach(visit);
  return out;
}

export function formatBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  return (n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + ' MB';
}

export class ModelManager {
  constructor({ base, fetchImpl, cachesImpl, simd } = {}) {
    this.base = base || import.meta.url;
    this.fetch = fetchImpl || ((...args) => globalThis.fetch(...args));
    this.caches = cachesImpl === undefined ? (globalThis.caches || null) : cachesImpl;
    this.simd = simd === undefined ? detectSimd() : !!simd;
    this.cached = new Set();     // file keys known to be in the cache
    this.bytes = new Map();      // file key -> Uint8Array once loaded
    this.inflight = new Map();   // file key -> { promise, controller, refs, loaded }
    this.listeners = new Set();
  }

  url(key) {
    const file = FILES[key];
    return new URL(file.path, this.base).href;
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach((fn) => { try { fn(); } catch (error) { /* UI only */ } }); }

  keysFor(packIds) {
    const keys = [];
    for (const id of expandPacks(packIds)) {
      for (const key of fileKeys(id, this.simd)) if (!keys.includes(key)) keys.push(key);
    }
    return keys;
  }

  /** Bytes still to download for these packs (0 when all are cached). */
  missingBytes(packIds) {
    return this.keysFor(packIds)
      .filter((key) => !this.cached.has(key) && !this.bytes.has(key))
      .reduce((sum, key) => sum + FILES[key].bytes, 0);
  }

  isAvailable(packIds) { return this.missingBytes(packIds) === 0; }

  /** Look in Cache Storage only: never touches the network. */
  async probe() {
    if (!this.caches) return;
    try {
      const cache = await this.caches.open(MODEL_CACHE);
      for (const key of Object.keys(FILES)) {
        const hit = await cache.match(this.url(key));
        if (hit) this.cached.add(key);
      }
    } catch (error) { /* storage blocked: everything counts as missing */ }
    this.emit();
  }

  /**
   * Start (or join) the downloads for some packs. Returns a job:
   *   job.promise  resolves to { key: Uint8Array } for every needed file
   *   job.cancel() releases this job's claim; a file nobody else needs aborts
   *   job.progress() → { loaded, total }
   */
  request(packIds, { onProgress } = {}) {
    const keys = this.keysFor(packIds);
    const claimed = new Set();
    let cancelled = false;
    let rejectCancel;
    const cancelPromise = new Promise((_, reject) => { rejectCancel = reject; });
    cancelPromise.catch(() => {});

    const progress = () => {
      let loaded = 0, total = 0;
      for (const key of keys) {
        const size = FILES[key].bytes;
        total += size;
        if (this.bytes.has(key)) loaded += size;
        else if (this.inflight.has(key)) loaded += Math.min(size, this.inflight.get(key).loaded);
      }
      return { loaded, total };
    };
    const report = () => { if (!cancelled && onProgress) onProgress(progress()); };

    const files = keys.map((key) => {
      if (this.bytes.has(key)) return Promise.resolve([key, this.bytes.get(key)]);
      const entry = this.claim(key, report);
      claimed.add(key);
      return entry.promise.then((data) => {
        claimed.delete(key);
        this.release(key, false);
        return [key, data];
      });
    });

    const all = Promise.all(files).then((pairs) => {
      report();
      return Object.fromEntries(pairs);
    });

    const job = {
      keys,
      promise: Promise.race([all, cancelPromise]),
      progress,
      get cancelled() { return cancelled; },
      cancel: () => {
        if (cancelled) return;
        cancelled = true;
        for (const key of claimed) this.release(key, true);
        claimed.clear();
        const error = new Error('cancelled');
        error.name = 'AbortError';
        rejectCancel(error);
        this.emit();
      }
    };
    report();
    return job;
  }

  claim(key, report) {
    let entry = this.inflight.get(key);
    if (!entry) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      entry = { controller, refs: 0, loaded: 0, reporters: new Set() };
      entry.promise = this.load(key, entry).then((data) => {
        this.bytes.set(key, data);
        this.cached.add(key);
        if (this.inflight.get(key) === entry) this.inflight.delete(key);
        this.emit();
        return data;
      }, (error) => {
        if (this.inflight.get(key) === entry) this.inflight.delete(key);
        this.emit();
        throw error;
      });
      entry.promise.catch(() => {});
      this.inflight.set(key, entry);
    }
    entry.refs += 1;
    entry.reporters.add(report);
    return entry;
  }

  release(key, abort) {
    const entry = this.inflight.get(key);
    if (!entry) return;
    entry.refs = Math.max(0, entry.refs - 1);
    if (abort && entry.refs === 0 && entry.controller) {
      entry.controller.abort();
      this.inflight.delete(key);
    }
  }

  async load(key, entry) {
    const url = this.url(key);
    let cache = null;
    if (this.caches) {
      try { cache = await this.caches.open(MODEL_CACHE); } catch (error) { cache = null; }
    }
    if (cache) {
      const hit = await cache.match(url);
      if (hit) {
        const data = new Uint8Array(await hit.arrayBuffer());
        entry.loaded = data.byteLength;
        entry.reporters.forEach((fn) => fn());
        return data;
      }
    }
    const response = await this.fetch(url, entry.controller ? { signal: entry.controller.signal } : {});
    if (!response || !response.ok) throw new Error('HTTP ' + (response && response.status) + ' for ' + url);
    let data;
    const reader = response.body && response.body.getReader ? response.body.getReader() : null;
    if (reader) {
      const chunks = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        entry.loaded = received;
        entry.reporters.forEach((fn) => fn());
      }
      data = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.byteLength; }
    } else {
      data = new Uint8Array(await response.arrayBuffer());
      entry.loaded = data.byteLength;
      entry.reporters.forEach((fn) => fn());
    }
    if (cache) {
      try {
        await cache.put(url, new Response(data.slice(), { headers: { 'content-type': FILES[key].type } }));
      } catch (error) { /* quota: still usable for this session */ }
    }
    return data;
  }

  /** Remove every cached pack (About → wipe). */
  async clear() {
    this.cached.clear();
    this.bytes.clear();
    if (this.caches) {
      try { await this.caches.delete(MODEL_CACHE); } catch (error) { /* ignore */ }
    }
    this.emit();
  }
}
