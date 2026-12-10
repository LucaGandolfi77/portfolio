import type { Simulation } from '../Simulation';
import type { Building, Resource, ResourceNode, Unit } from '../../core/types';
import { BUILD_TIME_SECONDS, SIM_DT } from '../../core/constants';
import { dist } from '../../core/math';

/** Villager economy: gather -> return -> deposit -> repeat, plus building. */
export class GatherSystem {
  constructor(private readonly sim: Simulation) {}

  step(dt: number = SIM_DT): void {
    const sim = this.sim;
    const world = sim.world;

    // Count builders per foundation so extra builders have diminishing returns.
    const builders = new Map<number, number>();
    for (const u of world.units) {
      if (!u.alive || u.type !== 'villager') continue;
      if (u.task.kind === 'build' && u.task.targetId !== undefined) {
        builders.set(u.task.targetId, (builders.get(u.task.targetId) ?? 0) + 1);
      }
    }

    for (const u of world.units) {
      if (!u.alive || u.type !== 'villager') continue;
      switch (u.task.kind) {
        case 'gather':
          this.gather(u, dt);
          break;
        case 'return':
          this.returnHome(u, dt);
          break;
        case 'build':
          this.build(u, dt, builders.get(u.task.targetId ?? -1) ?? 1);
          break;
        case 'repair':
          this.repair(u, dt, builders.get(u.task.targetId ?? -1) ?? 1);
          break;
        case 'idle':
          // idleTime is advanced by the movement system.
          break;
        default:
          break;
      }
    }
  }

  private swingSfx(u: Unit, sfx: 'chop' | 'mine' | 'hammer', dt: number): void {
    const before = Math.floor(u.animTime * 2);
    u.animTime += dt;
    if (Math.floor(u.animTime * 2) > before) this.sim.emitSfx(sfx, u.team);
  }

  private gather(u: Unit, dt: number): void {
    const sim = this.sim;
    const targetId = u.task.targetId ?? u.gatherId ?? undefined;
    const target = sim.world.get(targetId);

    // Farms are permanent food sources: no depleting node, deposit on-site.
    if (
      target &&
      target.kind === 'building' &&
      target.type === 'farm' &&
      target.alive &&
      target.team === u.team &&
      target.progress >= 1
    ) {
      if (dist(u.x, u.z, target.x, target.z) > u.range + target.radius + 0.8) {
        sim.requestPath(u, target.x, target.z);
        u.anim = 'walk';
        return;
      }
      u.gatherId = target.id;
      u.anim = 'work';
      u.facing = Math.atan2(target.z - u.z, target.x - u.x);
      const cap = u.carryCap + (sim.hasTech(u.team, 'wheelbarrow') ? 5 : 0);
      const rate = sim.hasTech(u.team, 'wheelbarrow') ? 1.25 : 1;
      const amount = Math.min(rate * dt, cap - u.carry);
      if (amount <= 0) {
        this.beginReturn(u);
        return;
      }
      u.carry += amount;
      u.carryType = 'food';
      sim.events.emit('gather', { id: u.id, resource: 'food', amount });
      this.swingSfx(u, 'chop', dt);
      if (u.carry >= cap - 1e-6) this.beginReturn(u);
      return;
    }

    let node = sim.world.get(targetId) as ResourceNode | undefined;
    if (!node || node.kind !== 'resource' || node.amount <= 0) {
      const resource = u.carryType ?? 'food';
      node = sim.findNearestNode(u.x, u.z, resource, node?.id);
      if (!node) {
        u.task = { kind: 'idle' };
        u.anim = 'idle';
        return;
      }
      u.task = { kind: 'gather', targetId: node.id };
      u.gatherId = node.id;
      sim.clearPath(u);
    }

    if (dist(u.x, u.z, node.x, node.z) > u.range + node.radius + 0.8) {
      sim.requestPath(u, node.x, node.z);
      return;
    }

    u.gatherId = node.id;
    u.anim = 'work';
    u.facing = Math.atan2(node.z - u.z, node.x - u.x);

    const cap = u.carryCap + (sim.hasTech(u.team, 'wheelbarrow') ? 5 : 0);
    let rate = 1;
    if (u.carryType === 'wood' || node.resource === 'wood') {
      if (sim.hasTech(u.team, 'doubleBitAxe')) rate *= 2;
    }
    if (sim.hasTech(u.team, 'wheelbarrow')) rate *= 1.25;

    const amount = Math.min(rate * dt, node.amount, cap - u.carry);
    if (amount <= 0) {
      this.beginReturn(u);
      return;
    }
    node.amount -= amount;
    u.carry += amount;
    u.carryType = node.resource;
    sim.events.emit('gather', { id: u.id, resource: node.resource, amount });
    this.swingSfx(u, node.resource === 'gold' || node.resource === 'stone' ? 'mine' : 'chop', dt);

    if (node.amount <= 0) {
      sim.world.remove(node.id);
      u.task = { kind: 'gather', targetId: undefined };
    }
    if (u.carry >= cap - 1e-6) this.beginReturn(u);
  }

  private beginReturn(u: Unit): void {
    this.sim.clearPath(u);
    u.task = { kind: 'return' };
    u.anim = 'walk';
  }

  private returnHome(u: Unit, dt: number): void {
    const sim = this.sim;
    const resource: Resource = u.carryType ?? 'food';
    const dropoff = sim.findDropOff(u, resource);
    if (!dropoff) {
      u.task = { kind: 'idle' };
      u.anim = 'idle';
      return;
    }
    if (dist(u.x, u.z, dropoff.x, dropoff.z) > u.range + dropoff.radius + 1.0) {
      sim.requestPath(u, dropoff.x, dropoff.z);
      u.anim = 'walk';
      return;
    }

    const player = sim.player(u.team);
    const amount = u.carry;
    player.resources[resource] += amount;
    player.gathered[resource] += amount;
    player.score += amount;
    u.carry = 0;
    u.carryType = null;
    u.anim = 'work';
    u.ack = true;

    // Resume the previous node/farm if it still exists, else seek a new node.
    const previous = sim.world.get(u.gatherId ?? undefined);
    let nextId: number | undefined;
    if (previous && previous.kind === 'resource' && previous.amount > 0) {
      nextId = previous.id;
    } else if (
      previous &&
      previous.kind === 'building' &&
      previous.type === 'farm' &&
      previous.alive &&
      previous.team === u.team &&
      previous.progress >= 1
    ) {
      nextId = previous.id;
    } else {
      nextId = sim.findNearestNode(u.x, u.z, resource)?.id;
    }
    sim.clearPath(u);
    if (nextId !== undefined) {
      u.task = { kind: 'gather', targetId: nextId };
      u.gatherId = nextId;
    } else {
      u.task = { kind: 'idle' };
    }
  }

  /**
   * Path to a stable point on the building's perimeter instead of its blocked
   * centre. Quantising the side keeps the path goal from jittering each tick.
   */
  private approachBuilding(u: Unit, b: Building): void {
    const dx = u.x - b.x;
    const dz = u.z - b.z;
    const step = Math.PI / 4;
    const angle = Math.round(Math.atan2(dz, dx) / step) * step;
    const reach = b.radius + u.radius + 1.0;
    this.sim.requestPath(u, b.x + Math.cos(angle) * reach, b.z + Math.sin(angle) * reach);
    u.anim = 'walk';
  }

  private build(u: Unit, dt: number, builderCount: number): void {
    const sim = this.sim;
    const b = sim.world.get(u.task.targetId) as Building | undefined;
    if (!b || b.kind !== 'building' || !b.alive) {
      u.task = { kind: 'idle' };
      return;
    }
    if (b.progress >= 1) {
      sim.clearPath(u);
      u.task = { kind: 'idle' };
      u.anim = 'idle';
      return;
    }
    if (dist(u.x, u.z, b.x, b.z) > u.range + b.radius + 1.0) {
      this.approachBuilding(u, b);
      return;
    }
    u.anim = 'work';
    u.facing = Math.atan2(b.z - u.z, b.x - u.x);
    const diminishing = 1 / (1 + 0.45 * Math.max(0, builderCount - 1));
    b.progress = Math.min(1, b.progress + (u.buildPower * diminishing * dt) / BUILD_TIME_SECONDS);
    this.swingSfx(u, 'hammer', dt);
  }

  private repair(u: Unit, dt: number, builderCount: number): void {
    const sim = this.sim;
    const b = sim.world.get(u.task.targetId) as Building | undefined;
    if (!b || b.kind !== 'building' || !b.alive || b.hp >= b.maxHp) {
      u.task = { kind: 'idle' };
      return;
    }
    if (dist(u.x, u.z, b.x, b.z) > u.range + b.radius + 1.0) {
      this.approachBuilding(u, b);
      return;
    }
    u.anim = 'work';
    u.facing = Math.atan2(b.z - u.z, b.x - u.x);
    const diminishing = 1 / (1 + 0.45 * Math.max(0, builderCount - 1));
    b.hp = Math.min(b.maxHp, b.hp + (u.buildPower * diminishing * 18 * dt));
    this.swingSfx(u, 'hammer', dt);
  }
}
