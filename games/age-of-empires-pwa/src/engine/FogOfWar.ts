import { BuildingEntity, FogState, TeamId, UnitEntity } from '../types/rts';
import { BUILDING_DEFS, UNIT_DEFS } from '../data/gameData';

/**
 * 3-State GPU-ready Fog of War Grid:
 *   0 = Unexplored (pure black)
 *   1 = Explored / Shrouded (dimmed terrain, shows last-seen static buildings)
 *   2 = Visible (bright, live enemy units & combat)
 *
 * Also writes smoothly interpolated RGBA/Red byte buffer directly consumable
 * by a Three.js DataTexture (with LinearFilter) and the 2D Minimap canvas.
 */
export class FogOfWar {
  public readonly width: number;
  public readonly height: number;
  public readonly grid: Uint8Array<ArrayBuffer>;
  public readonly textureData: Uint8Array<ArrayBuffer>; // RGBA for WebGL2/WebGL1 broad mobile compatibility
  public dirty = true;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.grid = new Uint8Array(width * height);
    this.textureData = new Uint8Array(width * height * 4);
    this.reset();
  }

  reset(): void {
    this.grid.fill(0);
    for (let i = 0; i < this.width * this.height; i++) {
      const idx = i * 4;
      this.textureData[idx] = 0;
      this.textureData[idx + 1] = 0;
      this.textureData[idx + 2] = 0;
      this.textureData[idx + 3] = 255;
    }
    this.dirty = true;
  }

  getState(tileX: number, tileZ: number): FogState {
    if (tileX < 0 || tileZ < 0 || tileX >= this.width || tileZ >= this.height) {
      return 0;
    }
    return this.grid[tileZ * this.width + tileX] as FogState;
  }

  isVisible(x: number, z: number): boolean {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    return this.getState(tx, tz) === 2;
  }

  isExplored(x: number, z: number): boolean {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    return this.getState(tx, tz) >= 1;
  }

  revealCircle(cx: number, cz: number, radius: number): void {
    const rSq = radius * radius;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius));
    const minZ = Math.max(0, Math.floor(cz - radius));
    const maxZ = Math.min(this.height - 1, Math.ceil(cz + radius));

    for (let z = minZ; z <= maxZ; z++) {
      const dz = z + 0.5 - cz;
      const dzSq = dz * dz;
      const row = z * this.width;
      for (let x = minX; x <= maxX; x++) {
        const dx = x + 0.5 - cx;
        if (dx * dx + dzSq <= rSq) {
          this.grid[row + x] = 2;
        }
      }
    }
  }

  update(team: TeamId, units: UnitEntity[], buildings: BuildingEntity[]): void {
    const g = this.grid;
    // Downgrade previously Visible (2) tiles to Explored/Shrouded (1)
    for (let i = 0; i < g.length; i++) {
      if (g[i] === 2) g[i] = 1;
    }

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.team !== team || u.state === 'dead' || u.state === 'garrisoned') continue;
      this.revealCircle(u.x, u.z, UNIT_DEFS[u.type].lineOfSight);
    }

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.team !== team || b.hp <= 0) continue;
      const los = b.complete ? BUILDING_DEFS[b.type].lineOfSight : 4.5;
      this.revealCircle(b.x, b.z, los);
    }

    // Smoothly blend texture values toward target visibility so Fog transitions feel organic
    const tex = this.textureData;
    for (let i = 0; i < g.length; i++) {
      const state = g[i];
      const target = state === 2 ? 255 : state === 1 ? 112 : 12;
      const idx = i * 4;
      const cur = tex[idx];
      const next = cur + Math.round((target - cur) * 0.42);
      const clamped = Math.abs(target - next) <= 2 ? target : next;
      tex[idx] = clamped;
      tex[idx + 1] = clamped;
      tex[idx + 2] = clamped;
      tex[idx + 3] = 255;
    }
    this.dirty = true;
  }

  exportExplored(): number[] {
    const arr = new Array<number>(this.grid.length);
    for (let i = 0; i < this.grid.length; i++) {
      arr[i] = this.grid[i] >= 1 ? 1 : 0;
    }
    return arr;
  }

  importExplored(data: number[]): void {
    if (data.length !== this.grid.length) return;
    for (let i = 0; i < data.length; i++) {
      this.grid[i] = data[i] ? 1 : 0;
      const v = data[i] ? 112 : 12;
      const idx = i * 4;
      this.textureData[idx] = v;
      this.textureData[idx + 1] = v;
      this.textureData[idx + 2] = v;
      this.textureData[idx + 3] = 255;
    }
    this.dirty = true;
  }
}
