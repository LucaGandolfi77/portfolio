/**
 * Fixed-step RTS simulation (15 Hz). No DOM, no Three.js: the same code runs
 * in the browser and in Node tests. Pathfinding goes through a PathService,
 * which is a Web Worker in the browser and direct A* in tests.
 */
import {
  AGE_DEFS, BUILDING_DEFS, COUNTERS, FIXED_DT, FOG_UPDATE_EVERY, GATHER_CARRY,
  MAP_SIZE, NODE_DEFS, POP_BASE, START_RESOURCES, TECH_DEFS, TRAIN_QUEUE_MAX, UNIT_DEFS,
  canAfford, payCost
} from '../data/constants';
import type {
  Age, Building, BuildingKind, Command, MatchStats, NodeKind, Owner, PlayerState,
  Projectile, ResourceKind, Resources, SimEvent, Stance, Unit, UnitKind
} from '../data/types';
import { clamp, mulberry32 } from '../lib/math';
import type { PathService } from './pathService';
import { SpatialHash } from './spatial';
import {
  canPlaceBuilding, depleteNode, findNearestNode, generateWorld, heightAt, isWalkable,
  occupy, vacate, type SpawnPoint, type World
} from './world';

function emptyStats(): MatchStats {
  return {
    gathered: { food: 0, wood: 0, gold: 0, stone: 0 },
    unitsTrained: 0, unitsLost: 0, kills: 0, buildingsBuilt: 0, buildingsLost: 0,
    ageTimes: [0, null, null]
  };
}

function makePlayer(owner: Owner): PlayerState {
  return {
    owner,
    resources: { ...START_RESOURCES },
    age: 1,
    researching: null,
    techs: [],
    stats: emptyStats()
  };
}

export interface SimOptions {
  path: PathService;
  seed?: number;
  spawnBase?: boolean;
}

export interface SerializedSim {
  v: 1;
  seed: number;
  time: number;
  nextId: number;
  players: PlayerState[];
  units: Unit[];
  buildings: Building[];
  nodes: Array<{ id: number; amount: number; dead: boolean }>;
  explored: number[];
}

export type EntityKind = 'unit' | 'building';

export class Sim {
  readonly seed: number;
  readonly world: World;
  readonly players: [PlayerState, PlayerState];
  units: Unit[] = [];
  buildings: Building[] = [];
  projectiles: Projectile[] = [];
  events: SimEvent[] = [];
  time = 0;
  over: Owner | null = null;
  nextId = 1;
  readonly spawns: [SpawnPoint, SpawnPoint];
  private readonly path: PathService;
  private readonly unitMap = new Map<number, Unit>();
  private readonly buildingMap = new Map<number, Building>();
  private readonly unitHash = new SpatialHash<Unit>(2);
  private readonly buildingHash = new SpatialHash<Building>(4);
  private readonly rng: () => number;
  private readonly visible: Uint8Array;
  private readonly explored: Uint8Array;
  private fogDirty = true;
  private fogTimer = 0;
  private pathToken = 0;
  private lastAlert = -99;

  constructor(opts: SimOptions) {
    this.seed = opts.seed ?? 1812;
    this.rng = mulberry32(this.seed);
    const generated = generateWorld(this.seed);
    this.world = generated.world;
    this.spawns = generated.spawns;
    this.players = [makePlayer(0), makePlayer(1)];
    this.visible = new Uint8Array(MAP_SIZE * MAP_SIZE);
    this.explored = new Uint8Array(MAP_SIZE * MAP_SIZE);
    this.path = opts.path;
    this.path.setGrid(this.world.blocked, this.world.size);
    if (opts.spawnBase !== false) {
      this.spawnStart(this.spawns[0], 0);
      this.spawnStart(this.spawns[1], 1);
    }
    this.updateFog();
  }

  /* ── basics ─────────────────────────────────────────── */
  player(owner: Owner): PlayerState { return this.players[owner]; }
  enemyOf(owner: Owner): Owner { return (owner === 0 ? 1 : 0); }
  get fog(): { visible: Uint8Array; explored: Uint8Array; dirty: boolean } {
    return { visible: this.visible, explored: this.explored, dirty: this.fogDirty };
  }
  clearFogDirty(): void { this.fogDirty = false; }
  isVisible(x: number, z: number): boolean {
    const tx = Math.floor(x), tz = Math.floor(z);
    if (tx < 0 || tz < 0 || tx >= MAP_SIZE || tz >= MAP_SIZE) return false;
    return this.visible[tz * MAP_SIZE + tx] === 1;
  }
  isExplored(x: number, z: number): boolean {
    const tx = Math.floor(x), tz = Math.floor(z);
    if (tx < 0 || tz < 0 || tx >= MAP_SIZE || tz >= MAP_SIZE) return false;
    return this.explored[tz * MAP_SIZE + tx] === 1;
  }
  unitById(id: number): Unit | undefined { return this.unitMap.get(id); }
  buildingById(id: number): Building | undefined { return this.buildingMap.get(id); }
  heightAt(x: number, z: number): number { return heightAt(this.world, x, z); }

  popUsed(owner: Owner): number {
    let n = 0;
    for (const u of this.units) if (u.owner === owner && u.state !== 'dead') n += UNIT_DEFS[u.kind].pop;
    return n;
  }
  popCap(owner: Owner): number {
    let cap = POP_BASE;
    for (const b of this.buildings) {
      if (b.owner !== owner || !b.built || b.hp <= 0) continue;
      if (b.kind === 'towncenter') cap += 10;
      if (b.kind === 'house') cap += 5;
    }
    return Math.min(200, cap);
  }
  private queuedPop(owner: Owner): number {
    let n = 0;
    for (const b of this.buildings) {
      if (b.owner !== owner) continue;
      for (const q of b.queue) if (q.type === 'unit') n += UNIT_DEFS[q.id as UnitKind].pop;
    }
    return n;
  }
  private techs(owner: Owner): string[] { return this.players[owner].techs; }
  private meleeBonus(owner: Owner): number { return this.techs(owner).includes('forging') ? 1 : 0; }
  private rangedBonus(owner: Owner): number { return this.techs(owner).includes('fletching') ? 1 : 0; }
  private armorBonus(owner: Owner): number { return this.techs(owner).includes('scalemails') ? 1 : 0; }
  private speedMult(owner: Owner): number { return this.techs(owner).includes('husbandry') ? 1.1 : 1; }
  private woodMult(owner: Owner): number { return this.techs(owner).includes('doubleaxe') ? 1.2 : 1; }

  /* ── setup ─────────────────────────────────────────── */
  private spawnStart(spawn: SpawnPoint, owner: Owner): void {
    const tc = this.placeBuilding(owner, 'towncenter', spawn.tx, spawn.tz, true);
    if (!tc) return;
    const cx = tc.x, cz = tc.z;
    for (let i = 0; i < 3; i++) {
      this.spawnUnit(owner, 'villager', cx + Math.cos(i * 2.1) * 2.6, cz + Math.sin(i * 2.1) * 2.6);
    }
    this.spawnUnit(owner, 'scout', cx + 2.2, cz + 2.2);
  }

  spawnUnit(owner: Owner, kind: UnitKind, x: number, z: number): Unit {
    const def = UNIT_DEFS[kind];
    const hpBonus = kind === 'villager' && this.techs(owner).includes('loom') ? 15 : 0;
    const u: Unit = {
      id: this.nextId++, owner, kind, x, z, px: x, pz: z, angle: 0,
      hp: def.hp + hpBonus, maxHp: def.hp + hpBonus,
      state: 'idle', stateT: 0, path: [], pathIndex: 0, pathPending: false, pathToken: 0,
      targetId: null, targetKind: null, goalX: x, goalZ: z, nodeId: null, buildId: null,
      carry: 0, carryKind: null, attackCd: 0, stance: 'aggressive', attackMove: false,
      garrisoned: false, homeBuilding: null, anim: 0, deadT: 0
    };
    this.units.push(u);
    this.unitMap.set(u.id, u);
    return u;
  }

  placeBuilding(owner: Owner, kind: BuildingKind, tx: number, tz: number, instant = false): Building | null {
    const def = BUILDING_DEFS[kind];
    if (!canPlaceBuilding(this.world, tx, tz, def.w, def.h)) return null;
    const b: Building = {
      id: this.nextId++, owner, kind, tx, tz,
      x: tx + def.w / 2, z: tz + def.h / 2, w: def.w, h: def.h,
      hp: instant ? def.hp : Math.ceil(def.hp * 0.1), maxHp: def.hp,
      progress: instant ? 1 : 0.1, built: instant, queue: [], rally: null,
      garrison: 0, attackCd: 0, anim: 0, farmFood: kind === 'farm' ? 350 : 0
    };
    this.buildings.push(b);
    this.buildingMap.set(b.id, b);
    occupy(this.world, tx, tz, def.w, def.h, b.id);
    this.path.setGrid(this.world.blocked, this.world.size);
    return b;
  }

  private removeUnit(u: Unit): void {
    u.state = 'dead';
    this.unitMap.delete(u.id);
    this.players[u.owner].stats.unitsLost++;
  }

  private removeBuilding(b: Building): void {
    this.buildingMap.delete(b.id);
    vacate(this.world, b.tx, b.tz, b.w, b.h);
    this.path.setGrid(this.world.blocked, this.world.size);
    this.players[b.owner].stats.buildingsLost++;
    this.events.push({ type: 'death', x: b.x, z: b.z, owner: b.owner, kind: b.kind });
  }

  /* ── main tick ─────────────────────────────────────── */
  tick(dt = FIXED_DT): void {
    if (this.over !== null) return;
    this.time += dt;
    for (const u of this.units) { u.px = u.x; u.pz = u.z; u.anim += dt; }
    this.unitHash.rebuild(this.units.filter((u) => u.state !== 'dead' && !u.garrisoned));
    this.buildingHash.rebuild(this.buildings.filter((b) => b.hp > 0));
    this.updateUnits(dt);
    this.updateBuildings(dt);
    this.updateProjectiles(dt);
    this.separate();
    this.units = this.units.filter((u) => u.state !== 'dead');
    this.buildings = this.buildings.filter((b) => b.hp > 0);
    this.fogTimer += dt;
    if (this.fogTimer >= FOG_UPDATE_EVERY) { this.fogTimer = 0; this.updateFog(); }
    this.checkEnd();
  }

  /* ── units ─────────────────────────────────────────── */
  private updateUnits(dt: number): void {
    for (const u of this.units) {
      if (u.state === 'dead' || u.garrisoned) continue;
      if (u.attackCd > 0) u.attackCd -= dt;
      switch (u.state) {
        case 'idle': this.updateIdle(u, dt); break;
        case 'move': this.updateMove(u, dt); break;
        case 'attack': this.updateAttack(u, dt); break;
        case 'gather': this.updateGather(u, dt); break;
        case 'return': this.updateReturn(u, dt); break;
        case 'build': this.updateBuild(u, dt); break;
        default: break;
      }
      this.resolveBlocked(u);
    }
  }

  private updateIdle(u: Unit, dt: number): void {
    const def = UNIT_DEFS[u.kind];
    if (def.armor === 'villager') return;
    const range = u.stance === 'aggressive' ? 8 : u.stance === 'defensive' ? 6 : def.range + 1.5;
    const found = this.findTarget(u, range);
    if (found) {
      u.targetId = found.entity.id;
      u.targetKind = found.kind;
      u.state = 'attack';
    }
  }

  private updateMove(u: Unit, dt: number): void {
    if (u.attackMove) {
      const target = this.findTarget(u, 6.5);
      if (target) {
        u.targetId = target.entity.id;
        u.targetKind = target.kind;
        u.state = 'attack';
        return;
      }
    }
    const reached = this.stepPath(u, dt, this.speedMult(u.owner));
    if (reached) {
      u.state = 'idle';
      u.path = [];
    }
  }

  private updateAttack(u: Unit, dt: number): void {
    const target = u.targetKind === 'building' ? this.buildingMap.get(u.targetId ?? -1) : this.unitMap.get(u.targetId ?? -1);
    if (!target || target.hp <= 0) {
      u.targetId = null; u.targetKind = null;
      /* attack-move: keep walking to the destination */
      u.state = u.attackMove && (Math.abs(u.goalX - u.x) + Math.abs(u.goalZ - u.z) > 1) ? 'move' : 'idle';
      return;
    }
    const def = UNIT_DEFS[u.kind];
    const tr = u.targetKind === 'building' ? Math.max((target as Building).w, (target as Building).h) / 2 : UNIT_DEFS[(target as Unit).kind].radius;
    const dist = Math.hypot(target.x - u.x, target.z - u.z);
    if (dist > def.range + tr) {
      if (!u.pathPending && (u.path.length === 0 || Math.hypot(target.x - u.path[u.path.length - 1]!.x, target.z - u.path[u.path.length - 1]!.z) > 1.5)) {
        this.requestPath(u, target.x, target.z);
      }
      this.stepPath(u, dt, this.speedMult(u.owner) * 0.95);
      return;
    }
    u.angle = Math.atan2(target.x - u.x, target.z - u.z);
    if (u.attackCd > 0) return;
    u.attackCd = def.cooldown;
    this.attack(u, target, tr);
  }

  private attack(u: Unit, target: Unit | Building, targetRadius: number): void {
    const def = UNIT_DEFS[u.kind];
    const armorClass = 'kind' in target && UNIT_DEFS[target.kind as UnitKind]
      ? UNIT_DEFS[target.kind as UnitKind].armor
      : 'building';
    const mult = COUNTERS[u.kind][armorClass] ?? 1;
    let dmg = def.dmg + (def.ranged ? this.rangedBonus(u.owner) : this.meleeBonus(u.owner));
    dmg = Math.max(1, Math.round(dmg * mult));
    if (def.ranged) {
      this.projectiles.push({
        id: this.nextId++, owner: u.owner, sx: u.x, sz: u.z, tx: target.x, tz: target.z,
        x: u.x, z: u.z, t: 0, speed: 14, dmg, targetId: target.id
      });
      this.events.push({ type: 'ranged', x: u.x, z: u.z, owner: u.owner });
    } else {
      this.damage(target, dmg, u.owner);
      this.events.push({ type: 'hit', x: target.x, z: target.z, owner: u.owner, target: 'kind' in target ? 'unit' : 'building' });
    }
  }

  private damage(target: Unit | Building, amount: number, from: Owner): void {
    const isUnit = 'kind' in target && (UNIT_DEFS as Record<string, unknown>)[target.kind] !== undefined;
    let dmg = amount;
    if (isUnit) {
      const armorClass = UNIT_DEFS[(target as Unit).kind].armor;
      if (armorClass !== 'villager' && armorClass !== 'ranged') dmg = Math.max(1, dmg - this.armorBonus(target.owner));
    }
    target.hp -= dmg;
    if (target.owner === 0 || from === 0) {
      if (target.owner !== from && this.time - this.lastAlert > 8) {
        this.lastAlert = this.time;
        this.events.push({ type: 'underAttack', owner: target.owner, x: target.x, z: target.z });
      }
    }
    if (target.hp > 0) return;
    target.hp = 0;
    this.players[from].stats.kills++;
    this.events.push({ type: 'death', x: target.x, z: target.z, owner: target.owner, kind: target.kind });
    if (isUnit) this.removeUnit(target as Unit);
    else this.removeBuilding(target as Building);
  }

  private findTarget(u: Unit, range: number): { entity: Unit | Building; kind: EntityKind } | null {
    let best: Unit | null = null;
    let bestD = range * range;
    for (const e of this.unitHash.query(u.x, u.z, range)) {
      if (e.owner === u.owner || e.state === 'dead' || e.garrisoned) continue;
      if (u.stance === 'stand' && Math.hypot(e.x - u.x, e.z - u.z) > UNIT_DEFS[u.kind].range + 1) continue;
      const d = (e.x - u.x) ** 2 + (e.z - u.z) ** 2;
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best) return { entity: best, kind: 'unit' };
    let bestB: Building | null = null;
    let bestBD = range * range * 1.6;
    for (const b of this.buildingHash.query(u.x, u.z, range)) {
      if (b.owner === u.owner || b.hp <= 0) continue;
      const d = (b.x - u.x) ** 2 + (b.z - u.z) ** 2;
      if (d < bestBD) { bestBD = d; bestB = b; }
    }
    return bestB ? { entity: bestB, kind: 'building' } : null;
  }

  private stepPath(u: Unit, dt: number, speedMult: number): boolean {
    if (u.path.length === 0) return true;
    const speed = UNIT_DEFS[u.kind].speed * speedMult;
    let budget = speed * dt;
    while (budget > 0 && u.pathIndex < u.path.length) {
      const wp = u.path[u.pathIndex]!;
      const dx = wp.x - u.x, dz = wp.z - u.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.14) { u.pathIndex++; continue; }
      const step = Math.min(d, budget);
      u.x += (dx / d) * step;
      u.z += (dz / d) * step;
      u.angle = Math.atan2(dx, dz);
      budget -= step;
    }
    return u.pathIndex >= u.path.length;
  }

  private requestPath(u: Unit, tx: number, tz: number): void {
    const token = ++this.pathToken;
    u.pathToken = token;
    u.pathPending = true;
    const jitter = 0.35;
    const gx = tx + (this.rng() - 0.5) * jitter;
    const gz = tz + (this.rng() - 0.5) * jitter;
    this.path.request(u.x, u.z, gx, gz, (path) => {
      if (u.pathToken !== token || u.state === 'dead') return;
      u.pathPending = false;
      if (path && path.length) {
        u.path = path.map((p) => ({ x: p.x, z: p.z }));
        u.path[u.path.length - 1] = { x: gx, z: gz };
      } else {
        u.path = [{ x: gx, z: gz }];
      }
      u.pathIndex = 0;
    });
  }

  private resolveBlocked(u: Unit): void {
    u.x = clamp(u.x, 0.4, MAP_SIZE - 0.4);
    u.z = clamp(u.z, 0.4, MAP_SIZE - 0.4);
    const tx = Math.floor(u.x), tz = Math.floor(u.z);
    if (isWalkable(this.world, tx, tz)) return;
    for (let r = 1; r <= 3; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (isWalkable(this.world, tx + dx, tz + dz)) {
            u.x = tx + dx + 0.5 + dx * 0.1;
            u.z = tz + dz + 0.5 + dz * 0.1;
            return;
          }
        }
      }
    }
  }

  private separate(): void {
    const pushes = new Map<number, { x: number; z: number }>();
    for (const u of this.units) {
      if (u.state === 'dead' || u.garrisoned) continue;
      const near = this.unitHash.query(u.x, u.z, 1.2);
      let px = 0, pz = 0;
      for (const o of near) {
        if (o === u || o.state === 'dead' || o.garrisoned) continue;
        const dx = u.x - o.x, dz = u.z - o.z;
        const d2 = dx * dx + dz * dz;
        const min = UNIT_DEFS[u.kind].radius + UNIT_DEFS[o.kind].radius;
        if (d2 > 0.0001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / d * 0.5;
          px += dx * push; pz += dz * push;
        }
      }
      if (px || pz) pushes.set(u.id, { x: px, z: pz });
    }
    for (const [id, p] of pushes) {
      const u = this.unitMap.get(id);
      if (!u) continue;
      const nx = u.x + p.x, nz = u.z + p.z;
      if (isWalkable(this.world, Math.floor(nx), Math.floor(u.z))) u.x = nx;
      if (isWalkable(this.world, Math.floor(u.x), Math.floor(nz))) u.z = nz;
    }
  }

  /* ── gathering ─────────────────────────────────────── */
  private updateGather(u: Unit, dt: number): void {
    const def = UNIT_DEFS[u.kind];
    if (!def.gather) { u.state = 'idle'; return; }

    /* farm: a building used as a renewable food source */
    if (u.targetKind === 'building') {
      const farm = this.buildingMap.get(u.nodeId ?? -1);
      if (!farm || farm.kind !== 'farm' || farm.farmFood <= 0) { this.seekNode(u, 'berry'); return; }
      const d = Math.hypot(farm.x - u.x, farm.z - u.z);
      if (d > Math.max(farm.w, farm.h) / 2 + 1.1) {
        if (!u.pathPending && u.path.length === 0) this.requestPath(u, farm.x, farm.z + farm.h / 2 + 0.8);
        this.stepPath(u, dt, this.speedMult(u.owner));
        return;
      }
      const rate = def.gather * 0.9;
      const take = Math.min(rate * dt, farm.farmFood, GATHER_CARRY - u.carry);
      farm.farmFood -= take;
      u.carry += take;
      u.carryKind = 'food';
      u.anim += dt;
      if (u.carry >= GATHER_CARRY || farm.farmFood <= 0) u.state = 'return';
      return;
    }

    const node = u.nodeId !== null ? this.world.nodes.find((n) => n.id === u.nodeId) : null;
    if (!node || node.dead) { this.seekNode(u, node?.kind ?? 'tree'); return; }
    const d = Math.hypot(node.x - u.x, node.z - u.z);
    if (d > 1.35) {
      if (!u.pathPending && u.path.length === 0) this.requestPath(u, node.x, node.z);
      this.stepPath(u, dt, this.speedMult(u.owner));
      return;
    }
    const nd = NODE_DEFS[node.kind];
    const mult = node.kind === 'tree' ? this.woodMult(u.owner) : 1;
    const take = Math.min(def.gather * nd.gather * mult * dt, GATHER_CARRY - u.carry);
    u.carry += take;
    u.carryKind = nd.resource;
    u.anim += dt;
    if (u.anim > 0.8) {
      u.anim = 0;
      this.events.push({ type: 'chop', x: node.x, z: node.z, owner: u.owner, node: node.kind });
    }
    if (depleteNode(this.world, node, take)) this.path.setGrid(this.world.blocked, this.world.size);
    if (u.carry >= GATHER_CARRY || node.dead) u.state = 'return';
  }

  private seekNode(u: Unit, kind: NodeKind): void {
    const node = findNearestNode(this.world, kind, u.x, u.z, 30);
    if (!node) { u.state = 'idle'; u.nodeId = null; u.targetKind = null; return; }
    u.nodeId = node.id;
    u.targetKind = 'node';
    u.path = [];
    u.pathIndex = 0;
  }

  private updateReturn(u: Unit, dt: number): void {
    const drop = this.nearestDropoff(u, u.carryKind);
    if (!drop) { u.state = 'idle'; return; }
    const edge = Math.max(drop.w, drop.h) / 2;
    const d = Math.hypot(drop.x - u.x, drop.z - u.z);
    if (d > edge + 1.2) {
      if (!u.pathPending && u.path.length === 0) this.requestPath(u, drop.x, drop.z + edge + 0.6);
      this.stepPath(u, dt, this.speedMult(u.owner));
      return;
    }
    const amount = Math.floor(u.carry);
    if (amount > 0 && u.carryKind) {
      const p = this.players[u.owner];
      p.resources[u.carryKind] += amount;
      p.stats.gathered[u.carryKind] += amount;
      this.events.push({ type: 'deposit', x: drop.x, z: drop.z, owner: u.owner, resource: u.carryKind, amount });
    }
    u.carry = 0;
    u.carryKind = null;
    u.state = u.nodeId !== null ? 'gather' : 'idle';
    u.path = []; u.pathIndex = 0;
  }

  private nearestDropoff(u: Unit, kind: ResourceKind | null): Building | null {
    if (!kind) return null;
    let best: Building | null = null;
    let bestD = Infinity;
    for (const b of this.buildings) {
      if (b.owner !== u.owner || !b.built || b.hp <= 0) continue;
      const def = BUILDING_DEFS[b.kind];
      if (!def.drop || !def.drop.includes(kind)) continue;
      const d = (b.x - u.x) ** 2 + (b.z - u.z) ** 2;
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  /* ── construction ──────────────────────────────────── */
  private updateBuild(u: Unit, dt: number): void {
    const b = this.buildingMap.get(u.buildId ?? -1);
    if (!b || b.hp <= 0) { u.state = 'idle'; u.buildId = null; return; }
    const def = BUILDING_DEFS[b.kind];
    const edge = Math.max(b.w, b.h) / 2 + 0.9;
    const d = Math.hypot(b.x - u.x, b.z - u.z);
    if (d > edge + 0.6) {
      if (!u.pathPending && u.path.length === 0) this.requestPath(u, b.x, b.z + edge);
      this.stepPath(u, dt, this.speedMult(u.owner));
      return;
    }
    const builders = this.units.filter((o) => o.buildId === b.id && o.state === 'build').length || 1;
    const rate = (UNIT_DEFS[u.kind].build ?? 6) * (1 / (1 + 0.45 * (builders - 1)));
    if (b.progress < 1) {
      b.progress = Math.min(1, b.progress + (rate / def.buildTime) * dt);
      b.hp = Math.max(b.hp, Math.round(b.maxHp * (0.1 + 0.9 * b.progress)));
      u.anim += dt;
      if (u.anim > 0.7) { u.anim = 0; this.events.push({ type: 'build', x: b.x, z: b.z, owner: u.owner }); }
      if (b.progress >= 1 && !b.built) {
        b.built = true;
        b.hp = b.maxHp;
        this.players[b.owner].stats.buildingsBuilt++;
        if (b.kind === 'farm') b.farmFood = 350;
      }
    } else if (b.hp < b.maxHp) {
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.018 * dt);
      u.anim += dt;
      if (u.anim > 0.7) { u.anim = 0; this.events.push({ type: 'build', x: b.x, z: b.z, owner: u.owner }); }
    } else {
      u.state = 'idle';
      u.buildId = null;
    }
  }

  /* ── buildings ─────────────────────────────────────── */
  private updateBuildings(dt: number): void {
    for (const b of this.buildings) {
      if (b.hp <= 0) continue;
      b.anim += dt;
      const def = BUILDING_DEFS[b.kind];
      if (b.queue.length) {
        const item = b.queue[0]!;
        item.time -= dt;
        if (item.time <= 0) {
          if (item.type === 'unit') {
            const unitKind = item.id as UnitKind;
            if (this.popUsed(b.owner) + this.queuedPop(b.owner) > this.popCap(b.owner)) {
              item.time = 0.5;
            } else {
              const spawnX = b.rally?.x ?? b.x;
              const spawnZ = b.rally?.z ?? b.z + b.h / 2 + 0.8;
              const u = this.spawnUnit(b.owner, unitKind, spawnX + (this.rng() - 0.5), spawnZ + (this.rng() - 0.5));
              this.players[b.owner].stats.unitsTrained++;
              this.events.push({ type: 'train', owner: b.owner, unit: unitKind });
              if (b.rally) {
                u.state = 'move';
                u.goalX = b.rally.x; u.goalZ = b.rally.z;
                this.requestPath(u, b.rally.x, b.rally.z);
              }
              b.queue.shift();
            }
          } else {
            this.finishResearch(b, item as { type: 'age' | 'tech'; id: string });
            b.queue.shift();
          }
        }
      }

      /* Town Centre arrows when villagers are garrisoned */
      if (b.kind === 'towncenter' && b.garrison > 0 && b.built) {
        b.attackCd -= dt;
        if (b.attackCd <= 0) {
          const target = this.findBuildingTarget(b, 9);
          if (target) {
            b.attackCd = 1.4;
            this.projectiles.push({
              id: this.nextId++, owner: b.owner, sx: b.x, sz: b.z, tx: target.x, tz: target.z,
              x: b.x, z: b.z, t: 0, speed: 16, dmg: 6 + b.garrison * 3, targetId: target.id
            });
            this.events.push({ type: 'ranged', x: b.x, z: b.z, owner: b.owner });
          }
        }
      }
      void def;
    }
  }

  private findBuildingTarget(b: Building, range: number): Unit | null {
    let best: Unit | null = null;
    let bestD = range * range;
    for (const u of this.units) {
      if (u.owner === b.owner || u.state === 'dead' || u.garrisoned) continue;
      const d = (u.x - b.x) ** 2 + (u.z - b.z) ** 2;
      if (d < bestD) { bestD = d; best = u; }
    }
    return best;
  }

  private finishResearch(b: Building, item: { type: 'age' | 'tech'; id: string }): void {
    const p = this.players[b.owner];
    if (item.type === 'age') {
      p.age = Math.min(3, p.age + 1) as Age;
      p.stats.ageTimes[p.age - 1] = this.time;
      this.events.push({ type: 'age', owner: b.owner, age: p.age });
    } else {
      if (!p.techs.includes(item.id)) p.techs.push(item.id);
      if (item.id === 'loom') {
        for (const u of this.units) if (u.owner === b.owner && u.kind === 'villager') { u.maxHp += 15; u.hp += 15; }
      }
    }
  }

  /* ── projectiles ───────────────────────────────────── */
  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!;
      const dist = Math.hypot(p.tx - p.sx, p.tz - p.sz) || 1;
      p.t += (p.speed / dist) * dt;
      p.x = p.sx + (p.tx - p.sx) * p.t;
      p.z = p.sz + (p.tz - p.sz) * p.t;
      if (p.t >= 1) {
        const target = this.unitMap.get(p.targetId ?? -1) ?? this.buildingMap.get(p.targetId ?? -1);
        if (target && target.hp > 0 && Math.hypot(target.x - p.tx, target.z - p.tz) < 3) {
          const acc = this.rng();
          if (acc < 0.85) this.damage(target, p.dmg, p.owner);
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  /* ── fog ───────────────────────────────────────────── */
  updateFog(): void {
    this.visible.fill(0);
    const reveal = (x: number, z: number, r: number) => {
      const minX = Math.max(0, Math.floor(x - r)), maxX = Math.min(MAP_SIZE - 1, Math.ceil(x + r));
      const minZ = Math.max(0, Math.floor(z - r)), maxZ = Math.min(MAP_SIZE - 1, Math.ceil(z + r));
      for (let tz = minZ; tz <= maxZ; tz++) {
        for (let tx = minX; tx <= maxX; tx++) {
          if ((tx + 0.5 - x) ** 2 + (tz + 0.5 - z) ** 2 > r * r) continue;
          this.visible[tz * MAP_SIZE + tx] = 1;
          this.explored[tz * MAP_SIZE + tx] = 1;
        }
      }
    };
    for (const u of this.units) {
      if (u.owner !== 0 || u.garrisoned || u.state === 'dead') continue;
      reveal(u.x, u.z, u.kind === 'scout' ? 8 : 6.5);
    }
    for (const b of this.buildings) {
      if (b.owner !== 0 || b.hp <= 0) continue;
      reveal(b.x, b.z, Math.max(b.w, b.h) * 0.9 + 3.5);
    }
    this.fogDirty = true;
  }

  /* ── commands ─────────────────────────────────────── */
  command(cmd: Command, owner: Owner): void {
    if (this.over !== null) return;
    const own = (id: number): Unit | null => {
      const u = this.unitMap.get(id);
      return u && u.owner === owner ? u : null;
    };
    switch (cmd.type) {
      case 'move': {
        for (const id of cmd.unitIds) {
          const u = own(id);
          if (!u) continue;
          u.state = 'move';
          u.attackMove = !!cmd.attackMove;
          u.goalX = cmd.x; u.goalZ = cmd.z;
          u.targetId = null; u.targetKind = null;
          this.requestPath(u, cmd.x, cmd.z);
        }
        this.events.push({ type: 'command', owner, kind: cmd.attackMove ? 'attackMove' : 'move' });
        break;
      }
      case 'gather': {
        const node = this.world.nodes.find((n) => n.id === cmd.nodeId);
        const farm = this.buildingMap.get(cmd.nodeId);
        if (!node && !farm) return;
        for (const id of cmd.unitIds) {
          const u = own(id);
          if (!u || !UNIT_DEFS[u.kind].gather) continue;
          u.state = 'gather';
          u.nodeId = cmd.nodeId;
          u.targetKind = farm ? 'building' : 'node';
          u.path = []; u.pathIndex = 0;
          if (u.carryKind && node && NODE_DEFS[node.kind].resource !== u.carryKind) { u.carry = 0; u.carryKind = null; }
        }
        this.events.push({ type: 'command', owner, kind: 'gather' });
        break;
      }
      case 'build': {
        const def = BUILDING_DEFS[cmd.kind];
        if (!def) return;
        const p = this.players[owner];
        if (!canAfford(p.resources, def.cost)) return;
        if (this.players[owner].age < def.age) return;
        if (!canPlaceBuilding(this.world, cmd.tx, cmd.tz, def.w, def.h)) return;
        payCost(p.resources, def.cost);
        const b = this.placeBuilding(owner, cmd.kind, cmd.tx, cmd.tz);
        if (!b) return;
        for (const id of cmd.unitIds) {
          const u = own(id);
          if (!u) continue;
          u.state = 'build';
          u.buildId = b.id;
          u.path = []; u.pathIndex = 0;
        }
        this.events.push({ type: 'command', owner, kind: 'build' });
        break;
      }
      case 'repair': {
        const b = this.buildingMap.get(cmd.buildingId);
        if (!b || b.owner !== owner) return;
        for (const id of cmd.unitIds) {
          const u = own(id);
          if (!u) continue;
          u.state = 'build'; u.buildId = b.id; u.path = []; u.pathIndex = 0;
        }
        break;
      }
      case 'attack': {
        const target = this.unitMap.get(cmd.targetId) ?? this.buildingMap.get(cmd.targetId);
        if (!target) return;
        const targetKind: EntityKind = this.unitMap.has(cmd.targetId) ? 'unit' : 'building';
        for (const id of cmd.unitIds) {
          const u = own(id);
          if (!u) continue;
          u.targetId = cmd.targetId;
          u.targetKind = targetKind;
          u.state = 'attack';
          u.attackMove = false;
          u.path = []; u.pathIndex = 0;
        }
        this.events.push({ type: 'command', owner, kind: 'attack' });
        break;
      }
      case 'train': {
        const b = this.buildingMap.get(cmd.buildingId);
        if (!b || b.owner !== owner || !b.built || b.queue.length >= TRAIN_QUEUE_MAX) return;
        const p = this.players[owner];
        if (cmd.item === 'unit') {
          const kind = cmd.id as UnitKind;
          const def = UNIT_DEFS[kind];
          if (!def || p.age < def.age || !(BUILDING_DEFS[b.kind].trains ?? []).includes(kind)) return;
          if (!canAfford(p.resources, def.cost)) return;
          if (this.popUsed(owner) + this.queuedPop(owner) + def.pop > this.popCap(owner)) return;
          payCost(p.resources, def.cost);
          b.queue.push({ type: 'unit', id: kind, time: def.trainTime, total: def.trainTime });
        } else if (cmd.item === 'age') {
          const nextAge = p.age + 1;
          const ageDef = AGE_DEFS[nextAge - 1];
          if (b.kind !== 'towncenter' || !ageDef || p.age >= 3) return;
          if (!canAfford(p.resources, ageDef.cost)) return;
          if (!this.agePrereq(owner, nextAge)) return;
          payCost(p.resources, ageDef.cost);
          b.queue.push({ type: 'age', id: 'age' + nextAge, time: ageDef.time, total: ageDef.time });
        } else if (cmd.item === 'tech') {
          const tech = TECH_DEFS.find((t) => t.id === cmd.id);
          if (!tech || b.kind !== 'towncenter' || p.techs.includes(tech.id) || p.age < tech.age) return;
          if (!canAfford(p.resources, tech.cost)) return;
          payCost(p.resources, tech.cost);
          b.queue.push({ type: 'tech', id: tech.id, time: tech.time, total: tech.time });
        }
        break;
      }
      case 'cancelTrain': {
        const b = this.buildingMap.get(cmd.buildingId);
        if (!b || b.owner !== owner || !b.queue[cmd.index]) return;
        const item = b.queue[cmd.index]!;
        const p = this.players[owner];
        if (item.type === 'unit') {
          const cost = UNIT_DEFS[item.id as UnitKind].cost;
          for (const k of Object.keys(cost) as ResourceKind[]) p.resources[k] += cost[k] ?? 0;
        } else if (item.type === 'age') {
          const ageDef = AGE_DEFS[Number(item.id.slice(3)) - 1];
          if (ageDef) for (const k of Object.keys(ageDef.cost) as ResourceKind[]) p.resources[k] += ageDef.cost[k] ?? 0;
        } else {
          const tech = TECH_DEFS.find((t) => t.id === item.id);
          if (tech) for (const k of Object.keys(tech.cost) as ResourceKind[]) p.resources[k] += tech.cost[k] ?? 0;
        }
        b.queue.splice(cmd.index, 1);
        break;
      }
      case 'rally': {
        const b = this.buildingMap.get(cmd.buildingId);
        if (b && b.owner === owner) b.rally = { x: cmd.x, z: cmd.z };
        break;
      }
      case 'stance': {
        for (const id of cmd.unitIds) { const u = own(id); if (u) u.stance = cmd.stance; }
        break;
      }
      case 'garrison': {
        const b = this.buildingMap.get(cmd.buildingId);
        if (!b || b.owner !== owner || b.kind !== 'towncenter') return;
        for (const id of cmd.unitIds) {
          const u = own(id);
          if (!u || u.kind !== 'villager') continue;
          if (Math.hypot(u.x - b.x, u.z - b.z) > 5) continue;
          u.garrisoned = true;
          u.state = 'idle';
          b.garrison++;
        }
        break;
      }
      case 'ungarrison': {
        const b = this.buildingMap.get(cmd.buildingId);
        if (!b || b.owner !== owner) return;
        let i = 0;
        for (const u of this.units) {
          if (u.garrisoned && u.owner === owner) {
            u.garrisoned = false;
            u.x = b.x + Math.cos(i * 1.4) * (b.w / 2 + 1);
            u.z = b.z + b.h / 2 + 0.8 + Math.sin(i * 1.4) * 0.6;
            i++;
          }
        }
        b.garrison = 0;
        break;
      }
      case 'stop': {
        for (const id of cmd.unitIds) {
          const u = own(id);
          if (!u) continue;
          u.state = 'idle'; u.path = []; u.pathIndex = 0; u.targetId = null; u.targetKind = null;
        }
        break;
      }
    }
  }

  agePrereq(owner: Owner, nextAge: number): boolean {
    if (nextAge === 2) {
      return this.buildings.filter((b) => b.owner === owner && b.built && b.kind !== 'towncenter').length >= 2;
    }
    if (nextAge === 3) {
      return this.buildings.some((b) => b.owner === owner && b.built && b.kind === 'barracks') &&
        this.buildings.some((b) => b.owner === owner && b.built && b.kind === 'archery');
    }
    return false;
  }

  surrender(owner: Owner): void {
    if (this.over !== null) return;
    this.over = this.enemyOf(owner);
    this.events.push({ type: 'victory', owner: this.over });
  }

  private checkEnd(): void {
    if (this.over !== null) return;
    for (const owner of [0, 1] as Owner[]) {
      const tc = this.buildings.some((b) => b.owner === owner && b.kind === 'towncenter' && b.hp > 0);
      const units = this.units.some((u) => u.owner === owner && u.state !== 'dead');
      if (!tc && !units) {
        this.over = this.enemyOf(owner);
        this.events.push({ type: 'victory', owner: this.over });
        return;
      }
    }
  }

  /* ── persistence ──────────────────────────────────── */
  serialize(): SerializedSim {
    return {
      v: 1,
      seed: this.seed,
      time: this.time,
      nextId: this.nextId,
      players: JSON.parse(JSON.stringify(this.players)) as PlayerState[],
      units: JSON.parse(JSON.stringify(this.units)) as Unit[],
      buildings: JSON.parse(JSON.stringify(this.buildings)) as Building[],
      nodes: this.world.nodes.map((n) => ({ id: n.id, amount: n.amount, dead: n.dead })),
      explored: Array.from(this.explored)
    };
  }

  static deserialize(data: SerializedSim, path: PathService): Sim {
    const sim = new Sim({ path, seed: data.seed, spawnBase: false });
    sim.time = data.time;
    sim.nextId = data.nextId;
    sim.players[0] = data.players[0] ?? makePlayer(0);
    sim.players[1] = data.players[1] ?? makePlayer(1);
    for (const saved of data.nodes) {
      const node = sim.world.nodes.find((n) => n.id === saved.id);
      if (!node) continue;
      node.amount = saved.amount;
      if (saved.dead || saved.amount <= 0) {
        node.dead = true;
        const idx = node.tz * sim.world.size + node.tx;
        sim.world.nodeAt[idx] = -1;
        if (sim.world.buildingAt[idx] === -1) sim.world.blocked[idx] = 0;
      }
    }
    for (const b of data.buildings) {
      sim.buildings.push(b);
      sim.buildingMap.set(b.id, b);
      occupy(sim.world, b.tx, b.tz, b.w, b.h, b.id);
    }
    for (const u of data.units) {
      sim.units.push(u);
      sim.unitMap.set(u.id, u);
    }
    if (Array.isArray(data.explored) && data.explored.length === sim.explored.length) {
      for (let i = 0; i < data.explored.length; i++) sim.explored[i] = data.explored[i] ? 1 : 0;
    }
    sim.path.setGrid(sim.world.blocked, sim.world.size);
    sim.updateFog();
    return sim;
  }
}
