/* Arrowmatic — the Blender sprites: loading, drawing, ground and scenery.
 * Everything here returns false (or draws nothing) until its image is in, so
 * the renderer can fall back to the vector shapes. */

import { FRAMES, PPU, TILE } from './sprites.js';

const images = {};
const flashes = {};

function load(name, file) {
  if (typeof Image === 'undefined') return;
  const img = new Image();
  img.onload = () => { images[name] = img; };
  img.src = new URL('../art/' + file, import.meta.url).href;
}

load('actors', 'actors.png');
load('props', 'props.png');
for (let i = 0; i < 6; i++) load('ground' + i, `ground${i}.jpg`);

export function frameReady(key) {
  const f = FRAMES[key];
  return Boolean(f && images[f[0]]);
}

/* A white copy of a frame, for the hit flash. */
function flashed(key, f) {
  if (flashes[key]) return flashes[key];
  const tile = document.createElement('canvas');
  tile.width = f[3];
  tile.height = f[4];
  const c = tile.getContext('2d');
  c.drawImage(images[f[0]], f[1], f[2], f[3], f[4], 0, 0, f[3], f[4]);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(255,255,255,.82)';
  c.fillRect(0, 0, f[3], f[4]);
  flashes[key] = tile;
  return tile;
}

/* Draws a frame with its anchor (the point on the floor) at (x, y). */
export function stamp(ctx, key, x, y, sx = 1, sy = sx, flash = false) {
  const f = FRAMES[key];
  const left = x - (f[5] / PPU) * sx;
  const top = y - (f[6] / PPU) * sy;
  const w = (f[3] / PPU) * sx;
  const h = (f[4] / PPU) * sy;
  if (flash) ctx.drawImage(flashed(key, f), left, top, w, h);
  else ctx.drawImage(images[f[0]], f[1], f[2], f[3], f[4], left, top, w, h);
}

const patterns = {};

export function drawGround(ctx, chapter, W, H) {
  const img = images['ground' + chapter];
  if (!img) return false;
  let p = patterns[chapter];
  if (!p) {
    p = patterns[chapter] = ctx.createPattern(img, 'repeat');
    if (p.setTransform) p.setTransform(new DOMMatrix().scale(TILE / img.width));
  }
  ctx.fillStyle = p;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  return true;
}

const scenes = {};

function hash(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/* Flat decoration: mostly along the walls, a little quieter than the actors,
 * so nothing in the scenery reads as something that can hurt. */
function layout(chapter, W, H) {
  const out = [];
  const rows = Math.max(1, Math.floor(H / 74));
  let n = chapter * 977 + 11;
  for (let row = 0; row <= rows; row++) {
    const y = (row + 0.2 + hash(n++) * 0.6) * (H / (rows + 1)) + 8;
    for (const side of [0, 1]) {
      if (hash(n++) < 0.2) continue;
      const inset = 6 + hash(n++) * 26;
      out.push({ k: Math.floor(hash(n++) * 4), x: side ? W - inset : inset, y, s: 0.75 + hash(n++) * 0.35, a: 0.95 });
    }
    if (hash(n++) < 0.45) {
      out.push({ k: Math.floor(hash(n++) * 4), x: W * (0.2 + hash(n++) * 0.6), y: y + 26, s: 0.55, a: 0.6 });
    }
  }
  return out.sort((p, q) => p.y - q.y);
}

export function drawScenery(ctx, chapter, W, H) {
  if (!images.props) return;
  const id = `${chapter}:${W}x${H}`;
  const list = scenes[id] || (scenes[id] = layout(chapter, W, H));
  for (const p of list) {
    ctx.globalAlpha = p.a;
    stamp(ctx, `prop/${chapter}/${p.k}`, p.x, p.y, p.s);
  }
  ctx.globalAlpha = 1;
}
