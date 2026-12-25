/** Reads the .svm files written by blender/kit.py. */
import { inflate } from '../sim/world.js';
export function parse(b) {
  const v = new DataView(b.buffer, b.byteOffset), jl = v.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + jl))), out = {}; let o = 4 + jl;
  for (const m of head.meshes) {
    const n = m.n, two = (k) => { const a = new Uint16Array(n * k); for (let c = 0; c < k; c++) { let s = 0; const lo = o + c * 2 * n, hi = lo + n; for (let i = 0; i < n; i++) { s = (s + (b[lo + i] | b[hi + i] << 8)) & 65535; a[i * k + c] = s; } } o += n * k * 2; return a; }, one = (k, w, a) => { for (let c = 0; c < k; c++) { let s = 0; for (let i = 0; i < n; i++) { s = (s + b[o + c * n + i]) & 255; a[i * w + c] = s; } } o += n * k; return a; };
    const q = two(3), pos = new Float32Array(n * 3), box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { const p = pos[i] = m.lo[i % 3] + q[i] / 65535 * m.s; box[i % 3] = Math.min(box[i % 3], p); box[3 + i % 3] = Math.max(box[3 + i % 3], p); }
    const nor = new Int8Array(n * 4); one(3, 4, new Uint8Array(nor.buffer)); const u = two(2), uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) uv[i] = m.ulo[i % 2] + u[i] / 65535 * m.us;
    const col = one(4, 4, new Uint8Array(n * 4)), dat = one(4, 4, new Uint8Array(n * 4)), idx = n < 65536 ? new Uint16Array(m.i) : new Uint32Array(m.i); let s = 0; for (let i = 0; i < m.i; i++) { const z = b[o + i] | b[o + m.i + i] << 8 | b[o + 2 * m.i + i] << 16; s += (z >>> 1) ^ -(z & 1); idx[i] = s; } o += m.i * 3;
    out[m.name] = { pos, nor, uv, col, dat, idx, box };
  }
  out.extra = head.extra; return out;
}
export const loadModel = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return parse(await inflate(await r.arrayBuffer())); };
