import {
  AGE_COST,
  BUILDING_DEFS,
  TECH_DEFS,
} from '../core/config';
import { clamp, distance, distanceSq, weightedPick, Rng } from '../core/math';
import type {
  Building,
  BuildingKind,
  ResourceType,
  Stance,
  TechId,
  Unit,
  UnitKind,
  Age,
} from '../core/types';
import type { World } from '../sim/World';
import { AGE_NAMES } from '../core/types';
import { AI_PROFILES, type AIProfile } from '../core/difficulty';

const RESOURCE_MIX: Record<number, Record<ResourceType, number>> = {
  1: { food: 0.5, wood: 0.32, gold: 0.14, stone: 0.04 },
  2: { food: 0.42, wood: 0.25, gold: 0.27, stone: 0.06 },
  3: { food: 0.38, wood: 0.23, gold: 0.3, stone: 0.09 },
};

/**
 * Stateful skirmish AI. It plays by the same resource and population rules as
 * the human: assigns gatherers, keeps houses ahead of the cap, places camps
 * near resources, builds a mixed army, advances Ages, defends strikes and
 * releases escalating attack waves.
 */
export class AIController {
  private readonly world: World;
  private readonly rng: Rng;
  private thinkClock = 0;
  private buildCooldown = 0;
  private trainCooldown = 0;
  private rebalanceClock = 0;
  private defendUntil = -1;
  private lastDefenseOrder = -99;
  private lastWaveAt = -99;
  private wave = 0;
  private waveSent = 0;
  private musterSet = false;
  private lastGarrisonCheck = -99;
  private researchClock = 0;
  readonly team = 1;
  private readonly profile: AIProfile;

  constructor(world: World) {
    this.world = world;
    this.profile = AI_PROFILES[world.difficulty];
    this.rng = new Rng((world.seed ^ 0xa17e5eed) >>> 0);
  }

  /** Number of attack waves launched so far. */
  get wavesSent(): number {
    return this.waveSent;
  }

  get baseX(): number {
    return this.world.getAiStart().x;
  }

  get baseZ(): number {
    return this.world.getAiStart().z;
  }

  update(dt: number): void {
    if (this.world.gameOver) return;
    this.thinkClock += dt;
    this.buildCooldown = Math.max(0, this.buildCooldown - dt);
    this.trainCooldown = Math.max(0, this.trainCooldown - dt);
    this.researchClock += dt;
    this.rebalanceClock += dt;
    if (this.thinkClock < this.profile.thinkInterval) return;
    const elapsed = this.thinkClock;
    this.thinkClock = 0;

    this.handleDefense(elapsed);
    this.manageConstruction();
    this.manageEconomy(elapsed);
    this.manageHouses();
    this.manageAge();
    this.manageBuildings();
    this.manageTraining(elapsed);
    this.manageResearch();
    this.manageArmy();
    this.manageGarrison();
  }

  private villagers(): Unit[] {
    return this.world.getVillagers(1);
  }

  private military(): Unit[] {
    return this.world.getMilitary(1);
  }

  private townCenter(): Building | undefined {
    return this.world.getCompletedBuildings(1, 'towncenter')[0];
  }

  private handleDefense(dt: number): void {
    const attack = this.world.getRecentAttackOn(1);
    const underAttack = !!attack && this.world.time - attack.at < 15;
    if (underAttack && attack) {
      this.defendUntil = Math.max(this.defendUntil, this.world.time + 18);
      const army = this.military();
      if (army.length > 0 && this.world.time - this.lastDefenseOrder > 5) {
        this.lastDefenseOrder = this.world.time;
        for (const unit of army) {
          if (unit.phase === 'garrisoned') continue;
          unit.stance = 'aggressive';
        }
        this.world.orderMove(
          army.map((unit) => unit.id),
          attack.x,
          attack.z,
          true,
        );
      }
    } else if (this.world.time > this.defendUntil) {
      this.defendUntil = -1;
    }
    if (underAttack && attack) {
      const tc = this.townCenter();
      if (tc && tc.garrison.length < 4 && this.world.time - this.lastGarrisonCheck > 12) {
        this.lastGarrisonCheck = this.world.time;
        const slots = Math.max(0, 4 - tc.garrison.length);
        const near = this.villagers()
          .filter(
            (unit) =>
              !unit.garrisonedIn &&
              unit.task?.type !== 'build' &&
              distance(unit.x, unit.z, tc.x, tc.z) < 13,
          )
          .sort((a, b) => distance(a.x, a.z, tc.x, tc.z) - distance(b.x, b.z, tc.x, tc.z))
          .slice(0, slots);
        if (near.length > 0) this.world.orderGarrison(near.map((unit) => unit.id), tc.id);
      }
    }
    void dt;
  }

  private manageConstruction(): void {
    const unfinished = this.world.buildings.filter((building) => building.owner === 1 && !building.complete);
    if (unfinished.length === 0) return;
    const villagers = this.villagers();
    if (villagers.length === 0) return;
    for (const building of unfinished) {
      const builders = villagers.filter((unit) => unit.task?.type === 'build' && unit.task.buildingId === building.id);
      if (builders.length > 0) continue;
      const idle = villagers.filter((unit) => !unit.garrisonedIn && (!unit.task || unit.phase === 'idle'));
      let candidates = idle;
      if (candidates.length === 0 && villagers.length >= 6) {
        candidates = villagers.filter(
          (unit) =>
            !unit.garrisonedIn &&
            unit.task?.type === 'gather' &&
            distance(unit.x, unit.z, building.x, building.z) < 24,
        );
      }
      const builder = candidates.sort(
        (a, b) => distanceSq(a.x, a.z, building.x, building.z) - distanceSq(b.x, b.z, building.x, building.z),
      )[0];
      if (builder) this.world.orderBuild([builder.id], building.id);
    }
  }

  private manageEconomy(elapsed: number): void {
    const villagers = this.villagers();
    if (villagers.length === 0) return;
    const working = villagers.filter((unit) => !unit.garrisonedIn);
    const desired = RESOURCE_MIX[this.world.getBank(1).age] ?? RESOURCE_MIX[1]!;
    const neededResources = this.priorityResources();
    for (const resource of neededResources) desired[resource] += 0.15;
    const totalWeight = Object.values(desired).reduce((sum, value) => sum + value, 0);
    const targetCounts: Record<ResourceType, number> = {
      food: Math.round((desired.food / totalWeight) * working.length),
      wood: Math.round((desired.wood / totalWeight) * working.length),
      gold: Math.round((desired.gold / totalWeight) * working.length),
      stone: Math.round((desired.stone / totalWeight) * working.length),
    };
    const currentCounts: Record<ResourceType, number> = { food: 0, wood: 0, gold: 0, stone: 0 };
    for (const unit of working) {
      if (unit.task?.type === 'gather') {
        const node = this.world.nodes.get(unit.task.nodeId);
        if (node && !node.depleted) currentCounts[node.resource]++;
        else if (unit.carrying) currentCounts[unit.carrying]++;
      } else if (unit.carrying) {
        currentCounts[unit.carrying]++;
      }
    }

    const idle = working.filter((unit) => unit.phase === 'idle' || (!unit.task && !unit.garrisonedIn));
    for (const unit of idle) {
      let bestResource: ResourceType = 'wood';
      let bestDeficit = -Infinity;
      for (const resource of ['food', 'wood', 'gold', 'stone'] as ResourceType[]) {
        if (resource === 'stone' && this.world.getBank(1).age < 2 && this.rng.next() > 0.25) continue;
        const deficit = targetCounts[resource] - currentCounts[resource];
        if (deficit > bestDeficit) {
          bestDeficit = deficit;
          bestResource = resource;
        }
      }
      if (this.world.getBank(1).wood < 80) bestResource = 'wood';
      else if (this.world.getBank(1).food < 80) bestResource = 'food';
      const node = this.findGatherNode(bestResource, unit);
      if (node) {
        this.world.orderGather([unit.id], node.id);
        currentCounts[bestResource]++;
      }
    }

    void elapsed;
    if (this.rebalanceClock > 9) {
      this.rebalanceClock = 0;
      for (const resource of ['gold', 'stone', 'wood', 'food'] as ResourceType[]) {
        if (currentCounts[resource] > targetCounts[resource] + 2 && targetCounts[resource] < 2) {
          const surplus = working.find((unit) => {
            if (unit.task?.type !== 'gather') return false;
            const node = this.world.nodes.get(unit.task.nodeId);
            return node?.resource === resource && !node.depleted;
          });
          if (surplus) {
            const node = this.findGatherNode('food', surplus);
            if (node) {
              this.world.orderGather([surplus.id], node.id);
              break;
            }
          }
        }
      }
    }
  }

  private findGatherNode(resource: ResourceType, unit: Unit) {
    let node = this.world.findNearestResource(1, resource, this.baseX, this.baseZ, 26);
    if (!node && resource === 'food') {
      const tc = this.townCenter();
      if (tc) node = this.world.findNearestResource(1, 'food', tc.x, tc.z, 35);
    }
    if (!node) node = this.world.findNearestResource(1, resource, unit.x, unit.z, 70);
    return node;
  }

  private priorityResources(): ResourceType[] {
    const bank = this.world.getBank(1);
    const list: ResourceType[] = [];
    if (bank.wood < 120) list.push('wood');
    if (bank.food < 150) list.push('food');
    if (bank.gold < 80 && this.world.getBank(1).age >= 2) list.push('gold');
    if (bank.stone < 60 && this.world.getBank(1).age >= 2) list.push('stone');
    return list;
  }

  private manageHouses(): void {
    if (this.buildCooldown > 0) return;
    const pop = this.world.population(1);
    const cap = this.world.popCap(1);
    const queued = this.world.queuedPopulation(1);
    if (cap - (pop + queued) > 4) return;
    if (this.world.countBuildings(1, 'house') >= 7) return;
    if (!this.world.canAfford(1, BUILDING_DEFS.house.cost)) return;
    const houseUnderConstruction = this.world.buildings.some(
      (b) => b.owner === 1 && b.kind === 'house' && !b.complete,
    );
    if (houseUnderConstruction) return;
    const spot = this.world.findBuildSpot(1, 'house', this.baseX, this.baseZ, 10);
    if (!spot) return;
    this.world.placeBuilding(1, 'house', spot.tx, spot.tz, [], false);
    this.buildCooldown = 2.2;
  }

  private manageAge(): void {
    const tc = this.townCenter();
    if (!tc || tc.ageResearch) return;
    const check = this.world.canResearchAge(1);
    if (!check.ok) return;
    const bank = this.world.getBank(1);
    // Keep a small buffer for houses/units before spending the Age cost.
    const cost = check.target === 2 ? 500 : 800;
    if (bank.food < cost + 40) return;
    if (check.target === 3 && bank.gold < 220) return;
    this.world.researchAge(tc.id);
  }

  private manageBuildings(): void {
    if (this.buildCooldown > 0) return;
    const bank = this.world.getBank(1);
    const age = bank.age;
    const completed = (kind: BuildingKind) => this.world.countBuildings(1, kind, true);
    const unfinished = (kind: BuildingKind) => this.world.countBuildings(1, kind, false) - completed(kind);
    const place = (kind: BuildingKind, nearX: number, nearZ: number, radius = 11): boolean => {
      if (!this.world.canAfford(1, BUILDING_DEFS[kind].cost)) return false;
      if (unfinished(kind) > 0) return false;
      const spot = this.world.findBuildSpot(1, kind, nearX, nearZ, radius);
      if (!spot) return false;
      const building = this.world.placeBuilding(1, kind, spot.tx, spot.tz, [], false);
      if (!building) return false;
      this.buildCooldown = 2.3;
      return true;
    };

    const villagers = this.villagers().length;
    if (villagers < 5) return;

    if (completed('barracks') === 0 && unfinished('barracks') === 0) {
      if (place('barracks', this.baseX - 4, this.baseZ + 4, 10)) return;
    }

    if (completed('lumbercamp') === 0 && unfinished('lumbercamp') === 0 && bank.wood >= 100) {
      const tree = this.world.findNearestResource(1, 'wood', this.baseX, this.baseZ, 26);
      if (tree) {
        const spot = this.world.findBuildSpot(1, 'lumbercamp', tree.x, tree.z, 5);
        if (spot && this.world.placeBuilding(1, 'lumbercamp', spot.tx, spot.tz, [], false)) {
          this.buildCooldown = 2.3;
          return;
        }
      }
    }

    if (age >= 2 && completed('archery') === 0 && unfinished('archery') === 0) {
      if (place('archery', this.baseX - 2, this.baseZ - 5, 11)) return;
    }
    if (age >= 2 && completed('stable') === 0 && unfinished('stable') === 0 && bank.wood >= 100) {
      if (place('stable', this.baseX - 5, this.baseZ - 2, 12)) return;
    }
    if (completed('miningcamp') === 0 && unfinished('miningcamp') === 0 && bank.wood >= 75 && villagers >= 6) {
      const gold = this.world.findNearestResource(1, 'gold', this.baseX, this.baseZ, 26);
      if (gold) {
        const spot = this.world.findBuildSpot(1, 'miningcamp', gold.x, gold.z, 5);
        if (spot && this.world.placeBuilding(1, 'miningcamp', spot.tx, spot.tz, [], false)) {
          this.buildCooldown = 2.3;
          return;
        }
      }
    }
    if (completed('miningcamp') >= 1 && completed('miningcamp') < 2 && age >= 2 && unfinished('miningcamp') === 0 && bank.wood >= 140) {
      const stone = this.world.findNearestResource(1, 'stone', this.baseX, this.baseZ, 30);
      if (stone) {
        const spot = this.world.findBuildSpot(1, 'miningcamp', stone.x, stone.z, 5);
        if (spot && this.world.placeBuilding(1, 'miningcamp', spot.tx, spot.tz, [], false)) {
          this.buildCooldown = 2.3;
          return;
        }
      }
    }
    if (age >= 2 && completed('farm') < 3 && unfinished('farm') === 0 && bank.wood >= 60 && bank.food < 400) {
      if (place('farm', this.baseX + 3, this.baseZ + 5, 9)) return;
    }
    if (completed('barracks') >= 1 && completed('archery') === 0 && age === 1 && bank.wood >= 175) {
      // Save wood deliberately; Archery unlocks at the Banner Age, so nothing to do yet.
    }
  }

  private manageTraining(dt: number): void {
    void dt;
    if (this.trainCooldown > 0) return;
    const age = this.world.getBank(1).age;
    const villagerCount = this.villagers().length;
    const armyCount = this.military().length;
    const tc = this.townCenter();
    const nextAge = Math.min(3, age + 1) as 1 | 2 | 3;
    const structuralAgeReady =
      age < 3 &&
      this.world.countBuildings(1, undefined, true) - 1 >= AGE_COST[nextAge].buildings &&
      (nextAge < 3 || (this.world.hasBuilding(1, 'barracks') && this.world.hasBuilding(1, 'archery')));
    const attack = this.world.getRecentAttackOn(1);
    const emergency = !!attack && this.world.time - attack.at < 15;
    const savingForAge = structuralAgeReady && !tc?.ageResearch && armyCount >= (age === 1 ? 3 : 6) && !emergency;
    const nextAgeCost = AGE_COST[nextAge];
    const villagerTarget = Math.round((age === 1 ? 12 : age === 2 ? 19 : 24) * this.profile.villagers);
    if (!savingForAge && tc && villagerCount + this.queuedAt(tc, 'villager') < villagerTarget) {
      const reserve = savingForAge ? nextAgeCost.food + 40 : 70;
      if (this.world.getBank(1).food >= reserve && this.world.canTrain(tc.id, 'villager').ok) {
        this.world.queueUnit(tc.id, 'villager');
        this.trainCooldown = 1.5 * this.profile.trainDelay;
        return;
      }
    }

    const popSpace =
      this.world.popCap(1) -
      (this.world.population(1) + this.world.queuedPopulation(1));
    if (popSpace <= 0) {
      if (villagerCount > 16) {
        // Convert excess villagers into military capacity by training troops only after houses go up.
      }
      return;
    }

    const barracks = this.world.getCompletedBuildings(1, 'barracks')[0];
    const archery = this.world.getCompletedBuildings(1, 'archery')[0];
    const stable = this.world.getCompletedBuildings(1, 'stable')[0];
    const maxArmy = Math.round((villagerCount >= 18 ? 32 : villagerCount >= 12 ? 22 : 12) * this.profile.armyCap);
    if (armyCount >= maxArmy) return;
    const foodReserve = savingForAge ? nextAgeCost.food + 40 : 20;
    const goldReserve = savingForAge ? nextAgeCost.gold + 20 : 0;

    const tryTrain = (building: Building | undefined, kind: UnitKind): boolean => {
      if (!building) return false;
      if (savingForAge) return false;
      if (building.queue.length >= 2) return false;
      if (this.world.getBank(1).food < foodReserve) return false;
      if (this.world.getBank(1).gold < goldReserve) return false;
      if (!this.world.canTrain(building.id, kind).ok) return false;
      return this.world.queueUnit(building.id, kind);
    };

    if (barracks && this.rng.next() < 0.72) {
      const kind: UnitKind = this.rng.next() < 0.5 ? 'militia' : 'spearman';
      if (tryTrain(barracks, kind)) {
        this.trainCooldown = 1.1 * this.profile.trainDelay;
        return;
      }
    }
    if (archery && this.rng.next() < 0.75) {
      if (tryTrain(archery, 'archer')) {
        this.trainCooldown = 1.1 * this.profile.trainDelay;
        return;
      }
    }
    if (stable && age >= 2 && this.rng.next() < 0.4) {
      if (tryTrain(stable, 'scout')) {
        this.trainCooldown = 1.1 * this.profile.trainDelay;
        return;
      }
    }
    if (barracks) {
      const kind: UnitKind = age >= 2 && this.rng.next() < 0.45 ? 'spearman' : 'militia';
      if (tryTrain(barracks, kind)) this.trainCooldown = 1.3 * this.profile.trainDelay;
    }
  }

  private queuedAt(building: Building, kind: UnitKind): number {
    return building.queue.reduce((count, item) => count + (item.unit === kind ? 1 : 0), 0);
  }

  private manageResearch(): void {
    if (this.researchClock < 9) return;
    this.researchClock = 0;
    const age = this.world.getBank(1).age;
    // Save for the next Age before optional technologies; the TC will consume
    // all available food/gold, and spending on upgrades delays a power spike.
    const nextAge = Math.min(3, age + 1) as 1 | 2 | 3;
    const tc = this.townCenter();
    const structuralReady =
      age < 3 &&
      this.world.countBuildings(1, undefined, true) - 1 >= AGE_COST[nextAge].buildings &&
      (nextAge < 3 || (this.world.hasBuilding(1, 'barracks') && this.world.hasBuilding(1, 'archery')));
    if (structuralReady && !tc?.ageResearch) return;
    const options: Array<{ buildingKind: BuildingKind; tech: TechId }> = [
      { buildingKind: 'towncenter', tech: 'loom' },
      { buildingKind: 'lumbercamp', tech: 'doublebit' },
      { buildingKind: 'barracks', tech: 'forging' },
      { buildingKind: 'barracks', tech: 'scalemail' },
      { buildingKind: 'archery', tech: 'fletching' },
      { buildingKind: 'towncenter', tech: 'wheelbarrow' },
    ];
    for (const option of options) {
      if (this.world.hasTech(1, option.tech)) continue;
      if (TECH_DEFS[option.tech].age > age) continue;
      if (!this.world.canAfford(1, TECH_DEFS[option.tech].cost)) continue;
      const building = this.world.getCompletedBuildings(1, option.buildingKind).find((candidate) => !candidate.research);
      if (!building) continue;
      if (this.world.researchTech(building.id, option.tech)) return;
    }
  }

  private manageArmy(): void {
    const army = this.military().filter((unit) => !unit.garrisonedIn);
    if (army.length === 0) return;
    if (!this.musterSet) {
      const buildings = this.world.buildings.filter(
        (building) => building.owner === 1 && building.complete && BUILDING_DEFS[building.kind].trains.length > 0,
      );
      for (const building of buildings) {
        this.world.setRally(building.id, clamp(this.baseX - 5, 2, 62), clamp(this.baseZ + 1, 2, 62));
      }
      this.musterSet = true;
    }

    if (this.defendUntil > this.world.time) return;
    if (this.world.time < this.world.aiGrace) return;
    const age = this.world.getBank(1).age;
    const waveSizes = [4, 6, 9, 12, 16, 20, 24];
    const threshold = Math.max(2, Math.round(waveSizes[Math.min(this.wave, waveSizes.length - 1)]! * this.profile.waveSize));
    const earliest = (135 + this.wave * 35) * this.profile.waveDelay;
    if (this.world.time < earliest) return;
    if (this.world.time - this.lastWaveAt < Math.max(50, 92 - this.wave * 7) * this.profile.waveDelay) return;
    const available = army.filter((unit) => {
      if (unit.kind === 'scout') return true;
      return true;
    });
    if (available.length < threshold) return;

    const playerBuildings = this.world.buildings.filter((building) => building.owner === 0);
    const target =
      playerBuildings.find((building) => building.kind === 'towncenter') ??
      playerBuildings.sort(
        (a, b) => distanceSq(a.x, a.z, this.baseX, this.baseZ) - distanceSq(b.x, b.z, this.baseX, this.baseZ),
      )[0];
    const fallback = this.world.getUnits(0)[0];
    let targetX = this.baseX - 20;
    let targetZ = this.baseZ;
    if (target) {
      targetX = target.x;
      targetZ = target.z;
    } else if (fallback) {
      targetX = fallback.x;
      targetZ = fallback.z;
    }
    const squad = available.slice(0, Math.max(threshold, Math.min(available.length, threshold + 4)));
    for (const unit of squad) unit.stance = 'aggressive';
    this.world.orderMove(
      squad.map((unit) => unit.id),
      targetX + this.rng.range(-1.2, 1.2),
      targetZ + this.rng.range(-1.2, 1.2),
      true,
    );
    this.waveSent++;
    this.wave++;
    this.lastWaveAt = this.world.time;
    this.world.events.push({
      type: 'alert',
      text: `${this.waveSent === 1 ? 'A warband' : 'A stronger warband'} of the Iron Banner marches on your lands!`,
      tone: 'warn',
    });
    this.world.events.push({ type: 'sfx', name: 'horn', volume: 0.45 });
    this.world.events.push({ type: 'attackPing', owner: 1, x: this.baseX, z: this.baseZ });
    this.world.showAlert(
      this.world.getBank(1).age >= 3
        ? 'Iron Banner knights are riding out.'
        : 'Iron Banner troops are on the march.',
      'warn',
    );
    void age;
  }

  private manageGarrison(): void {
    const tc = this.townCenter();
    if (tc && tc.garrison.length > 0 && this.defendUntil < 0 && this.world.time - this.lastGarrisonCheck > 30) {
      this.lastGarrisonCheck = this.world.time;
      this.world.ungarrison(tc.id);
    }
  }

  /** Expose a compact state string for the debug overlay. */
  describe(): string {
    const bank = this.world.getBank(1);
    return `${AGE_NAMES[bank.age]} · ${this.villagers().length} villagers · ${this.military().length} soldiers · wave ${this.waveSent + 1}`;
  }

  pickStance(): Stance {
    return weightedPick(this.rng, { aggressive: 7, defensive: 2, standground: 1 });
  }
}
