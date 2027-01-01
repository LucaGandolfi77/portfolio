import {
  AGE_COST,
  AGE_RESEARCH_TIME,
  BUILDING_DEFS,
  CARRY_CAPACITY,
  FOG_RATE,
  FOG_RADIUS,
  GRID_SIZE,
  MAX_QUEUE,
  POP_CAP_HARD,
  SAVE_VERSION,
  START_RESOURCES,
  TECH_DEFS,
  UNIT_DEFS,
} from '../core/config';
import { ATTACK_CLIPS, DROP_CLIP, GATHER_CLIP, RIG_OF, SHOT_HEIGHT, WORK_DISTANCE, clipTime } from '../core/actions';
import { type MapSize, generateMap, groundHeight, parseMapSize, parseMapType } from '../core/map';
import { Rng, angleTo, canAfford, clamp, distance, distanceSq, normalize, payCost, shortestAngle, turnTowards } from '../core/math';
import { SpatialHash } from '../core/spatialHash';
import type {
  ActionKind,
  Age,
  Building,
  BuildingKind,
  Cost,
  FxName,
  GameEvent,
  MapType,
  MatchSummary,
  Owner,
  PerSide,
  PlayerEconomy,
  PlayerStats,
  Projectile,
  QueueItem,
  ResourceNode,
  ResourceType,
  Rubble,
  SkirmishMap,
  Stance,
  TechId,
  Unit,
  UnitKind,
  UnitTask,
  Vec2,
} from '../core/types';
import { OWNERS, emptyStats, perSide } from '../core/types';
import { CIVS, type CivDef, type CivId, type MonumentPower, parseCiv } from '../core/civs';
import { type Boon, FIRST_USE, MISSION_FIRST_USE, POWERS, type Power } from '../core/powers';
import { SITE_CLEARING, SITE_GIFTS, SITE_REACH, SITE_YARD, type Site, dominionLasts, findSites, LONG_WAR } from '../core/sites';
import { type Weather, weatherOf } from '../core/weather';
import { AIController } from '../ai/AIController';
import { type CheatId, type DeedId, parseCheats } from '../core/cheats';
import { AI_PROFILES, type AIDifficulty, type Temper, parseDifficulty, parseTemper } from '../core/difficulty';
import type { PathingService } from './pathing';

const TOWN_CENTER = 'towncenter';
/** Resource units per second of work, before the walk to the drop-off. */
const GATHER_RATE = 2.6;
const FARM_REPLANT: Cost = { wood: 40 };
/** Seconds from one blow to the next. */
const ATTACK_PERIOD: Record<UnitKind, number> = { villager: 2, militia: 1.7, spearman: 1.8, archer: 2.3, scout: 1.75, ram: 3.4 };
export const GARRISON: Partial<Record<BuildingKind, number>> = { towncenter: 14, tower: 5 };
/** What walkBlocked holds: 0 free, 1 solid, 2 to 5 a gate of side 0 to 3, 9 a deposit (round, so one can stand beside it). */
const SOLID = 1;
const GATE = 2;
const NODE = 9;
const NODE_CORE = 0.36;

/** Seconds a side can go on without a Great Hall. */
export const HALL_GRACE = 90;

export interface WorldSave {
  /** 1: releases up to 0.2 (classic map only). */
  version: 1 | 2;
  seed: number;
  mapType?: MapType;
  time: number;
  nextUnit: number;
  nextBuilding: number;
  nextProjectile: number;
  nextRubble: number;
  economies: Array<{
    food: number;
    wood: number;
    gold: number;
    stone: number;
    age: Age;
    techs: TechId[];
  }>;
  stats: PlayerStats[];
  units: Array<{
    id: number;
    owner: Owner;
    kind: UnitKind;
    x: number;
    z: number;
    facing: number;
    hp: number;
    maxHp: number;
    stance: Stance;
    task: UnitTask | null;
    phase: Unit['phase'];
    carrying: ResourceType | null;
    carryAmount: number;
    garrisonedIn: number;
    homeX: number;
    homeZ: number;
    spared?: boolean;
    boonUntil?: number;
    holdUntil?: number;
    dozes?: boolean;
    leavesAt?: number;
  }>;
  buildings: Array<{
    id: number;
    owner: Owner;
    kind: BuildingKind;
    tx: number;
    tz: number;
    hp: number;
    progress: number;
    complete: boolean;
    queue: QueueItem[];
    research: Building['research'];
    ageResearch: Building['ageResearch'];
    rallyX: number;
    rallyZ: number;
    hasRally: boolean;
    farmAmount: number;
    garrison: number[];
  }>;
  nodes: Array<{ id: number; amount: number; depleted: boolean }>;
  explored?: number[];
  /** Player control groups (slot 1 = index 0). Optional: older saves lack it. */
  controlGroups?: number[][];
  /** AI difficulty. Optional: older saves play on 'normal'. */
  difficulty?: AIDifficulty;
  /** A cheat was used at some point of this match, and those still on. Absent in honest matches. */
  cheated?: boolean;
  cheats?: CheatId[];
  /** Level chosen for the mission in progress; absent when it is the mission's own. */
  missionLevel?: AIDifficulty;
  /** Mission in progress (optional). */
  scenarioId?: string;
  aiGrace?: number;
  /** Sticky objective flags of the active mission (optional). */
  scenarioMet?: boolean[];
  /** Peoples of the sides. Optional: before 0.4 everybody was human. */
  civs?: CivId[];
  /** Before 0.7 every land was 64 tiles wide with two sides, and every rival marched. */
  size?: number;
  players?: number;
  tempers?: Temper[];
  fallen?: Owner[];
  /** Powers: when each side can use its own again. Optional: absent before 0.6 and where there are none. */
  powers?: number[];
  clouds?: Cloud[];
  powersUsed?: number;
  weather?: Weather;
  sites?: Array<Pick<Site, 'holder' | 'sway'> & { by?: Owner }>;
  /** Since when one side has held every site. */
  dominion?: { owner: Owner; since: number } | null;
}

/** Something that hangs over a place for a while: steam, spores. */
export interface Cloud {
  owner: Owner;
  x: number;
  z: number;
  until: number;
}

function scaled(cost: Cost, by: number): Cost {
  if (by === 1) return cloneCost(cost);
  return Object.fromEntries(Object.entries(cost).map(([key, value]) => [key, Math.round((value * by) / 5) * 5]));
}

function cloneCost(cost: Cost): Cost {
  return { ...cost };
}

export class World {
  readonly map: SkirmishMap;
  /** Tiles along each edge of the land. */
  readonly size: number;
  readonly pathing: PathingService;
  readonly units: Unit[] = [];
  readonly buildings: Building[] = [];
  readonly projectiles: Projectile[] = [];
  readonly rubble: Rubble[] = [];
  readonly nodes = new Map<number, ResourceNode>();
  /** The sides that began the match, and those that have been beaten since. */
  readonly sides: readonly Owner[];
  readonly fallen = new Set<Owner>();
  private readonly falling: Owner[] = [];
  /** When the player last struck somebody: the music follows. */
  lastStrikeAt = -99;
  readonly economies: PerSide<PlayerEconomy>;
  readonly stats: PerSide<PlayerStats>;
  readonly events: GameEvent[] = [];
  readonly fogState: Uint8Array;
  readonly explored: Uint8Array;
  readonly walkBlocked: Uint8Array;
  readonly unitById = new Map<number, Unit>();
  readonly buildingById = new Map<number, Building>();
  private readonly footprint = new Map<number, Building>();
  private readonly nodeTiles = new Map<number, number>();

  time = 0;
  tick = 0;
  fogVersion = 0;
  fogDirty = true;
  pathSyncVersion = 0;
  gameOver = false;
  winner: Owner | null = null;
  /** When each side was left without a Great Hall: it has a little time to raise another. */
  readonly hallLostAt: PerSide<number | undefined> = [undefined, undefined, undefined, undefined];
  gameOverReason: MatchSummary['reason'] = 'conquest';
  summary: MatchSummary | null = null;

  private readonly unitHash = new SpatialHash<Unit>(2.1);
  private readonly nodeHash = new SpatialHash<ResourceNode>(4);
  /** Deposits each villager found out of reach. */
  private readonly banned = new Map<number, Set<number>>();
  private readonly rng: Rng;
  private minds: AIController[] = [];
  /** Tiles whose height changed since the picture last looked. */
  readonly levelled: number[] = [];
  readonly market = perSide(() => ({ food: 0, wood: 0, stone: 0 }));
  private gridDirty = true;
  private nodesDirty = true;
  private fogClock = 0;
  private nextUnit = 1;
  private nextBuilding = 1;
  private nextProjectile = 1;
  private nextRubble = 1;
  private lastAttackAlert = -99;
  private readonly lastAttackedAt: PerSide<number> = [-99, -99, -99, -99];
  private readonly lastAttacker: PerSide<Vec2> = perSide(() => ({ x: 0, z: 0 }));

  difficulty: AIDifficulty;
  /** Seconds before the AI may launch attack waves (used by tutorial / missions). */
  aiGrace: number;
  /** Id of the campaign mission being played, if any (persisted in the save). */
  scenarioId: string | null;
  readonly civs: PerSide<CivId>;
  /** How each side fights when nobody plays it by hand. */
  readonly tempers: PerSide<Temper>;
  /** Powers of the monuments that stand, brought up to date every second. */
  private readonly powers: PerSide<MonumentPower> = [{}, {}, {}, {}];
  /** When each side can use its power again; `null` where there are no powers (the lesson, matches begun before 0.6). */
  powerAt: PerSide<number> | null = null;
  /** How many times the player has used theirs. */
  powersUsed = 0;
  weather: Weather = 'clear';
  readonly clouds: Cloud[] = [];
  /** Places to hold; none in missions. */
  readonly sites: Site[] = [];
  dominion: { owner: Owner; since: number } | null = null;
  /** Cheats switched on now, and whether any was ever used: that never goes back. */
  readonly cheats = new Set<CheatId>();
  cheated = false;

  constructor(
    seed: number,
    pathing: PathingService,
    options: { difficulty?: AIDifficulty; aiGrace?: number; scenarioId?: string | null; mapType?: MapType; wealth?: number; civs?: readonly CivId[]; tempers?: readonly (Temper | undefined)[]; size?: MapSize; players?: number; powers?: boolean; sites?: boolean } = {},
  ) {
    const size = parseMapSize(options.size);
    // The first lands have room for two only.
    const players = size === GRID_SIZE ? 2 : clamp(Math.round(options.players ?? 2), 2, 4);
    this.sides = OWNERS.slice(0, players);
    this.civs = perSide((owner) => options.civs?.[owner] ?? 'crown');
    // One for each side in play and no more.
    (this.civs as CivId[]).length = players;
    this.tempers = perSide((owner) => parseTemper(options.tempers?.[owner]));
    this.pathing = pathing;
    this.difficulty = parseDifficulty(options.difficulty);
    this.aiGrace = typeof options.aiGrace === 'number' && options.aiGrace > 0 ? options.aiGrace : 0;
    this.scenarioId = options.scenarioId ?? null;
    this.map = generateMap(seed, options.mapType ?? 'classic', size, players);
    this.size = this.map.size;
    this.rng = new Rng(seed ^ 0x51ed270b);
    this.walkBlocked = new Uint8Array(this.size * this.size);
    this.fogState = new Uint8Array(this.size * this.size);
    this.explored = new Uint8Array(this.size * this.size);
    this.economies = perSide(() => this.makeEconomy());
    this.stats = perSide(emptyStats);
    for (const economy of this.economies) for (const key of ['food', 'wood', 'gold', 'stone'] as const) economy[key] *= options.wealth ?? 1;
    this.weather = weatherOf(options.scenarioId, seed);
    if (options.powers) this.powerAt = perSide((owner) => (owner && options.scenarioId ? MISSION_FIRST_USE : FIRST_USE));
    if (options.sites) this.layOutSites();
    for (const node of this.map.nodes) this.nodes.set(node.id, { ...node });
    this.spawnInitialWorld();
    this.rebuildWalkGrid();
    this.syncGrid();
    this.wakeRivals();
    this.rebuildNodeHash();
    this.updateFog(true);
  }

  get seed(): number {
    return this.map.seed;
  }

  /** The mind of the first rival. */
  get aiController(): AIController {
    return this.minds[0]!;
  }

  mindOf(owner: Owner): AIController | undefined {
    return this.minds.find((mind) => mind.team === owner);
  }

  private wakeRivals(): void {
    this.minds = this.sides.filter((owner) => owner && !this.fallen.has(owner)).map((owner) => new AIController(this, owner));
  }

  /** Sides still in the match. */
  get standing(): Owner[] {
    return this.sides.filter((owner) => !this.fallen.has(owner));
  }

  /** Living soldiers of everybody else. */
  getHostiles(owner: Owner): Unit[] {
    return this.units.filter((unit) => unit.owner !== owner && unit.kind !== 'villager' && this.isUnitAlive(unit));
  }

  civ(owner: Owner): CivDef {
    return CIVS[this.civs[owner]];
  }

  /** Dictionary key of the name of a side. */
  sideLabel(owner: Owner): string {
    // Two sides of the same people are told apart by the colour of their banners.
    const twins = this.sides.length > 2 && this.sides.some((other) => other !== owner && this.civs[other] === this.civs[owner]);
    return twins && owner ? `side.of.${owner}` : this.civs[owner] === 'crown' ? `side.${owner}` : `civ.${this.civs[owner]}`;
  }

  /** Tests and staged scenes: the others stand still. */
  silenceAi(): void {
    this.minds = [];
  }

  private makeEconomy(): PlayerEconomy {
    return {
      food: START_RESOURCES.food,
      wood: START_RESOURCES.wood,
      gold: START_RESOURCES.gold,
      stone: START_RESOURCES.stone,
      age: 1,
      techs: new Set<TechId>(),
    };
  }

  private spawnInitialWorld(): void {
    for (const owner of this.sides) this.createBuilding(owner, TOWN_CENTER, this.map.halls[owner]!.tx, this.map.halls[owner]!.tz, true);

    this.rebuildWalkGrid();
    const spawns: Array<{ kind: UnitKind; x: number; z: number }> = [
      { kind: 'villager', x: 7.4, z: 30.7 },
      { kind: 'villager', x: 7.2, z: 33.3 },
      { kind: 'villager', x: 13.1, z: 30.2 },
      { kind: 'scout', x: 13.2, z: 34.1 },
    ];
    for (const spawn of spawns)
      for (const owner of this.sides) {
        const at = this.findOpenSpawn(...(this.size === GRID_SIZE ? this.mirrored(owner, spawn.x, spawn.z) : this.turned(owner, spawn.x - 10, spawn.z - 32)));
        this.createUnit(owner, spawn.kind, at.x, at.z);
      }
  }

  private mirrored(owner: Owner, x: number, z: number): [number, number] {
    return owner ? [this.size - x, this.map.type === 'classic' ? z : this.size - z] : [x, z];
  }

  /** `ahead` tiles from the hall towards the middle of the land and `aside` to its right. */
  private turned(owner: Owner, ahead: number, aside: number): [number, number] {
    const { x, z } = this.map.starts[owner]!;
    const f = this.front(owner);
    return [x + f.x * ahead - f.z * aside, z + f.z * ahead + f.x * aside];
  }

  /** Direction from the hall of a side towards the others. */
  front(owner: Owner): Vec2 {
    if (this.size === GRID_SIZE) return { x: owner ? -1 : 1, z: 0 };
    const { x, z } = this.map.starts[owner]!;
    return normalize(this.size / 2 - x, this.size / 2 - z);
  }

  private findOpenSpawn(x: number, z: number): Vec2 {
    if (this.standable(x, z, 0.24)) return { x, z };
    for (let radius = 0.5; radius < 9; radius += 0.5) {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const px = x + Math.cos(angle) * radius;
        const pz = z + Math.sin(angle) * radius;
        if (this.standable(px, pz, 0.24)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  createBuilding(
    owner: Owner,
    kind: BuildingKind,
    tx: number,
    tz: number,
    complete: boolean,
    progress = complete ? 1 : 0.02,
  ): Building {
    const def = BUILDING_DEFS[kind];
    const id = this.nextBuilding++;
    const x = tx + def.size / 2;
    const z = tz + def.size / 2;
    const maxHp = this.buildingMaxHp(owner, kind);
    const building: Building = {
      id,
      owner,
      kind,
      tx,
      tz,
      x,
      z,
      size: def.size,
      hp: complete ? maxHp : maxHp * 0.06,
      maxHp,
      progress,
      complete,
      queue: [],
      research: null,
      ageResearch: null,
      rallyX: x,
      rallyZ: z + def.size / 2 + 1.2,
      hasRally: false,
      attackCooldown: 1,
      lastDamageAt: -99,
      solid: complete,
      doorAt: -99,
      farmAmount: kind === 'farm' ? this.farmYield(owner) : 0,
      farmMax: kind === 'farm' ? this.farmYield(owner) : 0,
      destroyedAt: -1,
      garrison: [],
    };
    this.buildings.push(building);
    this.buildingById.set(id, building);
    if (complete && kind === 'farm') this.registerFarmNode(building);
    this.stamp(building);
    this.levelGround(building);
    this.markGridDirty();
    return building;
  }

  /** Builders flatten the site, with a gentle step all around. */
  private levelGround(building: Building): void {
    if (building.kind === 'wall' || building.kind === 'gate') return;
    const { heights, terrain } = this.map;
    let sum = 0;
    for (let z = building.tz; z < building.tz + building.size; z++) for (let x = building.tx; x < building.tx + building.size; x++) sum += heights[z * this.size + x]!;
    const level = sum / (building.size * building.size);
    for (let z = building.tz - 1; z <= building.tz + building.size; z++)
      for (let x = building.tx - 1; x <= building.tx + building.size; x++) {
        if (x < 0 || z < 0 || x >= this.size || z >= this.size) continue;
        const i = z * this.size + x;
        const edge = x < building.tx || z < building.tz || x >= building.tx + building.size || z >= building.tz + building.size;
        if (edge && (terrain[i]! > 2 || this.footprint.has(i) || Math.abs(heights[i]! - level) > 1.2)) continue;
        heights[i] = edge ? heights[i]! + (level - heights[i]!) * 0.7 : level;
        this.levelled.push(i);
      }
  }

  buildingMaxHp(owner: Owner, kind: BuildingKind): number {
    return BUILDING_DEFS[kind].hp * (this.civ(owner).rules.buildingHp ?? 1) * (this.hasTech(owner, 'masonry') ? 1.25 : 1);
  }

  createUnit(owner: Owner, kind: UnitKind, x: number, z: number, countStats = false): Unit {
    const maxHp = this.getUnitMaxHp(owner, kind);
    const id = this.nextUnit++;
    const front = this.front(owner);
    const facing = Math.atan2(front.x, front.z);
    const unit: Unit = {
      id, owner, kind, x, z, prevX: x, prevZ: z, facing, prevFacing: facing, speed: 0, travel: 0,
      hp: maxHp, maxHp, radius: UNIT_DEFS[kind].radius,
      task: null, phase: 'idle', path: [], pathIndex: 0, pathToken: 0, pathPending: false, pathCooldown: 0, pathGoalX: 0, pathGoalZ: 0, stuck: 0,
      stance: 'aggressive', attackCooldown: this.rng.range(0, 0.4),
      act: '', actKind: null, actAt: 0, actHitAt: 0, actEnd: 0, actDone: false, actTarget: 0, actCount: id,
      spotX: 0, spotZ: 0, spotFor: 0, carrying: null, carryAmount: 0, buildTargetId: 0, autoTargetId: 0, autoTargetType: null,
      lastDamageAt: -99, hurtFrom: 0, diedAt: -1, deathTimer: 0, garrisonedIn: 0, homeX: x, homeZ: z, retargetTimer: this.rng.range(0, 0.4), slowUntil: 0, spared: false,
      boonUntil: 0, holdUntil: 0, dozes: false, fleeUntil: 0, fleeX: 0, fleeZ: 0, leavesAt: 0,
    };
    this.units.push(unit);
    this.unitById.set(id, unit);
    if (countStats) this.stats[owner].unitsTrained++;
    return unit;
  }

  private ageHpBonus(age: Age, kind: UnitKind): number {
    if (age < 2) return 0;
    if (kind === 'militia') return age >= 3 ? 15 : 8;
    if (kind === 'scout') return age >= 3 ? 28 : 8;
    if (kind === 'spearman') return age >= 3 ? 12 : 0;
    if (kind === 'archer') return age >= 3 ? 8 : 0;
    return 0;
  }

  getUnit(id: number): Unit | undefined {
    return this.unitById.get(id);
  }

  getBuilding(id: number): Building | undefined {
    return this.buildingById.get(id);
  }

  isUnitAlive(unit: Unit | undefined): unit is Unit {
    return !!unit && unit.phase !== 'dead' && unit.hp > 0;
  }

  isBuildingAlive(building: Building | undefined): building is Building {
    return !!building && building.destroyedAt < 0;
  }

  /** Dictionary key of the name: soldiers are renamed as the Ages pass. */
  unitLabel(kind: UnitKind, owner: Owner = 0): string {
    if (this.civs[owner] !== 'crown') return `u.${this.civs[owner]}.${kind}`;
    const age = this.economies[owner].age;
    return kind === 'villager' || kind === 'ram' || age === 1 ? `u.${kind}` : `u.${kind}.${age}`;
  }

  buildingLabel(kind: BuildingKind, owner: Owner = 0): string {
    return kind === 'monument' ? `mon.${this.civs[owner]}` : `b.${kind}`;
  }

  /** Dictionary key of what a building is for. */
  buildingAbout(kind: BuildingKind, owner: Owner = 0): string {
    return kind === 'monument' ? `mond.${this.civs[owner]}` : `bd.${kind}`;
  }

  getBank(owner: Owner): PlayerEconomy {
    return this.economies[owner];
  }

  canAfford(owner: Owner, cost: Cost): boolean {
    return canAfford(this.economies[owner] as unknown as Record<ResourceType, number>, cost);
  }

  spend(owner: Owner, cost: Cost): boolean {
    if (!this.canAfford(owner, cost)) return false;
    payCost(this.economies[owner] as unknown as Record<ResourceType, number>, cost);
    return true;
  }

  refund(owner: Owner, cost: Cost, ratio = 1): void {
    const bank = this.economies[owner];
    for (const [key, value] of Object.entries(cost) as [ResourceType, number][]) {
      bank[key] += value * ratio;
    }
  }

  addResource(owner: Owner, resource: ResourceType, amount: number): void {
    this.economies[owner][resource] += amount;
    this.stats[owner].gathered[resource] += amount;
  }

  population(owner: Owner): number {
    let count = 0;
    for (const unit of this.units) {
      if (unit.owner === owner && unit.phase !== 'dead' && !unit.leavesAt) count += UNIT_DEFS[unit.kind].pop;
    }
    return count;
  }

  popCap(owner: Owner): number {
    let cap = 0;
    for (const building of this.buildings) {
      if (building.owner === owner && building.complete && building.destroyedAt < 0) {
        cap += BUILDING_DEFS[building.kind].popProvided + (building.kind === 'house' ? (this.civ(owner).rules.houseRoom ?? 0) : building.kind === 'monument' ? (this.civ(owner).monument.room ?? 0) : 0);
      }
    }
    return Math.min(POP_CAP_HARD, cap);
  }

  queuedPopulation(owner: Owner): number {
    let count = 0;
    for (const building of this.buildings) {
      if (building.owner !== owner) continue;
      for (const item of building.queue) count += UNIT_DEFS[item.unit].pop;
    }
    return count;
  }

  countBuildings(owner: Owner, kind?: BuildingKind, completeOnly = false): number {
    let count = 0;
    for (const building of this.buildings) {
      if (building.owner !== owner || building.destroyedAt >= 0) continue;
      if (kind && building.kind !== kind) continue;
      if (completeOnly && !building.complete) continue;
      count++;
    }
    return count;
  }

  hasBuilding(owner: Owner, kind: BuildingKind): boolean {
    return this.countBuildings(owner, kind, true) > 0;
  }

  getVillagers(owner: Owner): Unit[] {
    return this.units.filter((unit) => unit.owner === owner && unit.kind === 'villager' && this.isUnitAlive(unit));
  }

  getMilitary(owner: Owner): Unit[] {
    return this.units.filter(
      (unit) => unit.owner === owner && unit.kind !== 'villager' && this.isUnitAlive(unit),
    );
  }

  getUnits(owner: Owner): Unit[] {
    return this.units.filter((unit) => unit.owner === owner && this.isUnitAlive(unit));
  }

  getIdleVillagers(owner: Owner): Unit[] {
    return this.getVillagers(owner).filter((unit) => unit.phase === 'idle' || !unit.task);
  }

  getCompletedBuildings(owner: Owner, kind?: BuildingKind): Building[] {
    return this.buildings.filter(
      (building) =>
        building.owner === owner &&
        building.complete &&
        building.destroyedAt < 0 &&
        (!kind || building.kind === kind),
    );
  }

  hasTech(owner: Owner, tech: TechId): boolean {
    return this.economies[owner].techs.has(tech);
  }

  getUnitAttack(owner: Owner, kind: UnitKind): number {
    const { rules } = this.civ(owner);
    let attack = UNIT_DEFS[kind].attack;
    if (kind === 'villager') return attack * (rules.villagerAttack ?? 1);
    if (kind === 'ram') return attack;
    if (kind === 'archer') attack += (this.hasTech(owner, 'fletching') ? 1 : 0) + (this.hasTech(owner, 'bodkin') ? 2 : 0);
    else if (this.hasTech(owner, 'forging')) attack += 1;
    return (attack + (this.economies[owner].age >= 3 ? 1 : 0) + (this.powers[owner].attack ?? 0)) * (rules.attack ?? 1);
  }

  getUnitArmor(owner: Owner, kind: UnitKind): number {
    let armor = UNIT_DEFS[kind].armor;
    if (kind === 'villager' || kind === 'ram') return armor;
    if (kind !== 'archer') armor += (this.hasTech(owner, 'scalemail') ? 1 : 0) + (this.hasTech(owner, 'plate') ? 2 : 0);
    if (kind === 'spearman' && this.hasTech(owner, 'bracing')) armor += 1;
    if (this.economies[owner].age >= 3 && (kind === 'militia' || kind === 'scout')) armor += 1;
    return armor + (this.civ(owner).rules.armor ?? 0) + (this.powers[owner].armor ?? 0);
  }

  getUnitRange(owner: Owner, kind: UnitKind): number {
    return UNIT_DEFS[kind].range + (kind === 'archer' ? (this.hasTech(owner, 'fletching') ? 0.5 : 0) + (this.civ(owner).rules.archerRange ?? 0) : 0);
  }

  getUnitMaxHp(owner: Owner, kind: UnitKind): number {
    const { rules } = this.civ(owner);
    const hp =
      UNIT_DEFS[kind].hp +
      (kind === 'villager' && this.hasTech(owner, 'loom') ? 15 : 0) +
      (kind === 'scout' && this.hasTech(owner, 'husbandry') ? 15 : 0) +
      this.ageHpBonus(this.economies[owner].age, kind);
    return Math.round(hp * (kind === 'villager' ? (rules.villagerHp ?? 1) : kind === 'ram' ? 1 : (rules.soldierHp ?? 1)));
  }

  getUnitSpeed(unit: Unit): number {
    const { rules } = this.civ(unit.owner);
    let speed = UNIT_DEFS[unit.kind].speed * (unit.kind === 'ram' ? 1 : unit.kind === 'scout' ? (rules.ride ?? 1) : unit.kind === 'villager' ? (1 + (rules.walk ?? 1)) / 2 : (rules.walk ?? 1));
    if (unit.slowUntil > this.time) speed *= 0.6;
    speed *= this.boon(unit)?.pace ?? 1;
    if (unit.kind === 'villager' && this.hasTech(unit.owner, 'wheelbarrow')) speed *= 1.12;
    if (unit.kind === 'scout' && this.hasTech(unit.owner, 'husbandry')) speed *= 1.12;
    if (unit.kind !== 'villager' && unit.kind !== 'ram') speed *= this.powers[unit.owner].pace ?? 1;
    return speed;
  }

  getGatherMultiplier(owner: Owner, resource: ResourceType): number {
    let multiplier = (this.hasTech(owner, 'wheelbarrow') ? 1.12 : 1) * (this.civ(owner).rules.gather?.[resource] ?? 1);
    multiplier *= (this.powers[owner].labour ?? 1) * this.clockwork(owner) * this.edge(owner);
    if (resource === 'wood' && this.hasTech(owner, 'doublebit')) multiplier *= 1.25;
    if ((resource === 'gold' || resource === 'stone') && this.hasTech(owner, 'goldpan')) multiplier *= 1.25;
    return multiplier;
  }

  /** The springs of clockwork peoples are wound tighter with every Age. */
  private clockwork(owner: Owner): number {
    return 1 + (this.civ(owner).rules.clockwork ?? 0) * (this.economies[owner].age - 1);
  }

  getTrainCost(kind: UnitKind, owner: Owner = 0): Cost {
    const { soldierCost = 1, noGold } = this.civ(owner).rules;
    const cost = cloneCost(UNIT_DEFS[kind].cost);
    if (kind === 'villager') return cost;
    if (noGold && cost.gold) {
      cost.food = (cost.food ?? 0) + cost.gold;
      delete cost.gold;
    }
    return scaled(cost, soldierCost);
  }

  getTrainTime(kind: UnitKind, owner: Owner): number {
    return UNIT_DEFS[kind].trainTime * (this.civ(owner).rules.trainTime ?? 1) * (kind === 'villager' ? 1 : (this.powers[owner].trainTime ?? 1)) / this.clockwork(owner) / this.edge(owner);
  }

  /** The open advantage of the rivals at the last levels. The player's side never has one. */
  private edge(owner: Owner): number {
    return owner ? (AI_PROFILES[this.difficulty].edge ?? 1) : 1;
  }

  getTechCost(tech: TechId, owner: Owner = 0): Cost {
    return scaled(TECH_DEFS[tech].cost, this.civ(owner).rules.techCost ?? 1);
  }

  // ─────────────────────────────────── Orders ───────────────────────────────────

  /** Living units outside buildings, ready for a new order. */
  private commandable(unitIds: Iterable<number>, only?: UnitKind): Unit[] {
    const units: Unit[] = [];
    for (const id of new Set(unitIds)) {
      const unit = this.getUnit(id);
      if (this.isUnitAlive(unit) && !unit.garrisonedIn && (!only || unit.kind === only)) units.push(unit);
    }
    return units;
  }

  private assign(unit: Unit, task: UnitTask | null, phase: Unit['phase'] = 'move'): void {
    unit.task = task;
    unit.phase = phase;
    unit.spotFor = 0;
    unit.buildTargetId = task?.type === 'build' ? task.buildingId : 0;
    this.cancelAction(unit);
    this.clearAutoTarget(unit);
    this.resetPath(unit);
  }

  orderMove(unitIds: number[], x: number, z: number, attackMove = false): void {
    const units = this.commandable(unitIds);
    if (units.length === 0) return;
    if (units.length === 1) {
      const spot = this.standable(x, z, 0.2, units[0]!.owner) ? { x, z } : this.findOpenSpawn(x, z);
      this.assign(units[0]!, { type: 'move', ...spot, attackMove });
      return;
    }
    // The group keeps together: everyone walks at the pace of the slowest.
    const pace = Math.min(...units.map((unit) => this.getUnitSpeed(unit)));
    for (const [unit, place] of this.formation(units, x, z)) this.assign(unit, { type: 'move', ...place, attackMove, pace });
  }

  orderAttack(unitIds: number[], targetType: 'unit' | 'building', targetId: number): void {
    for (const unit of this.commandable(unitIds)) {
      if (unit.kind === 'ram' && targetType === 'unit') continue;
      this.assign(unit, { type: 'attack', targetType, targetId });
      unit.autoTargetId = targetId;
      unit.autoTargetType = targetType;
    }
  }

  orderGather(unitIds: number[], nodeId: number): void {
    const node = this.nodes.get(nodeId);
    if (!node || node.depleted) return;
    for (const unit of this.commandable(unitIds, 'villager')) {
      if (unit.carrying && unit.carrying !== node.resource) {
        unit.carrying = null;
        unit.carryAmount = 0;
      }
      this.banned.delete(unit.id);
      this.assign(unit, { type: 'gather', nodeId });
    }
  }

  orderBuild(unitIds: number[], buildingId: number): void {
    if (!this.isBuildingAlive(this.getBuilding(buildingId))) return;
    for (const unit of this.commandable(unitIds, 'villager')) {
      unit.carryAmount = 0;
      unit.carrying = null;
      this.assign(unit, { type: 'build', buildingId });
    }
  }

  orderGarrison(unitIds: number[], buildingId: number): boolean {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || !building.complete || !GARRISON[building.kind]) return false;
    for (const unit of this.commandable(unitIds)) {
      if (unit.kind === 'scout' || unit.kind === 'ram' || unit.owner !== building.owner) continue;
      this.assign(unit, { type: 'garrison', buildingId });
    }
    return true;
  }

  ungarrison(buildingId: number): void {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || building.garrison.length === 0) return;
    building.doorAt = this.time;
    const door = this.doorstep(building);
    const out: number[] = [];
    for (const unitId of building.garrison) {
      const unit = this.getUnit(unitId);
      if (!this.isUnitAlive(unit)) continue;
      const spot = this.findOpenSpawn(door.x + this.rng.range(-0.8, 0.8), door.z + this.rng.range(0, 0.5));
      unit.x = unit.prevX = spot.x;
      unit.z = unit.prevZ = spot.z;
      unit.garrisonedIn = 0;
      out.push(unit.id);
    }
    building.garrison.length = 0;
    if (building.hasRally) this.orderMove(out, building.rallyX, building.rallyZ);
    else this.orderMove(out, door.x, door.z + 1.6);
  }

  setStance(unitIds: number[], stance: Stance): void {
    for (const id of unitIds) {
      const unit = this.getUnit(id);
      if (!this.isUnitAlive(unit)) continue;
      unit.stance = stance;
      if (stance === 'standground') {
        unit.homeX = unit.x;
        unit.homeZ = unit.z;
      } else if (!unit.task) {
        unit.homeX = unit.x;
        unit.homeZ = unit.z;
      }
    }
  }

  orderStop(unitIds: number[]): void {
    for (const unit of this.commandable(unitIds)) {
      this.assign(unit, null, 'idle');
      unit.homeX = unit.x;
      unit.homeZ = unit.z;
    }
  }

  setRally(buildingId: number, x: number, z: number): void {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building)) return;
    building.rallyX = clamp(x, 0.5, this.size - 0.5);
    building.rallyZ = clamp(z, 0.5, this.size - 0.5);
    building.hasRally = true;
  }

  // ─────────────────────────────── Building placement ───────────────────────────────

  canPlace(
    owner: Owner,
    kind: BuildingKind,
    tx: number,
    tz: number,
    requireVisible = true,
  ): boolean {
    const def = BUILDING_DEFS[kind];
    const line = kind === 'wall' || kind === 'gate' || kind === 'tower';
    if (this.economies[owner].age < def.ageUnlock) return false;
    if (kind === 'monument' && this.countBuildings(owner, 'monument') > 0) return false;
    for (let z = tz; z < tz + def.size; z++) {
      for (let x = tx; x < tx + def.size; x++) {
        if (x < 1 || z < 1 || x >= this.size - 1 || z >= this.size - 1) return false;
        const index = z * this.size + x;
        const ground = this.map.terrain[index]!;
        if (this.map.tiles[index] === 2 || ground === 4 || ground === 6) return false;
        const other = this.footprint.get(index);
        // A gate or a tower may take the place of a stretch of palisade.
        if (other && !(line && kind !== 'wall' && other.kind === 'wall' && other.owner === owner)) return false;
        if (this.nodeTiles.has(index)) return false;
        if (this.sites.some((site) => Math.max(Math.abs(site.x - x - 0.5), Math.abs(site.z - z - 0.5)) < SITE_YARD)) return false;
        if (requireVisible && owner === 0 && !this.explored[index]) return false;
      }
    }
    // Leave a lane around buildings; stakes may touch anything.
    if (line) return true;
    for (let z = tz - 1; z <= tz + def.size; z++) {
      for (let x = tx - 1; x <= tx + def.size; x++) {
        const other = this.footprint.get(z * this.size + x);
        if (other && other.kind !== 'wall' && other.kind !== 'gate') return false;
      }
    }
    return true;
  }

  placeBuilding(
    owner: Owner,
    kind: BuildingKind,
    tx: number,
    tz: number,
    builderIds: number[] = [],
    requireVisible = true,
  ): Building | null {
    const def = BUILDING_DEFS[kind];
    if (!this.canPlace(owner, kind, tx, tz, requireVisible)) return null;
    if (!this.spend(owner, this.getBuildCost(kind, owner))) return null;
    const replaced = this.footprint.get(tz * this.size + tx);
    if (replaced) this.removeBuilding(replaced);
    const building = this.createBuilding(owner, kind, tx, tz, false);
    // Whoever stands on the site walks off it.
    for (const unit of this.units) {
      if (!this.isUnitAlive(unit) || unit.garrisonedIn || unit.task || this.distanceToBuilding(unit.x, unit.z, building) > 0) continue;
      const out = this.closestPoint(building, unit.x, unit.z, 0.4);
      this.assign(unit, { type: 'move', ...out, attackMove: false });
    }
    if (owner === 0) this.events.push({ type: 'sfx', name: 'place', x: building.x, z: building.z });
    this.events.push({ type: 'buildingPlaced', owner, kind });
    this.orderBuild(builderIds, building.id);
    return building;
  }

  /** Tiles of a palisade between two points, without gaps on the diagonals. */
  static wallLine(ax: number, az: number, bx: number, bz: number): Array<{ tx: number; tz: number }> {
    const tiles = [{ tx: ax, tz: az }];
    let x = ax;
    let z = az;
    const dx = Math.abs(bx - ax);
    const dz = Math.abs(bz - az);
    while ((x !== bx || z !== bz) && tiles.length < 60) {
      if (Math.abs(bx - x) * dz >= Math.abs(bz - z) * dx && x !== bx) x += Math.sign(bx - x);
      else z += Math.sign(bz - z);
      tiles.push({ tx: x, tz: z });
    }
    return tiles;
  }

  /** Lays the affordable, valid part of a line of stakes. */
  placeWall(owner: Owner, tiles: Array<{ tx: number; tz: number }>, builderIds: number[]): number {
    const placed: Building[] = [];
    for (const { tx, tz } of tiles) {
      const building = this.placeBuilding(owner, 'wall', tx, tz, [], owner === 0);
      if (building) placed.push(building);
    }
    if (placed.length) builderIds.forEach((id, i) => this.orderBuild([id], placed[Math.floor((i / builderIds.length) * placed.length)]!.id));
    return placed.length;
  }

  findBuildSpot(owner: Owner, kind: BuildingKind, nearX: number, nearZ: number, radius = 14): { tx: number; tz: number } | null {
    const size = BUILDING_DEFS[kind].size;
    for (let r = 2; r <= radius; r++) {
      for (let i = 0; i < Math.max(8, r * 6); i++) {
        const angle = (i / Math.max(8, r * 6)) * Math.PI * 2;
        const tx = Math.round(nearX + Math.cos(angle) * r - size / 2);
        const tz = Math.round(nearZ + Math.sin(angle) * r - size / 2);
        if (this.canPlace(owner, kind, tx, tz, owner === 0)) return { tx, tz };
      }
    }
    return null;
  }

  buildingAtTile(tx: number, tz: number): Building | undefined {
    return this.footprint.get(tz * this.size + tx);
  }

  nodeAtTile(tx: number, tz: number): ResourceNode | undefined {
    const id = this.nodeTiles.get(tz * this.size + tx);
    return id === undefined ? undefined : this.nodes.get(id);
  }

  private markGridDirty(): void {
    this.gridDirty = true;
  }

  private syncGrid(): void {
    this.pathing.syncGrid(this.walkBlocked);
  }

  private rebuildWalkGrid(): void {
    this.nodeTiles.clear();
    this.footprint.clear();
    for (let i = 0; i < this.walkBlocked.length; i++) this.walkBlocked[i] = this.map.tiles[i] === 2 ? SOLID : 0;
    for (const node of this.nodes.values()) {
      if (node.depleted || node.id < 0) continue;
      const index = node.tz * this.size + node.tx;
      this.walkBlocked[index] = NODE;
      this.nodeTiles.set(index, node.id);
    }
    for (const site of this.sites) for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) this.walkBlocked[(site.z + dz) * this.size + site.x + dx] = SOLID;
    for (const building of this.buildings) this.stamp(building);
    this.gridDirty = false;
  }

  private stamp(building: Building): void {
    const value = !building.solid || !BUILDING_DEFS[building.kind].blocksPath ? 0 : building.kind === 'gate' && building.complete ? GATE + building.owner : SOLID;
    for (let z = building.tz; z < building.tz + building.size; z++)
      for (let x = building.tx; x < building.tx + building.size; x++) {
        const index = z * this.size + x;
        this.footprint.set(index, building);
        if (value) this.walkBlocked[index] = value;
      }
  }

  /** May a body of this radius be here? Trees and boulders are round, walls are square. */
  standable(x: number, z: number, radius: number, owner = -1): boolean {
    if (x < 0.3 || z < 0.3 || x > this.size - 0.3 || z > this.size - 0.3) return false;
    const x0 = Math.floor(x - radius);
    const x1 = Math.floor(x + radius);
    const z0 = Math.floor(z - radius);
    const z1 = Math.floor(z + radius);
    for (let tz = z0; tz <= z1; tz++)
      for (let tx = x0; tx <= x1; tx++) {
        const value = this.walkBlocked[tz * this.size + tx]!;
        if (value === 0 || value === GATE + owner) continue;
        if (value !== NODE) return false;
        const reach = NODE_CORE + radius * 0.6;
        if (distanceSq(x, z, tx + 0.5, tz + 0.5) < reach * reach) return false;
      }
    return true;
  }

  private tileOpen(x: number, z: number, owner: Owner): boolean {
    const value = this.walkBlocked[Math.floor(z) * this.size + Math.floor(x)];
    return value === 0 || value === GATE + owner;
  }

  private segmentClear(unit: Unit, x: number, z: number): boolean {
    const steps = Math.ceil(distance(unit.x, unit.z, x, z) / 0.25);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.standable(unit.x + (x - unit.x) * t, unit.z + (z - unit.z) * t, 0.13, unit.owner)) return false;
    }
    return true;
  }

  private lineWalkable(ax: number, az: number, bx: number, bz: number, owner: Owner): boolean {
    const total = distance(ax, az, bx, bz);
    const steps = Math.ceil(total / 0.35);
    // Two parallel lines, as wide as the shoulders.
    const nx = (-(bz - az) / total) * 0.24;
    const nz = ((bx - ax) / total) * 0.24;
    for (let i = 1; i <= steps; i++) {
      const x = ax + ((bx - ax) * i) / steps;
      const z = az + ((bz - az) * i) / steps;
      if (!this.tileOpen(x + nx, z + nz, owner) || !this.tileOpen(x - nx, z - nz, owner)) return false;
    }
    return true;
  }

  // ───────────────────────────────── Production ─────────────────────────────────

  queueUnit(buildingId: number, kind: UnitKind): boolean {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || !building.complete) return false;
    const def = BUILDING_DEFS[building.kind];
    const unitDef = UNIT_DEFS[kind];
    if (!def.trains.includes(kind)) return false;
    if (this.economies[building.owner].age < unitDef.ageUnlock) return false;
    if (building.queue.length >= MAX_QUEUE) return false;
    const projected = this.population(building.owner) + this.queuedPopulation(building.owner) + unitDef.pop;
    if (projected > this.popCap(building.owner)) {
      if (building.owner === 0) this.alert('sim.popcap', 'warn');
      return false;
    }
    if (!this.spend(building.owner, this.getTrainCost(kind, building.owner))) {
      if (building.owner === 0) this.alert('sim.poor', 'warn');
      return false;
    }
    building.queue.push({ unit: kind, progress: 0, time: this.getTrainTime(kind, building.owner) });
    if (building.owner === 0) this.events.push({ type: 'sfx', name: 'click' });
    return true;
  }

  cancelQueue(buildingId: number, index: number): void {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building)) return;
    const item = building.queue[index];
    if (!item) return;
    this.refund(building.owner, this.getTrainCost(item.unit, building.owner), 0.9);
    building.queue.splice(index, 1);
  }

  researchTech(buildingId: number, techId: TechId): boolean {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || !building.complete) return false;
    const tech = TECH_DEFS[techId];
    if (!BUILDING_DEFS[building.kind].researches.includes(techId)) return false;
    if (this.hasTech(building.owner, techId) || building.research) return false;
    if (this.economies[building.owner].age < tech.age) return false;
    if (!this.spend(building.owner, this.getTechCost(techId, building.owner))) return false;
    building.research = { id: techId, progress: 0, time: tech.researchTime };
    if (building.owner === 0) this.events.push({ type: 'sfx', name: 'click' });
    return true;
  }

  canResearchAge(owner: Owner): { ok: boolean; reason: string; target: Age } {
    const current = this.economies[owner].age;
    if (current >= 3) return { ok: false, reason: 'age.final', target: 3 };
    const target = (current + 1) as Age;
    const cost = AGE_COST[target];
    const townCenter = this.getCompletedBuildings(owner, TOWN_CENTER)[0];
    if (!townCenter) return { ok: false, reason: 'age.needTc', target };
    if (townCenter.ageResearch) return { ok: false, reason: 'age.already', target };
    if (this.countBuildings(owner, undefined, true) - 1 < cost.buildings) {
      return { ok: false, reason: 'age.needBuildings', target };
    }
    if (target === 3 && (!this.hasBuilding(owner, 'barracks') || !this.hasBuilding(owner, 'archery'))) {
      return { ok: false, reason: 'age.needMilitary', target };
    }
    if (this.economies[owner].food < cost.food || this.economies[owner].gold < cost.gold) {
      return { ok: false, reason: 'age.needFood', target };
    }
    return { ok: true, reason: '', target };
  }

  researchAge(buildingId: number): boolean {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || building.kind !== TOWN_CENTER || !building.complete) return false;
    const check = this.canResearchAge(building.owner);
    if (!check.ok) {
      if (building.owner === 0) this.alert(check.reason, 'warn', { n: AGE_COST[check.target].buildings, food: AGE_COST[check.target].food, gold: AGE_COST[check.target].gold });
      return false;
    }
    const cost = AGE_COST[check.target];
    if (!this.spend(building.owner, { food: cost.food, gold: cost.gold })) return false;
    building.ageResearch = { targetAge: check.target, progress: 0, time: AGE_RESEARCH_TIME[check.target] };
    return true;
  }

  private completeAge(building: Building): void {
    if (!building.ageResearch) return;
    const owner = building.owner;
    const age = building.ageResearch.targetAge;
    this.economies[owner].age = age;
    this.stats[owner].ageTimes[age] = this.time;
    building.ageResearch = null;
    for (const unit of this.getUnits(owner)) {
      if (unit.kind === 'villager') continue;
      const newMax = this.getUnitMaxHp(owner, unit.kind);
      if (newMax > unit.maxHp) {
        unit.hp += newMax - unit.maxHp;
        unit.maxHp = newMax;
      }
    }
    this.events.push({ type: 'ageUp', owner, age });
    this.events.push({ type: 'sfx', name: owner === 0 ? 'ageUp' : 'horn', volume: owner === 0 ? 0.9 : 0.5 });
    this.alert(owner === 0 ? 'sim.ageUp' : 'sim.enemyAge', owner === 0 ? 'good' : 'warn', { age: `$age.${age}`, side: `$${this.sideLabel(owner)}` });
  }

  private completeTech(building: Building): void {
    if (!building.research) return;
    const techId = building.research.id;
    const owner = building.owner;
    this.economies[owner].techs.add(techId);
    building.research = null;
    this.applyTech(owner, techId);
    if (owner !== 0) return;
    this.events.push({ type: 'sfx', name: 'buildDone', volume: 0.45 });
    this.alert('sim.researched', 'good', { name: `$t.${techId}` });
  }

  private applyTech(owner: Owner, tech: TechId): void {
    if (tech === 'loom' || tech === 'husbandry') {
      for (const unit of this.getUnits(owner)) {
        const max = this.getUnitMaxHp(owner, unit.kind);
        unit.hp += max - unit.maxHp;
        unit.maxHp = max;
      }
    }
    if (tech === 'masonry') {
      for (const building of this.buildings) {
        if (building.owner !== owner) continue;
        const max = this.buildingMaxHp(owner, building.kind);
        building.hp *= max / building.maxHp;
        building.maxHp = max;
      }
    }
  }

  // ───────────────────────────────── Cheats ─────────────────────────────────

  setCheat(id: CheatId, on: boolean): void {
    if (this.gameOver) return;
    if (!on) return void this.cheats.delete(id);
    this.cheated = true;
    this.cheats.add(id);
    if (id === 'reveal') this.updateFog();
    if (id === 'power' && this.powerAt) this.powerAt[0] = Math.min(this.powerAt[0], this.time);
  }

  /** False when there is nothing to do: no hall to grow an Age in, or no Age left. */
  cheat(id: DeedId): boolean {
    if (this.gameOver) return false;
    if (id === 'age') {
      const hall = this.getCompletedBuildings(0, TOWN_CENTER)[0];
      const { age } = this.economies[0];
      if (!hall || age >= 3) return false;
      hall.ageResearch = { targetAge: (age + 1) as Age, progress: 0, time: 0 };
      this.completeAge(hall);
    }
    // Straight into the stores: nobody gathered it, and the numbers of the match do not say so.
    if (id === 'riches') this.refund(0, { food: 1000, wood: 1000, gold: 1000, stone: 1000 });
    this.cheated = true;
    if (id === 'win') this.endGame(0, 'cheat');
    return true;
  }

  // ───────────────────────────────── Market ─────────────────────────────────

  /** Gold obtained for 100 of a resource, or paid for 100 of it. Every deal moves the price against you. */
  marketPrice(owner: Owner, resource: 'food' | 'wood' | 'stone', buy: boolean): number {
    const drift = this.market[owner][resource];
    return Math.round((buy ? 125 : 75) * Math.pow(1.04, drift));
  }

  trade(owner: Owner, resource: 'food' | 'wood' | 'stone', buy: boolean): boolean {
    if (!this.hasBuilding(owner, 'market')) return false;
    const price = this.marketPrice(owner, resource, buy);
    if (!this.spend(owner, buy ? { gold: price } : { [resource]: 100 })) return false;
    const bank = this.economies[owner];
    if (buy) bank[resource] += 100;
    else bank.gold += price;
    this.market[owner][resource] = clamp(this.market[owner][resource] + (buy ? 1 : -1), -20, 20);
    this.stats[owner].trades++;
    if (owner === 0) this.events.push({ type: 'sfx', name: 'coin', volume: 0.4 });
    return true;
  }

  // ───────────────────────────────── Update loop ─────────────────────────────────

  update(dt: number): void {
    if (this.gameOver) return;
    this.time += dt;
    this.tick++;
    for (const mind of this.minds) mind.update(dt);

    if (this.gridDirty) {
      this.rebuildWalkGrid();
      this.syncGrid();
    }
    if (this.nodesDirty) {
      this.rebuildNodeHash();
      this.nodesDirty = false;
    }
    this.unitHash.rebuild(this.units.filter((unit) => this.isUnitAlive(unit) && !unit.garrisonedIn));

    for (const unit of this.units) {
      unit.prevX = unit.x;
      unit.prevZ = unit.z;
      unit.prevFacing = unit.facing;
      unit.speed = 0;
      if (unit.phase === 'dead') {
        unit.deathTimer -= dt;
        continue;
      }
      unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
      unit.retargetTimer = Math.max(0, unit.retargetTimer - dt);
      unit.pathCooldown = Math.max(0, unit.pathCooldown - dt);
      if (unit.garrisonedIn) {
        unit.hp = Math.min(unit.maxHp, unit.hp + dt * 1.2);
        continue;
      }
      if (unit.holdUntil > this.time) {
        this.cancelAction(unit);
        unit.phase = 'idle';
        continue;
      }
      if (unit.fleeUntil > this.time) {
        this.cancelAction(unit);
        const away = normalize(unit.x - unit.fleeX, unit.z - unit.fleeZ);
        unit.phase = 'move';
        this.steer(unit, away.x, away.z, this.getUnitSpeed(unit) * 1.35, dt);
        continue;
      }
      if (unit.act) {
        this.updateAction(unit, dt);
        continue;
      }
      if (unit.kind === 'villager') this.updateVillager(unit, dt);
      else this.updateMilitary(unit, dt);
      if (unit.speed === 0 && !unit.act) this.makeRoom(unit, dt);
    }
    this.updateBuildings(dt);
    this.updateProjectiles(dt);
    if (this.joining.length) this.raiseFallen();
    for (const owner of this.falling.splice(0)) this.fall(owner);
    this.cleanup();

    this.fogClock += dt;
    if (this.fogClock >= FOG_RATE) {
      this.fogClock = 0;
      this.updateFog();
    }
    if (this.tick % 20 === 0) this.gifts();
    if (this.tick % 10 === 0 && (this.powerAt || this.sites.length)) this.tend(0.5);
    if (this.tick % 10 === 0) this.checkVictory();
    if (this.tick % 200 === 0) this.recordHistory();
  }

  private refreshPowers(): void {
    for (const owner of this.standing) this.powers[owner] = this.hasBuilding(owner, 'monument') ? this.civ(owner).monument : {};
  }

  /** What peoples and monuments give once a second. */
  private gifts(): void {
    this.refreshPowers();
    this.chime();
    for (const { kind, holder } of this.sites) {
      if (holder === -1) continue;
      const { food, gold, rest } = SITE_GIFTS[kind];
      if (food) this.addResource(holder, 'food', food);
      if (gold) this.addResource(holder, 'gold', gold);
      if (rest && this.powerAt && this.powerAt[holder] > this.time) this.powerAt[holder] -= rest - 1;
    }
    for (const owner of this.standing) {
      const { rules, monument } = this.civ(owner);
      const stands = this.getCompletedBuildings(owner, 'monument')[0];
      if (rules.houseGold) this.addResource(owner, 'gold', rules.houseGold * this.countBuildings(owner, 'house', true));
      if (rules.hallGold && this.hasBuilding(owner, TOWN_CENTER)) this.addResource(owner, 'gold', rules.hallGold);
      if (!stands) {
        if (rules.bath) this.mend(owner, rules.bath, (unit) => this.nearHome(unit));
        continue;
      }
      for (const [resource, amount] of Object.entries(monument.yields ?? {}) as [ResourceType, number][]) this.addResource(owner, resource, amount);
      const { heal = 0, reach = Infinity, mire } = monument;
      const close = (unit: Unit) => reach === Infinity || distance(unit.x, unit.z, stands.x, stands.z) <= reach;
      if (rules.bath || heal) this.mend(owner, 0, () => true, (unit) => (rules.bath && this.nearHome(unit) ? rules.bath : 0) + (close(unit) ? heal : 0));
      if (mire) for (const unit of this.units) if (unit.owner !== owner && this.isUnitAlive(unit) && close(unit)) unit.slowUntil = Math.max(unit.slowUntil, this.time + 1.05);
    }
  }

  /** When the great clock strikes, everybody in training is five seconds further on. */
  private chime(): void {
    for (const owner of this.standing) {
      const every = this.powers[owner].chime;
      if (!every || this.tick % (every * 20) !== 0) continue;
      for (const building of this.buildings) if (building.owner === owner && building.complete && building.queue[0]) building.queue[0].progress += 5;
      const clock = this.getCompletedBuildings(owner, 'monument')[0];
      if (clock && this.isTileVisible(clock.x, clock.z)) this.events.push({ type: 'fx', fx: 'heal', x: clock.x, z: clock.z, h: 3 });
    }
  }

  private nearHome(unit: Unit): boolean {
    return this.buildings.some((b) => b.owner === unit.owner && b.complete && b.kind !== 'wall' && b.kind !== 'farm' && distanceSq(b.x, b.z, unit.x, unit.z) < 64);
  }

  /** Closes the wounds of whoever has not been struck for a while. Rams are not alive. */
  private mend(owner: Owner, amount: number, where: (unit: Unit) => boolean, each: (unit: Unit) => number = () => amount): void {
    for (const unit of this.units) {
      if (unit.owner !== owner || unit.kind === 'ram' || !this.isUnitAlive(unit) || unit.hp >= unit.maxHp || this.time - unit.lastDamageAt < 5 || !where(unit)) continue;
      unit.hp = Math.min(unit.maxHp, unit.hp + each(unit));
      if (this.isTileVisible(unit.x, unit.z)) this.events.push({ type: 'fx', fx: 'heal', x: unit.x, z: unit.z, h: 1 });
    }
  }

  private recordHistory(): void {
    for (const owner of this.standing) {
      const g = this.stats[owner].gathered;
      this.stats[owner].history.push([this.getMilitary(owner).length, this.getVillagers(owner).length, Math.round(g.food + g.wood + g.gold + g.stone)]);
    }
  }

  private rebuildNodeHash(): void {
    this.nodeHash.rebuild([...this.nodes.values()].filter((node) => !node.depleted));
  }

  // ───────────────────────────────── Animated actions ─────────────────────────────────

  /** Starts a clip whose effect will take place on its impact frame. */
  private startAction(unit: Unit, clip: string, kind: ActionKind, target: number, rate = 1): void {
    const { dur, hit = 0.5 } = clipTime(RIG_OF[unit.kind], clip);
    unit.act = clip;
    unit.actKind = kind;
    unit.actTarget = target;
    unit.actAt = this.time;
    unit.actHitAt = this.time + (dur * hit) / rate;
    unit.actEnd = this.time + dur / rate;
    unit.actDone = false;
    unit.actCount++;
  }

  private cancelAction(unit: Unit): void {
    unit.act = '';
    unit.actKind = null;
  }

  private updateAction(unit: Unit, dt: number): void {
    const focus = this.actionFocus(unit);
    if (focus) unit.facing = turnTowards(unit.facing, angleTo(unit.x, unit.z, focus.x, focus.z), dt * (unit.kind === 'ram' ? 0.6 : 7));
    // Half a tick late on average is what the eye cannot tell from the drawn, interpolated frame.
    if (!unit.actDone && this.time - dt * 0.5 >= unit.actHitAt) {
      unit.actDone = true;
      switch (unit.actKind) {
        case 'gather':
          this.gatherHit(unit);
          break;
        case 'drop':
          this.dropHit(unit);
          break;
        case 'build':
          this.buildHit(unit);
          break;
        case 'attack':
          this.attackHit(unit);
          break;
      }
    }
    if (this.time >= unit.actEnd - dt * 0.5) this.cancelAction(unit);
  }

  private actionFocus(unit: Unit): Vec2 | null {
    if (unit.actKind === 'gather') {
      const node = this.nodes.get(unit.actTarget);
      return node && node.id > 0 ? node : null;
    }
    if (unit.actKind === 'attack' && unit.autoTargetType !== 'building') return this.getUnit(unit.actTarget) ?? null;
    const building = this.getBuilding(unit.actTarget);
    return building ? this.closestPoint(building, unit.x, unit.z, -0.4) : null;
  }

  // ───────────────────────────────── Buildings ─────────────────────────────────

  private updateBuildings(dt: number): void {
    for (const building of [...this.buildings]) {
      if (building.destroyedAt >= 0) continue;
      const stalled = this.stalledUntil[building.owner] > this.time;
      if (building.owner === 0 && this.cheats.size) {
        if (!building.complete && this.cheats.has('build')) this.raiseWalls(building, 1);
        if (this.cheats.has('train')) for (const work of [building.queue[0], building.research, building.ageResearch]) if (work) work.progress = work.time;
      }
      if (building.queue.length > 0 && !stalled) {
        const item = building.queue[0]!;
        if (this.population(building.owner) + UNIT_DEFS[item.unit].pop <= this.popCap(building.owner)) {
          item.progress += dt;
          if (item.progress >= item.time) {
            building.queue.shift();
            this.releaseUnit(building, item.unit);
          }
        }
      }
      if (building.research && !stalled) {
        building.research.progress += dt * (this.powers[building.owner].study ?? 1);
        if (building.research.progress >= building.research.time) this.completeTech(building);
      }
      if (building.ageResearch && !stalled) {
        building.ageResearch.progress += dt * (this.powers[building.owner].study ?? 1);
        if (building.ageResearch.progress >= building.ageResearch.time) this.completeAge(building);
      }
      if (building.complete && (building.kind === 'tower' || (building.kind === TOWN_CENTER && building.garrison.length > 0))) this.updateArrows(building, dt);
      if (building.kind === 'gate' && building.complete && this.tick % 4 === building.id % 4) {
        for (const unit of this.unitHash.queryCircle(building.x, building.z, 1.7)) if (unit.owner === building.owner) building.doorAt = this.time;
      }
    }
  }

  private releaseUnit(building: Building, kind: UnitKind): void {
    building.doorAt = this.time;
    const door = this.doorstep(building);
    const unit = this.createUnit(building.owner, kind, door.x, door.z, true);
    unit.facing = unit.prevFacing = 0;
    if (building.hasRally) {
      const node = kind === 'villager' ? this.nodeNear(building.rallyX, building.rallyZ, 0.9) : null;
      if (node) this.orderGather([unit.id], node.id);
      else this.orderMove([unit.id], building.rallyX, building.rallyZ);
    } else {
      this.orderMove([unit.id], door.x + this.rng.range(-1.6, 1.6), door.z + this.rng.range(0.8, 1.8));
    }
    this.events.push({ type: 'trained', owner: building.owner, kind });
    this.events.push({ type: 'sfx', name: kind === 'scout' ? 'horse' : 'ack', x: building.x, z: building.z, volume: 0.35 });
  }

  private nodeNear(x: number, z: number, radius: number): ResourceNode | null {
    let best: ResourceNode | null = null;
    let bestDist = radius * radius;
    for (const node of this.nodes.values()) {
      const d = distanceSq(x, z, node.x, node.z);
      if (!node.depleted && d < bestDist) {
        best = node;
        bestDist = d;
      }
    }
    return best;
  }

  private doorstep(building: Building): Vec2 {
    return this.findOpenSpawn(building.x, building.z + building.size / 2 + 0.45);
  }

  private updateArrows(building: Building, dt: number): void {
    building.attackCooldown -= dt;
    if (building.attackCooldown > 0) return;
    const range = building.kind === 'tower' ? 7.5 : 8;
    const target = this.findNearestEnemy(building.owner, building.x, building.z, range + building.size / 2, 'unit') as Unit | null;
    if (!target) {
      building.attackCooldown = 0.4;
      return;
    }
    let arrows = building.kind === 'tower' ? 1 : 0;
    for (const id of building.garrison) {
      const kind = this.getUnit(id)?.kind;
      arrows += kind === 'archer' ? 1 : 0.5;
    }
    arrows = Math.min(6, Math.max(1, Math.floor(arrows)));
    const attack = 6 + (this.hasTech(building.owner, 'fletching') ? 1 : 0) + (this.hasTech(building.owner, 'bodkin') ? 1 : 0);
    for (let i = 0; i < arrows; i++)
      this.spawnProjectile(
        building.owner, building.x + this.rng.range(-0.3, 0.3), building.z + this.rng.range(-0.3, 0.3), target, 'unit',
        this.damageAgainst(attack, target, 'arrow', 1), 'tcarrow', this.rng.chance(0.88), SHOT_HEIGHT[building.kind] ?? 3,
      );
    this.events.push({ type: 'sfx', name: 'bow', x: building.x, z: building.z, volume: 0.3 });
    building.attackCooldown = 1.9;
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const projectile = this.projectiles[i]!;
      projectile.t += dt;
      const unit = projectile.targetType === 'unit' ? this.getUnit(projectile.targetId) : undefined;
      if (projectile.hit && this.isUnitAlive(unit)) {
        projectile.tx = unit.x;
        projectile.tz = unit.z;
      }
      if (projectile.t < projectile.duration) continue;
      this.projectiles.splice(i, 1);
      const from = Math.atan2(projectile.sx - projectile.tx, projectile.sz - projectile.tz);
      if (projectile.hit && projectile.targetType === 'unit' && this.isUnitAlive(unit)) {
        this.damageUnit(unit, projectile.damage, projectile.owner, null, 'arrow', from);
        this.events.push({ type: 'sfx', name: 'arrowHit', x: unit.x, z: unit.z, volume: 0.22 });
      } else if (projectile.hit && projectile.targetType === 'building') {
        const target = this.getBuilding(projectile.targetId);
        if (this.isBuildingAlive(target)) this.damageBuilding(target, projectile.damage, projectile.owner, null);
      } else {
        this.events.push({ type: 'fx', fx: 'dust', x: projectile.tx, z: projectile.tz, h: 0.1 });
      }
    }
  }

  private cleanup(): void {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const unit = this.units[i]!;
      if (unit.phase === 'dead' && unit.deathTimer <= 0) {
        this.unitById.delete(unit.id);
        this.units.splice(i, 1);
      }
    }
    for (let i = this.rubble.length - 1; i >= 0; i--) if (this.time > this.rubble[i]!.until) this.rubble.splice(i, 1);
  }

  // ───────────────────────────────── Units ─────────────────────────────────

  private updateVillager(unit: Unit, dt: number): void {
    switch (unit.task?.type) {
      case 'gather':
        this.updateGathering(unit, dt);
        return;
      case 'build':
        this.updateConstruction(unit, dt);
        return;
      case 'attack':
        this.updateAttackTask(unit, dt);
        return;
      case 'garrison':
        this.updateGarrisoning(unit, dt);
        return;
      case 'move':
        this.updateMoveTask(unit, dt);
        return;
    }
    unit.phase = 'idle';
    // Villagers defend themselves if something is striking them at close range.
    if (unit.autoTargetType === 'unit' && unit.autoTargetId) {
      const attacker = this.getUnit(unit.autoTargetId);
      if (this.isUnitAlive(attacker) && distance(unit.x, unit.z, attacker.x, attacker.z) < 4) {
        if (unit.hp / unit.maxHp > 0.35) {
          this.engageUnit(unit, attacker, dt);
          return;
        }
        const away = normalize(unit.x - attacker.x, unit.z - attacker.z);
        this.steer(unit, away.x, away.z, this.getUnitSpeed(unit) * 1.4, dt);
        unit.phase = 'move';
        return;
      }
      this.clearAutoTarget(unit);
    }
  }

  private updateMoveTask(unit: Unit, dt: number): void {
    const task = unit.task;
    if (task?.type !== 'move') return;
    const speed = Math.min(this.getUnitSpeed(unit), task.pace ?? Infinity);
    const arrived = this.moveTo(unit, task.x, task.z, 0.08, dt, speed) || this.crowdedOut(unit, task.x, task.z);
    unit.phase = arrived ? 'idle' : 'move';
    if (!arrived) return;
    unit.task = null;
    unit.homeX = unit.x;
    unit.homeZ = unit.z;
    if (task.face !== undefined) unit.facing = turnTowards(unit.facing, task.face, 0.5);
  }

  /** Close enough: someone already stands there, or the place cannot be reached. */
  private crowdedOut(unit: Unit, x: number, z: number): boolean {
    const dist = distance(unit.x, unit.z, x, z);
    return (unit.stuck > 0.5 && dist < 1.4) || (unit.stuck > 2.5 && dist < 4) || unit.stuck > 7;
  }

  private updateAttackTask(unit: Unit, dt: number): void {
    const task = unit.task;
    if (task?.type !== 'attack') return;
    if (task.targetType === 'unit') {
      const target = this.getUnit(task.targetId);
      if (this.isUnitAlive(target)) return this.engageUnit(unit, target, dt);
    } else {
      const target = this.getBuilding(task.targetId);
      if (this.isBuildingAlive(target)) return this.engageBuilding(unit, target, dt);
    }
    unit.task = null;
    unit.phase = 'idle';
    this.clearAutoTarget(unit);
  }

  private updateMilitary(unit: Unit, dt: number): void {
    if (unit.task?.type === 'attack') {
      this.updateAttackTask(unit, dt);
      return;
    }
    if (unit.task?.type === 'garrison') {
      this.updateGarrisoning(unit, dt);
      return;
    }
    const engaging = unit.task?.type !== 'move' || unit.task.attackMove;
    if (engaging) {
      if (!this.getAutoTarget(unit)) this.acquireAutoTarget(unit);
      const target = this.getAutoTarget(unit);
      if (target) {
        if (this.tooFar(unit, target.type === 'unit' ? target.unit : target.building)) this.clearAutoTarget(unit);
        else if (target.type === 'unit') return this.engageUnit(unit, target.unit, dt);
        else return this.engageBuilding(unit, target.building, dt);
      }
    }
    if (unit.task?.type === 'move') {
      this.updateMoveTask(unit, dt);
      return;
    }
    // Back to the post after a chase.
    if (unit.stance !== 'standground' && distance(unit.x, unit.z, unit.homeX, unit.homeZ) > (unit.stance === 'defensive' ? 1.5 : 6)) {
      const arrived = this.moveTo(unit, unit.homeX, unit.homeZ, 0.8, dt) || this.crowdedOut(unit, unit.homeX, unit.homeZ);
      unit.phase = arrived ? 'idle' : 'move';
      if (arrived) {
        unit.homeX = unit.x;
        unit.homeZ = unit.z;
      }
      return;
    }
    unit.phase = 'idle';
  }

  // ───────────────────────────────── Gathering ─────────────────────────────────

  private updateGathering(unit: Unit, dt: number): void {
    if (unit.task?.type !== 'gather') return;
    const node = this.nodes.get(unit.task.nodeId);
    if (unit.carryAmount >= CARRY_CAPACITY || (unit.carryAmount > 0 && (!node || node.depleted || node.resource !== unit.carrying))) {
      this.returnResources(unit, dt);
      return;
    }
    if (!node) {
      unit.task = null;
      unit.phase = 'idle';
      return;
    }
    if (node.depleted) {
      // Let the tree come down before walking on.
      if (node.resource === 'wood' && this.time - node.depletedAt < 1.4) return;
      this.seekNextNode(unit, node.resource, node.x, node.z);
      return;
    }
    if (unit.spotFor !== node.id && !this.chooseWorkSpot(unit, node)) {
      this.rerouteGatherer(unit, node);
      return;
    }
    if (!this.moveTo(unit, unit.spotX, unit.spotZ, 0.05, dt)) {
      unit.phase = 'move';
      if (unit.stuck > 3) this.rerouteGatherer(unit, node);
      return;
    }
    const facing = node.id < 0 ? (unit.actCount & 8 ? 0 : Math.PI) : angleTo(unit.x, unit.z, node.x, node.z);
    unit.phase = 'gather';
    if (Math.abs(shortestAngle(unit.facing, facing)) > 0.25) {
      unit.facing = turnTowards(unit.facing, facing, dt * 9);
      return;
    }
    this.banned.delete(unit.id);
    const clip = node.id < 0 ? (node.amount > node.maxAmount * 0.86 ? 'sow' : 'reap') : GATHER_CLIP[node.resource];
    this.startAction(unit, clip, 'gather', node.id, 0.94 + (unit.id % 5) * 0.03);
  }

  /** What one blow brings in: about 1.5 per second whatever the tool. */
  private gatherHit(unit: Unit): void {
    const node = this.nodes.get(unit.actTarget);
    if (!node || node.depleted) return;
    const resource = node.resource;
    const { dur } = clipTime('human', unit.act);
    const take = Math.min(GATHER_RATE * dur * this.getGatherMultiplier(unit.owner, resource) * (this.boon(unit)?.labour ?? 1), CARRY_CAPACITY - unit.carryAmount, node.amount);
    node.amount -= take;
    unit.carryAmount += take;
    unit.carrying = resource;
    node.hitAt = this.time;
    node.hitFrom = angleTo(unit.x, unit.z, node.x, node.z);
    const farm = node.id < 0 ? this.getBuilding(-node.id) : undefined;
    if (farm) farm.farmAmount = node.amount;
    const at = farm ? { x: unit.x + Math.sin(unit.facing) * 0.25, z: unit.z + Math.cos(unit.facing) * 0.25 } : { x: node.x - Math.sin(node.hitFrom) * 0.18, z: node.z - Math.cos(node.hitFrom) * 0.18 };
    const fx: FxName = farm ? (unit.act === 'sow' ? 'dust' : 'wheat') : resource === 'wood' ? 'wood' : resource === 'food' ? 'berry' : resource;
    this.events.push({ type: 'fx', fx, x: at.x, z: at.z, h: resource === 'wood' ? 0.7 : 0.35, angle: node.hitFrom + Math.PI });
    this.events.push({ type: 'sfx', name: farm ? 'reap' : resource === 'wood' ? 'chop' : resource === 'food' ? 'pick' : 'mine', x: at.x, z: at.z, volume: 0.32 });
    if (farm && unit.actCount % 4 === 0) unit.spotFor = 0;
    if (node.amount > 0.001) return;
    node.amount = 0;
    if (farm && this.replant(farm, node)) return;
    node.depleted = true;
    node.depletedAt = this.time;
    this.nodesDirty = true;
    this.markGridDirty();
    if (resource === 'wood') {
      this.events.push({ type: 'fx', fx: 'timber', x: node.x, z: node.z, angle: node.hitFrom });
      this.events.push({ type: 'sfx', name: 'timber', x: node.x, z: node.z, volume: 0.5 });
    }
  }

  /** A tired field is sown again. With wood for hurdles and tools it gives a full crop, without it a thin one: nobody starves for want of a tree. */
  private replant(farm: Building, node: ResourceNode): boolean {
    farm.farmMax = Math.round(this.farmYield(farm.owner) * (this.spend(farm.owner, FARM_REPLANT) ? 1 : 0.35));
    farm.farmAmount = farm.farmMax;
    node.amount = node.maxAmount = farm.farmMax;
    return true;
  }

  private farmYield(owner: Owner): number {
    return (this.hasTech(owner, 'heavyplow') ? 450 : 300) * (this.civ(owner).rules.farm ?? 1);
  }

  private canWorkAt(unit: Unit, target: number, x: number, z: number, room = 0.5): boolean {
    for (const other of this.unitHash.queryCircle(x, z, room)) if (other !== unit && (other.spotFor === target || other.speed === 0) && other.owner === unit.owner) return false;
    for (const other of this.units) if (other !== unit && other.spotFor === target && other.phase !== 'dead' && distanceSq(other.spotX, other.spotZ, x, z) < room * room) return false;
    return true;
  }

  private chooseWorkSpot(unit: Unit, node: ResourceNode): boolean {
    let best = Infinity;
    const consider = (x: number, z: number, bias: number, room?: number) => {
      const score = distance(unit.x, unit.z, x, z) + bias;
      if (score >= best || !this.standable(x, z, 0.16, unit.owner) || !this.canWorkAt(unit, node.id, x, z, room)) return;
      best = score;
      unit.spotX = x;
      unit.spotZ = z;
    };
    if (node.id < 0) {
      const row = Math.floor(unit.actCount / 4) % 3;
      for (let i = 0; i < 9; i++) consider(node.x - 0.6 + (i % 3) * 0.6, node.z - 0.55 + Math.floor(i / 3) * 0.55, i % 3 === row ? 0 : 3, 0.4);
    } else {
      const start = angleTo(node.x, node.z, unit.x, unit.z);
      const reach = WORK_DISTANCE[node.resource];
      for (let i = 0; i < 12; i++) {
        const a = start + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 6;
        // The view never turns: whoever can choose works on the side that is seen.
        consider(node.x + Math.sin(a) * reach, node.z + Math.cos(a) * reach, Math.max(0, Math.sin(a) - Math.cos(a) + 0.35) * 0.9, 0.42);
      }
    }
    if (best === Infinity) return false;
    unit.spotFor = node.id;
    unit.stuck = 0;
    return true;
  }

  /** The deposit is buried in the forest or crowded: remember it and look for the next one. */
  private rerouteGatherer(unit: Unit, stuck: ResourceNode): void {
    let banned = this.banned.get(unit.id);
    if (!banned) this.banned.set(unit.id, (banned = new Set()));
    banned.add(stuck.id);
    unit.spotFor = 0;
    unit.stuck = 0;
    const next = this.nearestNode(stuck.resource, unit, 26, banned);
    if (next) {
      unit.task = { type: 'gather', nodeId: next.id };
      this.resetPath(unit);
      return;
    }
    this.banned.delete(unit.id);
    unit.task = null;
    unit.phase = 'idle';
    if (unit.owner === 0) this.alert('sim.unreachable', 'warn');
  }

  private nearestNode(resource: ResourceType, from: Vec2, radius: number, banned?: Set<number>): ResourceNode | null {
    let best: ResourceNode | null = null;
    let bestDist = Infinity;
    for (const node of this.nodeHash.queryCircle(from.x, from.z, radius)) {
      if (node.depleted || node.resource !== resource || banned?.has(node.id)) continue;
      if (node.id < 0 && this.farmWorkers(node.id) >= 2) continue;
      const d = distanceSq(from.x, from.z, node.x, node.z) + (node.id < 0 ? 9 : 0);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  private farmWorkers(nodeId: number): number {
    let count = 0;
    for (const unit of this.units) if (unit.task?.type === 'gather' && unit.task.nodeId === nodeId) count++;
    return count;
  }

  private seekNextNode(unit: Unit, resource: ResourceType, x: number, z: number): void {
    const banned = this.banned.get(unit.id);
    const best = this.nearestNode(resource, { x, z }, 9, banned) ?? this.nearestNode(resource, unit, 30, banned);
    unit.spotFor = 0;
    this.resetPath(unit);
    if (best) {
      unit.task = { type: 'gather', nodeId: best.id };
      unit.phase = 'move';
      return;
    }
    unit.task = null;
    unit.phase = 'idle';
    if (unit.owner === 0) this.alert('sim.exhausted', 'warn', { resource: `$res.${resource}` }, unit);
  }

  private returnResources(unit: Unit, dt: number): void {
    const resource = unit.carrying;
    const dropoff = resource && unit.carryAmount > 0.01 ? this.findNearestDropoff(unit.owner, resource, unit.x, unit.z) : null;
    if (!dropoff) {
      unit.phase = 'idle';
      if (resource && unit.owner === 0 && this.tick % 200 === 0) this.alert('sim.noDropoff', 'warn');
      return;
    }
    unit.phase = 'return';
    if (!this.goToBuilding(unit, dropoff, 0.24, dt, this.getUnitSpeed(unit) * 0.88)) return;
    this.startAction(unit, DROP_CLIP[resource!], 'drop', dropoff.id, 1.2);
  }

  private dropHit(unit: Unit): void {
    const resource = unit.carrying;
    const amount = Math.round(unit.carryAmount);
    unit.carryAmount = 0;
    unit.carrying = null;
    unit.spotFor = 0;
    if (!resource || !amount) return;
    this.addResource(unit.owner, resource, amount);
    this.events.push({ type: 'sfx', name: 'deposit', x: unit.x, z: unit.z, volume: 0.25 });
    if (unit.owner === 0) this.events.push({ type: 'popup', text: `+${amount}`, x: unit.x, z: unit.z, kind: 'resource', resource });
  }

  // ───────────────────────────────── Construction ─────────────────────────────────

  private updateConstruction(unit: Unit, dt: number): void {
    if (unit.task?.type !== 'build') return;
    const building = this.getBuilding(unit.task.buildingId);
    if (!this.isBuildingAlive(building) || (building.complete && building.hp >= building.maxHp - 1)) {
      unit.task = null;
      unit.phase = 'idle';
      unit.buildTargetId = 0;
      unit.spotFor = 0;
      this.nextJob(unit, building);
      return;
    }
    if (!this.goToBuilding(unit, building, BUILDING_DEFS[building.kind].blocksPath ? 0.24 : 0.1, dt)) {
      unit.phase = 'move';
      if (unit.stuck > 5) {
        unit.task = null;
        unit.phase = 'idle';
        unit.spotFor = 0;
        if (unit.owner === 0) this.alert('sim.unreachable', 'warn');
      }
      return;
    }
    unit.phase = 'build';
    if (building.complete && this.economies[unit.owner].wood < 1) return;
    this.startAction(unit, building.progress < 0.3 || building.size === 1 ? 'hammer_low' : 'hammer', 'build', building.id, 0.94 + (unit.id % 5) * 0.03);
  }

  /** After a building: the next foundation nearby, the field just laid, or the deposit beside a new camp. */
  private nextJob(unit: Unit, done: Building | undefined): void {
    let best: Building | null = null;
    let bestDist = 12 * 12;
    for (const other of this.buildings) {
      if (other.owner !== unit.owner || other.complete) continue;
      const d = distanceSq(unit.x, unit.z, other.x, other.z);
      if (d < bestDist) {
        best = other;
        bestDist = d;
      }
    }
    if (best) return this.orderBuild([unit.id], best.id);
    if (!done?.complete) return;
    if (done.kind === 'farm' && this.farmWorkers(-done.id) === 0) return this.orderGather([unit.id], -done.id);
    const drops = BUILDING_DEFS[done.kind].dropoff;
    if (!drops || drops === 'all') return;
    for (const resource of drops) {
      const node = this.nearestNode(resource, unit, 8);
      if (node) return this.orderGather([unit.id], node.id);
    }
  }

  /** Hands behind the back and plenty of opinions: some builders work better when they are watched. */
  private advice(building: Building): number {
    const { onlookers } = this.civ(building.owner).rules;
    if (!onlookers) return 1;
    let eyes = 0;
    for (const other of this.unitHash.queryCircle(building.x, building.z, 4 + building.size / 2))
      if (other.owner === building.owner && other.kind === 'villager' && other.phase !== 'build' && this.isUnitAlive(other)) eyes++;
    return 1 + onlookers * Math.min(5, eyes);
  }

  private buildHit(unit: Unit): void {
    const building = this.getBuilding(unit.actTarget);
    if (!this.isBuildingAlive(building)) return;
    const { dur } = clipTime('human', unit.act);
    let hands = 0;
    for (const other of this.units) if (other.task?.type === 'build' && other.task.buildingId === building.id && other.phase === 'build') hands++;
    // Each extra pair of hands helps, but less than the first.
    const share = (this.advice(building) * this.clockwork(building.owner) * dur * (1 + (Math.max(1, hands) - 1) * 0.6)) / Math.max(1, hands) / (BUILDING_DEFS[building.kind].buildTime * (this.civ(building.owner).rules.buildTime ?? 1));
    const at = { x: unit.x + Math.sin(unit.facing) * 0.42, z: unit.z + Math.cos(unit.facing) * 0.42 };
    this.events.push({ type: 'fx', fx: 'build', x: at.x, z: at.z, h: unit.act === 'hammer' ? 0.9 : 0.1 });
    this.events.push({ type: 'sfx', name: 'hammer', x: unit.x, z: unit.z, volume: 0.35 });
    if (building.complete) {
      if (this.economies[building.owner].wood < 0.6) return;
      this.economies[building.owner].wood -= 0.4;
      building.hp = Math.min(building.maxHp, building.hp + building.maxHp * share * 0.45);
      return;
    }
    this.raiseWalls(building, share * (this.hasTech(building.owner, 'crane') ? 1.3 : 1));
  }

  private raiseWalls(building: Building, share: number): void {
    if (!building.solid) {
      building.solid = true;
      this.markGridDirty();
    }
    const before = building.progress;
    building.progress = Math.min(1, building.progress + share);
    building.hp = Math.min(building.maxHp, building.hp + building.maxHp * (building.progress - before) * 1.12);
    if (building.progress < 1) return;
    building.complete = true;
    this.stats[building.owner].buildingsBuilt++;
    if (building.kind === 'farm') this.registerFarmNode(building);
    this.events.push({ type: 'buildingComplete', owner: building.owner, kind: building.kind });
    this.events.push({ type: 'sfx', name: 'buildDone', x: building.x, z: building.z });
    if (building.owner === 0 && building.kind !== 'wall') this.alert('sim.built', 'good', { name: `$b.${building.kind}` }, building);
    this.markGridDirty();
  }

  private updateGarrisoning(unit: Unit, dt: number): void {
    if (unit.task?.type !== 'garrison') return;
    const building = this.getBuilding(unit.task.buildingId);
    if (!this.isBuildingAlive(building) || !building.complete || building.garrison.length >= GARRISON[building.kind]!) {
      unit.task = null;
      unit.phase = 'idle';
      return;
    }
    const door = this.doorstep(building);
    unit.phase = 'move';
    if (!this.moveTo(unit, door.x, door.z, 0.5, dt) && !this.crowdedOut(unit, door.x, door.z)) return;
    building.garrison.push(unit.id);
    building.doorAt = this.time;
    unit.garrisonedIn = building.id;
    unit.phase = 'garrisoned';
    unit.task = null;
    unit.path = [];
    unit.x = unit.prevX = building.x;
    unit.z = unit.prevZ = building.z;
  }

  // ───────────────────────────────── Movement ─────────────────────────────────

  private resetPath(unit: Unit): void {
    unit.path = [];
    unit.pathIndex = 0;
    unit.pathToken++;
    unit.pathPending = false;
    unit.pathCooldown = 0;
    unit.stuck = 0;
  }

  private requestPath(unit: Unit, x: number, z: number): void {
    if (unit.pathPending || unit.pathCooldown > 0) return;
    unit.pathPending = true;
    unit.pathCooldown = 0.6;
    unit.pathGoalX = x;
    unit.pathGoalZ = z;
    const token = ++unit.pathToken;
    void this.pathing.findPath(unit.x, unit.z, x, z, unit.owner).then((path) => {
      if (unit.pathToken !== token) return;
      unit.path = path;
      unit.pathIndex = 0;
      unit.pathPending = false;
    });
  }

  /** Walks to a point: straight if the way is clear, otherwise along a path. True once there. */
  private moveTo(unit: Unit, x: number, z: number, stop: number, dt: number, speed = this.getUnitSpeed(unit)): boolean {
    const dist = distance(unit.x, unit.z, x, z);
    if (dist <= stop) {
      unit.path = [];
      unit.stuck = 0;
      return true;
    }
    let tx = x;
    let tz = z;
    const direct = dist < 1.8 ? this.segmentClear(unit, x, z) : dist < 14 && this.lineWalkable(unit.x, unit.z, x, z, unit.owner);
    if (direct) unit.path = [];
    else {
      if (unit.path.length && distanceSq(unit.pathGoalX, unit.pathGoalZ, x, z) > 1) unit.path = [];
      while (unit.pathIndex < unit.path.length && distance(unit.x, unit.z, unit.path[unit.pathIndex]!.x, unit.path[unit.pathIndex]!.z) < 0.4) unit.pathIndex++;
      const waypoint = unit.path[unit.pathIndex];
      if (!waypoint) {
        unit.path = [];
        unit.pathIndex = 0;
        this.requestPath(unit, x, z);
        unit.stuck += dt;
        if (unit.stuck > 1) this.squeeze(unit, x, z, speed * 0.45 * dt);
        return false;
      }
      tx = waypoint.x;
      tz = waypoint.z;
    }
    const left = distance(unit.x, unit.z, tx, tz);
    const before = left;
    this.steer(unit, (tx - unit.x) / left, (tz - unit.z) / left, Math.min(speed, direct ? left / dt : speed), dt);
    const gained = before - distance(unit.x, unit.z, tx, tz);
    unit.stuck = gained > speed * dt * 0.35 ? Math.max(0, unit.stuck - dt * 2) : unit.stuck + dt;
    if (unit.stuck > 1.2 && !direct) unit.path = [];
    return distance(unit.x, unit.z, x, z) <= stop;
  }

  /** No way out of a gap among trees or rocks: push through them, never through walls. */
  private squeeze(unit: Unit, x: number, z: number, step: number): void {
    const heading = angleTo(unit.x, unit.z, x, z);
    for (const bend of [0, 0.7, -0.7, 1.4, -1.4]) {
      const px = unit.x + Math.sin(heading + bend) * step;
      const pz = unit.z + Math.cos(heading + bend) * step;
      const value = this.walkBlocked[Math.floor(pz) * this.size + Math.floor(px)];
      if (value !== 0 && value !== NODE && value !== GATE + unit.owner) continue;
      unit.x = px;
      unit.z = pz;
      unit.facing = turnTowards(unit.facing, heading, 0.3);
      unit.travel += step;
      return;
    }
  }

  /** One step: turns the body, keeps clear of the others, slides along obstacles. */
  private steer(unit: Unit, dirX: number, dirZ: number, speed: number, dt: number): void {
    let pushX = 0;
    let pushZ = 0;
    for (const other of this.unitHash.queryCircle(unit.x, unit.z, 1.1)) {
      if (other === unit) continue;
      const dx = unit.x - other.x;
      const dz = unit.z - other.z;
      const min = unit.radius + other.radius + 0.06;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.001;
      const strength = (min - d) / min;
      const ahead = -(dx * dirX + dz * dirZ) / d;
      // Step around whoever is in front instead of pushing through.
      const side = ahead > 0.2 ? (dx * dirZ - dz * dirX > 0 ? 1 : -1) * ahead * 0.9 : 0;
      pushX += (dx / d + dirZ * side) * strength;
      pushZ += (dz / d - dirX * side) * strength;
    }
    const wild = unit.stuck > 0.8 ? 2.2 : 1.3;
    let moveX = dirX + pushX * wild;
    let moveZ = dirZ + pushZ * wild;
    const len = Math.hypot(moveX, moveZ);
    if (len < 0.0001) return;
    moveX /= len;
    moveZ /= len;
    const heading = Math.atan2(moveX, moveZ);
    const turn = unit.kind === 'ram' ? 1.6 : unit.kind === 'scout' ? 5 : 9;
    unit.facing = turnTowards(unit.facing, heading, turn * dt);
    const off = Math.abs(shortestAngle(unit.facing, heading));
    const step = speed * dt * (off > 1.6 ? 0.1 : off > 0.6 ? 0.55 : 1) * Math.min(1, len + 0.15);
    const x = unit.x + moveX * step;
    const z = unit.z + moveZ * step;
    const r = Math.min(0.24, unit.radius * 0.7);
    const trapped = !this.standable(unit.x, unit.z, r, unit.owner);
    const ok = (px: number, pz: number) => (trapped ? this.tileOpen(px, pz, unit.owner) || !this.tileOpen(unit.x, unit.z, unit.owner) : this.standable(px, pz, r, unit.owner));
    const fromX = unit.x;
    const fromZ = unit.z;
    if (ok(x, z)) {
      unit.x = x;
      unit.z = z;
    } else {
      // Feel along the obstacle, first on the side of the open tile one is standing in.
      const inX = Math.floor(unit.x) + 0.5 - unit.x;
      const inZ = Math.floor(unit.z) + 0.5 - unit.z;
      const side = moveZ * inX - moveX * inZ >= 0 ? 1 : -1;
      let found = false;
      for (const bend of [0.6, -0.6, 1.1, -1.1, 1.57, -1.57]) {
        const a = heading + bend * side;
        const px = unit.x + Math.sin(a) * step * 0.85;
        const pz = unit.z + Math.cos(a) * step * 0.85;
        if (!ok(px, pz)) continue;
        unit.x = px;
        unit.z = pz;
        found = true;
        break;
      }
      if (!found) return;
    }
    const moved = distance(fromX, fromZ, unit.x, unit.z);
    unit.speed = moved / dt;
    unit.travel += moved;
  }

  /** Someone standing in the way shuffles aside. */
  private makeRoom(unit: Unit, dt: number): void {
    if (unit.phase !== 'idle') return;
    let pushX = 0;
    let pushZ = 0;
    for (const other of this.unitHash.queryCircle(unit.x, unit.z, 1)) {
      if (other === unit) continue;
      const min = (unit.radius + other.radius) * 0.95;
      const d = distance(unit.x, unit.z, other.x, other.z);
      if (d >= min) continue;
      const a = d < 0.01 ? unit.id * 2.4 : Math.atan2(unit.x - other.x, unit.z - other.z);
      pushX += Math.sin(a) * (min - d);
      pushZ += Math.cos(a) * (min - d);
    }
    const len = Math.hypot(pushX, pushZ);
    if (len < 0.03) return;
    const step = Math.min(0.9 * dt, len);
    const x = unit.x + (pushX / len) * step;
    const z = unit.z + (pushZ / len) * step;
    if (!this.standable(x, z, 0.2, unit.owner)) return;
    unit.x = x;
    unit.z = z;
  }

  /** Nearest free place along the walls of a building; the choice is kept while walking there. */
  private goToBuilding(unit: Unit, building: Building, gap: number, dt: number, speed = this.getUnitSpeed(unit)): boolean {
    const key = 1_000_000 + building.id;
    if (unit.spotFor !== key || unit.stuck > 1.5) {
      const half = building.size / 2 + gap;
      let best = Infinity;
      const stuck = unit.spotFor === key ? { x: unit.spotX, z: unit.spotZ } : null;
      const near = this.closestPoint(building, unit.x, unit.z, gap);
      const n = Math.max(3, Math.round(half / 0.32));
      const consider = (x: number, z: number) => {
        let score = distance(unit.x, unit.z, x, z) + (unit.kind === 'villager' && (x > building.x + building.size / 2 || z < building.z - building.size / 2) ? 1.6 : 0);
        if (score >= best || !this.standable(x, z, 0.14, unit.owner)) return;
        if (stuck && distance(stuck.x, stuck.z, x, z) < 0.5) return;
        if (!this.canWorkAt(unit, key, x, z, unit.kind === 'ram' ? 1 : 0.42)) score += 6;
        if (score >= best) return;
        best = score;
        unit.spotX = x;
        unit.spotZ = z;
      };
      consider(near.x, near.z);
      for (let i = -n; i <= n; i++) {
        const t = (i / n) * (building.size / 2 - 0.12);
        consider(building.x + t, building.z - half);
        consider(building.x + t, building.z + half);
        consider(building.x - half, building.z + t);
        consider(building.x + half, building.z + t);
      }
      const wait = unit.stuck;
      if (best === Infinity) {
        unit.spotX = near.x;
        unit.spotZ = near.z;
      }
      unit.spotFor = key;
      this.resetPath(unit);
      unit.stuck = stuck ? wait * 0.6 : 0;
    }
    if (!this.moveTo(unit, unit.spotX, unit.spotZ, 0.06, dt, speed)) return false;
    const focus = this.closestPoint(building, unit.x, unit.z, -0.4);
    const facing = angleTo(unit.x, unit.z, focus.x, focus.z);
    if (Math.abs(shortestAngle(unit.facing, facing)) < 0.3) return true;
    unit.facing = turnTowards(unit.facing, facing, dt * (unit.kind === 'ram' ? 1.4 : 9));
    return false;
  }

  /** Point of the footprint (grown by `gap`) closest to a position. */
  private closestPoint(building: Building, x: number, z: number, gap: number): Vec2 {
    const half = building.size / 2 + gap;
    const dx = x - building.x;
    const dz = z - building.z;
    if (Math.abs(dx) < half && Math.abs(dz) < half && gap > 0) {
      return Math.abs(dx) > Math.abs(dz) ? { x: building.x + Math.sign(dx || 1) * half, z } : { x, z: building.z + Math.sign(dz || 1) * half };
    }
    return { x: building.x + clamp(dx, -half, half), z: building.z + clamp(dz, -half, half) };
  }

  private distanceToBuilding(x: number, z: number, building: Building): number {
    const half = building.size / 2;
    return Math.hypot(Math.max(0, Math.abs(x - building.x) - half), Math.max(0, Math.abs(z - building.z) - half));
  }

  /** Ranks across the line of march: spears and swords in front, bows behind, engines last. */
  private formation(units: Unit[], x: number, z: number): Map<Unit, { x: number; z: number; face: number }> {
    const cx = units.reduce((sum, unit) => sum + unit.x, 0) / units.length;
    const cz = units.reduce((sum, unit) => sum + unit.z, 0) / units.length;
    const far = distance(cx, cz, x, z) > 1.5;
    const face = far ? angleTo(cx, cz, x, z) : (units[0]?.facing ?? 0);
    const forward = { x: Math.sin(face), z: Math.cos(face) };
    const side = { x: forward.z, z: -forward.x };
    const order: UnitKind[] = ['spearman', 'militia', 'scout', 'villager', 'archer', 'ram'];
    const sorted = [...units].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.id - b.id);
    const columns = Math.max(2, Math.ceil(Math.sqrt(units.length * 1.9)));
    const gap = units.some((unit) => unit.kind === 'ram') ? 1.3 : units.some((unit) => unit.kind === 'scout') ? 0.98 : 0.74;
    const rows = Math.ceil(units.length / columns);
    const places = new Map<Unit, { x: number; z: number; face: number }>();
    for (let row = 0; row < rows; row++) {
      const rank = sorted.slice(row * columns, (row + 1) * columns).sort((a, b) => (a.x - b.x) * side.x + (a.z - b.z) * side.z);
      rank.forEach((unit, i) => {
        const across = (i - (rank.length - 1) / 2) * gap;
        const back = ((rows - 1) / 2 - row) * gap;
        const px = clamp(x + side.x * across + forward.x * back, 0.4, this.size - 0.4);
        const pz = clamp(z + side.z * across + forward.z * back, 0.4, this.size - 0.4);
        const open = this.standable(px, pz, 0.2, unit.owner) ? { x: px, z: pz } : this.findOpenSpawn(px, pz);
        places.set(unit, { ...open, face });
      });
    }
    return places;
  }

  // ───────────────────────────────── Combat ─────────────────────────────────

  private getAutoTarget(unit: Unit): { type: 'unit'; unit: Unit } | { type: 'building'; building: Building } | null {
    if (!unit.autoTargetType) return null;
    if (unit.autoTargetType === 'unit') {
      const target = this.getUnit(unit.autoTargetId);
      if (this.isUnitAlive(target) && !target.garrisonedIn) return { type: 'unit', unit: target };
    } else {
      const target = this.getBuilding(unit.autoTargetId);
      if (this.isBuildingAlive(target)) return { type: 'building', building: target };
    }
    this.clearAutoTarget(unit);
    unit.retargetTimer = 0;
    return null;
  }

  private clearAutoTarget(unit: Unit): void {
    unit.autoTargetId = 0;
    unit.autoTargetType = null;
    unit.retargetTimer = 0.35;
  }

  private tooFar(unit: Unit, target: Vec2): boolean {
    if (unit.stance === 'standground') return distance(unit.x, unit.z, target.x, target.z) > this.getUnitRange(unit.owner, unit.kind) + 2.5;
    if (unit.task) return false;
    return distance(unit.homeX, unit.homeZ, target.x, target.z) > (unit.stance === 'defensive' ? 9 : 16);
  }

  private acquireAutoTarget(unit: Unit): void {
    if (unit.retargetTimer > 0) return;
    unit.retargetTimer = 0.5;
    const range = this.getUnitRange(unit.owner, unit.kind);
    const radius = unit.stance === 'aggressive' ? 8 : unit.stance === 'defensive' ? 6.5 : range + 0.6;
    if (unit.kind !== 'ram') {
      let best: Unit | null = null;
      let bestScore = Infinity;
      for (const candidate of this.unitHash.queryCircle(unit.x, unit.z, radius)) {
        if (candidate.owner === unit.owner || !this.isUnitAlive(candidate)) continue;
        if (this.tooFar(unit, candidate) || (unit.owner === 0 && !this.isTileVisible(candidate.x, candidate.z))) continue;
        let score = distanceSq(unit.x, unit.z, candidate.x, candidate.z);
        if (candidate.kind === 'villager') score += 8;
        if (candidate.kind === 'ram') score += unit.kind === 'archer' ? 30 : -4;
        if ((UNIT_DEFS[unit.kind].bonuses[candidate.kind] ?? 1) > 1.4) score -= 8;
        if (score < bestScore) {
          bestScore = score;
          best = candidate;
        }
      }
      if (best) {
        unit.autoTargetId = best.id;
        unit.autoTargetType = 'unit';
        return;
      }
    }
    // Exposed buildings are attacked only on the march, or by engines.
    if (unit.kind !== 'ram' && !(unit.task?.type === 'move' && unit.task.attackMove)) return;
    let target: Building | null = null;
    let targetScore = Infinity;
    for (const candidate of this.buildings) {
      if (candidate.owner === unit.owner) continue;
      const d = this.distanceToBuilding(unit.x, unit.z, candidate);
      if (d > radius || (unit.owner === 0 && !this.isTileExplored(candidate.x, candidate.z))) continue;
      const score = d + (candidate.kind === 'wall' ? 7 : candidate.kind === 'gate' ? 4 : candidate.kind === 'tower' ? -1 : 0);
      if (score < targetScore) {
        targetScore = score;
        target = candidate;
      }
    }
    if (!target) return;
    unit.autoTargetId = target.id;
    unit.autoTargetType = 'building';
  }

  private dropTarget(unit: Unit): void {
    this.clearAutoTarget(unit);
    if (unit.task?.type === 'attack') unit.task = null;
    unit.phase = 'idle';
  }

  private engageUnit(unit: Unit, target: Unit, dt: number): void {
    if (!this.isUnitAlive(target) || target.garrisonedIn || unit.kind === 'ram') return this.dropTarget(unit);
    unit.autoTargetId = target.id;
    unit.autoTargetType = 'unit';
    const archer = UNIT_DEFS[unit.kind].projectile;
    const range = this.getUnitRange(unit.owner, unit.kind) + (archer ? 0 : Math.max(0, target.radius - 0.28));
    const dist = distance(unit.x, unit.z, target.x, target.z);
    if (dist > range) {
      unit.phase = 'move';
      if (unit.stance === 'standground' && unit.task?.type !== 'attack') {
        unit.phase = 'idle';
        return;
      }
      // Soldiers break into a run for the last stretch; horses charge.
      const rush = archer ? 1 : unit.kind === 'scout' ? 1.45 : 1.38;
      this.moveTo(unit, target.x, target.z, range * 0.94, dt, this.getUnitSpeed(unit) * (dist < 6 ? rush : 1));
      if (unit.stuck > 1.6) {
        unit.stuck = 0;
        if (!this.breakThrough(unit)) {
          const task = unit.task;
          this.dropTarget(unit);
          if (task?.type === 'attack') unit.task = task;
        }
      }
      return;
    }
    unit.phase = 'attack';
    unit.stuck = 0;
    if (!archer && dist < 0.45) {
      this.steer(unit, (unit.x - target.x) / (dist || 1), (unit.z - target.z) / (dist || 1), 0.4, dt);
      unit.speed = 0;
    }
    const facing = angleTo(unit.x, unit.z, target.x, target.z);
    unit.facing = turnTowards(unit.facing, facing, dt * 8);
    if (unit.attackCooldown > 0 || Math.abs(shortestAngle(unit.facing, facing)) > 0.5) return;
    this.strike(unit, target.id);
  }

  /** The way is walled off: turn on the nearest stretch of wall. */
  private breakThrough(unit: Unit): boolean {
    let best: Building | null = null;
    let bestDist = 5;
    for (const candidate of this.buildings) {
      if (candidate.owner === unit.owner || (candidate.kind !== 'wall' && candidate.kind !== 'gate')) continue;
      const d = this.distanceToBuilding(unit.x, unit.z, candidate);
      if (d < bestDist) {
        bestDist = d;
        best = candidate;
      }
    }
    if (!best) return false;
    if (unit.task?.type === 'attack') unit.task = null;
    unit.autoTargetId = best.id;
    unit.autoTargetType = 'building';
    return true;
  }

  private engageBuilding(unit: Unit, target: Building, dt: number): void {
    if (!this.isBuildingAlive(target)) return this.dropTarget(unit);
    unit.autoTargetId = target.id;
    unit.autoTargetType = 'building';
    // Soldiers hacking at a wall still answer whoever attacks them.
    if (unit.kind !== 'ram' && unit.task?.type !== 'attack' && unit.retargetTimer <= 0) {
      const foe = this.findNearestEnemy(unit.owner, unit.x, unit.z, 5, 'unit') as Unit | null;
      if (foe && foe.kind !== 'villager' && (unit.owner !== 0 || this.isTileVisible(foe.x, foe.z))) {
        unit.autoTargetId = foe.id;
        unit.autoTargetType = 'unit';
        return;
      }
      unit.retargetTimer = 0.6;
    }
    unit.phase = 'move';
    if (UNIT_DEFS[unit.kind].projectile) {
      if (this.distanceToBuilding(unit.x, unit.z, target) > this.getUnitRange(unit.owner, unit.kind) - 0.3) {
        const near = this.closestPoint(target, unit.x, unit.z, 0.3);
        this.moveTo(unit, near.x, near.z, 0.4, dt);
        if (unit.stuck > 2 && !this.breakThrough(unit)) this.dropTarget(unit);
        return;
      }
    } else {
      const gap = unit.kind === 'ram' ? 0.95 : unit.kind === 'scout' ? 0.62 : unit.kind === 'spearman' ? 0.75 : 0.42;
      if (!this.goToBuilding(unit, target, gap, dt)) {
        if (unit.stuck > 3) {
          const walled = target.kind !== 'wall' && target.kind !== 'gate' && this.breakThrough(unit);
          if (!walled) this.dropTarget(unit);
          unit.stuck = 0;
          unit.spotFor = 0;
        }
        return;
      }
    }
    unit.phase = 'attack';
    const focus = this.closestPoint(target, unit.x, unit.z, -0.4);
    unit.facing = turnTowards(unit.facing, angleTo(unit.x, unit.z, focus.x, focus.z), dt * 7);
    if (unit.attackCooldown <= 0) this.strike(unit, target.id);
  }

  private strike(unit: Unit, targetId: number): void {
    const clips = ATTACK_CLIPS[unit.kind];
    this.startAction(unit, clips[unit.actCount % clips.length]!, 'attack', targetId);
    unit.attackCooldown = ATTACK_PERIOD[unit.kind] * (unit.slowUntil > this.time ? 1.3 : 1);
  }

  /** Damage after armour. Rams shrug off arrows; blows from higher ground hit harder. */
  private damageAgainst(attack: number, target: Unit, source: 'melee' | 'arrow', factor: number): number {
    let armor = this.getUnitArmor(target.owner, target.kind);
    if (target.kind === 'ram' && source === 'arrow') armor += 9;
    return Math.max(1, attack * factor - armor);
  }

  /** How much harder a soldier strikes out of rage, or because its comrades are close. */
  private ardour(unit: Unit): number {
    return this.zeal(unit) * (this.boon(unit)?.attack ?? 1);
  }

  private zeal(unit: Unit): number {
    const { rage, flock, homeland } = this.civ(unit.owner).rules;
    if (unit.kind === 'villager' || unit.kind === 'ram' || (!rage && !flock && !homeland)) return 1;
    if (homeland) return this.nearHome(unit) ? 1 + Math.max(homeland, this.powers[unit.owner].homeland ?? 0) : 1;
    if (rage) return 1 + rage * (1 - unit.hp / unit.maxHp);
    return 1 + flock! * clamp(this.mates(unit, 3), 0, 6);
  }

  private mates(unit: Unit, reach: number): number {
    let mates = -1;
    for (const other of this.unitHash.queryCircle(unit.x, unit.z, reach)) if (other.owner === unit.owner && other.kind !== 'villager' && other.kind !== 'ram' && this.isUnitAlive(other)) mates++;
    return mates;
  }

  /** What is left of a blow after shields, shells and the walls of home. */
  private guard(unit: Unit, source: 'melee' | 'arrow'): number {
    const { testudo, shell, homeland } = this.civ(unit.owner).rules;
    let left = 1 - (this.powers[unit.owner].ward ?? 0);
    const boon = this.boon(unit);
    if (boon) left *= (1 - (boon.ward ?? 0)) * (source === 'arrow' ? 1 - (boon.arrows ?? 0) : 1);
    if (unit.kind === 'villager' || unit.kind === 'ram') return left;
    if (testudo && source === 'arrow' && (unit.kind === 'militia' || unit.kind === 'spearman') && this.mates(unit, 2) >= 2) left *= 1 - testudo;
    if (shell && unit.hp < unit.maxHp * 0.5) left *= 1 - shell;
    if (homeland && this.nearHome(unit)) left *= 1 - Math.max(homeland, this.powers[unit.owner].homeland ?? 0);
    return left;
  }

  private attackHit(unit: Unit): void {
    const def = UNIT_DEFS[unit.kind];
    const attack = this.getUnitAttack(unit.owner, unit.kind) * this.ardour(unit);
    if (unit.autoTargetType === 'building') {
      const target = this.getBuilding(unit.actTarget);
      if (!this.isBuildingAlive(target)) return;
      if (def.projectile) {
        const at = this.closestPoint(target, unit.x, unit.z, -0.3);
        this.spawnProjectile(unit.owner, unit.x, unit.z, { id: target.id, ...at }, 'building', attack * (def.bonuses.building ?? 1), 'arrow', true, 1.4);
        this.events.push({ type: 'sfx', name: 'bow', x: unit.x, z: unit.z, volume: 0.28 });
        return;
      }
      const at = this.closestPoint(target, unit.x, unit.z, 0);
      this.events.push({ type: 'fx', fx: unit.kind === 'ram' ? 'smash' : 'build', x: at.x, z: at.z, h: 0.8, angle: unit.facing + Math.PI });
      this.events.push({ type: 'sfx', name: unit.kind === 'ram' ? 'ram' : 'chop', x: at.x, z: at.z, volume: unit.kind === 'ram' ? 0.6 : 0.25 });
      this.damageBuilding(target, attack * (def.bonuses.building ?? 1), unit.owner, unit);
      return;
    }
    const target = this.getUnit(unit.actTarget);
    if (!this.isUnitAlive(target) || target.garrisonedIn) return;
    let factor = def.bonuses[target.kind] ?? 1;
    if (unit.kind === 'spearman' && target.kind === 'scout' && this.hasTech(unit.owner, 'bracing')) factor *= 1.3;
    if (this.elevation(unit) - this.elevation(target) > 1) factor *= 1.25;
    if (def.projectile) {
      const dist = distance(unit.x, unit.z, target.x, target.z);
      const hit = !!this.civ(unit.owner).rules.trueShot || this.rng.chance(target.speed > 1.6 ? 0.68 : 0.85);
      const damage = this.damageAgainst(attack, target, 'arrow', factor);
      const miss = hit ? 0 : this.rng.range(0.4, 0.4 + dist * 0.12);
      const a = this.rng.range(0, 6.28);
      this.spawnProjectile(unit.owner, unit.x, unit.z, { id: target.id, x: target.x + Math.cos(a) * miss, z: target.z + Math.sin(a) * miss }, 'unit', damage, 'arrow', hit, 1.4);
      this.events.push({ type: 'sfx', name: 'bow', x: unit.x, z: unit.z, volume: 0.3 });
      return;
    }
    // The blow lands only if the other is still there.
    if (distance(unit.x, unit.z, target.x, target.z) > this.getUnitRange(unit.owner, unit.kind) + target.radius + 0.35) return;
    if (unit.kind === 'scout' && unit.travel - this.lastTravel(unit) > 3) factor *= 1.35;
    this.damageUnit(target, this.damageAgainst(attack, target, 'melee', factor), unit.owner, unit, 'melee', angleTo(target.x, target.z, unit.x, unit.z));
    this.events.push({ type: 'sfx', name: unit.kind === 'spearman' ? 'spear' : 'sword', x: target.x, z: target.z, volume: 0.28 });
  }

  private readonly travelMarks = new Map<number, number>();

  /** Distance covered since the previous blow: a horse at full tilt hits harder. */
  private lastTravel(unit: Unit): number {
    const last = this.travelMarks.get(unit.id) ?? unit.travel - 4;
    this.travelMarks.set(unit.id, unit.travel);
    return last;
  }

  elevation(at: Vec2): number {
    return groundHeight(this.map, at.x, at.z);
  }

  private spawnProjectile(
    owner: Owner, sx: number, sz: number, target: { id: number; x: number; z: number }, targetType: 'unit' | 'building',
    damage: number, kind: 'arrow' | 'tcarrow', hit: boolean, height: number,
  ): void {
    this.projectiles.push({
      id: this.nextProjectile++, owner, x: sx, z: sz, sx, sz, tx: target.x, tz: target.z, t: 0,
      duration: clamp(distance(sx, sz, target.x, target.z) / 11 + 0.12, 0.2, 1),
      damage, targetId: target.id, targetType, kind, hit, height,
    });
  }

  damageUnit(target: Unit, rawDamage: number, attackerOwner: Owner, attacker: Unit | null, source: 'melee' | 'arrow' = 'melee', from = 0): void {
    if (!this.isUnitAlive(target) || (target.owner === 0 && this.cheats.has('guard'))) return;
    const dodge = target.kind === 'villager' || target.kind === 'ram' ? 0 : Math.max(this.civ(target.owner).rules.dodge ?? 0, this.powers[target.owner].dodge ?? 0, this.boon(target)?.dodge ?? 0);
    if (dodge && this.rng.chance(dodge)) {
      target.lastDamageAt = this.time;
      if (this.isTileVisible(target.x, target.z)) this.events.push({ type: 'popup', text: '~', x: target.x, z: target.z, kind: 'info' });
      return;
    }
    const damage = Math.max(1, rawDamage * this.guard(target, source));
    const { paperwork } = this.civ(attackerOwner).rules;
    if (paperwork && attackerOwner !== target.owner) target.slowUntil = Math.max(target.slowUntil, this.time + paperwork);
    target.hp -= damage;
    target.lastDamageAt = this.time;
    target.hurtFrom = from;
    if (target.holdUntil > this.time && target.dozes) target.holdUntil = 0;
    this.events.push({ type: 'fx', fx: 'hit', x: target.x, z: target.z, h: 1.2, angle: from });
    this.events.push({ type: 'popup', text: `-${Math.round(damage)}`, x: target.x, z: target.z, kind: 'damage' });
    if (attacker && this.isUnitAlive(attacker)) {
      const busy = target.task?.type === 'move' && !target.task.attackMove;
      if (target.kind === 'villager') {
        target.autoTargetId = attacker.id;
        target.autoTargetType = 'unit';
      } else if (target.kind !== 'ram' && !busy && !target.act && target.task?.type !== 'attack' && this.rng.chance(0.5)) {
        target.autoTargetId = attacker.id;
        target.autoTargetType = 'unit';
      }
    }
    if (attackerOwner === 0) this.lastStrikeAt = this.time;
    this.lastFoe[target.owner] = attackerOwner;
    this.registerAttack(target.owner, target.x, target.z);
    if (target.hp > 0) return;
    if (this.getsUp(target)) return;
    this.killUnit(target, attackerOwner);
  }

  /** Some fall on their feet, but only once. */
  private getsUp(unit: Unit): boolean {
    const chance = Math.max(this.civ(unit.owner).rules.spareLife ?? 0, this.powers[unit.owner].spareLife ?? 0);
    if (!chance || unit.spared || unit.kind === 'ram' || !this.rng.chance(chance)) return false;
    unit.spared = true;
    unit.hp = unit.maxHp * 0.5;
    this.events.push({ type: 'fx', fx: 'heal', x: unit.x, z: unit.z, h: 1.8 });
    if (this.isTileVisible(unit.x, unit.z)) this.events.push({ type: 'popup', text: '★', x: unit.x, z: unit.z, kind: 'info' });
    return true;
  }

  private killUnit(unit: Unit, killer: Owner): void {
    if (unit.phase === 'dead') return;
    const { sprout } = this.civ(unit.owner).rules;
    if (sprout && unit.kind !== 'villager') {
      this.refund(unit.owner, this.getTrainCost(unit.kind, unit.owner), sprout);
      this.events.push({ type: 'fx', fx: 'spores', x: unit.x, z: unit.z });
    }
    if (killer !== unit.owner) this.spoils(unit, killer);
    unit.hp = 0;
    unit.phase = 'dead';
    unit.diedAt = this.time;
    unit.deathTimer = unit.garrisonedIn ? 0 : 7;
    unit.task = null;
    unit.path = [];
    unit.spotFor = 0;
    unit.garrisonedIn = 0;
    this.cancelAction(unit);
    this.travelMarks.delete(unit.id);
    this.banned.delete(unit.id);
    this.stats[unit.owner].unitsLost++;
    if (killer !== unit.owner) this.stats[killer].unitsKilled++;
    this.events.push({ type: 'fx', fx: unit.kind === 'ram' ? 'collapse' : 'death', x: unit.x, z: unit.z });
    this.events.push({ type: 'sfx', name: unit.kind === 'ram' ? 'collapse' : unit.kind === 'scout' ? 'horse' : 'death', x: unit.x, z: unit.z, volume: 0.3 });
  }

  /** What some peoples get out of a fallen enemy: its purse, or the enemy itself. */
  private spoils(unit: Unit, killer: Owner): void {
    const { plunder, recruit } = this.civ(killer).rules;
    if (plunder) this.refund(killer, this.getTrainCost(unit.kind, unit.owner), plunder);
    if (!recruit || unit.garrisonedIn || unit.kind === 'villager' || unit.kind === 'ram') return;
    if (this.population(killer) + this.joining.length < this.popCap(killer) && this.rng.chance(Math.max(recruit, this.powers[killer].recruit ?? 0))) this.joining.push({ owner: killer, kind: unit.kind, x: unit.x, z: unit.z });
  }

  /** Those who changed sides on the field. They wait for the end of the step, when nobody is counting the units. */
  private readonly joining: Array<{ owner: Owner; kind: UnitKind; x: number; z: number }> = [];

  private raiseFallen(): void {
    for (const { owner, kind, x, z } of this.joining) {
      const unit = this.createUnit(owner, kind, x, z);
      unit.hp = unit.maxHp * 0.5;
      this.events.push({ type: 'fx', fx: 'spores', x, z });
    }
    this.joining.length = 0;
  }

  damageBuilding(target: Building, rawDamage: number, attackerOwner: Owner, attacker: Unit | null): void {
    if (!this.isBuildingAlive(target) || (target.owner === 0 && this.cheats.has('guard'))) return;
    const damage = attacker?.kind === 'ram' ? rawDamage : Math.max(0.5, rawDamage - BUILDING_DEFS[target.kind].armor);
    target.hp -= damage;
    target.lastDamageAt = this.time;
    this.registerAttack(target.owner, target.x, target.z);
    if (target.hp <= 0) this.destroyBuilding(target, attackerOwner);
  }

  private destroyBuilding(target: Building, attackerOwner: Owner): void {
    if (target.destroyedAt >= 0) return;
    target.destroyedAt = this.time;
    target.hp = 0;
    this.stats[target.owner].buildingsLost++;
    if (attackerOwner !== target.owner) {
      this.stats[attackerOwner].razed[target.kind] = (this.stats[attackerOwner].razed[target.kind] ?? 0) + 1;
      const { plunder } = this.civ(attackerOwner).rules;
      if (plunder) this.refund(attackerOwner, BUILDING_DEFS[target.kind].cost, plunder);
    }
    for (const unitId of target.garrison) {
      const unit = this.getUnit(unitId);
      if (unit) {
        unit.garrisonedIn = 0;
        unit.x = target.x;
        unit.z = target.z;
        unit.hp = 0;
        this.killUnit(unit, attackerOwner);
      }
    }
    target.garrison.length = 0;
    this.removeBuilding(target);
    this.rubble.push({ id: this.nextRubble++, kind: target.kind, owner: target.owner, x: target.x, z: target.z, size: target.size, at: this.time, until: this.time + 22, progress: target.progress });
    this.events.push({ type: 'fx', fx: 'collapse', x: target.x, z: target.z, h: target.size });
    this.events.push({ type: 'sfx', name: 'collapse', x: target.x, z: target.z, volume: target.size > 1 ? 0.7 : 0.35 });
    if (target.kind !== 'wall' && (target.owner === 0 || attackerOwner === 0)) this.alert(target.owner === 0 ? 'sim.lost' : 'sim.razed', target.owner === 0 ? 'warn' : 'good', { name: `$${this.buildingLabel(target.kind, target.owner)}` }, target);
    this.checkVictory();
  }

  /** Pull down one's own building; an unfinished one gives back what was not used. */
  demolish(buildingId: number): void {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building)) return;
    if (!building.complete) {
      this.refund(building.owner, this.getBuildCost(building.kind, building.owner), 1 - building.progress);
      this.removeBuilding(building);
      building.destroyedAt = this.time;
      return;
    }
    if (building.kind === TOWN_CENTER) return;
    this.ungarrison(buildingId);
    this.destroyBuilding(building, building.owner);
  }

  private removeBuilding(target: Building): void {
    const farm = this.nodes.get(-target.id);
    if (farm) {
      farm.depleted = true;
      this.nodes.delete(farm.id);
      this.nodesDirty = true;
    }
    this.buildingById.delete(target.id);
    const index = this.buildings.indexOf(target);
    if (index >= 0) this.buildings.splice(index, 1);
    this.rebuildWalkGrid();
    this.syncGrid();
  }

  private registerAttack(owner: Owner, x: number, z: number): void {
    this.lastAttackedAt[owner] = this.time;
    this.lastAttacker[owner] = { x, z };
    if (owner !== 0 || this.time - this.lastAttackAlert < 12) return;
    this.lastAttackAlert = this.time;
    this.events.push({ type: 'underAttack', owner, x, z });
    this.alert('sim.underAttack', 'warn', undefined, { x, z });
    this.events.push({ type: 'sfx', name: 'bell', volume: 0.5 });
  }

  private readonly lastFoe: PerSide<Owner | -1> = [-1, -1, -1, -1];

  /** Who struck a side last. */
  lastFoeOf(owner: Owner): Owner | -1 {
    return this.lastFoe[owner];
  }

  getRecentAttackOn(owner: Owner): { x: number; z: number; at: number } | null {
    if (this.lastAttackedAt[owner] < 0) return null;
    return { x: this.lastAttacker[owner].x, z: this.lastAttacker[owner].z, at: this.lastAttackedAt[owner] };
  }

  findNearestEnemy(
    owner: Owner,
    x: number,
    z: number,
    radius: number,
    kind: 'unit' | 'building' | 'any',
  ): Unit | Building | null {
    if (kind !== 'building') {
      const candidates = this.unitHash.queryCircle(x, z, radius);
      let best: Unit | null = null;
      let bestScore = Infinity;
      for (const candidate of candidates) {
        if (candidate.owner === owner || !this.isUnitAlive(candidate) || candidate.garrisonedIn) continue;
        const d = distanceSq(x, z, candidate.x, candidate.z);
        if (d < bestScore) {
          bestScore = d;
          best = candidate;
        }
      }
      if (best) return best;
    }
    if (kind !== 'unit') {
      let best: Building | null = null;
      let bestScore = Infinity;
      for (const candidate of this.buildings) {
        if (candidate.owner === owner || !this.isBuildingAlive(candidate)) continue;
        const d = distanceSq(x, z, candidate.x, candidate.z);
        if (d < radius * radius && d < bestScore) {
          bestScore = d;
          best = candidate;
        }
      }
      if (best) return best;
    }
    return null;
  }

  /** `text` is a dictionary key; arguments starting with $ are keys too. */
  alert(text: string, tone: 'info' | 'warn' | 'good', args?: Record<string, string | number>, at?: Vec2): void {
    this.events.push({ type: 'alert', text, tone, ...(args ? { args } : {}), ...(at ? { x: at.x, z: at.z } : {}) });
  }

  // ───────────────────────────────── Economy queries ─────────────────────────────────

  findNearestResource(
    owner: Owner,
    resource: ResourceType,
    x: number,
    z: number,
    maxDistance = 40,
    includeFarms = true,
  ): ResourceNode | null {
    void owner;
    let best: ResourceNode | null = null;
    let bestDist = maxDistance * maxDistance;
    const candidates = this.nodeHash.queryCircle(x, z, maxDistance);
    for (const node of candidates) {
      if (node.depleted || node.resource !== resource) continue;
      if (!includeFarms && node.id < 0) continue;
      const d = distanceSq(x, z, node.x, node.z);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  findNearestDropoff(owner: Owner, resource: ResourceType, x: number, z: number): Building | null {
    let best: Building | null = null;
    let bestDist = Infinity;
    for (const building of this.buildings) {
      if (building.owner !== owner || !building.complete || building.destroyedAt >= 0) continue;
      const drop = BUILDING_DEFS[building.kind].dropoff;
      if (!drop) continue;
      if (drop !== 'all' && !drop.includes(resource)) continue;
      const d = distanceSq(x, z, building.x, building.z);
      if (d < bestDist) {
        bestDist = d;
        best = building;
      }
    }
    return best;
  }

  private registerFarmNode(building: Building): void {
    const nodeId = -building.id;
    if (this.nodes.has(nodeId)) return;
    const node: ResourceNode = {
      id: nodeId, kind: 'berry', resource: 'food', x: building.x, z: building.z, amount: building.farmAmount, maxAmount: building.farmMax,
      radius: 1.15, tx: building.tx, tz: building.tz, variant: 0, depleted: building.farmAmount <= 0, hitAt: -99, hitFrom: 0, depletedAt: -99,
    };
    this.nodes.set(nodeId, node);
    this.nodesDirty = true;
  }

  findIdleVillager(owner: Owner): Unit | null {
    return this.getIdleVillagers(owner)[0] ?? null;
  }

  // ───────────────────────────────── Fog of war ─────────────────────────────────

  private updateFog(initial = false): void {
    const all = this.cheats.has('reveal');
    const state = new Uint8Array(this.size * this.size);
    for (let i = 0; i < state.length; i++) {
      if (this.explored[i]) state[i] = 1;
    }
    const reveal = (cx: number, cz: number, radius: number) => {
      const minX = Math.max(0, Math.floor(cx - radius));
      const maxX = Math.min(this.size - 1, Math.ceil(cx + radius));
      const minZ = Math.max(0, Math.floor(cz - radius));
      const maxZ = Math.min(this.size - 1, Math.ceil(cz + radius));
      const r2 = radius * radius;
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = x + 0.5 - cx;
          const dz = z + 0.5 - cz;
          if (dx * dx + dz * dz <= r2) state[z * this.size + x] = 2;
        }
      }
    };
    for (const unit of this.units) {
      if (unit.owner !== 0 || !this.isUnitAlive(unit) || unit.garrisonedIn) continue;
      reveal(unit.x, unit.z, FOG_RADIUS[unit.kind]);
    }
    for (const building of this.buildings) {
      if (building.owner !== 0 || building.destroyedAt >= 0) continue;
      const radius = !building.complete ? 3.5 : building.kind === TOWN_CENTER || building.kind === 'tower' ? 11 : building.kind === 'wall' ? 2.5 : 7.5;
      reveal(building.x, building.z, radius);
    }

    for (const site of this.sites) if (site.holder === 0) reveal(site.x, site.z, 6);
    if (all) state.fill(2);

    let changed = initial || this.fogVersion === 0;
    for (let i = 0; i < state.length; i++) {
      if (state[i] === 2) this.explored[i] = 1;
      if (state[i] !== this.fogState[i]) changed = true;
    }
    if (changed) {
      this.fogState.set(state);
      this.fogVersion++;
      this.fogDirty = true;
    }
  }

  isTileVisible(x: number, z: number): boolean {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (tx < 0 || tz < 0 || tx >= this.size || tz >= this.size) return false;
    return this.fogState[tz * this.size + tx] === 2;
  }

  isTileExplored(x: number, z: number): boolean {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (tx < 0 || tz < 0 || tx >= this.size || tz >= this.size) return false;
    return this.fogState[tz * this.size + tx] >= 1;
  }

  /** Enemy entities are only targetable/rendered when their tile is visible. */
  isEntityVisible(owner: Owner, x: number, z: number): boolean {
    if (owner === 0) return true;
    return this.isTileVisible(x, z);
  }

  // ───────────────────────────────── Victory / summary ─────────────────────────────────

  checkVictory(): void {
    if (this.gameOver) return;
    for (const owner of this.standing) {
      const hasTownCenter = this.buildings.some(
        (building) => building.owner === owner && building.kind === TOWN_CENTER && building.destroyedAt < 0,
      );
      const hasPeople = this.units.some(
        (unit) => unit.owner === owner && this.isUnitAlive(unit) && unit.kind !== 'ram',
      );
      const lost = (this.hallLostAt[owner] ??= this.time);
      if (hasTownCenter) this.hallLostAt[owner] = undefined;
      else if (lost === this.time) this.alert(owner === 0 ? 'sim.noHall' : 'sim.enemyNoHall', owner === 0 ? 'warn' : 'good', { n: HALL_GRACE, side: `$${this.sideLabel(owner)}` });
      if ((!hasTownCenter && this.time - lost >= HALL_GRACE) || (!hasTownCenter && !hasPeople)) {
        const left = this.standing.filter((other) => other !== owner && !this.falling.includes(other));
        if (owner === 0 || left.length < 2) return this.endGame(this.heir(owner), 'conquest');
        if (!this.falling.includes(owner)) this.falling.push(owner);
      }
    }
  }

  /** Who has won now that `owner` is out: of several rivals, the one that has done best. */
  private heir(owner: Owner): Owner {
    return this.standing.filter((other) => other !== owner && !this.falling.includes(other)).sort((a, b) => this.computeScore(b) - this.computeScore(a))[0] ?? (owner ? 0 : 1);
  }

  /** One of several rivals is beaten: its people scatter and the others go on. */
  private fall(owner: Owner): void {
    if (this.fallen.has(owner) || this.gameOver) return;
    this.fallen.add(owner);
    this.minds = this.minds.filter((mind) => mind.team !== owner);
    for (const building of this.buildings.filter((b) => b.owner === owner)) this.destroyBuilding(building, owner);
    for (const unit of this.units) if (unit.owner === owner) this.killUnit(unit, owner);
    for (const site of this.sites) if (site.by === owner) Object.assign(site, { holder: -1, sway: 0 });
    for (let i = this.clouds.length - 1; i >= 0; i--) if (this.clouds[i]!.owner === owner) this.clouds.splice(i, 1);
    if (this.dominion?.owner === owner) this.dominion = null;
    this.alert('sim.fallen', 'good', { side: `$${this.sideLabel(owner)}`, n: this.standing.length - 1 });
    this.events.push({ type: 'sfx', name: 'horn', volume: 0.6 });
  }

  /** After the end only the clock goes on, so that walls finish falling. */
  linger(dt: number): void {
    if (!this.gameOver) return;
    this.time += dt;
    for (const unit of this.units) {
      unit.prevX = unit.x;
      unit.prevZ = unit.z;
      unit.prevFacing = unit.facing;
      unit.speed = 0;
      if (unit.phase === 'dead') unit.deathTimer -= dt;
    }
  }

  surrender(owner: Owner): void {
    this.endGame(this.heir(owner), 'surrender');
  }

  /** End the match for a non-military reason (mission objectives met, time limit hit). */
  declareVictory(winner: Owner, reason: 'objective' | 'timeout' | 'villagers'): void {
    this.endGame(winner, reason);
  }

  private endGame(winner: Owner, reason: MatchSummary['reason']): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.winner = winner;
    this.gameOverReason = reason;
    this.recordHistory();
    for (const owner of this.sides) this.stats[owner].score = this.computeScore(owner);
    this.summary = {
      winner,
      duration: this.time,
      sides: [...this.sides],
      stats: perSide((owner) => this.copyStats(owner)),
      ages: perSide((owner) => this.economies[owner].age),
      reason,
    };
    this.events.push({ type: 'gameOver', winner, summary: this.summary });
  }

  private copyStats(owner: Owner): PlayerStats {
    const stats = this.stats[owner];
    return { ...stats, gathered: { ...stats.gathered }, ageTimes: { ...stats.ageTimes }, history: stats.history.map((row) => [...row]), razed: { ...stats.razed } };
  }

  computeScore(owner: Owner): number {
    const stats = this.stats[owner];
    const gathered = Object.values(stats.gathered).reduce((sum, value) => sum + value, 0);
    const age = this.economies[owner].age;
    return Math.floor(
      gathered * 0.1 +
        stats.unitsKilled * 12 +
        stats.unitsTrained * 4 +
        stats.buildingsBuilt * 15 +
        (age - 1) * 120 +
        this.time * 0.08,
    );
  }

  // ───────────────────────────────── Persistence ─────────────────────────────────

  serialize(): WorldSave {
    return {
      version: SAVE_VERSION,
      seed: this.map.seed,
      mapType: this.map.type,
      time: this.time,
      nextUnit: this.nextUnit,
      nextBuilding: this.nextBuilding,
      nextProjectile: this.nextProjectile,
      nextRubble: this.nextRubble,
      difficulty: this.difficulty,
      civs: this.sides.map((owner) => this.civs[owner]),
      size: this.size,
      players: this.sides.length,
      tempers: this.sides.map((owner) => this.tempers[owner]),
      ...(this.fallen.size ? { fallen: [...this.fallen] } : {}),
      weather: this.weather,
      ...(this.powerAt ? { powersUsed: this.powersUsed, powers: this.sides.map((owner) => this.powerAt![owner]), clouds: this.clouds.map((cloud) => ({ ...cloud })) } : {}),
      ...(this.sites.length ? { sites: this.sites.map(({ holder, sway, by }) => ({ holder, sway, by })), dominion: this.dominion && { ...this.dominion } } : {}),
      ...(this.cheated ? { cheated: true, cheats: [...this.cheats] } : {}),
      ...(this.scenarioId ? { scenarioId: this.scenarioId } : {}),
      ...(this.aiGrace > 0 ? { aiGrace: this.aiGrace } : {}),
      economies: this.sides.map((owner) => this.economies[owner]).map((economy) => ({
        food: economy.food,
        wood: economy.wood,
        gold: economy.gold,
        stone: economy.stone,
        age: economy.age,
        techs: [...economy.techs],
      })) as WorldSave['economies'],
      stats: this.sides.map((owner) => this.copyStats(owner)),
      units: this.units
        .filter((unit) => this.isUnitAlive(unit))
        .map((unit) => ({
          id: unit.id,
          owner: unit.owner,
          kind: unit.kind,
          x: unit.x,
          z: unit.z,
          facing: unit.facing,
          hp: unit.hp,
          maxHp: unit.maxHp,
          stance: unit.stance,
          task:
            unit.task ? { ...unit.task } : null,
          phase: unit.phase,
          carrying: unit.carrying,
          carryAmount: unit.carryAmount,
          garrisonedIn: unit.garrisonedIn,
          homeX: unit.homeX,
          homeZ: unit.homeZ,
          ...(unit.spared ? { spared: true } : {}),
          ...(unit.boonUntil > this.time ? { boonUntil: unit.boonUntil } : {}),
          ...(unit.holdUntil > this.time ? { holdUntil: unit.holdUntil, dozes: unit.dozes } : {}),
          ...(unit.leavesAt ? { leavesAt: unit.leavesAt } : {}),
        })),
      buildings: this.buildings
        .filter((building) => this.isBuildingAlive(building))
        .map((building) => ({
          id: building.id,
          owner: building.owner,
          kind: building.kind,
          tx: building.tx,
          tz: building.tz,
          hp: building.hp,
          progress: building.progress,
          complete: building.complete,
          queue: building.queue.map((item) => ({ ...item })),
          research: building.research ? { ...building.research } : null,
          ageResearch: building.ageResearch ? { ...building.ageResearch } : null,
          rallyX: building.rallyX,
          rallyZ: building.rallyZ,
          hasRally: building.hasRally,
          farmAmount: building.farmAmount,
          garrison: [...building.garrison],
        })),
      nodes: [...this.nodes.values()]
        .filter((node) => node.id > 0)
        .map((node) => ({ id: node.id, amount: node.amount, depleted: node.depleted })),
      explored: Array.from(this.explored),
    };
  }

  restore(save: WorldSave): void {
    if (save.seed !== this.map.seed || parseMapType(save.mapType) !== this.map.type || parseMapSize(save.size) !== this.size || (save.players ?? 2) !== this.sides.length) return;
    this.units.length = 0;
    this.unitById.clear();
    this.buildings.length = 0;
    this.buildingById.clear();
    this.projectiles.length = 0;
    this.rubble.length = 0;
    this.nodes.clear();
    this.banned.clear();
    this.travelMarks.clear();
    this.difficulty = parseDifficulty(save.difficulty);
    this.aiGrace = typeof save.aiGrace === 'number' ? save.aiGrace : 0;
    this.scenarioId = save.scenarioId ?? null;
    this.cheats.clear();
    for (const id of parseCheats(save.cheats)) this.cheats.add(id);
    this.cheated = save.cheated === true || this.cheats.size > 0;
    this.fallen.clear();
    for (const owner of save.fallen ?? []) this.fallen.add(owner);
    for (const owner of this.sides) {
      this.civs[owner] = parseCiv(save.civs?.[owner]);
      this.tempers[owner] = parseTemper(save.tempers?.[owner]);
    }
    this.time = save.time;
    this.nextUnit = save.nextUnit;
    this.nextBuilding = save.nextBuilding;
    this.nextProjectile = save.nextProjectile;
    this.nextRubble = save.nextRubble;
    for (const owner of this.sides) {
      const data = save.economies[owner]!;
      this.economies[owner].food = data.food;
      this.economies[owner].wood = data.wood;
      this.economies[owner].gold = data.gold;
      this.economies[owner].stone = data.stone;
      this.economies[owner].age = data.age;
      this.economies[owner].techs = new Set(data.techs);
      this.stats[owner] = {
        ...save.stats[owner]!,
        gathered: { ...save.stats[owner]!.gathered },
        ageTimes: { ...save.stats[owner]!.ageTimes },
        history: (save.stats[owner]!.history ?? []).map((row) => [...row]),
        razed: { ...save.stats[owner]!.razed },
        trades: save.stats[owner]!.trades ?? 0,
      };
    }
    this.weather = save.weather ?? weatherOf(save.scenarioId, save.seed);
    this.powersUsed = save.powersUsed ?? 0;
    this.powerAt = save.powers ? perSide((owner) => save.powers![owner] ?? 0) : null;
    this.clouds.splice(0, this.clouds.length, ...(save.clouds ?? []).map((cloud) => ({ ...cloud })));
    if (save.sites && !this.sites.length) this.layOutSites();
    // Up to 0.6 the sign of `sway` told the two sides apart.
    this.sites.forEach((site, i) => {
      const { holder = -1, sway = 0, by = sway < 0 ? 1 : 0 } = save.sites?.[i] ?? {};
      Object.assign(site, { holder, sway: Math.abs(sway), by });
    });
    this.dominion = save.dominion ? { ...save.dominion } : null;
    for (const node of this.map.nodes) this.nodes.set(node.id, { ...node });
    for (const savedNode of save.nodes) {
      const node = this.nodes.get(savedNode.id);
      if (!node) continue;
      node.amount = savedNode.amount;
      node.depleted = savedNode.depleted;
    }
    for (const saved of save.buildings) {
      const def = BUILDING_DEFS[saved.kind];
      const building: Building = {
        id: saved.id,
        owner: saved.owner,
        kind: saved.kind,
        tx: saved.tx,
        tz: saved.tz,
        x: saved.tx + def.size / 2,
        z: saved.tz + def.size / 2,
        size: def.size,
        hp: saved.hp,
        maxHp: this.buildingMaxHp(saved.owner, saved.kind),
        progress: saved.progress,
        complete: saved.complete,
        queue: saved.queue,
        research: saved.research,
        ageResearch: saved.ageResearch,
        rallyX: saved.rallyX,
        rallyZ: saved.rallyZ,
        hasRally: saved.hasRally,
        attackCooldown: 1,
        lastDamageAt: -99,
        solid: saved.complete || saved.progress > 0.02,
        doorAt: -99,
        farmAmount: saved.farmAmount,
        farmMax: this.farmYield(saved.owner),
        destroyedAt: -1,
        garrison: [...saved.garrison],
      };
      this.buildings.push(building);
      this.buildingById.set(building.id, building);
      if (building.complete && building.kind === 'farm') this.registerFarmNode(building);
    }
    for (const saved of save.units) {
      const unit = this.createUnit(saved.owner, saved.kind, saved.x, saved.z);
      // createUnit assigned a fresh id; replace the map entry with the saved id.
      this.unitById.delete(unit.id);
      unit.id = saved.id;
      // Up to 0.2 the heading was measured the other way round.
      unit.facing = unit.prevFacing = save.version === 1 ? saved.facing + Math.PI : saved.facing;
      unit.hp = saved.hp;
      unit.maxHp = Math.max(saved.maxHp, unit.maxHp);
      unit.stance = saved.stance;
      unit.task = saved.task;
      unit.phase = saved.phase;
      unit.carrying = saved.carrying;
      unit.carryAmount = saved.carryAmount;
      unit.garrisonedIn = saved.garrisonedIn;
      unit.homeX = saved.homeX;
      unit.homeZ = saved.homeZ;
      unit.spared = saved.spared === true;
      unit.boonUntil = saved.boonUntil ?? 0;
      unit.holdUntil = saved.holdUntil ?? 0;
      unit.dozes = saved.dozes ?? !!POWERS[this.civs[unit.owner ? 0 : 1]].light;
      unit.leavesAt = saved.leavesAt ?? 0;
      this.unitById.set(unit.id, unit);
    }
    this.explored.fill(0);
    if (save.explored && save.explored.length === this.explored.length) {
      for (let i = 0; i < save.explored.length; i++) {
        if (save.explored[i]) this.explored[i] = 1;
      }
    }
    this.fogState.fill(0);
    this.fogVersion = 0;
    this.fogDirty = true;
    let maxUnitId = 0;
    for (const unit of this.units) maxUnitId = Math.max(maxUnitId, unit.id);
    // createUnit() above bumped nextUnit once per restored unit; keep the saved counter instead.
    this.nextUnit = Math.max(save.nextUnit, maxUnitId + 1);
    let maxBuildingId = 0;
    for (const building of this.buildings) maxBuildingId = Math.max(maxBuildingId, building.id);
    this.nextBuilding = Math.max(this.nextBuilding, maxBuildingId + 1);
    this.rebuildWalkGrid();
    this.syncGrid();
    this.nodesDirty = true;
    this.rebuildNodeHash();
    this.refreshPowers();
    this.wakeRivals();
    this.updateFog(true);
  }

  private buildingCount(owner: Owner, completeOnly = true): number {
    return this.countBuildings(owner, undefined, completeOnly);
  }

  getAgeRequirements(owner: Owner): { current: Age; target: Age; buildings: number; food: number; gold: number } {
    const current = this.economies[owner].age;
    const target = Math.min(3, current + 1) as Age;
    const cost = AGE_COST[target];
    return {
      current,
      target,
      buildings: this.buildingCount(owner, true),
      food: cost.food,
      gold: cost.gold,
    };
  }

  getBuildCost(kind: BuildingKind, owner: Owner = 0): Cost {
    return scaled(BUILDING_DEFS[kind].cost, (this.civ(owner).rules.buildCost ?? 1) * (this.powers[owner].buildCost ?? 1));
  }

  getStart(owner: Owner): Vec2 {
    return this.map.starts[owner]!;
  }

  canTrain(buildingId: number, kind: UnitKind): { ok: boolean; reason?: string } {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || !building.complete) return { ok: false, reason: 'no.unfinished' };
    if (!BUILDING_DEFS[building.kind].trains.includes(kind)) return { ok: false, reason: 'no.unavailable' };
    if (this.economies[building.owner].age < UNIT_DEFS[kind].ageUnlock) return { ok: false, reason: 'no.age' };
    if (building.queue.length >= MAX_QUEUE) return { ok: false, reason: 'no.queue' };
    if (!this.canAfford(building.owner, this.getTrainCost(kind, building.owner))) return { ok: false, reason: 'no.resources' };
    if (this.population(building.owner) + this.queuedPopulation(building.owner) + UNIT_DEFS[kind].pop > this.popCap(building.owner)) {
      return { ok: false, reason: 'no.pop' };
    }
    return { ok: true };
  }

  // ───────────────────────────────── Powers ─────────────────────────────────

  power(owner: Owner): Power {
    return POWERS[this.civs[owner]];
  }

  /** What the unit is enjoying right now from the power of its own side. */
  private boon(unit: Unit): Boon | undefined {
    return unit.boonUntil > this.time ? POWERS[this.civs[unit.owner]].boon : undefined;
  }

  /** Until when each side neither trains nor studies. */
  private readonly stalledUntil: PerSide<number> = [0, 0, 0, 0];

  /** Seconds left before a side can use its power; Infinity where there are none. */
  powerWait(owner: Owner): number {
    return this.powerAt ? Math.max(0, this.powerAt[owner] - this.time) : Infinity;
  }

  usePower(owner: Owner, x: number, z: number): boolean {
    if (this.gameOver || !this.powerAt || this.powerAt[owner] > this.time) return false;
    const power = this.power(owner);
    const { lasts = 0, reach } = power;
    const all = power.aim === 'all';
    if (all) ({ x, z } = this.buildings.find((b) => b.owner === owner && b.kind === TOWN_CENTER) ?? { x, z });
    x = clamp(x, 0.5, this.size - 0.5);
    z = clamp(z, 0.5, this.size - 0.5);
    this.powerAt[owner] = this.time + (owner === 0 && this.cheats.has('power') ? 0 : power.rest);
    const until = this.time + lasts;
    if (owner === 0) this.powersUsed++;
    this.events.push({ type: 'power', owner, x, z });
    if (power.cloud) this.clouds.push({ owner, x, z, until });
    for (const unit of [...this.units]) {
      if (!this.isUnitAlive(unit) || unit.garrisonedIn || (!all && distance(unit.x, unit.z, x, z) > reach)) continue;
      if (unit.owner === owner) {
        if (power.boon && (unit.kind !== 'villager' || power.boon.labour || power.boon.ward || power.boon.arrows)) unit.boonUntil = until;
        if (power.heal && unit.kind !== 'ram') unit.hp = Math.min(unit.maxHp, unit.hp + power.heal);
        continue;
      }
      if (power.slow) unit.slowUntil = Math.max(unit.slowUntil, this.time + power.slow);
      if (unit.kind !== 'ram') {
        if (power.hold) {
          unit.holdUntil = Math.max(unit.holdUntil, this.time + power.hold);
          unit.dozes = !!power.light;
        }
        if (power.flee) [unit.fleeUntil, unit.fleeX, unit.fleeZ] = [this.time + power.flee, x, z];
      }
      if (power.hurt) this.damageUnit(unit, power.hurt, owner, null, 'melee', angleTo(unit.x, unit.z, x, z));
    }
    if (power.stall) for (const other of this.sides) if (other !== owner) this.stalledUntil[other] = this.time + power.stall;
    if (power.call) for (let i = 0; i < power.call.count; i++) this.summon(owner, power.call.kind, x + (i % 2) * 0.9 - 0.45, z + Math.floor(i / 2) * 0.9 - 0.45, until);
    if (power.raise) {
      const fallen = this.units.filter((unit) => unit.phase === 'dead' && unit.deathTimer > 0 && unit.kind !== 'ram' && unit.kind !== 'villager' && distance(unit.x, unit.z, x, z) <= reach);
      for (const unit of fallen.slice(-power.raise)) {
        unit.deathTimer = 0;
        this.summon(owner, unit.kind, unit.x, unit.z, until);
      }
    }
    for (const building of this.buildings) {
      if (building.owner !== owner || !this.isBuildingAlive(building)) continue;
      if (power.train && building.queue[0]) building.queue[0].progress += power.train;
      if (power.build && !building.complete) this.raiseWalls(building, power.build);
      else if (power.mend && building.complete) building.hp = Math.min(building.maxHp, building.hp + building.maxHp * power.mend);
    }
    return true;
  }

  /** They come for a while: room in the houses is not asked of them. */
  private summon(owner: Owner, kind: UnitKind, x: number, z: number, until: number): void {
    const at = this.findOpenSpawn(x, z);
    this.createUnit(owner, kind, at.x, at.z).leavesAt = until;
    this.events.push({ type: 'fx', fx: 'spores', ...at });
  }

  /** Every half second: clouds work, guests go home, the places in the middle change hands. */
  private tend(dt: number): void {
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const cloud = this.clouds[i]!;
      if (cloud.until <= this.time) {
        this.clouds.splice(i, 1);
        continue;
      }
      const { cloud: does, reach, boon } = this.power(cloud.owner);
      for (const unit of this.unitHash.queryCircle(cloud.x, cloud.z, reach)) {
        if (!this.isUnitAlive(unit) || unit.kind === 'ram') continue;
        if (unit.owner !== cloud.owner) {
          if (does?.hurt) this.damageUnit(unit, does.hurt * dt, cloud.owner, null);
        } else {
          if (does?.heal) unit.hp = Math.min(unit.maxHp, unit.hp + does.heal * dt);
          if (boon) unit.boonUntil = this.time + 1;
        }
      }
    }
    for (const unit of this.units) {
      if (!unit.leavesAt || unit.leavesAt > this.time || unit.phase === 'dead') continue;
      this.events.push({ type: 'fx', fx: 'spores', x: unit.x, z: unit.z });
      unit.phase = 'dead';
      unit.hp = 0;
      unit.task = null;
      unit.garrisonedIn = 0;
      unit.deathTimer = 0;
    }
    this.contest(dt);
  }

  // ───────────────────────────────── Places to hold ─────────────────────────────────

  private layOutSites(): void {
    this.sites.push(...findSites(this.map));
    const { nodes, tiles, heights } = this.map;
    const taken = (x: number, z: number) => this.sites.some((site) => distance(x, z, site.x, site.z) < SITE_CLEARING);
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i]!;
      if (!taken(node.x, node.z)) continue;
      tiles[node.tz * this.size + node.tx] = 0;
      nodes.splice(i, 1);
    }
    for (const site of this.sites) {
      const level = groundHeight(this.map, site.x, site.z);
      for (let z = site.z - 2; z < site.z + 2; z++) for (let x = site.x - 2; x < site.x + 2; x++) heights[z * this.size + x] = level;
    }
  }

  /** Soldiers of one side alone win a place over: first from the others, then for themselves. */
  private contest(dt: number): void {
    if (!this.sites.length) return;
    for (const site of this.sites) {
      const there = [0, 0, 0, 0];
      for (const unit of this.unitHash.queryCircle(site.x, site.z, SITE_REACH)) if (unit.kind !== 'villager' && unit.kind !== 'ram' && this.isUnitAlive(unit)) there[unit.owner]!++;
      const owner = there.findIndex((count) => count) as Owner;
      if (there.filter((count) => count).length !== 1 || (site.holder === owner && site.sway === 1)) continue;
      // Three do it in some eight seconds, five or more in five.
      const step = dt * (0.05 + 0.03 * Math.min(5, there[owner]!));
      if (site.by === owner) site.sway = Math.min(1, site.sway + step);
      else if (site.sway > step) site.sway -= step;
      else {
        site.sway = step - site.sway;
        site.by = owner;
      }
      if (site.holder !== -1 && site.holder !== owner && site.by === owner) this.changeHands(site, -1, owner);
      if (site.holder !== owner && site.sway === 1) this.changeHands(site, owner, owner);
    }
    const lord = this.sites.length > 1 ? (this.standing.find((owner) => this.held(owner) >= this.placesNeeded && this.standing.every((other) => other === owner || this.held(other) < this.held(owner)) && this.disputed(owner)) ?? -1) : -1;
    if (this.size > GRID_SIZE && this.time >= LONG_WAR && this.time - dt < LONG_WAR && this.placesNeeded === 2) this.alert('sim.longWar', 'info');
    if (lord === -1) {
      if (this.dominion) this.alert('sim.dominionOver', 'info');
      this.dominion = null;
      return;
    }
    if (this.dominion?.owner !== lord) {
      this.dominion = { owner: lord, since: this.time };
      this.alert(lord === 0 ? 'sim.dominion' : 'sim.enemyDominion', lord === 0 ? 'good' : 'warn', { side: `$${this.sideLabel(lord)}`, time: `${Math.floor(this.dominionLeft! / 60)}:${String(Math.round(this.dominionLeft!) % 60).padStart(2, '0')}` });
      this.events.push({ type: 'sfx', name: 'horn', volume: 0.5 });
      return;
    }
    const left = this.dominionLeft!;
    if (left <= 0) return this.endGame(lord, 'dominion');
    for (const mark of [60, 20]) if (left <= mark && left + dt > mark) this.alert(lord === 0 ? 'sim.dominionSoon' : 'sim.enemyDominionSoon', lord === 0 ? 'good' : 'warn', { side: `$${this.sideLabel(lord)}`, n: mark });
  }

  held(owner: Owner): number {
    return this.sites.filter((site) => site.holder === owner).length;
  }

  /** How many places win the war: all of them between two sides, more than half when three or four share the land; on large lands two, if nobody else has as many, once it drags on. */
  get placesNeeded(): number {
    if (this.size > GRID_SIZE && this.time >= LONG_WAR) return 2;
    return this.sides.length > 2 ? Math.floor(this.sites.length / 2) + 1 : this.sites.length;
  }

  /** Holding everything only wins against somebody who would come and take it back. */
  disputed(lord: Owner): boolean {
    return this.standing.some((owner) => owner !== lord && (owner === 0 || this.tempers[owner] !== 'guardian'));
  }

  get dominionLeft(): number | null {
    if (!this.dominion) return null;
    const { since } = this.dominion;
    return since + dominionLasts(since) - this.time;
  }

  private changeHands(site: Site, holder: Site['holder'], by: Owner): void {
    const ours = site.holder === 0;
    site.holder = holder;
    if (holder === -1) {
      if (ours) this.alert('sim.siteLost', 'warn', { name: `$site.${site.kind}` }, site);
      return;
    }
    if (by === 0 || this.sides.length === 2) this.alert(by === 0 ? 'sim.siteWon' : 'sim.siteTaken', by === 0 ? 'good' : 'warn', { name: `$site.${site.kind}` }, site);
    this.events.push({ type: 'fx', fx: 'sparkle', x: site.x, z: site.z, h: 1 });
    this.events.push({ type: 'sfx', name: 'buildDone', x: site.x, z: site.z });
  }

  /** Mission setup: a free unit on the nearest open ground (not counted as trained). */
  placeStartingUnit(owner: Owner, kind: UnitKind, nearX: number, nearZ: number): Unit {
    const spot = this.findOpenSpawn(nearX, nearZ);
    return this.createUnit(owner, kind, spot.x, spot.z, false);
  }

  /** Mission setup: a free, completed building near the owner's Town Center. */
  placeStartingBuilding(owner: Owner, kind: BuildingKind): Building | null {
    const tc = this.buildings.find((b) => b.owner === owner && b.kind === TOWN_CENTER);
    if (!tc) return null;
    // Keep the front (towards the enemy) clear: start buildings go behind the Town Center.
    const behind = owner === 0 ? -1 : 1;
    const spot =
      this.findBuildSpot(owner, kind, tc.x + behind * 6, tc.z, 10) ?? this.findBuildSpot(owner, kind, tc.x, tc.z, 16);
    if (!spot) return null;
    const building = this.createBuilding(owner, kind, spot.tx, spot.tz, true);
    this.rebuildWalkGrid();
    this.syncGrid();
    return building;
  }

  /** Mission setup: jump an economy to a later Age and mark it in the stats. */
  setStartingAge(owner: Owner, age: Age): void {
    this.economies[owner].age = age;
    for (const a of [2, 3] as const) if (a <= age) this.stats[owner].ageTimes[a] = 0;
  }

  debugSpawn(owner: Owner, kind: UnitKind, x: number, z: number): Unit {
    return this.createUnit(owner, kind, x, z, true);
  }
}
