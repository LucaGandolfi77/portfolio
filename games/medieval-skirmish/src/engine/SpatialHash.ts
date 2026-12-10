import type { Entity } from '../core/types';
import { clamp } from '../core/math';

/**
 * Uniform 2D grid of reusable buckets. Buckets keep their backing arrays
 * between rebuilds (only their length is reset), so the hot path allocates
 * nothing. Callers are responsible for precise distance checks.
 */
export class SpatialHash {
  readonly cell: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly buckets: Entity[][];

  constructor(size: number, cell = 4) {
    this.cell = cell > 0 ? cell : 4;
    this.cols = Math.max(1, Math.ceil(size / this.cell));
    this.rows = this.cols;
    this.buckets = new Array<Entity[]>(this.cols * this.rows);
    for (let i = 0; i < this.buckets.length; i++) this.buckets[i] = [];
  }

  private cx(x: number): number {
    return clamp(Math.floor(x / this.cell), 0, this.cols - 1);
  }

  private cz(z: number): number {
    return clamp(Math.floor(z / this.cell), 0, this.rows - 1);
  }

  rebuild(entities: Iterable<Entity>): void {
    for (let i = 0; i < this.buckets.length; i++) this.buckets[i]!.length = 0;
    for (const e of entities) {
      if (!e.alive) continue;
      const b = this.buckets[this.cz(e.z) * this.cols + this.cx(e.x)]!;
      b.push(e);
    }
  }

  query(x: number, z: number, r: number, out: Entity[]): Entity[] {
    out.length = 0;
    const minX = this.cx(x - r);
    const maxX = this.cx(x + r);
    const minZ = this.cz(z - r);
    const maxZ = this.cz(z + r);
    for (let cz = minZ; cz <= maxZ; cz++) {
      const row = cz * this.cols;
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.buckets[row + cx]!;
        for (let i = 0; i < bucket.length; i++) out.push(bucket[i]!);
      }
    }
    return out;
  }
}
