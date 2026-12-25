/* An automatic player that can only do what a person can: walk, press buttons, touch things, read
   and choose. It knows the level data the way a player with a map would. */
import { findPath, groundAt, depthAt } from '../src/sim/world.js';
import { wrap, dist, angleTo, weaponOf } from '../src/sim/combat.js';
import { sheltered } from '../src/sim/mechanics.js';
import { createJourney } from '../src/sim/journey.js';
import { createRng } from '../src/sim/rng.js';
import { newState, newSecrets } from '../src/sim/save.js';
import { buildZones } from '../src/world/index.js';
import { loadWorld } from './load.mjs';

const { zones: ZONES, brazierZone: BRAZIER_ZONE } = buildZones();
const DT = 1 / 60;
export function newJourney({ seed = 7, state = {}, secrets = {}, zone = 'shore', at = null, settings = {}, lang = 'en' } = {}) {
  const J = createJourney({ W: loadWorld(lang), state: { ...newState(), ...state }, secrets: { ...newSecrets(), ...secrets }, rng: createRng(seed), zones: ZONES, brazierZone: BRAZIER_ZONE, settings });
  J.load(zone, at);
  return J;
}

export function createBot(J, { fight = true, log = false, prefer = null, hook = null, skill = 0.9 } = {}) {
  const inp = { mx: 0, mz: 0, guard: false, aim: 0, free: true };
  const stats = { time: 0, deaths: 0, kills: 0, hits: 0, log: [], events: {} };
  const rnd = createRng(99);
  let react = 0, planned = null, target = null, lookT = 0, way = null, wayT = 0, setTimeout0 = -9;
  const B = { J, stats, inp };

  function pump() {
    for (const x of J.ev) {
      stats.events[x.type] = (stats.events[x.type] || 0) + 1;
      if (x.type === 'kill') stats.kills++;
      if (x.type === 'hurt') stats.hits++;
      if (x.type === 'fall') stats.falls = (stats.falls || 0) + 1;
      if (log && ['zone', 'boss-down', 'solved', 'ending', 'fall', 'cleared', 'toast'].includes(x.type)) console.log(stats.time.toFixed(0), x.type, x.id || x.how || x.key || x.outcome || x.group || '');
    }
    J.ev.length = 0;
  }
  /* answers whatever is on the screen; `prefer` may choose */
  B.answer = () => {
    let n = 0;
    while (J.ui && n++ < 60) {
      const u = J.ui;
      if (u.kind === 'dead') { stats.deaths++; J.respawn(); pump(); return; }
      if (u.kind === 'ending') return;
      if (u.kind === 'brazier') { spend(); J.close(); continue; }
      if (u.kind === 'senet') { J.senetDone('you'); continue; }
      if (u.kind !== 'talk') { J.close(); continue; }
      const c = u.choices;
      let i = 0;
      if (c.length) { i = prefer ? prefer(u, J) ?? -1 : -1; if (i < 0) i = rnd.int(c.length); }
      J.choose(i);
    }
    pump();
  };
  function spend() { const order = ['vitality', 'strength', 'endurance', 'maat']; for (let k = 0; k < 40; k++) if (!J.raise(order[k % 4])) break; }

  /* the fighting: keep one enemy in front, hit and step away, dodge what flashes */
  function combat(dt) {
    const p = J.p;
    let foe = target, best = 1e9;
    lookT -= dt;
    if (lookT <= 0 || (foe && (!foe.alive || foe.gone || foe.submerged))) { lookT = 0.4; foe = null; for (const e of J.enemies) {
      if (!e.alive || e.gone || e.dormant || e.submerged || e.def.passive) continue;
      const near = e.def.object ? 4 : e.state === 'bite' ? 30 : e.aggro ? 11 : 0, d = dist(p, e);
      if (d < near + e.radius && d < best && Math.abs(e.y - p.y) < 1.8 && (d < 4 || findPath(J.world, p.x, p.z, e.x, e.z, { cell: 1, reach: 2.5 + e.radius, limit: 700 }).complete)) { best = d; foe = e; }
    } target = foe; }
    if (!foe) { p.lock = null; return false; }
    if (!foe.def.object) p.lock = foe;
    const w = weaponOf(p), reach = w.light[0].range || 9, d = dist(p, foe) - foe.radius;
    react -= dt;
    /* an attack about to land: hold your blows, then roll through it */
    let wary = false;
    for (const e of J.enemies) {
      if (e.alive && e.state === 'roar' && !e.hitDone && dist(p, e) < 7 + e.radius) { if (e.t > 0.4 && p.state !== 'dodge') { const an = angleTo(e, p); inp.mx = Math.sin(an); inp.mz = Math.cos(an); J.act('dodge'); } return true; }
      if (!e.alive || (e.state !== 'windup' && e.state !== 'active') || !e.attack) continue;
      const a = e.attack, left = a.windup * (e.phase > 1 ? 0.85 : 1) * p.rules.windup + e.hold - e.t;
      const far = dist(p, e) - e.radius > a.range + (a.lunge || 0) + 1;
      if (!far && e.state === 'windup' && left < 0.16 && planned !== e.uid + ':' + e.t.toFixed(0) + a.name && p.stamina > 6) {
        planned = e.uid + ':' + e.t.toFixed(0) + a.name; setTimeout0 = stats.time;
        const s = rnd.next() < 0.5 ? 1 : -1, an = angleTo(p, e) + s * 1.25;
        inp.mx = Math.sin(an); inp.mz = Math.cos(an);
        if (rnd.next() < skill) { J.act('dodge'); react = 0.05; }
        return true;
      }
      if (e.state === 'windup' && !far && left < 0.62 && left > 0.1 && skill > 0.7) wary = true;
      if (e.state === 'active' && a.kind === 'charge' && dist(p, e) < 6 && planned !== `c${e.uid}`) { planned = `c${e.uid}`; const an = angleTo(e, p) + 1.4; inp.mx = Math.sin(an); inp.mz = Math.cos(an); J.act('dodge'); return true; }
    }
    if (p.hp < p.d.maxHp * 0.42 && p.flasks > 0 && (d > 4 || foe.state === 'recover' || foe.state === 'stagger')) { J.act('flask'); inp.mx = inp.mz = 0; return true; }
    if (stats.time - setTimeout0 > 0.5 && planned && planned[0] !== 'c') planned = null;
    if (planned?.[0] === 'c' && !J.enemies.some(e => e.state === 'active' && e.attack?.kind === 'charge')) planned = null;
    const toward = angleTo(p, foe);
    if (d > reach - 0.5) {
      wayT -= dt;
      if (wayT <= 0 || !way) { wayT = 0.35; way = findPath(J.world, p.x, p.z, foe.x, foe.z, { cell: 0.8, reach: foe.radius + 1.6, limit: 1500 }).path; }
      while (way.length > 1 && Math.hypot(way[0].x - p.x, way[0].z - p.z) < 0.6) way.shift();
      const q = way[0];
      const a = q && way.length > 2 ? Math.atan2(q.x - p.x, q.z - p.z) : toward;
      inp.mx = Math.sin(a); inp.mz = Math.cos(a);
    } else {
      inp.mx = inp.mz = 0;
      if (foe.def.object) { inp.mx = Math.sin(toward) * 0.3; inp.mz = Math.cos(toward) * 0.3; }
      if (react <= 0 && !wary && p.stamina > 24 && (p.state === 'idle' || p.state === 'light')) { J.act(foe.state === 'stagger' && !foe.parried && p.stamina > 40 ? 'heavy' : 'light'); react = 0.22; }
      else if (p.stamina < 16) { inp.mx = -Math.sin(toward); inp.mz = -Math.cos(toward); }
    }
    return true;
  }

  B.tick = (mx = 0, mz = 0) => {
    if (J.ui) B.answer();
    inp.mx = mx; inp.mz = mz;
    if (fight) combat(DT);
    J.step(inp, DT);
    hook?.(J, B);
    pump();
    stats.time += DT;
  };
  B.wait = s => { for (let t = 0; t < s; t += DT) B.tick(); };

  /* walk to (x, z); fights on the way */
  B.go = (x, z, { reach = 0.7, max = 90, y = null } = {}) => {
    const t0 = stats.time, zone0 = J.zone.id;
    let path = null, pt = 0, stuck = 0, lx = 0, lz = 0;
    while (stats.time - t0 < max) {
      if (J.zone.id !== zone0 || J.mode === 'ending') return true;
      const p = J.p;
      if (Math.hypot(p.x - x, p.z - z) <= reach && (y === null || Math.abs(p.y - y) < 1)) return true;
      pt -= DT;
      if (!path || pt <= 0) {
        pt = 1.2;
        const sand = J.mech.filter(m => m.kind === 'quicksand').flatMap(m => m.rects);
        const vents = J.mech.filter(m => m.kind === 'geysers').flatMap(m => m.vents);
        const avoid = (ax, az) => (sand.some(r => ax > r.minX - 0.3 && ax < r.maxX + 0.3 && az > r.minZ - 0.3 && az < r.maxZ + 0.3) ? 8 : 0) + (vents.some(h => Math.hypot(h.x - ax, h.z - az) < h.r + 0.4) ? 3 : 0);
        const stars = J.mech.filter(m => m.kind === 'pulse').flatMap(m => m.f.flatMap(q => q.floors)).filter(f => f.off);
        for (const f of stars) f.off = false;
        const r = findPath(J.world, p.x, p.z, x, z, { cell: 0.8, reach: reach * 0.6, avoid });
        for (const f of stars) f.off = true;
        path = r.path; B.complete = r.complete; if (!r.complete) pt = 4;
      }
      while (path.length > 1 && Math.hypot(path[0].x - p.x, path[0].z - p.z) < 0.55) path.shift();
      const q = path.length > 1 || !B.complete ? path[0] || { x, z } : path[0] && Math.hypot(path[0].x - p.x, path[0].z - p.z) >= 0.55 ? path[0] : { x, z };
      let a = Math.atan2(q.x - p.x, q.z - p.z), k = 1;
      /* shelter from a gust */
      const st = J.mech.find(m => m.kind === 'storm' && m.inside);
      if (st && st.phase !== 'calm') {
        if (sheltered(J.world, p.x, p.z, st.dx, st.dz)) k = 0;
        else {
          let bd = 1e9, c0 = null;
          for (const c of J.world.circles) if (c.r > 0.7) { const cx = c.x + st.dx * (c.r + 1), cz = c.z + st.dz * (c.r + 1), d = Math.hypot(cx - p.x, cz - p.z); if (d < bd) { bd = d; c0 = [cx, cz]; } }
          if (c0 && bd < 7) a = Math.atan2(c0[0] - p.x, c0[1] - p.z);
        }
      }
      /* wait for a vent about to blow */
      for (const m of J.mech) if (m.kind === 'geysers') for (const h of m.vents) {
        const ph = ((J.time + h.offset) % h.period + h.period) % h.period, d = Math.hypot(h.x - p.x, h.z - p.z);
        if (d < h.r + 1.3 && d > h.r && (ph > h.period - 1.1 || ph < 0.4)) k = 0;
      }
      /* a bridge of stars: step on only while it is young */
      for (const m of J.mech) if (m.kind === 'pulse') for (const q of m.f) {
        const ph = ((J.time + (q.offset || 0)) % q.period + q.period) % q.period, young = ph > 0.05 && ph < q.on - 2.9;
        for (const f of q.floors) { const inn = (x, z) => x > f.minX && x < f.maxX && z > f.minZ && z < f.maxZ; if (!inn(p.x, p.z) && !young && (inn(p.x + Math.sin(a) * 0.9, p.z + Math.cos(a) * 0.9) || inn(p.x + Math.sin(a) * 0.4, p.z + Math.cos(a) * 0.4))) k = 0; }
      }
      if (k && J.world.waters.length === 0 || k) { const nx = p.x + Math.sin(a) * 0.6, nz = p.z + Math.cos(a) * 0.6, f = groundAt(J.world, nx, nz); if (f === null || depthAt(J.world, nx, nz, f) > 1.15) pt = Math.min(pt, 0.15); }
      B.tick(Math.sin(a) * k, Math.cos(a) * k);
      if (Math.hypot(p.x - lx, p.z - lz) < 0.02 && k && p.state === 'idle') { stuck += DT; if (stuck > 0.8) { stuck = 0; path = null; for (let i = 0; i < 14; i++) B.tick(rnd.next() - 0.5, rnd.next() - 0.5); } } else stuck = 0;
      lx = p.x; lz = p.z;
    }
    return false;
  };
  /* go to a thing and touch it */
  B.use = (x, z, { key = null, reach = 1.7, max = 90, settle = true } = {}) => {
    for (let tries = 0; tries < 6; tries++) {
      if (!B.go(x, z, { reach, max })) return false;
      for (let k = 0; k < 240; k++) {
        const q = J.prompt;
        if (q && Math.hypot(q.x - x, q.z - z) < 0.6 && (!key || q.key === key)) { const ok = J.interact(); if (settle) B.answer(); return ok; }
        const a = Math.atan2(x - J.p.x, z - J.p.z), near = Math.hypot(x - J.p.x, z - J.p.z) < 1;
        B.tick(near ? 0 : Math.sin(a) * 0.4, near ? 0 : Math.cos(a) * 0.4);
        if (Math.hypot(J.p.x - x, J.p.z - z) > reach + 2) break;
      }
    }
    return false;
  };
  B.fightBoss = (max = 240) => {
    const t0 = stats.time, id = J.zone.boss.type, d0 = stats.deaths;
    while (stats.time - t0 < max && !J.state.bosses.includes(id)) { if (stats.deaths > d0) return false; B.tick(); }
    return J.state.bosses.includes(id);
  };
  B.pump = pump;
  return B;
}

/* dialogue choices by a list of patterns, first match wins; otherwise random */
export const choose = (...res) => u => { for (const r of res) { const i = u.choices.findIndex(c => r.test(c)); if (i >= 0) return i; } return -1; };
