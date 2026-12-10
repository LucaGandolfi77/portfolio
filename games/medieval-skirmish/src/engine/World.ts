import type {
  Building,
  BuildingType,
  Entity,
  GridMap,
  NodeType,
  PlayerState,
  ProjectileEntity,
  ResourceNode,
  Team,
  Unit,
  UnitType,
} from '../core/types';
import { BUILDING_STATS, CARRY_CAP, NODE_STATS, TILE, UNIT_STATS } from '../core/constants';
import { clamp } from '../core/math';
import { SpatialHash } from './SpatialHash';
import { Pathfinder } from './pathfinding/Pathfinder';

/** Authoritative entity store shared by every simulation system. */
export class World {
  readonly entities = new Map<number, Entity>();
  readonly units = new Set<Unit>();
  readonly buildings = new Set<Building>();
  readonly nodes = new Set<ResourceNode>();
  readonly projectiles = new Set<ProjectileEntity>();

  nextId = 1;
  readonly grid: GridMap;
  readonly players: PlayerState[];
  readonly visible: Uint8Array;
  readonly explored: Uint8Array;
  readonly spatial: SpatialHash;
  readonly pathfinder: Pathfinder;

  private readonly scratch: Entity[] = [];

  constructor(grid: GridMap, players: PlayerState[]) {
    this.grid = grid;
    this.players = players;
    const total = grid.size * grid.size;
    this.visible = new Uint8Array(total);
    this.explored = new Uint8Array(total);
    this.spatial = new SpatialHash(grid.size, 4);
    this.pathfinder = new Pathfinder(grid.size, grid.blocked);
  }

  private register(e: Entity): void {
    this.entities.set(e.id, e);
    if (e.kind === 'unit') this.units.add(e);
    else if (e.kind === 'building') this.buildings.add(e);
    else if (e.kind === 'resource') this.nodes.add(e);
    else if (e.kind === 'projectile') this.projectiles.add(e);
  }

  spawnUnit(type: UnitType, x: number, z: number, team: Team): Unit {
    const s = UNIT_STATS[type];
    const u: Unit = {
      id: this.nextId++,
      team,
      kind: 'unit',
      type,
      x,
      z,
      px: x,
      pz: z,
      facing: 0,
      pfacing: 0,
      hp: s.hp,
      maxHp: s.hp,
      radius: s.radius,
      sight: s.sight,
      alive: true,
      selected: false,
      task: { kind: 'idle' },
      path: [],
      pathIndex: 0,
      speed: s.speed,
      attack: s.attack,
      range: s.range,
      cooldown: s.cooldown,
      cooldownLeft: 0,
      carry: 0,
      carryCap: CARRY_CAP,
      carryType: null,
      homeId: null,
      gatherId: null,
      stance: 'aggressive',
      anim: 'idle',
      animTime: 0,
      buildPower: 1,
      idleTime: 0,
      ack: false,
    };
    this.register(u);
    return u;
  }

  spawnBuilding(type: BuildingType, x: number, z: number, team: Team, progress = 1): Building {
    const s = BUILDING_STATS[type];
    const b: Building = {
      id: this.nextId++,
      team,
      kind: 'building',
      type,
      x,
      z,
      px: x,
      pz: z,
      facing: 0,
      pfacing: 0,
      hp: progress >= 1 ? s.hp : Math.max(1, s.hp * 0.1),
      maxHp: s.hp,
      radius: (s.footprint * TILE) / 2,
      sight: s.sight,
      alive: true,
      selected: false,
      footprint: s.footprint,
      progress,
      queue: [],
      rally: null,
      garrison: [],
      cooldownLeft: 0,
    };
    this.register(b);
    this.setBuildingBlocked(b, 1);
    return b;
  }

  spawnNode(type: NodeType, x: number, z: number, amount?: number): ResourceNode {
    const s = NODE_STATS[type];
    const total = amount ?? s.amount;
    const node: ResourceNode = {
      id: this.nextId++,
      team: 2,
      kind: 'resource',
      type,
      x,
      z,
      px: x,
      pz: z,
      facing: 0,
      pfacing: 0,
      hp: s.hp,
      maxHp: s.hp,
      radius: s.radius,
      sight: 0,
      alive: true,
      selected: false,
      amount: total,
      maxAmount: s.amount,
      resource: s.resource,
    };
    this.register(node);
    return node;
  }

  spawnProjectile(
    sourceId: number,
    targetId: number,
    x: number,
    z: number,
    targetX: number,
    targetZ: number,
    damage: number,
    duration: number,
    arc: number,
    team: Team,
  ): ProjectileEntity {
    const p: ProjectileEntity = {
      id: this.nextId++,
      team,
      kind: 'projectile',
      type: 'arrow',
      x,
      z,
      px: x,
      pz: z,
      facing: 0,
      pfacing: 0,
      hp: 1,
      maxHp: 1,
      radius: 0.1,
      sight: 0,
      alive: true,
      selected: false,
      sourceId,
      targetId,
      targetX,
      targetZ,
      t: 0,
      duration: Math.max(0.05, duration),
      damage,
      arc,
    };
    this.register(p);
    return p;
  }

  remove(id: number): void {
    const e = this.entities.get(id);
    if (!e) return;
    this.entities.delete(id);
    if (e.kind === 'unit') this.units.delete(e);
    else if (e.kind === 'building') {
      this.buildings.delete(e);
      this.setBuildingBlocked(e, 0);
    } else if (e.kind === 'resource') {
      this.nodes.delete(e);
      if (e.type === 'tree' || e.type === 'stone') {
        this.setTileBlocked(e.x, e.z, 0);
        this.refreshBlocked();
      }
    } else if (e.kind === 'projectile') this.projectiles.delete(e);
  }

  get(id: number | undefined): Entity | undefined {
    if (id === undefined) return undefined;
    return this.entities.get(id);
  }

  all(): IterableIterator<Entity> {
    return this.entities.values();
  }

  updateSpatial(): void {
    const s = this.scratch;
    s.length = 0;
    for (const u of this.units) if (u.alive) s.push(u);
    for (const b of this.buildings) if (b.alive) s.push(b);
    for (const n of this.nodes) if (n.alive) s.push(n);
    for (const p of this.projectiles) if (p.alive) s.push(p);
    this.spatial.rebuild(s);
  }

  tileIndex(x: number, z: number): number {
    const n = this.grid.size;
    const tx = clamp(Math.floor(x / TILE), 0, n - 1);
    const tz = clamp(Math.floor(z / TILE), 0, n - 1);
    return tz * n + tx;
  }

  tileBlocked(x: number, z: number): boolean {
    const n = this.grid.size;
    const tx = Math.floor(x / TILE);
    const tz = Math.floor(z / TILE);
    if (tx < 0 || tz < 0 || tx >= n || tz >= n) return true;
    return this.grid.blocked[tz * n + tx] === 1;
  }

  refreshBlocked(): void {
    this.pathfinder.setBlocked(this.grid.blocked);
  }

  /** Rebuild the authoritative store from saved entities (used by restore). */
  clear(): void {
    this.entities.clear();
    this.units.clear();
    this.buildings.clear();
    this.nodes.clear();
    this.projectiles.clear();
  }

  /** Recompute pathfinding blockers from the currently loaded entities. */
  rebuildBlockedFromEntities(): void {
    for (const b of this.buildings) if (b.alive) this.setBuildingBlocked(b, 1);
    for (const n of this.nodes) {
      if (n.alive && (n.type === 'tree' || n.type === 'stone')) this.setTileBlocked(n.x, n.z, 1);
    }
    this.refreshBlocked();
  }

  private setTileBlocked(x: number, z: number, value: number): void {
    const n = this.grid.size;
    const tx = Math.floor(x / TILE);
    const tz = Math.floor(z / TILE);
    if (tx < 0 || tz < 0 || tx >= n || tz >= n) return;
    this.grid.blocked[tz * n + tx] = value;
  }

  private setBuildingBlocked(b: Building, value: number): void {
    const half = Math.floor(b.footprint / 2);
    const cx = Math.floor(b.x / TILE);
    const cz = Math.floor(b.z / TILE);
    const n = this.grid.size;
    for (let dz = -half; dz < b.footprint - half; dz++) {
      for (let dx = -half; dx < b.footprint - half; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (tx < 0 || tz < 0 || tx >= n || tz >= n) continue;
        this.grid.blocked[tz * n + tx] = value;
      }
    }
    this.refreshBlocked();
  }
}
