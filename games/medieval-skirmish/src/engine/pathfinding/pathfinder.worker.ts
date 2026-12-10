/// <reference lib="webworker" />

/** Dedicated worker running A* on a flat tile grid off the main thread. */
const ctx = self as unknown as DedicatedWorkerGlobalScope;

interface InitMsg {
  type: 'init';
  size: number;
  blocked: ArrayBuffer;
}
interface RequestMsg {
  type: 'request';
  id: number;
  sx: number;
  sz: number;
  tx: number;
  tz: number;
}
interface ClearMsg {
  type: 'clear';
  /** Replace the whole blocked grid. */
  blocked?: ArrayBuffer;
  /** Or patch a single tile. */
  x?: number;
  z?: number;
  value?: number;
}
type InMsg = InitMsg | RequestMsg | ClearMsg;

const SQRT2 = Math.SQRT2;
const MAX_EXPANSIONS = 20000;

let size = 0;
let blocked = new Uint8Array(0);
let goalX = 0;
let goalZ = 0;
let g = new Float32Array(0);
let f = new Float32Array(0);
let cameFrom = new Int32Array(0);
let visited = new Uint8Array(0);
const heap: number[] = [];

function allocate(): void {
  const total = size * size;
  g = new Float32Array(total);
  f = new Float32Array(total);
  cameFrom = new Int32Array(total);
  visited = new Uint8Array(total);
}

function nearestOpen(x: number, z: number): number {
  if (!blocked[z * size + x]) return z * size + x;
  for (let r = 1; r < Math.max(size, 4); r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
        if (!blocked[nz * size + nx]) return nz * size + nx;
      }
    }
  }
  return -1;
}

function heuristic(node: number): number {
  const x = node % size;
  const z = (node / size) | 0;
  const dx = Math.abs(x - goalX);
  const dz = Math.abs(z - goalZ);
  return dx + dz + (SQRT2 - 2) * Math.min(dx, dz);
}

function heapPush(node: number): void {
  let i = heap.length;
  heap.push(node);
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (f[heap[parent]!]! <= f[node]!) break;
    heap[i] = heap[parent]!;
    i = parent;
  }
  heap[i] = node;
}

function heapPop(): number {
  const top = heap[0]!;
  const last = heap.pop()!;
  if (heap.length > 0) {
    let i = 0;
    while (true) {
      const l = i * 2 + 1;
      const r = l + 1;
      if (l >= heap.length) break;
      const child = r < heap.length && f[heap[r]!]! < f[heap[l]!]! ? r : l;
      if (f[heap[child]!]! >= f[last]!) break;
      heap[i] = heap[child]!;
      i = child;
    }
    heap[i] = last;
  }
  return top;
}

function findPath(sx: number, sz: number, tx: number, tz: number): number[] {
  if (size <= 0) return [];
  const clampTile = (v: number): number => Math.max(0, Math.min(size - 1, Math.floor(v)));
  const start = nearestOpen(clampTile(sx), clampTile(sz));
  goalX = clampTile(tx);
  goalZ = clampTile(tz);
  const goal = nearestOpen(goalX, goalZ);
  if (start < 0 || goal < 0) return [];

  g.fill(Infinity);
  f.fill(0);
  cameFrom.fill(-1);
  visited.fill(0);
  heap.length = 0;

  g[start] = 0;
  f[start] = heuristic(start);
  heapPush(start);

  let expansions = 0;
  let best = start;
  let bestH = heuristic(start);

  while (heap.length > 0 && expansions < MAX_EXPANSIONS) {
    const cur = heapPop();
    if (visited[cur]) continue;
    visited[cur] = 1;
    expansions++;
    if (cur === goal) {
      best = cur;
      break;
    }
    const h = heuristic(cur);
    if (h < bestH) {
      bestH = h;
      best = cur;
    }

    const cx = cur % size;
    const cz = (cur / size) | 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dz === 0) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
        const nid = nz * size + nx;
        if (visited[nid] || blocked[nid]) continue;
        // No diagonal corner cutting.
        if (dx !== 0 && dz !== 0) {
          if (blocked[cz * size + nx] || blocked[nz * size + cx]) continue;
        }
        const step = dx !== 0 && dz !== 0 ? SQRT2 : 1;
        const tentative = g[cur]! + step;
        if (tentative < g[nid]!) {
          cameFrom[nid] = cur;
          g[nid] = tentative;
          f[nid] = tentative + heuristic(nid);
          heapPush(nid);
        }
      }
    }
  }

  // Reconstruct; if the search was capped, 'best' is the closest node found.
  const path: number[] = [];
  let node = best;
  while (node >= 0 && node !== start) {
    path.push((node % size) + 0.5, ((node / size) | 0) + 0.5);
    node = cameFrom[node]!;
  }
  // Flat [x,z,...] path: reverse, then swap each pair back.
  path.reverse();
  for (let i = 0; i + 1 < path.length; i += 2) {
    const x = path[i]!;
    path[i] = path[i + 1]!;
    path[i + 1] = x;
  }
  return path;
}

ctx.onmessage = (event: MessageEvent<InMsg>): void => {
  const msg = event.data;
  if (msg.type === 'init') {
    size = msg.size;
    blocked = new Uint8Array(msg.blocked);
    allocate();
    return;
  }
  if (msg.type === 'clear') {
    if (msg.blocked) {
      blocked = new Uint8Array(msg.blocked);
    } else if (msg.x !== undefined && msg.z !== undefined && size > 0) {
      const x = Math.floor(msg.x);
      const z = Math.floor(msg.z);
      if (x >= 0 && z >= 0 && x < size && z < size) blocked[z * size + x] = msg.value ? 1 : 0;
    }
    return;
  }
  if (msg.type === 'request') {
    const path = findPath(msg.sx, msg.sz, msg.tx, msg.tz);
    ctx.postMessage({ type: 'result', id: msg.id, path });
  }
};

export {};

