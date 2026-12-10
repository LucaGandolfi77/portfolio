/**
 * Uniform-grid spatial hash for fast neighbour queries.
 * Used for unit separation, combat target acquisition and click picking.
 */
export interface SpatialItem {
  x: number;
  z: number;
}

export class SpatialHash<T extends SpatialItem> {
  private readonly cell: number;
  private readonly map = new Map<number, T[]>();

  constructor(cellSize = 2) {
    this.cell = cellSize;
  }

  private key(cx: number, cz: number): number {
    return (cx + 32768) * 65536 + (cz + 32768);
  }

  clear(): void {
    this.map.clear();
  }

  insert(item: T): void {
    const cx = Math.floor(item.x / this.cell);
    const cz = Math.floor(item.z / this.cell);
    const key = this.key(cx, cz);
    let bucket = this.map.get(key);
    if (!bucket) {
      bucket = [];
      this.map.set(key, bucket);
    }
    bucket.push(item);
  }

  rebuild(items: Iterable<T>): void {
    this.clear();
    for (const item of items) this.insert(item);
  }

  /** Collect items in the cells touched by a square of half-size `r`. */
  query(x: number, z: number, r: number, out: T[] = []): T[] {
    out.length = 0;
    const minX = Math.floor((x - r) / this.cell);
    const maxX = Math.floor((x + r) / this.cell);
    const minZ = Math.floor((z - r) / this.cell);
    const maxZ = Math.floor((z + r) / this.cell);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cz = minZ; cz <= maxZ; cz++) {
        const bucket = this.map.get(this.key(cx, cz));
        if (bucket) for (const item of bucket) out.push(item);
      }
    }
    return out;
  }

  forEach(fn: (item: T) => void): void {
    for (const bucket of this.map.values()) for (const item of bucket) fn(item);
  }
}
