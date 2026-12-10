import type { Vec2 } from '../core/types';

const SQRT2 = Math.SQRT2;
const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];

export interface PathFinderOptions {
  maxNodes?: number;
}

export interface FlowField {
  size: number;
  /** 0 = no direction, otherwise (dx + 1) * 3 + (dz + 1) + 1. */
  directions: Uint8Array;
  /** Manhattan-ish distance in tiles, 65535 = unreachable. */
  distance: Uint16Array;
}

function tileCenter(tx: number, tz: number): Vec2 {
  return { x: tx + 0.5, z: tz + 0.5 };
}

function isWalkable(grid: Uint8Array, size: number, x: number, z: number): boolean {
  return x >= 0 && z >= 0 && x < size && z < size && grid[z * size + x] === 0;
}

function canMove(grid: Uint8Array, size: number, x: number, z: number, dx: number, dz: number): boolean {
  const nx = x + dx;
  const nz = z + dz;
  if (!isWalkable(grid, size, nx, nz)) return false;
  if (dx !== 0 && dz !== 0) {
    if (!isWalkable(grid, size, x + dx, z) || !isWalkable(grid, size, x, z + dz)) return false;
  }
  return true;
}

function nearestWalkable(grid: Uint8Array, size: number, x: number, z: number): { x: number; z: number } | null {
  if (isWalkable(grid, size, x, z)) return { x, z };
  for (let radius = 1; radius <= 8; radius++) {
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) !== radius && Math.abs(dz) !== radius) continue;
        const nx = x + dx;
        const nz = z + dz;
        if (isWalkable(grid, size, nx, nz)) return { x: nx, z: nz };
      }
    }
  }
  return null;
}

/** Bresenham line with diagonal corner checks, used to simplify raw A* paths. */
function lineOfSight(grid: Uint8Array, size: number, ax: number, az: number, bx: number, bz: number): boolean {
  let x = ax;
  let z = az;
  const dx = Math.abs(bx - ax);
  const dz = Math.abs(bz - az);
  const sx = ax < bx ? 1 : -1;
  const sz = az < bz ? 1 : -1;
  let err = dx - dz;
  let guard = 0;
  while (x !== bx || z !== bz) {
    if (guard++ > size * 4) return false;
    const e2 = err * 2;
    let stepX = 0;
    let stepZ = 0;
    if (e2 > -dz) {
      err -= dz;
      stepX = sx;
    }
    if (e2 < dx) {
      err += dx;
      stepZ = sz;
    }
    if (!isWalkable(grid, size, x + stepX, z + stepZ)) return false;
    if (stepX !== 0 && stepZ !== 0) {
      if (!isWalkable(grid, size, x + stepX, z) || !isWalkable(grid, size, x, z + stepZ)) return false;
    }
    x += stepX;
    z += stepZ;
  }
  return true;
}

function simplify(grid: Uint8Array, size: number, path: Vec2[]): Vec2[] {
  if (path.length <= 2) return path;
  const out: Vec2[] = [path[0]!];
  let anchor = 0;
  while (anchor < path.length - 1) {
    let best = anchor + 1;
    for (let candidate = path.length - 1; candidate > anchor + 1; candidate--) {
      if (
        lineOfSight(
          grid,
          size,
          Math.floor(path[anchor]!.x),
          Math.floor(path[anchor]!.z),
          Math.floor(path[candidate]!.x),
          Math.floor(path[candidate]!.z),
        )
      ) {
        best = candidate;
        break;
      }
    }
    out.push(path[best]!);
    anchor = best;
  }
  return out;
}

/**
 * A* over the tile grid with octile heuristic, corner-safe diagonals and
 * line-of-sight smoothing. Operates entirely inside the worker.
 */
export function findPath(
  grid: Uint8Array,
  size: number,
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
  options: PathFinderOptions = {},
): Vec2[] {
  const maxNodes = options.maxNodes ?? size * size;
  const start = nearestWalkable(grid, size, Math.floor(startX), Math.floor(startZ));
  const goal = nearestWalkable(grid, size, Math.floor(goalX), Math.floor(goalZ));
  if (!start || !goal) return [];
  if (start.x === goal.x && start.z === goal.z) return [tileCenter(goal.x, goal.z)];

  const count = size * size;
  const gScore = new Float32Array(count).fill(Infinity);
  const fScore = new Float32Array(count);
  const cameFrom = new Int32Array(count).fill(-1);
  const closed = new Uint8Array(count);
  const heap: number[] = [];
  const heapF: number[] = [];

  const startIndex = start.z * size + start.x;
  const goalIndex = goal.z * size + goal.x;

  const push = (index: number, f: number) => {
    heap.push(index);
    heapF.push(f);
    let child = heap.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (heapF[parent]! <= f) break;
      heap[child] = heap[parent]!;
      heapF[child] = heapF[parent]!;
      child = parent;
    }
    heap[child] = index;
    heapF[child] = f;
  };

  const pop = (): number => {
    const top = heap[0]!;
    const lastIndex = heap.pop()!;
    const lastF = heapF.pop()!;
    if (heap.length > 0) {
      let parent = 0;
      const length = heap.length;
      while (true) {
        let child = parent * 2 + 1;
        if (child >= length) break;
        if (child + 1 < length && heapF[child + 1]! < heapF[child]!) child++;
        if (heapF[child]! >= lastF) break;
        heap[parent] = heap[child]!;
        heapF[parent] = heapF[child]!;
        parent = child;
      }
      heap[parent] = lastIndex;
      heapF[parent] = lastF;
    }
    return top;
  };

  const heuristic = (x: number, z: number) => {
    const dx = Math.abs(x - goal.x);
    const dz = Math.abs(z - goal.z);
    return (dx + dz) + (SQRT2 - 2) * Math.min(dx, dz);
  };

  gScore[startIndex] = 0;
  fScore[startIndex] = heuristic(start.x, start.z);
  push(startIndex, fScore[startIndex]!);
  let expanded = 0;

  while (heap.length > 0 && expanded < maxNodes) {
    const current = pop();
    if (closed[current]) continue;
    closed[current] = 1;
    expanded++;
    if (current === goalIndex) break;

    const cx = current % size;
    const cz = (current / size) | 0;

    for (let i = 0; i < 8; i++) {
      const dx = DX[i]!;
      const dz = DZ[i]!;
      if (!canMove(grid, size, cx, cz, dx, dz)) continue;
      const nx = cx + dx;
      const nz = cz + dz;
      const next = nz * size + nx;
      if (closed[next]) continue;
      const step = dx !== 0 && dz !== 0 ? SQRT2 : 1;
      const tentative = gScore[current]! + step;
      if (tentative >= gScore[next]!) continue;
      cameFrom[next] = current;
      gScore[next] = tentative;
      fScore[next] = tentative + heuristic(nx, nz);
      push(next, fScore[next]!);
    }
  }

  if (cameFrom[goalIndex] === -1 && goalIndex !== startIndex) return [];
  const raw: Vec2[] = [];
  let cursor = goalIndex;
  let guard = 0;
  while (cursor !== -1 && guard++ < count) {
    raw.push(tileCenter(cursor % size, (cursor / size) | 0));
    if (cursor === startIndex) break;
    cursor = cameFrom[cursor]!;
  }
  raw.reverse();
  raw.shift();
  if (raw.length === 0) return [tileCenter(goal.x, goal.z)];
  return simplify(grid, size, [tileCenter(start.x, start.z), ...raw]).slice(1);
}

/** BFS flow field for efficient group movement (used for 8+ unit orders). */
export function computeFlowField(
  grid: Uint8Array,
  size: number,
  goalX: number,
  goalZ: number,
): FlowField {
  const distance = new Uint16Array(size * size).fill(65535);
  const directions = new Uint8Array(size * size);
  const goal = nearestWalkable(grid, size, Math.floor(goalX), Math.floor(goalZ));
  if (!goal) return { size, directions, distance };
  const queue = new Int32Array(size * size);
  let head = 0;
  let tail = 0;
  const start = goal.z * size + goal.x;
  distance[start] = 0;
  queue[tail++] = start;

  while (head < tail) {
    const current = queue[head++]!;
    const cx = current % size;
    const cz = (current / size) | 0;
    const nextDistance = distance[current]! + 1;
    for (let i = 0; i < 8; i++) {
      const dx = DX[i]!;
      const dz = DZ[i]!;
      if (!canMove(grid, size, cx, cz, dx, dz)) continue;
      const nx = cx + dx;
      const nz = cz + dz;
      const next = nz * size + nx;
      if (distance[next]! <= nextDistance) continue;
      distance[next] = nextDistance;
      queue[tail++] = next;
    }
  }

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const index = z * size + x;
      if (distance[index] === 0 || distance[index] === 65535) continue;
      let bestDistance = distance[index]!;
      let bestDx = 0;
      let bestDz = 0;
      for (let i = 0; i < 8; i++) {
        const dx = DX[i]!;
        const dz = DZ[i]!;
        if (!canMove(grid, size, x, z, dx, dz)) continue;
        const candidate = distance[(z + dz) * size + (x + dx)]!;
        if (candidate < bestDistance) {
          bestDistance = candidate;
          bestDx = dx;
          bestDz = dz;
        }
      }
      if (bestDx !== 0 || bestDz !== 0) {
        directions[index] = (bestDx + 1) * 3 + (bestDz + 1) + 1;
      }
    }
  }

  return { size, directions, distance };
}

export function decodeDirection(value: number): { dx: number; dz: number } {
  if (value === 0) return { dx: 0, dz: 0 };
  const encoded = value - 1;
  return { dx: Math.floor(encoded / 3) - 1, dz: (encoded % 3) - 1 };
}
