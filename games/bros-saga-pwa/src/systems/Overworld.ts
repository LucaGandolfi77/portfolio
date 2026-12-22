import { AREA_BY_ID, generateArea, type AreaData } from '../data/areas';
import { ENEMY_BY_ID } from '../data/enemies';
import { ITEM_BY_ID } from '../data/items';
import { TILE, VIEW_H, VIEW_W, WALK_SPEED } from '../game/constants';
import { QUESTS } from '../data/quests';

export interface WorldInput {
  left: boolean; right: boolean; up: boolean; down: boolean;
  a: boolean; b: boolean; swap: boolean; menu: boolean; power: boolean;
}

const NOOP = () => {};

export interface RoamingEnemy { kind: string; x: number; y: number; homeX: number; homeY: number; phase: number }

export interface WorldCallbacks {
  onEncounter: (kind: string, preemptive: boolean, preemptiveKind: 'none' | 'jump' | 'hammer') => void;
  onExit: (to: string, dir: 'left' | 'right') => void;
  onChest: (item: string, key: string) => void;
  onCache: (coins: number, key: string) => void;
  onSound: (name: string) => void;
  onDialogue: (text: string) => void;
  onNpc: (questId: string) => void;
  /** Picked up a hidden Clockstar cog (index, "x,y" key, collected count, total in area). */
  onCog?: (index: number, key: string, count: number, total: number) => void;
  /** Released the area's twin lock (spring socket A then hammer socket B within the time window). */
  onCoop?: (key: string) => void;
  /** Talked to the Cobble Town shopkeeper. */
  onShop?: () => void;
  isBossDefeated: (bossId: string) => boolean;
  /** Previously opened chest/cache/cog/coop keys for an area. */
  getProgress?: (areaId: string) => {
    chests: string[];
    caches: string[];
    cogs?: string[];
    coopLocks?: string[];
  };
}

const CHEST_ITEMS = ['mushroom', 'pepper', 'oneup', 'winding'];
export const COG_COIN_REWARD = 5;
export const COG_AREA_BONUS = 25;
export const COOP_LOCK_REWARD = 15;
export const COOP_LOCK_WINDOW = 5;

export class Overworld {
  data!: AreaData;
  areaId = 'plains';
  leader: 'nib' | 'tock' = 'nib';
  x = 0;
  y = 0;
  trail: { x: number; y: number }[] = [];
  enemies: RoamingEnemy[] = [];
  npc: { x: number; y: number; questId: string } | null = null;
  shop: { x: number; y: number } | null = null;
  coopPrimed = false;
  coopTimer = 0;
  time = 0;
  actionFlash = 0;
  moving = false;
  powers: string[] = [];
  facing = 1;
  airTimer = 0;
  dashTimer = 0;
  shieldTimer = 0;
  private doubleUsed = false;
  private prevA = false;
  private prevB = false;
  private prevSwap = false;
  private prevPower = false;
  private actionWindow = 0;
  private lastActionKind: 'jump' | 'hammer' = 'jump';
  private sealMessageCooldown = 0;
  private encounterGrace = 0;
  private encounterTarget: RoamingEnemy | null = null;

  /** True when the exit is guarded by a boss that is still undefeated. */
  exitLocked(exit: AreaData['exits'][number]): boolean {
    return !!exit.requiresBoss && !this.cb.isBossDefeated(exit.requiresBoss);
  }

  /** Short post-battle window in which roaming enemies cannot trigger a new encounter. */
  startGrace(seconds = 1.6) {
    this.encounterGrace = Math.max(this.encounterGrace, seconds);
    this.encounterTarget = null;
  }

  /** Removes the roaming enemy that started the battle just won. */
  clearDefeatedEnemy() {
    if (!this.encounterTarget) return;
    const idx = this.enemies.indexOf(this.encounterTarget);
    if (idx >= 0) this.enemies.splice(idx, 1);
    this.encounterTarget = null;
  }

  private leaderName(): string {
    return this.leader === 'nib' ? 'Nib' : 'Tock';
  }

  constructor(private cb: WorldCallbacks) {
    this.load('plains');
  }

  load(areaId: string, fromDir?: 'left' | 'right') {
    const def = AREA_BY_ID[areaId] ?? AREA_BY_ID.plains;
    this.areaId = def.id;
    this.data = generateArea(def);
    const saved = this.cb.getProgress?.(def.id);
    if (saved) {
      for (const c of this.data.chests) if (saved.chests.includes(`${c.x},${c.y}`)) c.opened = true;
      for (const c of this.data.caches) if (saved.caches.includes(`${c.x},${c.y}`)) c.opened = true;
      for (const c of this.data.collectibles) if (saved.cogs?.includes(`${c.x},${c.y}`)) c.collected = true;
      if (saved.coopLocks?.includes(`${this.data.coopLock.x},${this.data.coopLock.y}`)) this.data.coopLock.unlocked = true;
    }
    this.x = (fromDir === 'right' ? this.data.width - 3 : fromDir === 'left' ? 3 : this.data.spawn.x) * TILE + TILE / 2;
    this.y = this.data.spawn.y * TILE + TILE / 2;
    this.trail = [];
    this.enemies = this.data.enemySpawns.map((s, i) => ({
      kind: s.kind, x: s.x * TILE + 8, y: s.y * TILE + 8,
      homeX: s.x * TILE + 8, homeY: s.y * TILE + 8, phase: i * 1.7
    }));
    if (def.boss && !this.cb.isBossDefeated(def.boss)) {
      const bx = (this.data.width - 6) * TILE + 8;
      const by = this.data.spawn.y * TILE + 8;
      this.enemies.push({ kind: def.boss, x: bx, y: by, homeX: bx, homeY: by, phase: 0.5 });
    }
    const quest = QUESTS.find((q) => q.areaId === def.id);
    this.npc = quest ? { x: (this.data.spawn.x + 3) * TILE + 8, y: this.data.spawn.y * TILE + 8, questId: quest.id } : null;
    this.shop = null;
    if (def.id === 'town') {
      // Stall along the cleared central corridor, clear of chests/caches and the quest NPC.
      const candidates: [number, number][] = [[5, -1], [6, -1], [7, -1], [4, -1], [5, 0], [6, 0], [8, -1], [5, -2]];
      for (const [dx, dy] of candidates) {
        const tx = this.data.spawn.x + dx;
        const ty = this.data.spawn.y + dy;
        if (ty <= 0 || ty >= this.data.height - 1 || tx <= 0 || tx >= this.data.width - 1) continue;
        if (this.data.tiles[ty][tx] !== '.') continue;
        if (this.data.caches.some((c) => c.x === tx && c.y === ty)) continue;
        if (this.data.collectibles.some((c) => c.x === tx && c.y === ty)) continue;
        if (this.data.coopLock.x === tx && this.data.coopLock.y === ty) continue;
        this.shop = { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
        break;
      }
      if (!this.shop) {
        for (let dy = -2; dy <= 2 && !this.shop; dy++) {
          for (let dx = 1; dx <= 10 && !this.shop; dx++) {
            const tx = this.data.spawn.x + dx;
            const ty = this.data.spawn.y + dy;
            if (ty <= 0 || ty >= this.data.height - 1 || tx <= 0 || tx >= this.data.width - 1) continue;
            if (this.data.tiles[ty][tx] !== '.') continue;
            if (this.data.caches.some((c) => c.x === tx && c.y === ty)) continue;
            if (this.data.collectibles.some((c) => c.x === tx && c.y === ty)) continue;
            if (this.data.coopLock.x === tx && this.data.coopLock.y === ty) continue;
            this.shop = { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
          }
        }
      }
    }
    this.actionFlash = 0;
    this.moving = false;
    this.airTimer = 0;
    this.dashTimer = 0;
    this.shieldTimer = 0;
    this.doubleUsed = false;
    this.facing = 1;
    this.sealMessageCooldown = 0;
    this.encounterGrace = 0;
    this.encounterTarget = null;
    this.coopPrimed = false;
    this.coopTimer = 0;
  }

  get camera() {
    const x = Math.max(0, Math.min(this.data.width * TILE - VIEW_W, this.x - VIEW_W / 2));
    const y = Math.max(0, Math.min(this.data.height * TILE - VIEW_H, this.y - VIEW_H / 2));
    return { x: Math.round(x), y: Math.round(y) };
  }

  get follower() {
    return this.trail[Math.min(this.trail.length - 1, 18)] ?? { x: this.x - 18, y: this.y };
  }

  private solid(tx: number, ty: number): boolean {
    if (ty < 0 || ty >= this.data.height || tx < 0 || tx >= this.data.width) return true;
    return this.data.tiles[ty][tx] === '#';
  }

  private blocked(x: number, y: number): boolean {
    if (this.airTimer > 0) return false;
    const r = 5;
    return this.solid(Math.floor((x - r) / TILE), Math.floor((y - r) / TILE))
      || this.solid(Math.floor((x + r) / TILE), Math.floor((y - r) / TILE))
      || this.solid(Math.floor((x - r) / TILE), Math.floor((y + r) / TILE))
      || this.solid(Math.floor((x + r) / TILE), Math.floor((y + r) / TILE));
  }

  private prevX = 0;
  private prevY = 0;
  private prevEnemies: number[] = [];
  /** Remember the state before a fixed step, for render interpolation. */
  snapshot() {
    this.prevX = this.x; this.prevY = this.y;
    const pe = this.prevEnemies;
    pe.length = this.enemies.length * 2;
    for (let i = 0; i < this.enemies.length; i++) { pe[i * 2] = this.enemies[i].x; pe[i * 2 + 1] = this.enemies[i].y; }
  }
  /**
   * Temporarily moves the leader and roaming enemies to the interpolated
   * position between the last two steps; call the returned function after
   * drawing to restore the exact simulation state.
   */
  interpolate(alpha: number): () => void {
    const big = Math.abs(this.x - this.prevX) + Math.abs(this.y - this.prevY) > 24;
    if (alpha >= 1 || big || this.prevEnemies.length !== this.enemies.length * 2) return NOOP;
    const sx = this.x, sy = this.y;
    this.x = this.prevX + (sx - this.prevX) * alpha;
    this.y = this.prevY + (sy - this.prevY) * alpha;
    const saved = this.savedEnemies; saved.length = this.enemies.length * 2;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      saved[i * 2] = e.x; saved[i * 2 + 1] = e.y;
      e.x = this.prevEnemies[i * 2] + (e.x - this.prevEnemies[i * 2]) * alpha;
      e.y = this.prevEnemies[i * 2 + 1] + (e.y - this.prevEnemies[i * 2 + 1]) * alpha;
    }
    this.restoreX = sx; this.restoreY = sy;
    return this.restoreFn;
  }
  private savedEnemies: number[] = [];
  private restoreX = 0;
  private restoreY = 0;
  private readonly restoreFn = () => {
    this.x = this.restoreX; this.y = this.restoreY;
    for (let i = 0; i < this.enemies.length; i++) { this.enemies[i].x = this.savedEnemies[i * 2]; this.enemies[i].y = this.savedEnemies[i * 2 + 1]; }
  };

  update(dt: number, input: WorldInput) {
    this.time += dt;
    this.actionFlash = Math.max(0, this.actionFlash - dt * 3);
    this.actionWindow = Math.max(0, this.actionWindow - dt);
    this.sealMessageCooldown = Math.max(0, this.sealMessageCooldown - dt);
    this.encounterGrace = Math.max(0, this.encounterGrace - dt);
    if (this.coopPrimed) {
      this.coopTimer = Math.max(0, this.coopTimer - dt);
      if (this.coopTimer <= 0) {
        this.coopPrimed = false;
        if (!this.data.coopLock.unlocked) {
          this.cb.onDialogue('The spring socket sprang back! Press A then B within 5 seconds.');
          this.cb.onSound('miss');
        }
      }
    }

    if (input.swap && !this.prevSwap) {
      this.leader = this.leader === 'nib' ? 'tock' : 'nib';
      this.cb.onSound('select');
      this.cb.onDialogue(`${this.leaderName()} takes the lead!`);
    }
    this.prevSwap = input.swap;

    this.airTimer = Math.max(0, this.airTimer - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.shieldTimer = Math.max(0, this.shieldTimer - dt);

    const powerPress = input.power && !this.prevPower;
    this.prevPower = input.power;
    if (powerPress) this.usePower(input);

    const aPress = input.a && !this.prevA;
    const bPress = input.b && !this.prevB;
    this.prevA = input.a;
    this.prevB = input.b;

    if (aPress || bPress) {
      this.actionFlash = 1;
      this.actionWindow = 0.25;
      this.lastActionKind = bPress ? 'hammer' : 'jump';
      if (aPress) { this.airTimer = 0.42; this.doubleUsed = false; }
      this.cb.onSound(aPress ? 'jump' : 'hammer');
      const tx = Math.floor(this.x / TILE), ty = Math.floor(this.y / TILE);
      const chest = this.data.chests.find((c) => !c.opened && Math.abs(c.x - tx) <= 1 && Math.abs(c.y - ty) <= 1);
      if (chest && aPress) {
        chest.opened = true;
        const item = CHEST_ITEMS[(tx + ty) % CHEST_ITEMS.length];
        this.cb.onChest(item, `${chest.x},${chest.y}`);
        this.cb.onDialogue(`Found a ${ITEM_BY_ID[item]?.name ?? item.toUpperCase()}!`);
        this.cb.onSound('coin');
      }
      const cache = this.data.caches.find((c) => !c.opened && Math.abs(c.x - tx) <= 1 && Math.abs(c.y - ty) <= 1);
      if (cache && bPress) {
        cache.opened = true;
        this.cb.onCache(5 + ((cache.x * 3 + cache.y * 5) % 5), `${cache.x},${cache.y}`);
      }
      const lock = this.data.coopLock;
      const nearLock = !lock.unlocked
        && Math.hypot(lock.x * TILE + TILE / 2 - this.x, lock.y * TILE + TILE / 2 - this.y) < 22;
      if (nearLock && aPress) {
        this.coopPrimed = true;
        this.coopTimer = COOP_LOCK_WINDOW;
        this.cb.onSound('select');
        this.cb.onDialogue('Spring socket latched! Swing the hammer socket with B within 5 seconds!');
        return;
      }
      if (nearLock && bPress) {
        if (this.coopPrimed && this.coopTimer > 0) {
          lock.unlocked = true;
          this.coopPrimed = false;
          this.coopTimer = 0;
          this.cb.onSound('select');
          this.cb.onCoop?.(`${lock.x},${lock.y}`);
        } else {
          this.cb.onSound('miss');
          this.cb.onDialogue('The hammer socket needs the spring socket first — press A, then B!');
        }
        return;
      }
      if (this.npc && aPress && Math.hypot(this.npc.x - this.x, this.npc.y - this.y) < 22) {
        this.cb.onNpc(this.npc.questId);
        return;
      }
      if (this.shop && aPress && Math.hypot(this.shop.x - this.x, this.shop.y - this.y) < 22) {
        this.cb.onShop?.();
        return;
      }
    }

    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }
    const prevX = this.x, prevY = this.y;
    const nx = this.x + dx * WALK_SPEED * dt + (this.dashTimer > 0 ? this.facing * 150 * dt : 0);
    const ny = this.y + dy * WALK_SPEED * dt;
    if (!this.blocked(nx, this.y)) this.x = nx;
    if (!this.blocked(this.x, ny)) this.y = ny;
    this.moving = Math.abs(this.x - prevX) + Math.abs(this.y - prevY) > 0.01;

    this.trail.unshift({ x: this.x, y: this.y });
    if (this.trail.length > 24) this.trail.pop();

    const cog = this.data.collectibles.find(
      (c) => !c.collected && Math.hypot(c.x * TILE + TILE / 2 - this.x, c.y * TILE + TILE / 2 - this.y) < 9
    );
    if (cog) {
      cog.collected = true;
      const index = this.data.collectibles.indexOf(cog);
      const count = this.data.collectibles.filter((c) => c.collected).length;
      this.cb.onCog?.(index, `${cog.x},${cog.y}`, count, this.data.collectibles.length);
    }

    for (const e of this.enemies) {
      e.x = e.homeX + Math.sin(this.time * 0.8 + e.phase) * 22;
      e.y = e.homeY + Math.cos(this.time * 0.6 + e.phase) * 14;
      if (this.encounterGrace > 0) continue;
      if (Math.hypot(e.x - this.x, e.y - this.y) < 13) {
        const preemptive = this.actionWindow > 0 || this.shieldTimer > 0;
        const preemptiveKind = this.shieldTimer > 0 ? 'hammer' : this.lastActionKind;
        this.encounterTarget = e;
        this.cb.onEncounter(e.kind, preemptive, preemptive ? preemptiveKind : 'none');
        return;
      }
    }

    const tx = Math.floor(this.x / TILE), ty = Math.floor(this.y / TILE);
    const door = this.data.exits.find((ex) => ex.x === tx && ex.y === ty);
    if (door) {
      if (this.exitLocked(door)) {
        if (this.sealMessageCooldown <= 0) {
          this.sealMessageCooldown = 2.5;
          this.cb.onDialogue(`The way is sealed! Defeat ${this.enemyName(door.requiresBoss!)} to break the seal.`);
          this.cb.onSound('miss');
        }
      } else {
        this.cb.onExit(door.to, door.dir);
      }
    }
  }

  private usePower(input: WorldInput) {
    const has = (id: string) => this.powers.includes(id);
    if (this.airTimer > 0 && !this.doubleUsed && has('double_jump')) {
      this.airTimer += 0.5;
      this.doubleUsed = true;
      this.cb.onDialogue(`${this.leaderName()}'s Spring Jump!`);
    } else if (this.airTimer > 0 && input.down && has('ground_pound')) {
      this.airTimer = 0;
      this.actionWindow = 0.35;
      this.cb.onDialogue('Anvil Drop!');
    } else if (this.airTimer > 0 && has('hover_spin')) {
      this.airTimer = 1.2;
      this.cb.onDialogue('Coil Glide!');
    } else if (this.airTimer <= 0 && (has('fire_dash') || has('thunder_dash'))) {
      this.dashTimer = 0.22;
      const fire = has('fire_dash') && (this.leader === 'nib' || !has('thunder_dash'));
      this.cb.onDialogue(fire ? 'Forge Dash!' : 'Volt Dash!');
    } else if (has('bro_shield')) {
      this.shieldTimer = 3;
      this.cb.onDialogue('Link Guard ready!');
    }
    this.cb.onSound('jump');
  }

  isOpen(tile: string): boolean { return tile !== '#'; }
  enemyName(kind: string) { return ENEMY_BY_ID[kind]?.name ?? kind; }
}
