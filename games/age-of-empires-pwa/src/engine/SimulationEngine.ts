import {
  AGE_NAMES,
  BUILDING_DEFS,
  canAfford,
  deductCost,
  getEffectiveUnitStats,
  INITIAL_RESOURCES,
  MAP_SIZE,
  MAX_POP_CAP,
  refundCost,
  SIM_DT,
  TECH_DEFS,
  UNIT_DEFS,
  VILLAGER_CARRY_CAPACITY
} from '../data/gameData';
import {
  BuildingEntity,
  BuildingType,
  MapData,
  PlayerState,
  ProjectileEntity,
  ResourceNode,
  ResourceType,
  SerializedGameState,
  SimEvent,
  TeamId,
  TechId,
  UnitEntity,
  UnitStance,
  UnitType,
  Vec2
} from '../types/rts';
import { FogOfWar } from './FogOfWar';
import { generateSkirmishMap } from './MapGenerator';
import { PathfindingClient } from './PathfindingClient';
import { SpatialHash } from './SpatialHash';

const MAX_PROJECTILES = 96;

export class SimulationEngine {
  public map: MapData;
  public fog: FogOfWar;
  public pathfinding: PathfindingClient;
  public players: [PlayerState, PlayerState];
  public units: UnitEntity[] = [];
  public buildings: BuildingEntity[] = [];
  public resources: ResourceNode[] = [];
  public projectiles: ProjectileEntity[] = [];
  public events: SimEvent[] = [];

  public simTime = 0;
  public matchOver = false;
  public winner: TeamId | null = null;
  public matchEndReason = '';

  public readonly unitHash: SpatialHash<UnitEntity>;
  private readonly queryBuf: UnitEntity[] = [];
  private readonly walkableGrid = new Uint8Array(MAP_SIZE * MAP_SIZE);
  private nextEntityId = 1;
  private fogTickCounter = 0;
  private lastUnderAttackAlertTime = -99;
  private sfxCooldowns = new Map<string, number>();

  // Dirty flags for renderer instancing updates
  public resourcesDirty = true;

  constructor() {
    this.map = {
      width: MAP_SIZE,
      height: MAP_SIZE,
      heights: new Float32Array(MAP_SIZE * MAP_SIZE),
      biomes: new Uint8Array(MAP_SIZE * MAP_SIZE),
      seed: 1337
    };
    this.fog = new FogOfWar(MAP_SIZE, MAP_SIZE);
    this.unitHash = new SpatialHash<UnitEntity>(MAP_SIZE, MAP_SIZE, 4);
    this.players = [this.createInitialPlayer(0), this.createInitialPlayer(1)];
    this.pathfinding = new PathfindingClient((unitId, path) => {
      const u = this.getUnitById(unitId);
      if (u && u.state !== 'dead' && u.state !== 'garrisoned') {
        u.path = path;
        u.pathIndex = 0;
        u.pathPending = false;
      }
    });

    // Pre-allocate projectile pool
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        id: i,
        team: 0,
        x: 0,
        y: 0,
        z: 0,
        startX: 0,
        startY: 0,
        startZ: 0,
        targetX: 0,
        targetY: 0,
        targetZ: 0,
        targetId: -1,
        targetIsBuilding: false,
        damage: 0,
        progress: 0,
        duration: 0.5,
        arcHeight: 1.5,
        willHit: true,
        active: false
      });
    }
  }

  private createInitialPlayer(team: TeamId): PlayerState {
    return {
      team,
      age: 1,
      resources: { ...INITIAL_RESOURCES },
      popCurrent: 0,
      popCap: 5,
      researchedTechs: [],
      stats: {
        resourcesGathered: { food: 0, wood: 0, gold: 0, stone: 0 },
        unitsTrained: 0,
        unitsKilled: 0,
        unitsLost: 0,
        buildingsConstructed: 0,
        buildingsDestroyed: 0,
        feudalTime: null,
        castleTime: null
      }
    };
  }

  startNewSkirmish(seed = Math.floor(Date.now() % 1000000)): void {
    this.simTime = 0;
    this.matchOver = false;
    this.winner = null;
    this.matchEndReason = '';
    this.nextEntityId = 1;
    this.units = [];
    this.buildings = [];
    this.events = [];
    this.lastUnderAttackAlertTime = -99;
    this.sfxCooldowns.clear();
    for (const p of this.projectiles) p.active = false;

    this.players = [this.createInitialPlayer(0), this.createInitialPlayer(1)];

    const gen = generateSkirmishMap(seed, 5000);
    this.map = gen.map;
    this.resources = gen.resources;
    this.nextEntityId = 10000;
    this.resourcesDirty = true;

    this.rebuildWalkabilityGrid();

    // Symmetric starting bases: 1 Town Center + 3 Villagers + 1 Scout
    this.spawnStartingBase(0, gen.playerSpawn.tileX, gen.playerSpawn.tileZ);
    this.spawnStartingBase(1, gen.aiSpawn.tileX, gen.aiSpawn.tileZ);

    this.pathfinding.initGrid(MAP_SIZE, MAP_SIZE, this.walkableGrid);
    this.recomputePopulation();
    this.fog.reset();
    this.fog.update(0, this.units, this.buildings);
  }

  private spawnStartingBase(team: TeamId, tcTileX: number, tcTileZ: number): void {
    const tc = this.createBuildingEntity(team, 'town_center', tcTileX, tcTileZ, true);
    this.buildings.push(tc);
    this.markBuildingWalkability(tc, false);

    // 3 Villagers around TC
    const vOffsets: Array<[number, number]> = [
      [-1.1, 2.0],
      [2.0, -1.1],
      [4.8, 2.0]
    ];
    for (const [ox, oz] of vOffsets) {
      this.spawnUnit(team, 'villager', tcTileX + ox, tcTileZ + oz, false);
    }

    // 1 Scout Cavalry facing center
    const scoutX = team === 0 ? tcTileX + 5.2 : tcTileX - 1.2;
    const scoutZ = team === 0 ? tcTileZ - 1.2 : tcTileZ + 5.2;
    this.spawnUnit(team, 'scout', scoutX, scoutZ, false);
  }

  public getTerrainHeight(x: number, z: number): number {
    const tx = Math.max(0, Math.min(MAP_SIZE - 1, Math.floor(x)));
    const tz = Math.max(0, Math.min(MAP_SIZE - 1, Math.floor(z)));
    return this.map.heights[tz * MAP_SIZE + tx];
  }

  private rebuildWalkabilityGrid(): void {
    this.walkableGrid.fill(1);
    // Border margin unwalkable
    for (let i = 0; i < MAP_SIZE; i++) {
      this.walkableGrid[i] = 0;
      this.walkableGrid[(MAP_SIZE - 1) * MAP_SIZE + i] = 0;
      this.walkableGrid[i * MAP_SIZE] = 0;
      this.walkableGrid[i * MAP_SIZE + (MAP_SIZE - 1)] = 0;
    }
    for (const r of this.resources) {
      if (!r.depleted) {
        this.walkableGrid[r.tileZ * MAP_SIZE + r.tileX] = 0;
      }
    }
    for (const b of this.buildings) {
      if (b.hp > 0 && b.type !== 'farm') {
        this.markBuildingWalkability(b, false);
      }
    }
  }

  private markBuildingWalkability(b: BuildingEntity, walkable: boolean): void {
    if (b.type === 'farm') return; // Farms are walkable
    const val = walkable ? 1 : 0;
    for (let dz = 0; dz < b.footprint; dz++) {
      for (let dx = 0; dx < b.footprint; dx++) {
        const tx = b.tileX + dx;
        const tz = b.tileZ + dz;
        if (tx >= 0 && tz >= 0 && tx < MAP_SIZE && tz < MAP_SIZE) {
          this.walkableGrid[tz * MAP_SIZE + tx] = val;
          this.pathfinding.setCellWalkable(tx, tz, walkable);
        }
      }
    }
  }

  private createBuildingEntity(
    team: TeamId,
    type: BuildingType,
    tileX: number,
    tileZ: number,
    complete: boolean
  ): BuildingEntity {
    const def = BUILDING_DEFS[type];
    const centerX = tileX + def.footprint / 2;
    const centerZ = tileZ + def.footprint / 2;
    const rallyOffset = team === 0 ? 1 : -1;
    const rallyX = Math.max(2, Math.min(MAP_SIZE - 2, centerX + rallyOffset * (def.footprint * 0.5 + 1.4)));
    const rallyZ = Math.max(2, Math.min(MAP_SIZE - 2, centerZ - rallyOffset * (def.footprint * 0.5 + 1.4)));

    return {
      id: this.nextEntityId++,
      team,
      type,
      tileX,
      tileZ,
      x: centerX,
      z: centerZ,
      footprint: def.footprint,
      hp: complete ? def.maxHp : Math.max(15, Math.round(def.maxHp * 0.1)),
      maxHp: def.maxHp,
      buildProgress: complete ? 1 : 0.1,
      complete,
      rallyPoint: { x: rallyX, z: rallyZ },
      queue: [],
      garrisonedUnitIds: [],
      attackTimer: 0,
      hitFlash: 0,
      destroyedTimer: 0,
      lastSeenByPlayer: team === 0,
      farmFoodRemaining: type === 'farm' ? 250 : 0
    };
  }

  public spawnUnit(team: TeamId, type: UnitType, x: number, z: number, countStat = true): UnitEntity {
    const player = this.players[team];
    const stats = getEffectiveUnitStats(type, player.age, player.researchedTechs);
    const clampedX = Math.max(1.5, Math.min(MAP_SIZE - 1.5, x));
    const clampedZ = Math.max(1.5, Math.min(MAP_SIZE - 1.5, z));

    const unit: UnitEntity = {
      id: this.nextEntityId++,
      team,
      type,
      x: clampedX,
      z: clampedZ,
      prevX: clampedX,
      prevZ: clampedZ,
      facing: team === 0 ? Math.PI * 0.25 : -Math.PI * 0.75,
      prevFacing: team === 0 ? Math.PI * 0.25 : -Math.PI * 0.75,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      state: 'idle',
      stance: type === 'villager' ? 'defensive' : 'aggressive',
      animTime: Math.random() * 5,
      path: [],
      pathIndex: 0,
      pathPending: false,
      moveTarget: null,
      leashOrigin: { x: clampedX, z: clampedZ },
      stuckTimer: 0,
      targetEntityId: null,
      targetIsBuilding: false,
      attackTimer: 0,
      resourceNodeId: null,
      lastResourceType: null,
      carryType: null,
      carryAmount: 0,
      gatherTimer: 0,
      dropOffBuildingId: null,
      buildTargetId: null,
      garrisonBuildingId: null,
      hitFlash: 0
    };
    this.units.push(unit);
    if (countStat) {
      player.stats.unitsTrained++;
    }
    return unit;
  }

  public getUnitById(id: number): UnitEntity | undefined {
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].id === id) return this.units[i];
    }
    return undefined;
  }

  public getBuildingById(id: number): BuildingEntity | undefined {
    for (let i = 0; i < this.buildings.length; i++) {
      if (this.buildings[i].id === id) return this.buildings[i];
    }
    return undefined;
  }

  public getResourceById(id: number): ResourceNode | undefined {
    for (let i = 0; i < this.resources.length; i++) {
      if (this.resources[i].id === id) return this.resources[i];
    }
    return undefined;
  }

  private emitRateLimitedSfx(sound: SimEvent & { type: 'sfx' }, cooldownSec: number): void {
    const key = `${sound.sound}_${sound.team ?? 0}`;
    const last = this.sfxCooldowns.get(key) ?? -99;
    if (this.simTime - last >= cooldownSec) {
      this.sfxCooldowns.set(key, this.simTime);
      this.events.push(sound);
    }
  }

  public canPlaceBuilding(team: TeamId, type: BuildingType, tileX: number, tileZ: number): boolean {
    const def = BUILDING_DEFS[type];
    const player = this.players[team];
    if (player.age < def.minAge) return false;
    if (!canAfford(player.resources, def.cost)) return false;

    const fp = def.footprint;
    if (tileX < 2 || tileZ < 2 || tileX + fp > MAP_SIZE - 2 || tileZ + fp > MAP_SIZE - 2) {
      return false;
    }

    for (let dz = 0; dz < fp; dz++) {
      for (let dx = 0; dx < fp; dx++) {
        const tx = tileX + dx;
        const tz = tileZ + dz;
        if (this.walkableGrid[tz * MAP_SIZE + tx] === 0) return false;
        if (team === 0 && !this.fog.isExplored(tx + 0.5, tz + 0.5)) return false;
      }
    }

    // Check overlap with existing farms/buildings
    for (const b of this.buildings) {
      if (b.hp <= 0) continue;
      if (
        tileX < b.tileX + b.footprint &&
        tileX + fp > b.tileX &&
        tileZ < b.tileZ + b.footprint &&
        tileZ + fp > b.tileZ
      ) {
        return false;
      }
    }

    // Check enemy units blocking footprint
    const cx = tileX + fp / 2;
    const cz = tileZ + fp / 2;
    for (const u of this.units) {
      if (u.state === 'dead' || u.state === 'garrisoned') continue;
      if (u.team !== team && Math.abs(u.x - cx) < fp * 0.5 + 0.5 && Math.abs(u.z - cz) < fp * 0.5 + 0.5) {
        return false;
      }
    }

    return true;
  }

  public placeBuilding(
    team: TeamId,
    type: BuildingType,
    tileX: number,
    tileZ: number,
    builderIds: number[]
  ): BuildingEntity | null {
    if (!this.canPlaceBuilding(team, type, tileX, tileZ)) {
      if (team === 0) {
        this.events.push({ type: 'sfx', sound: 'error', team: 0 });
      }
      return null;
    }

    const def = BUILDING_DEFS[type];
    deductCost(this.players[team].resources, def.cost);

    const building = this.createBuildingEntity(team, type, tileX, tileZ, false);
    this.buildings.push(building);
    this.markBuildingWalkability(building, false);

    // Assign selected villagers (or nearest idle villager) to construct
    let assigned = 0;
    for (const id of builderIds) {
      const u = this.getUnitById(id);
      if (u && u.team === team && u.type === 'villager' && u.state !== 'dead' && u.state !== 'garrisoned') {
        this.commandBuildOrRepair(u, building);
        assigned++;
      }
    }
    if (assigned === 0) {
      const nearestVil = this.findNearestVillager(team, building.x, building.z);
      if (nearestVil) {
        this.commandBuildOrRepair(nearestVil, building);
      }
    }

    if (team === 0) {
      this.events.push({ type: 'sfx', sound: 'hammer', x: building.x, z: building.z, team: 0 });
      this.events.push({ type: 'haptic', pattern: 'build' });
      this.events.push({ type: 'vfx_burst', kind: 'build', x: building.x, z: building.z });
    }
    return building;
  }

  private findNearestVillager(team: TeamId, x: number, z: number): UnitEntity | null {
    let best: UnitEntity | null = null;
    let bestScore = Infinity;
    for (const u of this.units) {
      if (u.team !== team || u.type !== 'villager' || u.state === 'dead' || u.state === 'garrisoned') continue;
      const d = Math.hypot(u.x - x, u.z - z) + (u.state === 'idle' ? 0 : 12);
      if (d < bestScore) {
        bestScore = d;
        best = u;
      }
    }
    return best;
  }

  public canQueueTech(team: TeamId, techId: TechId): { ok: boolean; reason?: string } {
    const player = this.players[team];
    const def = TECH_DEFS[techId];
    if (player.researchedTechs.includes(techId)) return { ok: false, reason: 'Already researched' };
    if (player.age < def.minAge) return { ok: false, reason: `Requires ${AGE_NAMES[def.minAge]}` };
    if (techId === 'feudal_age' && player.age >= 2) return { ok: false, reason: 'Already Feudal+' };
    if (techId === 'castle_age' && player.age >= 3) return { ok: false, reason: 'Already Castle Age' };

    // Already in any queue?
    for (const b of this.buildings) {
      if (b.team === team && b.queue.some((q) => q.kind === 'tech' && q.id === techId)) {
        return { ok: false, reason: 'Researching...' };
      }
    }

    // Prerequisite building count for Age Up
    if (def.requiredBuildings) {
      const completedNonTc = this.buildings.filter(
        (b) => b.team === team && b.complete && b.hp > 0 && b.type !== 'town_center' && b.type !== 'farm'
      ).length;
      if (completedNonTc < def.requiredBuildings.count) {
        return { ok: false, reason: `Need ${def.requiredBuildings.count} buildings` };
      }
    }

    if (!canAfford(player.resources, def.cost)) return { ok: false, reason: 'Insufficient resources' };
    return { ok: true };
  }

  public queueUnit(buildingId: number, unitType: UnitType): boolean {
    const b = this.getBuildingById(buildingId);
    if (!b || !b.complete || b.hp <= 0 || b.queue.length >= 5) return false;
    const bDef = BUILDING_DEFS[b.type];
    if (!bDef.trains.includes(unitType)) return false;

    const uDef = UNIT_DEFS[unitType];
    const player = this.players[b.team];
    if (player.age < uDef.minAge) return false;
    if (!canAfford(player.resources, uDef.cost)) {
      if (b.team === 0) {
        this.events.push({ type: 'sfx', sound: 'error', team: 0 });
        this.events.push({ type: 'alert', message: 'Not enough resources!', tone: 'warn' });
      }
      return false;
    }

    deductCost(player.resources, uDef.cost);
    b.queue.push({
      kind: 'unit',
      id: unitType,
      remainingTime: uDef.trainTime,
      totalTime: uDef.trainTime
    });
    if (b.team === 0) {
      this.events.push({ type: 'sfx', sound: 'ui_click', team: 0 });
    }
    return true;
  }

  public queueTech(buildingId: number, techId: TechId): boolean {
    const b = this.getBuildingById(buildingId);
    if (!b || !b.complete || b.hp <= 0 || b.queue.length >= 5) return false;
    const bDef = BUILDING_DEFS[b.type];
    if (!bDef.researches.includes(techId)) return false;

    const check = this.canQueueTech(b.team, techId);
    if (!check.ok) {
      if (b.team === 0 && check.reason) {
        this.events.push({ type: 'sfx', sound: 'error', team: 0 });
        this.events.push({ type: 'alert', message: check.reason, tone: 'warn' });
      }
      return false;
    }

    const tDef = TECH_DEFS[techId];
    deductCost(this.players[b.team].resources, tDef.cost);
    b.queue.push({
      kind: 'tech',
      id: techId,
      remainingTime: tDef.researchTime,
      totalTime: tDef.researchTime
    });
    if (b.team === 0) {
      this.events.push({ type: 'sfx', sound: 'ui_click', team: 0 });
    }
    return true;
  }

  public cancelQueueItem(buildingId: number, index: number): void {
    const b = this.getBuildingById(buildingId);
    if (!b || index < 0 || index >= b.queue.length) return;
    const [item] = b.queue.splice(index, 1);
    const player = this.players[b.team];
    if (item.kind === 'unit') {
      refundCost(player.resources, UNIT_DEFS[item.id as UnitType].cost);
    } else {
      refundCost(player.resources, TECH_DEFS[item.id as TechId].cost);
    }
    if (b.team === 0) {
      this.events.push({ type: 'sfx', sound: 'ui_click', team: 0 });
    }
  }

  public setBuildingRallyPoint(buildingId: number, x: number, z: number): void {
    const b = this.getBuildingById(buildingId);
    if (!b) return;
    b.rallyPoint = {
      x: Math.max(1.5, Math.min(MAP_SIZE - 1.5, x)),
      z: Math.max(1.5, Math.min(MAP_SIZE - 1.5, z))
    };
    if (b.team === 0) {
      this.events.push({ type: 'vfx_ring', kind: 'rally', x: b.rallyPoint.x, z: b.rallyPoint.z });
      this.events.push({ type: 'sfx', sound: 'ui_click', team: 0 });
    }
  }

  // ==================== UNIT COMMANDS ====================

  public commandMove(unitIds: number[], targetX: number, targetZ: number, attackMove = false, emitFeedback = true): void {
    const validUnits = unitIds
      .map((id) => this.getUnitById(id))
      .filter((u): u is UnitEntity => !!u && u.state !== 'dead' && u.state !== 'garrisoned');
    if (validUnits.length === 0) return;

    const cols = Math.ceil(Math.sqrt(validUnits.length));
    const spacing = 0.95;

    validUnits.forEach((u, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const ox = (col - (cols - 1) / 2) * spacing;
      const oz = (row - (Math.ceil(validUnits.length / cols) - 1) / 2) * spacing;
      const gx = Math.max(1.5, Math.min(MAP_SIZE - 1.5, targetX + ox));
      const gz = Math.max(1.5, Math.min(MAP_SIZE - 1.5, targetZ + oz));

      u.state = attackMove ? 'attack_moving' : 'moving';
      u.moveTarget = { x: gx, z: gz };
      u.leashOrigin = { x: gx, z: gz };
      u.targetEntityId = null;
      u.resourceNodeId = null;
      u.buildTargetId = null;
      u.garrisonBuildingId = null;
      u.pathPending = true;
      this.pathfinding.requestPath(u.id, u.x, u.z, gx, gz);
    });

    if (emitFeedback && validUnits[0].team === 0) {
      this.events.push({
        type: 'vfx_ring',
        kind: attackMove ? 'attack' : 'move',
        x: targetX,
        z: targetZ
      });
      this.events.push({
        type: 'sfx',
        sound: validUnits[0].type === 'villager' ? 'ack_villager' : 'ack_military',
        team: 0
      });
    }
  }

  public commandGather(unitIds: number[], nodeId: number, emitFeedback = true): void {
    const node = this.getResourceById(nodeId);
    if (!node || node.depleted) return;

    let any = false;
    for (const id of unitIds) {
      const u = this.getUnitById(id);
      if (!u || u.type !== 'villager' || u.state === 'dead' || u.state === 'garrisoned') continue;
      this.assignVillagerToNode(u, node);
      any = true;
    }

    if (any && emitFeedback) {
      this.events.push({ type: 'vfx_ring', kind: 'gather', x: node.x, z: node.z });
      this.events.push({ type: 'sfx', sound: 'ack_villager', team: 0 });
    }
  }

  public commandGatherFarm(unitIds: number[], farmId: number, emitFeedback = true): void {
    const farm = this.getBuildingById(farmId);
    if (!farm || farm.type !== 'farm' || !farm.complete || farm.farmFoodRemaining <= 0) return;

    let any = false;
    for (const id of unitIds) {
      const u = this.getUnitById(id);
      if (!u || u.type !== 'villager' || u.state === 'dead' || u.state === 'garrisoned') continue;
      u.state = 'gathering';
      u.resourceNodeId = null;
      u.buildTargetId = farm.id; // Reuse buildTargetId for active farm harvesting when farm is complete
      u.lastResourceType = 'food';
      u.targetEntityId = null;
      u.garrisonBuildingId = null;
      u.pathPending = true;
      this.pathfinding.requestPath(u.id, u.x, u.z, farm.x, farm.z);
      any = true;
    }

    if (any && emitFeedback) {
      this.events.push({ type: 'vfx_ring', kind: 'gather', x: farm.x, z: farm.z });
      this.events.push({ type: 'sfx', sound: 'ack_villager', team: 0 });
    }
  }

  private assignVillagerToNode(u: UnitEntity, node: ResourceNode): void {
    if (u.carryType && u.carryType !== node.resourceType) {
      u.carryAmount = 0;
    }
    u.state = 'gathering';
    u.resourceNodeId = node.id;
    u.lastResourceType = node.resourceType;
    u.targetEntityId = null;
    u.buildTargetId = null;
    u.garrisonBuildingId = null;
    u.pathPending = true;
    this.pathfinding.requestPath(u.id, u.x, u.z, node.x, node.z);
  }

  public commandBuildOrRepair(u: UnitEntity, building: BuildingEntity): void {
    u.state = 'building';
    u.buildTargetId = building.id;
    u.resourceNodeId = null;
    u.targetEntityId = null;
    u.garrisonBuildingId = null;
    u.pathPending = true;
    this.pathfinding.requestPath(u.id, u.x, u.z, building.x, building.z);
  }

  public commandAttack(unitIds: number[], targetId: number, targetIsBuilding: boolean, emitFeedback = true): void {
    const targetPos = targetIsBuilding
      ? this.getBuildingById(targetId)
      : this.getUnitById(targetId);
    if (!targetPos) return;

    let any = false;
    let isPlayer = false;
    for (const id of unitIds) {
      const u = this.getUnitById(id);
      if (!u || u.state === 'dead' || u.state === 'garrisoned') continue;
      u.state = 'attacking';
      u.targetEntityId = targetId;
      u.targetIsBuilding = targetIsBuilding;
      u.resourceNodeId = null;
      u.buildTargetId = null;
      u.garrisonBuildingId = null;
      u.leashOrigin = { x: u.x, z: u.z };
      u.pathPending = true;
      this.pathfinding.requestPath(u.id, u.x, u.z, targetPos.x, targetPos.z);
      any = true;
      if (u.team === 0) isPlayer = true;
    }

    if (any && emitFeedback && isPlayer) {
      this.events.push({ type: 'vfx_ring', kind: 'attack', x: targetPos.x, z: targetPos.z });
      this.events.push({ type: 'sfx', sound: 'ack_military', team: 0 });
    }
  }

  public commandSetStance(unitIds: number[], stance: UnitStance): void {
    for (const id of unitIds) {
      const u = this.getUnitById(id);
      if (u && u.state !== 'dead') {
        u.stance = stance;
        u.leashOrigin = { x: u.x, z: u.z };
      }
    }
    this.events.push({ type: 'sfx', sound: 'ui_click', team: 0 });
  }

  public commandGarrison(unitIds: number[], buildingId: number): void {
    const b = this.getBuildingById(buildingId);
    if (!b || !b.complete || BUILDING_DEFS[b.type].garrisonCapacity <= 0) return;

    for (const id of unitIds) {
      const u = this.getUnitById(id);
      if (!u || u.team !== b.team || u.type !== 'villager' || u.state === 'dead' || u.state === 'garrisoned') continue;
      u.garrisonBuildingId = b.id;
      u.state = 'moving';
      u.moveTarget = { x: b.x, z: b.z };
      u.resourceNodeId = null;
      u.buildTargetId = null;
      u.targetEntityId = null;
      u.pathPending = true;
      this.pathfinding.requestPath(u.id, u.x, u.z, b.x, b.z);
    }
    if (b.team === 0) {
      this.events.push({ type: 'sfx', sound: 'ack_villager', team: 0 });
    }
  }

  public ungarrisonAll(buildingId: number): void {
    const b = this.getBuildingById(buildingId);
    if (!b || b.garrisonedUnitIds.length === 0) return;
    const ids = [...b.garrisonedUnitIds];
    b.garrisonedUnitIds.length = 0;

    ids.forEach((uid, idx) => {
      const u = this.getUnitById(uid);
      if (!u) return;
      const angle = (idx / Math.max(1, ids.length)) * Math.PI * 2;
      const dist = b.footprint * 0.5 + 1.1;
      u.x = Math.max(1.5, Math.min(MAP_SIZE - 1.5, b.x + Math.cos(angle) * dist));
      u.z = Math.max(1.5, Math.min(MAP_SIZE - 1.5, b.z + Math.sin(angle) * dist));
      u.prevX = u.x;
      u.prevZ = u.z;
      u.state = 'idle';
      u.garrisonBuildingId = null;
      u.moveTarget = null;
      u.path = [];
    });

    if (b.team === 0) {
      this.events.push({ type: 'sfx', sound: 'ack_villager', team: 0 });
    }
  }

  public surrender(team: TeamId): void {
    if (this.matchOver) return;
    this.matchOver = true;
    this.winner = team === 0 ? 1 : 0;
    this.matchEndReason = team === 0 ? 'You surrendered the skirmish.' : 'Enemy surrendered!';
    this.events.push({ type: 'match_end', winner: this.winner, reason: this.matchEndReason });
  }

  // ==================== FIXED TIMESTEP SIMULATION (20 Hz) ====================

  public step(dt = SIM_DT): void {
    if (this.matchOver) return;

    this.simTime += dt;
    this.pathfinding.flushPatches();

    // 1. Rebuild spatial hash & snapshot previous transforms for 60 FPS interpolation
    this.unitHash.clear();
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      u.prevX = u.x;
      u.prevZ = u.z;
      u.prevFacing = u.facing;
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 3.5);
      if (u.attackTimer > 0) u.attackTimer = Math.max(0, u.attackTimer - dt);
      if (u.state !== 'dead' && u.state !== 'garrisoned') {
        this.unitHash.insert(u);
      }
    }

    // 2. Update Buildings (production, tech, garrison TC arrows, rubble fade)
    this.updateBuildings(dt);

    // 3. Update Units (AI state machine, movement, boids avoidance, combat, gathering)
    this.updateUnits(dt);

    // 4. Update Projectiles (parabolic arcs & impact damage)
    this.updateProjectiles(dt);

    // 5. Cleanup dead units & rubble
    this.cleanupEntities(dt);

    // 6. Recompute Pop Cap & Current Pop
    this.recomputePopulation();

    // 7. Update Fog of War at 10 Hz (every 2 ticks) to save mobile CPU
    this.fogTickCounter++;
    if (this.fogTickCounter >= 2) {
      this.fogTickCounter = 0;
      this.fog.update(0, this.units, this.buildings);
      // Update last-seen flag for enemy static buildings
      for (const b of this.buildings) {
        if (b.team === 1 && b.hp > 0 && this.fog.isVisible(b.x, b.z)) {
          b.lastSeenByPlayer = true;
        }
      }
    }

    // 8. Check Victory / Defeat conditions every second
    if (Math.floor(this.simTime * SIM_DT * 20) % 20 === 0) {
      this.checkMatchEnd();
    }
  }

  private updateBuildings(dt: number): void {
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 3.5);
      if (b.attackTimer > 0) b.attackTimer = Math.max(0, b.attackTimer - dt);

      if (b.hp <= 0) {
        b.destroyedTimer = Math.max(0, b.destroyedTimer - dt);
        continue;
      }

      if (!b.complete) continue;

      // Production / Tech Queue
      if (b.queue.length > 0) {
        const current = b.queue[0];
        const player = this.players[b.team];
        const canPopSpawn =
          current.kind === 'tech' ||
          player.popCurrent + UNIT_DEFS[current.id as UnitType].popCost <= player.popCap;

        if (canPopSpawn) {
          current.remainingTime -= dt;
          if (current.remainingTime <= 0) {
            b.queue.shift();
            if (current.kind === 'unit') {
              this.finishUnitTraining(b, current.id as UnitType);
            } else {
              this.finishTechResearch(b.team, current.id as TechId);
            }
          }
        }
      }

      // Garrisoned Town Center defensive arrow fire
      const def = BUILDING_DEFS[b.type];
      if (def.canAttack && b.garrisonedUnitIds.length > 0 && b.attackTimer <= 0) {
        const bonusRange = this.players[b.team].researchedTechs.includes('fletching') ? 1 : 0;
        const range = def.attackRange + bonusRange;
        const target = this.findNearestEnemyUnit(b.team, b.x, b.z, range);
        if (target) {
          const volleys = Math.min(4, 1 + Math.floor(b.garrisonedUnitIds.length / 2));
          const dmg = def.attackDamage + (this.players[b.team].researchedTechs.includes('fletching') ? 1 : 0);
          for (let v = 0; v < volleys; v++) {
            this.spawnProjectile(
              b.team,
              b.x + (v - (volleys - 1) / 2) * 0.35,
              2.6,
              b.z,
              target.x,
              0.7,
              target.z,
              target.id,
              false,
              dmg,
              0.92
            );
          }
          b.attackTimer = 1.65;
          if (b.team === 0 || this.fog.isVisible(b.x, b.z)) {
            this.emitRateLimitedSfx({ type: 'sfx', sound: 'bow', x: b.x, z: b.z, team: b.team }, 0.2);
          }
        }
      }
    }
  }

  private finishUnitTraining(b: BuildingEntity, unitType: UnitType): void {
    const dirX = b.rallyPoint.x - b.x;
    const dirZ = b.rallyPoint.z - b.z;
    const len = Math.hypot(dirX, dirZ) || 1;
    const spawnDist = b.footprint * 0.5 + 0.85;
    const sx = b.x + (dirX / len) * spawnDist;
    const sz = b.z + (dirZ / len) * spawnDist;

    const unit = this.spawnUnit(b.team, unitType, sx, sz, true);

    // Check if rally point is on a resource node (auto-gather for villagers!)
    if (unitType === 'villager') {
      const nearRes = this.findResourceNear(b.rallyPoint.x, b.rallyPoint.z, 1.3);
      if (nearRes) {
        this.assignVillagerToNode(unit, nearRes);
        return;
      }
    }

    if (Math.hypot(b.rallyPoint.x - sx, b.rallyPoint.z - sz) > 1.2) {
      this.commandMove([unit.id], b.rallyPoint.x, b.rallyPoint.z, false, false);
    }
  }

  private finishTechResearch(team: TeamId, techId: TechId): void {
    const player = this.players[team];
    if (!player.researchedTechs.includes(techId)) {
      player.researchedTechs.push(techId);
    }

    if (techId === 'feudal_age' && player.age < 2) {
      player.age = 2;
      player.stats.feudalTime = this.simTime;
      this.applyGlobalUnitStatUpgrade(team);
      this.events.push({ type: 'age_up', team, age: 2 });
      if (team === 0) {
        this.events.push({ type: 'sfx', sound: 'age_up', team: 0 });
        this.events.push({ type: 'haptic', pattern: 'fanfare' });
        this.events.push({ type: 'alert', message: 'Advanced to Feudal Age!', tone: 'gold' });
      } else {
        this.events.push({ type: 'alert', message: 'Enemy advanced to Feudal Age!', tone: 'warn' });
      }
    } else if (techId === 'castle_age' && player.age < 3) {
      player.age = 3;
      player.stats.castleTime = this.simTime;
      this.applyGlobalUnitStatUpgrade(team);
      this.events.push({ type: 'age_up', team, age: 3 });
      if (team === 0) {
        this.events.push({ type: 'sfx', sound: 'age_up', team: 0 });
        this.events.push({ type: 'haptic', pattern: 'fanfare' });
        this.events.push({ type: 'alert', message: 'Advanced to Castle Age!', tone: 'gold' });
      } else {
        this.events.push({ type: 'alert', message: 'Enemy reached Castle Age!', tone: 'danger' });
      }
    } else {
      this.applyGlobalUnitStatUpgrade(team);
      if (team === 0) {
        this.events.push({ type: 'sfx', sound: 'build_complete', team: 0 });
        this.events.push({ type: 'alert', message: `${TECH_DEFS[techId].name} researched!`, tone: 'gold' });
      }
    }
  }

  private applyGlobalUnitStatUpgrade(team: TeamId): void {
    const player = this.players[team];
    for (const u of this.units) {
      if (u.team !== team || u.state === 'dead') continue;
      const stats = getEffectiveUnitStats(u.type, player.age, player.researchedTechs);
      const hpDiff = stats.maxHp - u.maxHp;
      if (hpDiff > 0) {
        u.maxHp = stats.maxHp;
        u.hp = Math.min(u.maxHp, u.hp + hpDiff);
      }
    }
  }

  private updateUnits(dt: number): void {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.state === 'dead' || u.state === 'garrisoned') continue;

      u.animTime += dt;

      // Garrison arrival check
      if (u.garrisonBuildingId !== null) {
        const gb = this.getBuildingById(u.garrisonBuildingId);
        if (!gb || gb.hp <= 0 || !gb.complete) {
          u.garrisonBuildingId = null;
          u.state = 'idle';
        } else {
          const dist = Math.hypot(gb.x - u.x, gb.z - u.z);
          if (dist <= gb.footprint * 0.5 + 1.05) {
            if (gb.garrisonedUnitIds.length < BUILDING_DEFS[gb.type].garrisonCapacity) {
              gb.garrisonedUnitIds.push(u.id);
              u.state = 'garrisoned';
              u.path = [];
              continue;
            } else {
              u.garrisonBuildingId = null;
              u.state = 'idle';
            }
          } else {
            this.moveUnitAlongPath(u, gb.x, gb.z, dt);
            continue;
          }
        }
      }

      switch (u.state) {
        case 'idle':
          this.tickUnitIdle(u);
          break;
        case 'moving':
          this.tickUnitMoving(u, dt, false);
          break;
        case 'attack_moving':
          this.tickUnitMoving(u, dt, true);
          break;
        case 'gathering':
          this.tickUnitGathering(u, dt);
          break;
        case 'returning':
          this.tickUnitReturning(u, dt);
          break;
        case 'building':
          this.tickUnitBuilding(u, dt);
          break;
        case 'attacking':
          this.tickUnitAttacking(u, dt);
          break;
      }

      // Apply soft boids separation & keep inside map bounds
      this.applyBoidsSeparation(u, dt);
    }
  }

  private tickUnitIdle(u: UnitEntity): void {
    if (u.type === 'villager') return; // Villagers don't auto-charge enemies when idle
    const def = UNIT_DEFS[u.type];
    const acquireRadius = u.stance === 'stand_ground' ? def.range : u.stance === 'defensive' ? 5.5 : def.lineOfSight;
    const enemy = this.findNearestEnemyUnit(u.team, u.x, u.z, acquireRadius);
    if (enemy) {
      u.targetEntityId = enemy.id;
      u.targetIsBuilding = false;
      u.state = 'attacking';
      if (!u.leashOrigin) u.leashOrigin = { x: u.x, z: u.z };
    }
  }

  private tickUnitMoving(u: UnitEntity, dt: number, isAttackMove: boolean): void {
    if (isAttackMove) {
      const def = UNIT_DEFS[u.type];
      const enemy = this.findNearestEnemyUnit(u.team, u.x, u.z, def.lineOfSight);
      if (enemy) {
        u.targetEntityId = enemy.id;
        u.targetIsBuilding = false;
        u.state = 'attacking';
        return;
      }
      const enemyBld = this.findNearestEnemyBuilding(u.team, u.x, u.z, def.lineOfSight);
      if (enemyBld) {
        u.targetEntityId = enemyBld.id;
        u.targetIsBuilding = true;
        u.state = 'attacking';
        return;
      }
    }

    if (!u.moveTarget) {
      u.state = 'idle';
      return;
    }

    const arrived = this.moveUnitAlongPath(u, u.moveTarget.x, u.moveTarget.z, dt);
    if (arrived) {
      u.state = 'idle';
      u.moveTarget = null;
      u.leashOrigin = { x: u.x, z: u.z };
    }
  }

  private tickUnitGathering(u: UnitEntity, dt: number): void {
    const player = this.players[u.team];

    // Case A: Harvesting a friendly Farm
    if (u.buildTargetId !== null && u.resourceNodeId === null) {
      const farm = this.getBuildingById(u.buildTargetId);
      if (!farm || farm.hp <= 0 || farm.type !== 'farm' || farm.farmFoodRemaining <= 0) {
        u.buildTargetId = null;
        this.autoSeekNextResource(u, 'food');
        return;
      }
      const dist = Math.hypot(farm.x - u.x, farm.z - u.z);
      if (dist > 1.25) {
        this.moveUnitAlongPath(u, farm.x, farm.z, dt);
        return;
      }
      u.facing = Math.atan2(farm.x - u.x, farm.z - u.z);
      u.carryType = 'food';
      const rate = 0.72; // food per second
      u.gatherTimer += dt * rate;
      if (u.gatherTimer >= 1) {
        const taken = Math.min(Math.floor(u.gatherTimer), farm.farmFoodRemaining, VILLAGER_CARRY_CAPACITY - u.carryAmount);
        u.gatherTimer -= taken;
        u.carryAmount += taken;
        farm.farmFoodRemaining -= taken;
        if (farm.farmFoodRemaining <= 0) {
          farm.hp = 0;
          farm.destroyedTimer = 0.5;
        }
      }
      if (u.carryAmount >= VILLAGER_CARRY_CAPACITY || farm.farmFoodRemaining <= 0) {
        this.sendVillagerToDropOff(u);
      }
      return;
    }

    // Case B: Harvesting a world ResourceNode (Tree / Berry / Gold / Stone)
    const node = u.resourceNodeId !== null ? this.getResourceById(u.resourceNodeId) : undefined;
    if (!node || node.depleted) {
      if (u.carryAmount > 0 && u.carryType) {
        this.sendVillagerToDropOff(u);
      } else {
        this.autoSeekNextResource(u, u.lastResourceType ?? 'wood');
      }
      return;
    }

    const dist = Math.hypot(node.x - u.x, node.z - u.z);
    if (dist > 1.35) {
      this.moveUnitAlongPath(u, node.x, node.z, dt);
      return;
    }

    // Harvest!
    u.facing = Math.atan2(node.x - u.x, node.z - u.z);
    u.carryType = node.resourceType;
    let gatherRate = 0.65;
    if (node.resourceType === 'wood') {
      gatherRate = player.researchedTechs.includes('double_bit_axe') ? 0.85 : 0.68;
    } else if (node.resourceType === 'gold' || node.resourceType === 'stone') {
      gatherRate = player.researchedTechs.includes('gold_mining') ? 0.78 : 0.62;
    } else {
      gatherRate = 0.72;
    }

    const prevInt = Math.floor(u.gatherTimer);
    u.gatherTimer += dt * gatherRate;
    const curInt = Math.floor(u.gatherTimer);

    if (curInt > prevInt) {
      const unitsToTake = Math.min(curInt - prevInt, node.amount, VILLAGER_CARRY_CAPACITY - u.carryAmount);
      u.gatherTimer -= unitsToTake;
      u.carryAmount += unitsToTake;
      node.amount -= unitsToTake;

      if (u.team === 0 && this.fog.isVisible(node.x, node.z)) {
        const snd = node.resourceType === 'wood' ? 'chop' : node.resourceType === 'food' ? 'chop' : 'mine';
        this.emitRateLimitedSfx({ type: 'sfx', sound: snd, x: node.x, z: node.z, team: 0 }, 0.45);
        if (node.resourceType === 'wood' || node.resourceType === 'gold' || node.resourceType === 'stone') {
          this.events.push({ type: 'vfx_burst', kind: node.resourceType, x: node.x, z: node.z });
        }
      }

      if (node.amount <= 0) {
        node.depleted = true;
        this.walkableGrid[node.tileZ * MAP_SIZE + node.tileX] = 1;
        this.pathfinding.setCellWalkable(node.tileX, node.tileZ, true);
        this.resourcesDirty = true;
      }
    }

    if (u.carryAmount >= VILLAGER_CARRY_CAPACITY || node.depleted) {
      this.sendVillagerToDropOff(u);
    }
  }

  private sendVillagerToDropOff(u: UnitEntity): void {
    const resType = u.carryType ?? u.lastResourceType ?? 'wood';
    const dropOff = this.findNearestDropOff(u.team, resType, u.x, u.z);
    if (!dropOff) {
      u.state = 'idle';
      return;
    }
    u.state = 'returning';
    u.dropOffBuildingId = dropOff.id;
    u.pathPending = true;
    this.pathfinding.requestPath(u.id, u.x, u.z, dropOff.x, dropOff.z);
  }

  private tickUnitReturning(u: UnitEntity, dt: number): void {
    let dropOff = u.dropOffBuildingId !== null ? this.getBuildingById(u.dropOffBuildingId) : undefined;
    if (!dropOff || !dropOff.complete || dropOff.hp <= 0) {
      dropOff = this.findNearestDropOff(u.team, u.carryType ?? 'wood', u.x, u.z) ?? undefined;
      if (!dropOff) {
        u.state = 'idle';
        return;
      }
      u.dropOffBuildingId = dropOff.id;
    }

    const dist = Math.hypot(dropOff.x - u.x, dropOff.z - u.z);
    if (dist > dropOff.footprint * 0.5 + 1.05) {
      this.moveUnitAlongPath(u, dropOff.x, dropOff.z, dt);
      return;
    }

    // Deposit resources!
    if (u.carryAmount > 0 && u.carryType) {
      const amount = u.carryAmount;
      const type = u.carryType;
      const player = this.players[u.team];
      player.resources[type] += amount;
      player.stats.resourcesGathered[type] += amount;

      if (u.team === 0) {
        const colors: Record<ResourceType, string> = {
          food: '#f87171',
          wood: '#a3e635',
          gold: '#fbbf24',
          stone: '#cbd5e1'
        };
        this.events.push({
          type: 'floating_text',
          text: `+${amount} ${type[0].toUpperCase()}`,
          color: colors[type],
          x: dropOff.x,
          z: dropOff.z
        });
      }
      u.carryAmount = 0;
    }

    // Resume gathering from farm or resource node
    if (u.buildTargetId !== null && u.resourceNodeId === null) {
      const farm = this.getBuildingById(u.buildTargetId);
      if (farm && farm.hp > 0 && farm.farmFoodRemaining > 0) {
        u.state = 'gathering';
        u.pathPending = true;
        this.pathfinding.requestPath(u.id, u.x, u.z, farm.x, farm.z);
        return;
      }
      u.buildTargetId = null;
    }

    if (u.resourceNodeId !== null) {
      const node = this.getResourceById(u.resourceNodeId);
      if (node && !node.depleted) {
        u.state = 'gathering';
        u.pathPending = true;
        this.pathfinding.requestPath(u.id, u.x, u.z, node.x, node.z);
        return;
      }
    }

    this.autoSeekNextResource(u, u.lastResourceType ?? 'wood');
  }

  private autoSeekNextResource(u: UnitEntity, type: ResourceType): void {
    let best: ResourceNode | null = null;
    let bestDist = 14;
    for (const r of this.resources) {
      if (r.depleted || r.resourceType !== type) continue;
      const d = Math.hypot(r.x - u.x, r.z - u.z);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    if (best) {
      this.assignVillagerToNode(u, best);
    } else {
      u.state = 'idle';
      u.resourceNodeId = null;
    }
  }

  private tickUnitBuilding(u: UnitEntity, dt: number): void {
    const b = u.buildTargetId !== null ? this.getBuildingById(u.buildTargetId) : undefined;
    if (!b || b.hp <= 0) {
      u.buildTargetId = null;
      u.state = 'idle';
      return;
    }

    if (b.complete && b.hp >= b.maxHp) {
      // If finished constructing a Farm, immediately harvest it!
      if (b.type === 'farm' && b.farmFoodRemaining > 0) {
        u.state = 'gathering';
        u.resourceNodeId = null;
        u.lastResourceType = 'food';
        return;
      }
      u.buildTargetId = null;
      u.state = 'idle';
      return;
    }

    const dist = Math.hypot(b.x - u.x, b.z - u.z);
    if (dist > b.footprint * 0.5 + 1.1) {
      this.moveUnitAlongPath(u, b.x, b.z, dt);
      return;
    }

    u.facing = Math.atan2(b.x - u.x, b.z - u.z);

    // Count active builders at this building for diminishing-returns AoE build speed
    let buildersHere = 0;
    for (const other of this.units) {
      if (
        other.team === u.team &&
        other.state === 'building' &&
        other.buildTargetId === b.id &&
        Math.hypot(other.x - b.x, other.z - b.z) <= b.footprint * 0.5 + 1.3
      ) {
        buildersHere++;
      }
    }
    const perBuilderEff = (1 + 0.33 * Math.max(0, buildersHere - 1)) / Math.max(1, buildersHere);
    const def = BUILDING_DEFS[b.type];

    if (!b.complete) {
      const progressDelta = (dt / def.buildTime) * perBuilderEff;
      b.buildProgress = Math.min(1, b.buildProgress + progressDelta);
      b.hp = Math.min(b.maxHp, b.hp + def.maxHp * 0.9 * progressDelta);

      if (u.team === 0) {
        this.emitRateLimitedSfx({ type: 'sfx', sound: 'hammer', x: b.x, z: b.z, team: 0 }, 0.55);
      }

      if (b.buildProgress >= 1) {
        b.complete = true;
        b.hp = b.maxHp;
        this.players[b.team].stats.buildingsConstructed++;
        if (b.team === 0) {
          this.events.push({ type: 'sfx', sound: 'build_complete', x: b.x, z: b.z, team: 0 });
          this.events.push({ type: 'vfx_burst', kind: 'build', x: b.x, z: b.z });
          this.events.push({ type: 'alert', message: `${def.name} complete!`, tone: 'info' });
        }
        // Auto-assign lumber/mining drop-off villagers or farm harvester
        if (b.type === 'farm') {
          u.state = 'gathering';
          u.resourceNodeId = null;
          u.lastResourceType = 'food';
        } else if (b.type === 'lumber_camp') {
          u.buildTargetId = null;
          this.autoSeekNextResource(u, 'wood');
        } else if (b.type === 'mining_camp') {
          u.buildTargetId = null;
          this.autoSeekNextResource(u, 'gold');
        }
      }
    } else {
      // Repairing damaged completed building
      b.hp = Math.min(b.maxHp, b.hp + (def.maxHp / (def.buildTime * 1.4)) * dt * perBuilderEff);
      if (u.team === 0) {
        this.emitRateLimitedSfx({ type: 'sfx', sound: 'hammer', x: b.x, z: b.z, team: 0 }, 0.55);
      }
    }
  }

  private tickUnitAttacking(u: UnitEntity, dt: number): void {
    const player = this.players[u.team];
    const def = UNIT_DEFS[u.type];
    const stats = getEffectiveUnitStats(u.type, player.age, player.researchedTechs);

    let targetX = 0;
    let targetZ = 0;
    let targetRadius = 0.4;
    let targetAlive = false;
    let targetUnit: UnitEntity | undefined;
    let targetBuilding: BuildingEntity | undefined;

    if (u.targetEntityId !== null) {
      if (u.targetIsBuilding) {
        targetBuilding = this.getBuildingById(u.targetEntityId);
        if (targetBuilding && targetBuilding.hp > 0 && targetBuilding.team !== u.team) {
          targetX = targetBuilding.x;
          targetZ = targetBuilding.z;
          targetRadius = targetBuilding.footprint * 0.52;
          targetAlive = true;
        }
      } else {
        targetUnit = this.getUnitById(u.targetEntityId);
        if (targetUnit && targetUnit.state !== 'dead' && targetUnit.state !== 'garrisoned' && targetUnit.team !== u.team) {
          targetX = targetUnit.x;
          targetZ = targetUnit.z;
          targetRadius = UNIT_DEFS[targetUnit.type].radius;
          targetAlive = true;
        }
      }
    }

    if (!targetAlive) {
      // Look for another enemy nearby or resume attack-move
      const nextEnemy = this.findNearestEnemyUnit(u.team, u.x, u.z, def.lineOfSight);
      if (nextEnemy) {
        u.targetEntityId = nextEnemy.id;
        u.targetIsBuilding = false;
        return;
      }
      if (u.moveTarget) {
        u.state = 'attack_moving';
        u.pathPending = true;
        this.pathfinding.requestPath(u.id, u.x, u.z, u.moveTarget.x, u.moveTarget.z);
      } else {
        u.state = 'idle';
        u.targetEntityId = null;
      }
      return;
    }

    const dist = Math.hypot(targetX - u.x, targetZ - u.z) - targetRadius;

    // Defensive stance leash check
    if (u.stance === 'defensive' && u.leashOrigin) {
      const distFromOrigin = Math.hypot(u.x - u.leashOrigin.x, u.z - u.leashOrigin.z);
      if (distFromOrigin > 8 && dist > stats.range) {
        u.targetEntityId = null;
        u.state = 'moving';
        u.moveTarget = { ...u.leashOrigin };
        u.pathPending = true;
        this.pathfinding.requestPath(u.id, u.x, u.z, u.leashOrigin.x, u.leashOrigin.z);
        return;
      }
    }

    if (dist > stats.range) {
      if (u.stance === 'stand_ground') {
        u.targetEntityId = null;
        u.state = 'idle';
        return;
      }
      // Chase target
      const lastWaypoint = u.path[u.path.length - 1];
      if (!u.pathPending && (!lastWaypoint || Math.hypot(lastWaypoint.x - targetX, lastWaypoint.z - targetZ) > 1.6)) {
        u.pathPending = true;
        this.pathfinding.requestPath(u.id, u.x, u.z, targetX, targetZ);
      }
      this.moveUnitAlongPath(u, targetX, targetZ, dt);
      return;
    }

    // Within attack range!
    u.facing = Math.atan2(targetX - u.x, targetZ - u.z);
    if (u.attackTimer <= 0) {
      u.attackTimer = def.attackCooldown;

      // Compute damage with rock-paper-scissors bonus multipliers
      let bonus = 0;
      if (targetBuilding) {
        bonus = def.bonusVs.building ?? 0;
      } else if (targetUnit) {
        bonus = def.bonusVs[targetUnit.type] ?? 0;
      }
      const rawDamage = stats.attack + bonus;

      if (def.isRanged) {
        this.spawnProjectile(
          u.team,
          u.x,
          0.95,
          u.z,
          targetX,
          0.65,
          targetZ,
          u.targetEntityId!,
          u.targetIsBuilding,
          rawDamage,
          def.accuracy
        );
        if (u.team === 0 || this.fog.isVisible(u.x, u.z)) {
          this.emitRateLimitedSfx({ type: 'sfx', sound: 'bow', x: u.x, z: u.z, team: u.team }, 0.14);
        }
      } else {
        if (targetBuilding) {
          this.applyDamageToBuilding(targetBuilding, rawDamage, u.team);
        } else if (targetUnit) {
          this.applyDamageToUnit(targetUnit, rawDamage, false, u.team);
        }
        if (u.team === 0 || this.fog.isVisible(u.x, u.z)) {
          this.emitRateLimitedSfx({ type: 'sfx', sound: 'sword', x: targetX, z: targetZ, team: u.team }, 0.16);
        }
      }
    }
  }

  private spawnProjectile(
    team: TeamId,
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    ty: number,
    tz: number,
    targetId: number,
    targetIsBuilding: boolean,
    damage: number,
    accuracy: number
  ): void {
    // Grab inactive slot from pre-allocated pool
    let slot: ProjectileEntity | null = null;
    for (let i = 0; i < this.projectiles.length; i++) {
      if (!this.projectiles[i].active) {
        slot = this.projectiles[i];
        break;
      }
    }
    if (!slot) return;

    const willHit = Math.random() <= accuracy;
    const missOffsetX = willHit ? 0 : (Math.random() - 0.5) * 1.5;
    const missOffsetZ = willHit ? 0 : (Math.random() - 0.5) * 1.5;
    const dist = Math.hypot(tx - sx, tz - sz);

    slot.team = team;
    slot.startX = sx;
    slot.startY = sy;
    slot.startZ = sz;
    slot.x = sx;
    slot.y = sy;
    slot.z = sz;
    slot.targetX = tx + missOffsetX;
    slot.targetY = ty;
    slot.targetZ = tz + missOffsetZ;
    slot.targetId = targetId;
    slot.targetIsBuilding = targetIsBuilding;
    slot.damage = damage;
    slot.progress = 0;
    slot.duration = Math.max(0.22, Math.min(0.85, dist / 11.5));
    slot.arcHeight = 0.65 + dist * 0.16;
    slot.willHit = willHit;
    slot.active = true;
  }

  private updateProjectiles(dt: number): void {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;

      p.progress += dt / p.duration;
      const t = Math.min(1, p.progress);

      // Track live unit slightly if arrow willHit
      if (p.willHit && !p.targetIsBuilding && t < 0.85) {
        const tu = this.getUnitById(p.targetId);
        if (tu && tu.state !== 'dead' && tu.state !== 'garrisoned') {
          p.targetX = tu.x;
          p.targetZ = tu.z;
        }
      }

      p.x = p.startX + (p.targetX - p.startX) * t;
      p.z = p.startZ + (p.targetZ - p.startZ) * t;
      const linearY = p.startY + (p.targetY - p.startY) * t;
      p.y = linearY + 4 * p.arcHeight * t * (1 - t);

      if (p.progress >= 1) {
        p.active = false;
        if (p.willHit) {
          if (p.targetIsBuilding) {
            const tb = this.getBuildingById(p.targetId);
            if (tb && tb.hp > 0) this.applyDamageToBuilding(tb, p.damage, p.team);
          } else {
            const tu = this.getUnitById(p.targetId);
            if (tu && tu.state !== 'dead' && tu.state !== 'garrisoned') {
              this.applyDamageToUnit(tu, p.damage, true, p.team);
            }
          }
        }
      }
    }
  }

  private applyDamageToUnit(target: UnitEntity, rawDamage: number, isPierce: boolean, attackerTeam: TeamId): void {
    const defenderPlayer = this.players[target.team];
    const defStats = getEffectiveUnitStats(target.type, defenderPlayer.age, defenderPlayer.researchedTechs);
    const armor = isPierce ? defStats.pierceArmor : defStats.meleeArmor;
    const dmg = Math.max(1, rawDamage - armor);

    target.hp -= dmg;
    target.hitFlash = 1;

    if (this.fog.isVisible(target.x, target.z)) {
      this.events.push({ type: 'vfx_burst', kind: 'blood', x: target.x, z: target.z });
    }

    this.maybeTriggerUnderAttackAlert(target.team, target.x, target.z);

    // Idle military units retaliate when struck
    if (target.hp > 0 && target.state === 'idle' && target.type !== 'villager') {
      const attacker = this.findNearestEnemyUnit(target.team, target.x, target.z, UNIT_DEFS[target.type].lineOfSight + 2);
      if (attacker) {
        target.targetEntityId = attacker.id;
        target.targetIsBuilding = false;
        target.state = 'attacking';
      }
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.state = 'dead';
      this.players[attackerTeam].stats.unitsKilled++;
      this.players[target.team].stats.unitsLost++;
      if (this.fog.isVisible(target.x, target.z) || target.team === 0) {
        this.emitRateLimitedSfx({ type: 'sfx', sound: 'unit_death', x: target.x, z: target.z, team: target.team }, 0.25);
      }
    }
  }

  private applyDamageToBuilding(target: BuildingEntity, rawDamage: number, attackerTeam: TeamId): void {
    const dmg = Math.max(1, rawDamage - 1);
    target.hp -= dmg;
    target.hitFlash = 1;

    if (this.fog.isVisible(target.x, target.z)) {
      this.events.push({ type: 'vfx_burst', kind: 'hit', x: target.x, z: target.z });
    }

    this.maybeTriggerUnderAttackAlert(target.team, target.x, target.z);

    if (target.hp <= 0) {
      target.hp = 0;
      target.destroyedTimer = 4.5; // Show *_Rubble for 4.5s
      this.markBuildingWalkability(target, true);
      this.ungarrisonAll(target.id);
      this.players[attackerTeam].stats.buildingsDestroyed++;
      if (this.fog.isVisible(target.x, target.z) || target.team === 0) {
        this.events.push({ type: 'vfx_burst', kind: 'destroy', x: target.x, z: target.z });
        this.events.push({ type: 'sfx', sound: 'under_attack', x: target.x, z: target.z, team: target.team });
      }
    }
  }

  private maybeTriggerUnderAttackAlert(victimTeam: TeamId, x: number, z: number): void {
    if (victimTeam !== 0) return;
    if (this.simTime - this.lastUnderAttackAlertTime < 10) return;
    this.lastUnderAttackAlertTime = this.simTime;
    this.events.push({ type: 'attack_ping', x, z, team: 0 });
    this.events.push({ type: 'sfx', sound: 'under_attack', x, z, team: 0 });
    this.events.push({ type: 'haptic', pattern: 'alert' });
    this.events.push({ type: 'alert', message: 'Your forces are under attack!', tone: 'danger' });
  }

  private moveUnitAlongPath(u: UnitEntity, fallbackX: number, fallbackZ: number, dt: number): boolean {
    const speed = UNIT_DEFS[u.type].moveSpeed;
    let wp: Vec2 | undefined = u.path[u.pathIndex];
    if (!wp) {
      wp = { x: fallbackX, z: fallbackZ };
    }

    const dx = wp.x - u.x;
    const dz = wp.z - u.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.28) {
      if (u.pathIndex < u.path.length - 1) {
        u.pathIndex++;
        return false;
      }
      u.path = [];
      u.pathIndex = 0;
      return true;
    }

    const stepDist = Math.min(dist, speed * dt);
    const nx = u.x + (dx / dist) * stepDist;
    const nz = u.z + (dz / dist) * stepDist;

    u.facing = Math.atan2(dx, dz);

    // Lightweight tile collision slide check
    const tx = Math.floor(nx);
    const tz = Math.floor(nz);
    if (this.walkableGrid[tz * MAP_SIZE + tx] === 1) {
      u.x = nx;
      u.z = nz;
      u.stuckTimer = 0;
    } else {
      // Try sliding along X or Z independently
      if (this.walkableGrid[Math.floor(u.z) * MAP_SIZE + tx] === 1) {
        u.x = nx;
      } else if (this.walkableGrid[tz * MAP_SIZE + Math.floor(u.x)] === 1) {
        u.z = nz;
      } else {
        u.stuckTimer += dt;
        if (u.stuckTimer > 0.45 && !u.pathPending) {
          u.stuckTimer = 0;
          u.pathPending = true;
          this.pathfinding.requestPath(u.id, u.x, u.z, fallbackX, fallbackZ);
        }
      }
    }

    return false;
  }

  private applyBoidsSeparation(u: UnitEntity, dt: number): void {
    const radius = UNIT_DEFS[u.type].radius;
    const neighbors = this.unitHash.queryRadius(u.x, u.z, radius * 2.5, this.queryBuf);
    let pushX = 0;
    let pushZ = 0;

    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (other.id === u.id) continue;
      const dx = u.x - other.x;
      const dz = u.z - other.z;
      const distSq = dx * dx + dz * dz;
      const minDist = radius + UNIT_DEFS[other.type].radius;
      if (distSq < minDist * minDist) {
        if (distSq < 0.0001) {
          pushX += (u.id % 2 === 0 ? 1 : -1) * 0.5;
          pushZ += (u.id % 3 === 0 ? 1 : -1) * 0.5;
        } else {
          const dist = Math.sqrt(distSq);
          const strength = (minDist - dist) / minDist;
          pushX += (dx / dist) * strength;
          pushZ += (dz / dist) * strength;
        }
      }
    }

    if (pushX !== 0 || pushZ !== 0) {
      const nx = Math.max(1.2, Math.min(MAP_SIZE - 1.2, u.x + pushX * dt * 2.6));
      const nz = Math.max(1.2, Math.min(MAP_SIZE - 1.2, u.z + pushZ * dt * 2.6));
      if (this.walkableGrid[Math.floor(nz) * MAP_SIZE + Math.floor(nx)] === 1) {
        u.x = nx;
        u.z = nz;
      }
    }
  }

  private cleanupEntities(_dt: number): void {
    // Remove dead units
    for (let i = this.units.length - 1; i >= 0; i--) {
      if (this.units[i].state === 'dead') {
        this.units.splice(i, 1);
      }
    }
    // Remove fully expired rubble buildings
    for (let i = this.buildings.length - 1; i >= 0; i--) {
      if (this.buildings[i].hp <= 0 && this.buildings[i].destroyedTimer <= 0) {
        this.buildings.splice(i, 1);
      }
    }
  }

  private recomputePopulation(): void {
    this.players[0].popCurrent = 0;
    this.players[1].popCurrent = 0;
    this.players[0].popCap = 0;
    this.players[1].popCap = 0;

    for (const u of this.units) {
      if (u.state !== 'dead') {
        this.players[u.team].popCurrent += UNIT_DEFS[u.type].popCost;
      }
    }
    for (const b of this.buildings) {
      if (b.hp > 0 && b.complete) {
        this.players[b.team].popCap = Math.min(MAX_POP_CAP, this.players[b.team].popCap + BUILDING_DEFS[b.type].popProvided);
      }
    }
  }

  private checkMatchEnd(): void {
    for (const team of [0, 1] as TeamId[]) {
      const hasAliveTc = this.buildings.some((b) => b.team === team && b.type === 'town_center' && b.hp > 0);
      const hasUnits = this.units.some((u) => u.team === team && u.state !== 'dead');
      const hasAnyBuilding = this.buildings.some((b) => b.team === team && b.hp > 0);
      if (!hasAliveTc && (!hasUnits || !hasAnyBuilding)) {
        this.matchOver = true;
        this.winner = team === 0 ? 1 : 0;
        this.matchEndReason =
          this.winner === 0
            ? 'Enemy Town Center and empire destroyed!'
            : 'Your Town Center and forces were defeated.';
        this.events.push({ type: 'match_end', winner: this.winner, reason: this.matchEndReason });
        return;
      }
    }
  }

  // ==================== HELPER QUERIES ====================

  public findNearestDropOff(team: TeamId, resType: ResourceType, x: number, z: number): BuildingEntity | null {
    let best: BuildingEntity | null = null;
    let bestDist = Infinity;
    for (const b of this.buildings) {
      if (b.team !== team || !b.complete || b.hp <= 0) continue;
      if (!BUILDING_DEFS[b.type].dropOffFor.includes(resType)) continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  public findNearestEnemyUnit(team: TeamId, x: number, z: number, radius: number): UnitEntity | null {
    const candidates = this.unitHash.queryRadius(x, z, radius, this.queryBuf);
    let best: UnitEntity | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (c.team === team || c.state === 'dead' || c.state === 'garrisoned') continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  public findNearestEnemyBuilding(team: TeamId, x: number, z: number, radius: number): BuildingEntity | null {
    let best: BuildingEntity | null = null;
    let bestDist = radius;
    for (const b of this.buildings) {
      if (b.team === team || b.hp <= 0) continue;
      const d = Math.hypot(b.x - x, b.z - z) - b.footprint * 0.5;
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  public findResourceNear(x: number, z: number, radius: number): ResourceNode | null {
    let best: ResourceNode | null = null;
    let bestDist = radius;
    for (const r of this.resources) {
      if (r.depleted) continue;
      const d = Math.hypot(r.x - x, r.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }

  public getIdleVillagers(team: TeamId): UnitEntity[] {
    return this.units.filter((u) => u.team === team && u.type === 'villager' && u.state === 'idle');
  }

  public getMilitaryUnits(team: TeamId): UnitEntity[] {
    return this.units.filter(
      (u) => u.team === team && u.type !== 'villager' && u.state !== 'dead' && u.state !== 'garrisoned'
    );
  }

  public computeScore(team: TeamId): number {
    const p = this.players[team];
    const resSum =
      p.stats.resourcesGathered.food +
      p.stats.resourcesGathered.wood +
      p.stats.resourcesGathered.gold +
      p.stats.resourcesGathered.stone;
    return Math.round(
      resSum * 0.25 +
        p.stats.unitsKilled * 60 +
        p.stats.buildingsDestroyed * 180 +
        p.stats.buildingsConstructed * 70 +
        (p.age - 1) * 450
    );
  }

  public consumeEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    const copy = this.events.slice();
    this.events.length = 0;
    return copy;
  }

  // ==================== SAVE / LOAD SERIALIZATION ====================

  public serialize(): SerializedGameState {
    return {
      version: 1,
      savedAt: Date.now(),
      simTime: this.simTime,
      nextEntityId: this.nextEntityId,
      mapSeed: this.map.seed,
      players: [
        structuredClone(this.players[0]),
        structuredClone(this.players[1])
      ],
      units: this.units.map((u) => ({ ...u, path: [], pathPending: false })),
      buildings: this.buildings.map((b) => structuredClone(b)),
      resources: this.resources.map((r) => ({ ...r })),
      fogExplored: this.fog.exportExplored()
    };
  }

  public deserialize(state: SerializedGameState): void {
    const gen = generateSkirmishMap(state.mapSeed, 5000);
    this.map = gen.map;
    this.simTime = state.simTime;
    this.nextEntityId = state.nextEntityId;
    this.matchOver = false;
    this.winner = null;
    this.matchEndReason = '';
    this.events = [];
    for (const p of this.projectiles) p.active = false;

    this.players = [structuredClone(state.players[0]), structuredClone(state.players[1])];
    this.units = state.units.map((u) => ({
      ...u,
      prevX: u.x,
      prevZ: u.z,
      prevFacing: u.facing,
      path: [],
      pathPending: false
    }));
    this.buildings = state.buildings.map((b) => structuredClone(b));
    this.resources = state.resources.map((r) => ({ ...r }));
    this.resourcesDirty = true;

    this.rebuildWalkabilityGrid();
    this.pathfinding.initGrid(MAP_SIZE, MAP_SIZE, this.walkableGrid);
    this.fog.importExplored(state.fogExplored);
    this.fog.update(0, this.units, this.buildings);
    this.recomputePopulation();
  }

  public dispose(): void {
    this.pathfinding.dispose();
  }
}
