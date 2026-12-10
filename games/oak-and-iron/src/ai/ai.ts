import { BUILDING_DEFS, UNIT_DEFS, canAfford } from '../data/constants';
import type { Building, BuildingKind, Owner, ResourceKind, Unit, UnitKind } from '../data/types';
import type { Sim } from '../engine/sim';
import { findNearestNode } from '../engine/world';

/**
 * Stateful skirmish AI. It only issues the same commands a player can, so it
 * is bound by the same resources, population and ages.
 */
export class AIController {
  private think = 0.5;
  private waveTimer = 55;
  private wave = 0;
  private readonly sim: Sim;
  private readonly owner: Owner;

  constructor(sim: Sim, owner: Owner = 1) {
    this.sim = sim;
    this.owner = owner;
  }

  tick(dt: number): void {
    this.think -= dt;
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) {
      this.launchWave();
      this.waveTimer = Math.max(38, 58 - this.wave * 4);
    }
    if (this.think > 0) return;
    this.think = 2.0;
    if (this.sim.over !== null) return;
    const sim = this.sim;
    const p = sim.player(this.owner);
    const tc = sim.buildings.find((b) => b.owner === this.owner && b.kind === 'towncenter' && b.hp > 0);
    const villagers = sim.units.filter((u) => u.owner === this.owner && u.kind === 'villager' && !u.garrisoned);
    const buildings = sim.buildings.filter((b) => b.owner === this.owner);
    const military = sim.units.filter((u) => u.owner === this.owner && u.kind !== 'villager' && !u.garrisoned);

    if (!tc) return;

    /* ── villagers: gather the scarcest resource ── */
    const res = p.resources;
    const need: ResourceKind = res.wood < 120 ? 'wood' : res.food < 120 ? 'food' : res.gold < 90 ? 'gold' : res.stone < 70 ? 'stone' : 'wood';
    const idle = villagers.filter((v) => v.state === 'idle');
    for (const v of idle) {
      const node = findNearestNode(sim.world, need === 'food' ? 'berry' : need === 'wood' ? 'tree' : need, tc.x, tc.z, 45)
        ?? findNearestNode(sim.world, 'tree', tc.x, tc.z, 60);
      if (node) sim.command({ type: 'gather', unitIds: [v.id], nodeId: node.id }, this.owner);
    }

    /* ── houses when the population is tight ── */
    if (sim.popCap(this.owner) - sim.popUsed(this.owner) < 4 && canAfford(res, BUILDING_DEFS.house.cost)) {
      const spot = this.findSpot(tc, 'house');
      if (spot && villagers[0]) {
        sim.command({ type: 'build', unitIds: [villagers[0].id], kind: 'house', tx: spot.tx, tz: spot.tz }, this.owner);
      }
    }

    /* ── economy buildings ── */
    if (buildings.length >= 2 && !buildings.some((b) => b.kind === 'barracks') && canAfford(res, BUILDING_DEFS.barracks.cost)) {
      const spot = this.findSpot(tc, 'barracks');
      if (spot && villagers[1]) sim.command({ type: 'build', unitIds: [villagers[1].id], kind: 'barracks', tx: spot.tx, tz: spot.tz }, this.owner);
    }
    if (p.age >= 2 && !buildings.some((b) => b.kind === 'archery') && canAfford(res, BUILDING_DEFS.archery.cost)) {
      const spot = this.findSpot(tc, 'archery');
      if (spot && villagers[2]) sim.command({ type: 'build', unitIds: [villagers[2].id], kind: 'archery', tx: spot.tx, tz: spot.tz }, this.owner);
    }
    if (!buildings.some((b) => b.kind === 'lumbercamp') && res.wood >= 80) {
      const tree = findNearestNode(sim.world, 'tree', tc.x, tc.z, 60);
      if (tree) {
        const spot = this.findSpotNear(tc, 'lumbercamp', tree.x, tree.z);
        if (spot && villagers[0]) sim.command({ type: 'build', unitIds: [villagers[0].id], kind: 'lumbercamp', tx: spot.tx, tz: spot.tz }, this.owner);
      }
    }

    /* ── train villagers ── */
    if (villagers.length < 14 && tc.queue.length < 2 && canAfford(res, UNIT_DEFS.villager.cost) &&
        sim.popUsed(this.owner) < sim.popCap(this.owner)) {
      sim.command({ type: 'train', buildingId: tc.id, item: 'unit', id: 'villager' }, this.owner);
    }

    /* ── advance ages ── */
    if (!tc.queue.some((q) => q.type === 'age')) {
      const nextAge = p.age + 1;
      if (nextAge <= 3 && sim.agePrereq(this.owner, nextAge)) {
        const cost = nextAge === 2 ? { food: 400 } : { food: 650, gold: 200 };
        if (canAfford(res, cost)) sim.command({ type: 'train', buildingId: tc.id, item: 'age', id: 'age' + nextAge }, this.owner);
      }
    }

    /* ── army ── */
    const barracks = buildings.find((b) => b.kind === 'barracks' && b.built);
    const archery = buildings.find((b) => b.kind === 'archery' && b.built);
    if (barracks && barracks.queue.length < 3) {
      const options: UnitKind[] = p.age >= 2 ? ['militia', 'spearman', 'scout'] : ['militia'];
      const kind = options[Math.floor(Math.random() * options.length)]!;
      if (canAfford(res, UNIT_DEFS[kind].cost) && sim.popUsed(this.owner) < sim.popCap(this.owner)) {
        sim.command({ type: 'train', buildingId: barracks.id, item: 'unit', id: kind }, this.owner);
      }
    }
    if (archery && archery.queue.length < 2 && canAfford(res, UNIT_DEFS.archer.cost) &&
        sim.popUsed(this.owner) < sim.popCap(this.owner)) {
      sim.command({ type: 'train', buildingId: archery.id, item: 'unit', id: 'archer' }, this.owner);
    }

    /* ── defence: an enemy near the base pulls the army home ── */
    const raider = sim.units.find((u) => u.owner !== this.owner && Math.hypot(u.x - tc.x, u.z - tc.z) < 14);
    if (raider && military.length) {
      sim.command({ type: 'move', unitIds: military.map((u) => u.id), x: raider.x, z: raider.z, attackMove: true }, this.owner);
      return;
    }

    /* ── idle army gathers at the town centre ── */
    const wandering = military.filter((u) => u.state === 'idle' && Math.hypot(u.x - tc.x, u.z - tc.z) > 10);
    if (wandering.length) {
      sim.command({ type: 'move', unitIds: wandering.map((u) => u.id), x: tc.x + 3, z: tc.z + 3 }, this.owner);
    }
  }

  private launchWave(): void {
    const sim = this.sim;
    if (sim.over !== null) return;
    const army = sim.units.filter((u) => u.owner === this.owner && u.kind !== 'villager' && !u.garrisoned);
    const threshold = 3 + this.wave;
    if (army.length < threshold) return;
    const targets = sim.buildings.filter((b) => b.owner !== this.owner && b.hp > 0);
    const target: Building | Unit | undefined = targets.find((b) => b.kind === 'towncenter') ?? targets[0]
      ?? sim.units.find((u) => u.owner !== this.owner);
    if (!target) return;
    this.wave++;
    sim.command({ type: 'move', unitIds: army.map((u) => u.id), x: target.x, z: target.z, attackMove: true }, this.owner);
  }

  private findSpot(tc: Building, kind: BuildingKind): { tx: number; tz: number } | null {
    return this.findSpotNear(tc, kind, tc.x, tc.z);
  }

  private findSpotNear(origin: Building, kind: BuildingKind, x: number, z: number): { tx: number; tz: number } | null {
    const def = BUILDING_DEFS[kind];
    for (let r = 4; r <= 16; r += 2) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
        const tx = Math.round(x + Math.cos(a) * r - def.w / 2);
        const tz = Math.round(z + Math.sin(a) * r - def.h / 2);
        if (this.sim.world && this.canPlace(tx, tz, def.w, def.h)) return { tx, tz };
      }
    }
    void origin;
    return null;
  }

  private canPlace(tx: number, tz: number, w: number, h: number): boolean {
    const world = this.sim.world;
    for (let z = tz; z < tz + h; z++) {
      for (let x = tx; x < tx + w; x++) {
        if (x < 0 || z < 0 || x >= world.size || z >= world.size) return false;
        if (world.blocked[z * world.size + x]) return false;
      }
    }
    return true;
  }
}
