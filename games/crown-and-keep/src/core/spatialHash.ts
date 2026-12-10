export interface SpatialPoint {
  x: number;
  z: number;
}

/**
 * Uniform 2D spatial hash used for neighbour queries, unit separation,
 * target acquisition and proximity checks. Rebuilt from compact typed data
 * once per simulation tick, so steady-state allocations stay low.
 */
export class SpatialHash<T extends SpatialPoint> {
  readonly cellSize: number;
  private readonly cells = new Map<number, T[]>();
  private readonly queryBuffer: T[] = [];

  constructor(cellSize: number) {
    this.cellSize = cellSize;
  }

  clear(): void {
    for (const bucket of this.cells.values()) bucket.length = 0;
  }

  rebuild(items: readonly T[]): void {
    this.clear();
    for (const item of items) this.insert(item);
  }

  insert(item: T): void {
    const key = this.key(Math.floor(item.x / this.cellSize), Math.floor(item.z / this.cellSize));
    const bucket = this.cells.get(key);
    if (bucket) bucket.push(item);
    else this.cells.set(key, [item]);
  }

  queryCircle(x: number, z: number, radius: number): T[] {
    const out = this.queryBuffer;
    out.length = 0;
    const minX = Math.floor((x - radius) / this.cellSize);
    const maxX = Math.floor((x + radius) / this.cellSize);
    const minZ = Math.floor((z - radius) / this.cellSize);
    const maxZ = Math.floor((z + radius) / this.cellSize);
    const r2 = radius * radius;
    for (let cz = minZ; cz <= maxZ; cz++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.cells.get(this.key(cx, cz));
        if (!bucket) continue;
        for (const item of bucket) {
          const dx = item.x - x;
          const dz = item.z - z;
          if (dx * dx + dz * dz <= r2) out.push(item);
        }
      }
    }
    return out;
  }

  queryRect(minX: number, minZ: number, maxX: number, maxZ: number): T[] {
    const out = this.queryBuffer;
    out.length = 0;
    const cellMinX = Math.floor(minX / this.cellSize);
    const cellMaxX = Math.floor(maxX / this.cellSize);
    const cellMinZ = Math.floor(minZ / this.cellSize);
    const cellMaxZ = Math.floor(maxZ / this.cellSize);
    for (let cz = cellMinZ; cz <= cellMaxZ; cz++) {
      for (let cx = cellMinX; cx <= cellMaxX; cx++) {
        const bucket = this.cells.get(this.key(cx, cz));
        if (!bucket) continue;
        for (const item of bucket) {
          if (item.x >= minX && item.x <= maxX && item.z >= minZ && item.z <= maxZ) out.push(item);
        }
      }
    }
    return out;
  }

  /** Returns a copy when callers need to mutate or retain the query result. */
  snapshotCircle(x: number, z: number, radius: number): T[] {
    return [...this.queryCircle(x, z, radius)];
  }

  private key(cx: number, cz: number): number {
    return (cx + 512) * 2048 + (cz + 512);
  }
}
