/* Vetralia — simulazione della partita, senza grafica né DOM.
   Tutto ciò che la grafica e l'audio devono sapere passa da `m.events`. */

import { RULES, SPRING, HEROES, LEVELS, LINES, SLOW } from './config.js';
import { BASES, SPAWNS, GEAR_SPOTS, collide, clearLine, walkable, nearestFree, blocksShots, toCell } from './map.js';

export const NO_INPUT = Object.freeze({ mx: 0, mz: 0, ax: 0, az: 0, reach: 1, fire: false, tap: false, full: false, wind: false });

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Ogni linea parte sempre dallo stesso posto, a specchio nelle due squadre:
   con posti diversi una squadra vinceva due volte su tre. */
const SPOT = [1, 0, 2];
export const lineOf = (hero) => LINES.findIndex((l) => l.includes(hero));

function makeUnit(id, team, hero, human, level) {
  const slot = SPOT[lineOf(hero)];
  const s = SPAWNS[team][slot];
  return {
    id, team, slot, hero, def: HEROES[hero], human, level,
    x: s.x, z: s.z, vx: 0, vz: 0, face: team ? -Math.PI / 2 : Math.PI / 2,
    hp: HEROES[hero].hp, maxHp: HEROES[hero].hp, alive: true, respawn: 0, safe: RULES.spawnShield,
    spring: SPRING.max, winding: 0, jam: 0, cool: 0, charge: 0, gears: 0, work: 0, working: null,
    sinceHit: 99, shield: 0, shieldT: 0, buffer: 0, slowT: 0, flooded: 0,
    stats: { healed: 0, kos: 0, falls: 0, placed: 0, stolen: 0, damage: 0 }, brain: null
  };
}

/**
 * @param {{seed?:number, hero?:string, level?:string, demo?:boolean}} opts
 *   `demo` affida ai bot anche l'eroe del giocatore; `mates` e `foes` fissano
 *   le squadre, altrimenti sorteggiate una linea alla volta.
 */
export function createMatch({ seed = 1, hero = 'ottavia', level = 'apprentice', demo = false, allyLevel = 'veteran', mates = null, foes: rivals = null } = {}) {
  const rand = rng(seed);
  const pick = (line) => line[Math.floor(rand() * line.length)];
  mates ||= LINES.filter((l) => !l.includes(hero)).map(pick);
  rivals ||= LINES.map(pick);
  const units = [
    makeUnit(0, 0, hero, !demo, LEVELS[allyLevel]),
    makeUnit(1, 0, mates[0], false, LEVELS[allyLevel]),
    makeUnit(2, 0, mates[1], false, LEVELS[allyLevel]),
    ...rivals.map((h, i) => makeUnit(3 + i, 1, h, false, LEVELS[level]))
  ];
  const m = {
    rand, t: 0, left: RULES.time, units, level, nextId: 1,
    shots: [], lobs: [], pools: [], rains: [], mirrors: [], tides: [], gears: [], score: [0, 0],
    eject: 3, events: [], over: null, overtime: false
  };
  for (const p of GEAR_SPOTS) dropGear(m, p.x, p.z);
  return m;
}

export const foes = (m, u) => m.units.filter((o) => o.team !== u.team && o.alive);

function dropGear(m, x, z, from = null) {
  const p = collide(walkable(x, z) ? { x, z } : nearestFree(x, z), 0.35);
  m.gears.push({ id: m.nextId++, x: p.x, z: p.z, wait: from ? 0.7 : 0, fx: from ? from.x : p.x, fz: from ? from.z : p.z, age: 0 });
}

function hurt(m, target, amount, by) {
  if (!target.alive || target.safe > 0 || m.over) return;
  const dmg = amount * (by && !by.human ? by.level.damage : 1);
  const real = Math.min(target.hp, dmg);
  target.hp -= dmg;
  target.sinceHit = 0;
  target.jam = SPRING.jam;
  target.work *= 0.5;   // un colpo disturba il lavoro, non lo annulla
  if (by) {
    by.stats.damage += real;
    by.charge = Math.min(1, by.charge + real / RULES.fullCharge);
  }
  m.events.push({ type: 'hit', unit: target.id, by: by ? by.id : -1, amount: Math.round(dmg), x: target.x, z: target.z });
  if (target.hp > 0) return;
  target.hp = 0; target.alive = false; target.respawn = RULES.respawn; target.stats.falls++;
  if (by) by.stats.kos++;
  for (let i = 0; i < target.gears; i++) {
    const a = m.rand() * Math.PI * 2;
    dropGear(m, target.x + Math.cos(a) * 0.9, target.z + Math.sin(a) * 0.9, target);
  }
  target.gears = 0; target.shieldT = 0; target.winding = 0;
  m.events.push({ type: 'ko', unit: target.id, by: by ? by.id : -1, x: target.x, z: target.z });
}

/** Nemico più vicino a tiro; `los` esclude chi è dietro un muro. */
export function nearestFoe(m, u, range, los = true) {
  let best = null, bd = range;
  for (const o of foes(m, u)) {
    const d = Math.hypot(o.x - u.x, o.z - u.z);
    if (d < bd && o.safe <= 0 && (!los || clearLine(u.x, u.z, o.x, o.z))) { bd = d; best = o; }
  }
  return best;
}

/** Per chi cura: il compagno ferito da soccorrere, se è più urgente del nemico. */
export function supportTarget(m, u) {
  const a = u.def.attack;
  if (!a.heal) return null;
  let best = null, low = 0.92;
  for (const o of m.units) {
    if (o === u || o.team !== u.team || !o.alive || o.hp / o.maxHp >= low) continue;
    if (Math.hypot(o.x - u.x, o.z - u.z) < a.range && clearLine(u.x, u.z, o.x, o.z)) { low = o.hp / o.maxHp; best = o; }
  }
  return best && (low < 0.55 || !nearestFoe(m, u, a.range)) ? best : null;
}

function mend(m, by, o, amount) {
  const real = Math.min(o.maxHp - o.hp, amount);
  if (real <= 0) return;
  o.hp += real;
  by.stats.healed += real;
  by.charge = Math.min(1, by.charge + real / RULES.fullCharge);
  m.events.push({ type: 'heal', unit: o.id, by: by.id, amount: real, x: o.x, z: o.z });
}

/** Getto di vapore: colpisce subito tutto ciò che sta nel cono. */
function steam(m, u, a) {
  for (const o of m.units) {
    if (o === u || !o.alive) continue;
    const dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz);
    const off = Math.atan2(dx, dz) - u.face;
    if (d > a.range + o.def.radius || (d > 0.9 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > a.arc) || !clearLine(u.x, u.z, o.x, o.z)) continue;
    if (o.team === u.team) mend(m, u, o, a.heal);
    else if (shielded(o, u.x, u.z)) soak(m, o, a.damage);
    else hurt(m, o, a.damage, u);
  }
}

function aimFor(m, u, input, range, lob) {
  let ax = input.ax, az = input.az;
  const len = Math.hypot(ax, az);
  if (len > 0.01) {
    ax /= len; az /= len;
    if (!lob) return { ax, az, dist: range };
    // chi lancia ad arco aggancia il bersaglio vicino alla linea di mira
    if (input.point) return { ax, az, dist: Math.min(range, input.point) };
    let best = null, off = 0.3;
    for (const o of foes(m, u)) {
      const dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz);
      const a = Math.acos(Math.max(-1, Math.min(1, (dx * ax + dz * az) / (d || 1))));
      if (d <= range && a < off) { off = a; best = { ax: dx / d, az: dz / d, dist: d }; }
    }
    return best || { ax, az, dist: range * Math.max(0.35, input.reach) };
  }
  const o = supportTarget(m, u) || nearestFoe(m, u, range * 1.15, !lob);
  if (o) { const d = Math.hypot(o.x - u.x, o.z - u.z) || 1; return { ax: (o.x - u.x) / d, az: (o.z - u.z) / d, dist: Math.min(range, d) }; }
  return { ax: Math.sin(u.face), az: Math.cos(u.face), dist: range * 0.7 };
}

function attack(m, u, input) {
  const a = u.def.attack;
  if (u.cool > 0) return;
  if (u.spring < a.cost) {
    if (u.human) m.events.push({ type: 'empty', unit: u.id });
    u.cool = 0.35;
    return;
  }
  const aim = aimFor(m, u, input, a.range, a.kind === 'lob');
  u.spring -= a.cost; u.cool = a.cooldown; u.safe = 0; u.winding = 0;
  u.face = Math.atan2(aim.ax, aim.az); u.aimHold = 0.35;
  if (a.kind === 'steam') steam(m, u, a);
  else if (a.kind === 'lob') {
    m.lobs.push({ id: m.nextId++, by: u, x: u.x, z: u.z, tx: u.x + aim.ax * aim.dist, tz: u.z + aim.az * aim.dist, t: 0, dur: Math.max(0.3, aim.dist / a.speed), blast: a.blast, damage: a.damage, pool: a.pool });
  } else {
    for (let i = 0; i < a.count; i++) {
      const k = a.count > 1 ? i / (a.count - 1) - 0.5 : 0;
      const ang = u.face + k * a.spread, side = a.kind === 'twin' ? k * 0.44 : 0;
      const sx = Math.sin(ang), sz = Math.cos(ang);
      m.shots.push({ id: m.nextId++, by: u, x: u.x + sx * 0.35 + sz * side, z: u.z + sz * 0.35 - sx * side, dx: sx, dz: sz, speed: a.speed, left: a.range, damage: a.damage, r: a.radius, kind: a.kind, bounces: a.bounces || 0, slow: a.slow || 0 });
    }
  }
  m.events.push({ type: 'shoot', unit: u.id, kind: a.kind, x: u.x, z: u.z, face: u.face });
}

function fullMove(m, u, input) {
  if (u.charge < 1) return;
  const f = u.def.full;
  const aim = aimFor(m, u, input, f.range || f.distance || 6, f.kind === 'rain' || f.kind === 'tide');
  u.charge = 0; u.safe = 0; u.winding = 0; u.face = Math.atan2(aim.ax, aim.az); u.aimHold = 0.5;
  if (f.kind === 'shield') { u.shield = f.absorb; u.shieldT = f.duration; }
  if (f.kind === 'rain') m.rains.push({ id: m.nextId++, by: u, x: u.x + aim.ax * aim.dist, z: u.z + aim.az * aim.dist, left: f.drops, t: 0.35, f });
  if (f.kind === 'tide') m.tides.push({ id: m.nextId++, by: u, x: u.x + aim.ax * aim.dist, z: u.z + aim.az * aim.dist, r: f.radius, left: f.duration, dur: f.duration, tick: 0.5, f });
  if (f.kind === 'mirror') {
    m.mirrors = m.mirrors.filter((k) => k.by !== u);
    m.mirrors.push({ id: m.nextId++, by: u, x: u.x + aim.ax * f.reach, z: u.z + aim.az * f.reach, r: f.radius, left: f.duration });
  }
  if (f.kind === 'rewind') for (const o of m.units) {
    if (o.team !== u.team || !o.alive) continue;
    o.spring = SPRING.max; o.slowT = 0; o.jam = 0;
    mend(m, u, o, f.heal);
    m.events.push({ type: 'rewound', unit: o.id, x: o.x, z: o.z });
  }
  if (f.kind === 'rewind') u.charge = 0;   // la cura della Mossa non ricarica la Mossa
  if (f.kind === 'shift') {
    const fx = u.x, fz = u.z;
    let d = f.distance;
    // oltre un muro sì, dentro un muro no
    while (d > 0.5 && !walkable(fx + aim.ax * d, fz + aim.az * d)) d -= 0.25;
    if (d > 0.5) { u.x = fx + aim.ax * d; u.z = fz + aim.az * d; collide(u, u.def.radius); }
    for (const o of foes(m, u)) {
      const k = Math.max(0, Math.min(d, (o.x - fx) * aim.ax + (o.z - fz) * aim.az));
      if (Math.hypot(o.x - fx - aim.ax * k, o.z - fz - aim.az * k) < f.width + o.def.radius) hurt(m, o, f.damage, u);
    }
    m.events.push({ type: 'shift', unit: u.id, x: fx, z: fz, x2: u.x, z2: u.z });
  }
  m.events.push({ type: 'full', unit: u.id, kind: f.kind, x: u.x, z: u.z });
}

/** Vero se lo scudo a lamelle di `u` copre la direzione da cui arriva il colpo. */
export function shielded(u, fromX, fromZ) {
  if (u.shieldT <= 0 || u.shield <= 0) return false;
  const a = Math.atan2(fromX - u.x, fromZ - u.z);
  const d = Math.atan2(Math.sin(a - u.face), Math.cos(a - u.face));
  return Math.abs(d) < u.def.full.arc;
}

function soak(m, u, dmg) {
  u.shield -= dmg;
  m.events.push({ type: 'clang', unit: u.id, x: u.x, z: u.z });
  if (u.shield <= 0) u.shieldT = 0;
}

function burst(m, x, z, r, damage, by) {
  for (const o of foes(m, by)) {
    if (Math.hypot(o.x - x, o.z - z) < r + o.def.radius) {
      if (shielded(o, x, z)) soak(m, o, damage); else hurt(m, o, damage, by);
    }
  }
}

function stepUnit(m, u, input, dt) {
  if (!u.alive) {
    u.respawn -= dt;
    if (u.respawn <= 0) {
      const s = SPAWNS[u.team][u.slot];
      Object.assign(u, { x: s.x, z: s.z, vx: 0, vz: 0, hp: u.maxHp, alive: true, spring: SPRING.max, safe: RULES.spawnShield, sinceHit: 99, jam: 0, slowT: 0, flooded: 0, work: 0, working: null, face: u.team ? -Math.PI / 2 : Math.PI / 2 });
      m.events.push({ type: 'spawn', unit: u.id, x: u.x, z: u.z });
    }
    return;
  }
  u.cool = Math.max(0, u.cool - dt); u.safe = Math.max(0, u.safe - dt); u.jam = Math.max(0, u.jam - dt);
  u.shieldT = Math.max(0, u.shieldT - dt); u.aimHold = Math.max(0, (u.aimHold || 0) - dt); u.sinceHit += dt;
  u.slowT = Math.max(0, u.slowT - dt); u.flooded = Math.max(0, u.flooded - dt);
  if (u.sinceHit > RULES.healDelay && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * RULES.healRate * dt);

  // un tocco dato a colpo ancora in ricarica resta valido per un istante
  u.buffer = input.tap ? 0.25 : Math.max(0, u.buffer - dt);

  let mx = input.mx, mz = input.mz;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  if (input.wind) { mx = 0; mz = 0; }
  const moving = Math.hypot(mx, mz) > 0.05;

  if (input.wind && u.spring < SPRING.max) {
    if (u.jam <= 0 && !u.flooded) {
      u.winding += dt;
      if (u.winding > SPRING.windDelay) u.spring += SPRING.windGain * dt;
    }
  } else {
    u.winding = 0;
    u.spring += (moving ? -SPRING.moveCost * Math.min(1, len) : u.flooded ? 0 : SPRING.idleGain) * dt;
  }
  u.spring = Math.max(0, Math.min(SPRING.max, u.spring));

  const speed = u.def.speed * (1 - u.gears * RULES.carrySlow) * (u.spring <= 0 ? SPRING.emptySpeed : 1) * (u.slowT > 0 ? SLOW : 1);
  const k = 1 - Math.exp(-14 * dt);
  u.vx += (mx * speed - u.vx) * k; u.vz += (mz * speed - u.vz) * k;
  u.x += u.vx * dt; u.z += u.vz * dt;
  collide(u, u.def.radius);

  if (Math.hypot(input.ax, input.az) > 0.01) u.face = Math.atan2(input.ax, input.az);
  else if (moving && !u.aimHold) u.face = Math.atan2(mx, mz);

  if (input.full) fullMove(m, u, input);
  if (!input.wind && (input.fire || u.buffer > 0) && u.cool <= 0) { attack(m, u, input); u.buffer = 0; }

  // raccolta
  if (u.gears < RULES.carryMax) {
    const i = m.gears.findIndex((g) => g.wait <= 0 && Math.hypot(g.x - u.x, g.z - u.z) < u.def.radius + 0.5);
    if (i >= 0) { const g = m.gears.splice(i, 1)[0]; u.gears++; m.events.push({ type: 'pick', unit: u.id, x: g.x, z: g.z }); }
  }

  // carillon: si monta sul proprio, si ruba da quello avversario
  const own = BASES[u.team], foe = BASES[1 - u.team];
  const near = (b) => Math.hypot(b.x - u.x, b.z - u.z) < RULES.baseRadius;
  let job = null;
  if (u.gears > 0 && near(own)) job = 'place';
  else if (near(foe) && u.gears < RULES.carryMax && m.score[1 - u.team] > 0) job = 'steal';
  if (job !== u.working) { u.working = job; u.work = 0; }
  if (!job) return;
  u.work += dt / (job === 'place' ? RULES.placeTime : RULES.stealTime);
  if (u.work < 1) return;
  u.work = 0;
  if (job === 'place') {
    u.gears--; m.score[u.team]++; u.stats.placed++; u.charge = Math.min(1, u.charge + 0.1);
  } else {
    u.gears++; m.score[1 - u.team]--; u.stats.stolen++;
  }
  m.events.push({ type: job, unit: u.id, team: u.team, score: [...m.score], x: u.x, z: u.z });
}

function separate(m) {
  for (let i = 0; i < m.units.length; i++) for (let j = i + 1; j < m.units.length; j++) {
    const a = m.units[i], b = m.units[j];
    if (!a.alive || !b.alive) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, gap = a.def.radius + b.def.radius - d;
    if (gap <= 0) continue;
    a.x -= (dx / d) * gap * 0.5; a.z -= (dz / d) * gap * 0.5; b.x += (dx / d) * gap * 0.5; b.z += (dz / d) * gap * 0.5;
    collide(a, a.def.radius); collide(b, b.def.radius);
  }
}

/** Rimbalza sulla faccia della casella appena toccata. */
function reflect(s) {
  const wall = (x, z) => { const c = toCell(x, z); return blocksShots(c.cx, c.cz); };
  const hx = wall(s.x + s.dx * 0.4, s.z), hz = wall(s.x, s.z + s.dz * 0.4);
  if (hx || !hz) s.dx = -s.dx;
  if (hz || !hx) s.dz = -s.dz;
}

/** Tratti percorsi da un colpo che rimbalza, per disegnare la mira. */
export function tracePath(x, z, dx, dz, range, bounces) {
  const s = { x, z, dx, dz }, out = [{ x, z }];
  let left = range;
  while (left > 0) {
    s.x += s.dx * 0.1; s.z += s.dz * 0.1; left -= 0.1;
    const c = toCell(s.x, s.z);
    if (!blocksShots(c.cx, c.cz)) continue;
    s.x -= s.dx * 0.1; s.z -= s.dz * 0.1;
    if (bounces-- <= 0) break;
    out.push({ x: s.x, z: s.z }); reflect(s);
  }
  out.push({ x: s.x, z: s.z });
  return out;
}

function stepWorld(m, dt) {
  m.shots = m.shots.filter((s) => {
    const move = Math.min(s.left, s.speed * dt);
    s.x += s.dx * move; s.z += s.dz * move; s.left -= move;
    const { cx, cz } = toCell(s.x, s.z);
    if (blocksShots(cx, cz)) {
      if (s.bounces > 0) { s.x -= s.dx * move; s.z -= s.dz * move; reflect(s); s.bounces--; m.events.push({ type: 'ricochet', x: s.x, z: s.z }); return true; }
      m.events.push({ type: s.kind === 'bubble' ? 'pop' : 'spark', x: s.x, z: s.z });
      return false;
    }
    const mirror = m.mirrors.find((k) => k.by.team !== s.by.team && Math.hypot(k.x - s.x, k.z - s.z) < k.r);
    if (mirror) {
      // il colpo torna al mittente e ora appartiene a chi ha posato lo specchio
      const d = Math.hypot(s.by.x - s.x, s.by.z - s.z) || 1;
      s.dx = (s.by.x - s.x) / d; s.dz = (s.by.z - s.z) / d; s.by = mirror.by; s.left = Math.max(s.left, 8);
      m.events.push({ type: 'ricochet', x: s.x, z: s.z, mirror: true });
      return true;
    }
    for (const o of foes(m, s.by)) {
      const d = Math.hypot(o.x - s.x, o.z - s.z);
      if (o.shieldT > 0 && d < o.def.full.reach + s.r && shielded(o, s.x, s.z)) { soak(m, o, s.damage); return false; }
      if (d < o.def.radius + s.r) {
        if (s.slow && o.safe <= 0) o.slowT = s.slow;
        if (s.kind === 'bubble') m.events.push({ type: 'pop', x: s.x, z: s.z });
        hurt(m, o, s.damage, s.by);
        return false;
      }
    }
    return s.left > 1e-4;
  });

  m.lobs = m.lobs.filter((l) => {
    l.t += dt;
    if (l.t < l.dur) return true;
    burst(m, l.tx, l.tz, l.blast, l.damage, l.by);
    if (l.pool) m.pools.push({ id: m.nextId++, by: l.by, x: l.tx, z: l.tz, r: l.blast, left: l.pool, dur: l.pool, tick: 0.4 });
    m.events.push({ type: 'glass', x: l.tx, z: l.tz, r: l.blast });
    return false;
  });

  m.pools = m.pools.filter((p) => {
    p.left -= dt; p.tick -= dt;
    if (p.tick <= 0) {
      p.tick += 0.4;
      for (const o of foes(m, p.by)) if (Math.hypot(o.x - p.x, o.z - p.z) < p.r) hurt(m, o, p.by.def.attack.poolDps * 0.4, p.by);
    }
    return p.left > 0;
  });

  m.mirrors = m.mirrors.filter((k) => (k.left -= dt) > 0);
  m.tides = m.tides.filter((k) => {
    k.left -= dt; k.tick -= dt;
    const pulse = k.tick <= 0;
    if (pulse) k.tick += 0.5;
    for (const o of foes(m, k.by)) {
      if (o.safe > 0 || Math.hypot(o.x - k.x, o.z - k.z) > k.r) continue;
      o.flooded = 0.1;
      if (pulse) hurt(m, o, k.f.dps * 0.5, k.by);
    }
    return k.left > 0;
  });

  m.rains = m.rains.filter((r) => {
    r.t -= dt;
    if (r.t <= 0) {
      r.t += r.f.every; r.left--;
      const a = m.rand() * Math.PI * 2, d = Math.sqrt(m.rand()) * r.f.radius;
      const x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
      m.lobs.push({ id: m.nextId++, by: r.by, x, z, tx: x, tz: z, t: 0, dur: 0.45, blast: r.f.blast, damage: r.f.damage, pool: 0, sky: true });
    }
    return r.left > 0;
  });

  for (const g of m.gears) { g.wait = Math.max(0, g.wait - dt); g.age += dt; }
  m.eject -= dt;
  if (m.eject <= 0) {
    m.eject = RULES.ejectEvery;
    if (m.gears.length <= RULES.freeMax - 2) {
      // sempre in coppia e a specchio: nessuna squadra è favorita
      const z = (m.rand() * 2 - 1) * 6.5, x = 2.6 + m.rand() * 2.6;
      for (const s of [-1, 1]) dropGear(m, x * s, z, { x: 0, z: 0 });
      m.events.push({ type: 'eject', x: 0, z: 0 });
    }
  }
}

function finish(m, winner, reason) {
  m.over = { winner, reason };
  m.events.push({ type: 'over', winner, reason });
}

/** Avanza di `dt`. `inputs[id]` è il comando di ogni unità. */
export function step(m, dt, inputs) {
  if (m.over) return;
  m.t += dt;
  // ordine a sorte: chi arriva a pari merito su un ingranaggio non è sempre la stessa squadra
  const order = m.rand() < 0.5 ? m.units : [...m.units].reverse();
  for (const u of order) stepUnit(m, u, inputs[u.id] || NO_INPUT, dt);
  separate(m);
  stepWorld(m, dt);
  const [a, b] = m.score;
  if (a >= RULES.goal || b >= RULES.goal) return finish(m, a >= RULES.goal ? 0 : 1, 'melody');
  if (m.overtime) { if (a !== b) finish(m, a > b ? 0 : 1, 'overtime'); else if (m.t > RULES.time + 90) finish(m, -1, 'draw'); return; }
  m.left -= dt;
  if (m.left > 0) return;
  m.left = 0;
  if (a !== b) return finish(m, a > b ? 0 : 1, 'time');
  m.overtime = true;
  m.events.push({ type: 'overtime' });
}
