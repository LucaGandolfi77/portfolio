/// <reference lib="webworker" />

/**
 * Dedicated Web Worker for A* Grid Pathfinding + Line-of-Sight Smoothing.
 * Runs off the main thread so 80+ units recalculating routes never drop a frame.
 */

interface InitGridMsg {
  type: 'init';
  width: number;
  height: number;
  walkable: Uint8Array<ArrayBuffer>;
}

interface PatchGridMsg {
  type: 'patch';
  cells: Array<{ index: number; walkable: number }>;
}

interface FindPathMsg {
  type: 'find_path';
  requestId: number;
  unitId: number;
  startX: number;
  startZ: number;
  goalX: number;
  goalZ: number;
}

type WorkerInMsg = InitGridMsg | PatchGridMsg | FindPathMsg;

interface PathResultMsg {
  type: 'path_result';
  requestId: number;
  unitId: number;
  path: Array<{ x: number; z: number }>;
}

let gridW = 64;
let gridH = 64;
let walkable = new Uint8Array(64 * 64);

// Reusable typed arrays (zero per-query allocation)
let gScore = new Float32Array(64 * 64);
let fScore = new Float32Array(64 * 64);
let cameFrom = new Int32Array(64 * 64);
let closedStamp = new Uint32Array(64 * 64);
let openStamp = new Uint32Array(64 * 64);
let heapNodes = new Int32Array(64 * 64);
let heapPos = new Int32Array(64 * 64);
let searchStamp = 1;

function resizeBuffers(w: number, h: number): void {
  gridW = w;
  gridH = h;
  const n = w * h;
  gScore = new Float32Array(n);
  fScore = new Float32Array(n);
  cameFrom = new Int32Array(n);
  closedStamp = new Uint32Array(n);
  openStamp = new Uint32Array(n);
  heapNodes = new Int32Array(n);
  heapPos = new Int32Array(n);
  searchStamp = 1;
}

function isWalkable(tx: number, tz: number): boolean {
  if (tx < 0 || tz < 0 || tx >= gridW || tz >= gridH) return false;
  return walkable[tz * gridW + tx] === 1;
}

function findNearestWalkable(tx: number, tz: number, maxRadius = 6): { x: number; z: number } {
  const cx = Math.max(0, Math.min(gridW - 1, tx));
  const cz = Math.max(0, Math.min(gridH - 1, tz));
  if (isWalkable(cx, cz)) return { x: cx, z: cz };

  for (let r = 1; r <= maxRadius; r++) {
    let bestX = -1;
    let bestZ = -1;
    let bestD = Infinity;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        if (isWalkable(nx, nz)) {
          const d = dx * dx + dz * dz;
          if (d < bestD) {
            bestD = d;
            bestX = nx;
            bestZ = nz;
          }
        }
      }
    }
    if (bestX !== -1) return { x: bestX, z: bestZ };
  }
  return { x: cx, z: cz };
}

function octile(ax: number, az: number, bx: number, bz: number): number {
  const dx = Math.abs(ax - bx);
  const dz = Math.abs(az - bz);
  return dx + dz + (1.41421356 - 2) * (dx < dz ? dx : dz);
}

function hasLineOfSight(x0: number, z0: number, x1: number, z1: number): boolean {
  let dx = Math.abs(x1 - x0);
  let dz = Math.abs(z1 - z0);
  const sx = x0 < x1 ? 1 : -1;
  const sz = z0 < z1 ? 1 : -1;
  let err = dx - dz;
  let cx = x0;
  let cz = z0;

  while (true) {
    if (!isWalkable(cx, cz)) return false;
    if (cx === x1 && cz === z1) return true;
    const e2 = err * 2;
    const stepX = e2 > -dz;
    const stepZ = e2 < dx;
    if (stepX && stepZ) {
      // Prevent diagonal corner clipping
      if (!isWalkable(cx + sx, cz) || !isWalkable(cx, cz + sz)) return false;
    }
    if (stepX) {
      err -= dz;
      cx += sx;
    }
    if (stepZ) {
      err += dx;
      cz += sz;
    }
  }
}

const DIRS: ReadonlyArray<[number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.41421356],
  [1, -1, 1.41421356],
  [-1, 1, 1.41421356],
  [-1, -1, 1.41421356]
];

function computePath(startX: number, startZ: number, goalX: number, goalZ: number): Array<{ x: number; z: number }> {
  const sTile = findNearestWalkable(Math.floor(startX), Math.floor(startZ), 4);
  const gTile = findNearestWalkable(Math.floor(goalX), Math.floor(goalZ), 6);

  if (sTile.x === gTile.x && sTile.z === gTile.z) {
    return [{ x: gTile.x + 0.5, z: gTile.z + 0.5 }];
  }

  // Fast direct-line shortcut
  if (hasLineOfSight(sTile.x, sTile.z, gTile.x, gTile.z)) {
    return [{ x: gTile.x + 0.5, z: gTile.z + 0.5 }];
  }

  searchStamp++;
  if (searchStamp >= 0xfffffffe) {
    closedStamp.fill(0);
    openStamp.fill(0);
    searchStamp = 1;
  }
  const stamp = searchStamp;

  const startIdx = sTile.z * gridW + sTile.x;
  const goalIdx = gTile.z * gridW + gTile.x;

  let heapSize = 0;

  const heapSwap = (a: number, b: number) => {
    const na = heapNodes[a];
    const nb = heapNodes[b];
    heapNodes[a] = nb;
    heapNodes[b] = na;
    heapPos[nb] = a;
    heapPos[na] = b;
  };

  const siftUp = (idx: number) => {
    let i = idx;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (fScore[heapNodes[i]] < fScore[heapNodes[parent]]) {
        heapSwap(i, parent);
        i = parent;
      } else {
        break;
      }
    }
  };

  const siftDown = (idx: number) => {
    let i = idx;
    while (true) {
      const left = (i << 1) + 1;
      const right = left + 1;
      let smallest = i;
      if (left < heapSize && fScore[heapNodes[left]] < fScore[heapNodes[smallest]]) {
        smallest = left;
      }
      if (right < heapSize && fScore[heapNodes[right]] < fScore[heapNodes[smallest]]) {
        smallest = right;
      }
      if (smallest !== i) {
        heapSwap(i, smallest);
        i = smallest;
      } else {
        break;
      }
    }
  };

  const pushOpen = (node: number) => {
    heapNodes[heapSize] = node;
    heapPos[node] = heapSize;
    openStamp[node] = stamp;
    siftUp(heapSize);
    heapSize++;
  };

  const popOpen = (): number => {
    const top = heapNodes[0];
    heapSize--;
    if (heapSize > 0) {
      const last = heapNodes[heapSize];
      heapNodes[0] = last;
      heapPos[last] = 0;
      siftDown(0);
    }
    openStamp[top] = 0;
    return top;
  };

  gScore[startIdx] = 0;
  fScore[startIdx] = octile(sTile.x, sTile.z, gTile.x, gTile.z);
  cameFrom[startIdx] = -1;
  pushOpen(startIdx);

  let bestNode = startIdx;
  let bestH = fScore[startIdx];
  let expanded = 0;
  const maxExpansions = 1800;

  while (heapSize > 0 && expanded < maxExpansions) {
    const current = popOpen();
    if (current === goalIdx) {
      bestNode = goalIdx;
      break;
    }
    closedStamp[current] = stamp;
    expanded++;

    const cx = current % gridW;
    const cz = (current - cx) / gridW;
    const h = octile(cx, cz, gTile.x, gTile.z);
    if (h < bestH) {
      bestH = h;
      bestNode = current;
    }

    const curG = gScore[current];
    for (let d = 0; d < 8; d++) {
      const [dx, dz, cost] = DIRS[d];
      const nx = cx + dx;
      const nz = cz + dz;
      if (!isWalkable(nx, nz)) continue;
      // Prevent diagonal corner cutting
      if (dx !== 0 && dz !== 0) {
        if (!isWalkable(cx + dx, cz) || !isWalkable(cx, cz + dz)) continue;
      }

      const nIdx = nz * gridW + nx;
      if (closedStamp[nIdx] === stamp) continue;

      const tentativeG = curG + cost;
      if (openStamp[nIdx] !== stamp) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + octile(nx, nz, gTile.x, gTile.z);
        pushOpen(nIdx);
      } else if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + octile(nx, nz, gTile.x, gTile.z);
        siftUp(heapPos[nIdx]);
      }
    }
  }

  // Reconstruct tile path
  const raw: Array<{ tx: number; tz: number }> = [];
  let cur = bestNode;
  while (cur !== -1) {
    const x = cur % gridW;
    const z = (cur - x) / gridW;
    raw.push({ tx: x, tz: z });
    if (cur === startIdx) break;
    cur = cameFrom[cur];
  }
  raw.reverse();

  if (raw.length <= 1) {
    return [{ x: gTile.x + 0.5, z: gTile.z + 0.5 }];
  }

  // String-pulling / LOS smoothing
  const smoothed: Array<{ x: number; z: number }> = [];
  let anchor = 0;
  while (anchor < raw.length - 1) {
    let furthest = anchor + 1;
    for (let test = raw.length - 1; test > anchor + 1; test--) {
      if (hasLineOfSight(raw[anchor].tx, raw[anchor].tz, raw[test].tx, raw[test].tz)) {
        furthest = test;
        break;
      }
    }
    smoothed.push({ x: raw[furthest].tx + 0.5, z: raw[furthest].tz + 0.5 });
    anchor = furthest;
  }

  return smoothed;
}

self.onmessage = (ev: MessageEvent<WorkerInMsg>) => {
  const msg = ev.data;
  if (msg.type === 'init') {
    resizeBuffers(msg.width, msg.height);
    walkable = msg.walkable;
  } else if (msg.type === 'patch') {
    for (let i = 0; i < msg.cells.length; i++) {
      const c = msg.cells[i];
      if (c.index >= 0 && c.index < walkable.length) {
        walkable[c.index] = c.walkable;
      }
    }
  } else if (msg.type === 'find_path') {
    const path = computePath(msg.startX, msg.startZ, msg.goalX, msg.goalZ);
    const response: PathResultMsg = {
      type: 'path_result',
      requestId: msg.requestId,
      unitId: msg.unitId,
      path
    };
    self.postMessage(response);
  }
};
