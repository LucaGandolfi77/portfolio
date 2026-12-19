import {
  AGE_COST,
  AGE_RESEARCH_TIME,
  AI_START,
  BUILDING_DEFS,
  CARRY_CAPACITY,
  FOG_RATE,
  FOG_RADIUS,
  GRID_SIZE,
  MAX_QUEUE,
  PLAYER_START,
  POP_CAP_HARD,
  START_RESOURCES,
  TECH_DEFS,
  TILE_SIZE,
  UNIT_DEFS,
} from '../core/config';
import { generateMap, mapTileAt } from '../core/map';
import {
  Rng,
  angleTo,
  canAfford,
  clamp,
  directionTo,
  distance,
  distanceSq,
  normalize,
  payCost,
} from '../core/math';
import { SpatialHash } from '../core/spatialHash';
import type {
  Age,
  Building,
  BuildingKind,
  Cost,
  GameEvent,
  MatchSummary,
  Owner,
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
import { emptyStats, AGE_NAMES } from '../core/types';
import { AIController } from '../ai/AIController';
import { parseDifficulty, type AIDifficulty } from '../core/difficulty';
import type { FlowFieldData, PathingService } from './pathing';
import { decodeDirection } from '../worker/pathfinder';

const TOWN_CENTER = 'towncenter';
const MILITARY: UnitKind[] = ['militia', 'spearman', 'archer', 'scout'];
const GATHER_RATE = 2.0;
const GATHER_STALL_SECONDS = 5;

interface FlowFieldEntry {
  field: FlowFieldData;
  until: number;
}

export interface WorldSave {
  version: 1;
  seed: number;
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
  stats: [PlayerStats, PlayerStats];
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
  /** Mission in progress (optional). */
  scenarioId?: string;
  aiGrace?: number;
  /** Sticky objective flags of the active mission (optional). */
  scenarioMet?: boolean[];
}

function cloneCost(cost: Cost): Cost {
  return { ...cost };
}

function ownerOf(value: number): Owner {
  return value === 1 ? 1 : 0;
}

export class World {
  readonly map: SkirmishMap;
  readonly pathing: PathingService;
  readonly units: Unit[] = [];
  readonly buildings: Building[] = [];
  readonly projectiles: Projectile[] = [];
  readonly rubble: Rubble[] = [];
  readonly nodes = new Map<number, ResourceNode>();
  readonly economies: [PlayerEconomy, PlayerEconomy];
  readonly stats: [PlayerStats, PlayerStats];
  readonly events: GameEvent[] = [];
  readonly fogState: Uint8Array;
  readonly explored: Uint8Array;
  readonly walkBlocked = new Uint8Array(GRID_SIZE * GRID_SIZE);
  readonly unitById = new Map<number, Unit>();
  readonly buildingById = new Map<number, Building>();

  time = 0;
  tick = 0;
  fogVersion = 0;
  fogDirty = true;
  pathSyncVersion = 0;
  gameOver = false;
  winner: Owner | null = null;
  gameOverReason: MatchSummary['reason'] = 'conquest';
  summary: MatchSummary | null = null;

  private readonly unitHash = new SpatialHash<Unit>(2.1);
  private readonly nodeHash = new SpatialHash<ResourceNode>(4);
  private readonly rng: Rng;
  private ai: AIController;
  private gridDirty = true;
  private nodesDirty = true;
  private fogClock = 0;
  private nextUnit = 1;
  private nextBuilding = 1;
  private nextProjectile = 1;
  private nextRubble = 1;
  private nextFlow = 1;
  private readonly flowFields = new Map<number, FlowFieldEntry>();
  private readonly lastAttackAlert: [number, number] = [-99, -99];
  private readonly lastAttackedAt: [number, number] = [-99, -99];
  private readonly lastAttacker: [Vec2, Vec2] = [
    { x: 0, z: 0 },
    { x: 0, z: 0 },
  ];
  private readonly lastBuilderFx = new Map<number, number>();
  private restored = false;
  private readonly gatherWatch = new Map<number, { nodeId: number; best: number; at: number; banned: Set<number> }>();

  difficulty: AIDifficulty;
  /** Seconds before the AI may launch attack waves (used by tutorial / missions). */
  aiGrace: number;
  /** Id of the campaign mission being played, if any (persisted in the save). */
  scenarioId: string | null;

  constructor(
    seed: number,
    pathing: PathingService,
    options: { difficulty?: AIDifficulty; aiGrace?: number; scenarioId?: string | null } = {},
  ) {
    this.pathing = pathing;
    this.difficulty = parseDifficulty(options.difficulty);
    this.aiGrace = typeof options.aiGrace === 'number' && options.aiGrace > 0 ? options.aiGrace : 0;
    this.scenarioId = options.scenarioId ?? null;
    this.map = generateMap(seed);
    this.rng = new Rng(seed ^ 0x51ed270b);
    this.fogState = new Uint8Array(GRID_SIZE * GRID_SIZE);
    this.explored = new Uint8Array(GRID_SIZE * GRID_SIZE);
    this.economies = [this.makeEconomy(), this.makeEconomy()];
    this.stats = [emptyStats(), emptyStats()];
    for (const node of this.map.nodes) this.nodes.set(node.id, { ...node });
    this.spawnInitialWorld();
    this.ai = new AIController(this);
    this.rebuildWalkGrid();
    this.syncGrid();
    this.rebuildNodeHash();
    this.updateFog(true);
  }

  get seed(): number {
    return this.map.seed;
  }

  get aiController(): AIController {
    return this.ai;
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
    this.createBuilding(0, TOWN_CENTER, this.map.playerTownCenter.tx, this.map.playerTownCenter.tz, true);
    this.createBuilding(1, TOWN_CENTER, this.map.aiTownCenter.tx, this.map.aiTownCenter.tz, true);

    const spawns: Array<{ kind: UnitKind; x: number; z: number }> = [
      { kind: 'villager', x: 7.4, z: 30.7 },
      { kind: 'villager', x: 7.2, z: 33.3 },
      { kind: 'villager', x: 13.1, z: 30.2 },
      { kind: 'scout', x: 13.2, z: 34.1 },
    ];
    for (const spawn of spawns) {
      const px = this.findOpenSpawn(spawn.x, spawn.z);
      this.createUnit(0, spawn.kind, px.x, px.z);
      const mx = this.findOpenSpawn(GRID_SIZE - spawn.x, spawn.z);
      this.createUnit(1, spawn.kind, mx.x, mx.z);
    }
  }

  private findOpenSpawn(x: number, z: number): Vec2 {
    if (this.canStandAt(x, z, 0.3)) return { x, z };
    for (let radius = 0.7; radius < 8; radius += 0.7) {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const px = x + Math.cos(angle) * radius;
        const pz = z + Math.sin(angle) * radius;
        if (this.canStandAt(px, pz, 0.3)) return { x: px, z: pz };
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
    progress = complete ? 1 : 0.1,
  ): Building {
    const def = BUILDING_DEFS[kind];
    const id = this.nextBuilding++;
    const x = tx + def.size / 2;
    const z = tz + def.size / 2;
    const building: Building = {
      id,
      owner,
      kind,
      tx,
      tz,
      x,
      z,
      size: def.size,
      hp: complete ? def.hp : Math.max(1, def.hp * Math.max(0.1, progress)),
      maxHp: def.hp,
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
      buildStartedAt: this.time,
      farmAmount: kind === 'farm' ? 300 : 0,
      farmMax: kind === 'farm' ? 300 : 0,
      destroyedAt: -1,
      garrison: [],
    };
    this.buildings.push(building);
    this.buildingById.set(id, building);
    if (complete && kind === 'farm') this.registerFarmNode(building);
    this.markGridDirty();
    return building;
  }

  createUnit(owner: Owner, kind: UnitKind, x: number, z: number, countStats = false): Unit {
    const def = UNIT_DEFS[kind];
    const economy = this.economies[owner];
    const ageHp = this.ageHpBonus(economy.age, kind);
    const maxHp = def.hp + (kind === 'villager' && economy.techs.has('loom') ? 15 : 0) + ageHp;
    const id = this.nextUnit++;
    const facing = directionTo(owner === 0 ? 1 : -1, 0);
    const unit: Unit = {
      id,
      owner,
      kind,
      x,
      z,
      prevX: x,
      prevZ: z,
      facing,
      hp: maxHp,
      maxHp,
      radius: def.radius,
      task: null,
      phase: 'idle',
      path: [],
      pathIndex: 0,
      pathToken: 0,
      pathPending: false,
      pathCooldown: 0,
      stance: 'aggressive',
      attackCooldown: this.rng.range(0, 0.4),
      gatherProgress: 0,
      carrying: null,
      carryAmount: 0,
      dropoffId: 0,
      buildTargetId: 0,
      autoTargetId: 0,
      autoTargetType: null,
      animClock: this.rng.range(0, 10),
      lastActionAt: -10,
      lastDamageAt: -99,
      deathTimer: 0,
      garrisonedIn: 0,
      homeX: x,
      homeZ: z,
      speedMul: kind === 'villager' && economy.techs.has('wheelbarrow') ? 1.12 : 1,
      gatherMul: kind === 'villager' && economy.techs.has('wheelbarrow') ? 1.12 : 1,
      retargetTimer: this.rng.range(0, 0.4),
      flowSampleTimer: 0,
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

  unitLabel(kind: UnitKind, owner: Owner = 0): string {
    const age = this.economies[owner].age;
    if (age >= 3) {
      if (kind === 'scout') return 'Knight';
      if (kind === 'archer') return 'Crossbowman';
      if (kind === 'spearman') return 'Pikeman';
      if (kind === 'militia') return 'Man-at-Arms';
    } else if (age >= 2 && kind === 'militia') {
      return 'Man-at-Arms';
    }
    return UNIT_DEFS[kind].name;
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
      if (unit.owner === owner && unit.phase !== 'dead') count += UNIT_DEFS[unit.kind].pop;
    }
    return count;
  }

  popCap(owner: Owner): number {
    let cap = 0;
    for (const building of this.buildings) {
      if (building.owner === owner && building.complete && building.destroyedAt < 0) {
        cap += BUILDING_DEFS[building.kind].popProvided;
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
    let attack = UNIT_DEFS[kind].attack;
    if (kind !== 'archer' && kind !== 'villager' && this.hasTech(owner, 'forging')) attack += 1;
    if (kind === 'archer' && this.hasTech(owner, 'fletching')) attack += 1;
    const age = this.economies[owner].age;
    if (age >= 3) {
      if (kind === 'militia' || kind === 'scout') attack += 1;
      if (kind === 'archer' || kind === 'spearman') attack += 1;
    }
    return attack;
  }

  getUnitArmor(owner: Owner, kind: UnitKind): number {
    let armor = UNIT_DEFS[kind].armor;
    if (kind !== 'villager' && this.hasTech(owner, 'scalemail')) armor += 1;
    if (this.economies[owner].age >= 3 && (kind === 'militia' || kind === 'scout')) armor += 1;
    return armor;
  }

  getUnitRange(owner: Owner, kind: UnitKind): number {
    let range = UNIT_DEFS[kind].range;
    if (kind === 'archer' && this.hasTech(owner, 'fletching')) range += 0.5;
    return range;
  }

  getUnitMaxHp(owner: Owner, kind: UnitKind): number {
    const def = UNIT_DEFS[kind];
    return (
      def.hp +
      (kind === 'villager' && this.hasTech(owner, 'loom') ? 15 : 0) +
      this.ageHpBonus(this.economies[owner].age, kind)
    );
  }

  getUnitSpeed(unit: Unit): number {
    return UNIT_DEFS[unit.kind].speed * unit.speedMul;
  }

  getGatherMultiplier(owner: Owner, unit: Unit, resource: ResourceType): number {
    let multiplier = unit.gatherMul;
    if (resource === 'wood' && this.hasTech(owner, 'doublebit')) multiplier *= 1.25;
    return multiplier;
  }

  getTrainCost(kind: UnitKind): Cost {
    return cloneCost(UNIT_DEFS[kind].cost);
  }

  // ─────────────────────────────────── Orders ───────────────────────────────────

  orderMove(unitIds: number[], x: number, z: number, attackMove = false): void {
    const ids = [...new Set(unitIds)].filter((id) => this.isUnitAlive(this.getUnit(id)));
    if (ids.length === 0) return;
    const flowKey = ids.length >= 8 ? this.requestFlowField(x, z) : 0;
    const spread = ids.length > 1 ? this.formationOffsets(ids.length) : [{ x: 0, z: 0 }];
    ids.forEach((id, index) => {
      const unit = this.getUnit(id)!;
      if (unit.garrisonedIn) return;
      const offset = spread[index] ?? { x: 0, z: 0 };
      unit.task = {
        type: 'move',
        x: clamp(x + offset.x, 0.4, GRID_SIZE - 0.4),
        z: clamp(z + offset.z, 0.4, GRID_SIZE - 0.4),
        attackMove,
        flowKey,
        flowUntil: this.time + 30,
      };
      this.clearAutoTarget(unit);
      unit.path = [];
      unit.pathIndex = 0;
      unit.pathPending = false;
      unit.pathCooldown = 0;
      unit.gatherProgress = 0;
      unit.phase = 'move';
    });
  }

  orderGroupToPoint(unitIds: number[], x: number, z: number, attackMove = false): void {
    this.orderMove(unitIds, x, z, attackMove);
  }

  orderAttack(
    unitIds: number[],
    targetType: 'unit' | 'building',
    targetId: number,
    x: number,
    z: number,
  ): void {
    for (const id of new Set(unitIds)) {
      const unit = this.getUnit(id);
      if (!this.isUnitAlive(unit) || unit.garrisonedIn) continue;
      unit.task = { type: 'attack', targetType, targetId };
      unit.autoTargetId = targetId;
      unit.autoTargetType = targetType;
      unit.path = [];
      unit.pathIndex = 0;
      unit.pathPending = false;
      unit.pathCooldown = 0;
      unit.phase = 'move';
      if (x !== undefined && z !== undefined) {
        unit.prevX = unit.x;
        unit.prevZ = unit.z;
      }
    }
  }

  orderGather(unitIds: number[], nodeId: number): void {
    for (const id of new Set(unitIds)) {
      const unit = this.getUnit(id);
      const node = this.nodes.get(nodeId);
      if (!this.isUnitAlive(unit) || unit.kind !== 'villager' || unit.garrisonedIn) continue;
      if (!node || node.depleted) continue;
      unit.task = { type: 'gather', nodeId };
      this.gatherWatch.delete(id);
      unit.carryAmount = 0;
      unit.carrying = null;
      unit.gatherProgress = 0;
      unit.buildTargetId = 0;
      unit.autoTargetId = 0;
      unit.autoTargetType = null;
      this.resetPath(unit);
      unit.phase = 'move';
    }
  }

  orderBuild(unitIds: number[], buildingId: number): void {
    for (const id of new Set(unitIds)) {
      const unit = this.getUnit(id);
      const building = this.getBuilding(buildingId);
      if (!this.isUnitAlive(unit) || unit.kind !== 'villager' || unit.garrisonedIn) continue;
      if (!this.isBuildingAlive(building)) continue;
      unit.task = { type: 'build', buildingId };
      unit.buildTargetId = buildingId;
      unit.carryAmount = 0;
      unit.carrying = null;
      this.clearAutoTarget(unit);
      this.resetPath(unit);
      unit.phase = 'move';
    }
  }

  orderGarrison(unitIds: number[], buildingId: number): boolean {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || !building.complete || building.kind !== 'towncenter') return false;
    for (const id of new Set(unitIds)) {
      const unit = this.getUnit(id);
      if (!this.isUnitAlive(unit) || unit.kind === 'scout' || unit.garrisonedIn) continue;
      unit.task = { type: 'garrison', buildingId };
      this.clearAutoTarget(unit);
      this.resetPath(unit);
      unit.phase = 'move';
    }
    return true;
  }

  ungarrison(buildingId: number): void {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || building.garrison.length === 0) return;
    for (const unitId of building.garrison) {
      const unit = this.getUnit(unitId);
      if (!unit || !this.isUnitAlive(unit)) continue;
      const spot = this.findOpenSpawn(
        building.x + this.rng.range(-1.5, 1.5),
        building.z + building.size / 2 + 1.4,
      );
      unit.x = spot.x;
      unit.z = spot.z;
      unit.prevX = spot.x;
      unit.prevZ = spot.z;
      unit.garrisonedIn = 0;
      unit.phase = 'idle';
      unit.task = { type: 'move', x: building.rallyX, z: building.rallyZ, attackMove: false, flowKey: 0, flowUntil: 0 };
      this.resetPath(unit);
    }
    building.garrison.length = 0;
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
    for (const id of unitIds) {
      const unit = this.getUnit(id);
      if (!this.isUnitAlive(unit) || unit.garrisonedIn) continue;
      unit.task = null;
      unit.path = [];
      unit.pathIndex = 0;
      unit.pathPending = false;
      this.clearAutoTarget(unit);
      unit.phase = 'idle';
      unit.homeX = unit.x;
      unit.homeZ = unit.z;
    }
  }

  setRally(buildingId: number, x: number, z: number): void {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building)) return;
    building.rallyX = clamp(x, 0.5, GRID_SIZE - 0.5);
    building.rallyZ = clamp(z, 0.5, GRID_SIZE - 0.5);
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
    if (this.economies[owner].age < def.ageUnlock) return false;
    for (let z = tz; z < tz + def.size; z++) {
      for (let x = tx; x < tx + def.size; x++) {
        if (x < 1 || z < 1 || x >= GRID_SIZE - 1 || z >= GRID_SIZE - 1) return false;
        if (mapTileAt(this.map, x, z) !== 0) return false;
        if (this.buildingAtTile(x, z)) return false;
        if (this.nodeAtTile(x, z)) return false;
        if (requireVisible && owner === 0 && this.fogState[z * GRID_SIZE + x] !== 2) return false;
      }
    }
    // Keep a one-tile breathing margin around foundations.
    for (let z = tz - 1; z <= tz + def.size; z++) {
      for (let x = tx - 1; x <= tx + def.size; x++) {
        if (x < 0 || z < 0 || x >= GRID_SIZE || z >= GRID_SIZE) continue;
        if (this.buildingAtTile(x, z) && !this.isTileInFootprint(x, z, tx, tz, def.size)) return false;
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
    if (!this.spend(owner, def.cost)) return null;
    if (owner === 0 && requireVisible && !this.canPlace(owner, kind, tx, tz, true)) {
      this.refund(owner, def.cost);
      return null;
    }
    const building = this.createBuilding(owner, kind, tx, tz, false, 0.1);
    for (const unit of this.units) {
      if (unit.phase === 'dead' || unit.garrisonedIn) continue;
      if (this.isInsideFootprint(unit.x, unit.z, building)) {
        const spot = this.findOpenSpawn(building.x + this.rng.range(-2, 2), building.z + building.size / 2 + 1.4);
        unit.x = spot.x;
        unit.z = spot.z;
        unit.prevX = spot.x;
        unit.prevZ = spot.z;
        this.resetPath(unit);
      }
    }
    this.events.push({ type: 'sfx', name: 'place' });
    this.events.push({ type: 'buildingPlaced', owner, kind });
    const villagers = builderIds
      .map((id) => this.getUnit(id))
      .filter((unit): unit is Unit => !!this.isUnitAlive(unit) && unit.kind === 'villager');
    if (villagers.length > 0) this.orderBuild(villagers.map((unit) => unit.id), building.id);
    this.markGridDirty();
    this.syncGrid();
    return building;
  }

  private isTileInFootprint(x: number, z: number, tx: number, tz: number, size: number): boolean {
    return x >= tx && z >= tz && x < tx + size && z < tz + size;
  }

  private isInsideFootprint(x: number, z: number, building: Building): boolean {
    return (
      x >= building.tx - 0.2 &&
      z >= building.tz - 0.2 &&
      x < building.tx + building.size + 0.2 &&
      z < building.tz + building.size + 0.2
    );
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
    for (const building of this.buildings) {
      if (
        building.destroyedAt < 0 &&
        tx >= building.tx &&
        tz >= building.tz &&
        tx < building.tx + building.size &&
        tz < building.tz + building.size
      ) {
        return building;
      }
    }
    return undefined;
  }

  nodeAtTile(tx: number, tz: number): ResourceNode | undefined {
    for (const node of this.nodes.values()) {
      if (!node.depleted && Math.floor(node.x) === tx && Math.floor(node.z) === tz) return node;
    }
    return undefined;
  }

  private markGridDirty(): void {
    this.gridDirty = true;
  }

  private syncGrid(): void {
    this.pathing.syncGrid(this.walkBlocked);
    this.pathSyncVersion++;
  }

  private rebuildWalkGrid(): void {
    this.pathSyncVersion++;
    this.walkBlocked.set(this.map.tiles);
    for (const node of this.nodes.values()) {
      if (node.depleted && node.id > 0) {
        const index = node.tz * GRID_SIZE + node.tx;
        if (this.walkBlocked[index] === 1) this.walkBlocked[index] = 0;
      }
    }
    for (const building of this.buildings) {
      if (building.destroyedAt >= 0 || !BUILDING_DEFS[building.kind].blocksPath) continue;
      for (let z = building.tz; z < building.tz + building.size; z++) {
        for (let x = building.tx; x < building.tx + building.size; x++) {
          if (x >= 0 && z >= 0 && x < GRID_SIZE && z < GRID_SIZE) this.walkBlocked[z * GRID_SIZE + x] = 1;
        }
      }
    }
    this.gridDirty = false;
  }

  tileWalkable(tx: number, tz: number): boolean {
    if (tx < 0 || tz < 0 || tx >= GRID_SIZE || tz >= GRID_SIZE) return false;
    return this.walkBlocked[tz * GRID_SIZE + tx] === 0;
  }

  canStandAt(x: number, z: number, radius = 0.28): boolean {
    if (x < 0.2 || z < 0.2 || x > GRID_SIZE - 0.2 || z > GRID_SIZE - 0.2) return false;
    if (!this.tileWalkable(Math.floor(x), Math.floor(z))) return false;
    const samples: Array<[number, number]> = [
      [x - radius, z],
      [x + radius, z],
      [x, z - radius],
      [x, z + radius],
    ];
    for (const [sx, sz] of samples) {
      if (!this.tileWalkable(Math.floor(sx), Math.floor(sz))) return false;
    }
    return true;
  }

  private lineWalkable(ax: number, az: number, bx: number, bz: number): boolean {
    const total = Math.hypot(bx - ax, bz - az);
    if (total < 0.001) return this.canStandAt(bx, bz, 0.2);
    const steps = Math.ceil(total / 0.4);
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(1, steps);
      if (!this.tileWalkable(Math.floor(ax + (bx - ax) * t), Math.floor(az + (bz - az) * t))) return false;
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
    const projected = this.population(building.owner) + this.queuedPopulation(building.owner);
    if (projected >= this.popCap(building.owner)) {
      this.events.push({ type: 'alert', text: 'Population limit reached — build more houses.', tone: 'warn' });
      return false;
    }
    if (!this.spend(building.owner, unitDef.cost)) {
      if (building.owner === 0) this.events.push({ type: 'alert', text: 'Not enough resources.', tone: 'warn' });
      return false;
    }
    building.queue.push({ unit: kind, progress: 0, time: unitDef.trainTime });
    if (building.owner === 0) this.events.push({ type: 'sfx', name: 'click' });
    return true;
  }

  cancelQueue(buildingId: number, index: number): void {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building)) return;
    const item = building.queue[index];
    if (!item) return;
    this.refund(building.owner, UNIT_DEFS[item.unit].cost, 0.9);
    building.queue.splice(index, 1);
  }

  researchTech(buildingId: number, techId: TechId): boolean {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || !building.complete) return false;
    const tech = TECH_DEFS[techId];
    if (!BUILDING_DEFS[building.kind].researches.includes(techId)) return false;
    if (this.hasTech(building.owner, techId) || building.research) return false;
    if (this.economies[building.owner].age < tech.age) return false;
    if (!this.spend(building.owner, tech.cost)) return false;
    building.research = { id: techId, progress: 0, time: tech.researchTime };
    if (building.owner === 0) this.events.push({ type: 'sfx', name: 'click' });
    return true;
  }

  canResearchAge(owner: Owner): { ok: boolean; reason: string; target: Age } {
    const current = this.economies[owner].age;
    if (current >= 3) return { ok: false, reason: 'Your civilization has reached its final Age.', target: 3 };
    const target = (current + 1) as Age;
    const cost = AGE_COST[target];
    const townCenter = this.getCompletedBuildings(owner, TOWN_CENTER)[0];
    if (!townCenter) return { ok: false, reason: 'A Town Center is required.', target };
    if (townCenter.ageResearch) return { ok: false, reason: 'Already advancing.', target };
    if (this.countBuildings(owner, undefined, true) - 1 < cost.buildings) {
      return { ok: false, reason: `Build ${cost.buildings} structures first (excluding the Town Center).`, target };
    }
    if (target === 3 && (!this.hasBuilding(owner, 'barracks') || !this.hasBuilding(owner, 'archery'))) {
      return { ok: false, reason: 'Castle Age requires a Barracks and an Archery Range.', target };
    }
    if (this.economies[owner].food < cost.food || this.economies[owner].gold < cost.gold) {
      return { ok: false, reason: `Needs ${cost.food} food${cost.gold ? ` and ${cost.gold} gold` : ''}.`, target };
    }
    return { ok: true, reason: `Advance to the ${AGE_NAMES[target]}.`, target };
  }

  researchAge(buildingId: number): boolean {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || building.kind !== TOWN_CENTER || !building.complete) return false;
    const check = this.canResearchAge(building.owner);
    if (!check.ok) {
      if (building.owner === 0) this.events.push({ type: 'alert', text: check.reason, tone: 'warn' });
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
    if (owner === 0) {
      this.events.push({ type: 'alert', text: `The ${AGE_NAMES[age]} has begun!`, tone: 'good' });
    }
  }

  private completeTech(building: Building): void {
    if (!building.research) return;
    const techId = building.research.id;
    const tech = TECH_DEFS[techId];
    const owner = building.owner;
    this.economies[owner].techs.add(techId);
    building.research = null;
    if (techId === 'loom') {
      for (const unit of this.getVillagers(owner)) {
        unit.maxHp += 15;
        unit.hp += 15;
      }
    }
    if (techId === 'wheelbarrow') {
      for (const unit of this.getVillagers(owner)) {
        unit.speedMul *= 1.12;
        unit.gatherMul *= 1.12;
      }
    }
    this.events.push({ type: 'sfx', name: owner === 0 ? 'buildDone' : 'click', volume: 0.45 });
    if (owner === 0) {
      this.events.push({ type: 'alert', text: `${tech.name} researched.`, tone: 'good' });
    }
  }

  // ───────────────────────────────── Update loop ─────────────────────────────────

  update(dt: number): void {
    if (this.gameOver) return;
    this.time += dt;
    this.tick++;
    this.ai.update(dt);

    for (const unit of this.units) {
      unit.prevX = unit.x;
      unit.prevZ = unit.z;
      unit.attackCooldown = Math.max(0, unit.attackCooldown - dt);
      unit.retargetTimer = Math.max(0, unit.retargetTimer - dt);
      unit.pathCooldown = Math.max(0, unit.pathCooldown - dt);
    }

    if (this.gridDirty) {
      this.rebuildWalkGrid();
      this.syncGrid();
    }
    if (this.nodesDirty) {
      this.rebuildNodeHash();
      this.nodesDirty = false;
    }
    this.unitHash.rebuild(
      this.units.filter((unit) => this.isUnitAlive(unit) && !unit.garrisonedIn),
    );

    for (const unit of this.units) {
      if (unit.phase === 'dead') {
        unit.deathTimer -= dt;
        continue;
      }
      if (unit.garrisonedIn) {
        unit.animClock += dt;
        continue;
      }
      unit.animClock += dt;
      if (unit.kind === 'villager') this.updateVillager(unit, dt);
      else this.updateMilitary(unit, dt);
    }
    this.updateBuildings(dt);
    this.updateProjectiles(dt);
    this.cleanup(dt);

    this.fogClock += dt;
    if (this.fogClock >= FOG_RATE) {
      this.fogClock = 0;
      this.updateFog();
    }
    this.pruneFlowFields();
    if (this.tick % 10 === 0) this.checkVictory();
  }

  private rebuildNodeHash(): void {
    this.nodeHash.rebuild([...this.nodes.values()].filter((node) => !node.depleted));
  }

  private updateBuildings(dt: number): void {
    for (const building of [...this.buildings]) {
      if (building.destroyedAt >= 0) continue;
      if (!building.complete) {
        let builders = 0;
        for (const unit of this.units) {
          if (
            unit.phase === 'build' &&
            unit.buildTargetId === building.id &&
            this.isUnitAlive(unit) &&
            unit.task?.type === 'build'
          ) {
            builders++;
          }
        }
        if (builders > 0) {
          const factor = 1 + (builders - 1) * 0.6;
          const rate = factor / BUILDING_DEFS[building.kind].buildTime;
          building.progress = Math.min(1, building.progress + rate * dt);
          const scaledHp = building.maxHp * Math.max(0.1, building.progress);
          if (scaledHp > building.hp) building.hp = scaledHp;
          if (this.time - (this.lastBuilderFx.get(building.id) ?? -99) > 0.85) {
            this.lastBuilderFx.set(building.id, this.time);
            this.events.push({ type: 'fx', fx: 'dust', x: building.x - building.size * 0.2, z: building.z + building.size * 0.1 });
            this.events.push({ type: 'sfx', name: 'hammer', x: building.x, z: building.z, volume: 0.5 });
          }
          if (building.progress >= 1) {
            building.complete = true;
            building.hp = building.maxHp;
            this.stats[building.owner].buildingsBuilt++;
            if (building.kind === 'farm') this.registerFarmNode(building);
            this.events.push({ type: 'buildingComplete', owner: building.owner, kind: building.kind });
            this.events.push({ type: 'sfx', name: 'buildDone', x: building.x, z: building.z });
            if (building.owner === 0) {
              this.events.push({ type: 'alert', text: `${BUILDING_DEFS[building.kind].name} completed.`, tone: 'good' });
            }
            this.markGridDirty();
            for (const unit of this.units) {
              if (unit.task?.type === 'build' && unit.task.buildingId === building.id) {
                unit.task = null;
                unit.phase = 'idle';
                unit.buildTargetId = 0;
              }
            }
          }
        }
      } else if (building.hp < building.maxHp) {
        let repairers = 0;
        for (const unit of this.units) {
          if (unit.phase === 'build' && unit.buildTargetId === building.id && this.isUnitAlive(unit)) repairers++;
        }
        if (repairers > 0) {
          const factor = 1 + (repairers - 1) * 0.6;
          const woodCost = 0.12 * factor * dt;
          const owner = building.owner;
          if (this.economies[owner].wood >= woodCost) {
            this.economies[owner].wood -= woodCost;
            building.hp = Math.min(building.maxHp, building.hp + building.maxHp * 0.015 * factor * dt);
          }
        }
      }

      this.updateBuildingYield(building, dt);
    }
  }

  private updateBuildingYield(building: Building, dt: number): void {
    if (building.queue.length > 0) {
      const item = building.queue[0]!;
      if (!item) return;
      const popNow = this.population(building.owner);
      if (popNow < this.popCap(building.owner)) {
        item.progress += dt;
        if (item.progress >= item.time) {
          const kind = item.unit;
          building.queue.shift();
          const spawn = building.hasRally
            ? this.findOpenSpawn(building.rallyX, building.rallyZ)
            : this.findOpenSpawn(building.x, building.z + building.size / 2 + 1.3);
          const unit = this.createUnit(building.owner, kind, spawn.x, spawn.z, true);
          if (building.hasRally) {
            unit.task = {
              type: 'move',
              x: building.rallyX,
              z: building.rallyZ,
              attackMove: false,
              flowKey: 0,
              flowUntil: 0,
            };
            unit.phase = 'move';
          }
          this.events.push({ type: 'trained', owner: building.owner, kind });
          this.events.push({ type: 'sfx', name: 'ack', x: building.x, z: building.z, volume: 0.35 });
        }
      }
    }

    if (building.research) {
      building.research.progress += dt;
      if (building.research.progress >= building.research.time) this.completeTech(building);
    }
    if (building.ageResearch) {
      building.ageResearch.progress += dt;
      if (building.ageResearch.progress >= building.ageResearch.time) this.completeAge(building);
    }

    if (building.kind === TOWN_CENTER && building.complete && building.garrison.length > 0) {
      building.attackCooldown -= dt;
      if (building.attackCooldown <= 0) {
        const target = this.findNearestEnemy(building.owner, building.x, building.z, 9, 'unit');
        if (target) {
          const arrows = building.garrison.length >= 4 ? 2 : 1;
          for (let i = 0; i < arrows; i++) {
            this.spawnProjectile(
              building.owner,
              building.x,
              building.z,
              target.x + this.rng.range(-0.25, 0.25),
              target.z + this.rng.range(-0.25, 0.25),
              target.id,
              'unit',
              8,
              true,
              'tcarrow',
              this.rng.chance(0.9),
            );
          }
          building.attackCooldown = 1.9;
        } else {
          building.attackCooldown = 0.7;
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const projectile = this.projectiles[i]!;
      projectile.t += dt;
      if (projectile.t < projectile.duration) continue;
      if (projectile.hit) {
        if (projectile.targetType === 'unit') {
          const target = this.getUnit(projectile.targetId);
          if (this.isUnitAlive(target)) this.damageUnit(target, projectile.damage, projectile.owner, null, 'arrow');
        } else {
          const target = this.getBuilding(projectile.targetId);
          if (this.isBuildingAlive(target)) this.damageBuilding(target, projectile.damage, projectile.owner, null);
        }
      }
      this.events.push({ type: 'fx', fx: 'dust', x: projectile.tx, z: projectile.tz });
      this.projectiles.splice(i, 1);
    }
  }

  private cleanup(dt: number): void {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const unit = this.units[i]!;
      if (unit.phase === 'dead' && unit.deathTimer <= 0) {
        if (unit.garrisonedIn) {
          const building = this.getBuilding(unit.garrisonedIn);
          if (building) building.garrison = building.garrison.filter((id) => id !== unit.id);
        }
        this.unitById.delete(unit.id);
        this.units.splice(i, 1);
      }
    }
    for (let i = this.rubble.length - 1; i >= 0; i--) {
      if (this.time > this.rubble[i]!.until) this.rubble.splice(i, 1);
    }
    void dt;
  }

  // ───────────────────────────────── Units ─────────────────────────────────

  private updateVillager(unit: Unit, dt: number): void {
    if (unit.task?.type === 'gather') {
      this.updateGathering(unit, dt);
      return;
    }
    if (unit.task?.type === 'build') {
      this.updateConstruction(unit, dt);
      return;
    }
    if (unit.task?.type === 'attack') {
      this.updateCombatUnit(unit, dt);
      return;
    }
    if (unit.task?.type === 'garrison') {
      this.updateGarrisoning(unit, dt);
      return;
    }
    if (unit.task?.type === 'move') {
      const arrived = this.moveToPoint(unit, unit.task.x, unit.task.z, 0.35, dt);
      unit.phase = arrived ? 'idle' : 'move';
      if (arrived) unit.task = null;
      return;
    }
    unit.phase = 'idle';
    // Villagers defend themselves if something is striking them at close range.
    if (unit.autoTargetType === 'unit' && unit.autoTargetId) {
      const attacker = this.getUnit(unit.autoTargetId);
      if (this.isUnitAlive(attacker) && distance(unit.x, unit.z, attacker.x, attacker.z) < 4) {
        const health = unit.hp / unit.maxHp;
        if (health > 0.25) {
          this.engageUnit(unit, attacker, dt);
          return;
        }
        const away = normalize(unit.x - attacker.x, unit.z - attacker.z);
        this.moveUnitRaw(unit, away.x, away.z, this.getUnitSpeed(unit) * 1.15, dt);
        unit.phase = 'move';
        return;
      }
      this.clearAutoTarget(unit);
    }
  }

  private updateMilitary(unit: Unit, dt: number): void {
    if (unit.task?.type === 'attack') {
      const target =
        unit.task.targetType === 'unit'
          ? this.getUnit(unit.task.targetId)
          : this.getBuilding(unit.task.targetId);
      const valid = unit.task.targetType === 'unit' ? this.isUnitAlive(target as Unit) : this.isBuildingAlive(target as Building);
      if (!valid) {
        unit.task = null;
        this.clearAutoTarget(unit);
      } else if (unit.task.targetType === 'unit') {
        this.engageUnit(unit, target as Unit, dt);
        return;
      } else {
        this.engageBuilding(unit, target as Building, dt);
        return;
      }
    }

    if (unit.task?.type === 'garrison') {
      this.updateGarrisoning(unit, dt);
      return;
    }

    const autoTarget = this.getAutoTarget(unit);
    if (autoTarget) {
      if (this.tooTempting(unit, autoTarget)) {
        this.clearAutoTarget(unit);
      } else if (autoTarget.type === 'unit') {
        this.engageUnit(unit, autoTarget.unit, dt);
        return;
      } else {
        this.engageBuilding(unit, autoTarget.building, dt);
        return;
      }
    }

    if (
      (unit.retargetTimer <= 0 && unit.stance !== 'standground') ||
      (unit.task?.type === 'move' && unit.task.attackMove)
    ) {
      this.acquireAutoTarget(unit);
      const acquired = this.getAutoTarget(unit);
      if (acquired) {
        if (acquired.type === 'unit') this.engageUnit(unit, acquired.unit, dt);
        else this.engageBuilding(unit, acquired.building, dt);
        return;
      }
    }

    if (unit.task?.type === 'move') {
      const arrived = this.moveToPoint(unit, unit.task.x, unit.task.z, 0.45, dt);
      unit.phase = arrived ? 'idle' : 'move';
      if (arrived) unit.task = null;
      return;
    }

    // Leash defensive units close to their post.
    if (unit.stance === 'defensive' && distance(unit.x, unit.z, unit.homeX, unit.homeZ) > 9) {
      const arrived = this.moveToPoint(unit, unit.homeX, unit.homeZ, 0.8, dt);
      unit.phase = arrived ? 'idle' : 'move';
      return;
    }
    unit.phase = 'idle';
  }

  private updateGathering(unit: Unit, dt: number): void {
    if (!unit.task || unit.task.type !== 'gather') return;
    let node = this.nodes.get(unit.task.nodeId);
    if (!node) {
      unit.task = null;
      unit.phase = 'idle';
      return;
    }
    if (node.depleted) {
      if (unit.carryAmount > 0) {
        this.returnResources(unit, dt);
      } else {
        this.seekNextNode(unit, node.resource, node.x, node.z);
      }
      return;
    }
    if (unit.carryAmount >= CARRY_CAPACITY) {
      this.returnResources(unit, dt);
      return;
    }
    const interactRange = node.id < 0 ? 1.75 : Math.max(1.65, node.radius + 1.15);
    const dist = distance(unit.x, unit.z, node.x, node.z);
    if (dist > interactRange) {
      const arrived = this.moveIntoRange(unit, node.x, node.z, interactRange, dt);
      unit.phase = arrived ? 'gather' : 'move';
      if (!arrived) {
        if (this.gatherStalled(unit, node.id, dist)) this.rerouteGatherer(unit, node);
        return;
      }
    }
    this.gatherWatch.delete(unit.id);
    unit.phase = 'gather';
    const resource = node.resource;
    const rate = GATHER_RATE * this.getGatherMultiplier(unit.owner, unit, resource) * dt;
    const space = CARRY_CAPACITY - unit.carryAmount;
    const take = Math.min(rate, space, node.amount);
    if (take <= 0) {
      if (unit.carryAmount > 0) this.returnResources(unit, dt);
      return;
    }
    node.amount -= take;
    unit.carryAmount += take;
    unit.carrying = resource;
    unit.gatherProgress += take;
    if (node.id < 0) {
      const farm = this.getBuilding(-node.id);
      if (farm) farm.farmAmount = node.amount;
    }
    if (this.time - unit.lastActionAt > 1.15) {
      unit.lastActionAt = this.time;
      const sfx = resource === 'wood' ? 'chop' : resource === 'food' ? 'ack' : 'mine';
      this.events.push({ type: 'sfx', name: sfx, x: unit.x, z: unit.z, volume: 0.32 });
      this.events.push({
        type: 'fx',
        fx: resource === 'wood' ? 'wood' : resource === 'food' ? 'sparkle' : 'stone',
        x: node.x,
        z: node.z,
      });
    }
    if (node.amount <= 0.001) {
      node.amount = 0;
      node.depleted = true;
      if (node.id < 0) {
        const farm = this.getBuilding(-node.id);
        if (farm) farm.farmAmount = 0;
      }
      this.nodesDirty = true;
      this.markGridDirty();
      this.events.push({ type: 'fx', fx: 'dust', x: node.x, z: node.z });
      if (unit.carryAmount > 0) {
        this.returnResources(unit, dt);
      } else {
        this.seekNextNode(unit, node.resource, node.x, node.z);
      }
    }
  }

  /**
   * Trees deep inside a forest can be unreachable. If a villager makes no progress
   * towards its node for a few seconds, give up on that node and pick another.
   */
  private gatherStalled(unit: Unit, nodeId: number, dist: number): boolean {
    let watch = this.gatherWatch.get(unit.id);
    if (!watch || watch.nodeId !== nodeId) {
      watch = { nodeId, best: dist, at: this.time, banned: watch?.banned ?? new Set<number>() };
      this.gatherWatch.set(unit.id, watch);
      return false;
    }
    if (dist < watch.best - 0.5) {
      watch.best = dist;
      watch.at = this.time;
      return false;
    }
    return this.time - watch.at > GATHER_STALL_SECONDS;
  }

  private rerouteGatherer(unit: Unit, stuck: ResourceNode): void {
    const watch = this.gatherWatch.get(unit.id);
    const banned = watch?.banned ?? new Set<number>();
    banned.add(stuck.id);
    let best: ResourceNode | null = null;
    let bestDist = Infinity;
    for (const node of this.nodeHash.queryCircle(unit.x, unit.z, 24)) {
      if (node.depleted || node.resource !== stuck.resource || banned.has(node.id)) continue;
      const d = distanceSq(unit.x, unit.z, node.x, node.z);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    if (best && unit.task?.type === 'gather') {
      unit.task = { ...unit.task, nodeId: best.id };
      this.resetPath(unit);
      this.gatherWatch.set(unit.id, { nodeId: best.id, best: distance(unit.x, unit.z, best.x, best.z), at: this.time, banned });
    } else {
      this.gatherWatch.delete(unit.id);
      unit.task = null;
      unit.phase = 'idle';
      if (unit.owner === 0) {
        this.events.push({ type: 'alert', text: 'Villagers cannot reach that resource.', tone: 'warn' });
      }
    }
  }

  private seekNextNode(unit: Unit, resource: ResourceType, x: number, z: number): void {
    let best: ResourceNode | null = null;
    let bestDist = Infinity;
    const nearby = this.nodeHash.queryCircle(x, z, 16);
    for (const node of nearby) {
      if (node.depleted || node.resource !== resource) continue;
      const d = distanceSq(unit.x, unit.z, node.x, node.z);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    if (!best) {
      for (const node of this.nodes.values()) {
        if (node.depleted || node.resource !== resource) continue;
        const d = distanceSq(unit.x, unit.z, node.x, node.z);
        if (d < bestDist && d < 55 * 55) {
          bestDist = d;
          best = node;
        }
      }
    }
    if (!best) {
      unit.task = null;
      unit.phase = 'idle';
      if (unit.owner === 0) {
        this.events.push({
          type: 'alert',
          text: `No ${resource} remains within reach. Send villagers exploring.`,
          tone: 'warn',
        });
      }
      return;
    }
    unit.task = { type: 'gather', nodeId: best.id };
    this.resetPath(unit);
    unit.phase = 'move';
    if (unit.carryAmount > 0) this.returnResources(unit, 0);
  }

  private findDropoff(unit: Unit, resource: ResourceType): Building | null {
    let best: Building | null = null;
    let bestDist = Infinity;
    for (const building of this.buildings) {
      if (
        building.owner !== unit.owner ||
        !building.complete ||
        building.destroyedAt >= 0
      ) {
        continue;
      }
      const drop = BUILDING_DEFS[building.kind].dropoff;
      if (!drop) continue;
      if (drop !== 'all' && !drop.includes(resource)) continue;
      const d = distanceSq(unit.x, unit.z, building.x, building.z);
      if (d < bestDist) {
        bestDist = d;
        best = building;
      }
    }
    return best;
  }

  private returnResources(unit: Unit, dt: number): void {
    if (unit.carryAmount < 0.01 || !unit.carrying) {
      unit.phase = 'idle';
      unit.carryAmount = 0;
      unit.carrying = null;
      return;
    }
    const dropoff = this.findDropoff(unit, unit.carrying);
    if (!dropoff) {
      unit.phase = 'idle';
      if (unit.owner === 0) {
        this.events.push({ type: 'alert', text: 'No drop-off accepts this resource.', tone: 'warn' });
      }
      return;
    }
    unit.dropoffId = dropoff.id;
    const stop = dropoff.size / 2 + 2.1;
    const dist = distance(unit.x, unit.z, dropoff.x, dropoff.z);
    if (dist > stop) {
      const arrived = this.moveIntoRange(unit, dropoff.x, dropoff.z, stop, dt);
      unit.phase = 'return';
      if (!arrived) return;
    }
    const resource = unit.carrying;
    const amount = Math.floor(unit.carryAmount);
    this.addResource(unit.owner, resource, amount);
    unit.carryAmount = 0;
    unit.carrying = null;
    unit.phase = 'idle';
    unit.animClock = 0;
    this.events.push({ type: 'sfx', name: 'deposit', x: unit.x, z: unit.z, volume: 0.25 });
    if (unit.owner === 0) {
      this.events.push({
        type: 'popup',
        text: `+${amount} ${resource}`,
        x: unit.x,
        z: unit.z,
        kind: 'resource',
      });
    }
    if (unit.task?.type === 'gather') {
      const node = this.nodes.get(unit.task.nodeId);
      if (!node || node.depleted) {
        this.seekNextNode(unit, resource, unit.x, unit.z);
      }
    }
  }

  private updateConstruction(unit: Unit, dt: number): void {
    if (!unit.task || unit.task.type !== 'build') return;
    const building = this.getBuilding(unit.task.buildingId);
    if (!this.isBuildingAlive(building)) {
      unit.task = null;
      unit.phase = 'idle';
      return;
    }
    if (building.complete && building.hp >= building.maxHp - 1) {
      unit.task = null;
      unit.phase = 'idle';
      unit.buildTargetId = 0;
      return;
    }
    const stop = building.size / 2 + 2.1;
    const dist = distance(unit.x, unit.z, building.x, building.z);
    if (dist > stop) {
      const arrived = this.moveIntoRange(unit, building.x, building.z, stop, dt);
      unit.phase = arrived ? 'build' : 'move';
      return;
    }
    unit.phase = 'build';
    unit.facing = angleTo(unit.x, unit.z, building.x, building.z);
    if (this.time - unit.lastActionAt > 1.1) {
      unit.lastActionAt = this.time;
      this.events.push({
        type: 'fx',
        fx: 'dust',
        x: unit.x + (building.x - unit.x) * 0.4,
        z: unit.z + (building.z - unit.z) * 0.2,
      });
      this.events.push({ type: 'sfx', name: 'hammer', x: unit.x, z: unit.z, volume: 0.35 });
    }
  }

  private updateGarrisoning(unit: Unit, dt: number): void {
    if (!unit.task || unit.task.type !== 'garrison') return;
    const building = this.getBuilding(unit.task.buildingId);
    if (!this.isBuildingAlive(building) || !building.complete) {
      unit.task = null;
      unit.phase = 'idle';
      return;
    }
    const stop = building.size / 2 + 2.1;
    if (distance(unit.x, unit.z, building.x, building.z) > stop) {
      const arrived = this.moveIntoRange(unit, building.x, building.z, stop, dt);
      unit.phase = arrived ? 'idle' : 'move';
      if (!arrived) return;
    }
    if (building.garrison.length >= 14) {
      unit.task = null;
      unit.phase = 'idle';
      return;
    }
    building.garrison.push(unit.id);
    unit.garrisonedIn = building.id;
    unit.phase = 'garrisoned';
    unit.task = null;
    unit.path = [];
    unit.x = building.x;
    unit.z = building.z;
    unit.prevX = building.x;
    unit.prevZ = building.z;
    this.events.push({ type: 'sfx', name: 'ack', x: unit.x, z: unit.z, volume: 0.3 });
    if (unit.owner === 0) {
      this.events.push({ type: 'alert', text: `Garrisoned at the Town Center (${building.garrison.length}).`, tone: 'info' });
    }
  }

  private updateCombatUnit(unit: Unit, dt: number): void {
    if (!unit.task || unit.task.type !== 'attack') {
      unit.phase = 'idle';
      return;
    }
    if (unit.task.targetType === 'unit') {
      const target = this.getUnit(unit.task.targetId);
      if (this.isUnitAlive(target)) this.engageUnit(unit, target, dt);
      else {
        unit.task = null;
        unit.phase = 'idle';
      }
    } else {
      const target = this.getBuilding(unit.task.targetId);
      if (this.isBuildingAlive(target)) this.engageBuilding(unit, target, dt);
      else {
        unit.task = null;
        unit.phase = 'idle';
      }
    }
  }

  // ───────────────────────────────── Movement ─────────────────────────────────

  private resetPath(unit: Unit): void {
    unit.path = [];
    unit.pathIndex = 0;
    unit.pathToken++;
    unit.pathPending = false;
    unit.pathCooldown = 0;
  }

  private requestPath(unit: Unit, x: number, z: number): void {
    if (unit.pathPending || unit.pathCooldown > 0) return;
    unit.pathPending = true;
    unit.pathCooldown = 0.8;
    const token = ++unit.pathToken;
    void this.pathing
      .findPath(unit.x, unit.z, x, z)
      .then((path) => {
        if (unit.pathToken !== token || !this.isUnitAlive(unit)) return;
        unit.path = path;
        unit.pathIndex = 0;
        unit.pathPending = false;
      })
      .catch(() => {
        unit.pathPending = false;
      });
  }

  private moveToPoint(unit: Unit, x: number, z: number, stopDistance: number, dt: number): boolean {
    const dist = distance(unit.x, unit.z, x, z);
    if (dist <= stopDistance) {
      unit.path = [];
      return true;
    }

    let targetX = x;
    let targetZ = z;
    const task = unit.task;
    if (task?.type === 'move' && task.flowKey) {
      const flow = this.flowFields.get(task.flowKey);
      if (flow && this.time < flow.until) {
        unit.flowSampleTimer -= dt;
        if (unit.flowSampleTimer <= 0) {
          unit.flowSampleTimer = 0.24;
          const tileX = Math.floor(unit.x);
          const tileZ = Math.floor(unit.z);
          const encoded = flow.field.directions[tileZ * GRID_SIZE + tileX] ?? 0;
          const dir = decodeDirection(encoded);
          if (dir.dx !== 0 || dir.dz !== 0) {
            unit.path = [{ x: tileX + 0.5 + dir.dx * 0.95, z: tileZ + 0.5 + dir.dz * 0.95 }];
            unit.pathIndex = 0;
          }
        }
        if (unit.path.length > 0) {
          const waypoint = unit.path[0]!;
          targetX = waypoint.x;
          targetZ = waypoint.z;
          if (distance(unit.x, unit.z, targetX, targetZ) < 0.35 && distance(unit.x, unit.z, x, z) > 1.4) {
            unit.path = [];
          }
        }
      }
    }

    if (task?.type !== 'move' || !task.flowKey || unit.path.length === 0) {
      if (unit.pathIndex >= unit.path.length) {
        unit.path = [];
        unit.pathIndex = 0;
        const direct = this.lineWalkable(unit.x, unit.z, x, z);
        if (direct) {
          unit.path = [{ x, z }];
          unit.pathIndex = 0;
        } else {
          this.requestPath(unit, x, z);
          return false;
        }
      }
      const waypoint = unit.path[unit.pathIndex];
      if (waypoint) {
        if (distance(unit.x, unit.z, waypoint.x, waypoint.z) < 0.42) {
          unit.pathIndex++;
          if (unit.pathIndex >= unit.path.length) {
            unit.path = [];
            unit.pathIndex = 0;
            if (distance(unit.x, unit.z, x, z) <= Math.max(stopDistance, 0.8)) return true;
            if (this.lineWalkable(unit.x, unit.z, x, z) && distance(unit.x, unit.z, x, z) < 4) {
              targetX = x;
              targetZ = z;
            } else {
              this.requestPath(unit, x, z);
              return false;
            }
          } else {
            const next = unit.path[unit.pathIndex]!;
            targetX = next.x;
            targetZ = next.z;
          }
        } else {
          targetX = waypoint.x;
          targetZ = waypoint.z;
        }
      }
    }

    const dir = normalize(targetX - unit.x, targetZ - unit.z);
    if (dir.x === 0 && dir.z === 0) return true;
    this.moveUnitRaw(unit, dir.x, dir.z, this.getUnitSpeed(unit), dt);
    if (distance(unit.x, unit.z, x, z) <= Math.max(stopDistance, 0.55)) {
      unit.path = [];
      return true;
    }
    return false;
  }

  private moveIntoRange(unit: Unit, x: number, z: number, stop: number, dt: number): boolean {
    return this.moveToPoint(unit, x, z, stop, dt);
  }

  private moveUnitRaw(unit: Unit, dirX: number, dirZ: number, speed: number, dt: number): void {
    let pushX = 0;
    let pushZ = 0;
    const nearby = this.unitHash.queryCircle(unit.x, unit.z, 1.05);
    for (const other of nearby) {
      if (other.id === unit.id || other.garrisonedIn) continue;
      const dx = unit.x - other.x;
      const dz = unit.z - other.z;
      const d2 = dx * dx + dz * dz;
      const min = unit.radius + other.radius + 0.12;
      if (d2 > 0.0001 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const strength = (min - d) / min;
        pushX += (dx / d) * strength;
        pushZ += (dz / d) * strength;
      }
    }
    let moveX = dirX + pushX * 0.7;
    let moveZ = dirZ + pushZ * 0.7;
    const len = Math.hypot(moveX, moveZ);
    if (len < 0.0001) return;
    moveX /= len;
    moveZ /= len;
    const step = speed * dt;
    const nextX = unit.x + moveX * step;
    const nextZ = unit.z + moveZ * step;
    if (this.canStandAt(nextX, nextZ, unit.radius * 0.7)) {
      unit.x = nextX;
      unit.z = nextZ;
    } else if (this.canStandAt(nextX, unit.z, unit.radius * 0.7)) {
      unit.x = nextX;
    } else if (this.canStandAt(unit.x, nextZ, unit.radius * 0.7)) {
      unit.z = nextZ;
    } else {
      unit.path = [];
      unit.pathIndex = 0;
      unit.pathCooldown = 0;
      return;
    }
    unit.facing = directionTo(moveX, moveZ);
    if (this.time - unit.lastActionAt > 2.4) unit.lastActionAt = this.time;
  }

  private formationOffsets(count: number): Vec2[] {
    const offsets: Vec2[] = [];
    const cols = Math.ceil(Math.sqrt(count));
    const spacing = 0.92;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      offsets.push({
        x: (col - (cols - 1) / 2) * spacing,
        z: (row - (Math.ceil(count / cols) - 1) / 2) * spacing,
      });
    }
    return offsets;
  }

  private requestFlowField(tx: number, tz: number): number {
    const key = this.nextFlow++;
    void this.pathing.computeFlow(tx, tz).then((field) => {
      if (field) this.flowFields.set(key, { field, until: this.time + 28 });
    });
    return key;
  }

  private pruneFlowFields(): void {
    if (this.tick % 100 !== 0) return;
    for (const [key, entry] of this.flowFields) {
      if (entry.until < this.time) this.flowFields.delete(key);
    }
  }

  // ───────────────────────────────── Combat ─────────────────────────────────

  private getAutoTarget(unit: Unit): { type: 'unit'; unit: Unit } | { type: 'building'; building: Building } | null {
    if (!unit.autoTargetType) return null;
    if (unit.autoTargetType === 'unit') {
      const target = this.getUnit(unit.autoTargetId);
      if (this.isUnitAlive(target)) return { type: 'unit', unit: target };
    } else {
      const target = this.getBuilding(unit.autoTargetId);
      if (this.isBuildingAlive(target)) return { type: 'building', building: target };
    }
    this.clearAutoTarget(unit);
    return null;
  }

  private clearAutoTarget(unit: Unit): void {
    unit.autoTargetId = 0;
    unit.autoTargetType = null;
    unit.retargetTimer = 0.35;
  }

  private tooTempting(
    unit: Unit,
    target: { type: 'unit'; unit: Unit } | { type: 'building'; building: Building },
  ): boolean {
    if (unit.garrisonedIn) return true;
    const targetX = target.type === 'unit' ? target.unit.x : target.building.x;
    const targetZ = target.type === 'unit' ? target.unit.z : target.building.z;
    if (unit.stance === 'standground' && distance(unit.x, unit.z, targetX, targetZ) > this.getUnitRange(unit.owner, unit.kind) + 1.5) {
      return true;
    }
    if (unit.stance === 'defensive' && distance(unit.homeX, unit.homeZ, targetX, targetZ) > 10) return true;
    if (unit.stance === 'aggressive' && !unit.task && distance(unit.homeX, unit.homeZ, targetX, targetZ) > 17) return true;
    return false;
  }

  private acquireAutoTarget(unit: Unit): void {
    if (unit.retargetTimer > 0) return;
    unit.retargetTimer = 0.5;
    const stanceRadius = unit.stance === 'aggressive' ? 8 : unit.stance === 'defensive' ? 6.5 : this.getUnitRange(unit.owner, unit.kind) + 1.2;
    const searchX = unit.stance === 'defensive' ? unit.homeX : unit.x;
    const searchZ = unit.stance === 'defensive' ? unit.homeZ : unit.z;
    const candidates = this.unitHash.queryCircle(searchX, searchZ, stanceRadius);
    let best: Unit | null = null;
    let bestScore = Infinity;
    for (const candidate of candidates) {
      if (candidate.owner === unit.owner || !this.isUnitAlive(candidate) || candidate.garrisonedIn) continue;
      if (unit.stance === 'defensive' && distance(unit.homeX, unit.homeZ, candidate.x, candidate.z) > 9.5) continue;
      if (unit.stance === 'standground' && distance(unit.x, unit.z, candidate.x, candidate.z) > this.getUnitRange(unit.owner, unit.kind) + 1.2) continue;
      let score = distanceSq(unit.x, unit.z, candidate.x, candidate.z);
      if (candidate.kind === 'villager') score += 6;
      if (targetCounter(unit.kind, candidate.kind) > 1.4) score -= 10;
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
    // Standing armies can break exposed structures while attack-moving.
    if (unit.stance === 'aggressive' || (unit.task?.type === 'move' && unit.task.attackMove)) {
      let building: Building | null = null;
      let buildingScore = Infinity;
      for (const candidate of this.buildings) {
        if (candidate.owner === unit.owner || !this.isBuildingAlive(candidate)) continue;
        const d = distanceSq(unit.x, unit.z, candidate.x, candidate.z);
        if (d < stanceRadius * stanceRadius && d < buildingScore) {
          buildingScore = d;
          building = candidate;
        }
      }
      if (building) {
        unit.autoTargetId = building.id;
        unit.autoTargetType = 'building';
      }
    }
  }

  private engageUnit(unit: Unit, target: Unit, dt: number): void {
    if (!this.isUnitAlive(target) || target.garrisonedIn) {
      this.clearAutoTarget(unit);
      if (unit.task?.type === 'attack') unit.task = null;
      return;
    }
    const range = this.getUnitRange(unit.owner, unit.kind) + target.radius;
    const dist = distance(unit.x, unit.z, target.x, target.z);
    if (dist > range) {
      if (unit.stance === 'standground') {
        unit.phase = 'idle';
        return;
      }
      unit.phase = 'move';
      this.moveIntoRange(unit, target.x, target.z, Math.max(0.6, range * 0.9), dt);
      return;
    }
    unit.facing = angleTo(unit.x, unit.z, target.x, target.z);
    unit.phase = 'attack';
    if (unit.attackCooldown <= 0) this.attackUnit(unit, target);
  }

  private engageBuilding(unit: Unit, target: Building, dt: number): void {
    if (!this.isBuildingAlive(target)) {
      this.clearAutoTarget(unit);
      if (unit.task?.type === 'attack') unit.task = null;
      return;
    }
    const reach = this.getUnitRange(unit.owner, unit.kind) + target.size / 2 + 1.55;
    const dist = distance(unit.x, unit.z, target.x, target.z);
    if (dist > reach) {
      unit.phase = 'move';
      this.moveIntoRange(unit, target.x, target.z, Math.max(1.2, reach * 0.9), dt);
      return;
    }
    unit.facing = angleTo(unit.x, unit.z, target.x, target.z);
    unit.phase = 'attack';
    if (unit.attackCooldown <= 0) this.attackBuilding(unit, target);
  }

  private attackUnit(attacker: Unit, target: Unit): void {
    const targetDef = UNIT_DEFS[target.kind];
    const bonus = UNIT_DEFS[attacker.kind].bonuses[targetDef.kind] ?? 1;
    const attack = this.getUnitAttack(attacker.owner, attacker.kind);
    const armor = this.getUnitArmor(target.owner, target.kind);
    const damage = Math.max(1, attack * bonus - armor);
    attacker.attackCooldown = this.attackDelay(attacker.kind);
    attacker.lastActionAt = this.time;
    if (UNIT_DEFS[attacker.kind].projectile) {
      const accuracy = 0.82;
      const hit = this.rng.chance(accuracy);
      const scatter = hit ? 0 : this.rng.range(0.4, 1.2);
      const angle = this.rng.next() * Math.PI * 2;
      this.spawnProjectile(
        attacker.owner,
        attacker.x,
        attacker.z,
        target.x + Math.cos(angle) * scatter,
        target.z + Math.sin(angle) * scatter,
        target.id,
        'unit',
        damage,
        false,
        'arrow',
        hit,
      );
      this.events.push({ type: 'sfx', name: 'bow', x: attacker.x, z: attacker.z, volume: 0.3 });
      return;
    }
    this.damageUnit(target, damage, attacker.owner, attacker, 'melee');
    this.events.push({
      type: 'sfx',
      name: attacker.kind === 'spearman' ? 'spear' : 'sword',
      x: attacker.x,
      z: attacker.z,
      volume: 0.28,
    });
  }

  private attackBuilding(attacker: Unit, target: Building): void {
    const bonus = UNIT_DEFS[attacker.kind].bonuses.building ?? 1;
    const attack = this.getUnitAttack(attacker.owner, attacker.kind);
    const armor = BUILDING_DEFS[target.kind].armor;
    const damage = Math.max(1, attack * bonus - armor);
    attacker.attackCooldown = this.attackDelay(attacker.kind);
    attacker.lastActionAt = this.time;
    if (UNIT_DEFS[attacker.kind].projectile) {
      this.spawnProjectile(
        attacker.owner,
        attacker.x,
        attacker.z,
        target.x + this.rng.range(-target.size / 3, target.size / 3),
        target.z + this.rng.range(-target.size / 3, target.size / 3),
        target.id,
        'building',
        damage,
        false,
        'arrow',
        true,
      );
      this.events.push({ type: 'sfx', name: 'bow', x: attacker.x, z: attacker.z, volume: 0.28 });
    } else {
      this.damageBuilding(target, damage, attacker.owner, attacker);
      this.events.push({ type: 'sfx', name: 'sword', x: attacker.x, z: attacker.z, volume: 0.28 });
    }
  }

  private attackDelay(kind: UnitKind): number {
    if (kind === 'archer') return 2.05;
    if (kind === 'scout') return 1.45;
    if (kind === 'villager') return 2.1;
    return 1.55;
  }

  private spawnProjectile(
    owner: Owner,
    sx: number,
    sz: number,
    tx: number,
    tz: number,
    targetId: number,
    targetType: 'unit' | 'building',
    damage: number,
    tcArrow: boolean,
    kind: 'arrow' | 'tcarrow',
    hit: boolean,
  ): void {
    const dist = distance(sx, sz, tx, tz);
    this.projectiles.push({
      id: this.nextProjectile++,
      owner,
      x: sx,
      z: sz,
      sx,
      sz,
      tx,
      tz,
      t: 0,
      duration: clamp(dist / 9 + 0.22, 0.32, 0.9),
      damage,
      targetId,
      targetType,
      kind,
      hit: tcArrow ? true : hit,
    });
  }

  damageUnit(target: Unit, rawDamage: number, attackerOwner: Owner, attacker: Unit | null, source: 'melee' | 'arrow' | 'tcarrow' = 'melee'): void {
    if (!this.isUnitAlive(target)) return;
    const damage = Math.max(1, rawDamage);
    target.hp -= damage;
    target.lastDamageAt = this.time;
    this.events.push({ type: 'fx', fx: 'hit', x: target.x, z: target.z });
    this.events.push({
      type: 'popup',
      text: `-${Math.round(damage)}`,
      x: target.x,
      z: target.z,
      kind: 'damage',
    });
    if (attacker && this.isUnitAlive(attacker)) {
      if ((target.kind !== 'villager' || target.hp < target.maxHp * 0.6) && target.owner === attacker.owner) {
        // no friendly fire bookkeeping
      }
      if (target.kind !== 'villager') {
        if (target.stance !== 'standground' && this.rng.chance(0.65)) {
          target.autoTargetId = attacker.id;
          target.autoTargetType = 'unit';
          target.retargetTimer = 0.2;
        }
      } else if (source !== 'tcarrow') {
        target.autoTargetId = attacker.id;
        target.autoTargetType = 'unit';
      }
    }
    if (target.owner === 0) this.alertAttack(0, target.x, target.z);
    else this.registerAiAttack(target.x, target.z);
    if (target.hp <= 0) this.killUnit(target, attackerOwner);
  }

  private killUnit(unit: Unit, killer: Owner): void {
    if (unit.phase === 'dead') return;
    unit.hp = 0;
    unit.phase = 'dead';
    unit.deathTimer = 2.15;
    unit.task = null;
    unit.path = [];
    unit.garrisonedIn = 0;
    this.stats[unit.owner].unitsLost++;
    if (killer !== unit.owner) this.stats[killer].unitsKilled++;
    this.events.push({ type: 'fx', fx: 'death', x: unit.x, z: unit.z });
    this.events.push({ type: 'sfx', name: 'sword', x: unit.x, z: unit.z, volume: 0.25 });
  }

  damageBuilding(target: Building, rawDamage: number, attackerOwner: Owner, attacker: Unit | null): void {
    if (!this.isBuildingAlive(target)) return;
    const def = BUILDING_DEFS[target.kind];
    const damage = Math.max(1, rawDamage - def.armor * 0.35);
    target.hp -= damage;
    target.lastDamageAt = this.time;
    this.events.push({
      type: 'popup',
      text: `-${Math.round(damage)}`,
      x: target.x,
      z: target.z + target.size * 0.2,
      kind: 'damage',
    });
    this.events.push({ type: 'fx', fx: 'hit', x: target.x + this.rng.range(-1, 1), z: target.z + this.rng.range(-1, 1) });
    if (attacker) {
      this.events.push({ type: 'sfx', name: 'hammer', x: target.x, z: target.z, volume: 0.2 });
    }
    if (target.owner === 0) this.alertAttack(0, target.x, target.z);
    else this.registerAiAttack(target.x, target.z);
    if (target.hp <= 0) this.destroyBuilding(target, attackerOwner);
  }

  private destroyBuilding(target: Building, attackerOwner: Owner): void {
    if (target.destroyedAt >= 0) return;
    target.destroyedAt = this.time;
    target.hp = 0;
    this.stats[target.owner].buildingsLost++;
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
    if (target.kind === 'farm') {
      const farmNode = this.nodes.get(-target.id);
      if (farmNode) {
        farmNode.depleted = true;
        this.nodesDirty = true;
        this.markGridDirty();
      }
    }
    this.buildingById.delete(target.id);
    const index = this.buildings.indexOf(target);
    if (index >= 0) this.buildings.splice(index, 1);
    this.rubble.push({
      id: this.nextRubble++,
      kind: target.kind,
      owner: target.owner,
      x: target.x,
      z: target.z,
      size: target.size,
      until: this.time + 45,
    });
    for (const unit of this.units) {
      if (unit.task?.type === 'build' && unit.task.buildingId === target.id) {
        unit.task = null;
        unit.phase = 'idle';
      }
      if (unit.task?.type === 'attack' && unit.task.targetType === 'building' && unit.task.targetId === target.id) {
        unit.task = null;
        this.clearAutoTarget(unit);
      }
    }
    this.events.push({ type: 'fx', fx: 'death', x: target.x, z: target.z });
    this.events.push({ type: 'sfx', name: 'buildDone', x: target.x, z: target.z, volume: 0.5 });
    this.events.push({
      type: 'alert',
      text: `${BUILDING_DEFS[target.kind].name} has been destroyed${target.owner === 0 ? '!' : '.'}`,
      tone: target.owner === 0 ? 'warn' : 'good',
    });
    this.markGridDirty();
    this.syncGrid();
    this.checkVictory();
  }

  private alertAttack(owner: Owner, x: number, z: number): void {
    if (owner !== 0) return;
    if (this.time - this.lastAttackAlert[0] < 8) return;
    this.lastAttackAlert[0] = this.time;
    this.events.push({ type: 'attackPing', owner, x, z });
    this.events.push({ type: 'underAttack', owner, x, z });
    this.events.push({ type: 'alert', text: 'Your settlement is under attack!', tone: 'warn' });
    this.events.push({ type: 'sfx', name: 'alert', volume: 0.65 });
  }

  private registerAiAttack(x: number, z: number): void {
    this.lastAttackedAt[1] = this.time;
    this.lastAttacker[1] = { x, z };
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

  private triggerAlert(text: string, tone: 'info' | 'warn' | 'good'): void {
    this.events.push({ type: 'alert', text, tone });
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
      id: nodeId,
      kind: 'berry',
      resource: 'food',
      x: building.x,
      z: building.z,
      amount: building.farmAmount,
      maxAmount: building.farmMax,
      radius: 1.15,
      tx: building.tx,
      tz: building.tz,
      variant: 0,
      depleted: building.farmAmount <= 0,
      reservedBy: -1,
    };
    this.nodes.set(nodeId, node);
    this.nodesDirty = true;
  }

  findIdleVillager(owner: Owner): Unit | null {
    return this.getIdleVillagers(owner)[0] ?? null;
  }

  // ───────────────────────────────── Fog of war ─────────────────────────────────

  private updateFog(initial = false): void {
    const state = new Uint8Array(GRID_SIZE * GRID_SIZE);
    for (let i = 0; i < state.length; i++) {
      if (this.explored[i]) state[i] = 1;
    }
    const reveal = (cx: number, cz: number, radius: number) => {
      const minX = Math.max(0, Math.floor(cx - radius));
      const maxX = Math.min(GRID_SIZE - 1, Math.ceil(cx + radius));
      const minZ = Math.max(0, Math.floor(cz - radius));
      const maxZ = Math.min(GRID_SIZE - 1, Math.ceil(cz + radius));
      const r2 = radius * radius;
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = x + 0.5 - cx;
          const dz = z + 0.5 - cz;
          if (dx * dx + dz * dz <= r2) state[z * GRID_SIZE + x] = 2;
        }
      }
    };
    for (const unit of this.units) {
      if (unit.owner !== 0 || !this.isUnitAlive(unit) || unit.garrisonedIn) continue;
      reveal(unit.x, unit.z, FOG_RADIUS[unit.kind]);
    }
    for (const building of this.buildings) {
      if (building.owner !== 0 || building.destroyedAt >= 0) continue;
      const radius = building.kind === TOWN_CENTER ? 11 : building.complete ? 7.5 : 4.5;
      reveal(building.x, building.z, radius);
    }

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
    if (tx < 0 || tz < 0 || tx >= GRID_SIZE || tz >= GRID_SIZE) return false;
    return this.fogState[tz * GRID_SIZE + tx] === 2;
  }

  isTileExplored(x: number, z: number): boolean {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (tx < 0 || tz < 0 || tx >= GRID_SIZE || tz >= GRID_SIZE) return false;
    return this.fogState[tz * GRID_SIZE + tx] >= 1;
  }

  /** Enemy entities are only targetable/rendered when their tile is visible. */
  isEntityVisible(owner: Owner, x: number, z: number): boolean {
    if (owner === 0) return true;
    return this.isTileVisible(x, z);
  }

  // ───────────────────────────────── Victory / summary ─────────────────────────────────

  checkVictory(): void {
    if (this.gameOver) return;
    for (const owner of [0, 1] as Owner[]) {
      const hasTownCenter = this.buildings.some(
        (building) => building.owner === owner && building.kind === TOWN_CENTER && building.destroyedAt < 0,
      );
      const hasPeople = this.units.some(
        (unit) => unit.owner === owner && this.isUnitAlive(unit) && (unit.kind === 'villager' || MILITARY.includes(unit.kind)),
      );
      if (!hasTownCenter && !hasPeople) {
        this.endGame((owner === 0 ? 1 : 0) as Owner, 'conquest');
        return;
      }
    }
  }

  surrender(owner: Owner): void {
    this.endGame((owner === 0 ? 1 : 0) as Owner, 'surrender');
  }

  /** End the match for a non-military reason (mission objectives met, time limit hit). */
  declareVictory(winner: Owner, reason: 'objective' | 'timeout'): void {
    this.endGame(winner, reason);
  }

  private endGame(winner: Owner, reason: MatchSummary['reason']): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.winner = winner;
    this.gameOverReason = reason;
    this.stats[0].score = this.computeScore(0);
    this.stats[1].score = this.computeScore(1);
    this.summary = {
      winner,
      duration: this.time,
      stats: [
        { ...this.stats[0], gathered: { ...this.stats[0].gathered }, ageTimes: { ...this.stats[0].ageTimes } },
        { ...this.stats[1], gathered: { ...this.stats[1].gathered }, ageTimes: { ...this.stats[1].ageTimes } },
      ],
      ages: [this.economies[0].age, this.economies[1].age],
      reason,
    };
    this.events.push({ type: 'gameOver', winner, summary: this.summary });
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
      version: 1,
      seed: this.map.seed,
      time: this.time,
      nextUnit: this.nextUnit,
      nextBuilding: this.nextBuilding,
      nextProjectile: this.nextProjectile,
      nextRubble: this.nextRubble,
      difficulty: this.difficulty,
      ...(this.scenarioId ? { scenarioId: this.scenarioId } : {}),
      ...(this.aiGrace > 0 ? { aiGrace: this.aiGrace } : {}),
      economies: this.economies.map((economy) => ({
        food: economy.food,
        wood: economy.wood,
        gold: economy.gold,
        stone: economy.stone,
        age: economy.age,
        techs: [...economy.techs],
      })) as WorldSave['economies'],
      stats: [
        { ...this.stats[0], gathered: { ...this.stats[0].gathered }, ageTimes: { ...this.stats[0].ageTimes } },
        { ...this.stats[1], gathered: { ...this.stats[1].gathered }, ageTimes: { ...this.stats[1].ageTimes } },
      ],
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
            unit.task && (unit.task.type === 'gather' || unit.task.type === 'build' || unit.task.type === 'attack')
              ? unit.task
              : null,
          phase: unit.phase,
          carrying: unit.carrying,
          carryAmount: unit.carryAmount,
          garrisonedIn: unit.garrisonedIn,
          homeX: unit.homeX,
          homeZ: unit.homeZ,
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
    if (save.seed !== this.map.seed) return;
    this.units.length = 0;
    this.unitById.clear();
    this.buildings.length = 0;
    this.buildingById.clear();
    this.projectiles.length = 0;
    this.rubble.length = 0;
    this.nodes.clear();
    this.flowFields.clear();
    this.gatherWatch.clear();
    this.difficulty = parseDifficulty(save.difficulty);
    this.aiGrace = typeof save.aiGrace === 'number' ? save.aiGrace : 0;
    this.scenarioId = save.scenarioId ?? null;
    this.time = save.time;
    this.nextUnit = save.nextUnit;
    this.nextBuilding = save.nextBuilding;
    this.nextProjectile = save.nextProjectile;
    this.nextRubble = save.nextRubble;
    for (let owner = 0; owner < 2; owner++) {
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
      };
    }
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
        maxHp: def.hp,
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
        buildStartedAt: this.time,
        farmAmount: saved.farmAmount,
        farmMax: 300,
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
      unit.facing = saved.facing;
      unit.hp = saved.hp;
      unit.maxHp = saved.maxHp;
      unit.stance = saved.stance;
      unit.task = saved.task;
      unit.phase = saved.phase;
      unit.carrying = saved.carrying;
      unit.carryAmount = saved.carryAmount;
      unit.garrisonedIn = saved.garrisonedIn;
      unit.homeX = saved.homeX;
      unit.homeZ = saved.homeZ;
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
    this.ai = new AIController(this);
    this.restored = true;
    this.updateFog(true);
    this.restored = false;
    this.gridDirty = true;
  }

  get isRestored(): boolean {
    return this.restored;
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

  getBuildCost(kind: BuildingKind): Cost {
    return BUILDING_DEFS[kind].cost;
  }

  showAlert(text: string, tone: 'info' | 'warn' | 'good' = 'info'): void {
    this.triggerAlert(text, tone);
  }

  teamAgeName(owner: Owner): string {
    return AGE_NAMES[this.economies[owner].age];
  }

  formatBank(owner: Owner): string {
    const bank = this.economies[owner];
    return `${Math.floor(bank.food)} food · ${Math.floor(bank.wood)} wood · ${Math.floor(bank.gold)} gold · ${Math.floor(bank.stone)} stone`;
  }

  worldToTile(x: number, z: number): { tx: number; tz: number } {
    return { tx: Math.floor(x), tz: Math.floor(z) };
  }

  tileToWorld(tx: number, tz: number): Vec2 {
    return { x: tx * TILE_SIZE, z: tz * TILE_SIZE };
  }

  getMap(): SkirmishMap {
    return this.map;
  }

  getPlayerStart(): Vec2 {
    return PLAYER_START;
  }

  getAiStart(): Vec2 {
    return AI_START;
  }

  ownerColor(owner: Owner): string {
    return owner === 0 ? '#4f9cf5' : '#e35d4f';
  }

  // Token-free helper used by the HUD.
  canTrain(buildingId: number, kind: UnitKind): { ok: boolean; reason?: string } {
    const building = this.getBuilding(buildingId);
    if (!this.isBuildingAlive(building) || !building.complete) return { ok: false, reason: 'Not built' };
    if (!BUILDING_DEFS[building.kind].trains.includes(kind)) return { ok: false, reason: 'Unavailable' };
    if (this.economies[building.owner].age < UNIT_DEFS[kind].ageUnlock) return { ok: false, reason: 'Age' };
    if (building.queue.length >= MAX_QUEUE) return { ok: false, reason: 'Queue full' };
    if (!this.canAfford(building.owner, UNIT_DEFS[kind].cost)) return { ok: false, reason: 'Resources' };
    if (this.population(building.owner) + this.queuedPopulation(building.owner) >= this.popCap(building.owner)) {
      return { ok: false, reason: 'Pop cap' };
    }
    return { ok: true };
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

function targetCounter(attacker: UnitKind, target: UnitKind): number {
  return UNIT_DEFS[attacker].bonuses[target] ?? 1;
}
