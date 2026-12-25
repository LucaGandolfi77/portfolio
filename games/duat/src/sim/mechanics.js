/* What makes each hour different: sandstorms, moving decks, reeds, sluices, quicksand, moulds, light
   and mirrors, sliding blocks, lamps, star bridges, altars, geysers and the defence of the barque.
   Every kind has init / step / offer (what you can touch) / on (messages). Pure logic: the state
   lives in `m` (one runtime object per mechanic) and the view only reads it. */
import { floorAt, groundAt, inRect, depthAt, blocked, clipBox, addBox, move } from './world.js';
import { damageEnemy, hurt, updateHazards, createEnemy, wrap } from './combat.js';

const near = (p, x, z, r) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r;
const floorById = (J, id) => J.world.floors.filter(f => f.id === id);

/* ---------------------------------------------------------------- storm */
/* calm, a second of warning, then a gust. Something solid within reach upwind is shelter. */
export const GUST = { calm: 4.6, warn: 1.3, blow: 2.4 };
export function sheltered(world, x, z, dx, dz, reach = 4.2) {
  /* upwind is against (dx, dz) */
  const ex = x - dx * reach, ez = z - dz * reach;
  for (const c of world.circles) {
    if (c.off || c.r < 0.7) continue;
    const t = Math.max(0, Math.min(1, ((c.x - x) * (ex - x) + (c.z - z) * (ez - z)) / (reach * reach)));
    if ((x + (ex - x) * t - c.x) ** 2 + (z + (ez - z) * t - c.z) ** 2 < (c.r + 0.35) ** 2) return true;
  }
  return blocked(world, x, z, ex, ez);
}
const storm = {
  init(J, m) { m.t = 0; m.phase = 'calm'; m.k = 0; },
  step(J, m, dt) {
    const { p, world } = J;
    m.inside = inRect(m, p.x, p.z);
    if (J.flag(m.offFlag)) { m.k = 0; m.phase = 'calm'; return; }
    m.t += dt;
    const L = GUST.calm + GUST.warn + GUST.blow, t = m.t % L;
    const ph = t < GUST.calm ? 'calm' : t < GUST.calm + GUST.warn ? 'warn' : 'blow';
    if (ph !== m.phase) { m.phase = ph; if (m.inside) J.ev.push({ type: 'gust', phase: ph }); if (ph === 'blow') for (const e of J.enemies) e.gusted = false; }
    const want = ph === 'blow' ? 1 : ph === 'warn' ? 0.35 : 0.1;
    m.k += (want - m.k) * Math.min(1, dt * 3);
    m.safe = m.inside && sheltered(world, p.x, p.z, m.dx, m.dz);
    if (ph !== 'blow') return;
    if (m.inside && !m.safe && p.state !== 'dead') {
      p.slow = Math.min(p.slow, 0.5);
      const k = p.state === 'guard' ? 0.35 : p.state === 'dodge' ? 0 : 1;
      move(world, p, m.dx * 2.6 * k * dt, m.dz * 2.6 * k * dt, p.radius);
      p.stamina = Math.max(0, p.stamina - 16 * k * dt);
      p.spentAt = p.clock;
      m.hurtT = (m.hurtT || 0) + dt * k;
      if (m.hurtT > 0.7) { m.hurtT = 0; hurt(p, 5, J.ev, false); }
    }
    /* whoever fights in the open is blinded too: shelter is a weapon */
    for (const e of J.enemies) {
      if (!e.alive || e.gusted || e.def.boss || e.def.passive || e.state !== 'chase' || !inRect(m, e.x, e.z)) continue;
      if (sheltered(world, e.x, e.z, m.dx, m.dz)) continue;
      e.gusted = true;
      e.state = 'stagger'; e.t = 0; e.staggerDur = 1.5; e.parried = true;
      J.ev.push({ type: 'blinded', target: e });
    }
  },
};

/* ---------------------------------------------------------------- moving decks */
/* m: { deck: [w, d], from, to, y, speed, flag (set on arrival), need (flag to board), talk, waves } */
const deck = {
  init(J, m) {
    const [w, d] = m.deck;
    m.at = J.spawnSide?.(m) ?? 0;                       // 0 at `from`, 1 at `to`
    m.k = m.at; m.dir = 0; m.vx = m.vz = 0;
    m.x = m.from.x + (m.to.x - m.from.x) * m.k; m.z = m.from.z + (m.to.z - m.from.z) * m.k;
    m.floor = { id: m.id, minX: m.x - w / 2, maxX: m.x + w / 2, minZ: m.z - d / 2, maxZ: m.z + d / 2, y0: m.y ?? 0, y1: m.y ?? 0, axis: 'z', off: false, deck: true };
    J.world.floors.push(m.floor);
    const B = J.world.bounds;
    for (const q of [m.from, m.to]) { B.minX = Math.min(B.minX, q.x - w / 2); B.maxX = Math.max(B.maxX, q.x + w / 2); B.minZ = Math.min(B.minZ, q.z - d / 2); B.maxZ = Math.max(B.maxZ, q.z + d / 2); }
    m.len = Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z);
    m.wave = 0;
  },
  go(J, m, dir) { m.dir = dir; m.wave = 0; J.ev.push({ type: 'deck-go', m }); },
  step(J, m, dt) {
    if (!m.dir) return;
    /* waits until the deck is clear of attackers when a wave has boarded */
    const foes = J.enemies.some(e => e.alive && e.onDeck === m.id);
    const w = m.waves?.[m.wave];
    const prog = m.dir > 0 ? m.k : 1 - m.k;
    if (w && prog >= w.at) {
      m.wave++;
      for (const s of w.foes) { const e = J.spawn({ ...s, x: m.x + s.x, z: m.z + s.z, y: m.floor.y0 }, { aggro: true }); e.onDeck = m.id; e.def = { ...e.def, leash: 999 }; }
      J.ev.push({ type: 'boarded', m });
    }
    const k0 = m.k;
    m.k = Math.max(0, Math.min(1, m.k + m.dir * (foes ? 0.25 : 1) * (m.speed ?? 3) * dt / m.len));
    const dx = (m.to.x - m.from.x) * (m.k - k0), dz = (m.to.z - m.from.z) * (m.k - k0);
    const f = m.floor;
    if (inRect(f, J.p.x, J.p.z)) { J.p.x += dx; J.p.z += dz; }
    for (const e of J.enemies) if (e.onDeck === m.id) { e.x += dx; e.z += dz; e.home.x += dx; e.home.z += dz; }
    f.minX += dx; f.maxX += dx; f.minZ += dz; f.maxZ += dz; m.x += dx; m.z += dz;
    if ((m.k >= 1 && m.dir > 0) || (m.k <= 0 && m.dir < 0)) { if (foes) return; m.at = m.k; m.dir = 0; if (m.flag) J.setFlag(m.flag); J.ev.push({ type: 'deck-stop', m }); }
  },
  offer(J, m, add) {
    if (m.dir) return;
    if (m.need && !J.flag(m.need)) return;
    if (inRect(m.floor, J.p.x, J.p.z, 0.2)) add({ x: m.x, z: m.z, r: 9, key: 'sail', bias: 1, fn: () => deck.go(J, m, m.at ? -1 : 1) });
    else {
      const far = m.at ? m.from : m.to, here = m.at ? m.to : m.from;
      if (near(J.p, far.x, far.z, 6)) add({ x: far.x, z: far.z, r: 6, key: 'callboat', fn: () => { deck.go(J, m, m.at ? -1 : 1); m.speedy = true; } });
      void here;
    }
  },
};

/* ---------------------------------------------------------------- reeds */
const reeds = {
  init(J, m) { m.in = false; },
  step(J, m) {
    const { p } = J;
    let hit = false;
    for (const r of m.rects) if (inRect(r, p.x, p.z)) { hit = true; break; }
    if (hit !== m.in) { m.in = hit; J.ev.push({ type: 'reeds', in: hit }); }
    const loud = ['light', 'heavy', 'leap', 'riposte', 'dodge', 'spell'].includes(p.state);
    if (hit && !loud) p.hidden = true;
  },
};

/* ---------------------------------------------------------------- lamps */
/* Lights to kindle. All lit: `flag`. With `order` they must follow the sequence; with `window` they
   go out again after so many seconds. */
const lamps = {
  init(J, m) { const done = J.flag(m.flag); m.lit = m.spots.map((s, i) => done || !!J.flag(`${m.id}_${i}`)); m.seq = []; m.t = 0; },
  step(J, m, dt) {
    if (!m.window || J.flag(m.flag) || !m.lit.some(Boolean)) return;
    m.t -= dt;
    if (m.t <= 0) { m.lit.fill(false); m.seq = []; J.ev.push({ type: 'lamps-out', m }); }
  },
  light(J, m, i) {
    if (m.lit[i]) return;
    m.lit[i] = true; m.seq.push(i);
    J.ev.push({ type: 'lamp', m, i, x: m.spots[i].x, z: m.spots[i].z, y: m.spots[i].y || 0 });
    if (m.order) {
      const n = m.seq.length - 1;
      if (m.order[n] !== i) { m.lit.fill(false); m.seq = []; J.ev.push({ type: 'lamps-out', m, wrong: true }); if (m.wrong) for (const s of m.wrong) J.spawn(s, { aggro: true }); return; }
    } else if (m.keep) J.setFlag(`${m.id}_${i}`);
    if (m.window && m.seq.length === 1) m.t = m.window;
    if (m.lit.every(Boolean)) { J.setFlag(m.flag); J.ev.push({ type: 'solved', m }); }
  },
  offer(J, m, add) {
    m.spots.forEach((s, i) => { if (!m.lit[i]) add({ x: s.x, z: s.z, y: s.y || 0, r: 2.3, key: m.verb || 'kindle', fn: () => lamps.light(J, m, i) }); });
  },
};

/* ---------------------------------------------------------------- sluices */
/* wheels set the height of the water; rafts float on it between two stops */
const sluice = {
  init(J, m) { m.level = J.state.flags[`${m.id}_level`] ?? m.start; if (m.calm !== undefined && m.level > m.calm) m.level = m.calm; /* a flood ends with the fight */ m.y = m.levels[m.level]; J.world.waterY = m.y; sluice.rafts(J, m); },
  rafts(J, m) { for (const r of m.rafts || []) for (const f of floorById(J, r.id)) { f.y0 = f.y1 = Math.max(r.lo, Math.min(r.hi, J.world.waterY + 0.18)); f.raft = true; } },
  set(J, m, level) { m.level = level; J.state.flags[`${m.id}_level`] = level; J.ev.push({ type: 'sluice', m, up: m.levels[level] > m.y }); },
  step(J, m, dt) {
    const want = m.levels[m.level];
    if (m.y === want) return;
    const { p, world } = J;
    m.y += Math.max(-1.1 * dt, Math.min(1.1 * dt, want - m.y));
    if (Math.abs(m.y - want) < 1e-3) m.y = want;
    world.waterY = m.y;
    sluice.rafts(J, m);
    const f = floorAt(world, p.x, p.z);
    if (f?.raft) p.y = f.y0;
  },
  offer(J, m, add) {
    for (const w of m.wheels) {
      const next = w.to !== undefined ? (m.level === w.to ? w.back ?? null : w.to) : (m.level + 1) % m.levels.length;
      if (next === null) continue;
      add({ x: w.x, z: w.z, y: w.y || 0, r: 2.3, key: m.levels[next] > m.levels[m.level] ? 'raise' : 'lower', fn: () => sluice.set(J, m, next) });
    }
  },
  on(J, m, msg, v) { if (msg === 'water' && m.boss) sluice.set(J, m, v); },
};

/* ---------------------------------------------------------------- quicksand */
const quicksand = {
  init(J, m) { m.sink = 0; },
  step(J, m, dt) {
    const { p } = J;
    let inn = false;
    for (const r of m.rects) if (inRect(r, p.x, p.z)) { inn = true; break; }
    if (inn && p.state !== 'dead' && p.state !== 'dodge') {
      p.slow = Math.min(p.slow, Math.max(0.28, 0.72 - m.sink * 0.35));
      m.sink += dt * 0.42;
      if (!m.warned) { m.warned = true; J.ev.push({ type: 'sinking' }); }
      if (m.sink >= 1) { m.sink = 0; J.fall(16, 'sand'); }
    } else if (inn) m.sink = Math.max(0, m.sink - dt * 1.2);
    else { m.sink = Math.max(0, m.sink - dt * 2); if (!m.sink) m.warned = false; }
    p.sink = m.sink;
    /* the sand drinks enemies as well */
    for (const e of J.enemies) if (e.alive && !e.def.boss && !e.def.flies && !e.def.sandborn && e.state !== 'idle' && m.rects.some(r => inRect(r, e.x, e.z))) {
      e.sink = (e.sink || 0) + dt * 0.35;
      if (e.sink > 1) damageEnemy(e, 9999, 0, J.ev, 'sand');
    }
  },
};

/* ---------------------------------------------------------------- moulds */
/* clay moulds that wake a servant every so often while somebody they fear is near; break the mould
   (it is an object with life), or drown the furnace that feeds them (flag) */
const moulds = {
  init(J, m) {
    m.t = m.first ?? 2;
    m.list = m.spots.map((s, i) => {
      const gone = J.flag(m.flag) || (m.bossOff && J.state.bosses.includes(m.bossOff)) || J.flag(`${m.id}_${i}`);
      const e = gone ? null : J.spawn({ type: 'mould', x: s.x, z: s.z, y: s.y || 0, yaw: s.yaw ?? Math.PI }, { object: true });
      return { ...s, e, i };
    });
    m.awake = !m.sleep;
  },
  step(J, m, dt) {
    if (J.flag(m.flag) || (m.bossOff && J.state.bosses.includes(m.bossOff))) { for (const s of m.list) if (s.e?.alive) { s.e.alive = false; s.e.state = 'dead'; s.e.t = 0; } return; }
    for (const s of m.list) if (s.e && !s.e.alive && !s.done) { s.done = true; if (m.keep) J.setFlag(`${m.id}_${s.i}`); }
    const live = m.list.filter(s => s.e?.alive);
    if (!live.length) { if (m.flag) { J.setFlag(m.flag); J.ev.push({ type: 'solved', m }); } return; }
    if (!m.awake || !live.some(s => near(J.p, s.x, s.z, m.range ?? 15))) return;
    m.t -= dt;
    if (m.t > 0) return;
    m.t = m.every ?? 9;
    if (J.enemies.filter(e => e.alive && e.mould === m.id).length >= (m.max ?? 3)) return;
    const s = live[J.rng.int(live.length)], a = s.yaw ?? Math.PI;
    const e = J.spawn({ type: m.type || 'clay_servant', x: s.x + Math.sin(a) * 1.8, z: s.z + Math.cos(a) * 1.8, y: s.y || 0, yaw: a }, { aggro: true });
    e.mould = m.id;
    J.ev.push({ type: 'moulded', target: e, x: s.x, z: s.z });
  },
  on(J, m, msg) { if (msg === 'wake') { m.awake = true; m.t = 1.5; } },
};

/* ---------------------------------------------------------------- light and mirrors */
/* A ray of the Sun enters at `source`, turns at bronze mirrors, and must reach every crystal.
   Mirror angle a (radians, a normal in the ground plane) turns by 22.5 degrees at a touch. */
export function traceLight(world, src, mirrors, crystals, max = 60) {
  let x = src.x, z = src.z, dx = Math.sin(src.dir), dz = Math.cos(src.dir), last = null;
  const pts = [{ x, z }], hits = [];
  for (let n = 0; n < 12; n++) {
    let t = max, what = null;
    for (const b of world.boxes) {
      if (b.off || b.low) continue;
      const u = clipBox(b, x, z, dx * max, dz * max);
      if (u > 1e-4 && u * max < t) { t = u * max; what = null; }
    }
    for (const c of world.circles) {
      if (c.off || c.r < 0.7) continue;
      const s = (c.x - x) * dx + (c.z - z) * dz;
      if (s <= 0 || s > t) continue;
      const q = (c.x - x - dx * s) ** 2 + (c.z - z - dz * s) ** 2;
      if (q < c.r * c.r) { const u = s - Math.sqrt(c.r * c.r - q); if (u > 0 && u < t) { t = u; what = null; } }
    }
    for (const o of [...mirrors, ...crystals]) {
      if (o === last || o.gone) continue;
      const s = (o.x - x) * dx + (o.z - z) * dz;
      if (s <= 0.05 || s >= t) continue;
      if ((o.x - x - dx * s) ** 2 + (o.z - z - dz * s) ** 2 < 0.55 ** 2) { t = s; what = o; }
    }
    if (what) { x = what.x; z = what.z; } else { x += dx * t; z += dz * t; }
    pts.push({ x, z });
    if (!what) break;
    last = what;
    if (what.crystal) { hits.push(what); if (!what.through) break; continue; }
    const nx = Math.sin(what.a), nz = Math.cos(what.a), dot = dx * nx + dz * nz;
    if (dot >= -0.02) break; // the back of the mirror
    dx -= 2 * dot * nx; dz -= 2 * dot * nz;
  }
  return { pts, hits };
}
export const TURN = Math.PI / 8;
const light = {
  init(J, m) {
    m.mir = m.mirrors.map((q, i) => ({ ...q, i, a: J.state.flags[`${m.id}_m${i}`] ?? q.a, shown: null }));
    for (const q of m.mir) q.shown = q.a;
    m.cry = m.crystals.map((c, i) => ({ ...c, i, crystal: true, lit: false }));
    m.t = 0; m.pts = []; m.dirty = true;
    m.solved = !!J.flag(m.flag);
  },
  step(J, m, dt) {
    for (const q of m.mir) q.shown += Math.max(-3 * dt, Math.min(3 * dt, wrap(q.a - q.shown)));
    m.t -= dt;
    if (m.t <= 0) {
      m.t = 0.12;
      for (const q of m.mir) if (q.block) { const b = J.blocks[q.block]; q.x = b.x; q.z = b.z; }
      const r = m.need && !J.flag(m.need) ? { pts: [], hits: [] } : traceLight(J.world, m.source, m.mir, m.cry);
      m.pts = r.pts;
      for (const c of m.cry) {
        const lit = r.hits.includes(c);
        if (lit && !c.lit) J.ev.push({ type: 'crystal', x: c.x, z: c.z, m });
        c.lit = lit;
      }
      if (!m.solved && m.cry.every(c => c.lit)) { m.solved = true; J.setFlag(m.flag); J.ev.push({ type: 'solved', m }); }
    }
    /* whatever stands in the ray is lit: the wrapped dead turn from smoke to linen */
    for (let i = 1; i < m.pts.length; i++) {
      const a = m.pts[i - 1], b = m.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      const inRay = (o, r) => { const s = Math.max(0, Math.min(L, (o.x - a.x) * ux + (o.z - a.z) * uz)); return (o.x - a.x - ux * s) ** 2 + (o.z - a.z - uz * s) ** 2 < r * r; };
      for (const e of J.enemies) if (e.def.umbral && inRay(e, 1.7)) e.litT = 5;
      if (inRay(J.p, 1.2)) J.p.lit = true;
    }
  },
  offer(J, m, add) {
    for (const q of m.mir) if (!q.fixed) add({ x: q.x, z: q.z, y: q.y || 0, r: 2.1, key: 'turn', fn: () => {
      q.a = wrap(q.a + TURN); J.state.flags[`${m.id}_m${q.i}`] = q.a; m.t = 0; J.ev.push({ type: 'mirror', x: q.x, z: q.z });
    } });
  },
};

/* ---------------------------------------------------------------- sliding blocks */
/* Push a block one step (2 m) away from you. Plates under blocks set the flag. A block may carry a mirror. */
const STEP = 2;
const blocks = {
  init(J, m) {
    m.list = m.blocks.map((b, i) => {
      const s = J.state.flags[`${m.id}_b${i}`];
      const o = { ...b, i, x: s ? s[0] : b.x, z: s ? s[1] : b.z, x0: b.x, z0: b.z };
      o.sx = o.x; o.sz = o.z;
      o.box = addBox(J.world, o.x, o.z, 1.8, 1.8, `block:${b.id}`, !!b.low);
      J.blocks[b.id] = o;
      return o;
    });
    m.solved = !!J.flag(m.flag);
  },
  free(J, m, o, x, z) {
    const w = J.world, g = groundAt(w, o.x, o.z);
    for (const [ax, az] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8], [0, 0]]) { const y = groundAt(w, x + ax, z + az); if (y === null || Math.abs(y - g) > 0.05) return false; }
    const lo = { minX: x - 0.85, maxX: x + 0.85, minZ: z - 0.85, maxZ: z + 0.85 };
    for (const b of w.boxes) if (!b.off && b !== o.box && b.minX < lo.maxX && b.maxX > lo.minX && b.minZ < lo.maxZ && b.maxZ > lo.minZ) return false;
    for (const c of w.circles) if (!c.off && Math.hypot(Math.max(lo.minX, Math.min(c.x, lo.maxX)) - c.x, Math.max(lo.minZ, Math.min(c.z, lo.maxZ)) - c.z) < c.r) return false;
    return !(m.area && !inRect(m.area, x, z));
  },
  step(J, m, dt) {
    for (const o of m.list) { o.sx += Math.max(-4 * dt, Math.min(4 * dt, o.x - o.sx)); o.sz += Math.max(-4 * dt, Math.min(4 * dt, o.z - o.sz)); }
    if (m.plates && !m.solved && m.plates.every(q => m.list.some(o => Math.hypot(o.sx - q.x, o.sz - q.z) < 0.3))) { m.solved = true; J.setFlag(m.flag); J.ev.push({ type: 'solved', m }); }
  },
  push(J, m, o) {
    const dx = o.x - J.p.x, dz = o.z - J.p.z;
    const [sx, sz] = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)];
    const x = o.x + sx * STEP, z = o.z + sz * STEP;
    if (!blocks.free(J, m, o, x, z)) { J.ev.push({ type: 'stuck', x: o.x, z: o.z }); return false; }
    o.x = x; o.z = z;
    Object.assign(o.box, { minX: x - 0.9, maxX: x + 0.9, minZ: z - 0.9, maxZ: z + 0.9 });
    J.state.flags[`${m.id}_b${o.i}`] = [x, z];
    J.ev.push({ type: 'push', x, z });
    return true;
  },
  offer(J, m, add) {
    for (const o of m.list) add({ x: o.x, z: o.z, r: 2.1, key: 'push', fn: () => blocks.push(J, m, o) });
    if (m.reset) add({ x: m.reset.x, z: m.reset.z, r: 2.2, key: 'resetblocks', fn: () => {
      for (const o of m.list) { o.x = o.x0; o.z = o.z0; Object.assign(o.box, { minX: o.x - 0.9, maxX: o.x + 0.9, minZ: o.z - 0.9, maxZ: o.z + 0.9 }); delete J.state.flags[`${m.id}_b${o.i}`]; }
      J.ev.push({ type: 'push', x: m.reset.x, z: m.reset.z });
    } });
  },
};

/* ---------------------------------------------------------------- star bridges */
/* floors that exist only part of the time: { id, period, on, offset } */
const pulse = {
  init(J, m) { m.f = m.spans.map(s => ({ ...s, floors: floorById(J, s.id), k: 1 })); },
  step(J, m) {
    const still = m.flag && J.flag(m.flag);
    for (const s of m.f) {
      const ph = ((J.time + (s.offset || 0)) % s.period + s.period) % s.period;
      const on = still || ph < s.on;
      s.k = still ? 1 : on ? Math.min(1, ph / 0.3, (s.on - ph) / 0.9 + 0.15) : 0;
      for (const f of s.floors) { f.off = !on; f.star = true; }
    }
  },
};

/* ---------------------------------------------------------------- confessions */
const altars = {
  init() { /* read from state.altars */ },
  offer(J, m, add) { for (const a of m.spots) if (!J.state.altars.includes(a.i)) add({ x: a.x, z: a.z, y: a.y, r: 2.2, key: 'altar', fn: () => J.confess(a) }); },
};

/* ---------------------------------------------------------------- geysers */
const geysers = {
  init(J, m) { m.vents = m.vents.map(h => ({ ...h, hit: null })); },
  step(J, m, dt) { if (!(m.flag && J.flag(m.flag))) updateHazards(m.vents, J.time, dt, J.p, J.enemies, J.ev); },
};

/* ---------------------------------------------------------------- the barque under attack */
/* Broodlings climb out of the dark and bite the hull; a blow from you turns them on you. The hull
   has `hp`; lose it and the crew backs away to try again. */
const barque = {
  init(J, m) { m.hp = m.max = m.hull; m.n = 0; m.on = false; m.t = 0; m.done = !!J.flag(m.flag); m.proxy = { x: m.x, z: m.z }; },
  start(J, m) { if (m.on || m.done) return; m.on = true; m.hp = m.max; m.n = 0; m.t = 1; J.ev.push({ type: 'defend', m }); },
  step(J, m, dt) {
    if (m.done || !m.on) { if (!m.done && m.trigger && inRect(m.trigger, J.p.x, J.p.z)) barque.start(J, m); return; }
    m.t -= dt;
    const live = J.enemies.filter(e => e.alive && e.brood === m.id);
    if (m.n < m.waves.length && (m.t <= 0 || (!live.length && m.t < 100))) {
      const w = m.waves[m.n++];
      m.t = m.n < m.waves.length ? w.next ?? 14 : 1e9;
      for (const s of w.foes) { const e = J.spawn(s, { aggro: true }); e.brood = m.id; e.def = { ...e.def, leash: 999 }; e.bites = s.type === 'broodling'; if (e.bites) e.state = 'bite'; }
      J.ev.push({ type: 'wave', m, n: m.n });
    } else if (m.n >= m.waves.length && !live.length) { m.on = false; m.done = true; J.setFlag(m.flag); J.ev.push({ type: 'solved', m }); return; }
    for (const e of live) {
      if (e.state !== 'bite') continue;
      /* hurt it, and it forgets the boat */
      if (e.hp < e.maxHp) { e.state = 'chase'; e.t = 0; continue; }
      const dx = m.x - e.x, dz = m.z - e.z, d = Math.hypot(dx, dz);
      e.yaw += Math.max(-4 * dt, Math.min(4 * dt, wrap(Math.atan2(dx, dz) - e.yaw)));
      if (d > (m.reach ?? 3)) { move(J.world, e, dx / d * e.def.speed * dt, dz / d * e.def.speed * dt); e.gnaw = 0.8; }
      else { e.gnaw -= dt; if (e.gnaw <= 0) { e.gnaw = 1.5; m.hp -= m.bite ?? 6; J.ev.push({ type: 'hull', m }); } }
    }
    if (m.hp <= 0) {
      for (const e of J.enemies) if (e.brood === m.id) e.gone = true;
      m.on = false; m.fails = (m.fails || 0) + 1; m.max = m.hull * (1 + 0.35 * m.fails);
      J.fall(0, 'barque'); J.ev.push({ type: 'hull-lost', m });
    }
  },
};

export const MECH = { storm, deck, reeds, lamps, sluice, quicksand, moulds, light, blocks, pulse, altars, geysers, barque };
void createEnemy; void depthAt;
