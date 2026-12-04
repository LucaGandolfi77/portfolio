/* The run simulation: pure data, fixed step, seeded, no DOM and no three.js.
   Pools are struct-of-arrays with swap-remove, so nothing is allocated per frame. */
import { createRng } from './rng.js';
import { createGrid } from './grid.js';
import { ENEMIES, ENEMY_TYPES, ISLANDS } from '../data/islands.js';
import { WEAPONS, RELICS, EVOLUTIONS, MAX_WEAPONS, MAX_RELICS, RELIC_MAX, FILLERS } from '../data/gear.js';
import { crewById, ULTS } from '../data/crew.js';

export const STEP = 1 / 60;
export const CAP = { enemies: 640, shots: 400, gems: 700, fx: 320 };
export const FX = { pop: 0, hit: 1, blast: 2, slam: 3, levelup: 4, hurt: 5, quake: 6, evolve: 7, shoot: 8 };
export const SHOT = { ball: 0, storm: 1, cannon: 2 };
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

export function createRun({ seed = 1, crew = 'marla', island = 'shoals', duration = 300, maxEnemies = 400 } = {}) {
  const c = crewById(crew);
  const E = CAP.enemies, S = CAP.shots, G = CAP.gems, F = CAP.fx;
  const s = {
    rng: createRng(seed), crew: c, island: ISLANDS[island] || ISLANDS.shoals,
    duration, maxEnemies, spawnRadius: 17,
    t: 0, over: false, won: false, offer: null, pendingLevels: 0,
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
      pierce: new Int16Array(S), kind: new Uint8Array(S), last: new Int32Array(S),
    },
    gems: { n: 0, x: f32(G), y: f32(G), v: new Uint16Array(G), pull: new Uint8Array(G) },
    fx: { n: 0, type: new Uint8Array(F), x: f32(F), y: f32(F), a: f32(F) },
    grid: createGrid(E),
    buf: new Int32Array(768),
  };
  addWeapon(s, c.weapon);
  recalc(s);
  return s;
}

/* ---------- helpers ---------- */

function emit(s, type, x, y, a = 0) {
  const f = s.fx;
  if (f.n >= CAP.fx) return;
  const i = f.n++;
  f.type[i] = type; f.x[i] = x; f.y[i] = y; f.a[i] = a;
}

export function recalc(s) {
  const b = s.crew.stats, st = s.stats, p = s.player;
  const mul = { maxHp: 1, speed: 1, magnet: 1, might: 1, area: 1, cooldown: 1 };
  let armor = b.armor;
  for (const r of s.relics) {
    const def = RELICS[r.id];
    if (def.stat === 'armor') armor += def.per * r.level;
    else mul[def.stat] += def.per * r.level;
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
  st.regen = b.regen;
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
  const scale = 1 + s.t / 85 + (s.t / 150) ** 2;
  e.x[i] = x; e.y[i] = y; e.kx[i] = 0; e.ky[i] = 0;
  e.hp[i] = e.maxHp[i] = def.hp * scale;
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
  for (const w of isl.waves) if (s.t >= w.from) wave = w;
  const p = s.player;
  s.spawnAcc += wave.rate * dt;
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
  while (s.eventIdx < isl.events.length && s.t >= isl.events[s.eventIdx].at) {
    const ev = isl.events[s.eventIdx++];
    const type = TYPE_INDEX[ev.type];
    const base = s.rng.next() * TAU;
    for (let k = 0; k < ev.count; k++) {
      const a = ev.kind === 'ring' ? base + (k / ev.count) * TAU : base + k * 2.1;
      const [x, y] = ringPoint(s, a, ev.kind === 'ring' ? 0 : 2);
      spawnEnemy(s, type, x, y);
    }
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
  let dmg = base * s.stats.might;
  if (s.rng.next() < 0.05) dmg *= 2;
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
  p.ult = Math.min(p.ultMax, p.ult + (def.elite ? 6 : 1));
  dropGem(s, e.x[i], e.y[i], def.xp);
  if (def.elite) p.gold += 10;
  else if (s.rng.next() < 0.04) p.gold += 1;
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
  if (g.n >= CAP.gems) { g.v[s.rng.int(g.n)] += v; return; }
  const i = g.n++;
  g.x[i] = x; g.y[i] = y; g.v[i] = v; g.pull[i] = 0;
}

function spawnShot(s, kind, x, y, vx, vy, damage, pierce, life) {
  const sh = s.shots;
  if (sh.n >= CAP.shots) return -1;
  const i = sh.n++;
  sh.kind[i] = kind; sh.x[i] = x; sh.y[i] = y; sh.vx[i] = vx; sh.vy[i] = vy; sh.z[i] = 0;
  sh.damage[i] = damage; sh.pierce[i] = pierce; sh.life[i] = life; sh.age[i] = 0; sh.dur[i] = life;
  sh.last[i] = 0; sh.radius[i] = 0.22;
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
    if (stun) e.stun[i] = Math.max(e.stun[i], stun);
    if (slow) { e.slow[i] = slow; e.slowK[i] = Math.max(e.slowK[i], slowK); }
    hitEnemy(s, i, damage, dx * inv * knock, dy * inv * knock);
    hits++;
  }
  return hits;
}

/* ---------- weapons ---------- */

function updateWeapons(s, dt) {
  const p = s.player, st = s.stats, e = s.enemies;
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
    sh.x[i] += sh.vx[i] * dt;
    sh.y[i] += sh.vy[i] * dt;
    const n = s.grid.query(sh.x[i], sh.y[i], 1.3, s.buf);
    for (let q = 0; q < n && sh.life[i] > 0; q++) {
      const j = s.buf[q];
      if (e.dead[j] || e.uid[j] === sh.last[i]) continue;
      const dx = e.x[j] - sh.x[i], dy = e.y[j] - sh.y[i], r = sh.radius[i] + DEFS[e.type[j]].radius;
      if (dx * dx + dy * dy > r * r) continue;
      sh.last[i] = e.uid[j];
      const sp = Math.hypot(sh.vx[i], sh.vy[i]) || 1;
      hitEnemy(s, j, sh.damage[i], (sh.vx[i] / sp) * 3, (sh.vy[i] / sp) * 3);
      if (--sh.pierce[i] <= 0) sh.life[i] = 0;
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
      sh.pierce[w] = sh.pierce[i]; sh.kind[w] = sh.kind[i]; sh.last[w] = sh.last[i];
    }
    w++;
  }
  sh.n = w;
}

/* ---------- enemies, gems, player ---------- */

function updateEnemies(s, dt) {
  const e = s.enemies, p = s.player, buf = s.buf;
  const despawn = s.spawnRadius * 1.9;
  const dmgScale = 1 + s.t / 250;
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
    if (e.stun[i] > 0) { e.stun[i] -= dt; speed = 0; }
    if (e.slow[i] > 0) { e.slow[i] -= dt; speed *= 1 - e.slowK[i]; } else e.slowK[i] = 0;
    let vx = (dx / d) * speed, vy = (dy / d) * speed;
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
        const dmg = Math.max(1, def.damage * dmgScale - s.stats.armor);
        p.hp -= dmg;
        p.hurt = 0.5;
        emit(s, FX.hurt, p.x, p.y, dmg);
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
      p.xp += g.v[i];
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
  const p = s.player, U = ULTS[s.crew.ult];
  p.ult = 0;
  p.ultFlash = 0.7;
  p.hurt = Math.max(p.hurt, 1);
  const r = U.radius * s.stats.area;
  areaHit(s, p.x, p.y, r, U.damage * (1 + p.level * 0.05), U.knock, U.stun);
  emit(s, FX.slam, p.x, p.y, r);
}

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
  if (p.moving) { p.fx = mx / Math.max(len, 1e-4); p.fy = my / Math.max(len, 1e-4); }
  p.x += mx * st.speed * dt;
  p.y += my * st.speed * dt;
  p.hurt -= dt;
  p.ultFlash = Math.max(0, p.ultFlash - dt);
  if (st.regen) p.hp = Math.min(p.maxHp, p.hp + st.regen * dt);

  spawnWaves(s, dt);
  const e = s.enemies;
  s.grid.clear();
  for (let i = 0; i < e.n; i++) s.grid.insert(i, e.x[i], e.y[i]);
  if (input?.ult && p.ult >= p.ultMax) ultimate(s);
  updateEnemies(s, dt);
  updateWeapons(s, dt);
  updateShots(s, dt);
  compactEnemies(s);
  updateGems(s, dt);

  let leveled = false;
  while (p.xp >= p.xpNext) {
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
  else if (s.t >= s.duration) { s.over = true; s.won = true; s.offer = null; }
}

/* doubloons earned by a finished run */
export const runReward = s => s.player.gold + Math.floor(s.player.kills / 40) + (s.won ? 25 : 0);
