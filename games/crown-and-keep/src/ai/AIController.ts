import { AGE_COST, BUILDING_DEFS, GRID_SIZE, TECH_DEFS } from '../core/config';
import { AI_PROFILES, type AIProfile } from '../core/difficulty';
import { Rng, clamp, distance, distanceSq } from '../core/math';
import { SITE_REACH } from '../core/sites';
import type { Age, Building, BuildingKind, Owner, ResourceNode, ResourceType, TechId, Unit, UnitKind } from '../core/types';
import type { World } from '../sim/World';

const RESOURCES: ResourceType[] = ['food', 'wood', 'gold', 'stone'];
const RESOURCE_MIX: Record<Age, Record<ResourceType, number>> = {
  1: { food: 0.52, wood: 0.34, gold: 0.11, stone: 0.03 },
  2: { food: 0.42, wood: 0.27, gold: 0.24, stone: 0.07 },
  3: { food: 0.4, wood: 0.24, gold: 0.29, stone: 0.07 },
};
const TECH_ORDER: TechId[] = ['loom', 'doublebit', 'wheelbarrow', 'forging', 'fletching', 'scalemail', 'heavyplow', 'goldpan', 'bracing', 'husbandry', 'crane', 'plate', 'bodkin', 'masonry'];
const WAVES = [4, 7, 10, 14, 18, 22, 26];

/**
 * The rival. It has no privileges: it pays, gathers, walks and fights by the same rules as the player.
 * It keeps its people at work, houses ahead of its growth, answers raids and sends growing warbands.
 */
export class AIController {
  private readonly rng: Rng;
  private readonly profile: AIProfile;
  private thinkClock = 0;
  private buildCooldown = 0;
  private trainCooldown = 0;
  private researchClock = 0;
  private balanceClock = 0;
  private lastWaveAt = -99;
  private lastDefenceAt = -99;
  private lastShelterAt = -99;
  private lastNudgeAt = -99;
  private wave = 0;
  /** Soldiers away on an attack, and how many left. */
  private squad: number[] = [];
  private squadSize = 0;
  /** Soldiers sent to each of the places in the middle, by place. */
  private guards: number[][] = [];
  private lastPatrolAt = -99;
  private readySince = -1;

  /** `team` 0 lets the same mind play the user's side: the automated matches use it. */
  constructor(
    private readonly world: World,
    readonly team: Owner = 1,
    level = world.difficulty,
  ) {
    this.profile = AI_PROFILES[level];
    this.rng = new Rng((world.seed ^ 0xa17e5eed) >>> 0);
  }

  /** Number of attack waves launched so far. */
  get wavesSent(): number {
    return this.wave;
  }

  private get foe(): Owner {
    return this.team === 1 ? 0 : 1;
  }

  private get base() {
    return this.team === 1 ? this.world.getAiStart() : this.world.getPlayerStart();
  }

  /** Points from the keep towards the enemy: -1 or 1 along x. */
  private get front(): number {
    return Math.sign((this.team === 1 ? this.world.getPlayerStart() : this.world.getAiStart()).x - this.base.x) || (this.team === 1 ? -1 : 1);
  }

  update(dt: number): void {
    this.thinkClock += dt;
    this.buildCooldown -= dt;
    this.trainCooldown -= dt;
    this.researchClock += dt;
    this.balanceClock += dt;
    if (this.world.gameOver || this.thinkClock < this.profile.thinkInterval) return;
    this.thinkClock = 0;
    this.defend();
    this.staffBuildings();
    this.assignWorkers();
    this.expand();
    this.advance();
    this.train();
    this.research();
    this.usePower();
    this.holdSites();
    this.attack();
  }

  private get villagers(): Unit[] {
    return this.world.getVillagers(this.team).filter((unit) => !unit.garrisonedIn);
  }

  private get army(): Unit[] {
    return this.world.getMilitary(this.team).filter((unit) => !unit.garrisonedIn);
  }

  private get bank() {
    return this.world.getBank(this.team);
  }

  private get townCenter(): Building | undefined {
    return this.world.getCompletedBuildings(this.team, 'towncenter')[0];
  }

  // ─────────────── economy ───────────────

  private assignWorkers(): void {
    const workers = this.villagers;
    if (!workers.length) return;
    const mix = { ...RESOURCE_MIX[this.bank.age] };
    if (this.bank.wood < 120) mix.wood += 0.15;
    if (this.bank.food < 150) mix.food += 0.12;
    if (this.bank.age >= 2 && this.bank.gold < 80) mix.gold += 0.12;
    if (this.bank.age >= 2 && this.bank.stone < 60) mix.stone += 0.06;
    if (this.bank.stone > 350) mix.stone = 0;
    // Fewer hands where the store is already full.
    for (const key of RESOURCES) mix[key] *= clamp(1.35 - this.bank[key] / 550, 0.15, 1.2);
    const total = RESOURCES.reduce((sum, key) => sum + mix[key], 0);
    const count: Record<ResourceType, number> = { food: 0, wood: 0, gold: 0, stone: 0 };
    const doing = (unit: Unit): ResourceType | null => (unit.task?.type === 'gather' ? (this.world.nodes.get(unit.task.nodeId)?.resource ?? unit.carrying) : null);
    for (const unit of workers) {
      const resource = doing(unit);
      if (resource) count[resource]++;
    }
    const gap = (key: ResourceType) => (mix[key] / total) * workers.length - count[key];
    const wanted = () => [...RESOURCES].sort((a, b) => gap(b) - gap(a));
    for (const unit of workers) {
      if (unit.task) continue;
      for (const resource of wanted()) {
        const node = this.findNode(resource, unit);
        if (!node) continue;
        this.world.orderGather([unit.id], node.id);
        count[resource]++;
        break;
      }
    }
    if (this.balanceClock < 7) return;
    this.balanceClock = 0;
    const [need] = wanted();
    const spare = [...RESOURCES].sort((a, b) => gap(a) - gap(b))[0]!;
    if (!need || gap(need) < 1 || gap(spare) > -1) return;
    const mover = workers.find((unit) => doing(unit) === spare && unit.carryAmount < 1);
    const node = mover && this.findNode(need, mover);
    if (mover && node) this.world.orderGather([mover.id], node.id);
  }

  private findNode(resource: ResourceType, unit: Unit): ResourceNode | null {
    const { world, base } = this;
    if (resource === 'food') {
      // Berries near home first, then one's own fields.
      const berries = world.findNearestResource(this.team, 'food', base.x, base.z, 15, false);
      if (berries) return berries;
      for (const farm of world.getCompletedBuildings(this.team, 'farm')) {
        const node = world.nodes.get(-farm.id);
        if (node && !node.depleted && this.villagers.filter((v) => v.task?.type === 'gather' && v.task.nodeId === node.id).length < 2) return node;
      }
      return world.findNearestResource(this.team, 'food', base.x, base.z, 30, false);
    }
    const camp = world.getCompletedBuildings(this.team, resource === 'wood' ? 'lumbercamp' : 'miningcamp');
    for (const near of camp) {
      const node = world.findNearestResource(this.team, resource, near.x, near.z, 9);
      if (node) return node;
    }
    return world.findNearestResource(this.team, resource, base.x, base.z, 26) ?? world.findNearestResource(this.team, resource, unit.x, unit.z, 45);
  }

  /** Every foundation gets hands: two for a large one. */
  private staffBuildings(): void {
    const sites = this.world.buildings.filter((building) => building.owner === this.team && (!building.complete || building.hp < building.maxHp * 0.6));
    const raided = this.underAttack();
    for (const site of sites) {
      if (site.complete && (raided || this.bank.wood < 60)) continue;
      const want = site.size >= 3 ? 2 : 1;
      const hands = this.villagers.filter((unit) => unit.task?.type === 'build' && unit.task.buildingId === site.id).length;
      if (hands >= want) continue;
      const free = this.villagers
        .filter((unit) => unit.task?.type !== 'build' && unit.carryAmount < 6)
        .sort((a, b) => distanceSq(a.x, a.z, site.x, site.z) + (a.task ? 30 : 0) - distanceSq(b.x, b.z, site.x, site.z) - (b.task ? 30 : 0));
      const helpers = free.slice(0, want - hands).map((unit) => unit.id);
      if (helpers.length) this.world.orderBuild(helpers, site.id);
    }
  }

  private place(kind: BuildingKind, x: number, z: number, radius = 11): boolean {
    if (!this.world.canAfford(this.team, this.world.getBuildCost(kind, this.team))) return false;
    const spot = this.world.findBuildSpot(this.team, kind, clamp(x, 3, GRID_SIZE - 3), clamp(z, 3, GRID_SIZE - 3), radius);
    if (!spot || !this.world.placeBuilding(this.team, kind, spot.tx, spot.tz, [], false)) return false;
    this.buildCooldown = 2.2;
    return true;
  }

  private expand(): void {
    if (this.world.countBuildings(this.team, 'market', true) > 0) this.barter();
    if (this.buildCooldown > 0) return;
    const { world, base, front, bank } = this;
    const count = (kind: BuildingKind) => world.countBuildings(this.team, kind);
    const pending = world.buildings.filter((building) => building.owner === this.team && !building.complete).length;
    if (pending >= 3) return;
    const people = this.villagers.length;
    const room = world.popCap(this.team) - world.population(this.team) - world.queuedPopulation(this.team);
    const houses = world.buildings.some((building) => building.owner === this.team && building.kind === 'house' && !building.complete);
    if (room <= (bank.age === 1 ? 3 : 6) && !houses && world.popCap(this.team) < 100 && this.place('house', base.x - front * 4, base.z + this.rng.range(-6, 6), 12)) return;
    if (people < 6) return;
    const camp = (kind: BuildingKind, resource: ResourceType, limit: number): boolean => {
      if (count(kind) >= limit) return false;
      const node = world.findNearestResource(this.team, resource, base.x, base.z, 26, false);
      if (!node) return false;
      const drop = world.findNearestDropoff(this.team, resource, node.x, node.z);
      if (drop && distance(drop.x, drop.z, node.x, node.z) < 6.5) return false;
      return this.place(kind, node.x, node.z, 4);
    };
    if (camp('lumbercamp', 'wood', 3)) return;
    if (count('barracks') === 0 && people >= 8) {
      this.place('barracks', base.x + front * 5, base.z + 4);
      return;
    }
    if (people >= 8 && camp('miningcamp', 'gold', 2)) return;
    const berries = world.findNearestResource(this.team, 'food', base.x, base.z, 15, false);
    const eaters = Math.ceil(people * 0.42);
    if (!berries && count('farm') < Math.min(9, Math.ceil(eaters / 2))) {
      if (count('mill') === 0 && bank.wood >= 140 && this.place('mill', base.x - front * 3, base.z - 6)) return;
      const mill = world.getCompletedBuildings(this.team, 'mill')[0] ?? base;
      if (this.place('farm', mill.x, mill.z, 8)) return;
    }
    if (bank.age < 2) return;
    if (camp('miningcamp', 'stone', 3)) return;
    if (count('archery') === 0) {
      this.place('archery', base.x + front * 4, base.z - 6);
      return;
    }
    // In the first campaign the Iron Banner has no monument to raise.
    if ((!world.scenarioId || world.civs[this.team] !== 'crown') && count('monument') === 0 && count('house') > 2 && this.army.length > 4 && this.place('monument', base.x - front * 5, base.z + 2)) return;
    if (count('stable') === 0 && this.place('stable', base.x + front * 2, base.z + 8)) return;
    if (count('tower') < this.profile.towers && this.place('tower', base.x + front * 7, base.z + this.rng.range(-5, 5), 5)) return;
    if (count('workshop') === 0 && (this.wave >= 2 || bank.age >= 3) && this.place('workshop', base.x - front * 5, base.z + 7)) return;
    if ((bank.age >= 3 || bank.stone > 600) && count('market') === 0 && this.place('market', base.x - front * 6, base.z - 5)) return;
    if (bank.age >= 3 && bank.wood > 450 && count('barracks') < 2) this.place('barracks', base.x + front * 5, base.z);
    
  }

  /** Turns what piles up into what is missing. */
  private barter(): void {
    const { bank, world } = this;
    for (const resource of ['stone', 'wood', 'food'] as const) if (bank[resource] > (resource === 'stone' ? 450 : 800) && bank.gold < 450) world.trade(this.team, resource, false);
    for (const resource of ['food', 'wood'] as const) if (bank[resource] < 60 && bank.gold > 260) world.trade(this.team, resource, true);
  }

  /** True while saving up for the next Age makes sense. */
  private get nextAgeReady(): boolean {
    const { age } = this.bank;
    if (age === 3 || this.townCenter?.ageResearch) return false;
    if (this.world.countBuildings(this.team, undefined, true) - 1 < AGE_COST[(age + 1) as Age].buildings) return false;
    return age === 1 || (this.world.hasBuilding(this.team, 'barracks') && this.world.hasBuilding(this.team, 'archery'));
  }

  private advance(): void {
    const tc = this.townCenter;
    if (tc && !tc.ageResearch && this.world.canResearchAge(this.team).ok) this.world.researchAge(tc.id);
  }

  private train(): void {
    if (this.trainCooldown > 0) return;
    const { world, bank, profile } = this;
    const army = this.army.length;
    const saving = this.nextAgeReady && !this.underAttack() && army >= (bank.age === 1 ? 4 : 9) * profile.armyCap;
    const cost = AGE_COST[Math.min(3, bank.age + 1) as Age];
    const people = world.getVillagers(this.team).length;
    const target = Math.round((bank.age === 1 ? 16 : bank.age === 2 ? 26 : 32) * profile.villagers);
    const tc = this.townCenter;
    if (tc && tc.queue.length < 2 && people + tc.queue.length < target && bank.food >= (saving && people > 12 ? cost.food + 50 : 50) && world.canTrain(tc.id, 'villager').ok) {
      world.queueUnit(tc.id, 'villager');
      this.trainCooldown = 1.4 * profile.trainDelay;
      return;
    }
    if (people < 9 && !this.underAttack()) return;
    const cap = Math.round((people >= 20 ? 40 : people >= 14 ? 24 : 12) * profile.armyCap);
    if (army >= cap || saving) return;
    const kind = this.pickSoldier();
    const building = world.getCompletedBuildings(this.team).find((candidate) => BUILDING_DEFS[candidate.kind].trains.includes(kind) && candidate.queue.length < 2);
    if (!building || !world.canTrain(building.id, kind).ok) return;
    if (!building.hasRally) world.setRally(building.id, this.base.x + this.front * 7, this.base.z + 0.5);
    world.queueUnit(building.id, kind);
    this.trainCooldown = 1.2 * profile.trainDelay;
  }

  /** A mixed army, leaning towards what beats the soldiers it has met. */
  private pickSoldier(): UnitKind {
    const { world } = this;
    const weights: Record<UnitKind, number> = { villager: 0, militia: 3, spearman: 2, archer: 0, scout: 0, ram: 0 };
    if (world.hasBuilding(this.team, 'archery')) weights.archer = 3;
    if (world.hasBuilding(this.team, 'stable')) weights.scout = 1.6;
    if (world.hasBuilding(this.team, 'workshop') && this.army.filter((unit) => unit.kind === 'ram').length < 2) weights.ram = 1.2;
    const seen = world.getMilitary(this.foe).filter((unit) => distance(unit.x, unit.z, this.base.x, this.base.z) < 26);
    for (const unit of seen) {
      if (unit.kind === 'scout') weights.spearman += 0.5;
      if (unit.kind === 'archer') weights.scout += weights.scout ? 0.5 : 0;
      if (unit.kind === 'spearman') weights.militia += 0.4;
      if (unit.kind === 'militia') weights.archer += weights.archer ? 0.4 : 0;
    }
    for (const [kind, more] of Object.entries(world.civ(this.team).favours) as [UnitKind, number][]) weights[kind] *= more;
    if (this.bank.gold < 40 && !world.civ(this.team).rules.noGold) weights.militia = weights.archer = 0.2;
    let roll = this.rng.next() * Object.values(weights).reduce((sum, value) => sum + value, 0);
    for (const [kind, weight] of Object.entries(weights) as [UnitKind, number][]) if ((roll -= weight) <= 0) return kind;
    return 'militia';
  }

  private research(): void {
    if (this.researchClock < this.profile.research) return;
    this.researchClock = 0;
    if (this.nextAgeReady && this.bank.food < 900) return;
    for (const tech of TECH_ORDER) {
      const def = TECH_DEFS[tech];
      if (this.world.hasTech(this.team, tech) || def.age > this.bank.age || !this.world.canAfford(this.team, this.world.getTechCost(tech, this.team))) continue;
      const building = this.world.getCompletedBuildings(this.team, def.building[0]).find((candidate) => !candidate.research);
      if (building && this.world.researchTech(building.id, tech)) return;
    }
  }

  // ─────────────── war ───────────────

  private underAttack(): boolean {
    const attack = this.world.getRecentAttackOn(this.team);
    return !!attack && this.world.time - attack.at < 12 && distance(attack.x, attack.z, this.base.x, this.base.z) < 20;
  }

  private defend(): void {
    const { world } = this;
    const attack = world.getRecentAttackOn(this.team);
    if (!this.underAttack() || !attack) {
      if (world.time - this.lastShelterAt > 25)
        for (const shelter of world.getCompletedBuildings(this.team)) if (shelter.garrison.length) world.ungarrison(shelter.id);
      return;
    }
    if (world.time - this.lastDefenceAt > 5) {
      this.lastDefenceAt = world.time;
      const home = this.army.filter((unit) => unit.kind !== 'ram' && !this.squad.includes(unit.id) && !this.guarding(unit.id) && unit.phase !== 'attack');
      if (home.length) world.orderMove(home.map((unit) => unit.id), attack.x, attack.z, true);
    }
    const tc = this.townCenter;
    const raiders = world.getMilitary(this.foe).filter((unit) => distance(unit.x, unit.z, attack.x, attack.z) < 9).length;
    if (!tc || raiders < 3 || tc.garrison.length > 6 || world.time - this.lastShelterAt < 12) return;
    this.lastShelterAt = world.time;
    const near = this.villagers.filter((unit) => distance(unit.x, unit.z, attack.x, attack.z) < 6 && distance(unit.x, unit.z, tc.x, tc.z) < 13).slice(0, 7);
    if (near.length) world.orderGarrison(near.map((unit) => unit.id), tc.id);
  }

  private attack(): void {
    const { world, profile } = this;
    this.squad = this.squad.filter((id) => world.isUnitAlive(world.getUnit(id)));
    if (this.squad.length) {
      const units = this.squad.map((id) => world.getUnit(id)!);
      const x = units.reduce((sum, unit) => sum + unit.x, 0) / units.length;
      const z = units.reduce((sum, unit) => sum + unit.z, 0) / units.length;
      const foes = world.getMilitary(this.foe).filter((unit) => distance(unit.x, unit.z, x, z) < 10).length;
      if (profile.retreats && units.length < this.squadSize * 0.35 && foes > units.length * 1.3) {
        world.orderMove(this.squad, this.base.x + this.front * 6, this.base.z);
        this.squad = [];
      } else {
        // Whoever has run out of things to do goes on, without waiting for the rest.
        const idle = units.filter((unit) => !unit.task && unit.phase === 'idle');
        if (idle.length === units.length || (idle.length && world.time - this.lastNudgeAt > 12)) {
          this.lastNudgeAt = world.time;
          this.march(idle.map((unit) => unit.id));
        }
      }
    }
    if (world.time < world.aiGrace || this.underAttack()) return;
    const size = Math.max(3, Math.round(WAVES[Math.min(this.wave, WAVES.length - 1)]! * profile.waveSize));
    if (world.time < (200 + this.wave * 40) * profile.waveDelay || world.time - this.lastWaveAt < Math.max(70, 120 - this.wave * 6) * profile.waveDelay) return;
    // Those at home, and those who chased somebody off and stand idle where the chase ended.
    const ready = this.army.filter((unit) => !this.squad.includes(unit.id) && !this.guarding(unit.id) && ((!unit.task && unit.phase === 'idle') || distance(unit.x, unit.z, this.base.x, this.base.z) < 16));
    if (ready.length < size) return;
    const group = ready.slice(0, size + 4).map((unit) => unit.id);
    this.squad.push(...group);
    this.squadSize = this.squad.length;
    this.march(group);
    this.wave++;
    this.lastWaveAt = world.time;
    if (this.team === 0) return;
    world.alert(this.wave === 1 ? 'sim.wave1' : 'sim.wave', 'warn', { side: `$${world.sideLabel(1)}` });
    world.events.push({ type: 'sfx', name: 'horn', volume: 0.45 });
  }

  private guarding(id: number): boolean {
    return this.guards.some((group) => group.includes(id));
  }

  /** A few soldiers to each place in the middle, nearest first; many more where the enemy is about to win by holding them. */
  private holdSites(): void {
    const { world, profile, team, base } = this;
    const { sites } = world;
    if (!sites.length || world.time < profile.sites || world.time - this.lastPatrolAt < 4) return;
    this.lastPatrolAt = world.time;
    const army = this.army.filter((unit) => unit.kind !== 'ram' && !this.squad.includes(unit.id));
    const alive = new Set(army.map((unit) => unit.id));
    const near = (unit: Unit, i: number) => distance(unit.x, unit.z, sites[i]!.x, sites[i]!.z) < SITE_REACH;
    this.guards = sites.map((_, i) => (this.guards[i] ?? []).filter((id) => alive.has(id)));
    // After a saved match is resumed, whoever stands there is on guard there.
    for (const unit of army) sites.forEach((_, i) => !this.guarding(unit.id) && !unit.task && near(unit, i) && this.guards[i]!.push(unit.id));
    const losing = !!world.dominion && world.dominion.owner !== team;
    if (this.underAttack() && !losing) return;
    const order = sites.map((_, i) => i).sort((a, b) => distance(sites[a]!.x, sites[a]!.z, base.x, base.z) - distance(sites[b]!.x, sites[b]!.z, base.x, base.z));
    const limit = losing ? sites.length : army.length < 6 ? 0 : world.difficulty === 'easy' && team === 1 ? 1 : army.length < 12 ? 1 : army.length < 18 ? 2 : 3;
    let taken = 0;
    for (const i of order) {
      const group = this.guards[i]!;
      const site = sites[i]!;
      if (taken++ >= limit) continue;
      const foes = world.getMilitary(this.foe).filter((unit) => near(unit, i)).length;
      const want = losing && taken === 1 ? Math.max(8, foes + 4) : site.holder === team ? 2 : Math.max(3, Math.min(9, foes + 2));
      if (group.length < want) {
        const free = army.filter((unit) => !this.guarding(unit.id) && unit.phase !== 'attack' && distance(unit.x, unit.z, base.x, base.z) < 20);
        // Never half a detachment: too few would only die one after the other.
        if (group.length + free.length >= want) group.push(...free.slice(0, want - group.length).map((unit) => unit.id));
      }
      const idle = group.filter((id) => {
        const unit = world.getUnit(id)!;
        return !near(unit, i) && unit.phase === 'idle' && !unit.task;
      });
      if (idle.length) world.orderMove(idle, site.x + this.front * -1.8, site.z + 1.6, true);
    }
  }

  /** The power of its people, where it does most good. */
  private usePower(): void {
    const { world, team, profile } = this;
    if (world.powerWait(team) > 0) {
      this.readySince = -1;
      return;
    }
    if (this.readySince < 0) this.readySince = world.time;
    if (world.time - this.readySince < profile.power) return;
    const power = world.power(team);
    if (power.use === 'work') {
      const busy = power.build ? world.buildings.some((b) => b.owner === team && (!b.complete || b.hp < b.maxHp * 0.6)) : world.queuedPopulation(team) > 1;
      if (busy) world.usePower(team, this.base.x, this.base.z);
      return;
    }
    const mine = this.army;
    const count = (all: Unit[], at: Unit, reach: number) => all.reduce((n, unit) => n + (distance(unit.x, unit.z, at.x, at.z) <= reach ? 1 : 0), 0);
    let best = 0;
    let where: Unit | null = null;
    const weigh = (at: Unit, value: number) => {
      if (value > best) [best, where] = [value, at];
    };
    if (power.use === 'mend') {
      for (const at of mine) weigh(at, mine.reduce((sum, unit) => sum + (distance(unit.x, unit.z, at.x, at.z) <= power.reach ? Math.min(power.heal!, unit.maxHp - unit.hp) : 0), 0));
      if (where && best >= power.heal! * 2.5) world.usePower(team, (where as Unit).x, (where as Unit).z);
      return;
    }
    const foes = world.getMilitary(this.foe).filter((unit) => !unit.garrisonedIn);
    const fighting = mine.filter((unit) => unit.phase === 'attack' || world.time - unit.lastDamageAt < 3);
    if (power.raise) {
      for (const at of world.units) if (at.phase === 'dead' && at.kind !== 'villager' && at.kind !== 'ram') weigh(at, count(world.units.filter((unit) => unit.phase === 'dead' && unit.kind !== 'villager' && unit.kind !== 'ram'), at, power.reach));
      if (where && best >= 3 && fighting.some((unit) => distance(unit.x, unit.z, where!.x, where!.z) < 9)) world.usePower(team, (where as Unit).x, (where as Unit).z);
      return;
    }
    const hostile = !power.boon && !power.call;
    if (hostile) {
      for (const at of foes) if (fighting.some((unit) => distance(unit.x, unit.z, at.x, at.z) < 8)) weigh(at, count(foes, at, power.reach));
    } else for (const at of fighting) if (count(foes, at, 9) >= 3) weigh(at, count(mine, at, power.reach));
    if (where && best >= 3) world.usePower(team, (where as Unit).x, (where as Unit).z);
  }

  /** Towards the nearest part of the enemy settlement; the keep once the rest has fallen. */
  private march(ids: number[]): void {
    const { world } = this;
    const targets = world.buildings.filter((building) => building.owner === this.foe && building.kind !== 'wall' && building.kind !== 'farm');
    const value = (building: Building) => distance(building.x, building.z, this.base.x, this.base.z) - (building.kind === 'towncenter' ? 6 : 0) + (building.kind === 'tower' ? 4 : 0);
    const target = targets.sort((a, b) => value(a) - value(b))[0] ?? world.getUnits(this.foe)[0];
    if (!target) return;
    for (const id of ids) world.getUnit(id)!.stance = 'aggressive';
    world.orderMove(ids, clamp(target.x + this.front * -2, 1, GRID_SIZE - 1), target.z + this.rng.range(-1.5, 1.5), true);
  }

  /** Compact state for the debug overlay. */
  describe(): string {
    return `age ${this.bank.age} · ${this.villagers.length} villagers · ${this.army.length} soldiers · wave ${this.wave + 1} · pop ${this.world.population(this.team)}/${this.world.popCap(this.team)}`;
  }
}
