#!/usr/bin/env node
/**
 * Medieval Skirmish -- PWA icon generator (pure Node, built-ins only).
 *
 *   node scripts/generate-icons.mjs
 *
 * Draws a crisp blue shield on a parchment background with a gold castle
 * silhouette, encodes valid PNGs by hand (IHDR / IDAT / IEND + CRC32) and
 * writes:
 *   public/icons/icon-192.png
 *   public/icons/icon-512.png
 *   public/icons/icon-maskable-512.png
 *
 * No npm dependencies: only node:zlib, node:fs and node:path are used.
 * A dependency-free Python twin lives at scripts/generate-icons.py for
 * environments without Node. Both produce the same visual motif.
 */

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(HERE, '..', 'public', 'icons');

// --- palette ---------------------------------------------------------------
const PARCHMENT = [236, 224, 194, 255];
const SHIELD = [47, 127, 224, 255];        // #2f7fe0, matches TEAM_COLOR[0]
const SHIELD_DARK = [27, 79, 145, 255];
const GOLD = [217, 164, 65, 255];
const GOLD_LIGHT = [240, 196, 92, 255];
const GOLD_DARK = [184, 134, 47, 255];

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

// --- CRC32 -----------------------------------------------------------------
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tag = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tag, data])), 0);
  return Buffer.concat([len, tag, data, crc]);
}

function encodePng(size, pixels) {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type: None
    Buffer.from(pixels.buffer, pixels.byteOffset + y * stride, stride)
      .copy(raw, rowStart + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- motif -----------------------------------------------------------------
function shieldMaxU(v) {
  if (v <= 0.58) return 1.0;
  if (v >= 1.0) return 0.0;
  const t = (v - 0.58) / 0.42;
  return Math.pow(1 - t, 0.65);
}

function inCastle(u, v) {
  // Left and right towers with crenellated tops.
  for (const side of [-1, 1]) {
    const lo = side < 0 ? -0.72 : 0.42;
    const hi = side < 0 ? -0.42 : 0.72;
    if (u >= lo && u <= hi && v >= 0.18 && v <= 0.80) {
      if (v < 0.30 && Math.floor((u - lo) / 0.075) % 2 === 1) return false;
      return true;
    }
  }
  // Central keep wall.
  if (Math.abs(u) <= 0.55 && v >= 0.38 && v <= 0.80) return true;
  // Tall center tower with crenellations.
  if (Math.abs(u) <= 0.20 && v >= 0.06 && v <= 0.80) {
    if (v < 0.18 && Math.floor((u + 0.20) / 0.066) % 2 === 1) return false;
    return true;
  }
  return false;
}

function setPixel(px, size, x, y, color) {
  const i = (y * size + x) * 4;
  px[i] = color[0]; px[i + 1] = color[1]; px[i + 2] = color[2]; px[i + 3] = 255;
}

function drawIcon(size, scale) {
  const px = new Uint8Array(size * size * 4);
  const cx = size * 0.5;
  const top = size * (0.5 - 0.30 * scale);
  const halfW = size * 0.29 * scale;
  const height = size * 0.60 * scale;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Parchment with a deterministic paper grain and gentle vignette.
      const grain = ((x * 37 + y * 91 + ((x * y) & 7)) % 17) - 8;
      const ux = (x / size - 0.5) * 2;
      const uy = (y / size - 0.5) * 2;
      const edge = Math.max(Math.abs(ux), Math.abs(uy));
      const vignette = clamp(Math.max(0, edge - 0.55) * 28);
      setPixel(px, size, x, y, [
        clamp(PARCHMENT[0] + grain - vignette),
        clamp(PARCHMENT[1] + grain - vignette),
        clamp(PARCHMENT[2] + grain - vignette),
        255,
      ]);

      const u = (x - cx) / halfW;
      const v = (y - top) / height;
      if (v < 0 || v > 1) continue;
      const maxU = shieldMaxU(v);
      if (Math.abs(u) > maxU) continue;

      // Gold rim and inner keyline.
      if (v <= 0.045 || v >= 0.975 || Math.abs(u) >= maxU - 0.055) {
        setPixel(px, size, x, y, GOLD_DARK);
        continue;
      }
      if (Math.abs(u) >= maxU - 0.095) {
        setPixel(px, size, x, y, GOLD_LIGHT);
        continue;
      }

      let color = SHIELD;
      if (inCastle(u, v)) {
        color = GOLD;
        // Gate arch and arrow slits in shadowed blue.
        if (Math.abs(u) <= 0.14 && v >= 0.58 && v <= 0.80) color = SHIELD_DARK;
        for (const side of [-1, 1]) {
          const tc = side * 0.57;
          if (Math.abs(u - tc) < 0.045 && v >= 0.40 && v <= 0.53) color = SHIELD_DARK;
        }
        // Highlight the tower caps a touch so the silhouette reads clearly.
        if (v < 0.20 && Math.abs(u) <= 0.20) color = GOLD_LIGHT;
      }
      setPixel(px, size, x, y, color);
    }
  }
  return px;
}

mkdirSync(OUT_DIR, { recursive: true });
const targets = [
  ['icon-192.png', 192, 0.90],
  ['icon-512.png', 512, 0.90],
  ['icon-maskable-512.png', 512, 0.78], // extra parchment padding for masks
];
for (const [name, size, scale] of targets) {
  const png = encodePng(size, drawIcon(size, scale));
  const path = join(OUT_DIR, name);
  writeFileSync(path, png);
  console.log(`${name}: ${png.length} bytes -> ${path}`);
}
console.log('Done. Icons are valid 8-bit RGBA PNGs (IHDR/IDAT/IEND + CRC32).');
