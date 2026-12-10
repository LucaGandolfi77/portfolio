import type { Simulation } from '../Simulation';
import type { Entity, Unit } from '../../core/types';
import { COUNTERS, SIM_DT, TOWN_CENTER_ARROW_DAMAGE } from '../../core/constants';
import { dist } from '../../core/math';

/** Target acquisition, melee/ranged combat, deaths and defensive tower fire. */
export class CombatSystem {
  private readonly scratch: Entity[] = [];
  private readonly moveGoals = new Map<number, { x: number; z: number }>();
  private readonly origins = new Map<number, { x: number; z: number }>();

  constructor(private readonly sim: Simulation) {}

  reset(): void {
    this.moveGoals.clear();
    this.origins.clear();
    this.lastAlertAt = -Infinity;
  }

  private isEnemy(u: Unit, e: Entity): boolean {
    return e.alive && e.team !== u.team && (e.kind === 'unit' || e.kind === 'building');
  }

  private acquire(u: Unit): Entity | undefined {
    const world = this.sim.world;
    const candidates = this.scratch;
    const radius = u.stance === 'defensive' ? u.sight / 2 : u.sight;
    let ox = u.x;
    let oz = u.z;
    if (u.stance === 'defensive' && u.homeId !== null) {
      const home = world.get(u.homeId);
      if (home) {
        ox = home.x;
        oz = home.z;
      }
    }
    world.spatial.query(u.x, u.z, u.sight, candidates);
    let best: Entity | undefined;
    let bestD2 = Infinity;
    for (const e of candidates) {
      if (!this.isEnemy(u, e)) continue;
      const fromX = u.stance === 'defensive' ? ox : u.x;
      const fromZ = u.stance === 'defensive' ? oz : u.z;
      if ((e.x - fromX) ** 2 + (e.z - fromZ) ** 2 > radius * radius) continue;
      const d2 = (u.x - e.x) ** 2 + (u.z - e.z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  step(dt: number = SIM_DT): void {
    const sim = this.sim;
    const world = sim.world;

    for (const u of world.units) {
      if (!u.alive) continue;
      if (u.cooldownLeft > 0) u.cooldownLeft = Math.max(0, u.cooldownLeft - dt);

      if (u.ack && u.task.kind === 'attackMove') {
        u.task = { kind: 'idle' };
        this.moveGoals.delete(u.id);
      }

      const working =
        u.type === 'villager' &&
        (u.task.kind === 'gather' ||
          u.task.kind === 'build' ||
          u.task.kind === 'repair' ||
          u.task.kind === 'return' ||
          u.task.kind === 'garrison');
      if (working) continue;
      if (u.stance === 'standGround' && u.task.kind !== 'attack') continue;

      let target: Entity | undefined;
      if (u.task.kind === 'attack') {
        const t = world.get(u.task.targetId);
        if (t && this.isEnemy(u, t)) target = t;
        else {
          u.task = { kind: 'idle' };
          sim.clearPath(u);
        }
      }
      if (!target) target = this.acquire(u);

      if (!target) {
        if (u.anim === 'attack') u.anim = u.task.kind === 'attackMove' ? 'walk' : 'idle';
        if (u.task.kind === 'attackMove' && u.task.x !== undefined && u.task.z !== undefined) {
          sim.requestPath(u, u.task.x, u.task.z);
        }
        continue;
      }

      if (u.task.kind === 'attackMove' && u.task.x !== undefined && u.task.z !== undefined) {
        this.moveGoals.set(u.id, { x: u.task.x, z: u.task.z });
      }

      const reach = u.range + target.radius;
      if (dist(u.x, u.z, target.x, target.z) > reach) {
        if (u.stance === 'standGround') {
          if (u.task.kind === 'attack') {
            u.task = { kind: 'idle' };
            sim.clearPath(u);
          }
          continue;
        }
        sim.requestPath(u, target.x, target.z);
        u.anim = 'walk';
        continue;
      }

      sim.clearPath(u);
      u.facing = Math.atan2(target.z - u.z, target.x - u.x);
      u.anim = 'attack';
      if (u.cooldownLeft > 0) continue;
      u.cooldownLeft = u.cooldown;
      this.attack(u, target);
    }

    // Garrisoned town centres fire defensive arrows.
    for (const b of world.buildings) {
      if (!b.alive || b.progress < 1 || b.type !== 'townCenter' || b.garrison.length === 0) continue;
      if (b.cooldownLeft > 0) {
        b.cooldownLeft = Math.max(0, b.cooldownLeft - dt);
        continue;
      }
      const candidates = this.scratch;
      world.spatial.query(b.x, b.z, 12, candidates);
      let victim: Unit | undefined;
      let bestD2 = Infinity;
      for (const e of candidates) {
        if (!e.alive || e.kind !== 'unit' || e.team === b.team) continue;
        const d2 = (b.x - e.x) ** 2 + (b.z - e.z) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          victim = e;
        }
      }
      if (!victim) continue;
      const d = Math.sqrt(bestD2);
      const p = world.spawnProjectile(
        b.id,
        victim.id,
        b.x,
        b.z,
        victim.x,
        victim.z,
        TOWN_CENTER_ARROW_DAMAGE * b.garrison.length,
        Math.max(0.2, d / 10),
        1,
        b.team,
      );
      this.origins.set(p.id, { x: b.x, z: b.z });
      b.cooldownLeft = 1.2;
      sim.emitSfx('bow', b.team);
      this.alert(victim, b.x, b.z);
    }
  }

  private attack(u: Unit, target: Entity): void {
    const sim = this.sim;
    const table = COUNTERS[u.type] as unknown as Record<string, number | undefined>;
    const key = target.kind === 'building' ? 'building' : target.type;
    let damage = u.attack * (table[key] ?? 1);
    if (u.range <= 1.5 && sim.hasTech(u.team, 'forging')) damage += 1;

    if (u.range <= 1.5) {
      sim.applyDamage(target, damage, u);
      sim.emitSfx('sword', u.team);
    } else {
      const d = dist(u.x, u.z, target.x, target.z);
      const miss = sim.rng.chance(sim.hasTech(u.team, 'ballistics') ? 0.02 : 0.12);
      const p = sim.world.spawnProjectile(
        u.id,
        target.id,
        u.x,
        u.z,
        target.x,
        target.z,
        miss ? 0 : damage,
        Math.max(0.2, d / 9),
        1,
        u.team,
      );
      this.origins.set(p.id, { x: u.x, z: u.z });
      sim.emitSfx('bow', u.team);
    }
    this.alert(target, u.x, u.z);
  }

  private lastAlertAt = -Infinity;

  private alert(victim: Entity, x: number, z: number): void {
    const sim = this.sim;
    if (victim.team !== 0) return;
    // One "Under Attack" alert every few seconds, not one per arrow.
    if (sim.time - this.lastAlertAt < 5) return;
    this.lastAlertAt = sim.time;
    sim.emitSfx('alert', 0);
    sim.emitPing(x, z, 0);
    sim.events.emit('toast', { text: 'Under attack!' });
  }

  stepProjectiles(dt: number = SIM_DT): void {
    const world = this.sim.world;
    for (const p of world.projectiles) {
      if (!p.alive) continue;
      p.t += dt / p.duration;
      const target = world.get(p.targetId);
      if (target && target.alive) {
        p.targetX = target.x;
        p.targetZ = target.z;
      }
      const origin = this.origins.get(p.id) ?? (world.get(p.sourceId) ? { x: world.get(p.sourceId)!.x, z: world.get(p.sourceId)!.z } : { x: p.px, z: p.pz });
      const t = Math.min(1, p.t);
      p.x = origin.x + (p.targetX - origin.x) * t;
      p.z = origin.z + (p.targetZ - origin.z) * t;
      p.facing = Math.atan2(p.targetZ - origin.z, p.targetX - origin.x);
      if (p.t < 1) continue;
      p.alive = false;
      this.origins.delete(p.id);
      if (target && target.alive && target.team !== p.team && p.damage > 0) {
        const source = world.get(p.sourceId);
        this.sim.applyDamage(target, p.damage, source && source.kind === 'unit' ? source : undefined);
      }
    }
  }

  /** Restore attack-move destinations when reloading a save. */
  setMoveGoal(unitId: number, x: number, z: number): void {
    this.moveGoals.set(unitId, { x, z });
  }
}
