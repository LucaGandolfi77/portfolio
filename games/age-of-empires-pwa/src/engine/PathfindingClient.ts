import { Vec2 } from '../types/rts';

type PathCallback = (unitId: number, path: Vec2[]) => void;

/**
 * Main-thread bridge to the dedicated A* Pathfinding Web Worker.
 * Coalesces per-unit requests so stale paths are discarded cleanly.
 */
export class PathfindingClient {
  private worker: Worker | null = null;
  private width = 64;
  private height = 64;
  private walkable = new Uint8Array(64 * 64);
  private nextRequestId = 1;
  private latestRequestByUnit = new Map<number, number>();
  private onPathCallback: PathCallback;
  private pendingPatches: Array<{ index: number; walkable: number }> = [];

  constructor(onPath: PathCallback) {
    this.onPathCallback = onPath;
    try {
      this.worker = new Worker(new URL('./pathfinding.worker.ts', import.meta.url), {
        type: 'module'
      });
      this.worker.onmessage = (ev: MessageEvent<{ type: string; requestId: number; unitId: number; path: Vec2[] }>) => {
        const msg = ev.data;
        if (msg.type === 'path_result') {
          const latest = this.latestRequestByUnit.get(msg.unitId);
          if (latest === msg.requestId) {
            this.latestRequestByUnit.delete(msg.unitId);
            this.onPathCallback(msg.unitId, msg.path);
          }
        }
      };
    } catch {
      this.worker = null;
    }
  }

  initGrid(width: number, height: number, walkableGrid: Uint8Array): void {
    this.width = width;
    this.height = height;
    this.walkable = new Uint8Array(walkableGrid);
    this.latestRequestByUnit.clear();
    this.pendingPatches.length = 0;

    if (this.worker) {
      const copy = new Uint8Array(walkableGrid);
      this.worker.postMessage(
        {
          type: 'init',
          width,
          height,
          walkable: copy
        },
        [copy.buffer]
      );
    }
  }

  setCellWalkable(tileX: number, tileZ: number, isWalkable: boolean): void {
    if (tileX < 0 || tileZ < 0 || tileX >= this.width || tileZ >= this.height) return;
    const index = tileZ * this.width + tileX;
    const val = isWalkable ? 1 : 0;
    if (this.walkable[index] === val) return;
    this.walkable[index] = val;
    this.pendingPatches.push({ index, walkable: val });
  }

  flushPatches(): void {
    if (this.pendingPatches.length === 0) return;
    if (this.worker) {
      this.worker.postMessage({
        type: 'patch',
        cells: this.pendingPatches
      });
    }
    this.pendingPatches = [];
  }

  requestPath(unitId: number, startX: number, startZ: number, goalX: number, goalZ: number): void {
    this.flushPatches();
    const requestId = this.nextRequestId++;
    this.latestRequestByUnit.set(unitId, requestId);

    if (this.worker) {
      this.worker.postMessage({
        type: 'find_path',
        requestId,
        unitId,
        startX,
        startZ,
        goalX,
        goalZ
      });
    } else {
      // Fallback if Worker unavailable
      const fallback: Vec2[] = [{ x: Math.floor(goalX) + 0.5, z: Math.floor(goalZ) + 0.5 }];
      queueMicrotask(() => {
        if (this.latestRequestByUnit.get(unitId) === requestId) {
          this.latestRequestByUnit.delete(unitId);
          this.onPathCallback(unitId, fallback);
        }
      });
    }
  }

  isTileWalkable(tileX: number, tileZ: number): boolean {
    if (tileX < 0 || tileZ < 0 || tileX >= this.width || tileZ >= this.height) return false;
    return this.walkable[tileZ * this.width + tileX] === 1;
  }

  dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}
