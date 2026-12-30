/* MobileSAM files, shared with Peel: same URLs, same cache, so whoever uses both apps downloads them once. */
const at = (f) => new URL(`../../../peel/models/${f}`, import.meta.url).href;
export const FILES = [[at('mobilesam_vision_quantized.onnx'), 14106884], [at('mobilesam_decoder_quantized.onnx'), 4675484]];
export const MODEL_CACHE = 'peel-engine-v1';
export const TOTAL = FILES.reduce((s, f) => s + f[1], 0);

export async function modelsCached() {
  try { const c = await caches.open(MODEL_CACHE); for (const [u] of FILES) if (!(await c.match(u))) return false; return true; } catch { return false; }
}

export async function loadModels(onProgress = () => {}) {
  let cache = null; try { cache = await caches.open(MODEL_CACHE); } catch { /* private mode */ }
  let done = 0; const out = [];
  for (const [url, size] of FILES) {
    const hit = await cache?.match(url).catch(() => null);
    if (hit) { const b = await hit.arrayBuffer(); if (b.byteLength === size) { out.push(b); done += size; onProgress(done / TOTAL, true); continue; } }
    const r = await fetch(url); if (!r.ok) throw new Error(`model-${r.status}`);
    const buf = new Uint8Array(size), reader = r.body.getReader(); let at2 = 0;
    for (;;) { const { done: end, value } = await reader.read(); if (end) break; if (at2 + value.length > size) throw new Error('model-size'); buf.set(value, at2); at2 += value.length; onProgress((done + at2) / TOTAL, false); }
    if (at2 !== size) throw new Error('model-size');
    done += size; await cache?.put(url, new Response(buf.slice(), { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => {}); out.push(buf.buffer);
  }
  return out;
}
