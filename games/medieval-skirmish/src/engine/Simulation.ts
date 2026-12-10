import { EventBus } from '../core/events';
import type { ISimulation } from '../core/api';
import type {
  Building,
  BuildingType,
  Command,
  Entity,
  GameEventMap,
  GameEventName,
  GridMap,
  MatchSummary,
  PlayerState,
  Resource,
  ResourceNode,
  SaveData,
  Sfx,
  Stance,
  Team,
  TechId,
  Unit,
  Vec2,
} from '../core/types';
import {
  BUILDING_COST,
  BUILDING_STATS,
  DROP_OFF,
  MAP_SIZE,
  MAX_POP,
  RESOURCES,
  SIM_DT,
  START_RESOURCES,
  TILE,
  VISIBILITY,
} from '../core/constants';
import { RNG } from '../core/rng';
import { dist2 } from '../core/math';
import { generateMap } from './MapGenerator';
import { World } from './World';
import { MovementSystem } from './systems/MovementSystem';
import { GatherSystem } from './systems/GatherSystem';
import { BuildSystem } from './systems/BuildSystem';
import { CombatSystem } from './systems/CombatSystem';
import { FogSystem } from './systems/FogSystem';

const SAVE_VERSION = 3;

/** Authoritative, deterministic RTS simulation. The only mutable game state. */
export class Simulation implements ISimulation {
  readonly events = new EventBus();
  readonly grid: GridMap;
  readonly seed: number;
  readonly visible: Uint8Array;
  readonly explored: Uint8Array;
  readonly world: World;
  readonly rng: RNG;

  readonly movement: MovementSystem;
  readonly gather: GatherSystem;
  readonly build: BuildSystem;
  readonly combat: CombatSystem;
  readonly fog: FogSystem;

  players: PlayerState[];
  tick = 0;
  time = 0;
  gameOver: MatchSummary | null = null;

  private readonly techs: Set<TechId>[] = [new Set<TechId>(), new Set<TechId>(), new Set<TechId>()];

  constructor(seed = Date.now() >>> 0) {
    this.seed = seed >>> 0;
    this.rng = new RNG(this.seed);
    const map = generateMap(MAP_SIZE, this.rng);
    this.grid = map.grid;

    this.players = [0, 1, 2].map((t) => this.makePlayer(t as Team));
    const total = map.grid.size * map.grid.size;
    this.visible = new Uint8Array(total);
    this.explored = new Uint8Array(total);
    this.world = new World(map.grid, this.players);

    for (const p of map.treeSpots) this.world.spawnNode('tree', p.x, p.z);
    for (const p of map.berrySpots) this.world.spawnNode('berry', p.x, p.z);
    for (const p of map.goldSpots) this.world.spawnNode('gold', p.x, p.z);
    for (const p of map.stoneSpots) this.world.spawnNode('stone', p.x, p.z);

    for (let team = 0; team < 2; team++) {
      const s = map.spawns[team]!;
      const townCenter = this.world.spawnBuilding('townCenter', s.x, s.z, team as Team, 1);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + team * 0.7;
        const villager = this.world.spawnUnit(
          'villager',
          s.x + Math.cos(a) * 3,
          s.z + Math.sin(a) * 3,
          team as Team,
        );
        villager.homeId = townCenter.id;
        this.players[team]!.pop++;
      }
      const scout = this.world.spawnUnit('scout', s.x + 4, s.z + 2, team as Team);
      scout.homeId = townCenter.id;
      this.players[team]!.pop++;
    }
    this.world.refreshBlocked();

    this.fog = new FogSystem(this);
    this.movement = new MovementSystem(this);
    this.gather = new GatherSystem(this);
    this.build = new BuildSystem(this);
    this.combat = new CombatSystem(this);

    this.world.updateSpatial();
    this.fog.step(1); // force the initial visibility update
  }

  private makePlayer(team: Team): PlayerState {
    return {
      team,
      resources:
        team === 2
          ? { food: 0, wood: 0, gold: 0, stone: 0 }
          : { ...START_RESOURCES },
      gathered: { food: 0, wood: 0, gold: 0, stone: 0 },
      age: 0,
      pop: 0,
      popCap: team === 2 ? 0 : 5,
      score: 0,
      kills: 0,
      losses: 0,
      feudalAt: null,
      castleAt: null,
      researching: null,
      researchProgress: 0,
      defeated: false,
    };
  }

  step(): void {
    if (this.gameOver) return;
    this.tick++;
    this.time += SIM_DT;

    for (const e of this.world.entities.values()) {
      e.px = e.x;
      e.pz = e.z;
      e.pfacing = e.facing;
    }
    for (const u of this.world.units) u.ack = false;

    this.fog.step();
    this.world.updateSpatial();
    this.movement.step(SIM_DT);
    this.gather.step();
    this.build.step();
    this.combat.step();
    this.combat.stepProjectiles();
    this.world.pathfinder.flush();
    this.cleanupDead();
    this.checkWin();
  }

  private cleanupDead(): void {
    for (const e of Array.from(this.world.entities.values())) {
      if (!e.alive) this.world.remove(e.id);
    }
  }

  // ---------------------------------------------------------------- commands

  command(team: Team, ids: number[], command: Command): boolean {
    if (this.gameOver) return false;
    let ok = false;

    switch (command.type) {
      case 'move':
      case 'attackMove': {
        const units = this.ownedUnits(team, ids);
        if (units.length > 0) {
          const offsets = this.formationOffsets(units.length);
          units.forEach((u, i) => {
            const x = command.x + offsets[i]!.x;
            const z = command.z + offsets[i]!.z;
            u.task = { kind: command.type, x, z };
            u.ack = false;
            this.movement.requestPath(u, x, z);
          });
          ok = true;
        }
        break;
      }
      case 'gather': {
        const target = this.world.get(command.targetId);
        const units = this.ownedUnits(team, ids);
        const isFarm =
          target?.kind === 'building' &&
          target.type === 'farm' &&
          target.team === team &&
          target.progress >= 1;
        if (
          units.length > 0 &&
          target &&
          target.alive &&
          ((target.kind === 'resource' && target.amount > 0) || isFarm) &&
          this.canSee(team, target.x, target.z)
        ) {
          for (const u of units) {
            u.task = { kind: 'gather', targetId: target.id };
            u.gatherId = target.id;
            if (u.carry <= 0) {
              u.carryType =
                target.kind === 'resource' ? (target as ResourceNode).resource : 'food';
            }
            u.ack = false;
            this.movement.clearPath(u);
          }
          ok = true;
        }
        break;
      }
      case 'build':
      case 'repair': {
        const target = this.world.get(command.targetId);
        const units = this.ownedUnits(team, ids);
        if (
          units.length > 0 &&
          target &&
          target.kind === 'building' &&
          target.alive &&
          target.team === team &&
          (command.type === 'build' ? target.progress < 1 : target.hp < target.maxHp) &&
          this.canSee(team, target.x, target.z)
        ) {
          for (const u of units) {
            u.task = { kind: command.type, targetId: target.id };
            u.ack = false;
            this.movement.clearPath(u);
          }
          ok = true;
        }
        break;
      }
      case 'attack': {
        const target = this.world.get(command.targetId);
        const units = this.ownedUnits(team, ids);
        if (
          units.length > 0 &&
          target &&
          (target.kind === 'unit' || target.kind === 'building') &&
          target.alive &&
          target.team !== team &&
          this.canSee(team, target.x, target.z)
        ) {
          for (const u of units) {
            u.task = { kind: 'attack', targetId: target.id };
            u.ack = false;
            this.movement.clearPath(u);
          }
          ok = true;
        }
        break;
      }
      case 'stance': {
        const units = this.ownedUnits(team, ids);
        if (units.length > 0) {
          for (const u of units) u.stance = command.stance as Stance;
          ok = true;
        }
        break;
      }
      case 'stop': {
        const units = this.ownedUnits(team, ids);
        if (units.length > 0) {
          for (const u of units) {
            u.task = { kind: 'idle' };
            u.path.length = 0;
            u.pathIndex = 0;
            this.movement.clearPath(u);
          }
          ok = true;
        }
        break;
      }
      case 'garrison': {
        const b = this.world.get(command.buildingId);
        const units = this.ownedUnits(team, ids);
        if (b && b.kind === 'building' && b.team === team && units.length > 0) {
          ok = this.build.garrison(b, units.map((u) => u.id));
        }
        break;
      }
      case 'ungarrison': {
        const b = this.world.get(command.buildingId);
        if (b && b.kind === 'building' && b.team === team && b.garrison.length > 0) {
          this.build.ungarrison(b, Math.max(1, ids.length));
          ok = true;
        }
        break;
      }
      case 'train': {
        const b = this.world.get(command.buildingId);
        if (b && b.kind === 'building' && b.team === team) ok = this.build.queueTrain(b, command.unit);
        break;
      }
      case 'research': {
        ok = this.build.startResearch(team, command.tech);
        break;
      }
      case 'advanceAge': {
        ok = this.build.advanceAge(team);
        break;
      }
      case 'place': {
        const spot = this.snapPlacement(command.building, command.x, command.z);
        if (
          this.canPlace(command.building, spot.x, spot.z, team) &&
          this.canAfford(team, BUILDING_COST[command.building])
        ) {
          this.spend(team, BUILDING_COST[command.building]);
          const building = this.world.spawnBuilding(command.building, spot.x, spot.z, team, 0);
          this.world.refreshBlocked();
          // Classic RTS flow: the villagers selected when placing immediately
          // walk over and start hammering the foundation.
          for (const unit of this.ownedUnits(team, ids)) {
            if (unit.type !== 'villager') continue;
            unit.task = { kind: 'build', targetId: building.id };
            unit.ack = false;
            this.movement.clearPath(unit);
          }
          ok = true;
        }
        break;
      }
      case 'rally': {
        const b = this.world.get(command.buildingId);
        if (b && b.kind === 'building' && b.team === team) {
          b.rally = { x: command.x, z: command.z };
          ok = true;
        }
        break;
      }
      case 'surrender': {
        const player = this.players[team];
        if (player && !player.defeated) {
          player.defeated = true;
          this.endGame(((team + 1) % 2) as Team);
          ok = true;
        }
        break;
      }
    }

    if (ok) {
      this.events.emit('command', { ids, command });
      this.emitSfx('command', team);
      const point = this.commandPoint(team, ids, command);
      if (point) this.emitPing(point.x, point.z, team);
    } else {
      this.emitSfx('deny', team);
    }
    return ok;
  }

  private ownedUnits(team: Team, ids: number[]): Unit[] {
    const out: Unit[] = [];
    for (const id of ids) {
      const e = this.world.get(id);
      if (e && e.kind === 'unit' && e.team === team && e.alive) out.push(e);
    }
    return out;
  }

  private formationOffsets(n: number): Vec2[] {
    const out: Vec2[] = [];
    const cols = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i++) {
      out.push({
        x: ((i % cols) - (cols - 1) / 2) * 1.3,
        z: (Math.floor(i / cols) - (cols - 1) / 2) * 1.3,
      });
    }
    return out;
  }

  private commandPoint(team: Team, ids: number[], command: Command): Vec2 | undefined {
    if ('x' in command && 'z' in command) return { x: command.x, z: command.z };
    const first = ids.length > 0 ? this.world.get(ids[0]!) : undefined;
    return first ? { x: first.x, z: first.z } : undefined;
  }

  private canSee(team: Team, x: number, z: number): boolean {
    if (team !== 0) return true; // AI is simplified/omniscient
    return this.isVisible(x, z, team);
  }

  // -------------------------------------------------------------- query API

  entity(id: number): Entity | undefined {
    return this.world.get(id);
  }

  entities(): Iterable<Entity> {
    return this.world.all();
  }

  units(): Iterable<Unit> {
    return this.world.units;
  }

  buildings(): Iterable<Building> {
    return this.world.buildings;
  }

  nodes(): Iterable<ResourceNode> {
    return this.world.nodes;
  }

  player(team: Team): PlayerState {
    return this.players[team]!;
  }

  nearest(x: number, z: number, kind: Entity['kind'], team?: Team): Entity | undefined {
    let best: Entity | undefined;
    let bestD2 = Infinity;
    for (const e of this.world.entities.values()) {
      if (!e.alive || e.kind !== kind || (team !== undefined && e.team !== team)) continue;
      const d2 = dist2(x, z, e.x, e.z);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  /** Odd footprints sit on a tile centre; even footprints sit on a tile corner. */
  snapPlacement(type: BuildingType, x: number, z: number): { x: number; z: number } {
    const footprint = BUILDING_STATS[type].footprint;
    const offset = footprint % 2 === 0 ? 0 : 0.5;
    return { x: Math.floor(x) + offset, z: Math.floor(z) + offset };
  }

  canPlace(type: BuildingType, x: number, z: number, team: Team): boolean {
    const stats = BUILDING_STATS[type];
    if (this.players[team]!.age < stats.minAge) return false;
    const snapped = this.snapPlacement(type, x, z);
    x = snapped.x;
    z = snapped.z;
    // The human player cannot build in terrain they have never explored.
    if (team === 0 && !this.explored[this.world.tileIndex(x, z)]) return false;
    const footprint = stats.footprint;
    const half = Math.floor(footprint / 2);
    const cx = Math.floor(x / TILE);
    const cz = Math.floor(z / TILE);
    const n = this.grid.size;
    for (let dz = -half; dz < footprint - half; dz++) {
      for (let dx = -half; dx < footprint - half; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (tx < 1 || tz < 1 || tx >= n - 1 || tz >= n - 1) return false;
        const i = tz * n + tx;
        if (this.grid.blocked[i] || this.grid.terrain[i] === 3) return false;
        for (const node of this.world.nodes) {
          if (!node.alive) continue;
          const reach = node.radius + 0.6;
          if (dist2(node.x, node.z, tx + 0.5, tz + 0.5) < reach * reach) return false;
        }
      }
    }
    const radius = (footprint * TILE) / 2;
    for (const b of this.world.buildings) {
      if (!b.alive) continue;
      const reach = b.radius + radius;
      if (dist2(b.x, b.z, x, z) < reach * reach) return false;
    }
    // Never entomb a unit inside a new foundation.
    for (const u of this.world.units) {
      if (!u.alive) continue;
      if (
        Math.abs(u.x - x) < footprint / 2 + u.radius + 0.2 &&
        Math.abs(u.z - z) < footprint / 2 + u.radius + 0.2
      ) {
        return false;
      }
    }
    return true;
  }

  canAfford(team: Team, cost: Partial<Record<string, number>>): boolean {
    const resources = this.players[team]!.resources;
    for (const r of RESOURCES) if (resources[r] < (cost[r] ?? 0)) return false;
    return true;
  }

  isVisible(x: number, z: number, team: Team): boolean {
    if (team !== 0) return true;
    const i = this.world.tileIndex(x, z);
    return this.visible[i] === VISIBILITY.VISIBLE;
  }

  on<K extends GameEventName>(name: K, fn: (payload: GameEventMap[K]) => void): () => void {
    return this.events.on(name, fn);
  }

  // -------------------------------------------------------- internal helpers

  emitSfx(sfx: Sfx, team?: Team): void {
    this.events.emit('sfx', { sfx, team });
  }

  emitPing(x: number, z: number, team: Team): void {
    this.events.emit('ping', { x, z, team });
  }

  hasTech(team: Team, tech: TechId): boolean {
    return this.techs[team]!.has(tech);
  }

  addTech(team: Team, tech: TechId): void {
    this.techs[team]!.add(tech);
  }

  spend(team: Team, cost: Partial<Record<Resource, number>>): void {
    const resources = this.players[team]!.resources;
    for (const r of RESOURCES) resources[r] -= cost[r] ?? 0;
  }

  refund(team: Team, cost: Partial<Record<Resource, number>>): void {
    const resources = this.players[team]!.resources;
    for (const r of RESOURCES) resources[r] += cost[r] ?? 0;
  }

  applyDamage(target: Entity, amount: number, attacker?: Unit): void {
    if (!target.alive) return;
    let damage = amount;
    if (target.kind !== 'projectile' && this.hasTech(target.team, 'scaleMail')) damage *= 0.8;
    target.hp -= damage;
    if (target.hp > 0) return;

    target.hp = 0;
    target.alive = false;
    this.emitSfx('death', target.team);

    if (target.kind === 'building') {
      const b = target as Building;
      const player = this.players[b.team]!;
      player.popCap = Math.max(0, player.popCap - BUILDING_STATS[b.type].pop);
      for (const id of b.garrison) {
        const g = this.world.get(id);
        if (g) g.alive = false;
      }
      b.garrison.length = 0;
      this.events.emit('destroyed', { id: b.id, team: b.team });
      if (b.team === 0) this.emitSfx('alert', 0);
    } else if (target.kind === 'unit') {
      const victim = this.players[target.team]!;
      victim.losses++;
      if (attacker && attacker.team !== target.team) {
        const killer = this.players[attacker.team];
        if (killer) killer.kills++;
      }
    }
    if (target.team === 0) this.emitPing(target.x, target.z, 0);
  }

  findNearestNode(x: number, z: number, resource: Resource, excludeId?: number): ResourceNode | undefined {
    let best: ResourceNode | undefined;
    let bestD2 = 25 * 25;
    for (const node of this.world.nodes) {
      if (!node.alive || node.amount <= 0 || node.resource !== resource || node.id === excludeId) continue;
      const d2 = dist2(x, z, node.x, node.z);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = node;
      }
    }
    return best;
  }

  findDropOff(unit: Unit, resource: Resource): Building | undefined {
    const types = DROP_OFF[resource];
    let best: Building | undefined;
    let bestD2 = Infinity;
    for (const b of this.world.buildings) {
      if (!b.alive || b.progress < 1 || b.team !== unit.team || !types.includes(b.type)) continue;
      const d2 = dist2(unit.x, unit.z, b.x, b.z);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = b;
      }
    }
    return best;
  }

  requestPath(unit: Unit, x: number, z: number): void {
    this.movement.requestPath(unit, x, z);
  }

  clearPath(unit: Unit): void {
    this.movement.clearPath(unit);
  }

  setTask(unit: Unit, task: Unit['task']): void {
    unit.task = task;
  }

  // ------------------------------------------------------------ persist/win

  private makeSummary(winner: Team): MatchSummary {
    return { winner, duration: this.time, players: this.players };
  }

  private endGame(winner: Team): void {
    if (this.gameOver) return;
    this.gameOver = this.makeSummary(winner);
    this.events.emit('gameOver', { winner });
    this.emitSfx('horn');
    this.events.emit('toast', { text: winner === 0 ? 'Victory!' : 'Defeat' });
  }

  private checkWin(): void {
    for (let team = 0; team < 2; team++) {
      const player = this.players[team]!;
      if (player.defeated) continue;
      let hasTownCenter = false;
      let hasUnits = false;
      for (const b of this.world.buildings) {
        if (b.alive && b.team === team && b.type === 'townCenter' && b.progress >= 1) {
          hasTownCenter = true;
          break;
        }
      }
      for (const u of this.world.units) {
        if (u.alive && u.team === team) {
          hasUnits = true;
          break;
        }
      }
      if (!hasTownCenter && !hasUnits) {
        player.defeated = true;
        this.endGame(((team + 1) % 2) as Team);
        return;
      }
    }
  }

  summary(): MatchSummary {
    if (this.gameOver) return this.gameOver;
    return this.makeSummary(2);
  }

  serialize(): SaveData {
    const entities = JSON.parse(
      JSON.stringify(Array.from(this.world.entities.values())),
    ) as Entity[];
    return {
      version: SAVE_VERSION,
      tick: this.tick,
      time: this.time,
      seed: this.seed,
      players: JSON.parse(JSON.stringify(this.players)) as PlayerState[],
      entities,
      nextId: this.world.nextId,
      visible: Array.from(this.visible),
      explored: Array.from(this.explored),
      techs: this.techs.map((set) => Array.from(set)),
      garrison: this.build.exportGarrison(),
    };
  }

  restore(save: SaveData): void {
    if (save.version !== SAVE_VERSION || save.visible.length !== this.visible.length) return;

    this.tick = save.tick;
    this.time = save.time;
    for (let team = 0; team < 3; team++) {
      Object.assign(
        this.players[team]!,
        JSON.parse(JSON.stringify(save.players[team]!)) as PlayerState,
      );
      this.techs[team]!.clear();
      for (const tech of save.techs?.[team] ?? []) this.techs[team]!.add(tech);
    }

    // Regenerate the deterministic base terrain, then re-apply entity blockers.
    const fresh = generateMap(MAP_SIZE, new RNG(this.seed)).grid;
    this.grid.blocked.set(fresh.blocked);
    this.grid.terrain.set(fresh.terrain);
    this.grid.heights.set(fresh.heights);

    this.world.clear();
    const entities = JSON.parse(JSON.stringify(save.entities)) as Entity[];
    for (const e of entities) {
      this.world.entities.set(e.id, e);
      if (e.kind === 'unit') this.world.units.add(e);
      else if (e.kind === 'building') this.world.buildings.add(e);
      else if (e.kind === 'resource') this.world.nodes.add(e);
      else if (e.kind === 'projectile') this.world.projectiles.add(e);
    }
    this.world.nextId = save.nextId;
    this.world.rebuildBlockedFromEntities();

    this.movement.reset();
    this.build.reset();
    this.combat.reset();
    this.fog.reset();
    this.fog.restore(save.visible, save.explored);
    this.build.importGarrison(save.garrison);
    this.build.seedFinalized();
    this.movement.seedGoals();
    this.gameOver = null;
    this.world.updateSpatial();
  }
}
