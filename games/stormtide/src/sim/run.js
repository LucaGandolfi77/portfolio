/* The run simulation: pure data, fixed step, seeded, no DOM and no three.js.
   Pools are struct-of-arrays with swap-remove, so nothing is allocated per frame. */
import { createRng } from './rng.js';
import { createGrid } from './grid.js';
import { ENEMIES, ENEMY_TYPES, ISLANDS } from '../data/islands.js';
import { WEAPONS, RELICS, EVOLUTIONS, MAX_WEAPONS, MAX_RELICS, RELIC_MAX, FILLERS } from '../data/gear.js';
import { crewById, ULTS } from '../data/crew.js';
import { initAbilities, castAbility, updateAbilities, buffSum, ghosted } from './abilities.js';

export const STEP = 1 / 60;
export const CAP = { enemies: 640, shots: 400, gems: 700, fx: 320, zones: 96, allies: 16, hazards: 220, marks: 24 };
export const FX = { pop: 0, hit: 1, blast: 2, slam: 3, levelup: 4, hurt: 5, quake: 6, evolve: 7, shoot: 8, bolt: 9, ult: 10, heal: 11, warn: 12, cast: 13 };
export const SHOT = { ball: 0, storm: 1, cannon: 2, crescent: 3, pan: 4, harpoon: 5 };
export const ZONE = { ink: 0, fire: 1, puddle: 2, mine: 3 };
export const ALLY = { turret: 0, phantom: 1 };
export const TYPE_INDEX = Object.fromEntries(ENEMY_TYPES.map((t, i) => [t, i]));
const DEFS = ENEMY_TYPES.map(t => ENEMIES[t]);
const PLAYER_R = 0.45;
const TAU = Math.PI * 2;

export function xpForLevel(level) {
  if (level < 10) return 5 + (level - 1) * 4;
  if (level < 25) return 41 + (level - 10) * 7;
  return 146 + (level - 25) * 10;
}

const f32 = n => new Float32Array(n);

export function createRun({ seed = 1, crew = 'marla', island = 'shoals', duration = 300, maxEnemies = 400, upgrades = {} } = {}) {
  const c = crewById(crew);
  const E = CAP.enemies, S = CAP.shots, G = CAP.gems, F = CAP.fx;
  const s = {
    rng: createRng(seed), crew: c, island: ISLANDS[island] || ISLANDS.shoals,
    duration, maxEnemies, spawnRadius: 17,
    /* permanent ship upgrades, as stat bonuses; tally counts defeats per enemy type */
    bonus: upgrades, tally: new Uint32Array(ENEMY_TYPES.length),
    t: 0, over: false, won: false, offer: null, pendingLevels: 0,
    still: 0, puddleCd: 0, ult: null,
    /* time stretch for longer voyages; boss is {type, hp, maxHp} while one is alive */
    pace: duration / 300, bossSpawned: false, boss: null, minds: new Map(),
    hazards: { n: 0, x: f32(CAP.hazards), y: f32(CAP.hazards), vx: f32(CAP.hazards), vy: f32(CAP.hazards), life: f32(CAP.hazards), damage: f32(CAP.hazards) },
    marks: { n: 0, x: f32(CAP.marks), y: f32(CAP.marks), r: f32(CAP.marks), t: f32(CAP.marks), delay: f32(CAP.marks), damage: f32(CAP.marks) },
    spawnAcc: 0, eventIdx: 0, nextUid: 1,
    stats: { ...c.stats, maxHp: c.stats.hp },
    player: {
      x: 0, y: 0, fx: 0, fy: 1, moving: false, hp: c.stats.hp, maxHp: c.stats.hp,
      level: 1, xp: 0, xpNext: xpForLevel(1), hurt: 0, kills: 0, gold: 0,
      ult: 0, ultMax: ULTS[c.ult].cost, ultFlash: 0, damage: 0,
    },
    weapons: [], relics: [],
    enemies: {
      n: 0, x: f32(E), y: f32(E), kx: f32(E), ky: f32(E), hp: f32(E), maxHp: f32(E),
      slow: f32(E), slowK: f32(E), stun: f32(E), flash: f32(E), phase: f32(E),
      type: new Uint8Array(E), dead: new Uint8Array(E), uid: new Int32Array(E),
      hitT: f32(E * MAX_WEAPONS),
    },
    shots: {
      n: 0, x: f32(S), y: f32(S), vx: f32(S), vy: f32(S), z: f32(S), tx: f32(S), ty: f32(S),
      life: f32(S), age: f32(S), dur: f32(S), damage: f32(S), radius: f32(S),
      pierce: new Int16Array(S), kind: new Uint8Array(S), last: new Int32Array(S), slot: new Uint8Array(S),
    },
    zones: {
      n: 0, x: f32(CAP.zones), y: f32(CAP.zones), r: f32(CAP.zones), life: f32(CAP.zones), tick: f32(CAP.zones),
      damage: f32(CAP.zones), slow: f32(CAP.zones), kind: new Uint8Array(CAP.zones),
    },
    allies: {
      n: 0, x: f32(CAP.allies), y: f32(CAP.allies), life: f32(CAP.allies), cd: f32(CAP.allies), rate: f32(CAP.allies),
      damage: f32(CAP.allies), face: f32(CAP.allies), kind: new Uint8Array(CAP.allies),
    },
    gems: { n: 0, x: f32(G), y: f32(G), v: new Uint16Array(G), pull: new Uint8Array(G) },
    fx: { n: 0, type: new Uint8Array(F), x: f32(F), y: f32(F), a: f32(F), x2: f32(F), y2: f32(F) },
    grid: createGrid(E),
    buf: new Int32Array(768),
  };
  addWeapon(s, c.weapon);
  recalc(s);
  initAbilities(s);
  return s;
}

/* ---------- helpers ---------- */

function emit(s, type, x, y, a = 0, x2 = 0, y2 = 0) {
  const f = s.fx;
  if (f.n >= CAP.fx) return;
  const i = f.n++;
  f.type[i] = type; f.x[i] = x; f.y[i] = y; f.a[i] = a; f.x2[i] = x2; f.y2[i] = y2;
}

export function recalc(s) {
  const b = s.crew.stats, st = s.stats, p = s.player;
  const mul = { maxHp: 1, speed: 1, magnet: 1, might: 1, area: 1, cooldown: 1, duration: 1, greed: 1 };
  let armor = b.armor, regen = b.regen;
  for (const r of s.relics) {
    const def = RELICS[r.id];
    if (def.stat === 'armor') armor += def.per * r.level;
    else if (def.stat === 'regen') regen += def.per * r.level;
    else mul[def.stat] += def.per * r.level;
  }
  for (const [stat, v] of Object.entries(s.bonus)) {
    if (stat === 'armor') armor += v;
    else if (stat === 'regen') regen += v;
    else mul[stat] += v;
  }
  if (s.crew.passive === 'hpPerLevel') mul.maxHp += 0.03 * (p.level - 1);
  const maxHp = Math.round(b.hp * mul.maxHp);
  if (maxHp > p.maxHp) p.hp += maxHp - p.maxHp;
  p.maxHp = maxHp;
  p.hp = Math.min(p.hp, maxHp);
  st.maxHp = maxHp;
  st.speed = b.speed * mul.speed;
  st.magnet = b.magnet * mul.magnet;
  st.might = b.might * mul.might;
  st.area = b.area * mul.area;
  st.cooldown = b.cooldown * Math.max(0.45, mul.cooldown);
  st.armor = armor;
  st.amount = b.amount;
  st.regen = regen;
  st.duration = mul.duration;
  st.greed = mul.greed;
}

function addWeapon(s, id) {
  s.weapons.push({ id, level: 1, t: 0.4, slot: s.weapons.length, angle: 0, quakeT: 2, pts: f32(8), count: 0, radius: 0 });
}

export const weaponMax = id => WEAPONS[id].levels.length;
const wstat = w => WEAPONS[w.id].levels[w.level - 1];

function spawnEnemy(s, type, x, y) {
  const e = s.enemies;
  if (e.n >= CAP.enemies) return -1;
  const i = e.n++;
  const def = DEFS[type];
  const tt = s.t / s.pace;
  const scale = def.boss ? (s.pace > 1.5 ? 2.2 : 1) : 1 + tt / 85 + (tt / 150) ** 2;
  const tuneHp = s.island.tune?.hp ?? 1;
  e.x[i] = x; e.y[i] = y; e.kx[i] = 0; e.ky[i] = 0;
  e.hp[i] = e.maxHp[i] = def.hp * scale * tuneHp;
  e.slow[i] = 0; e.slowK[i] = 0; e.stun[i] = 0; e.flash[i] = 0;
  e.phase[i] = s.rng.next() * TAU;
  e.type[i] = type; e.dead[i] = 0; e.uid[i] = s.nextUid++;
  for (let k = 0; k < MAX_WEAPONS; k++) e.hitT[i * MAX_WEAPONS + k] = 0;
  return i;
}

function ringPoint(s, angle, extra = 0) {
  const r = s.spawnRadius + extra;
  return [s.player.x + Math.cos(angle) * r, s.player.y + Math.sin(angle) * r];
}

function spawnWaves(s, dt) {
  const isl = s.island;
  let wave = isl.waves[0];
  for (const w of isl.waves) if (s.t >= w.from * s.pace) wave = w;
  const p = s.player;
  s.spawnAcc += wave.rate * (s.island.tune?.rate ?? 1) * dt * (s.bossSpawned ? 0.15 : 1);
  let alive = s.enemies.n;
  while (s.spawnAcc >= 1) {
    s.spawnAcc -= 1;
    if (alive >= s.maxEnemies) continue;
    const type = TYPE_INDEX[weighted(s, wave.mix)];
    /* half of the spawns come from where the player is heading */
    const a = p.moving && s.rng.next() < 0.5 ? Math.atan2(p.fy, p.fx) + s.rng.range(-0.9, 0.9) : s.rng.next() * TAU;
    const [x, y] = ringPoint(s, a, s.rng.next() * 3);
    if (spawnEnemy(s, type, x, y) >= 0) alive++;
  }
  while (s.eventIdx < isl.events.length && s.t >= isl.events[s.eventIdx].at * s.pace) {
    const ev = isl.events[s.eventIdx++];
    const type = TYPE_INDEX[ev.type];
    const base = s.rng.next() * TAU;
    for (let k = 0; k < ev.count; k++) {
      const a = ev.kind === 'ring' ? base + (k / ev.count) * TAU : base + k * 2.1;
      const [x, y] = ringPoint(s, a, ev.kind === 'ring' ? 0 : 2);
      const i = spawnEnemy(s, type, x, y);
      if (ev.kind === 'mini' && i >= 0) {
        s.enemies.hp[i] = s.enemies.maxHp[i] = s.enemies.hp[i] * 4;
        s.minds.set(s.enemies.uid[i], newMind(['ring', 'charge']));
        emit(s, FX.warn, x, y, 0);
      }
    }
  }
  if (!s.bossSpawned && s.t >= s.duration) {
    s.bossSpawned = true;
    const type = TYPE_INDEX[isl.boss];
    /* make room if the island is packed */
    if (s.enemies.n >= CAP.enemies) s.enemies.n--;
    const [x, y] = ringPoint(s, Math.atan2(p.fy, p.fx), -4);
    const i = spawnEnemy(s, type, x, y);
    s.boss = { type: isl.boss, uid: s.enemies.uid[i], hp: s.enemies.hp[i], maxHp: s.enemies.hp[i] };
    s.minds.set(s.enemies.uid[i], newMind(DEFS[type].moves));
    emit(s, FX.warn, x, y, 1);
  }
}

function weighted(s, mix) {
  let total = 0;
  for (const k in mix) total += mix[k];
  let r = s.rng.next() * total;
  for (const k in mix) { r -= mix[k]; if (r <= 0) return k; }
  return Object.keys(mix)[0];
}

export function hitEnemy(s, i, base, kx = 0, ky = 0) {
  const e = s.enemies;
  if (e.dead[i]) return;
  let dmg = base * s.stats.might * (1 + buffSum(s, 'might'));
  const critChance = 0.05 + (s.crew.passive === 'stillCrit' ? (s.still > 0.4 ? 0.35 : 0.12) : 0);
  const crit = s.rng.next() < critChance;
  if (crit) dmg *= 2;
  if (crit && s.crew.passive === 'critPuddles' && s.puddleCd <= 0) {
    s.puddleCd = 0.35;
    addZone(s, ZONE.puddle, e.x[i], e.y[i], 1.2, 2.5, 4, 0.45);
  }
  e.hp[i] -= dmg;
  e.flash[i] = 0.12;
  const m = DEFS[e.type[i]].mass;
  e.kx[i] += kx / m; e.ky[i] += ky / m;
  s.player.damage += dmg;
  emit(s, FX.hit, e.x[i], e.y[i], dmg);
  if (e.hp[i] <= 0) killEnemy(s, i);
}

function killEnemy(s, i) {
  const e = s.enemies, p = s.player, def = DEFS[e.type[i]];
  e.dead[i] = 1;
  p.kills++;
  s.tally[e.type[i]]++;
  p.ult = Math.min(p.ultMax, p.ult + (def.elite ? 6 : 1));
  s.minds.delete(e.uid[i]);
  if (def.boss) {
    s.boss = null;
    s.over = true; s.won = true;
    p.gold += Math.round(40 * s.stats.greed);
    emit(s, FX.slam, e.x[i], e.y[i], 7);
  }
  dropGem(s, e.x[i], e.y[i], def.xp);
  if (def.elite && !def.boss) p.gold += Math.round(10 * s.stats.greed);
  else if (!def.boss && s.rng.next() < 0.04 * s.stats.greed) p.gold += 1;
  if (s.crew.passive === 'lifesteal') p.hp = Math.min(p.maxHp, p.hp + 0.25);
  if (s.crew.passive === 'stew' && s.rng.next() < 0.015) dropGem(s, e.x[i] + 0.3, e.y[i], 0);
  emit(s, FX.pop, e.x[i], e.y[i], e.type[i]);
  if (def.splits) {
    const t = TYPE_INDEX[def.splits];
    for (let k = 0; k < 2; k++) {
      const j = spawnEnemy(s, t, e.x[i] + (k ? 0.35 : -0.35), e.y[i]);
      if (j >= 0) e.hp[j] = e.maxHp[j] = DEFS[t].hp;
    }
  }
}

function dropGem(s, x, y, v) {
  const g = s.gems;
  if (g.n >= CAP.gems) {
    const j = s.rng.int(g.n);
    if (v && g.v[j]) g.v[j] += v;
    return;
  }
  const i = g.n++;
  g.x[i] = x; g.y[i] = y; g.v[i] = v; g.pull[i] = 0;
}

function spawnShot(s, kind, x, y, vx, vy, damage, pierce, life) {
  const sh = s.shots;
  if (sh.n >= CAP.shots) return -1;
  const i = sh.n++;
  sh.kind[i] = kind; sh.x[i] = x; sh.y[i] = y; sh.vx[i] = vx; sh.vy[i] = vy; sh.z[i] = 0;
  sh.damage[i] = damage; sh.pierce[i] = pierce; sh.life[i] = life; sh.age[i] = 0; sh.dur[i] = life;
  sh.last[i] = 0; sh.slot[i] = 0; sh.radius[i] = 0.22;
  return i;
}

function nearestEnemy(s, maxD) {
  const e = s.enemies, p = s.player;
  let best = -1, bd = maxD * maxD;
  for (let i = 0; i < e.n; i++) {
    if (e.dead[i]) continue;
    const dx = e.x[i] - p.x, dy = e.y[i] - p.y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/* hits every live enemy in a circle; returns how many */
function areaHit(s, x, y, r, damage, knock, stun = 0, slow = 0, slowK = 0) {
  const e = s.enemies, n = s.grid.query(x, y, r + 1.1, s.buf);
  let hits = 0;
  for (let k = 0; k < n; k++) {
    const i = s.buf[k];
    if (e.dead[i]) continue;
    const dx = e.x[i] - x, dy = e.y[i] - y, d = Math.hypot(dx, dy);
    if (d > r + DEFS[e.type[i]].radius) continue;
    const inv = d > 1e-4 ? 1 / d : 0;
    if (stun) e.stun[i] = Math.max(e.stun[i], DEFS[e.type[i]].boss ? stun * 0.15 : stun);
    if (slow) { e.slow[i] = slow; e.slowK[i] = Math.max(e.slowK[i], slowK); }
    hitEnemy(s, i, damage, dx * inv * knock, dy * inv * knock);
    hits++;
  }
  return hits;
}

/* ---------- zones and allies ---------- */

export function addZone(s, kind, x, y, r, life, damage, slow = 0) {
  const z = s.zones;
  let i = z.n;
  if (i >= CAP.zones) return;
  z.n++;
  z.kind[i] = kind; z.x[i] = x; z.y[i] = y; z.r[i] = r; z.life[i] = life; z.tick[i] = 0;
  z.damage[i] = damage; z.slow[i] = slow;
}

function addAlly(s, kind, x, y, life, damage, rate) {
  const a = s.allies;
  if (a.n >= CAP.allies) return;
  const i = a.n++;
  a.kind[i] = kind; a.x[i] = x; a.y[i] = y; a.life[i] = life; a.damage[i] = damage; a.rate[i] = rate; a.cd[i] = 0.3; a.face[i] = 0;
}

function updateZones(s, dt) {
  const z = s.zones;
  for (let i = 0; i < z.n; i++) {
    z.life[i] -= dt;
    z.tick[i] -= dt;
    if (z.kind[i] === ZONE.mine) {
      if (z.tick[i] <= 0 && z.life[i] > 0) {
        z.tick[i] = 0.12;
        const n = s.grid.query(z.x[i], z.y[i], 1.2, s.buf);
        for (let k = 0; k < n; k++) {
          const e = s.enemies, j = s.buf[k];
          if (e.dead[j] || Math.hypot(e.x[j] - z.x[i], e.y[j] - z.y[i]) > 0.5 + DEFS[e.type[j]].radius) continue;
          areaHit(s, z.x[i], z.y[i], z.r[i], z.damage[i], 6);
          emit(s, FX.blast, z.x[i], z.y[i], z.r[i]);
          z.life[i] = 0;
          break;
        }
      }
    } else if (z.tick[i] <= 0) {
      z.tick[i] = 0.4;
      areaHit(s, z.x[i], z.y[i], z.r[i], z.damage[i], 0, 0, z.slow[i] ? 0.5 : 0, z.slow[i]);
    }
  }
  for (let i = 0; i < z.n; i++) {
    if (z.life[i] > 0) continue;
    const l = --z.n;
    for (const k of ['kind', 'x', 'y', 'r', 'life', 'tick', 'damage', 'slow']) z[k][i] = z[k][l];
    i--;
  }
}

function updateAllies(s, dt) {
  const a = s.allies, e = s.enemies, p = s.player;
  for (let i = 0; i < a.n; i++) {
    a.life[i] -= dt;
    a.cd[i] -= dt;
    let best = -1, bd = a.kind[i] === ALLY.turret ? 81 : 100;
    for (let j = 0; j < e.n; j++) {
      if (e.dead[j]) continue;
      const dx = e.x[j] - a.x[i], dy = e.y[j] - a.y[i], d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = j; }
    }
    const tx = best >= 0 ? e.x[best] : p.x, ty = best >= 0 ? e.y[best] : p.y;
    const dx = tx - a.x[i], dy = ty - a.y[i], d = Math.hypot(dx, dy) || 1;
    a.face[i] = Math.atan2(dx, dy);
    if (a.kind[i] === ALLY.turret) {
      if (best >= 0 && a.cd[i] <= 0) {
        a.cd[i] = a.rate[i];
        spawnShot(s, SHOT.ball, a.x[i], a.y[i], (dx / d) * 15, (dy / d) * 15, a.damage[i], 1, 0.8);
      }
    } else {
      const sp = d > 1 ? 7.5 : 0;
      a.x[i] += (dx / d) * sp * dt; a.y[i] += (dy / d) * sp * dt;
      if (best >= 0 && d < 1.4 && a.cd[i] <= 0) {
        a.cd[i] = a.rate[i];
        areaHit(s, a.x[i], a.y[i], 1.5, a.damage[i], 4);
      }
    }
  }
  for (let i = 0; i < a.n; i++) {
    if (a.life[i] > 0) continue;
    const l = --a.n;
    for (const k of ['kind', 'x', 'y', 'life', 'cd', 'rate', 'damage', 'face']) a[k][i] = a[k][l];
    i--;
  }
}

/* zaps the nearest enemy and jumps on to neighbours it has not touched */
const zapped = new Set();
function chainZap(s, first, damage, jumps) {
  const e = s.enemies;
  let x = s.player.x, y = s.player.y, i = first;
  zapped.clear();
  for (let hop = 0; hop <= jumps && i >= 0; hop++) {
    zapped.add(i);
    const nx = e.x[i], ny = e.y[i];
    emit(s, FX.bolt, x, y, 0, nx, ny);
    hitEnemy(s, i, damage);
    x = nx; y = ny; i = -1;
    let bd = 20;
    const n = s.grid.query(x, y, 4.5, s.buf);
    for (let k = 0; k < n; k++) {
      const j = s.buf[k];
      if (e.dead[j] || zapped.has(j)) continue;
      const d = (e.x[j] - x) ** 2 + (e.y[j] - y) ** 2;
      if (d < bd) { bd = d; i = j; }
    }
  }
}

function farthestEnemy(s, maxD) {
  const e = s.enemies, p = s.player;
  let best = -1, bd = 0;
  for (let i = 0; i < e.n; i++) {
    if (e.dead[i]) continue;
    const d = (e.x[i] - p.x) ** 2 + (e.y[i] - p.y) ** 2;
    if (d > bd && d < maxD * maxD) { bd = d; best = i; }
  }
  return best;
}

/* ---------- weapons ---------- */

function updateWeapons(s, step_) {
  const p = s.player, st = s.stats, e = s.enemies;
  const dt = step_ * (1 + buffSum(s, 'haste'));
  for (const w of s.weapons) {
    const def = WEAPONS[w.id], L = wstat(w);
    if (def.kind === 'orbit') {
      w.angle = (w.angle + L.spin * dt) % TAU;
      w.count = L.count;
      const R = L.radius * st.area, size = L.size * st.area;
      for (let k = 0; k < L.count; k++) {
        const a = w.angle + (k / L.count) * TAU;
        const ax = p.x + Math.cos(a) * R, ay = p.y + Math.sin(a) * R;
        w.pts[k * 2] = ax; w.pts[k * 2 + 1] = ay;
        const n = s.grid.query(ax, ay, size + 1.1, s.buf);
        for (let q = 0; q < n; q++) {
          const i = s.buf[q];
          if (e.dead[i]) continue;
          const slot = i * MAX_WEAPONS + w.slot;
          if (e.hitT[slot] > s.t) continue;
          const dx = e.x[i] - ax, dy = e.y[i] - ay;
          if (dx * dx + dy * dy > (size + DEFS[e.type[i]].radius) ** 2) continue;
          e.hitT[slot] = s.t + 0.5;
          const ox = e.x[i] - p.x, oy = e.y[i] - p.y, inv = 1 / (Math.hypot(ox, oy) || 1);
          hitEnemy(s, i, L.damage, ox * inv * L.knock, oy * inv * L.knock);
        }
      }
      if (L.quake) {
        w.quakeT -= dt;
        if (w.quakeT <= 0) {
          w.quakeT = L.quake * st.cooldown;
          areaHit(s, p.x, p.y, L.quakeRadius * st.area, L.quakeDamage, 6);
          emit(s, FX.quake, p.x, p.y, L.quakeRadius * st.area);
        }
      }
    } else if (def.kind === 'shot') {
      w.t -= dt;
      if (w.t > 0) continue;
      const target = nearestEnemy(s, 14);
      if (target < 0) { w.t = 0.2; continue; }
      w.t = L.cooldown * st.cooldown;
      const base = Math.atan2(e.y[target] - p.y, e.x[target] - p.x);
      const count = L.count + st.amount;
      const kind = w.id === 'stormpistol' ? SHOT.storm : SHOT.ball;
      for (let k = 0; k < count; k++) {
        const a = base + (k - (count - 1) / 2) * 0.13;
        spawnShot(s, kind, p.x, p.y, Math.cos(a) * L.speed, Math.sin(a) * L.speed, L.damage, L.pierce, L.life);
      }
      emit(s, FX.shoot, p.x, p.y, base);
    } else if (def.kind === 'lob') {
      w.t -= dt;
      if (w.t > 0) continue;
      const n = s.grid.query(p.x, p.y, 10, s.buf);
      if (!n) { w.t = 0.3; continue; }
      w.t = L.cooldown * st.cooldown;
      for (let k = 0; k < L.count + st.amount; k++) {
        const i = s.buf[s.rng.int(n)];
        const tx = e.dead[i] ? p.x + s.rng.range(-5, 5) : e.x[i];
        const ty = e.dead[i] ? p.y + s.rng.range(-5, 5) : e.y[i];
        const j = spawnShot(s, SHOT.cannon, p.x, p.y, p.x, p.y, L.damage, 0, L.flight);
        if (j >= 0) { s.shots.tx[j] = tx; s.shots.ty[j] = ty; s.shots.radius[j] = L.blast * st.area; }
      }
    } else if (def.kind === 'slash' || def.kind === 'boomerang') {
      w.t -= dt;
      if (w.t > 0) continue;
      const target = nearestEnemy(s, 11);
      if (target < 0) { w.t = 0.2; continue; }
      w.t = L.cooldown * st.cooldown;
      const base = Math.atan2(e.y[target] - p.y, e.x[target] - p.x);
      const count = L.count + st.amount;
      const slash = def.kind === 'slash';
      for (let k = 0; k < count; k++) {
        const a = base + (slash && count > 2 ? (k / count) * TAU : slash ? k * Math.PI : (k - (count - 1) / 2) * 0.6);
        const j = spawnShot(s, slash ? SHOT.crescent : SHOT.pan, p.x, p.y, Math.cos(a) * L.speed, Math.sin(a) * L.speed,
          L.damage, 999, slash ? L.life * st.duration : 3);
        if (j >= 0) { s.shots.radius[j] = L.size * st.area; s.shots.slot[j] = w.slot; }
      }
      emit(s, FX.shoot, p.x, p.y, base);
    } else if (def.kind === 'harpoon') {
      w.t -= dt;
      if (w.t > 0) continue;
      const target = farthestEnemy(s, 13);
      if (target < 0) { w.t = 0.2; continue; }
      w.t = L.cooldown * st.cooldown;
      const base = Math.atan2(e.y[target] - p.y, e.x[target] - p.x);
      const count = L.count + st.amount;
      for (let k = 0; k < count; k++) {
        const a = base + (k - (count - 1) / 2) * 0.2;
        const j = spawnShot(s, SHOT.harpoon, p.x, p.y, Math.cos(a) * L.speed, Math.sin(a) * L.speed, L.damage, L.pierce, 0.7);
        if (j >= 0) s.shots.radius[j] = 0.35 * st.area;
      }
      emit(s, FX.shoot, p.x, p.y, base);
    } else if (def.kind === 'chain') {
      w.t -= dt;
      if (w.t > 0) continue;
      let target = nearestEnemy(s, 9);
      if (target < 0) { w.t = 0.2; continue; }
      w.t = L.cooldown * st.cooldown;
      for (let k = 0; k < L.count + st.amount && target >= 0; k++) {
        chainZap(s, target, L.damage, L.jumps);
        target = nearestEnemy(s, 9);
      }
      emit(s, FX.shoot, p.x, p.y);
    } else if (def.kind === 'cloud') {
      w.t -= dt;
      if (w.t > 0) continue;
      const n = s.grid.query(p.x, p.y, 7, s.buf);
      if (!n) { w.t = 0.3; continue; }
      w.t = L.cooldown * st.cooldown;
      for (let k = 0; k < L.count; k++) {
        const i = s.buf[s.rng.int(n)];
        addZone(s, ZONE.ink, e.x[i] + s.rng.range(-0.5, 0.5), e.y[i] + s.rng.range(-0.5, 0.5), L.radius * st.area, L.duration * st.duration, L.damage, L.slow);
      }
      emit(s, FX.shoot, p.x, p.y);
    } else if (def.kind === 'turret') {
      w.t -= dt;
      if (w.t > 0) continue;
      w.t = L.cooldown * st.cooldown;
      const life = L.duration * st.duration * (s.crew.passive === 'turretTime' ? 1.5 : 1);
      for (let k = 0; k < L.count; k++) {
        const a = s.rng.next() * TAU;
        addAlly(s, ALLY.turret, p.x + Math.cos(a) * 1.4, p.y + Math.sin(a) * 1.4, life, L.damage, L.rate * st.cooldown);
      }
    } else if (def.kind === 'mine') {
      w.t -= dt;
      if (w.t > 0) continue;
      w.t = L.cooldown * st.cooldown;
      addZone(s, ZONE.mine, p.x, p.y, L.blast * st.area, L.duration * st.duration, L.damage);
    } else if (def.kind === 'aura') {
      w.radius = L.radius * st.area;
      w.t -= dt;
      if (w.t > 0) continue;
      w.t = L.tick;
      areaHit(s, p.x, p.y, w.radius, L.damage, 0.6, 0, 0.6, L.slow);
    }
  }
}

function updateShots(s, dt) {
  const sh = s.shots, e = s.enemies;
  for (let i = 0; i < sh.n; i++) {
    sh.age[i] += dt;
    sh.life[i] -= dt;
    if (sh.kind[i] === SHOT.cannon) {
      const f = Math.min(1, sh.age[i] / sh.dur[i]);
      sh.x[i] = sh.vx[i] + (sh.tx[i] - sh.vx[i]) * f;
      sh.y[i] = sh.vy[i] + (sh.ty[i] - sh.vy[i]) * f;
      sh.z[i] = 4 * f * (1 - f) * 3.2;
      if (f >= 1) {
        areaHit(s, sh.x[i], sh.y[i], sh.radius[i], sh.damage[i], 4);
        emit(s, FX.blast, sh.x[i], sh.y[i], sh.radius[i]);
        sh.life[i] = 0;
      }
      continue;
    }
    if (sh.kind[i] === SHOT.pan && sh.age[i] > 0.35) {
      const dx = s.player.x - sh.x[i], dy = s.player.y - sh.y[i], d = Math.hypot(dx, dy) || 1;
      const turn = Math.min(1, dt * 5), back = 14;
      sh.vx[i] += ((dx / d) * back - sh.vx[i]) * turn;
      sh.vy[i] += ((dy / d) * back - sh.vy[i]) * turn;
      if (d < 0.7) { sh.life[i] = 0; continue; }
    }
    sh.x[i] += sh.vx[i] * dt;
    sh.y[i] += sh.vy[i] * dt;
    const wide = sh.pierce[i] >= 900;
    const n = s.grid.query(sh.x[i], sh.y[i], sh.radius[i] + 1.1, s.buf);
    for (let q = 0; q < n && sh.life[i] > 0; q++) {
      const j = s.buf[q];
      if (e.dead[j] || (!wide && e.uid[j] === sh.last[i])) continue;
      const slot = j * MAX_WEAPONS + sh.slot[i];
      if (wide && e.hitT[slot] > s.t) continue;
      const dx = e.x[j] - sh.x[i], dy = e.y[j] - sh.y[i], r = sh.radius[i] + DEFS[e.type[j]].radius;
      if (dx * dx + dy * dy > r * r) continue;
      sh.last[i] = e.uid[j];
      if (wide) e.hitT[slot] = s.t + 0.45;
      const sp = Math.hypot(sh.vx[i], sh.vy[i]) || 1;
      hitEnemy(s, j, sh.damage[i], (sh.vx[i] / sp) * 3, (sh.vy[i] / sp) * 3);
      if (!wide && --sh.pierce[i] <= 0) sh.life[i] = 0;
    }
  }
  /* compact */
  let w = 0;
  for (let i = 0; i < sh.n; i++) {
    if (sh.life[i] <= 0) continue;
    if (w !== i) {
      sh.x[w] = sh.x[i]; sh.y[w] = sh.y[i]; sh.vx[w] = sh.vx[i]; sh.vy[w] = sh.vy[i]; sh.z[w] = sh.z[i];
      sh.tx[w] = sh.tx[i]; sh.ty[w] = sh.ty[i]; sh.life[w] = sh.life[i]; sh.age[w] = sh.age[i];
      sh.dur[w] = sh.dur[i]; sh.damage[w] = sh.damage[i]; sh.radius[w] = sh.radius[i];
      sh.pierce[w] = sh.pierce[i]; sh.kind[w] = sh.kind[i]; sh.last[w] = sh.last[i]; sh.slot[w] = sh.slot[i];
    }
    w++;
  }
  sh.n = w;
}

/* ---------- boss moves, enemy fire and warning circles ---------- */

const newMind = moves => ({ moves, i: 0, cd: 2.5, state: '', t: 0, tick: 0, angle: 0, vx: 0, vy: 0 });

function hazard(s, x, y, vx, vy, damage, life = 4) {
  const h = s.hazards;
  if (h.n >= CAP.hazards) return;
  const i = h.n++;
  h.x[i] = x; h.y[i] = y; h.vx[i] = vx; h.vy[i] = vy; h.damage[i] = damage; h.life[i] = life;
}

/* a circle on the ground that hurts whoever is still in it when it goes off */
function mark(s, x, y, r, delay, damage) {
  const m = s.marks;
  if (m.n >= CAP.marks) return;
  const i = m.n++;
  m.x[i] = x; m.y[i] = y; m.r[i] = r; m.t[i] = 0; m.delay[i] = delay; m.damage[i] = damage;
}

function hurtPlayer(s, raw) {
  const p = s.player;
  if (p.hurt > 0 || ghosted(s)) return;
  let dmg = Math.max(1, raw * (s.island.tune?.damage ?? 1) - s.stats.armor);
  /* a shield takes the blow first */
  const soaked = Math.min(s.shield, dmg);
  s.shield -= soaked;
  dmg -= soaked;
  p.hp -= dmg;
  p.hurt = 0.5;
  emit(s, FX.hurt, p.x, p.y, dmg);
}

/* returns true while the move controls the boss's velocity (mind.vx, mind.vy) */
function think(s, i, mind, dt, ux, uy) {
  const e = s.enemies, p = s.player, def = DEFS[e.type[i]];
  const x = e.x[i], y = e.y[i], power = def.damage * (1 + s.t / s.pace / 600);
  mind.t -= dt;
  mind.vx = 0; mind.vy = 0;
  if (!mind.state) {
    mind.cd -= dt;
    if (mind.cd > 0 || e.stun[i] > 0) return false;
    mind.state = mind.moves[mind.i++ % mind.moves.length];
    mind.tick = 0;
    mind.angle = Math.atan2(uy, ux);
    mind.t = { charge: 1.5, ring: 0.8, fan: 1.6, spiral: 2.4, rain: 1.8, slam: 1.4, summon: 0.8 }[mind.state];
  }
  mind.tick -= dt;
  if (mind.state === 'charge') {
    if (mind.t > 0.8) mind.angle = Math.atan2(uy, ux); /* wind up, still aiming */
    else { mind.vx = Math.cos(mind.angle) * 11; mind.vy = Math.sin(mind.angle) * 11; }
  } else if (mind.state === 'ring') {
    if (mind.tick <= 0) {
      mind.tick = 9;
      const n = def.boss ? 22 : 12;
      for (let k = 0; k < n; k++) { const a = (k / n) * TAU; hazard(s, x, y, Math.cos(a) * 4.5, Math.sin(a) * 4.5, power * 0.6); }
    }
  } else if (mind.state === 'fan') {
    if (mind.tick <= 0) {
      mind.tick = 0.5;
      const aim = Math.atan2(uy, ux);
      for (let k = -2; k <= 2; k++) { const a = aim + k * 0.22; hazard(s, x, y, Math.cos(a) * 6.5, Math.sin(a) * 6.5, power * 0.55); }
    }
  } else if (mind.state === 'spiral') {
    if (mind.tick <= 0) {
      mind.tick = 0.09;
      mind.angle += 0.42;
      for (let k = 0; k < 3; k++) { const a = mind.angle + (k / 3) * TAU; hazard(s, x, y, Math.cos(a) * 4.2, Math.sin(a) * 4.2, power * 0.5); }
    }
  } else if (mind.state === 'rain') {
    if (mind.tick <= 0) {
      mind.tick = 0.22;
      mark(s, p.x + s.rng.range(-4, 4), p.y + s.rng.range(-4, 4), 1.6, 1.1, power);
    }
  } else if (mind.state === 'slam') {
    if (mind.tick <= 0) { mind.tick = 9; mark(s, p.x, p.y, 3.2, 1.2, power * 1.4); }
  } else if (mind.state === 'summon') {
    if (mind.tick <= 0) {
      mind.tick = 9;
      const t = TYPE_INDEX[def.minion || 'crab'];
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; spawnEnemy(s, t, x + Math.cos(a) * 3, y + Math.sin(a) * 3); }
    }
  }
  const state = mind.state;
  if (mind.t <= 0) { mind.state = ''; mind.cd = def.boss ? 1.6 : 3; }
  /* a boss stands still while casting, and charges are its own velocity */
  return state === 'charge' || def.boss;
}

function updateHazards(s, dt) {
  const h = s.hazards, p = s.player, m = s.marks;
  for (let i = 0; i < h.n; i++) {
    h.life[i] -= dt;
    h.x[i] += h.vx[i] * dt; h.y[i] += h.vy[i] * dt;
    const dx = h.x[i] - p.x, dy = h.y[i] - p.y;
    if (dx * dx + dy * dy < (PLAYER_R + 0.2) ** 2) { hurtPlayer(s, h.damage[i]); h.life[i] = 0; }
    if (h.life[i] <= 0) {
      const l = --h.n;
      for (const k of ['x', 'y', 'vx', 'vy', 'life', 'damage']) h[k][i] = h[k][l];
      i--;
    }
  }
  for (let i = 0; i < m.n; i++) {
    m.t[i] += dt;
    if (m.t[i] < m.delay[i]) continue;
    if (Math.hypot(m.x[i] - p.x, m.y[i] - p.y) < m.r[i] + PLAYER_R * 0.5) hurtPlayer(s, m.damage[i]);
    emit(s, FX.blast, m.x[i], m.y[i], m.r[i]);
    const l = --m.n;
    for (const k of ['x', 'y', 'r', 't', 'delay', 'damage']) m[k][i] = m[k][l];
    i--;
  }
}

/* ---------- enemies, gems, player ---------- */

function updateEnemies(s, dt) {
  const e = s.enemies, p = s.player, buf = s.buf;
  const despawn = s.spawnRadius * 1.9;
  const dmgScale = 1 + s.t / s.pace / 250;
  const damp = Math.min(1, 9 * dt);
  for (let i = 0; i < e.n; i++) {
    if (e.dead[i]) continue;
    const def = DEFS[e.type[i]];
    e.flash[i] = Math.max(0, e.flash[i] - dt);
    let dx = p.x - e.x[i], dy = p.y - e.y[i];
    let d = Math.hypot(dx, dy) || 1e-4;
    if (d > despawn) {
      /* fell too far behind: bring it back ahead of the player */
      const a = Math.atan2(p.fy, p.fx) + s.rng.range(-1, 1);
      e.x[i] = p.x + Math.cos(a) * s.spawnRadius;
      e.y[i] = p.y + Math.sin(a) * s.spawnRadius;
      continue;
    }
    let speed = def.speed;
    const mind = def.elite ? s.minds.get(e.uid[i]) : null;
    if (def.ranged) {
      if (d < def.ranged.keep) speed *= -0.35;
      e.phase[i] += dt;
      if (d < def.ranged.range && e.phase[i] > def.ranged.every && e.stun[i] <= 0) {
        e.phase[i] = 0;
        hazard(s, e.x[i], e.y[i], (dx / d) * def.ranged.speed, (dy / d) * def.ranged.speed, def.damage, 2.5);
      }
    }
    if (e.stun[i] > 0) { e.stun[i] -= dt; speed = 0; }
    if (e.slow[i] > 0) { e.slow[i] -= dt; speed *= 1 - e.slowK[i]; } else e.slowK[i] = 0;
    let vx = (dx / d) * speed, vy = (dy / d) * speed;
    if (mind) {
      const m = think(s, i, mind, dt, dx / d, dy / d);
      if (m) { vx = mind.vx; vy = mind.vy; }
    }
    if (def.lunge && d < def.lunge) speed *= 1.9;
    if (def.swoop) {
      const w = Math.sin(s.t * 3 + e.phase[i]) * speed * 0.7;
      vx += (-dy / d) * w; vy += (dx / d) * w;
    }
    /* separation */
    const r = def.radius;
    const n = s.grid.query(e.x[i], e.y[i], r + 1.1, buf);
    let px = 0, py = 0;
    for (let q = 0; q < n; q++) {
      const j = buf[q];
      if (j === i || e.dead[j]) continue;
      const ox = e.x[i] - e.x[j], oy = e.y[i] - e.y[j];
      const rr = r + DEFS[e.type[j]].radius;
      const d2 = ox * ox + oy * oy;
      if (d2 >= rr * rr || d2 < 1e-8) continue;
      const od = Math.sqrt(d2), push = (rr - od) / od;
      const share = DEFS[e.type[j]].mass / (def.mass + DEFS[e.type[j]].mass);
      px += ox * push * share; py += oy * push * share;
    }
    e.x[i] += (vx + e.kx[i]) * dt + px * 0.5;
    e.y[i] += (vy + e.ky[i]) * dt + py * 0.5;
    e.kx[i] -= e.kx[i] * damp; e.ky[i] -= e.ky[i] * damp;
    /* contact */
    if (p.hurt <= 0) {
      dx = p.x - e.x[i]; dy = p.y - e.y[i];
      const rr = r + PLAYER_R;
      if (dx * dx + dy * dy < rr * rr) {
        hurtPlayer(s, def.damage * dmgScale);
      }
    }
  }
}

function compactEnemies(s) {
  const e = s.enemies;
  let w = 0;
  for (let i = 0; i < e.n; i++) {
    if (e.dead[i]) continue;
    if (w !== i) {
      e.x[w] = e.x[i]; e.y[w] = e.y[i]; e.kx[w] = e.kx[i]; e.ky[w] = e.ky[i];
      e.hp[w] = e.hp[i]; e.maxHp[w] = e.maxHp[i]; e.slow[w] = e.slow[i]; e.slowK[w] = e.slowK[i];
      e.stun[w] = e.stun[i]; e.flash[w] = e.flash[i]; e.phase[w] = e.phase[i];
      e.type[w] = e.type[i]; e.dead[w] = 0; e.uid[w] = e.uid[i];
      for (let k = 0; k < MAX_WEAPONS; k++) e.hitT[w * MAX_WEAPONS + k] = e.hitT[i * MAX_WEAPONS + k];
    }
    w++;
  }
  e.n = w;
}

function updateGems(s, dt) {
  const g = s.gems, p = s.player, m2 = s.stats.magnet ** 2;
  for (let i = 0; i < g.n; i++) {
    const dx = p.x - g.x[i], dy = p.y - g.y[i], d2 = dx * dx + dy * dy;
    if (d2 < 0.36) {
      if (g.v[i]) p.xp += g.v[i];
      else { p.hp = Math.min(p.maxHp, p.hp + 18); emit(s, FX.heal, p.x, p.y); }
      g.n--;
      g.x[i] = g.x[g.n]; g.y[i] = g.y[g.n]; g.v[i] = g.v[g.n]; g.pull[i] = g.pull[g.n];
      i--;
      continue;
    }
    if (!g.pull[i] && d2 < m2) g.pull[i] = 1;
    if (g.pull[i]) {
      const d = Math.sqrt(d2), sp = Math.min(d / dt, 9 + s.stats.speed * 1.5);
      g.x[i] += (dx / d) * sp * dt; g.y[i] += (dy / d) * sp * dt;
    }
  }
}

function ultimate(s) {
  const p = s.player, id = s.crew.ult, U = ULTS[id];
  const power = 1 + p.level * 0.05;
  p.ult = 0;
  p.ultFlash = 0.7;
  p.hurt = Math.max(p.hurt, 1);
  emit(s, FX.ult, p.x, p.y);
  if (id === 'slam' || id === 'squall') {
    const r = U.radius * s.stats.area;
    areaHit(s, p.x, p.y, r, U.damage * power, U.knock, U.stun);
    emit(s, FX.slam, p.x, p.y, r);
  } else if (id === 'greaseRing') {
    const r = U.radius * s.stats.area;
    for (let k = 0; k < U.count; k++) {
      const a = (k / U.count) * TAU;
      addZone(s, ZONE.fire, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 1.15, U.duration * s.stats.duration, U.damage * power);
    }
    addZone(s, ZONE.fire, p.x, p.y, r * 0.6, U.duration * s.stats.duration, U.damage * power);
  } else if (id === 'volley') {
    for (let k = 0; k < U.count; k++) {
      const a = (k / U.count) * TAU;
      const j = spawnShot(s, SHOT.harpoon, p.x, p.y, Math.cos(a) * 20, Math.sin(a) * 20, U.damage * power, 30, 1);
      if (j >= 0) s.shots.radius[j] = 0.8;
    }
  } else if (id === 'phantoms') {
    for (let k = 0; k < U.count; k++) {
      const a = (k / U.count) * TAU;
      addAlly(s, ALLY.phantom, p.x + Math.cos(a) * 1.5, p.y + Math.sin(a) * 1.5, U.duration * s.stats.duration, U.damage * power, 0.45);
    }
  } else {
    s.ult = { id, t: U.duration, tick: 0, count: 0, power };
  }
}

/* ultimates that last for a while: whirlpool, eight arms, broadside */
function updateUlt(s, dt) {
  const u = s.ult;
  if (!u) return;
  const p = s.player, e = s.enemies, U = ULTS[u.id];
  u.t -= dt;
  u.tick -= dt;
  if (u.id === 'whirlpool') {
    const r = U.radius * s.stats.area;
    p.hurt = Math.max(p.hurt, 0.2);
    const n = s.grid.query(p.x, p.y, r, s.buf);
    for (let k = 0; k < n; k++) {
      const i = s.buf[k];
      if (e.dead[i]) continue;
      const dx = p.x - e.x[i], dy = p.y - e.y[i], d = Math.hypot(dx, dy);
      if (d > r || d < 1.6 || DEFS[e.type[i]].boss) continue;
      e.x[i] += (dx / d) * U.pull * dt; e.y[i] += (dy / d) * U.pull * dt;
    }
    if (u.tick <= 0) { u.tick = U.tick; areaHit(s, p.x, p.y, 3 * s.stats.area, U.damage * u.power, 0); emit(s, FX.quake, p.x, p.y, 3 * s.stats.area); }
  } else if (u.id === 'eightArm') {
    p.hurt = Math.max(p.hurt, 0.2);
    if (u.tick <= 0) { u.tick = U.tick; areaHit(s, p.x, p.y, U.radius * s.stats.area, U.damage * u.power, U.knock, 0.25); emit(s, FX.quake, p.x, p.y, U.radius * s.stats.area); }
  } else if (u.id === 'broadside' && u.tick <= 0 && u.count < U.count) {
    u.tick = U.duration / U.count;
    u.count++;
    const n = s.grid.query(p.x, p.y, 9, s.buf);
    const i = n ? s.buf[s.rng.int(n)] : -1;
    const tx = i >= 0 ? e.x[i] : p.x + s.rng.range(-7, 7), ty = i >= 0 ? e.y[i] : p.y + s.rng.range(-7, 7);
    /* the ship is off screen, to the south-west */
    const j = spawnShot(s, SHOT.cannon, p.x - 11, p.y + 9, p.x - 11, p.y + 9, U.damage * u.power, 0, 0.8);
    if (j >= 0) { s.shots.tx[j] = tx; s.shots.ty[j] = ty; s.shots.radius[j] = U.blast * s.stats.area; }
  }
  if (u.t <= 0) s.ult = null;
}

/* what abilities are allowed to touch */
const API = {
  FX, emit, areaHit, hitEnemy,
  defOf: type => DEFS[type],
  shoot: (s, x, y, vx, vy, damage, pierce) => spawnShot(s, SHOT.ball, x, y, vx, vy, damage, pierce, 0.8),
};

/* ---------- level-up cards ---------- */

export function makeOffer(s) {
  const pool = [], evolves = [];
  const owned = id => s.weapons.find(w => w.id === id);
  const evolvedFrom = new Set(EVOLUTIONS.map(e => e.into));
  for (const ev of EVOLUTIONS) {
    const w = owned(ev.weapon);
    if (w && w.level >= weaponMax(w.id) && s.relics.some(r => r.id === ev.relic)) {
      evolves.push({ type: 'evolve', id: ev.into, from: ev.weapon });
    }
  }
  for (const w of s.weapons) {
    if (w.level < weaponMax(w.id)) pool.push({ type: 'weapon', id: w.id, level: w.level + 1, weight: 1.6 });
  }
  if (s.weapons.length < MAX_WEAPONS) {
    for (const id in WEAPONS) {
      if (evolvedFrom.has(id) || owned(id)) continue;
      if (EVOLUTIONS.some(e => e.weapon === id && owned(e.into))) continue;
      pool.push({ type: 'weapon', id, level: 1, weight: 1 });
    }
  }
  for (const r of s.relics) if (r.level < RELIC_MAX) pool.push({ type: 'relic', id: r.id, level: r.level + 1, weight: 1.2 });
  if (s.relics.length < MAX_RELICS) {
    for (const id in RELICS) if (!s.relics.some(r => r.id === id)) pool.push({ type: 'relic', id, level: 1, weight: 0.9 });
  }
  const cards = evolves.slice(0, 3);
  while (cards.length < 3 && pool.length) {
    let total = 0;
    for (const c of pool) total += c.weight;
    let r = s.rng.next() * total, k = 0;
    for (; k < pool.length - 1; k++) { r -= pool[k].weight; if (r <= 0) break; }
    const [c] = pool.splice(k, 1);
    delete c.weight;
    cards.push(c);
  }
  if (cards.length < 3) cards.push({ type: 'filler', id: 'grog' });
  if (cards.length < 3) cards.push({ type: 'filler', id: 'pouch' });
  return cards;
}

export function chooseCard(s, index) {
  if (!s.offer) return false;
  const c = s.offer[Math.max(0, Math.min(s.offer.length - 1, index))];
  const p = s.player;
  if (c.type === 'evolve') {
    const w = s.weapons.find(x => x.id === c.from);
    w.id = c.id; w.level = 1; w.t = 0.2;
    emit(s, FX.evolve, p.x, p.y);
  } else if (c.type === 'weapon') {
    const w = s.weapons.find(x => x.id === c.id);
    if (w) w.level++; else addWeapon(s, c.id);
  } else if (c.type === 'relic') {
    const r = s.relics.find(x => x.id === c.id);
    if (r) r.level++; else s.relics.push({ id: c.id, level: 1 });
  } else if (c.id === 'grog') p.hp = Math.min(p.maxHp, p.hp + FILLERS.grog.heal);
  else p.gold += FILLERS.pouch.gold;
  recalc(s);
  s.pendingLevels--;
  s.offer = s.pendingLevels > 0 ? makeOffer(s) : null;
  return true;
}

/* ---------- main step ---------- */

export function step(s, input, dt = STEP) {
  if (s.over || s.offer) return;
  s.t += dt;
  const p = s.player, st = s.stats;
  let mx = input?.x || 0, my = input?.y || 0;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  p.moving = len > 0.08;
  s.still = p.moving ? 0 : s.still + dt;
  s.puddleCd -= dt;
  if (p.moving) { p.fx = mx / Math.max(len, 1e-4); p.fy = my / Math.max(len, 1e-4); }
  const speed = st.speed * (1 + buffSum(s, 'speed'));
  if (!s.dash) { p.x += mx * speed * dt; p.y += my * speed * dt; }
  p.hurt -= dt;
  p.ultFlash = Math.max(0, p.ultFlash - dt);
  if (st.regen) p.hp = Math.min(p.maxHp, p.hp + st.regen * dt);

  spawnWaves(s, dt);
  const e = s.enemies;
  s.grid.clear();
  for (let i = 0; i < e.n; i++) s.grid.insert(i, e.x[i], e.y[i]);
  if (input?.ult && p.ult >= p.ultMax && !s.ult) ultimate(s);
  if (input?.cast) for (let i = 0; i < 3; i++) if (input.cast & (1 << i)) castAbility(s, i, API);
  updateAbilities(s, API, dt);
  updateEnemies(s, dt);
  updateWeapons(s, dt);
  updateShots(s, dt);
  updateZones(s, dt);
  updateAllies(s, dt);
  updateUlt(s, dt);
  updateHazards(s, dt);
  if (s.boss) {
    for (let i = 0; i < e.n; i++) if (e.uid[i] === s.boss.uid) { s.boss.hp = Math.max(0, e.hp[i]); break; }
  }
  compactEnemies(s);
  updateGems(s, dt);

  let leveled = false;
  while (!s.over && p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level++;
    p.xpNext = xpForLevel(p.level);
    s.pendingLevels++;
    leveled = true;
  }
  if (leveled) {
    recalc(s);
    emit(s, FX.levelup, p.x, p.y);
    if (!s.offer) s.offer = makeOffer(s);
  }
  if (p.hp <= 0) { p.hp = 0; s.over = true; s.won = false; s.offer = null; }
  if (s.over) s.offer = null;
}

/* doubloons earned by a finished run */
export const runReward = s => s.player.gold + Math.floor(s.player.kills / 40) + (s.won ? 25 : 0);

/* what the harbour needs to know once a voyage ends */
export const runSummary = s => ({
  crew: s.crew.id, island: s.island.id, duration: s.duration, t: s.t, won: s.won,
  kills: s.player.kills, level: s.player.level, reward: runReward(s),
  evolved: s.weapons.filter(w => WEAPONS[w.id].evolved).length,
  tally: Object.fromEntries(ENEMY_TYPES.map((t, i) => [t, s.tally[i]])),
});
