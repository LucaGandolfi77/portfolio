/**
 * 2D Uniform Spatial Hash Grid for O(1) neighbor queries,
 * boids unit separation, and combat target acquisition.
 */
export interface SpatialItem {
  id: number;
  x: number;
  z: number;
}

export class SpatialHash<T extends SpatialItem> {
  private readonly cellSize: number;
  private readonly gridWidth: number;
  private readonly gridHeight: number;
  private readonly cells: T[][];

  constructor(worldWidth: number, worldHeight: number, cellSize = 4) {
    this.cellSize = cellSize;
    this.gridWidth = Math.ceil(worldWidth / cellSize);
    this.gridHeight = Math.ceil(worldHeight / cellSize);
    const total = this.gridWidth * this.gridHeight;
    this.cells = new Array<T[]>(total);
    for (let i = 0; i < total; i++) {
      this.cells[i] = [];
    }
  }

  clear(): void {
    for (let i = 0; i < this.cells.length; i++) {
      this.cells[i].length = 0;
    }
  }

  private clampX(cx: number): number {
    return cx < 0 ? 0 : cx >= this.gridWidth ? this.gridWidth - 1 : cx;
  }

  private clampZ(cz: number): number {
    return cz < 0 ? 0 : cz >= this.gridHeight ? this.gridHeight - 1 : cz;
  }

  insert(item: T): void {
    const cx = this.clampX(Math.floor(item.x / this.cellSize));
    const cz = this.clampZ(Math.floor(item.z / this.cellSize));
    this.cells[cz * this.gridWidth + cx].push(item);
  }

  /**
   * Populates `out` with all items within `radius` of (x, z).
   * Reuses caller-provided array to avoid GC pressure during 20Hz ticks.
   */
  queryRadius(x: number, z: number, radius: number, out: T[]): T[] {
    out.length = 0;
    const minX = this.clampX(Math.floor((x - radius) / this.cellSize));
    const maxX = this.clampX(Math.floor((x + radius) / this.cellSize));
    const minZ = this.clampZ(Math.floor((z - radius) / this.cellSize));
    const maxZ = this.clampZ(Math.floor((z + radius) / this.cellSize));
    const rSq = radius * radius;

    for (let cz = minZ; cz <= maxZ; cz++) {
      const rowOffset = cz * this.gridWidth;
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.cells[rowOffset + cx];
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          const dx = item.x - x;
          const dz = item.z - z;
          if (dx * dx + dz * dz <= rSq) {
            out.push(item);
          }
        }
      }
    }
    return out;
  }
}
