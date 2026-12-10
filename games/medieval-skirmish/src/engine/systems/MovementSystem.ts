import type { Simulation } from '../Simulation';
import type { Entity, Unit } from '../../core/types';
import { approachAngle } from '../../core/math';

/**
 * Consumes worker-produced paths, applies lightweight separation steering,
 * avoids static blocked tiles and rotates units smoothly toward travel.
 */
export class MovementSystem {
  private readonly goals = new Map<number, { x: number; z: number }>();
  private readonly pending = new Set<number>();
  private readonly generation = new Map<number, number>();
  private readonly stuckTime = new Map<number, number>();
  private readonly lastX = new Map<number, number>();
  private readonly lastZ = new Map<number, number>();
  private readonly scratch: Entity[] = [];

  constructor(private readonly sim: Simulation) {}

  requestPath(unit: Unit, tx: number, tz: number): void {
    if (!unit.alive) return;
    const id = unit.id;
    const goal = this.goals.get(id);
    if (
      goal &&
      (goal.x - tx) ** 2 + (goal.z - tz) ** 2 < 1.44 &&
      (this.pending.has(id) || unit.path.length > 0)
    ) {
      return;
    }
    const gen = (this.generation.get(id) ?? 0) + 1;
    this.generation.set(id, gen);
    this.goals.set(id, { x: tx, z: tz });
    this.pending.add(id);
    this.sim.world.pathfinder.request(unit.x, unit.z, tx, tz, (path) => {
      if (this.generation.get(id) !== gen) return;
      this.pending.delete(id);
      if (unit.alive) {
        unit.path = path;
        unit.pathIndex = 0;
      }
    });
  }

  clearPath(unit: Unit): void {
    const id = unit.id;
    this.generation.set(id, (this.generation.get(id) ?? 0) + 1);
    this.goals.delete(id);
    this.pending.delete(id);
    this.stuckTime.delete(id);
    this.lastX.delete(id);
    this.lastZ.delete(id);
    unit.path.length = 0;
    unit.pathIndex = 0;
  }

  reset(): void {
    this.goals.clear();
    this.pending.clear();
    this.generation.clear();
    this.stuckTime.clear();
    this.lastX.clear();
    this.lastZ.clear();
  }

  private findEscape(u: Unit, goal: { x: number; z: number }): { x: number; z: number } | null {
    const n = this.sim.grid.size;
    const cx = Math.floor(u.x);
    const cz = Math.floor(u.z);
    let best: { x: number; z: number } | null = null;
    let bestD = Infinity;
    for (let r = 1; r <= 3; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const tx = cx + dx;
          const tz = cz + dz;
          if (tx < 1 || tz < 1 || tx >= n - 1 || tz >= n - 1) continue;
          if (this.sim.grid.blocked[tz * n + tx]) continue;
          const x = tx + 0.5;
          const z = tz + 0.5;
          const d = (x - goal.x) ** 2 + (z - goal.z) ** 2;
          if (d < bestD) {
            bestD = d;
            best = { x, z };
          }
        }
      }
      if (best) break;
    }
    return best;
  }

  /** Re-arm move orders after a save restore so units keep walking. */
  seedGoals(): void {
    for (const u of this.sim.world.units) {
      if (!u.alive) continue;
      if (u.task.kind !== 'move' && u.task.kind !== 'attackMove') continue;
      const x = u.task.x;
      const z = u.task.z;
      if (x === undefined || z === undefined) continue;
      this.goals.set(u.id, { x, z });
      if (u.path.length === 0) this.requestPath(u, x, z);
    }
  }

  step(dt: number): void {
    const world = this.sim.world;
    for (const u of world.units) {
      if (!u.alive) continue;
      const goal = this.goals.get(u.id);
      if (!goal) {
        if (u.anim === 'walk') u.anim = 'idle';
        if (u.task.kind === 'idle') u.idleTime += dt;
        continue;
      }
      u.idleTime = 0;

      // A building placed over a unit (older saves, AI corner cases) must not
      // trap it forever: pop it to the nearest open tile and re-path.
      if (world.tileBlocked(u.x, u.z)) {
        const escape = this.findEscape(u, goal);
        if (escape) {
          u.x = escape.x;
          u.z = escape.z;
          this.clearPath(u);
          this.requestPath(u, goal.x, goal.z);
          continue;
        }
      }

      // 0.3 units, not 0.9: builders must reach the perimeter point to be
      // inside construction range, and precise moves feel better on touch.
      if ((u.x - goal.x) ** 2 + (u.z - goal.z) ** 2 < 0.09) {
        this.clearPath(u);
        u.ack = true;
        continue;
      }
      if (this.pending.has(u.id) || u.path.length === 0) continue;

      // Stuck watchdog: new buildings or crowding can invalidate a path.
      const seenX = this.lastX.get(u.id);
      const seenZ = this.lastZ.get(u.id);
      if (seenX === undefined || seenZ === undefined) {
        this.lastX.set(u.id, u.x);
        this.lastZ.set(u.id, u.z);
      } else {
        const moved2 = (u.x - seenX) ** 2 + (u.z - seenZ) ** 2;
        if (moved2 < 0.0025) {
          const stuck = (this.stuckTime.get(u.id) ?? 0) + dt;
          this.stuckTime.set(u.id, stuck);
          if (stuck >= 1.5) {
            const gx = goal.x;
            const gz = goal.z;
            this.clearPath(u);
            this.requestPath(u, gx, gz);
            this.lastX.set(u.id, u.x);
            this.lastZ.set(u.id, u.z);
            continue;
          }
        } else {
          this.stuckTime.set(u.id, 0);
          this.lastX.set(u.id, u.x);
          this.lastZ.set(u.id, u.z);
        }
      }

      // Advance past waypoints already reached.
      let idx = u.pathIndex * 2;
      while (idx + 1 < u.path.length) {
        const dx = u.path[idx]! - u.x;
        const dz = u.path[idx + 1]! - u.z;
        if (dx * dx + dz * dz < 0.09) {
          u.pathIndex++;
          idx += 2;
        } else break;
      }
      if (idx + 1 >= u.path.length) {
        this.clearPath(u);
        u.ack = true;
        continue;
      }

      let dirX = u.path[idx]! - u.x;
      let dirZ = u.path[idx + 1]! - u.z;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;

      // Separation from nearby units, buildings and nodes.
      const near = this.scratch;
      world.spatial.query(u.x, u.z, u.radius * 3 + 1.6, near);
      let sepX = 0;
      let sepZ = 0;
      for (const other of near) {
        if (other === u || !other.alive || other.kind === 'projectile') continue;
        const dx = u.x - other.x;
        const dz = u.z - other.z;
        const d2 = dx * dx + dz * dz;
        const min = u.radius + other.radius + 0.12;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (min - d) / min;
          sepX += (dx / d) * push;
          sepZ += (dz / d) * push;
        }
      }
      dirX += sepX * 0.9;
      dirZ += sepZ * 0.9;
      const dirLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= dirLen;
      dirZ /= dirLen;

      const step = u.speed * dt;
      let nx = u.x + dirX * step;
      let nz = u.z + dirZ * step;
      if (world.tileBlocked(nx, nz)) {
        // Slide along whichever axis stays clear rather than stopping dead.
        if (!world.tileBlocked(nx, u.z)) nz = u.z;
        else if (!world.tileBlocked(u.x, nz)) nx = u.x;
        else {
          nx = u.x;
          nz = u.z;
        }
      }
      const n = world.grid.size;
      nx = Math.max(0.2, Math.min(n - 0.2, nx));
      nz = Math.max(0.2, Math.min(n - 0.2, nz));
      if (nx !== u.x || nz !== u.z) {
        u.facing = approachAngle(u.facing, Math.atan2(nz - u.z, nx - u.x), 7 * dt);
        u.x = nx;
        u.z = nz;
        if (u.anim !== 'work' && u.anim !== 'attack') u.anim = 'walk';
      }
    }
  }
}
