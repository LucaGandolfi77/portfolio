/** Plays the user's side by itself: the rival's own mind, plus an eye on what a mission asks for. Used by tests and by scripted matches only. */
import { AIController } from '../src/ai/AIController';
import type { Scenario } from '../src/campaign/types';
import { BUILDING_DEFS, TECH_DEFS } from '../src/core/config';
import type { AIDifficulty as Difficulty, AIProfile } from '../src/core/difficulty';
import type { BuildingKind, UnitKind } from '../src/core/types';
import type { World } from '../src/sim/World';

/** As slow as somebody with a phone in their hands: one thing at a time, a few seconds apart. */
export const CASUAL: AIProfile = {
  thinkInterval: 4, trainDelay: 2.4, villagers: 0.8, armyCap: 0.8, waveDelay: 1.5, waveSize: 1.2, buildEvery: 14, crews: 1, towers: 0, research: 60, retreats: false, power: 30, sites: 300, patrols: [3, 3], spares: 0,
};
/** The first match of somebody who has never played one of these games: slower still, few people, few soldiers, nothing upgraded. */
export const BEGINNER: AIProfile = {
  thinkInterval: 8, trainDelay: 5, villagers: 0.55, armyCap: 0.5, waveDelay: 2.4, waveSize: 0.8, buildEvery: 28, crews: 1, towers: 0, research: 240, retreats: false, power: 120, sites: 600, patrols: [1, 1], spares: 0,
};

export class Bot {
  private readonly mind: AIController;
  private clock = 0;

  constructor(
    private readonly world: World,
    level: Difficulty | AIProfile = 'normal',
    private readonly scenario: Scenario | null = null,
  ) {
    this.mind = new AIController(world, 0, level);
  }

  update(dt: number): void {
    this.mind.update(dt);
    this.clock += dt;
    if (this.clock < 1.5 || this.world.gameOver) return;
    this.clock = 0;
    for (const o of this.scenario?.objectives ?? []) {
      if (o.kind === 'buildings') this.build(o.building, o.count);
      else if (o.kind === 'units' && this.world.getUnits(0).filter((u) => u.kind === o.unit).length < o.count) this.train(o.unit);
      else if (o.kind === 'research') this.study(o.tech);
      else if (o.kind === 'bank') this.save(o.resource);
      else if (o.kind === 'gather') this.fetch(o.resource, o.amount);
      else if (o.kind === 'raze') this.assault(o.building);
      else if (o.kind === 'destroyTownCenter' && this.scenario!.aiGrace > 1e8) this.assault('towncenter');
    }
  }

  private build(kind: BuildingKind, count: number): void {
    const { world } = this;
    if (world.countBuildings(0, kind) >= count || world.buildings.some((b) => b.owner === 0 && !b.complete && b.kind === kind)) return;
    if (!world.canAfford(0, BUILDING_DEFS[kind].cost) || BUILDING_DEFS[kind].ageUnlock > world.getBank(0).age) return;
    const at = world.getStart(0);
    const spot = world.findBuildSpot(0, kind, at.x + 4, at.z - 3, 14);
    if (spot) world.placeBuilding(0, kind, spot.tx, spot.tz, [], false);
  }

  private train(kind: UnitKind): void {
    const from = this.world.getCompletedBuildings(0).find((b) => BUILDING_DEFS[b.kind].trains.includes(kind) && b.queue.length < 2);
    if (from) this.world.queueUnit(from.id, kind);
  }

  private study(tech: keyof typeof TECH_DEFS): void {
    const at = this.world.getCompletedBuildings(0, TECH_DEFS[tech].building[0]).find((b) => !b.research);
    if (at && !this.world.hasTech(0, tech)) this.world.researchTech(at.id, tech);
  }

  private save(resource: 'food' | 'wood' | 'gold' | 'stone'): void {
    this.fetch(resource, 1e9, 7);
    if (resource === 'gold') for (const other of ['wood', 'food', 'stone'] as const) if (this.world.getBank(0)[other] > 320) this.world.trade(0, other, false);
  }

  private fetch(resource: 'food' | 'wood' | 'gold' | 'stone', _amount: number, hands = 3): void {
    const { world } = this;
    const on = world.getVillagers(0).filter((u) => u.task?.type === 'gather' && world.nodes.get(u.task.nodeId)?.resource === resource);
    if (on.length >= hands) return;
    const at = world.getStart(0);
    const node = world.findNearestResource(0, resource, at.x, at.z, 40);
    const who = world.getVillagers(0).find((u) => u.task?.type !== 'build' && !on.includes(u) && u.carryAmount < 1);
    if (node && who) world.orderGather([who.id], node.id);
  }

  private assault(kind: BuildingKind): void {
    const { world } = this;
    const army = world.getMilitary(0).filter((u) => !u.garrisonedIn);
    const target = world.buildings.find((b) => b.owner === 1 && b.kind === kind);
    if (!target || army.length < 12) return;
    const rams = army.filter((u) => u.kind === 'ram');
    if (!rams.length) this.train('ram');
    const idle = army.filter((u) => !u.task && u.phase === 'idle');
    if (idle.length > army.length * 0.5) {
      for (const u of army) u.stance = 'aggressive';
      world.orderMove(idle.map((u) => u.id), target.x - 2, target.z + 2, true);
      if (rams.length) world.orderAttack(rams.map((u) => u.id), target.id);
    }
  }
}
