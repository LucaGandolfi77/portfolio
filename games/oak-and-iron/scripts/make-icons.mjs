#!/usr/bin/env node
/*
 * OAK & IRON - PWA icon generator, zero dependencies.
 * Draws a gold shield with an oak tree and writes icons/icon-<size>.png.
 *   node scripts/make-icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'icons');

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ── shapes in normalized 0..1 space ── */
function inShield(x, y, pad = 0) {
  const top = 0.12 + pad, bottom = 0.9 - pad, half = 0.34 - pad;
  if (y < top || y > bottom) return false;
  const t = (y - top) / (bottom - top);
  let w = half;
  if (t > 0.56) w = half * (1 - (t - 0.56) / 0.44);
  if (t < 0.14) {
    const d = (0.14 - t) * (bottom - top);
    w -= (d * d) / (half * 2.2);
  }
  return Math.abs(x - 0.5) <= Math.max(0, w);
}

function inTriangle(x, y, cx, baseY, topY, half) {
  if (y > baseY || y < topY) return false;
  const t = (y - topY) / (baseY - topY);
  return Math.abs(x - cx) <= half * t;
}

function inRect(x, y, x0, y0, x1, y1) {
  return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

function shade(x, y) {
  /* background with vignette */
  const dx = x - 0.5, dy = y - 0.5;
  const d = Math.hypot(dx, dy);
  const v = Math.max(0, 1 - d * 1.5);
  let r = 8 + v * 18, g = 11 + v * 26, b = 7 + v * 12;

  /* faint stars */
  const hs = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  if ((hs - Math.floor(hs)) > 0.995 && d > 0.42) { r += 60; g += 60; b += 40; }

  /* shield */
  if (inShield(x, y)) {
    if (!inShield(x, y, 0.025)) {
      r = 201; g = 174; b = 112;            // gold rim
    } else {
      r = 22; g = 32; b = 19;               // dark field
      if (!inShield(x, y, 0.06)) { r = 120; g = 96; b = 48; }
    }
    /* oak canopy: three stacked triangles */
    const leaves = [[0.36, 0.58, 0.30, 0.2], [0.44, 0.66, 0.35, 0.17], [0.5, 0.73, 0.41, 0.13]];
    for (const [cx, baseY, topY, half] of leaves) {
      if (inTriangle(x, y, cx, baseY, topY, half)) {
        const edge = Math.abs(x - cx) / (half * ((y - topY) / (baseY - topY) || 1) || 1);
        r = edge > 0.82 ? 58 : 92 + (1 - (y - topY) / 0.3) * 26;
        g = edge > 0.82 ? 82 : 138 + (1 - (y - topY) / 0.3) * 30;
        b = edge > 0.82 ? 50 : 68;
      }
    }
    /* trunk */
    if (inRect(x, y, 0.475, 0.55, 0.525, 0.75)) { r = 96; g = 68; b = 40; }
    /* roots */
    if (inRect(x, y, 0.43, 0.73, 0.57, 0.755)) { r = 82; g = 56; b = 32; }
    /* red ribbon */
    if (inRect(x, y, 0.38, 0.8, 0.62, 0.835) || inTriangle(x, y, 0.5, 0.88, 0.8, 0.16)) {
      r = 140; g = 26; b = 30;
    }
  }
  return [r, g, b];
}

function make(size) {
  const buf = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const [r, g, b] = shade((px + 0.5) / size, (py + 0.5) / size);
      const i = (py * size + px) * 4;
      buf[i] = Math.max(0, Math.min(255, r));
      buf[i + 1] = Math.max(0, Math.min(255, g));
      buf[i + 2] = Math.max(0, Math.min(255, b));
      buf[i + 3] = 255;
    }
  }
  return encodePng(size, buf);
}

fs.mkdirSync(OUT, { recursive: true });
for (const size of [192, 512]) {
  fs.writeFileSync(path.join(OUT, `icon-${size}.png`), make(size));
  console.log(`icons/icon-${size}.png`);
}
