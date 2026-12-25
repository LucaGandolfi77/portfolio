import type { Vec2 } from '../core/types';
import type { PathingService } from '../sim/pathing';
import { findPath } from '../worker/pathfinder';
import type { FromPathWorker, PathRequest, ToPathWorker } from '../worker/protocol';

interface Pending {
  request: PathRequest;
  resolve: (path: Vec2[]) => void;
}

/**
 * Main-thread side of the A* worker. Requests made in one tick travel in one message. If workers are
 * unavailable or crash, paths are found here instead: the game stays playable.
 */
export class PathClient implements PathingService {
  private worker: Worker | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  private queue: Pending[] = [];
  private scheduled = false;
  private grid = new Uint8Array(4096);
  private size = 64;

  constructor() {
    try {
      this.worker = new Worker(new URL('../worker/pathWorker.ts', import.meta.url), { type: 'module', name: 'crown-keep-pathfinder' });
      this.worker.onmessage = (event: MessageEvent<FromPathWorker>) => {
        if (event.data.type !== 'paths') return;
        for (const { id, path } of event.data.results) {
          this.pending.get(id)?.resolve(path);
          this.pending.delete(id);
        }
      };
      this.worker.onerror = () => {
        this.worker?.terminate();
        this.worker = null;
        this.queue.push(...this.pending.values());
        this.pending.clear();
        this.flush();
      };
    } catch {
      this.worker = null;
    }
  }

  syncGrid(blocked: Uint8Array): void {
    this.grid = blocked.slice();
    this.size = Math.round(Math.sqrt(blocked.length));
    const copy = blocked.slice();
    this.worker?.postMessage({ type: 'grid', grid: copy, size: this.size } satisfies ToPathWorker, [copy.buffer]);
  }

  findPath(sx: number, sz: number, gx: number, gz: number, owner: number): Promise<Vec2[]> {
    return new Promise((resolve) => {
      this.queue.push({ request: { id: this.nextId++, sx, sz, gx, gz, owner }, resolve });
      if (this.scheduled) return;
      this.scheduled = true;
      queueMicrotask(() => {
        this.scheduled = false;
        this.flush();
      });
    });
  }

  private flush(): void {
    const batch = this.queue.splice(0);
    if (!batch.length) return;
    if (this.worker) {
      for (const item of batch) this.pending.set(item.request.id, item);
      this.worker.postMessage({ type: 'paths', requests: batch.map((item) => item.request) } satisfies ToPathWorker);
      return;
    }
    for (const { request, resolve } of batch)
      resolve(findPath(this.grid, this.size, request.sx, request.sz, request.gx, request.gz, { owner: request.owner, partial: true }));
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}
