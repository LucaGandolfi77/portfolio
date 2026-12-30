/* WebLinux — preferences, image fetching, integrity verification and cache */

import { IMAGE_CACHE, MAX_CUSTOM_BYTES, PREFS_KEY, normalizePrefs } from './profiles.js';

export class BootError extends Error {
  constructor(code, detail = '') {
    super(detail || code);
    this.name = 'BootError';
    this.code = code;
    this.detail = detail;
  }
}

function abortError() {
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return normalizePrefs(raw);
  } catch (err) { /* ignore */ }
  return normalizePrefs(null);
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(normalizePrefs(prefs)));
  } catch (err) { /* ignore */ }
}

export async function sha256Hex(buffer) {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function concatChunks(chunks, total) {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out.buffer;
}

async function readResponseBuffer(response, { signal, onProgress, maxBytes }) {
  const total = Number(response.headers.get('content-length')) || 0;
  if (total && maxBytes && total > maxBytes) throw new BootError('tooLarge');
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    if (maxBytes && buffer.byteLength > maxBytes) throw new BootError('tooLarge');
    onProgress?.({ loaded: buffer.byteLength, total: total || buffer.byteLength });
    return buffer;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  try {
    while (true) {
      if (signal && signal.aborted) {
        try { await reader.cancel(); } catch (err) { /* ignore */ }
        throw abortError();
      }
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      if (maxBytes && loaded > maxBytes) {
        try { await reader.cancel(); } catch (err) { /* ignore */ }
        throw new BootError('tooLarge');
      }
      onProgress?.({ loaded, total: total || loaded });
    }
  } finally {
    try { reader.releaseLock(); } catch (err) { /* ignore */ }
  }
  onProgress?.({ loaded, total: total || loaded });
  return concatChunks(chunks, loaded);
}

async function fetchUrlBuffer(url, options = {}) {
  const { signal, onProgress, maxBytes, cacheMode = 'no-store' } = options;
  let response;
  try {
    response = await fetch(url, { signal, cache: cacheMode });
  } catch (err) {
    if (err && err.name === 'AbortError') throw abortError();
    throw new BootError('network', err && err.message ? err.message : '');
  }
  if (!response.ok) throw new BootError('download', `HTTP ${response.status}`);
  return readResponseBuffer(response, { signal, onProgress, maxBytes });
}

async function readFileBuffer(file, options = {}) {
  const { signal, onProgress, maxBytes } = options;
  if (maxBytes && file.size > maxBytes) throw new BootError('tooLarge');
  if (typeof file.stream !== 'function') {
    const buffer = await file.arrayBuffer();
    onProgress?.({ loaded: buffer.byteLength, total: file.size });
    return buffer;
  }
  const reader = file.stream().getReader();
  const chunks = [];
  let loaded = 0;
  try {
    while (true) {
      if (signal && signal.aborted) {
        try { await reader.cancel(); } catch (err) { /* ignore */ }
        throw abortError();
      }
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      onProgress?.({ loaded, total: file.size });
    }
  } finally {
    try { reader.releaseLock(); } catch (err) { /* ignore */ }
  }
  onProgress?.({ loaded, total: file.size });
  return concatChunks(chunks, loaded);
}

async function getImageCache() {
  if (typeof caches === 'undefined') return null;
  try { return await caches.open(IMAGE_CACHE); } catch (err) { return null; }
}

export async function hasCachedUrl(url) {
  const cache = await getImageCache();
  if (!cache) return false;
  try { return Boolean(await cache.match(url)); } catch (err) { return false; }
}

async function fetchRemoteCached(url, options) {
  const cache = await getImageCache();
  if (cache) {
    try {
      const hit = await cache.match(url);
      if (hit) {
        const buffer = await readResponseBuffer(hit, options);
        if (options.sha256) {
          const digest = await sha256Hex(buffer);
          if (digest && digest !== options.sha256) throw new BootError('hash');
        }
        return { buffer, source: 'cache' };
      }
    } catch (err) {
      if (err instanceof BootError) throw err;
    }
  }
  let response;
  try {
    response = await fetch(url, { signal: options.signal });
  } catch (err) {
    if (err && err.name === 'AbortError') throw abortError();
    throw new BootError('network', err && err.message ? err.message : '');
  }
  if (!response.ok) throw new BootError('download', `HTTP ${response.status}`);
  const buffer = await readResponseBuffer(response, options);
  if (cache) {
    try {
      await cache.put(url, new Response(buffer.slice(0), {
        status: 200,
        headers: { 'content-type': 'application/octet-stream' }
      }));
    } catch (err) { /* cache quota or opaque */ }
  }
  return { buffer, source: 'url' };
}

export async function loadProfileImage(profile, custom, options = {}) {
  const { signal, onProgress } = options;
  if (profile && profile.image && profile.image.kind === 'bundled') {
    const url = new URL(profile.image.file, document.baseURI).href;
    const buffer = await fetchUrlBuffer(url, { signal, onProgress, maxBytes: profile.image.bytes + 1024 });
    if (buffer.byteLength !== profile.image.bytes) throw new BootError('hash');
    try {
      onProgress?.({ loaded: profile.image.bytes, total: profile.image.bytes, verifying: true });
      const digest = await sha256Hex(buffer);
      if (digest && profile.image.sha256 && digest !== profile.image.sha256) throw new BootError('hash');
    } catch (err) {
      if (err instanceof BootError) throw err;
      throw new BootError('hash');
    }
    return { buffer, source: 'bundled' };
  }
  if (custom && custom.file) {
    const buffer = await readFileBuffer(custom.file, {
      signal,
      onProgress,
      maxBytes: MAX_CUSTOM_BYTES
    });
    if (buffer.byteLength > MAX_CUSTOM_BYTES) throw new BootError('tooLarge');
    if (buffer.byteLength < 512) throw new BootError('tooSmall');
    return { buffer, source: 'file' };
  }
  if (custom && custom.url) {
    const result = await fetchRemoteCached(custom.url, {
      signal,
      onProgress,
      maxBytes: MAX_CUSTOM_BYTES
    });
    if (result.buffer.byteLength > MAX_CUSTOM_BYTES) throw new BootError('tooLarge');
    if (result.buffer.byteLength < 512) throw new BootError('tooSmall');
    return result;
  }
  throw new BootError('customMissing');
}
