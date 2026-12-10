import type { Simulation } from '../Simulation';
import { SIM_DT, VISIBILITY } from '../../core/constants';
import { clamp } from '../../core/math';

/** Recomputes per-team visibility every ~3 ticks; player arrays are public. */
export class FogSystem {
  private timer = 0;
  private readonly teamVisible: Uint8Array[];
  private readonly teamExplored: Uint8Array[];

  constructor(private readonly sim: Simulation) {
    const total = sim.grid.size * sim.grid.size;
    this.teamVisible = [new Uint8Array(total), new Uint8Array(total), new Uint8Array(total)];
    this.teamExplored = [new Uint8Array(total), new Uint8Array(total), new Uint8Array(total)];
  }

  reset(): void {
    this.timer = 0;
    for (let t = 0; t < 3; t++) {
      this.teamVisible[t]!.fill(0);
      this.teamExplored[t]!.fill(0);
    }
    this.sim.visible.fill(0);
    this.sim.explored.fill(0);
  }

  /** Re-seed the player's remembered fog after loading a save. */
  restore(visible: ArrayLike<number>, explored: ArrayLike<number>): void {
    this.timer = 3 * SIM_DT;
    this.teamVisible[0]!.set(visible);
    this.teamExplored[0]!.set(explored);
    this.sim.visible.set(visible);
    this.sim.explored.set(explored);
  }

  step(dt: number = SIM_DT): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 3 * SIM_DT;

    const n = this.sim.grid.size;
    for (let team = 0; team < 3; team++) {
      const vis = this.teamVisible[team]!;
      const exp = this.teamExplored[team]!;
      vis.fill(VISIBILITY.HIDDEN);
      for (let i = 0; i < exp.length; i++) {
        if (exp[i] === VISIBILITY.VISIBLE) vis[i] = VISIBILITY.SHROUDED;
      }
      for (const u of this.sim.world.units) {
        if (u.alive && u.team === team) this.reveal(u.x, u.z, u.sight, vis, exp, n);
      }
      for (const b of this.sim.world.buildings) {
        if (b.alive && b.team === team) this.reveal(b.x, b.z, b.sight, vis, exp, n);
      }
    }

    this.sim.visible.set(this.teamVisible[0]!);
    this.sim.explored.set(this.teamExplored[0]!);
  }

  private reveal(
    x: number,
    z: number,
    sight: number,
    vis: Uint8Array,
    exp: Uint8Array,
    n: number,
  ): void {
    const r = sight;
    const r2 = r * r;
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    const minX = clamp(cx - Math.ceil(r), 0, n - 1);
    const maxX = clamp(cx + Math.ceil(r), 0, n - 1);
    const minZ = clamp(cz - Math.ceil(r), 0, n - 1);
    const maxZ = clamp(cz + Math.ceil(r), 0, n - 1);
    for (let tz = minZ; tz <= maxZ; tz++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if ((tx - x) ** 2 + (tz - z) ** 2 > r2) continue;
        const i = tz * n + tx;
        vis[i] = VISIBILITY.VISIBLE;
        exp[i] = VISIBILITY.VISIBLE;
      }
    }
  }
}
