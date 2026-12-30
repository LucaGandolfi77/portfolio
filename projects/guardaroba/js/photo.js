/* From a file to a garment: decode, reduced copy, cut-out, guess. Everything happens on this device, one photo at a time. */
import * as cut from './cut/client.js';
import { cutOut, fillOf, tidy, toAlpha } from './cut/refine.js';
import { guess } from './cut/classify.js';
import { dhash } from './data/queue.js';

export const EDGE = 1280, CUT_EDGE = 880, THUMB = 320, MAX_BYTES = 80 * 1024 * 1024;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctx = (c) => c.getContext('2d', { willReadFrequently: true });
export const free = (c) => { if (c) c.width = c.height = 0; };
export const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), type, q));
let webp; const canWebp = () => (webp ??= canvas(1, 1).toDataURL('image/webp').startsWith('data:image/webp'));
/** Transparent pictures: WebP where the browser can write it (small), PNG elsewhere (Safari). */
export const alphaBlob = (c, q = 0.9) => (canWebp() ? toBlob(c, 'image/webp', q) : toBlob(c, 'image/png'));

/** HEIF brands in the first bytes: a folder import may contain raw iPhone photos that this browser cannot read. */
export async function kindOf(file) { const b = new Uint8Array(await file.slice(0, 16).arrayBuffer()), s = String.fromCharCode(...b); if (s.slice(4, 8) === 'ftyp' && /hei|hev|mif1|msf1/.test(s.slice(8, 12))) return 'heic'; if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg'; if (s.slice(1, 4) === 'PNG') return 'png'; if (s.slice(0, 4) === 'RIFF' && s.slice(8, 12) === 'WEBP') return 'webp'; if (s.slice(0, 3) === 'GIF') return 'gif'; if (s.slice(4, 8) === 'ftyp' && /avi/.test(s.slice(8, 12))) return 'avif'; return null; }

async function decode(file) {
  try { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }); if (b.width && b.height) return { src: b, w: b.width, h: b.height, close: () => b.close?.() }; } catch { /* some browsers read more formats through <img> */ }
  const url = URL.createObjectURL(file), img = new Image(); img.src = url;
  try { await img.decode(); if (!img.naturalWidth) throw 0; return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => { URL.revokeObjectURL(url); img.src = ''; } }; } catch { URL.revokeObjectURL(url); throw new Error('unreadable'); }
}
/** Halving steps keep thin things (necklaces, glasses) from breaking up. */
function scaled(src, w, h, edge) { let k = Math.min(1, edge / Math.max(w, h)), cur = src, cw = w, ch = h, old = null; while (k < 0.5) { const c = canvas(Math.round(cw / 2), Math.round(ch / 2)); ctx(c).drawImage(cur, 0, 0, c.width, c.height); free(old); old = c; cur = c; cw = c.width; ch = c.height; k = Math.min(1, edge / Math.max(cw, ch)); } const o = canvas(Math.max(1, Math.round(cw * k)), Math.max(1, Math.round(ch * k))), g = ctx(o); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, o.width, o.height); free(old); return o; }

export async function sha(blob) { const d = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()); return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join(''); }

/** First pass: a reduced, upright copy. Returns {photo: Blob, hash, look}. */
export async function intake(file) {
  if (!file) throw new Error('gone'); if (!file.size) throw new Error('empty'); if (file.size > MAX_BYTES) throw new Error('too-large'); const kind = await kindOf(file).catch(() => { throw new Error('gone'); }); if (!kind && !/^image\//.test(file.type)) throw new Error('not-image');
  let d; try { d = await decode(file); } catch (e) { throw new Error(kind === 'heic' ? 'heic' : 'unreadable'); } if (Math.min(d.w, d.h) < 80) { d.close(); throw new Error('too-small'); }
  const c = scaled(d.src, d.w, d.h, EDGE); d.close(); const s = canvas(9, 8), g = ctx(s); g.fillStyle = '#fff'; g.fillRect(0, 0, 9, 8); g.imageSmoothingQuality = 'high'; const m = scaled(c, c.width, c.height, 64); g.drawImage(m, 0, 0, 9, 8); free(m); const p = g.getImageData(0, 0, 9, 8).data, grey = [], mean = [0, 0, 0]; for (let i = 0; i < 72; i++) { grey.push(p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11); for (let k = 0; k < 3; k++) mean[k] += p[i * 4 + k] / 72; }
  const flat = canvas(c.width, c.height), f = ctx(flat); f.fillStyle = '#fff'; f.fillRect(0, 0, c.width, c.height); f.drawImage(c, 0, 0); free(c); const photo = await toBlob(flat, 'image/jpeg', 0.88); free(flat); free(s);
  return { photo, hash: await sha(file), look: `${dhash(grey)}-${mean.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}` };
}

export async function toCanvas(blob, edge) { const d = await decode(blob); const c = scaled(d.src, d.w, d.h, edge || Math.max(d.w, d.h)); d.close(); return c; }
export const rgbaOf = (c) => ({ w: c.width, h: c.height, d: ctx(c).getImageData(0, 0, c.width, c.height).data });
export function fromRgba({ w, h, d }) { const c = canvas(w, h); ctx(c).putImageData(new ImageData(d instanceof Uint8ClampedArray ? d : new Uint8ClampedArray(d), w, h), 0, 0); return c; }
export async function maskBlob(alpha, w, h) { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < alpha.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = alpha[i]; d[i * 4 + 3] = 255; } const c = fromRgba({ w, h, d }), b = await toBlob(c, 'image/png'); free(c); return b; }
export async function readMask(blob) { const c = await toCanvas(blob), { w, h, d } = rgbaOf(c); free(c); const a = new Uint8ClampedArray(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4]; return { a, w, h }; }

/** Logits on SAM's grid → alpha the size of the photo. */
export const alphaFrom = (logits, g, rgba) => toAlpha(tidy(logits, g.gw, g.gh), g.gw, g.gh, rgba.d, rgba.w, rgba.h);

/** Photo + alpha → the pictures that are stored, and what they seem to show. */
export async function finish(rgba, alpha, path = '') {
  const o = cutOut(rgba.d, alpha, rgba.w, rgba.h); if (!o || o.w * o.h < 400) throw new Error('nothing-found');
  const full = fromRgba(o), c = scaled(full, o.w, o.h, CUT_EDGE), t = scaled(full, o.w, o.h, THUMB), s = scaled(full, o.w, o.h, 420), g = guess(rgbaOf(s), path); free(full); free(s);
  const pics = { cut: await alphaBlob(c), thumb: await alphaBlob(t, 0.85), mask: await maskBlob(alpha, rgba.w, rgba.h) }, size = { w: c.width, h: c.height }; free(c); free(t); return { pics, size, guess: g };
}

/** Second pass for one photo. */
export async function process(photo, key, path) {
  const c = await toCanvas(photo), rgba = rgbaOf(c), r = await cut.auto(c, key), alpha = alphaFrom(r.best.logits, r, rgba); free(c);
  // chains are thinner than the mask's grid: whatever the score says, these need a look
  let area = 0; for (const a of alpha) if (a > 127) area++; const frail = area < alpha.length * 0.03 || fillOf(alpha, rgba.w, rgba.h) < 0.2;
  return { ...(await finish(rgba, alpha, path)), sure: frail ? Math.min(0.4, r.confidence) : r.confidence, kind: r.best.kind, ms: r.ms };
}
/** Ways out when the automatic choice is wrong: the runners-up, recomputed on demand. */
export async function choices(photo, key) { const c = await toCanvas(photo), rgba = rgbaOf(c), r = await cut.auto(c, key); free(c); 
  // an alternative that keeps a few crumbs is no alternative
  const all = [r.best, ...r.others].map((o) => alphaFrom(o.logits, r, rgba)); return { rgba, list: all.filter((a, i) => !i || a.reduce((n, v) => n + (v > 127 ? 1 : 0), 0) > a.length * 0.02) }; }
/** "Take a part away": finds the smallest thing under the tap and subtracts it, leaving the rest of the cut-out alone. */
export async function cutAway(c, rgba, key, p, alpha) {
  const r = await cut.tap(c, key, [{ nx: p.x, ny: p.y, l: 1 }]), whole = alpha.reduce((n, v) => n + (v > 127 ? 1 : 0), 0) || 1; let best = null, part = 2;
  r.masks.forEach((m) => { const a = alphaFrom(m, r, rgba); let n = 0; for (let i = 0; i < a.length; i++) if (a[i] > 127 && alpha[i] > 127) n++; const s = n / whole; if (s > 0.001 && s < part) { part = s; best = a; } });
  if (!best || part > 0.6) throw new Error('no-part'); return alpha.map((v, i) => Math.min(v, 255 - best[i]));
}
/** Points in 0..1 of the photo, l: 1 = this, 0 = not this. */
export async function tapped(c, rgba, key, points) {
  const r = await cut.tap(c, key, points.map((p) => ({ nx: p.x, ny: p.y, l: p.l }))); let b = 0, v = -1e9;
  r.masks.forEach((m, i) => { let ok = 0, area = 0; for (const p of points) { const inside = m[Math.min(r.gh - 1, Math.floor(p.y * r.gh)) * r.gw + Math.min(r.gw - 1, Math.floor(p.x * r.gw))] > 0; ok += inside === !!p.l ? 1 : -2; } for (const q of m) if (q > 0) area++; const s = r.scores[i] + ok * 0.5 + (points.length === 1 ? 0.12 * Math.min(1, area / m.length / 0.2) : 0) - (area > m.length * 0.9 ? 1 : 0); if (s > v) { v = s; b = i; } });
  return alphaFrom(r.masks[b], r, rgba);
}
