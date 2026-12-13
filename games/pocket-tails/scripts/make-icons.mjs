// Dependency-free FALLBACK icons (a pastel paw on a peach tile): node scripts/make-icons.mjs
// The shipped icons are the Blender renders from blender/icon.py (puppy + kitten); running this overwrites them.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
mkdirSync(out, { recursive: true });
function crc(buf) { let c, t = crc.t || (crc.t = Array.from({ length: 256 }, (_, n) => { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; })); c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); }
function png(w, h, rgba) { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); } const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); }
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// shapes in unit space [0,1]: ellipses (cx, cy, rx, ry, colour)
const PAW = [[0.5, 0.62, 0.2, 0.17, '#ff8fa8'], [0.26, 0.45, 0.075, 0.1, '#ff8fa8'], [0.42, 0.33, 0.075, 0.105, '#ff8fa8'], [0.58, 0.33, 0.075, 0.105, '#ff8fa8'], [0.74, 0.45, 0.075, 0.1, '#ff8fa8']];
function render(size, { maskable = false, round = false } = {}) {
  const buf = Buffer.alloc(size * size * 4), S = 3, scale = maskable ? 0.74 : 0.92;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = (x + (sx + 0.5) / S) / size, v = (y + (sy + 0.5) / S) / size;
      const rr = round ? 0.5 : 0.22 + (maskable ? 0.28 : 0);
      const dx = Math.max(Math.abs(u - 0.5) - (0.5 - rr), 0), dy = Math.max(Math.abs(v - 0.5) - (0.5 - rr), 0);
      if (!maskable && dx * dx + dy * dy > rr * rr) continue;
      const t = v; let c = hex('#ffe3d3').map((k, i) => k + (hex('#ffc2b0')[i] - k) * t);
      const px = 0.5 + (u - 0.5) / scale, py = 0.5 + (v - 0.5) / scale;
      for (const [cx, cy, ex, ey, col] of PAW) if (((px - cx) / ex) ** 2 + ((py - cy) / ey) ** 2 < 1) c = hex(col);
      if (((px - 0.5) / 0.1) ** 2 + ((py - 0.6) / 0.07) ** 2 < 1) c = hex('#ffd1dc');
      r += c[0]; g += c[1]; b += c[2]; a += 255;
    }
    const n = S * S, o = (y * size + x) * 4; buf[o] = r / n; buf[o + 1] = g / n; buf[o + 2] = b / n; buf[o + 3] = a / n;
  }
  return png(size, size, buf);
}
const full = (size) => { const b = render(size, { maskable: true }); return b; };
writeFileSync(join(out, 'icon-192.png'), render(192)); writeFileSync(join(out, 'icon-512.png'), render(512));
writeFileSync(join(out, 'icon-maskable-512.png'), full(512)); writeFileSync(join(out, 'apple-touch-icon.png'), full(180));
console.log('icons written to', out);
