import { BUILDING_DEFS, canAfford, UNIT_DEFS } from '../data/gameData';
import { SimulationEngine } from '../engine/SimulationEngine';
import { BuildingEntity, BuildingType, ResourceNode, ResourceType, TeamId, TechId, UnitType } from '../types/rts';

/**
 * Stateful Classic AoE Skirmish AI Opponent (Red Team).
 * Runs throttled macro/micro cycles to avoid CPU spikes on mobile:
 * - Gathers Food/Wood/Gold/Stone according to dynamic Age targets
 * - Prevents population blocks by placing Houses proactively
 * - Builds Lumber/Mining Camps, Farms, Barracks, Archery Range
 * - Advances Dark -> Feudal -> Castle Age and researches eco/combat techs
 * - Defends base against raids (including TC garrisoning) and launches escalating attack waves
 */
export class SkirmishAI {
  private readonly team: TeamId = 1;
  private decisionTimer = 0;
  private waveNumber = 0;
  private lastAttackWaveTime = 45; // First raid after initial Dark Age buildup
  private underThreat = false;

  public reset(): void {
    this.decisionTimer = 0.5;
    this.waveNumber = 0;
    this.lastAttackWaveTime = 45;
    this.underThreat = false;
  }

  public update(sim: SimulationEngine, dt: number): void {
    if (sim.matchOver) return;
    this.decisionTimer -= dt;
    if (this.decisionTimer > 0) return;
    this.decisionTimer = 1.25;

    const tc = sim.buildings.find((b) => b.team === this.team && b.type === 'town_center' && b.hp > 0);
    if (!tc) return;

    this.manageDefense(sim, tc);
    this.manageVillagerAssignments(sim, tc);
    this.manageConstruction(sim, tc);
    this.manageProductionAndTech(sim, tc);
    this.manageRaidWaves(sim, tc);
  }

  private manageDefense(sim: SimulationEngine, tc: BuildingEntity): void {
    const threat = sim.findNearestEnemyUnit(this.team, tc.x, tc.z, 14);
    this.underThreat = threat !== null;

    if (threat) {
      // Rally nearby military units to defend
      const defenders = sim
        .getMilitaryUnits(this.team)
        .filter((u) => Math.hypot(u.x - tc.x, u.z - tc.z) < 22)
        .map((u) => u.id);
      if (defenders.length > 0) {
        sim.commandAttack(defenders, threat.id, false, false);
      }

      // Garrison endangered villagers near TC to trigger TC defensive arrow fire
      if (tc.garrisonedUnitIds.length < 5) {
        const nearbyVils = sim.units
          .filter(
            (u) =>
              u.team === this.team &&
              u.type === 'villager' &&
              u.state !== 'dead' &&
              u.state !== 'garrisoned' &&
              (u.hp < u.maxHp * 0.85 || Math.hypot(u.x - threat.x, u.z - threat.z) < 6)
          )
          .slice(0, 4)
          .map((u) => u.id);
        if (nearbyVils.length > 0) {
          sim.commandGarrison(nearbyVils, tc.id);
        }
      }
    } else if (tc.garrisonedUnitIds.length > 0) {
      // Threat cleared — release villagers back to work
      sim.ungarrisonAll(tc.id);
    }
  }

  private manageVillagerAssignments(sim: SimulationEngine, tc: BuildingEntity): void {
    const villagers = sim.units.filter(
      (u) => u.team === this.team && u.type === 'villager' && u.state !== 'dead' && u.state !== 'garrisoned'
    );
    const idleVils = villagers.filter((u) => u.state === 'idle');
    if (idleVils.length === 0) return;

    // Count gatherers by resource type
    const counts: Record<ResourceType, number> = { food: 0, wood: 0, gold: 0, stone: 0 };
    for (const v of villagers) {
      if (v.state === 'gathering' || v.state === 'returning') {
        const t = v.lastResourceType ?? v.carryType;
        if (t) counts[t]++;
      }
    }

    const player = sim.players[this.team];
    const desiredRatio =
      player.age === 1
        ? { food: 0.48, wood: 0.36, gold: 0.14, stone: 0.02 }
        : { food: 0.38, wood: 0.32, gold: 0.24, stone: 0.06 };

    const total = Math.max(1, villagers.length);

    for (const v of idleVils) {
      // First check if there's an incomplete friendly building needing a builder
      const incomplete = sim.buildings.find((b) => b.team === this.team && !b.complete && b.hp > 0);
      if (incomplete) {
        sim.commandBuildOrRepair(v, incomplete);
        continue;
      }

      // Pick the most underrepresented resource
      const order: ResourceType[] = ['food', 'wood', 'gold', 'stone'];
      order.sort((a, b) => counts[a] / total - desiredRatio[a] - (counts[b] / total - desiredRatio[b]));

      let assigned = false;
      for (const resType of order) {
        if (resType === 'food') {
          // Prefer friendly completed farm with remaining food if berries are far
          const freeFarm = sim.buildings.find(
            (b) => b.team === this.team && b.type === 'farm' && b.complete && b.farmFoodRemaining > 0
          );
          const berry = this.findNearestResource(sim, 'food', tc.x, tc.z, 18);
          if (berry && (!freeFarm || Math.hypot(berry.x - tc.x, berry.z - tc.z) < 12)) {
            sim.commandGather([v.id], berry.id, false);
            counts.food++;
            assigned = true;
            break;
          } else if (freeFarm) {
            sim.commandGatherFarm([v.id], freeFarm.id, false);
            counts.food++;
            assigned = true;
            break;
          }
        }
        const node = this.findNearestResource(sim, resType, tc.x, tc.z, 26);
        if (node) {
          sim.commandGather([v.id], node.id, false);
          counts[resType]++;
          assigned = true;
          break;
        }
      }

      if (!assigned) {
        const anyTree = this.findNearestResource(sim, 'wood', tc.x, tc.z, 40);
        if (anyTree) sim.commandGather([v.id], anyTree.id, false);
      }
    }
  }

  private manageConstruction(sim: SimulationEngine, tc: BuildingEntity): void {
    const player = sim.players[this.team];
    const myBuildings = sim.buildings.filter((b) => b.team === this.team && b.hp > 0);
    const hasPending = (type: BuildingType) => myBuildings.some((b) => b.type === type && !b.complete);
    const countType = (type: BuildingType) => myBuildings.filter((b) => b.type === type).length;

    // 1. Avoid pop block: build House when within 2 of cap
    if (player.popCurrent >= player.popCap - 2 && player.popCap < 60 && !hasPending('house')) {
      this.tryPlaceNear(sim, 'house', tc.x, tc.z, 5, 11);
      return;
    }

    // 2. Lumber Camp near closest forest
    if (countType('lumber_camp') === 0 && !hasPending('lumber_camp')) {
      const tree = this.findNearestResource(sim, 'wood', tc.x, tc.z, 24);
      if (tree && this.tryPlaceNear(sim, 'lumber_camp', tree.x, tree.z, 2, 6)) return;
    }

    // 3. Barracks in Dark Age
    if (countType('barracks') === 0 && !hasPending('barracks')) {
      if (this.tryPlaceNear(sim, 'barracks', tc.x - 5, tc.z + 5, 2, 9)) return;
    }

    // 4. Mining Camp near home gold
    if (countType('mining_camp') === 0 && !hasPending('mining_camp') && sim.simTime > 35) {
      const gold = this.findNearestResource(sim, 'gold', tc.x, tc.z, 24);
      if (gold && this.tryPlaceNear(sim, 'mining_camp', gold.x, gold.z, 2, 6)) return;
    }

    // 5. Archery Range in Feudal Age+
    if (player.age >= 2 && countType('archery_range') === 0 && !hasPending('archery_range')) {
      if (this.tryPlaceNear(sim, 'archery_range', tc.x - 6, tc.z + 4, 2, 10)) return;
    }

    // 6. Second Barracks in Castle Age
    if (player.age >= 3 && countType('barracks') < 2 && !hasPending('barracks')) {
      if (this.tryPlaceNear(sim, 'barracks', tc.x - 7, tc.z + 7, 3, 11)) return;
    }

    // 7. Farms when berries deplete or economy scales
    const berriesLeft = sim.resources.some(
      (r) => !r.depleted && r.resourceType === 'food' && Math.hypot(r.x - tc.x, r.z - tc.z) < 18
    );
    const desiredFarms = berriesLeft ? 2 : 5;
    if (countType('farm') < desiredFarms && !hasPending('farm') && player.resources.wood >= 130) {
      this.tryPlaceNear(sim, 'farm', tc.x, tc.z, 4, 8);
    }
  }

  private manageProductionAndTech(sim: SimulationEngine, tc: BuildingEntity): void {
    const player = sim.players[this.team];
    const vilCount = sim.units.filter((u) => u.team === this.team && u.type === 'villager' && u.state !== 'dead').length;
    const targetVils = player.age === 1 ? 10 : player.age === 2 ? 15 : 18;

    // Age progression priority at Town Center
    if (tc.complete && tc.queue.length === 0) {
      if (player.age === 1 && vilCount >= 7 && sim.canQueueTech(this.team, 'feudal_age').ok) {
        sim.queueTech(tc.id, 'feudal_age');
      } else if (player.age === 2 && vilCount >= 12 && sim.canQueueTech(this.team, 'castle_age').ok) {
        sim.queueTech(tc.id, 'castle_age');
      } else if (vilCount >= 6 && sim.canQueueTech(this.team, 'loom').ok) {
        sim.queueTech(tc.id, 'loom');
      } else if (vilCount < targetVils && canAfford(player.resources, UNIT_DEFS.villager.cost)) {
        sim.queueUnit(tc.id, 'villager');
      }
    }

    // Eco & combat upgrades at camps / military buildings
    const techOrder: Array<{ building: BuildingType; tech: TechId }> = [
      { building: 'lumber_camp', tech: 'double_bit_axe' },
      { building: 'mining_camp', tech: 'gold_mining' },
      { building: 'barracks', tech: 'forging' },
      { building: 'archery_range', tech: 'fletching' },
      { building: 'barracks', tech: 'scale_mail' }
    ];
    for (const item of techOrder) {
      if (!sim.canQueueTech(this.team, item.tech).ok) continue;
      const b = sim.buildings.find(
        (bld) => bld.team === this.team && bld.type === item.building && bld.complete && bld.queue.length === 0
      );
      if (b) {
        sim.queueTech(b.id, item.tech);
      }
    }

    // Military production (save food if close to Age Up unless under threat)
    const savingForFeudal =
      !this.underThreat && player.age === 1 && vilCount >= 7 && player.resources.food >= 220 && player.resources.food < 400;
    if (savingForFeudal) return;

    const myMilitary = sim.getMilitaryUnits(this.team);
    const maxArmy = player.age === 1 ? 6 : player.age === 2 ? 14 : 24;
    if (myMilitary.length >= maxArmy) return;

    // Inspect player's army composition to softly counter it
    const playerCav = sim.units.filter((u) => u.team === 0 && u.type === 'scout' && u.state !== 'dead').length;
    const playerArchers = sim.units.filter((u) => u.team === 0 && u.type === 'archer' && u.state !== 'dead').length;

    const barracksList = sim.buildings.filter(
      (b) => b.team === this.team && b.type === 'barracks' && b.complete && b.hp > 0 && b.queue.length < 2
    );
    for (const bar of barracksList) {
      let choice: UnitType = 'militia';
      if (player.age >= 2 && playerCav >= 3 && Math.random() < 0.55) {
        choice = 'spearman';
      } else if (playerArchers >= 3 && Math.random() < 0.55) {
        choice = 'scout';
      } else if (player.age >= 2) {
        const r = Math.random();
        choice = r < 0.42 ? 'militia' : r < 0.72 ? 'spearman' : 'scout';
      } else {
        choice = Math.random() < 0.65 ? 'militia' : 'scout';
      }
      if (canAfford(player.resources, UNIT_DEFS[choice].cost)) {
        sim.queueUnit(bar.id, choice);
      }
    }

    const ranges = sim.buildings.filter(
      (b) => b.team === this.team && b.type === 'archery_range' && b.complete && b.hp > 0 && b.queue.length < 2
    );
    for (const rng of ranges) {
      if (canAfford(player.resources, UNIT_DEFS.archer.cost)) {
        sim.queueUnit(rng.id, 'archer');
      }
    }
  }

  private manageRaidWaves(sim: SimulationEngine, tc: BuildingEntity): void {
    if (this.underThreat) return;
    const army = sim.getMilitaryUnits(this.team);
    const requiredSize = Math.min(12, 4 + this.waveNumber * 2);
    const waveCooldown = Math.max(35, 65 - this.waveNumber * 5);

    if (army.length >= requiredSize && sim.simTime - this.lastAttackWaveTime >= waveCooldown) {
      this.waveNumber++;
      this.lastAttackWaveTime = sim.simTime;

      // Pick player target (prefer exposed villagers or TC)
      const playerTc = sim.buildings.find((b) => b.team === 0 && b.type === 'town_center' && b.hp > 0);
      const anyPlayerBld = sim.buildings.find((b) => b.team === 0 && b.hp > 0);
      const target = playerTc ?? anyPlayerBld;
      if (!target) return;

      // Keep 2 units home to guard economy on later waves
      const raiders = army
        .filter((u) => u.state === 'idle' || Math.hypot(u.x - tc.x, u.z - tc.z) < 20)
        .slice(0, Math.max(3, army.length - 1))
        .map((u) => u.id);

      if (raiders.length > 0) {
        sim.commandMove(raiders, target.x, target.z, true, false);
      }
    }
  }

  private findNearestResource(
    sim: SimulationEngine,
    type: ResourceType,
    x: number,
    z: number,
    maxDist: number
  ): ResourceNode | null {
    let best: ResourceNode | null = null;
    let bestD = maxDist;
    for (const r of sim.resources) {
      if (r.depleted || r.resourceType !== type) continue;
      const d = Math.hypot(r.x - x, r.z - z);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    return best;
  }

  private tryPlaceNear(
    sim: SimulationEngine,
    type: BuildingType,
    cx: number,
    cz: number,
    minR: number,
    maxR: number
  ): boolean {
    const player = sim.players[this.team];
    const def = BUILDING_DEFS[type];
    if (player.age < def.minAge || !canAfford(player.resources, def.cost)) return false;

    for (let attempt = 0; attempt < 22; attempt++) {
      const angle = (attempt / 22) * Math.PI * 2 + Math.random() * 0.4;
      const dist = minR + Math.random() * (maxR - minR);
      const tx = Math.floor(cx + Math.cos(angle) * dist);
      const tz = Math.floor(cz + Math.sin(angle) * dist);
      if (sim.canPlaceBuilding(this.team, type, tx, tz)) {
        const b = sim.placeBuilding(this.team, type, tx, tz, []);
        return b !== null;
      }
    }
    return false;
  }
}
