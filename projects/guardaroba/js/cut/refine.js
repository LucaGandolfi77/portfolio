/* From the coarse 256-grid mask to a clean cut-out at photo resolution. Pure pixel work, no DOM. */
import { decontaminateRgba, guidedFilter, lumaGuide, smoothstep } from '../../../peel/js/matte.js';
import { components, fillHoles } from './auto.js';

/** Drops crumbs, closes pinholes; keeps every sizeable part (two shoes, two earrings). */
export function tidy(logits, w, h) {
  const m = Uint8Array.from(logits, (v) => (v > 0 ? 1 : 0)), { label, list } = components(m, w, h); if (!list.length) return Float32Array.from(logits);
  const keep = new Set(list.filter((c) => c.area >= list[0].area * 0.06).map((c) => c.id)), kept = m.map((v, i) => (v && keep.has(label[i]) ? 1 : 0)), full = fillHoles(kept, w, h), out = Float32Array.from(logits);
  for (let i = 0; i < out.length; i++) if (m[i] && !kept[i]) out[i] = -6; else if (full[i] && !m[i]) out[i] = 6; return out;
}

/** Logits on the grid → 8-bit alpha on the photo, its edge snapped to the picture's own edges. */
export function toAlpha(logits, gw, gh, rgba, w, h) {
  const p = new Float32Array(w * h), sx = gw / w, sy = gh / h, sig = (v) => 1 / (1 + Math.exp(-1.4 * v));
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, (y + 0.5) * sy - 0.5)), y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), v = fy - y0;
    for (let x = 0; x < w; x++) { const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) * sx - 0.5)), x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), u = fx - x0; p[y * w + x] = sig((logits[y0 * gw + x0] * (1 - u) + logits[y0 * gw + x1] * u) * (1 - v) + (logits[y1 * gw + x0] * (1 - u) + logits[y1 * gw + x1] * u) * v); }
  }
  const r = Math.max(3, Math.round((Math.max(w, h) / 256) * 1.8)), q = guidedFilter(lumaGuide(rgba, w * h), p, w, h, { radius: r, eps: 0.0012, subsample: 2, strength: 1 }), a = new Uint8ClampedArray(w * h);
  for (let i = 0; i < a.length; i++) a[i] = 255 * smoothstep(0.32, 0.72, q[i]); return a;
}

export function boxOf(alpha, w, h, min = 24) { let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] > min) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } return x1 < 0 ? null : { x0, y0, x1, y1 }; }

/** Photo + alpha → cropped RGBA with clean edge colours. */
export function cutOut(rgba, alpha, w, h) {
  const b = boxOf(alpha, w, h); if (!b) return null; const m = 3, x0 = Math.max(0, b.x0 - m), y0 = Math.max(0, b.y0 - m), W = Math.min(w, b.x1 + m + 1) - x0, H = Math.min(h, b.y1 + m + 1) - y0, d = new Uint8ClampedArray(W * H * 4), a = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++) { const s = (y + y0) * w + x0; d.set(rgba.subarray(s * 4, (s + W) * 4), y * W * 4); a.set(alpha.subarray(s, s + W), y * W); }
  decontaminateRgba(d, a, W, H, { reach: 8 }); for (let i = 0; i < a.length; i++) d[i * 4 + 3] = a[i]; return { w: W, h: H, d, box: { x: x0, y: y0 } };
}

/** Share of its own box that a mask fills: chains and spectacle frames fill very little. */
export function fillOf(alpha, w, h) { const b = boxOf(alpha, w, h, 127); if (!b) return 0; let n = 0; for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (alpha[y * w + x] > 127) n++; return n / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1)); }

