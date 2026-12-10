const SQRT2 = Math.SQRT2;
const MAX_EXPANSIONS = 20000;

interface QueuedRequest {
  id: number;
  sx: number;
  sz: number;
  tx: number;
  tz: number;
}

type Callback = (path: number[]) => void;
type WorkerResult = { type: 'result'; id: number; path: number[] };

/**
 * Main-thread wrapper for the pathfinding worker. Requests are queued and
 * flushed in batches so issuing them never blocks the simulation step. If a
 * Worker cannot be constructed (e.g. some test/SSR environments) an identical
 * synchronous A* fallback is used.
 */
export class Pathfinder {
  private readonly size: number;
  private blocked: Uint8Array;
  private worker: Worker | null = null;
  private useWorker = false;
  private nextId = 1;
  private readonly pending = new Map<number, Callback>();
  private readonly queue: QueuedRequest[] = [];

  constructor(size: number, blocked: Uint8Array) {
    this.size = size;
    this.blocked = blocked;
    try {
      const worker = new Worker(new URL('./pathfinder.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<WorkerResult>): void => {
        if (event.data.type !== 'result') return;
        const cb = this.pending.get(event.data.id);
        if (cb) {
          this.pending.delete(event.data.id);
          cb(event.data.path);
        }
      };
      worker.onerror = (): void => {
        this.useWorker = false;
        const callbacks = Array.from(this.pending.values());
        this.pending.clear();
        for (const cb of callbacks) cb([]);
        this.queue.length = 0;
        try {
          worker.terminate();
        } catch {
          /* already gone */
        }
        this.worker = null;
      };
      const buffer = blocked.slice();
      worker.postMessage({ type: 'init', size, blocked: buffer.buffer }, [buffer.buffer]);
      this.worker = worker;
      this.useWorker = true;
    } catch {
      this.worker = null;
      this.useWorker = false;
    }
  }

  request(sx: number, sz: number, tx: number, tz: number, cb: Callback): number {
    const id = this.nextId++;
    if (!this.useWorker || !this.worker) {
      cb(this.findPathSync(sx, sz, tx, tz));
      return id;
    }
    this.pending.set(id, cb);
    this.queue.push({ id, sx, sz, tx, tz });
    // Bound memory if a caller forgets to flush.
    if (this.queue.length >= 64) this.flush();
    return id;
  }

  /** Post all queued requests. Safe to call every tick. */
  flush(): void {
    if (this.queue.length === 0) return;
    if (this.useWorker && this.worker) {
      for (const q of this.queue) {
        this.worker.postMessage({ type: 'request', id: q.id, sx: q.sx, sz: q.sz, tx: q.tx, tz: q.tz });
      }
    } else {
      for (const q of this.queue) {
        const cb = this.pending.get(q.id);
        if (cb) {
          this.pending.delete(q.id);
          cb(this.findPathSync(q.sx, q.sz, q.tx, q.tz));
        }
      }
    }
    this.queue.length = 0;
  }

  setBlocked(blocked: Uint8Array): void {
    this.blocked = blocked;
    if (this.useWorker && this.worker) {
      const buffer = blocked.slice();
      this.worker.postMessage({ type: 'clear', blocked: buffer.buffer }, [buffer.buffer]);
    }
  }

  dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pending.clear();
    this.queue.length = 0;
  }

  /** Same A* algorithm as the worker, used only when no Worker is available. */
  private findPathSync(sx: number, sz: number, tx: number, tz: number): number[] {
    const size = this.size;
    const blocked = this.blocked;
    if (size <= 0) return [];
    const clampTile = (v: number): number => Math.max(0, Math.min(size - 1, Math.floor(v)));

    const nearestOpen = (x: number, z: number): number => {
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
    };

    const start = nearestOpen(clampTile(sx), clampTile(sz));
    const goalX = clampTile(tx);
    const goalZ = clampTile(tz);
    const goal = nearestOpen(goalX, goalZ);
    if (start < 0 || goal < 0) return [];

    const total = size * size;
    const g = new Float32Array(total).fill(Infinity);
    const f = new Float32Array(total);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const heap: number[] = [];
    const heuristic = (node: number): number => {
      const dx = Math.abs((node % size) - goalX);
      const dz = Math.abs(((node / size) | 0) - goalZ);
      return dx + dz + (SQRT2 - 2) * Math.min(dx, dz);
    };
    const push = (node: number): void => {
      let i = heap.length;
      heap.push(node);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (f[heap[parent]!]! <= f[node]!) break;
        heap[i] = heap[parent]!;
        i = parent;
      }
      heap[i] = node;
    };
    const pop = (): number => {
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
    };

    g[start] = 0;
    f[start] = heuristic(start);
    push(start);

    let expansions = 0;
    let best = start;
    let bestH = heuristic(start);
    while (heap.length > 0 && expansions < MAX_EXPANSIONS) {
      const cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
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
          if (closed[nid] || blocked[nid]) continue;
          if (dx !== 0 && dz !== 0 && (blocked[cz * size + nx] || blocked[nz * size + cx])) continue;
          const tentative = g[cur]! + (dx !== 0 && dz !== 0 ? SQRT2 : 1);
          if (tentative < g[nid]!) {
            cameFrom[nid] = cur;
            g[nid] = tentative;
            f[nid] = tentative + heuristic(nid);
            push(nid);
          }
        }
      }
    }

    const path: number[] = [];
    let node = best;
    while (node >= 0 && node !== start) {
      path.push((node % size) + 0.5, ((node / size) | 0) + 0.5);
      node = cameFrom[node]!;
    }
    // The path is a flat [x,z,x,z,...] array: reversing the whole array would
    // also swap each coordinate pair. Reverse, then swap pairs back.
    path.reverse();
    for (let i = 0; i + 1 < path.length; i += 2) {
      const x = path[i]!;
      path[i] = path[i + 1]!;
      path[i + 1] = x;
    }
    return path;
  }
}
