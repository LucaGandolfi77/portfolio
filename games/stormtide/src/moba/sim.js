/* The Tide War simulation: seeded, fixed step, no DOM. Units are plain objects (there
   are at most a couple of hundred). Abilities are the same code the survivors mode
   uses: each hero gets a "context" whose `enemies` are a snapshot of the other team. */
import { createRng } from '../sim/rng.js';
import { createGrid } from '../sim/grid.js';
import { FX } from '../sim/run.js';
import { initAbilities, castAbility, updateAbilities, buffSum, ghosted } from '../sim/abilities.js';
import { ABILITIES, MANA } from '../data/abilities.js';
import { crewById, CREW } from '../data/crew.js';
import { HALF, BASES, LANES, TOWER_AT, UNITS, WAVE, HERO, WAR_ULTS, WAR_UNLOCK, ITEMS, SLOTS, DIFFICULTY, heroXp, MAX_LEVEL } from './data.js';
import { heroAI } from './ai.js';

export const STEP = 1 / 60;
const POOL = 400;
/* what the ability code calls an enemy "type": 0 soldier, 1 hero, 2 structure */
const KIND = [{ radius: 0.45 }, { radius: 0.5 }, { radius: 1.5, boss: true }, { radius: 1.8, boss: true }];

/* ---------- lanes ---------- */
const lengths = LANES.map(l => l.slice(1).map((p, i) => Math.hypot(p[0] - l[i][0], p[1] - l[i][1])));
export const laneLength = lane => lengths[lane].reduce((a, b) => a + b, 0);
export function lanePoint(lane, dist) {
  const l = LANES[lane];
  let d = Math.max(0, Math.min(laneLength(lane), dist));
  for (let i = 0; i < lengths[lane].length; i++) {
    if (d <= lengths[lane][i] || i === lengths[lane].length - 1) {
      const f = d / lengths[lane][i];
      return [l[i][0] + (l[i + 1][0] - l[i][0]) * f, l[i][1] + (l[i + 1][1] - l[i][1]) * f];
    }
    d -= lengths[lane][i];
  }
  return l[0];
}
/* distance along the lane of the point closest to (x, y) */
export function laneProject(lane, x, y) {
  const l = LANES[lane];
  let best = 0, bd = Infinity, run = 0;
  for (let i = 0; i < lengths[lane].length; i++) {
    const dx = l[i + 1][0] - l[i][0], dy = l[i + 1][1] - l[i][1];
    const f = Math.max(0, Math.min(1, ((x - l[i][0]) * dx + (y - l[i][1]) * dy) / (dx * dx + dy * dy)));
    const d = (x - l[i][0] - dx * f) ** 2 + (y - l[i][1] - dy * f) ** 2;
    if (d < bd) { bd = d; best = run + f * lengths[lane][i]; }
    run += lengths[lane][i];
  }
  return best;
}

/* captains appear beside the keep, where the camera can see them */
const spawnPoint = team => [BASES[team][0] + (team ? -3.6 : 3.6), BASES[team][1] + (team ? 1.5 : 0.5)];

/* ---------- units ---------- */
export function addUnit(m, kind, team, x, y, extra = {}) {
  const def = UNITS[kind] || {};
  const u = {
    uid: m.nextUid++, kind, team, x, y, hp: def.hp, maxHp: def.hp, damage: def.damage, range: def.range, cooldown: def.cooldown,
    speed: def.speed || 0, radius: def.radius, armor: 0, cd: 0, stun: 0, slow: 0, slowK: 0, flash: 0, face: team ? Math.PI * 0.75 : -Math.PI / 4,
    dead: false, kx: 0, ky: 0, target: null, ...extra,
  };
  m.units.push(u);
  return u;
}

export function makeHero(m, crewId, team, lane, isPlayer) {
  const base = HERO[crewId], crew = crewById(crewId);
  const [x, y] = spawnPoint(team);
  const u = addUnit(m, 'hero', team, x, y, {
    hp: base.hp, maxHp: base.hp, damage: base.damage, range: base.range, cooldown: base.cooldown, armor: base.armor,
    speed: crew.stats.speed * 0.9, radius: 0.5, crew: crewId, lane, isPlayer,
    level: 1, xp: 0, xpNext: heroXp(1), gold: 500, items: [], kills: 0, deaths: 0, assists: 0, respawn: 0, hurtBy: new Map(), aggro: 0,
  });
  /* the ability context (see sim/abilities.js) */
  const ctx = {
    crew, hero: u, team, rng: m.rng, boss: null, buf: m.buf,
    stats: { area: 1, cooldown: 1, duration: 1 },
    player: { get x() { return u.x; }, set x(v) { u.x = v; }, get y() { return u.y; }, set y(v) { u.y = v; }, get hp() { return u.hp; }, set hp(v) { u.hp = v; }, get maxHp() { return u.maxHp; }, get level() { return u.level; }, fx: 0, fy: 1, moving: false, hurt: 0, damage: 0 },
    enemies: null, grid: null, owner: m,
  };
  initAbilities(ctx);
  ctx.abilities = [...ABILITIES[crewId], WAR_ULTS[crewId]].map((def, i) => ({ def, cd: 0, unlock: WAR_UNLOCK[i] }));
  ctx.maxMana = ctx.mana = MANA[crewId].max + 60;
  ctx.manaRegen = MANA[crewId].regen * 0.6;
  u.ctx = ctx;
  m.heroes.push(u);
  return u;
}

export function createMatch({ seed = 1, crew = 'marla', difficulty = 'normal', auto = false } = {}) {
  const m = {
    rng: createRng(seed), t: 0, over: false, winner: -1, nextUid: 1, auto, difficulty: DIFFICULTY[difficulty] || DIFFICULTY.normal,
    units: [], heroes: [], shots: [], swings: [], fx: [], waveAt: WAVE.first, waves: 0, buf: new Int32Array(768),
    foes: [snapshot(), snapshot()], kills: [0, 0],
  };
  for (let team = 0; team < 2; team++) {
    addUnit(m, 'keep', team, BASES[team][0], BASES[team][1]);
    for (let lane = 0; lane < 3; lane++) {
      TOWER_AT.forEach((at, tier) => {
        const d = laneLength(lane) * (team ? 1 - at : at);
        const [x, y] = lanePoint(lane, d);
        addUnit(m, 'tower', team, x, y, { lane, tier });
      });
    }
  }
  /* the player picks; the other five captains come from the rest of the crew */
  const others = CREW.map(c => c.id).filter(id => id !== crew);
  for (let i = others.length - 1; i > 0; i--) { const j = m.rng.int(i + 1); [others[i], others[j]] = [others[j], others[i]]; }
  m.player = makeHero(m, crew, 0, 1, true);
  makeHero(m, others[0], 0, 0, false);
  makeHero(m, others[1], 0, 2, false);
  makeHero(m, others[2], 1, 1, false);
  makeHero(m, others[3], 1, 0, false);
  makeHero(m, others[4], 1, 2, false);
  for (const h of m.heroes) if (h.team === 1) { const p = m.difficulty.power; h.maxHp = h.hp = Math.round(h.maxHp * p); h.damage *= p; }
  return m;
}

/* ---------- rules ---------- */
export const towersLeft = (m, team) => m.units.filter(u => u.kind === 'tower' && u.team === team && !u.dead).length;

/* outer towers first; the keep only once a whole lane has fallen */
export function vulnerable(m, u) {
  if (u.kind === 'tower') return u.tier === 0 || !m.units.some(o => o.kind === 'tower' && o.team === u.team && o.lane === u.lane && o.tier === 0 && !o.dead);
  if (u.kind === 'keep') return [0, 1, 2].some(lane => !m.units.some(o => o.kind === 'tower' && o.team === u.team && o.lane === lane && !o.dead));
  return true;
}

export function emit(m, type, x, y, a = 0, x2 = 0, y2 = 0) {
  if (m.fx.length < 120) m.fx.push({ type, x, y, a, x2, y2 });
}

export function damage(m, target, amount, source) {
  if (target.dead || m.over || !vulnerable(m, target)) return;
  if (target.kind === 'hero') {
    const ctx = target.ctx;
    if (ghosted(ctx) || target.untouchable > 0) return;
    amount *= 100 / (100 + target.armor * 6);
    const soaked = Math.min(ctx.shield, amount);
    ctx.shield -= soaked;
    amount -= soaked;
    emit(m, FX.hurt, target.x, target.y, amount, target.isPlayer ? 1 : 0);
    if (source?.kind === 'hero') target.hurtBy.set(source, m.t);
    /* towers turn on whoever attacks a hero under them */
    if (source?.kind === 'hero') source.aggro = 2;
  }
  target.hp -= amount;
  target.flash = 0.12;
  emit(m, FX.hit, target.x, target.y, amount, source === m.player ? 1 : 0);
  if (target.hp <= 0) kill(m, target, source);
}

export function reward(m, hero, gold, xp) {
  hero.gold += Math.round(gold);
  hero.xp += xp;
  while (hero.level < MAX_LEVEL && hero.xp >= hero.xpNext) {
    hero.xp -= hero.xpNext;
    hero.level++;
    hero.xpNext = heroXp(hero.level);
    hero.maxHp += 55; hero.hp += 55; hero.damage += 4; hero.armor += 0.4;
    hero.ctx.maxMana += 12; hero.ctx.manaRegen += 0.35;
    if (hero.isPlayer) emit(m, FX.levelup, hero.x, hero.y);
  }
}

function kill(m, u, source) {
  u.dead = true;
  u.hp = 0;
  /* the story keeps its own books */
  if (m.onKill) { emit(m, FX.pop, u.x, u.y, 1.6, u.team); m.onKill(u, source); return; }
  emit(m, u.kind === 'hero' || UNITS[u.kind]?.structure ? FX.slam : FX.pop, u.x, u.y, u.kind === 'keep' ? 8 : u.kind === 'tower' ? 3.5 : 1.6, u.team);
  const side = 1 - u.team;
  const near = m.heroes.filter(h => h.team === side && !h.dead && Math.hypot(h.x - u.x, h.y - u.y) < 11);
  if (u.kind === 'hero') {
    const killer = source?.kind === 'hero' ? source : [...u.hurtBy.keys()].pop();
    m.kills[side]++;
    u.deaths++;
    u.respawn = 4 + u.level * 1.6;
    u.ctx.effects.length = 0; u.ctx.buffs.length = 0; u.ctx.shield = 0; u.ctx.dash = null;
    if (killer) { killer.kills++; reward(m, killer, 170 + u.level * 12, 90 + u.level * 14); }
    for (const [h, at] of u.hurtBy) if (h !== killer && m.t - at < 8) { h.assists++; reward(m, h, 80, 60); }
    u.hurtBy.clear();
    return;
  }
  const def = UNITS[u.kind];
  if (u.kind === 'tower') {
    for (const h of m.heroes) if (h.team === side) reward(m, h, def.gold, def.xp);
    emit(m, FX.warn, u.x, u.y, u.team);
  } else if (u.kind === 'keep') {
    m.over = true;
    m.winner = side;
  } else {
    for (const h of near) reward(m, h, h === source ? def.gold : def.gold * 0.5, def.xp / Math.max(1, near.length * 0.7));
  }
}

export function buyItem(m, hero, id) {
  const item = ITEMS.find(i => i.id === id);
  if (!item || hero.items.length >= SLOTS || hero.gold < item.cost) return false;
  hero.gold -= item.cost;
  hero.items.push(id);
  const v = item.value;
  if (item.stat === 'damage') hero.damage += v;
  else if (item.stat === 'speed') hero.speed += v / (1 + hero.items.filter(i => i === id).length - 1);
  else if (item.stat === 'armor') hero.armor += v;
  else if (item.stat === 'hp') { hero.maxHp += v; hero.hp += v; }
  else if (item.stat === 'mana') { hero.ctx.manaRegen += v; hero.ctx.maxMana += 40; }
  else if (item.stat === 'haste') hero.ctx.stats.cooldown *= 1 - v;
  return true;
}

/* ---------- the ability bridge ---------- */
export function snapshot() {
  return {
    n: 0, x: new Float32Array(POOL), y: new Float32Array(POOL), stun: new Float32Array(POOL), slow: new Float32Array(POOL),
    slowK: new Float32Array(POOL), x0: new Float32Array(POOL), y0: new Float32Array(POOL), type: new Uint8Array(POOL), dead: new Uint8Array(POOL), uid: new Int32Array(POOL),
    unit: new Array(POOL), grid: createGrid(POOL),
  };
}
/* foes[t] holds what team t can hit: the other team's living, vulnerable units */
export function takeSnapshots(m) {
  for (let team = 0; team < 2; team++) {
    const f = m.foes[team];
    f.n = 0;
    f.grid.clear();
    for (const u of m.units) {
      if (u.dead || u.team === team || f.n >= POOL || !vulnerable(m, u)) continue;
      const i = f.n++;
      f.x[i] = f.x0[i] = u.x; f.y[i] = f.y0[i] = u.y; f.stun[i] = f.slow[i] = f.slowK[i] = 0;
      f.type[i] = u.kind === 'hero' ? 1 : u.boss ? 3 : UNITS[u.kind]?.structure ? 2 : 0;
      f.dead[i] = 0; f.uid[i] = u.uid; f.unit[i] = u;
      f.grid.insert(i, u.x, u.y);
    }
  }
}
/* Only what the abilities changed goes back: units have moved since the snapshot. */
export function writeBack(m) {
  for (let team = 0; team < 2; team++) {
    const f = m.foes[team];
    for (let i = 0; i < f.n; i++) {
      const u = f.unit[i];
      if (u.dead || f.type[i] === 2) continue;
      u.x += f.x[i] - f.x0[i]; u.y += f.y[i] - f.y0[i];
      f.x0[i] = f.x[i]; f.y0[i] = f.y[i];
      u.stun = Math.max(u.stun, f.stun[i]);
      u.slow = Math.max(u.slow, f.slow[i]);
      if (u.slow > 0) u.slowK = Math.max(u.slowK, f.slowK[i]);
      f.stun[i] = f.slow[i] = f.slowK[i] = 0;
    }
  }
}
function hitSnapshot(ctx, i, base) {
  const f = ctx.enemies, u = f.unit[i];
  if (f.dead[i]) return;
  /* siege: abilities only scratch walls */
  damage(ctx.owner, u, base * (f.type[i] === 2 ? 0.35 : 1), ctx.hero);
  if (u.dead) f.dead[i] = 1;
}
const API = {
  FX,
  emit: (ctx, type, x, y, a) => emit(ctx.owner, type, x, y, a),
  hitEnemy: (ctx, i, dmg) => hitSnapshot(ctx, i, dmg),
  defOf: type => KIND[type],
  areaHit(ctx, x, y, r, dmg, knock, stun = 0, slow = 0, slowK = 0) {
    const f = ctx.enemies, n = ctx.grid.query(x, y, r + 1.6, ctx.buf), found = Array.from(ctx.buf.subarray(0, n));
    for (const i of found) {
      if (f.dead[i]) continue;
      const dx = f.x[i] - x, dy = f.y[i] - y, d = Math.hypot(dx, dy) || 1;
      if (d > r + KIND[f.type[i]].radius) continue;
      if (stun) f.stun[i] = Math.max(f.stun[i], stun);
      if (slow) { f.slow[i] = slow; f.slowK[i] = Math.max(f.slowK[i], slowK); }
      if (knock && f.type[i] !== 2) { f.x[i] += (dx / d) * knock * 0.1; f.y[i] += (dy / d) * knock * 0.1; }
      hitSnapshot(ctx, i, dmg);
    }
  },
  shoot(ctx, x, y, vx, vy, dmg) {
    const f = ctx.enemies;
    let best = -1, bd = 169;
    for (let i = 0; i < f.n; i++) {
      if (f.dead[i]) continue;
      const d = (f.x[i] - x) ** 2 + (f.y[i] - y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) ctx.owner.shots.push({ x, y, h: 1.8, speed: 20, target: f.unit[best], damage: dmg, source: ctx.hero, team: ctx.team });
  },
};

export function cast(m, hero, i) {
  if (hero.dead || hero.stun > 0) return false;
  hero.ctx.enemies = m.foes[hero.team];
  hero.ctx.grid = m.foes[hero.team].grid;
  const done = castAbility(hero.ctx, i, API);
  writeBack(m);
  return done;
}

/* ---------- movement and attacks ---------- */
export function moveToward(u, x, y, speed, dt, stop = 0) {
  const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy);
  if (d <= stop || d < 1e-3) return false;
  const s = Math.min(speed * dt, d - stop);
  u.x += (dx / d) * s; u.y += (dy / d) * s;
  u.face = Math.atan2(dx, dy);
  return true;
}

export function nearestFoe(m, u, range, filter) {
  let best = null, bd = Infinity;
  for (const o of m.units) {
    if (o.dead || o.team === u.team || !vulnerable(m, o)) continue;
    if (filter && !filter(o)) continue;
    const d = Math.hypot(o.x - u.x, o.y - u.y) - o.radius;
    if (d <= range && d < bd) { bd = d; best = o; }
  }
  return best;
}

/* Each captain attacks with their own weapon (the one they start with in Survivors).
   `splash` and `jumps` deal a share of the blow to others nearby. */
export const ATTACKS = {
  anchor: { swing: 0.32, splash: 1.7, share: 0.45 },
  crescent: { swing: 0.26, splash: 1.5, share: 0.45 },
  pan: { swing: 0.42, splash: 1, share: 0.4 },
  harpoon: { speed: 26, splash: 1.5, share: 0.45 },
  spark: { jumps: 2, share: 0.5 },
  ink: { speed: 13, splash: 1.7, share: 0.4, slow: 0.25 },
  turret: { speed: 22, side: 0.9 },
  wisps: { speed: 15 },
};
export const attackOf = u => crewById(u.crew).weapon;

const others = (m, u, from, range, skip) => m.units.filter(o => !o.dead && o.team !== u.team && !skip.has(o) && !UNITS[o.kind]?.structure && Math.hypot(o.x - from.x, o.y - from.y) <= range + o.radius);

/* the blow lands: the target, then whoever the weapon also catches */
function strike(m, u, target, amount, style) {
  const def = ATTACKS[style];
  if (def.splash) {
    for (const o of others(m, u, target, def.splash, new Set([target]))) {
      damage(m, o, amount * def.share, u);
      if (def.slow) { o.slow = Math.max(o.slow, 1.2); o.slowK = Math.max(o.slowK, def.slow); }
    }
  }
  if (def.slow && !UNITS[target.kind]?.structure) { target.slow = Math.max(target.slow, 1.2); target.slowK = Math.max(target.slowK, def.slow); }
  damage(m, target, amount, u);
}

function heroAttack(m, u, target) {
  const style = attackOf(u), def = ATTACKS[style];
  const amount = u.damage * (UNITS[target.kind]?.structure ? 0.9 : 1);
  const dir = Math.atan2(target.y - u.y, target.x - u.x);
  if (def.swing) {
    m.swings.push({ style, owner: u, x: u.x, y: u.y, tx: target.x, ty: target.y, t: 0, dur: def.swing });
    strike(m, u, target, amount, style);
  } else if (def.jumps) {
    let from = u, next = target, dealt = amount;
    const hit = new Set();
    for (let k = 0; next && k <= def.jumps; k++) {
      emit(m, FX.bolt, from.x, from.y, 0, next.x, next.y);
      hit.add(next);
      damage(m, next, dealt, u);
      from = next;
      dealt = amount * def.share;
      next = others(m, u, from, 3.2, hit)[0];
    }
  } else {
    const side = def.side || 0;
    const x = u.x - Math.sin(dir) * side, y = u.y + Math.cos(dir) * side;
    if (side) m.swings.push({ style, owner: u, x, y, tx: target.x, ty: target.y, t: 0, dur: 0.6 });
    m.shots.push({ x, y, h: side ? 0.6 : 0.9, speed: def.speed, target, damage: amount, source: u, team: u.team, style });
  }
}

export function attack(m, u, target, ranged) {
  u.cd = u.cooldown;
  u.face = Math.atan2(target.x - u.x, target.y - u.y);
  u.swing = 0.2;
  if (u.kind === 'hero') heroAttack(m, u, target);
  else if (ranged) m.shots.push({ x: u.x, y: u.y, h: u.kind === 'tower' ? 3.4 : u.kind === 'keep' ? 4 : 0.8, speed: 14, target, damage: u.damage, source: u, team: u.team });
  else damage(m, target, u.damage, u);
}

function updateCreep(m, u, dt) {
  let target = u.target;
  const sight = UNITS[u.kind].sight;
  if (!target || target.dead || !vulnerable(m, target) || Math.hypot(target.x - u.x, target.y - u.y) > sight + 3) {
    u.target = target = nearestFoe(m, u, sight, o => o.kind !== 'hero') || nearestFoe(m, u, sight * 0.6);
  }
  if (target) {
    const reach = u.range + target.radius;
    if (Math.hypot(target.x - u.x, target.y - u.y) <= reach) { if (u.cd <= 0) attack(m, u, target, u.kind === 'ranged'); }
    else moveToward(u, target.x, target.y, u.speed * (1 - u.slowK), dt, reach * 0.9);
    return;
  }
  const d = laneProject(u.lane, u.x, u.y) + (u.team ? -2.5 : 2.5);
  const [x, y] = lanePoint(u.lane, d);
  moveToward(u, x + u.off, y + u.off, u.speed * (1 - u.slowK), dt);
}

function updateStructure(m, u) {
  if (u.cd > 0) return;
  const inRange = o => Math.hypot(o.x - u.x, o.y - u.y) <= u.range + o.radius;
  let target = nearestFoe(m, u, u.range, o => o.kind === 'hero' && o.aggro > 0);
  if (!target) target = u.target && !u.target.dead && inRange(u.target) && u.target.kind !== 'hero' ? u.target : nearestFoe(m, u, u.range, o => o.kind !== 'hero') || nearestFoe(m, u, u.range);
  u.target = target;
  if (target) attack(m, u, target, true);
}

function respawn(m, h) {
  h.dead = false;
  h.hp = h.maxHp;
  [h.x, h.y] = spawnPoint(h.team);
  h.ctx.mana = h.ctx.maxMana;
  h.stun = h.slow = h.slowK = 0;
  h.target = null;
}

export function updateHero(m, h, input, dt) {
  const ctx = h.ctx;
  ctx.enemies = m.foes[h.team];
  ctx.grid = m.foes[h.team].grid;
  let mx = input?.x || 0, my = input?.y || 0;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  const moving = len > 0.08 && h.stun <= 0;
  ctx.player.moving = moving;
  h.moving = moving;
  if (moving) {
    ctx.player.fx = mx / len; ctx.player.fy = my / len;
    if (!ctx.dash) {
      const speed = h.speed * (1 + buffSum(ctx, 'speed')) * (1 - h.slowK);
      h.x += mx * speed * dt; h.y += my * speed * dt;
      h.face = Math.atan2(mx, my);
    }
  }
  if (input?.cast && h.stun <= 0) for (let i = 0; i < 4; i++) if (input.cast & (1 << i)) castAbility(ctx, i, API);
  updateAbilities(ctx, API, dt);
  /* basic attack: automatic, whenever something is in reach (captains first) */
  if (h.cd <= 0 && h.stun <= 0 && !ctx.dash) {
    const target = nearestFoe(m, h, h.range, o => o.kind === 'hero') || nearestFoe(m, h, h.range, o => o.kind !== 'tower' && o.kind !== 'keep') || nearestFoe(m, h, h.range);
    if (target) {
      const dealt = h.damage;
      h.damage = dealt * (1 + buffSum(ctx, 'might'));
      attack(m, h, target, h.range > 3);
      h.damage = dealt;
      h.cd = h.cooldown / (1 + buffSum(ctx, 'haste'));
    }
  }
  /* the home fountain heals; the enemy's burns */
  for (let team = 0; team < 2 && !m.story; team++) {
    if (Math.hypot(h.x - BASES[team][0], h.y - BASES[team][1]) > 6) continue;
    if (team === h.team) { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.14 * dt); ctx.mana = Math.min(ctx.maxMana, ctx.mana + ctx.maxMana * 0.14 * dt); }
    else { h.hp -= 250 * dt; if (h.hp <= 0) kill(m, h, null); }
  }
  h.hp = Math.min(h.maxHp, h.hp + (2 + h.level * 0.3) * dt);
}

function spawnWave(m) {
  m.waves++;
  const grow = 1 + (m.waves - 1) * WAVE.grow;
  for (let team = 0; team < 2; team++) {
    for (let lane = 0; lane < 3; lane++) {
      /* a lane whose enemy towers have all fallen gets reinforced troops */
      const broken = !m.units.some(o => o.kind === 'tower' && o.team !== team && o.lane === lane && !o.dead);
      for (let k = 0; k < WAVE.melee + WAVE.ranged; k++) {
        const kind = k < WAVE.melee ? 'melee' : 'ranged';
        const start = lanePoint(lane, team ? laneLength(lane) - 3 - k * 0.8 : 3 + k * 0.8);
        const u = addUnit(m, kind, team, start[0], start[1], { lane, off: m.rng.range(-0.8, 0.8) });
        const f = grow * (broken ? 1.5 : 1);
        u.hp = u.maxHp = UNITS[kind].hp * f;
        u.damage = UNITS[kind].damage * f;
      }
    }
  }
}

/* soldiers and heroes do not stand inside each other or inside walls */
export function separate(m) {
  const list = m.units;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.dead || UNITS[a.kind]?.structure) continue;
    for (const b of list) {
      if (b === a || b.dead) continue;
      const dx = a.x - b.x, dy = a.y - b.y, r = a.radius + b.radius;
      if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
      const d = Math.hypot(dx, dy);
      if (d >= r || d < 1e-4) continue;
      const push = (UNITS[b.kind]?.structure ? 1 : 0.4) * (r - d) / d;
      a.x += dx * push; a.y += dy * push;
    }
    const [w, h] = m.bounds || [HALF, HALF];
    a.x = Math.max(-w, Math.min(w, a.x));
    a.y = Math.max(-h, Math.min(h, a.y));
  }
}

/* projectiles fly and weapon swings play out */
export function tickShots(m, dt) {
  for (const s of m.shots) {
    const t = s.target;
    if (t.dead) { s.done = true; continue; }
    const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy);
    if (d <= s.speed * dt + 0.2) { s.done = true; if (s.style) strike(m, s.source, t, s.damage, s.style); else damage(m, t, s.damage, s.source); continue; }
    s.x += (dx / d) * s.speed * dt; s.y += (dy / d) * s.speed * dt;
  }
  m.shots = m.shots.filter(s => !s.done);
  for (const w of m.swings) w.t += dt;
  m.swings = m.swings.filter(w => w.t < w.dur);
}

/* `input` steers the player's hero: { x, y, cast } (bits 1, 2, 4 and 8 for the Ultimate) */
export function step(m, input, dt = STEP) {
  if (m.over) return;
  m.t += dt;
  if (m.t >= m.waveAt) { m.waveAt += WAVE.every; spawnWave(m); }
  takeSnapshots(m);
  for (const u of m.units) {
    u.flash = Math.max(0, u.flash - dt);
    u.cd -= dt;
    if (u.swing > 0) u.swing -= dt;
  }
  for (const h of m.heroes) {
    if (h.dead) { h.respawn -= dt; if (h.respawn <= 0) respawn(m, h); continue; }
    h.aggro = Math.max(0, h.aggro - dt);
    updateHero(m, h, h.isPlayer && !m.auto ? input : heroAI(m, h, dt), dt);
  }
  /* abilities moved, stunned or slowed things through the snapshots */
  writeBack(m);
  for (const u of m.units) {
    if (u.dead) continue;
    if (u.stun > 0) { u.stun -= dt; if (u.kind !== 'hero') continue; }
    if (u.slow > 0) u.slow -= dt; else u.slowK = 0;
    if (u.kind === 'melee' || u.kind === 'ranged') updateCreep(m, u, dt);
    else if (UNITS[u.kind]?.structure) updateStructure(m, u);
  }
  tickShots(m, dt);
  separate(m);
  /* fallen soldiers are forgotten; heroes and ruins stay */
  m.units = m.units.filter(u => !u.dead || u.kind === 'hero' || u.kind === 'tower' || u.kind === 'keep');
}

/* doubloons for the harbour */
export const warReward = m => Math.round((m.winner === 0 ? 120 : 20) + m.player.kills * 8 + m.player.assists * 4 + (6 - towersLeft(m, 1)) * 10);
