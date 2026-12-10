/* Which EOX zoom-11 tiles are needed for the 60 m satellite layer: those that touch Italian land
   (coast outline from italy-vector.json), plus one tile of margin all round. */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OUT } from './geo-cache.mjs';

export const FINE_ZOOM = 11;
const N = 2 ** FINE_ZOOM;
const lonOf = x => x / N * 360 - 180;
const latOf = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / N))) * 180 / Math.PI;
const rowOf = lat => (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * N;
export const tileLon = x => lonOf(x);
export const tileLat = y => latOf(y);

function inRing(x, y, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [a, b] = r[i], [d, e] = r[j];
    if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c;
  }
  return c;
}

export async function fineTiles() {
  const vector = JSON.parse(await readFile(join(OUT, 'italy-vector.json'), 'utf8'));
  const rings = vector.coastline.map(r => ({ r, x0: Math.min(...r.map(p => p[0])), x1: Math.max(...r.map(p => p[0])), y0: Math.min(...r.map(p => p[1])), y1: Math.max(...r.map(p => p[1])) }));
  const inside = (x, y) => rings.some(o => x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1 && inRing(x, y, o.r));
  const x0 = Math.floor((5.4 + 180) / 360 * N), x1 = Math.floor((19.8 + 180) / 360 * N);
  const y0 = Math.floor(rowOf(47.4)), y1 = Math.floor(rowOf(35.1));
  const land = new Set();
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let hit = false;
      for (let a = 0; a < 3 && !hit; a++) for (let b = 0; b < 3 && !hit; b++) hit = inside(lonOf(x + a / 2), latOf(y + b / 2));
      if (hit) land.add(x + ',' + y);
    }
  }
  const all = new Set(land);
  for (const key of land) {
    const [x, y] = key.split(',').map(Number);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) all.add((x + a) + ',' + (y + b));
  }
  return [...all].map(k => k.split(',').map(Number));
}
