import { AI, PLAYER } from '../core/types';
import type {
  Building,
  BuildingType,
  Resource,
  ResourceNode,
  Stance,
  TechId,
  Unit,
  UnitType,
} from '../core/types';
import type { ISimulation } from '../core/api';
import { dist2 } from '../core/math';
import {
  AGE_COST,
  BUILDING_COST,
  RESOURCES,
  TECHS,
  UNIT_COST,
  UNIT_STATS,
} from '../core/constants';

/** Minimal reusable gather destination (node or farm). */
interface GatherTarget {
  id: number;
  x: number;
  z: number;
}

const ECON_PERIOD = 1.0;
const DEFENSE_PERIOD = 0.5;
const OFFENSE_PERIOD = 1.0;
const COMMAND_COOLDOWN = 2.0;
const GATHER_RADIUS = 45;
const THREAT_RADIUS_SQ = 16 * 16;
const FIRST_WAVE_AT = 180;
const WAVE_INTERVAL = 120;
const ASSAULT_REISSUE = 8;

/**
 * Stateful controller for team AI=1. It only reads the public ISimulation
 * surface and issues commands through sim.command(AI, ids, cmd).
 */
export class SkirmishAI {
  // ---- timing accumulators ----
  private ecoAcc = 0;
  private defAcc = 0;
  private offAcc = 0;

  // ---- reusable snapshots (allocation-light) ----
  private readonly aiVillagers: Unit[] = [];
  private readonly aiMilitary: Unit[] = [];
  private readonly enemyUnits: Unit[] = [];
  private readonly aiBuildings: Building[] = [];
  private readonly enemyBuildings: Building[] = [];
  private readonly nodes: ResourceNode[] = [];

  private sim: ISimulation | null = null;

  // ---- per-unit task/order timestamp tracking ----
  private readonly lastCmdAt = new Map<number, number>();
  private readonly villagerResource = new Map<number, Resource>();
  private readonly managedBuilds = new Set<number>();
  private readonly lastTrainAt = new Map<number, number>();
  private readonly lastPlaceAt = new Map<BuildingType, number>();

  // ---- progression guards ----
  private readonly attemptedAges = new Set<number>();
  private readonly ageAttemptAt = new Map<number, number>();
  private readonly researched = new Set<TechId>();
  private readonly researchAttemptAt = new Map<TechId, number>();

  // ---- offense state ----
  private waveIndex = 0;
  private nextWaveAt = FIRST_WAVE_AT;
  private phase: 'buildup' | 'assault' = 'buildup';
  private assaultIds: number[] = [];
  private readonly assaultSet = new Set<number>();
  private lastAssaultOrderAt = -Infinity;
  private lastKnownTC: { x: number; z: number } | null = null;

  // ---- defense state ----
  private threatActive = false;
  private lastThreatAt = -Infinity;
  private lastDefenseOrderAt = -Infinity;

  constructor() {
    this.reset();
  }

  /** Clear all remembered state so the controller can drive a fresh match. */
  reset(): void {
    this.ecoAcc = 0;
    this.defAcc = 0;
    this.offAcc = 0;
    this.sim = null;
    this.lastCmdAt.clear();
    this.villagerResource.clear();
    this.managedBuilds.clear();
    this.lastTrainAt.clear();
    this.lastPlaceAt.clear();
    this.attemptedAges.clear();
    this.ageAttemptAt.clear();
    this.researched.clear();
    this.researchAttemptAt.clear();
    this.waveIndex = 0;
    this.nextWaveAt = FIRST_WAVE_AT;
    this.phase = 'buildup';
    this.assaultIds = [];
    this.assaultSet.clear();
    this.lastAssaultOrderAt = -Infinity;
    this.lastKnownTC = null;
    this.threatActive = false;
    this.lastThreatAt = -Infinity;
    this.lastDefenseOrderAt = -Infinity;
  }

  /** Advance the AI brain. Safe to call every rendered frame. */
  update(sim: ISimulation, dt: number): void {
    if (sim.gameOver) return;
    this.sim = sim;
    const now = sim.time;
    this.refresh();

    this.ecoAcc += dt;
    this.defAcc += dt;
    this.offAcc += dt;

    if (this.ecoAcc >= ECON_PERIOD) {
      this.ecoAcc -= ECON_PERIOD;
      this.economy(now);
      this.placement(now);
      this.training(now);
      this.progression(now);
    }
    if (this.defAcc >= DEFENSE_PERIOD) {
      this.defAcc -= DEFENSE_PERIOD;
      this.defense(now);
    }
    if (this.offAcc >= OFFENSE_PERIOD) {
      this.offAcc -= OFFENSE_PERIOD;
      this.offense(now);
    }
  }

  // ------------------------------------------------------------------
  // Snapshot
  // ------------------------------------------------------------------
  private refresh(): void {
    const sim = this.sim!;
    this.aiVillagers.length = 0;
    this.aiMilitary.length = 0;
    this.enemyUnits.length = 0;
    this.aiBuildings.length = 0;
    this.enemyBuildings.length = 0;
    this.nodes.length = 0;

    for (const u of sim.units()) {
      if (!u.alive) continue;
      if (u.team === AI) {
        if (u.type === 'villager') this.aiVillagers.push(u);
        else this.aiMilitary.push(u);
      } else if (u.team === PLAYER) {
        this.enemyUnits.push(u);
      }
    }
    for (const b of sim.buildings()) {
      if (!b.alive) continue;
      if (b.team === AI) this.aiBuildings.push(b);
      else if (b.team === PLAYER) this.enemyBuildings.push(b);
    }
    for (const n of sim.nodes()) {
      if (n.alive && n.amount > 0) this.nodes.push(n);
    }
  }

  // ------------------------------------------------------------------
  // Small helpers
  // ------------------------------------------------------------------
  private ready(id: number, now: number, cd = COMMAND_COOLDOWN): boolean {
    const last = this.lastCmdAt.get(id);
    return last === undefined || now - last >= cd;
  }

  private mark(id: number, now: number): void {
    this.lastCmdAt.set(id, now);
  }

  private townCenter(): Building | undefined {
    let fallback: Building | undefined;
    for (const b of this.aiBuildings) {
      if (b.type !== 'townCenter') continue;
      if (b.progress >= 1) return b;
      fallback = b;
    }
    return fallback;
  }

  private findBuilding(type: BuildingType): Building | undefined {
    for (const b of this.aiBuildings) {
      if (b.type === type && b.progress >= 1) return b;
    }
    return undefined;
  }

  private hasBuilding(type: BuildingType): boolean {
    for (const b of this.aiBuildings) if (b.type === type) return true;
    return false;
  }

  /** Busy = constructing something incomplete or garrisoned. */
  private isBusy(v: Unit): boolean {
    if (v.task.kind === 'garrison') return true;
    if (v.task.kind !== 'build' || v.task.targetId === undefined) return false;
    const e = this.sim!.entity(v.task.targetId);
    return !!e && e.kind === 'building' && e.progress < 1 && e.team === AI;
  }

  /** True when a villager's current gather destination still holds resources. */
  private stillValidGather(v: Unit): boolean {
    const id = v.task.targetId;
    if (id === undefined) return false;
    const e = this.sim!.entity(id);
    if (!e) return false;
    if (e.kind === 'resource') return e.amount > 0;
    if (e.kind === 'building') return e.progress >= 1;
    return false;
  }

  /** Nearest node of a resource type from a point, with TC-based fallback. */
  private nearestNode(
    res: Resource,
    x: number,
    z: number,
    ox: number,
    oz: number,
  ): GatherTarget | null {
    const r2 = GATHER_RADIUS * GATHER_RADIUS;
    let best: GatherTarget | null = null;
    let bestD = Infinity;
    for (const n of this.nodes) {
      if (n.resource !== res || dist2(ox, oz, n.x, n.z) > r2) continue;
      const d = dist2(x, z, n.x, n.z);
      if (d < bestD) {
        bestD = d;
        best = { id: n.id, x: n.x, z: n.z };
      }
    }
    if (best) return best;
    for (const n of this.nodes) {
      if (n.resource !== res) continue;
      const d = dist2(x, z, n.x, n.z);
      if (d < bestD) {
        bestD = d;
        best = { id: n.id, x: n.x, z: n.z };
      }
    }
    return best;
  }

  private nearestNodeOfType(type: ResourceNode['type'], x: number, z: number): ResourceNode | undefined {
    let best: ResourceNode | undefined;
    let bestD = Infinity;
    for (const n of this.nodes) {
      if (n.type !== type) continue;
      const d = dist2(x, z, n.x, n.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  /** Food gather targets include completed farms as well as berry bushes. */
  private findGatherTarget(
    res: Resource,
    x: number,
    z: number,
    ox: number,
    oz: number,
  ): GatherTarget | null {
    const fromNodes = this.nearestNode(res, x, z, ox, oz);
    let best = fromNodes;
    let bestD = best ? dist2(x, z, best.x, best.z) : Infinity;
    const r2 = GATHER_RADIUS * GATHER_RADIUS;
    if (res === 'food') {
      for (const b of this.aiBuildings) {
        if (b.type !== 'farm' || b.progress < 1) continue;
        if (dist2(ox, oz, b.x, b.z) > r2) continue;
        const d = dist2(x, z, b.x, b.z);
        if (d < bestD) {
          bestD = d;
          best = { id: b.id, x: b.x, z: b.z };
        }
      }
      if (!best) {
        for (const b of this.aiBuildings) {
          if (b.type !== 'farm' || b.progress < 1) continue;
          const d = dist2(x, z, b.x, b.z);
          if (d < bestD) {
            bestD = d;
            best = { id: b.id, x: b.x, z: b.z };
          }
        }
      }
    }
    return best;
  }

  private pickFreeVillagerNear(x: number, z: number): Unit | undefined {
    let best: Unit | undefined;
    let bestD = Infinity;
    for (const v of this.aiVillagers) {
      if (this.isBusy(v)) continue;
      const d = dist2(x, z, v.x, v.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private countWorkers(res: Resource): number {
    let n = 0;
    for (const v of this.aiVillagers) {
      if (this.villagerResource.get(v.id) === res) n++;
    }
    return n;
  }

  private isAssaulting(u: Unit): boolean {
    return this.phase === 'assault' && this.assaultSet.has(u.id);
  }

  // ------------------------------------------------------------------
  // 1. Economy brain (~1/sec): 65% food / 20% wood / 10% gold / 5% stone
  // ------------------------------------------------------------------
  private economy(now: number): void {
    const sim = this.sim!;
    const total = this.aiVillagers.length;
    if (total === 0) return;
    const tc = this.townCenter();
    const ox = tc ? tc.x : this.aiVillagers[0].x;
    const oz = tc ? tc.z : this.aiVillagers[0].z;

    // Early economy favours food and wood: wood gates the barracks, houses and
    // farms. Gold/stone workers are added only once the settlement is stable.
    const wood = Math.max(1, Math.round(total * 0.3));
    const gold = total >= 8 ? Math.max(1, Math.round(total * 0.1)) : 0;
    const stone = total >= 14 ? Math.max(1, Math.round(total * 0.05)) : 0;
    const target: Record<Resource, number> = {
      food: Math.max(1, total - wood - gold - stone),
      wood,
      gold,
      stone,
    };
    const byRes: Record<Resource, Unit[]> = { food: [], wood: [], gold: [], stone: [] };
    const free: Unit[] = [];

    for (const v of this.aiVillagers) {
      if (this.isBusy(v)) continue;
      const res = this.villagerResource.get(v.id);
      if (res && v.task.kind === 'gather' && this.stillValidGather(v)) {
        byRes[res].push(v);
      } else {
        this.villagerResource.delete(v.id);
        free.push(v);
      }
    }

    type Move = { unit: Unit; res: Resource };
    const moves: Move[] = [];

    // Fill deficits with idle villagers first.
    for (const res of RESOURCES) {
      let need = target[res] - byRes[res].length;
      while (need > 0 && free.length > 0) {
        moves.push({ unit: free.pop()!, res });
        need--;
      }
    }
    // Then rebalance from over-staffed resources.
    for (const over of RESOURCES) {
      let excess = byRes[over].length - target[over];
      while (excess > 0) {
        let placed = false;
        for (const under of RESOURCES) {
          if (under === over || byRes[under].length >= target[under]) continue;
          const donor = byRes[over].pop();
          if (!donor) break;
          moves.push({ unit: donor, res: under });
          byRes[under].push(donor);
          placed = true;
          break;
        }
        if (!placed) break;
        excess--;
      }
    }

    for (const m of moves) {
      if (!this.ready(m.unit.id, now)) continue;
      const dst = this.findGatherTarget(m.res, m.unit.x, m.unit.z, ox, oz);
      if (!dst) continue;
      if (m.unit.task.kind === 'gather' && m.unit.task.targetId === dst.id) continue;
      if (sim.command(AI, [m.unit.id], { type: 'gather', targetId: dst.id })) {
        this.villagerResource.set(m.unit.id, m.res);
        this.mark(m.unit.id, now);
      }
    }
  }

  // ------------------------------------------------------------------
  // 2/3. Population, buildings and construction
  // ------------------------------------------------------------------
  private canPlaceNow(type: BuildingType, now: number): boolean {
    const last = this.lastPlaceAt.get(type);
    return last === undefined || now - last >= 15;
  }

  private findPlacement(type: BuildingType, nx: number, nz: number): { x: number; z: number } | null {
    const sim = this.sim!;
    const size = sim.grid.size;
    for (let r = 2; r <= 14; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = Math.round(nx + dx);
          const z = Math.round(nz + dz);
          if (x < 2 || z < 2 || x >= size - 2 || z >= size - 2) continue;
          if (sim.canPlace(type, x, z, AI)) return { x, z };
        }
      }
    }
    return null;
  }

  private tryPlace(
    type: BuildingType,
    nx: number,
    nz: number,
    builder: Unit | undefined,
    now: number,
  ): boolean {
    if (!this.canPlaceNow(type, now)) return false;
    const sim = this.sim!;
    if (!sim.canAfford(AI, BUILDING_COST[type])) return false;
    const spot = this.findPlacement(type, nx, nz);
    if (!spot) return false;
    const ids = builder ? [builder.id] : [];
    if (sim.command(AI, ids, { type: 'place', building: type, x: spot.x, z: spot.z })) {
      this.lastPlaceAt.set(type, now);
      if (builder) this.mark(builder.id, now);
      return true;
    }
    return false;
  }

  private manageConstruction(now: number): void {
    const sim = this.sim!;
    for (const b of this.aiBuildings) {
      if (b.progress >= 1) {
        this.managedBuilds.delete(b.id);
        continue;
      }
      if (this.managedBuilds.has(b.id)) continue;
      const builder = this.pickFreeVillagerNear(b.x, b.z);
      if (!builder) continue;
      if (sim.command(AI, [builder.id], { type: 'build', targetId: b.id })) {
        this.managedBuilds.add(b.id);
        this.villagerResource.delete(builder.id);
        this.mark(builder.id, now);
      }
    }
  }

  private placement(now: number): void {
    const sim = this.sim!;
    const p = sim.player(AI);
    const tc = this.townCenter();
    const ox = tc ? tc.x : 48;
    const oz = tc ? tc.z : 48;
    const builder = this.pickFreeVillagerNear(ox, oz);

    // Houses whenever population is nearly capped (one at a time).
    let pendingHouses = 0;
    for (const b of this.aiBuildings) if (b.type === 'house' && b.progress < 1) pendingHouses++;
    if ((p.pop + 2 >= p.popCap || p.popCap <= 5) && pendingHouses === 0) {
      this.tryPlace('house', ox, oz, builder, now);
    }

    // Wood first: every other building depends on it. Then the barracks is the
    // gate to Feudal and the first army, so nothing else spends that wood.
    if (!this.hasBuilding('lumberCamp')) {
      const tree = this.nearestNodeOfType('tree', ox, oz);
      if (tree) this.tryPlace('lumberCamp', tree.x, tree.z, builder, now);
      this.manageConstruction(now);
      return;
    }
    if (!this.hasBuilding('barracks')) {
      this.tryPlace('barracks', ox + 4, oz + 3, builder, now);
      this.manageConstruction(now);
      return;
    }

    // Feudal: the archery range unlocks archers and the Castle prerequisite.
    if (p.age >= 1 && !this.hasBuilding('archeryRange')) {
      this.tryPlace('archeryRange', ox - 4, oz + 4, builder, now);
    }

    let farms = 0;
    for (const b of this.aiBuildings) if (b.type === 'farm') farms++;
    if (farms < 2 && p.pop >= 8) {
      this.tryPlace('farm', ox + 5, oz - 4, builder, now);
    }

    if (!this.hasBuilding('miningCamp') && p.age >= 1) {
      const vein = this.nearestNodeOfType('gold', ox, oz) ?? this.nearestNodeOfType('stone', ox, oz);
      if (vein) this.tryPlace('miningCamp', vein.x, vein.z, builder, now);
    }

    this.manageConstruction(now);
  }

  // ------------------------------------------------------------------
  // 3. Training
  // ------------------------------------------------------------------
  private canTrainUnit(type: UnitType): boolean {
    const p = this.sim!.player(AI);
    const st = UNIT_STATS[type];
    if (p.age < st.minAge) return false;
    if (st.requiredBuilding && !this.findBuilding(st.requiredBuilding)) return false;
    return this.sim!.canAfford(AI, UNIT_COST[type]);
  }

  /** Choose a counter unit based on the visible player army composition. */
  private chooseMilitary(): UnitType {
    let militia = 0;
    let spearmen = 0;
    let archers = 0;
    let scouts = 0;
    for (const e of this.enemyUnits) {
      if (e.type === 'militia') militia++;
      else if (e.type === 'spearman') spearmen++;
      else if (e.type === 'archer') archers++;
      else if (e.type === 'scout') scouts++;
    }
    if (scouts > militia && scouts > archers) return 'spearman';
    if (archers > spearmen) return 'scout';
    if (militia > archers) return 'archer';
    return (this.aiMilitary.length + this.waveIndex) % 3 === 0 ? 'spearman' : 'militia';
  }

  /** Hold food/gold back only when the age-up prerequisites actually exist. */
  private isSaving(p: ReturnType<ISimulation['player']>): boolean {
    if (p.age === 0) {
      // Once the barracks is down, spend nothing on units until Feudal.
      return this.hasBuilding('barracks');
    }
    if (p.age === 1) {
      if (!this.hasBuilding('barracks') || !this.hasBuilding('archeryRange')) return false;
      // Build a small field army before saving for Castle, unless the match
      // has dragged on and the economy must take priority.
      return (this.aiMilitary.length >= 4 || this.sim!.time > 480) && p.resources.food >= 650 && p.resources.gold >= 150;
    }
    return false;
  }

  private trainAt(b: Building, unit: UnitType, now: number): boolean {
    if (b.queue.length > 0) return false;
    const last = this.lastTrainAt.get(b.id) ?? -Infinity;
    if (now - last < 2) return false;
    if (!this.canTrainUnit(unit)) return false;
    const sim = this.sim!;
    if (sim.command(AI, [b.id], { type: 'train', buildingId: b.id, unit })) {
      this.lastTrainAt.set(b.id, now);
      return true;
    }
    return false;
  }

  private training(now: number): void {
    const sim = this.sim!;
    const p = sim.player(AI);
    const saving = this.isSaving(p);
    const tc = this.findBuilding('townCenter');
    // Dark Age stays lean so the Feudal timing is not starved by villagers.
    const villagerCap = p.age === 0 ? 16 : 28;

    if (!saving && tc && this.aiVillagers.length < villagerCap && p.pop < p.popCap) {
      this.trainAt(tc, 'villager', now);
    }
    if (saving) return;

    const barracks = this.findBuilding('barracks');
    if (barracks) {
      const type = this.chooseMilitary();
      if (type !== 'archer') this.trainAt(barracks, type, now);
      // Castle-age scouts ("knights") rotate in from the barracks.
      if (p.age >= 2 && barracks.queue.length === 0 && (this.aiMilitary.length + this.waveIndex) % 2 === 0) {
        this.trainAt(barracks, 'scout', now);
      }
    }
    const range = this.findBuilding('archeryRange');
    if (range && (this.aiMilitary.length + this.waveIndex) % 2 === 1) {
      this.trainAt(range, 'archer', now);
    }
  }

  // ------------------------------------------------------------------
  // 4. Age progression and research
  // ------------------------------------------------------------------
  private tryAge(now: number, fromAge: 0 | 1): void {
    if (this.attemptedAges.has(fromAge)) return;
    const cost = AGE_COST[fromAge + 1];
    if (!cost) return;
    const last = this.ageAttemptAt.get(fromAge) ?? -Infinity;
    if (now - last < 6) return;
    const sim = this.sim!;
    if (!sim.canAfford(AI, cost)) return;
    this.ageAttemptAt.set(fromAge, now);
    if (sim.command(AI, [], { type: 'advanceAge' })) this.attemptedAges.add(fromAge);
  }

  private tryResearch(now: number, tech: TechId, p: ReturnType<ISimulation['player']>): void {
    if (this.researched.has(tech)) return;
    const def = TECHS[tech];
    if (p.age < def.age || p.researching) return;
    if (!this.findBuilding(def.building)) return;
    const last = this.researchAttemptAt.get(tech) ?? -Infinity;
    if (now - last < 8) return;
    const sim = this.sim!;
    if (!sim.canAfford(AI, def.cost)) return;
    this.researchAttemptAt.set(tech, now);
    if (sim.command(AI, [], { type: 'research', tech })) this.researched.add(tech);
  }

  private progression(now: number): void {
    const p = this.sim!.player(AI);
    if (p.age === 0) this.tryAge(now, 0);
    if (p.age >= 1) {
      this.tryResearch(now, 'doubleBitAxe', p);
      this.tryResearch(now, 'forging', p);
    }
    if (p.age === 1) this.tryAge(now, 1);
  }

  // ------------------------------------------------------------------
  // 5. Defense: threats within 16 tiles of an AI building
  // ------------------------------------------------------------------
  private defense(now: number): void {
    const sim = this.sim!;
    let threat: Unit | undefined;
    let bestD = Infinity;
    for (const e of this.enemyUnits) {
      for (const b of this.aiBuildings) {
        const d = dist2(e.x, e.z, b.x, b.z);
        if (d <= THREAT_RADIUS_SQ && d < bestD) {
          bestD = d;
          threat = e;
        }
      }
    }

    if (threat) {
      this.threatActive = true;
      this.lastThreatAt = now;

      // Recall non-raiding military (plus a few idle villagers) onto the threat.
      const ids: number[] = [];
      for (const u of this.aiMilitary) {
        if (this.isAssaulting(u) || u.task.kind === 'garrison') continue;
        if (ids.length >= 10) break;
        ids.push(u.id);
      }
      if (ids.length < 3) {
        for (const v of this.aiVillagers) {
          if (ids.length >= 3) break;
          if (this.isBusy(v)) continue;
          if (v.task.kind === 'idle' || v.idleTime > 2) ids.push(v.id);
        }
      }
      const ready = ids.filter((id) => this.ready(id, now, 3));
      if (ready.length) {
        if (sim.command(AI, ready, { type: 'attack', targetId: threat.id })) {
          ready.forEach((id) => this.mark(id, now));
        }
      }

      const tc = this.townCenter();
      if (tc && now - this.lastDefenseOrderAt >= 6) {
        sim.command(AI, [tc.id], { type: 'rally', buildingId: tc.id, x: tc.x, z: tc.z });
        this.lastDefenseOrderAt = now;
      }

      // Shelter a handful of villagers if the enemy reaches the town centre.
      if (tc && dist2(threat.x, threat.z, tc.x, tc.z) <= 8 * 8) {
        const shelter = this.aiVillagers
          .filter((v) => !this.isBusy(v) && this.ready(v.id, now, 5))
          .slice(0, 4)
          .map((v) => v.id);
        if (shelter.length && sim.command(AI, shelter, { type: 'garrison', buildingId: tc.id })) {
          shelter.forEach((id) => this.mark(id, now));
        }
      }

      // Idle defenders hold defensive stance.
      const defensive = this.aiMilitary
        .filter((u) => !this.isAssaulting(u) && u.stance !== 'defensive' && this.ready(u.id, now, 5))
        .map((u) => u.id);
      if (defensive.length && sim.command(AI, defensive, { type: 'stance', stance: 'defensive' as Stance })) {
        defensive.forEach((id) => this.mark(id, now));
      }
    } else if (this.threatActive && now - this.lastThreatAt > 8) {
      this.threatActive = false;
      const tc = this.townCenter();
      if (tc) {
        sim.command(AI, [tc.id], { type: 'ungarrison', buildingId: tc.id });
        const home = this.aiMilitary
          .filter((u) => !this.isAssaulting(u) && this.ready(u.id, now, 3))
          .slice(0, 8)
          .map((u) => u.id);
        if (home.length && sim.command(AI, home, { type: 'move', x: tc.x + 2, z: tc.z + 2 })) {
          home.forEach((id) => this.mark(id, now));
        }
      }
      const aggressive = this.aiMilitary
        .filter((u) => u.stance !== 'aggressive')
        .map((u) => u.id);
      if (aggressive.length) {
        sim.command(AI, aggressive, { type: 'stance', stance: 'aggressive' as Stance });
      }
    }
  }

  // ------------------------------------------------------------------
  // 6. Offense: escalating attackMove waves
  // ------------------------------------------------------------------
  private waveSize(): number {
    if (this.waveIndex === 0) return 5;
    if (this.waveIndex === 1) return 9;
    if (this.waveIndex === 2) return 12;
    return 12 + 2 * (this.waveIndex - 2);
  }

  private updateTarget(sim: ISimulation): void {
    for (const b of this.enemyBuildings) {
      if (b.type === 'townCenter' && sim.isVisible(b.x, b.z, AI)) {
        this.lastKnownTC = { x: b.x, z: b.z };
        return;
      }
    }
    if (this.lastKnownTC) return;
    for (const b of this.enemyBuildings) {
      if (b.type === 'townCenter') {
        this.lastKnownTC = { x: b.x, z: b.z };
        return;
      }
    }
    const home = this.townCenter();
    if (home) {
      const known = sim.nearest(home.x, home.z, 'building', PLAYER);
      if (known) this.lastKnownTC = { x: known.x, z: known.z };
    }
  }

  private offense(now: number): void {
    const sim = this.sim!;
    this.updateTarget(sim);
    const army = this.aiMilitary.filter((u) => u.task.kind !== 'garrison');

    if (this.phase === 'buildup') {
      const wanted = this.waveSize();
      const readyToGo =
        now >= this.nextWaveAt &&
        army.length >= 2 &&
        (army.length >= wanted || now > this.nextWaveAt + 30);
      if (readyToGo) {
        const chosen = army.slice(0, wanted);
        this.assaultIds = chosen.map((u) => u.id);
        this.assaultSet.clear();
        this.assaultIds.forEach((id) => this.assaultSet.add(id));
        this.phase = 'assault';
        this.waveIndex++;
        this.nextWaveAt = FIRST_WAVE_AT + WAVE_INTERVAL * this.waveIndex;
        this.lastAssaultOrderAt = -Infinity;
        if (chosen.length && sim.command(AI, this.assaultIds, { type: 'stance', stance: 'aggressive' as Stance })) {
          this.assaultIds.forEach((id) => this.mark(id, now));
        }
      }
      return;
    }

    // Assault phase: keep pushing, rebuild when the army is wiped.
    const survivors = army.filter((u) => this.assaultSet.has(u.id));
    if (survivors.length === 0) {
      this.phase = 'buildup';
      this.assaultSet.clear();
      this.assaultIds = [];
      return;
    }
    if (now - this.lastAssaultOrderAt < ASSAULT_REISSUE || !this.lastKnownTC) return;
    const target = this.lastKnownTC;
    const ids = survivors.map((u) => u.id).filter((id) => this.ready(id, now, 6));
    if (!ids.length) return;
    if (sim.command(AI, ids, {
      type: 'attackMove',
      x: target.x,
      z: target.z,
    })) {
      ids.forEach((id) => this.mark(id, now));
      this.lastAssaultOrderAt = now;
    }
  }
}
