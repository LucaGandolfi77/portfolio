/**
 * Grid A* used by the path worker.
 * 8-way movement, no corner cutting, binary heap open list.
 */
export interface GridPoint { x: number; z: number; }

class MinHeap {
  private readonly items: number[] = [];
  private readonly scores: Float32Array;
  constructor(scores: Float32Array) { this.scores = scores; }
  get size(): number { return this.items.length; }
  push(idx: number): void {
    const a = this.items;
    a.push(idx);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.scores[a[p]!]! <= this.scores[a[i]!]!) break;
      const t = a[p]!; a[p] = a[i]!; a[i] = t;
      i = p;
    }
  }
  pop(): number {
    const a = this.items;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let best = i;
        if (l < a.length && this.scores[a[l]!]! < this.scores[a[best]!]!) best = l;
        if (r < a.length && this.scores[a[r]!]! < this.scores[a[best]!]!) best = r;
        if (best === i) break;
        const t = a[i]!; a[i] = a[best]!; a[best] = t;
        i = best;
      }
    }
    return top;
  }
}

const DIRS: Array<[number, number, number]> = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]
];

export function isBlocked(blocked: Uint8Array, size: number, tx: number, tz: number): boolean {
  if (tx < 0 || tz < 0 || tx >= size || tz >= size) return true;
  return blocked[tz * size + tx] === 1;
}

/** Nearest walkable tile around (tx,tz), searching outward by rings. */
export function nearestFree(blocked: Uint8Array, size: number, tx: number, tz: number, maxR = 6): GridPoint | null {
  if (!isBlocked(blocked, size, tx, tz)) return { x: tx, z: tz };
  for (let r = 1; r <= maxR; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = tx + dx, nz = tz + dz;
        if (!isBlocked(blocked, size, nx, nz)) return { x: nx, z: nz };
      }
    }
  }
  return null;
}

/**
 * A* from tile to tile. Returns tile centres (excluding the start tile),
 * or null when the goal cannot be reached.
 */
export function findPath(
  blocked: Uint8Array,
  size: number,
  sx: number,
  sz: number,
  tx: number,
  tz: number
): GridPoint[] | null {
  sx = Math.max(0, Math.min(size - 1, Math.round(sx)));
  sz = Math.max(0, Math.min(size - 1, Math.round(sz)));
  const goal = nearestFree(blocked, size, Math.round(tx), Math.round(tz));
  if (!goal) return null;
  tx = goal.x; tz = goal.z;
  const start = tz === sz && tx === sx ? null : nearestFree(blocked, size, sx, sz);
  if (tz === sz && tx === sx) return [];
  if (!start) return null;
  sx = start.x; sz = start.z;

  const total = size * size;
  const g = new Float32Array(total).fill(Infinity);
  const f = new Float32Array(total).fill(Infinity);
  const came = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const startIdx = sz * size + sx;
  const goalIdx = tz * size + tx;
  const heap = new MinHeap(f);
  g[startIdx] = 0;
  f[startIdx] = Math.hypot(tx - sx, tz - sz);
  heap.push(startIdx);

  while (heap.size) {
    const idx = heap.pop();
    if (closed[idx]) continue;
    closed[idx] = 1;
    if (idx === goalIdx) break;
    const cx = idx % size, cz = (idx / size) | 0;
    for (const [dx, dz, cost] of DIRS) {
      const nx = cx + dx, nz = cz + dz;
      if (isBlocked(blocked, size, nx, nz)) continue;
      if (dx !== 0 && dz !== 0) {
        if (isBlocked(blocked, size, cx + dx, cz) || isBlocked(blocked, size, cx, cz + dz)) continue;
      }
      const ni = nz * size + nx;
      if (closed[ni]) continue;
      const ng = g[idx]! + cost;
      if (ng < g[ni]!) {
        g[ni] = ng;
        f[ni] = ng + Math.hypot(tx - nx, tz - nz);
        came[ni] = idx;
        heap.push(ni);
      }
    }
  }

  if (came[goalIdx] === -1 && goalIdx !== startIdx) return null;
  const out: GridPoint[] = [];
  let cur = goalIdx;
  while (cur !== -1 && cur !== startIdx) {
    out.push({ x: (cur % size) + 0.5, z: ((cur / size) | 0) + 0.5 });
    cur = came[cur]!;
  }
  if (cur !== startIdx) return null;
  out.reverse();
  return out;
}
