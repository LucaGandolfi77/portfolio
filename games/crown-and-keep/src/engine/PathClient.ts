import type { Vec2 } from '../core/types';
import type { FlowFieldData, PathingService } from '../sim/pathing';
import { computeFlowField, findPath } from '../worker/pathfinder';
import type { FromPathWorker, PathRequest, ToPathWorker } from '../worker/protocol';

interface PendingPath {
  request: PathRequest;
  resolve: (path: Vec2[]) => void;
}

interface PendingFlow {
  resolve: (field: FlowFieldData | null) => void;
}

/**
 * Main-thread façade over the dedicated A-star / flow-field worker. Requests are
 * coalesced in a microtask so a single group order sends one worker message.
 * If workers are unavailable or crash, it transparently degrades to local
 * pathfinding so the game always remains playable.
 */
export class PathClient implements PathingService {
  private worker: Worker | null = null;
  private nextId = 1;
  private pendingPaths = new Map<number, PendingPath>();
  private pendingFlows = new Map<number, PendingFlow>();
  private pathQueue: PendingPath[] = [];
  private flowQueue: Array<{ id: number; tx: number; tz: number }> = [];
  private flushScheduled = false;
  private grid = new Uint8Array(4096);
  private gridSize = 64;
  private workerReady = true;
  private failed = false;
  private readyResolve: (() => void) | null = null;
  readonly ready: Promise<void>;

  constructor() {
    this.ready = new Promise((resolve) => {
      this.readyResolve = resolve;
    });
    try {
      this.worker = new Worker(new URL('../worker/pathWorker.ts', import.meta.url), {
        type: 'module',
        name: 'crown-keep-pathfinder',
      });
      this.worker.onmessage = (event: MessageEvent<FromPathWorker>) => this.onWorkerMessage(event.data);
      this.worker.onerror = () => {
        this.failed = true;
        this.worker?.terminate();
        this.worker = null;
        this.workerReady = false;
        this.resolveReady();
        this.flushQueues();
      };
      const bootTimer = window.setTimeout(() => {
        if (!this.workerReady) return;
        this.workerReady = false;
        this.resolveReady();
      }, 1500);
      this.worker.addEventListener('message', () => window.clearTimeout(bootTimer), { once: true });
    } catch {
      this.worker = null;
      this.failed = true;
      this.resolveReady();
    }
    this.flushScheduled = false;
  }

  syncGrid(blocked: Uint8Array): void {
    this.grid = blocked.slice();
    this.gridSize = Math.round(Math.sqrt(blocked.length));
    if (this.worker) {
      const copy = blocked.slice();
      this.worker.postMessage(
        { type: 'grid', grid: copy, size: this.gridSize } satisfies ToPathWorker,
        [copy.buffer],
      );
    }
  }

  findPath(sx: number, sz: number, gx: number, gz: number): Promise<Vec2[]> {
    if (this.failed) {
      return Promise.resolve(findPath(this.grid, this.gridSize, sx, sz, gx, gz));
    }
    return new Promise((resolve) => {
      const request: PathRequest = { id: this.nextId++, sx, sz, gx, gz };
      this.pathQueue.push({ request, resolve });
      this.scheduleFlush();
    });
  }

  computeFlow(tx: number, tz: number): Promise<FlowFieldData | null> {
    if (this.failed) {
      return Promise.resolve(computeFlowField(this.grid, this.gridSize, tx, tz));
    }
    return new Promise((resolve) => {
      const id = this.nextId++;
      this.flowQueue.push({ id, tx, tz });
      this.pendingFlows.set(id, { resolve });
      this.scheduleFlush();
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  private scheduleFlush(): void {
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    queueMicrotask(() => {
      this.flushScheduled = false;
      this.flushQueues();
    });
  }

  private flushQueues(): void {
    if (this.pathQueue.length === 0 && this.flowQueue.length === 0) return;

    if (!this.worker) {
      const paths = this.pathQueue.splice(0);
      for (const item of paths) {
        item.resolve(findPath(this.grid, this.gridSize, item.request.sx, item.request.sz, item.request.gx, item.request.gz));
      }
      const flows = this.flowQueue.splice(0);
      for (const item of flows) {
        const field = computeFlowField(this.grid, this.gridSize, item.tx, item.tz);
        this.pendingFlows.get(item.id)?.resolve(field);
        this.pendingFlows.delete(item.id);
      }
      return;
    }

    if (this.pathQueue.length > 0) {
      const batch = this.pathQueue.splice(0, 128);
      for (const item of batch) this.pendingPaths.set(item.request.id, item);
      this.worker.postMessage({ type: 'paths', requests: batch.map((item) => item.request) } satisfies ToPathWorker);
    }
    if (this.flowQueue.length > 0) {
      const flow = this.flowQueue.shift();
      if (flow) {
        this.worker.postMessage(
          { type: 'flow', request: { id: flow.id, tx: flow.tx, tz: flow.tz } } satisfies ToPathWorker,
        );
      }
      if (this.flowQueue.length > 0) this.scheduleFlush();
    }
  }

  private onWorkerMessage(message: FromPathWorker): void {
    if (message.type === 'ready') {
      this.resolveReady();
      return;
    }
    if (message.type === 'paths') {
      for (const result of message.results) {
        const pending = this.pendingPaths.get(result.id);
        if (!pending) continue;
        this.pendingPaths.delete(result.id);
        pending.resolve(result.path);
      }
      return;
    }
    if (message.type === 'flow') {
      const pending = this.pendingFlows.get(message.id);
      if (pending) {
        pending.resolve({
          size: message.size,
          directions: message.directions,
          distance: message.distance,
        });
        this.pendingFlows.delete(message.id);
      }
    }
  }

  private resolveReady(): void {
    this.readyResolve?.();
    this.readyResolve = null;
  }
}
