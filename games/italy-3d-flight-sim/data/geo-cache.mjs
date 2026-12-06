/* Shared helpers for the data scripts: a download cache outside the repository's tracked files.
   `GEO_CACHE` points at the cache folder (default data/.cache, gitignored). Files already
   there are never downloaded again. */

import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const OUT = dirname(fileURLToPath(import.meta.url));
export const CACHE = process.env.GEO_CACHE || join(OUT, '.cache');

export async function cached(relative, url) {
  const path = join(CACHE, relative);
  try { if ((await stat(path)).size > 0) return readFile(path); } catch { /* not cached yet */ }
  if (!url) throw new Error(`missing ${path}`);
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'open-geodata-build/1.0' } });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      const buffer = Buffer.from(await res.arrayBuffer());
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, buffer);
      return buffer;
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
    }
  }
}

export const round = (n, k = 10000) => Math.round(n * k) / k;

/* Douglas–Peucker, tolerance in degrees. */
export function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const [fx, fy] = points[0], [lx, ly] = points[points.length - 1];
  if (fx === lx && fy === ly && points.length > 4) {
    /* A closed ring has no baseline: split it in two. */
    const mid = Math.floor(points.length / 2);
    return [...simplify(points.slice(0, mid + 1), tolerance), ...simplify(points.slice(mid), tolerance).slice(1)];
  }
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = -1, worst = tolerance;
    const [ax, ay] = points[a], [bx, by] = points[b];
    const len = Math.hypot(bx - ax, by - ay) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((by - ay) * points[i][0] - (bx - ax) * points[i][1] + bx * ay - by * ax) / len;
      if (d > worst) { worst = d; far = i; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return points.filter((_, i) => keep[i]);
}
