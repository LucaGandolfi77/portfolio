import { findPath, type GridPoint } from './pathfinding';

export type PathCallback = (path: GridPoint[] | null) => void;

export interface PathService {
  setGrid(blocked: Uint8Array, size: number): void;
  request(sx: number, sz: number, tx: number, tz: number, cb: PathCallback): void;
  dispose?(): void;
}

/** Browser implementation: A* runs inside a dedicated Web Worker. */
export class WorkerPathService implements PathService {
  private readonly worker: Worker;
  private nextId = 1;
  private readonly pending = new Map<number, PathCallback>();

  constructor() {
    this.worker = new Worker(new URL('./path.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (ev: MessageEvent<{ id: number; path: GridPoint[] | null }>) => {
      const cb = this.pending.get(ev.data.id);
      if (cb) {
        this.pending.delete(ev.data.id);
        cb(ev.data.path);
      }
    };
  }

  setGrid(blocked: Uint8Array, size: number): void {
    const copy = blocked.slice();
    this.worker.postMessage({ type: 'grid', blocked: copy, size }, [copy.buffer]);
  }

  request(sx: number, sz: number, tx: number, tz: number, cb: PathCallback): void {
    const id = this.nextId++;
    this.pending.set(id, cb);
    this.worker.postMessage({ type: 'path', id, sx, sz, tx, tz });
  }

  dispose(): void {
    this.worker.terminate();
  }
}

/** Synchronous fallback: used by tests and by browsers without workers. */
export class DirectPathService implements PathService {
  private blocked = new Uint8Array(0);
  private size = 64;

  setGrid(blocked: Uint8Array, size: number): void {
    this.blocked = blocked.slice();
    this.size = size;
  }

  request(sx: number, sz: number, tx: number, tz: number, cb: PathCallback): void {
    cb(findPath(this.blocked, this.size, Math.floor(sx), Math.floor(sz), Math.floor(tx), Math.floor(tz)));
  }
}
