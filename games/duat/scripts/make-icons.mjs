/* Draws the app icons (a golden ankh before the sun, on lapis) without any library:
   signed-distance shapes, 4x4 supersampling, PNG written with node:zlib.
   node games/duat/scripts/make-icons.mjs */
import fs from 'node:fs';
import zlib from 'node:zlib';

const out = new URL('../icons/', import.meta.url);

const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc = buf => { let c = -1; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const LAPIS = hex('#1d3a8a'), DEEP = hex('#0e1d4d'), SUN = hex('#ffd56a'), GOLD = hex('#f2c14e'), GOLD2 = hex('#b9861f'), INK = hex('#3a2508');

const sdBox = (x, y, cx, cy, hw, hh) => { const dx = Math.abs(x - cx) - hw, dy = Math.abs(y - cy) - hh; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0); };
const sdEllipseRing = (x, y, cx, cy, rx, ry, w) => Math.abs((Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry)) - w;
/* the ankh in unit space: centre 0,0, height ~1.6 */
function ankh(x, y) {
  const loop = sdEllipseRing(x, y, 0, -0.42, 0.26, 0.34, 0.085);
  const bar = sdBox(x, y, 0, 0.0, 0.46, 0.085);
  const stem = sdBox(x + (y - 0.1) * 0.08 * Math.sign(x), y, 0, 0.42, 0.09 + (y - 0.05) * 0.06, 0.38);
  return Math.min(loop, bar, stem);
}

/* pixel colour for u, v in [-1, 1], scale = content scale (1 for "any", smaller for maskable) */
function shade(u, v, scale, round) {
  const r = Math.hypot(u, v);
  if (round && sdBox(u, v, 0, 0, 0.78, 0.78) - 0.22 > 0) return null;
  let c = mix(LAPIS, DEEP, Math.min(1, Math.max(0, (v + 1) / 2)));
  /* sun disc and halo */
  const sr = 0.56 * scale;
  c = mix(c, SUN, Math.max(0, 1 - Math.max(0, r - sr) / (0.35 * scale)) * 0.35);
  if (r < sr) c = mix(SUN, hex('#ffb347'), r / sr * 0.5);
  /* the ankh, outlined */
  const x = u / (0.62 * scale), y = (v + 0.05 * scale) / (0.62 * scale);
  const d = ankh(x, y) * 0.62 * scale;
  if (d < 0.035) c = INK;
  if (d < 0) c = mix(GOLD, GOLD2, Math.min(1, Math.max(0, (u + v) * 0.6 + 0.5)));
  return c;
}

function render(size, scale, round) {
  const buf = Buffer.alloc(size * size * 4);
  const S = 4;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let rr = 0, gg = 0, bb = 0, aa = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = ((px + (sx + 0.5) / S) / size) * 2 - 1, v = ((py + (sy + 0.5) / S) / size) * 2 - 1;
      const c = shade(u, v, scale, round);
      if (!c) continue;
      rr += c[0]; gg += c[1]; bb += c[2]; aa++;
    }
    const i = (py * size + px) * 4, n = S * S;
    if (aa) { buf[i] = rr / aa; buf[i + 1] = gg / aa; buf[i + 2] = bb / aa; }
    buf[i + 3] = Math.round(255 * aa / n);
  }
  return png(size, buf);
}

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(new URL('icon-192.png', out), render(192, 1, true));
fs.writeFileSync(new URL('icon-512.png', out), render(512, 1, true));
fs.writeFileSync(new URL('icon-maskable.png', out), render(512, 0.72, false));
console.log('icons written');
