/** The Scordate: jobs, senses, moods, attacks, and the pressure gauge that stands in for hit points. */
import { clamp, damp, angDiff, turnTo, dist2, yawTo, segPoint, lerp } from '../core/math.js';
import { MACHINES } from '../data/machines.js';
import { SOCKETS } from '../data/sockets.js';
import { GAUGE, OPEN_PIPE } from '../data/rules.js';

let uid = 1;
export const singing = (m, id) => { const q = m.parts[id]; return !q.sealed && (!m.pupil || m.pupil === id) && (q.on || m.def.parts[id].kind !== 'shell'); };
export function makeMachine(sim, kind, o) {
  const def = MACHINES[kind], parts = {};
  for (const [id, p] of Object.entries(def.parts)) parts[id] = { id, voice: p.voice, hp: p.hp, max: p.hp, on: true, heard: false, x: 0, y: 0, z: 0, flash: 0 };
  const m = { uid: uid++, id: o.id, kind, def, x: o.x, y: o.y ?? 0, z: o.z, yaw: o.yaw ?? 0, home: { x: o.x, z: o.z }, speed: 0, turnRate: 0, gauge: GAUGE.rest, state: 'work', t: 0, aware: 0, seen: 0, lost: 0, last: { x: o.x, y: 0, z: o.z }, parts, off: {}, job: o, step: 0, path: null, pi: 0, repath: 0, atk: null, cds: {}, oil: 0, frost: 0, burn: 0, wet: 0, stun: 0, spark: 0, calmT: 0, ventCd: 0, tuned: false, tunedT: 0, clip: 'idle', clipT: 0, clipDur: 1, look: 0, lines: 0, herd: o.herd || null, contract: o.contract || null, slot: sim.rng.next() };
  for (const k of def.sealed || []) parts[k].sealed = true;
  place(sim, m); return m;
}

export const has = (m, ability) => !m.off[ability];
export const hostile = (m) => !m.tuned && !m.gone && !['dead', 'stall', 'burst'].includes(m.state);
const st = (m, s) => { m.state = s; m.t = 0; };
const clip = (m, c, dur = 0) => { if (m.clip !== c) { m.clip = c; m.clipT = 0; } m.clipDur = dur; };

/** World positions of the parts, from the sampled sockets of the clip being played. */
export function place(sim, m) {
  const c = Math.cos(m.yaw), s = Math.sin(m.yaw), rows = SOCKETS[m.kind], cl = rows && (rows[m.clip] || rows.idle);
  for (const id in m.parts) {
    const P = m.parts[id], d = m.def.parts[id]; let q = d.pos;
    if (cl && cl.p[id]) { const n = cl.n, u = cl.loop ? (((m.clipT / cl.dur) % 1 + 1) % 1) * n : clamp(m.clipT / (m.clipDur || cl.dur)) * (n - 1), i = Math.floor(u), k = u - i, a = cl.p[id], ia = (i % n) * 3, ib = ((cl.loop ? i + 1 : Math.min(n - 1, i + 1)) % n) * 3; Q[0] = lerp(a[ia], a[ib], k); Q[1] = lerp(a[ia + 1], a[ib + 1], k); Q[2] = lerp(a[ia + 2], a[ib + 2], k); q = Q; }
    P.x = m.x + q[0] * c + q[2] * s; P.y = m.y + q[1] + (m.lift || 0); P.z = m.z - q[0] * s + q[2] * c;
  }
}
const Q = [0, 0, 0];

/** Pushes the needle. Bigger machines need more. */
export function push(sim, m, amount, why) {
  if (m.state === 'dead' || m.state === 'burst') return;
  m.gauge = clamp(m.gauge + amount / m.def.cap, 0, 100);
  if (Math.abs(amount) > 0.5) m.calmT = 0;
  if (m.state === 'stall') return;
  if (m.gauge <= 0) { if (m.def.boss) return m.def.rooted ? (m.gauge = GAUGE.rest) : sim.boss?.empty(m); stall(sim, m); } else if (m.gauge >= 100) { if (m.def.boss) return m.def.rooted ? (m.gauge = GAUGE.rest) : sim.boss?.full(m); st(m, 'burst'); clip(m, 'burst', GAUGE.burstT); m.atk = null; sim.emit('whistle', { m: m.uid, x: m.x, y: m.y + 1, z: m.z }); }
}

export function stall(sim, m) { m.gauge = 0; m.atk = null; m.speed = 0; m.path = null; st(m, 'stall'); clip(m, 'collapse', 0.9); sim.emit('stall', { m: m.uid, kind: m.kind, x: m.x, y: m.y, z: m.z }); sim.onStall(m); }

export function stagger(sim, m, t = 1, force = false) { if (m.state === 'stall' || m.state === 'dead' || m.state === 'burst') return; if (!force && m.def.size >= 3 && t < 1.2) return; m.atk = null; m.stun = Math.max(m.stun, t); clip(m, 'stagger', t); sim.emit('stagger', { m: m.uid, x: m.x, y: m.y + 1, z: m.z }); }

export function breakPart(sim, m, id, how) {
  const P = m.parts[id], d = m.def.parts[id]; if (!P || !P.on) return;
  P.on = false; P.hp = 0;
  for (const a of d.off || []) m.off[a] = true;
  sim.emit('break', { m: m.uid, kind: m.kind, part: id, voice: P.voice, x: P.x, y: P.y, z: P.z, how });
  for (const [k, n] of Object.entries(d.drop || {})) sim.drop(k, n, P.x, P.y, P.z);
  if (m.atk && (m.atk.def.part === id)) { m.atk = null; m.alt = undefined; }
  if (d.opens) { const H = m.parts[d.opens]; if (H.sealed && (!d.all || Object.values(m.def.parts).every((q) => q.opens !== d.opens || !m.parts[q.id].on))) { H.sealed = false; sim.emit('open', { m: m.uid, part: d.opens, x: H.x, y: H.y, z: H.z }); } }
  if (d.kind !== 'shell') stagger(sim, m, m.def.size > 1 ? 0.9 : 1.15, true);
  push(sim, m, d.push || 0, 'break');
  sim.onBreak(m, id, how);
}

/** The first machine Colombe takes apart: short of breath, harmless, and it sings one voice at a time. */
export const LESSON = ['bombola', 'sfiato', 'lente'];
function lesson(sim, m, part, o) {
  if (part && part !== m.pupil) return; const P = m.parts[m.pupil], v = P.voice, bare = !part; part = m.pupil; if (bare) o = { ...o, tuned: o.note === v }; // the body will do: this is about the note, not the aim
  P.flash = 0.18; sim.emit('hit', { x: P.x, y: P.y, z: P.z, part, tuned: o.tuned, m: m.uid, voice: v, left: o.tuned ? 0.5 : P.hp / P.max });
  if (!o.tuned) { sim.emit('lessonMiss', { k: !(o.note >= 0) ? 'raw' : o.note < v ? 'low' : 'high', v }); return; }
  P.hp -= P.max * 0.55; if (P.hp > 0) return;
  const i = LESSON.indexOf(part); m.pupil = null; m.gauge = GAUGE.rest; breakPart(sim, m, part, 'shot'); m.stun = 0; m.gauge = GAUGE.rest;
  if (LESSON[i + 1]) { m.pupil = LESSON[i + 1]; sim.emit('lesson', { i: i + 1 }); } else { stall(sim, m); m.held = true; sim.emit('lesson', { i: 3 }); }
}

/** A blow on a part or, with part null, on the plating. */
export function hit(sim, m, part, dmg, o = {}) {
  if (m.gone || m.state === 'dead') return;
  if (m.tuned && !o.foe) return;
  if (m.pupil) return lesson(sim, m, part, o);
  if (o.from) m.hurtOnce = true;
  const frozen = m.frost >= 1;
  if (part) {
    const P = m.parts[part], d = m.def.parts[part];
    if (P.on) { P.hp -= dmg * (frozen ? 1.7 : 1) * sim.diff.part; P.flash = 0.18; push(sim, m, -(o.leak ?? 2.2)); sim.emit('hit', { x: o.x ?? P.x, y: o.y ?? P.y, z: o.z ?? P.z, part, tuned: o.tuned, m: m.uid, voice: P.voice, left: Math.max(0, P.hp / P.max) }); if (P.hp <= 0) breakPart(sim, m, part, o.how || 'shot'); }
    else if (d.kind !== 'shell') { // an open pipe: in tune, it pushes the needle its own way; otherwise it only hisses
      const way = Math.sign(d.push) || -1; push(sim, m, o.tuned ? way * OPEN_PIPE * (sim.stat.open || 1) * (m.def.boss ? 1.5 : 1) * (frozen && way < 0 ? 1.4 : 1) : -0.8); P.flash = 0.18; sim.emit('hit', { x: o.x ?? P.x, y: o.y ?? P.y, z: o.z ?? P.z, part, tuned: o.tuned, open: way, m: m.uid, voice: P.voice, left: 0 });
      if (o.tuned && m.def.size === 1 && m.atk?.phase === 'wind') stagger(sim, m, 0.7); }
  } else { push(sim, m, -(o.leak ?? 5) * (frozen ? 1.4 : 1)); sim.emit('hit', { x: o.x ?? m.x, y: o.y ?? m.y + 1, z: o.z ?? m.z, m: m.uid }); }
  if (o.from) startle(sim, m, o.from, o.quiet ? 0.6 : 1);
}

/** Something happened there: turn to it, or straight to the fight. */
export function startle(sim, m, at, amount) {
  if (m.tuned || !hostile(m) || m.pupil || sim.peace && !m.hurtOnce) return;
  m.aware = Math.min(1.2, m.aware + amount); m.last = { x: at.x, y: at.y ?? 0, z: at.z };
  if (m.aware >= 1 && m.state !== 'fight' && m.state !== 'flee') alert(sim, m); else if (m.state === 'work' && m.aware > 0.35) { st(m, 'curious'); m.path = null; sim.emit('curious', { m: m.uid, x: m.x, y: m.y + m.def.height, z: m.z }); }
}

export function alert(sim, m, chain = true) {
  if (m.state === 'fight' || m.state === 'flee' || !hostile(m)) return;
  if (m.def.mood === 'calm' && !m.hurtOnce) { m.aware = 0.35; return; }
  m.aware = 1.2; m.lost = 0; st(m, m.def.mood === 'shy' && !m.hurtOnce ? 'flee' : 'fight'); m.path = null; m.cds.any = 0.5; sim.emit('alert', { m: m.uid, kind: m.kind, x: m.x, y: m.y + m.def.height, z: m.z }); sim.alarms++;
  if (chain && has(m, 'call')) for (const o of sim.machines) if (o !== m && hostile(o) && dist2(o, m) < (m.def.mood === 'alarm' ? 45 : o.herd && o.herd === m.herd ? 26 : 15)) { o.last = { ...m.last }; if (o.herd && o.herd === m.herd || m.def.mood === 'alarm') alert(sim, o, false); else startle(sim, o, m.last, 0.5); }
}

/** 0..1: how well this machine makes out Colombe right now. */
export function visibility(sim, m) {
  const p = sim.player, e = m.def.eye; if (p.state === 'down' || sim.hidden || sim.peace && !m.hurtOnce) return 0;
  const blind = !has(m, 'sight'), range = (blind ? 4 : e.range) * sim.diff.sight * (0.55 + 0.45 * sim.clear), d = dist2(m, p);
  if (d > range || Math.abs(p.y - m.y) > 7 + (m.def.fly ? 4 : 0)) return 0;
  const a = Math.abs(angDiff(yawTo(m, p), m.yaw + m.look)), near = d < e.near * (p.crouch ? 0.55 : 1);
  if (a > e.half && !near && m.state !== 'fight') return 0;
  EYE.x = m.x; EYE.y = m.y + e.y; EYE.z = m.z; HEAD.x = p.x; HEAD.y = p.y + (p.crouch ? 0.8 : 1.45); HEAD.z = p.z;
  if (!sim.world.sees(EYE, HEAD)) return 0;
  if (sim.inSteam(p) && d > 2.4) return 0;
  const lit = e.cone && !blind ? 1 : sim.lightAt(p.x, p.y, p.z);
  return clamp((1.15 - d / range) * (p.crouch ? 0.55 : p.running ? 1.35 : 1) * (0.35 + 0.65 * lit) + (near ? 0.5 : 0));
}
const EYE = { x: 0, y: 0, z: 0 }, HEAD = { x: 0, y: 0, z: 0 };

export function stepMachine(sim, m, dt) {
  const d = m.def, row = SOCKETS[m.kind]?.[m.clip]; m.t += dt; m.clipT += row?.stride ? dt * clamp(m.speed / row.stride * row.dur, -2.5, 2.5) : dt; // steps follow the ground covered
  for (const id in m.parts) m.parts[id].flash = Math.max(0, m.parts[id].flash - dt);
  if (m.state === 'dead') return;
  if (m.state === 'burst') { if (m.t >= GAUGE.burstT) sim.explode(m); return; }
  if (m.state === 'stall') { if (m.def.fly) settleY(sim, m, dt); place(sim, m); if (m.t > GAUGE.stallT && !m.held) { m.gauge = 34; st(m, m.tuned ? 'work' : 'search'); clip(m, 'rise', 0.9); m.stun = 0.9; sim.emit('rise', { m: m.uid, x: m.x, y: m.y, z: m.z }); } return; }

  // ── pressure ──
  m.calmT += dt; m.ventCd -= dt;
  let drift = 0;
  for (const id in m.parts) if (!m.parts[id].on && d.parts[id].leak) drift -= d.parts[id].leak;
  if (m.burn > 0) { m.burn -= dt; drift += 5.5; if (Math.floor(m.burn * 2) !== Math.floor((m.burn + dt) * 2)) sim.emit('burning', { m: m.uid, x: m.x, y: m.y + 1, z: m.z }); }
  if (m.calmT > 3.5) { const back = (d.recover ?? 3) * sim.diff.recover; drift += (m.led > sim.time ? 2 : 1) * (m.gauge < GAUGE.rest ? (has(m, 'refill') ? back : back * 0.25) : has(m, 'vent') ? -back : 0); if (!has(m, 'vent') && m.gauge > GAUGE.rest) drift += 0; }
  if (drift) { const g = m.gauge, c = m.calmT; push(sim, m, drift * dt); m.calmT = c; if (m.calmT > 3.5 && (g - GAUGE.rest) * (m.gauge - GAUGE.rest) < 0) m.gauge = GAUGE.rest; if (m.state === 'stall' || m.state === 'burst') return; }
  if (m.gauge > GAUGE.hot && has(m, 'vent') && m.ventCd <= 0 && m.spark <= 0 && !m.atk) { m.ventCd = 6; push(sim, m, -24 * d.cap); clip(m, 'shake', 0.7); m.stun = Math.max(m.stun, 0.6); sim.emit('vent', { m: m.uid, x: m.x, y: m.y + 1, z: m.z }); sim.blast(m.x, m.y, m.z, d.radius + 2.2, 12, 5, m); sim.cloud(m.x, m.z, d.radius + 2, 4, m.y); }
  m.oil = Math.max(0, m.oil - dt); m.wet = Math.max(0, m.wet - dt); m.spark = Math.max(0, m.spark - dt * 0.6); m.frost = Math.max(0, m.frost - dt * (m.frost >= 1 ? 0.12 : 0.08));

  if (m.pupil) { m.aware = 0; m.look = 0; if (dist2(m, sim.player) < 30) { const q = m.def.parts[m.pupil].pos, back = q[2] < -0.3 ? Math.PI : 0; m.yaw = turnTo(m.yaw, yawTo(m, sim.player) + back, m.def.turn * 0.6 * dt); } // it shows the piece it is singing with
    move(sim, m, dt, null, 0); clip(m, 'idle'); place(sim, m); return; }

  if (m.def.boss && sim.boss) { sim.boss.step(m, dt); lines(sim, m, dt); place(sim, m); return; }

  if (m.stun > 0) { m.stun -= dt; m.speed = damp(m.speed, 0, 8, dt); move(sim, m, dt, null, 0); lines(sim, m, dt); place(sim, m); return; }
  if (m.tuned) return stepTuned(sim, m, dt);

  if (d.conductor) { m.conducting = has(m, 'conduct') && m.state === 'fight' && !m.off.conduct; if (m.conducting) for (const o of sim.machines) if (o !== m && hostile(o) && dist2(o, m) < d.conductor) { o.led = sim.time + 0.3; if (o.state === 'work') startle(sim, o, m.last, 0.3 * dt); } }
  // ── senses ──
  const see = visibility(sim, m);
  if (see > 0) { m.aware = Math.min(1.2, m.aware + see * dt * (m.state === 'curious' || m.state === 'search' ? 1.7 : 1.05)); m.last = { x: sim.player.x, y: sim.player.y, z: sim.player.z }; m.lost = 0; } else { m.lost += dt; if (m.state !== 'fight' && m.state !== 'flee') m.aware = Math.max(0, m.aware - dt * 0.16); }
  m.see = see;

  const slow = m.gauge < GAUGE.slow ? 0.6 : m.gauge > GAUGE.hot ? 1.18 : 1, frost = m.frost >= 1 ? 0.4 : 1 - m.frost * 0.45, top = slow * frost * (has(m, 'fast') ? 1 : 0.62);
  switch (m.state) {
    case 'work': work(sim, m, dt, top); if (m.aware >= 1) alert(sim, m); else if (m.aware > 0.4) startle(sim, m, m.last, 0); break;
    case 'curious': {
      if (m.aware >= 1) { alert(sim, m); break; }
      if (m.t < 0.7) { face(m, m.last, dt); move(sim, m, dt, null, 0); clip(m, 'look'); } else { const done = follow(sim, m, dt, m.last, d.walk * 1.35 * top, 1.6); if (done || m.t > 9) { st(m, 'search'); } }
      break;
    }
    case 'search': {
      if (m.aware >= 1) { alert(sim, m); break; }
      m.look = Math.sin(m.t * 1.4) * 0.7; clip(m, 'look');
      if (m.t > 3 && m.t < 9) { if (!m.poke || m.t - m.pokeT > 3) { m.pokeT = m.t; m.poke = { x: m.last.x + sim.rng.range(-7, 7), z: m.last.z + sim.rng.range(-7, 7) }; m.path = null; } follow(sim, m, dt, m.poke, d.walk * top, 1.5); } else move(sim, m, dt, null, 0);
      if (m.t > 11) { m.aware = 0; m.look = 0; m.poke = null; m.path = null; st(m, 'work'); }
      break;
    }
    case 'flee': flee(sim, m, dt, top); break;
    case 'fight': fight(sim, m, dt, top); break;
  }
  lines(sim, m, dt); place(sim, m);
}

function face(m, at, dt, k = 1) { m.yaw = turnTo(m.yaw, yawTo(m, at), m.def.turn * k * dt * (m.frost >= 1 ? 0.35 : 1 - m.frost * 0.4)); }

/** Advances along its own heading; vehicles do not strafe. */
function move(sim, m, dt, to, speed) {
  const w = sim.world;
  if (to) { const want = yawTo(m, to), off = Math.abs(angDiff(want, m.yaw)); m.yaw = turnTo(m.yaw, want, m.def.turn * (m.def.size > 1 && m.state !== 'fight' ? 1.5 : 1) * dt); m.speed = damp(m.speed, speed * clamp(1.25 - off * 0.8, 0.15, 1), 4, dt); } else if (!speed) m.speed = damp(m.speed, 0, 6, dt); else m.speed = damp(m.speed, speed, 5, dt);
  if (Math.abs(m.speed) < 0.02) { m.wall = null; if (m.def.fly) settleY(sim, m, dt); return; }
  const ox = m.x, oz = m.z; m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt;
  m.wall = w.resolve(m, m.def.radius, m.def.height, 0.7);
  if (w.water(m.x, m.z) > -1e6 && w.ground(m.x, m.z, m.y, 0.7) < m.y - 1) { m.x = ox; m.z = oz; m.wall = m.wall || { kind: 'edge' }; }
  for (const o of sim.machines) if (o !== m && !o.gone && o.state !== 'dead' && Math.abs(o.y - m.y) < 2) { const r = o.def.radius + m.def.radius, q = dist2(o, m); if (q < r && q > 1e-3) { const k = (r - q) / q * 0.5; m.x += (m.x - o.x) * k; m.z += (m.z - o.z) * k; } }
  settleY(sim, m, dt);
}

/** Feet on the ground, or as high as its burner keeps it. */
function settleY(sim, m, dt) { const g = sim.world.ground(m.x, m.z, m.def.fly ? m.y + 3 : m.y, 0.7); if (!m.def.fly) { m.y = damp(m.y, g, 14, dt); return; } const want = m.off.fly || m.state === 'stall' || m.state === 'burst' ? 0.55 : m.alt ?? m.def.fly; m.y = damp(m.y, g + want, m.alt !== undefined && m.alt < 1 ? 16 : m.off.fly ? 6 : 3, dt); }

/** Walks to a point along the street grid. True on arrival. */
export function follow(sim, m, dt, to, speed, near = 1) {
  if (dist2(m, to) < near) { move(sim, m, dt, null, 0); m.path = null; if (m.state !== 'search') clip(m, 'idle'); return true; }
  m.repath -= dt;
  if (!m.path || m.repath <= 0 && dist2(m.goal, to) > 2) { m.path = sim.world.path(m, to, m.def.size > 1 ? 2 : 1); m.pi = 1; m.repath = 0.7 + m.slot * 0.4; m.goal = { x: to.x, z: to.z }; if (!m.path) { m.path = [m, to]; } }
  let q = m.path[Math.min(m.pi, m.path.length - 1)];
  if (m.pi >= m.path.length) q = to;
  if (dist2(m, q) < 0.9 + m.def.radius * 0.6) { m.pi++; if (m.pi > m.path.length) { m.path = null; return dist2(m, to) < near + 2.5; } }
  move(sim, m, dt, q, speed);
  // stuck on a corner: try again
  m.stuck = m.wall ? (m.stuck || 0) + dt : 0; if (m.stuck > 1.6) { m.stuck = 0; m.path = null; }
  clip(m, speed > (m.def.walk + m.def.run) * 0.5 ? 'run' : 'walk');
  return false;
}

// ── jobs ──────────────────────────────────────────────────────────────────────
function work(sim, m, dt, top) {
  const j = m.job, d = m.def; if (d.still) { move(sim, m, dt, null, 0); m.look = 0; clip(m, m.t % 14 > 11 && m.aware < 0.1 ? 'work' : 'idle'); return; } m.look = damp(m.look, m.clip === 'idle' ? Math.sin(m.t * 0.7 + m.slot * 6) * 0.5 : 0, 2, dt);
  if (sim.unison > 0) { move(sim, m, dt, null, 0); face(m, { x: 75, z: 75 }, dt, 1.5); clip(m, 'idle'); return; } // all of them, towards the Blower
  // thirsty machines drink first
  if (m.gauge < 32 && has(m, 'refill') && m.calmT > 2) { const h = sim.nearestHydrant(m); if (h && follow(sim, m, dt, h, d.walk * 1.4 * top, 1.9)) { m.gauge = Math.min(GAUGE.rest, m.gauge + 11 * dt); clip(m, 'work'); face(m, h, dt); } return; }
  const lead = m.herd && sim.machines.find((o) => o.herd === m.herd && !o.gone && o.state === 'work');
  if (lead && lead !== m) { const i = sim.machines.filter((o) => o.herd === m.herd && !o.gone).indexOf(m), a = lead.yaw + (i % 2 ? 2.5 : -2.5), r = 2.6 + Math.floor((i - 1) / 2) * 2.4, to = { x: lead.x + Math.sin(a) * r, z: lead.z + Math.cos(a) * r }, far = dist2(m, to); if (far > 1.2) { follow(sim, m, dt, to, d.walk * (far > 5 ? 2 : 1.15) * top, 0.8); } else { move(sim, m, dt, null, 0); m.yaw = turnTo(m.yaw, lead.yaw, dt); clip(m, lead.clip === 'work' ? 'work' : 'idle'); } return; }
  const list = j.lamps || j.points || []; if (!list.length) { move(sim, m, dt, null, 0); clip(m, 'idle'); return; }
  if (m.doing) { m.doing -= dt; move(sim, m, dt, null, 0); if (m.doing <= 0) { m.doing = 0; m.step = (m.step + 1) % list.length; m.path = null; } else if (m.jobAt) face(m, m.jobAt, dt); return; }
  const q = list[m.step % list.length], at = { x: q[0], z: q[1] };
  if (follow(sim, m, dt, at, d.walk * top, j.lamps ? 1.9 : 1.5)) {
    if (j.lamps) { const l = sim.lampNear(at.x, at.z); m.jobAt = at; m.doing = 2.6; clip(m, 'work'); if (l && (!l.lit || l.broken) && has(m, 'relight') && (sim.night > 0.2 || l.broken)) { l.lit = true; l.broken = false; sim.emit('lamp', { i: l.i, on: true }); } } else { m.jobAt = null; m.doing = 3.4; clip(m, 'work'); sim.emit('work', { m: m.uid, kind: m.kind, x: m.x, z: m.z }); }
  }
}

function flee(sim, m, dt, top) {
  const p = sim.player, d = dist2(m, p);
  if (!m.away || m.t - m.awayT > 4) { let best = null, bs = -1e9; for (let i = 0; i < 6; i++) { const a = yawTo(p, m) + sim.rng.range(-1.1, 1.1), q = { x: m.x + Math.sin(a) * 26, z: m.z + Math.cos(a) * 26 }, k = sim.world.navSnap(q.x, q.z, 1); if (k < 0) continue; const n = sim.world.navPoint(k), s = dist2(n, p) - dist2(n, m) * 0.3; if (s > bs) { bs = s; best = n; } } m.away = best || m.home; m.awayT = m.t; m.path = null; }
  follow(sim, m, dt, m.away, m.def.run * top, 2);
  // cornered, hurt or tired: it turns and fights
  if (d < 5 && m.t > 1.5 || m.hurtOnce) { st(m, 'fight'); m.path = null; return; }
  if (m.t > 9 && d > 20) { m.aware = 0.3; m.away = null; m.path = null; st(m, 'search'); }
}

// ── the fight ─────────────────────────────────────────────────────────────────
const usable = (m, a) => (!a.part || (a.any ? m.parts[a.part].on && m.parts[a.part2].on : m.parts[a.part].on && (!a.part2 || m.parts[a.part2].on)));

export function targetOf(sim, m) {
  if (m.tuned) { let b = null, bd = 16; for (const o of sim.machines) if (o !== m && hostile(o) && o.aware > 0.5) { const q = dist2(o, m); if (q < bd) { bd = q; b = o; } } return b; }
  let b = sim.player, bd = dist2(m, sim.player); if (sim.player.state === 'down') bd = 99;
  for (const o of sim.machines) if (o.tuned && !o.gone && o.state !== 'stall') { const q = dist2(o, m) + 2; if (q < bd) { bd = q; b = o; } }
  return b;
}

export function fight(sim, m, dt, top) {
  const d = m.def, T = targetOf(sim, m), isP = T === sim.player; if (!T) return true;
  for (const k in m.cds) m.cds[k] -= dt;
  if (m.atk) return attack(sim, m, dt, T, top);
  if (!m.tuned && isP && m.lost > 6.5) { m.aware = 0.5; m.path = null; st(m, 'search'); sim.emit('lost', { m: m.uid }); return; }
  const at = isP && m.lost > 0.6 ? m.last : T, dist = dist2(m, at), up = Math.max(0, Math.abs(T.y - m.y) - (d.fly ? 4 : 0)), sees = isP ? m.lost < 0.6 : sim.world.sees({ x: m.x, y: m.y + 1.2, z: m.z }, { x: T.x, y: T.y + 1.2, z: T.z });
  // pick a blow that fits, honouring turns so that a group does not strike all at once
  if (sees && (m.cds.any ?? 0) <= 0 && sim.mayAttack(m)) {
    let sum = 0; const can = [];
    for (const a of d.attacks) if (usable(m, a) && (m.phase || 0) >= (a.phase || 0) && (m.cds[a.id] ?? 0) <= 0 && dist >= a.min && dist <= a.max && (up < 2.4 || a.high)) { can.push(a); sum += a.w || 1; }
    if (can.length && Math.abs(angDiff(yawTo(m, T), m.yaw)) < 0.7) { let r = sim.rng.next() * sum, a = can[0]; for (const c of can) { r -= c.w || 1; if (r <= 0) { a = c; break; } } begin(sim, m, a, T); return; }
  }
  const want = up > 2.4 ? 8 : d.keep ?? 2.6;
  if (dist > want + 1.2 || !sees) { follow(sim, m, dt, at, d.run * top, sees ? want : 1.4); if (!sees && dist < 2) m.lost += dt * 2; } else if (dist < want - 1.2) { face(m, T, dt); move(sim, m, dt, null, -d.walk * top); clip(m, 'walk'); } else { face(m, T, dt); move(sim, m, dt, null, 0); clip(m, 'ready'); }
}

function begin(sim, m, a, T) {
  const led = m.led > sim.time; const k = (led ? 0.8 : 1) * (m.gauge > GAUGE.hot ? 0.85 : m.gauge < GAUGE.slow ? 1.35 : 1) * (m.frost >= 1 ? 1.5 : 1) * (sim.difficulty === 'storia' ? 1.25 : 1);
  m.atk = { def: a, phase: 'wind', t: 0, wind: a.wind * k, act: a.act, rec: a.rec * k, done: false, T }; m.speed = 0; clip(m, a.clip, m.atk.wind + a.act + m.atk.rec); m.clipT = 0;
  sim.emit('windup', { m: m.uid, id: a.id, t: m.atk.wind, x: m.x, y: m.y + m.def.height * 0.7, z: m.z, shape: a.shape });
}

function attack(sim, m, dt, T, top) {
  const A = m.atk, a = A.def; A.t += dt; m.path = null;
  if (A.phase === 'wind') {
    if (A.t < A.wind * 0.75) face(m, T, dt, m.def.size > 1 ? 1.1 : 1.5); move(sim, m, dt, null, 0);
    if (a.shape === 'spot') { A.x = m.x + Math.sin(m.yaw) * a.at; A.z = m.z + Math.cos(m.yaw) * a.at; } else if ((a.shape === 'lob' || a.shape === 'dive') && A.t < A.wind * 0.7) { A.x = T.x; A.z = T.z; A.y = T.y; }
    if (A.t >= A.wind) { A.phase = 'act'; A.t = 0; sim.emit('strike', { m: m.uid, id: a.id, shape: a.shape, elem: a.elem, x: m.x, y: m.y, z: m.z, yaw: m.yaw, len: a.len, half: a.half, ax: A.x, az: A.z, dur: a.act }); }
  } else if (A.phase === 'act') {
    if (a.shape === 'dive') { m.alt = 0.35; const k = 1 - Math.exp(-14 * dt); m.x += (A.x - m.x) * k; m.z += (A.z - m.z) * k; settleY(sim, m, dt * 1.6); } if (a.shape === 'wave') A.r = A.t * a.speed;
    if (a.shape === 'charge') { const h = m.speed; move(sim, m, dt, null, a.speed * top); m.speed = Math.max(h, a.speed * top * 0.7); m.x += 0; if (m.oil > 0) m.yaw += Math.sin(m.clipT * 9) * dt * 3; if (m.wall && m.speed > 4 && A.t > 0.12) { if (m.def.boss) sim.boss?.crash(m); sim.emit('crash', { m: m.uid, x: m.x, y: m.y + 0.8, z: m.z }); push(sim, m, -7); m.atk = null; m.speed = -1.5; m.cds[a.id] = a.cd; m.cds.any = 0.8; stagger(sim, m, 1.5, true); return; } } else move(sim, m, dt, null, 0);
    if (a.shape === 'shots') { A.n = A.n ?? 0; if (A.t >= A.n * a.act / a.count) { A.n++; sim.enemyShot(m, a, T, A.n); } } else if (a.shape === 'lob') { if (!A.done) { A.done = true; sim.lob(m, a, A); } } else strike(sim, m, a, A);
    if (A.t >= A.act) { A.phase = 'rec'; A.t = 0; }
  } else { move(sim, m, dt, null, 0); if (A.t >= A.rec) { m.alt = undefined; m.cds[a.id] = a.cd; m.cds.any = 0.55 + m.slot * 0.5; m.atk = null; } }
}

function strike(sim, m, a, A) {
  for (const T of sim.victims(m)) {
    if (A.hitSet?.has(T)) continue;
    const isP = T === sim.player, r = isP ? 0.35 : T.def.radius, d = dist2(m, T), dy = T.y - m.y; let ok = false;
    if (a.shape === 'cone') ok = d < a.len + r && Math.abs(angDiff(yawTo(m, T), m.yaw)) < a.half + r / Math.max(d, 0.6) && dy < 3 && dy > -2 && sim.world.sees({ x: m.x, y: m.y + 1.2, z: m.z }, { x: T.x, y: T.y + 0.9, z: T.z });
    else if (a.shape === 'circle') ok = d < a.rad + r && Math.abs(dy) < (a.tall ?? 1.4);
    else if (a.shape === 'dive') ok = A.t > a.act * 0.35 && d < a.rad + r && Math.abs(dy) < 2.2;
    else if (a.shape === 'wave') ok = Math.abs(d - A.r) < 0.8 && T.y - sim.world.ground(T.x, T.z, T.y, 0) < 0.35 && Math.abs(dy) < 2.5 && A.r > 1.5;
    else if (a.shape === 'spot') ok = Math.hypot(T.x - A.x, T.z - A.z) < a.rad + r && Math.abs(dy) < 1.8;
    else if (a.shape === 'charge') ok = d < m.def.radius + r + 0.35 && Math.abs(dy) < 1.6;
    if (!ok) continue;
    if (isP) { if (sim.player.inv > 0) { if (sim.player.state === 'dodge' || a.shape === 'charge') { sim.dodged(m); (A.hitSet ??= new Set()).add(T); } continue; /* a blow dodged stays dodged */ } }
    (A.hitSet ??= new Set()).add(T);
    const dmg = a.dmg * (m.led > sim.time ? 1.15 : 1) * (m.gauge > GAUGE.hot ? 1.25 : 1);
    if (isP) { sim.hurt(dmg, m, a.knock || 3); if (a.elem === 'wet') sim.player.wet = 5; if (a.elem === 'light') sim.emit('dazzle'); } else { hit(sim, T, null, dmg, { foe: true, leak: dmg * 0.8, from: m }); if (a.knock > 6) stagger(sim, T, 0.8); }
  }
}

// ── ropes ─────────────────────────────────────────────────────────────────────
function lines(sim, m, dt) {
  m.lines = 0;
  for (const L of sim.lines) {
    if (L.gone) continue; const A = L.a.m === m ? L.a : L.b?.m === m ? L.b : null; if (!A || !L.b) continue; m.lines++;
    const O = A === L.a ? L.b : L.a; if (m.def.fly && !m.off.fly) m.alt = 1.2; const o = sim.endPos(O), h = sim.endPos(A), dx = o.x - h.x, dz = o.z - h.z, l = Math.hypot(dx, dz);
    if (l > L.len) { const ex = l - L.len; m.x += dx / l * ex * (O.m && O.m.state !== 'stall' ? 0.5 : 1); m.z += dz / l * ex * (O.m && O.m.state !== 'stall' ? 0.5 : 1); m.speed *= Math.exp(-6 * dt); L.hp -= dt * (6 + m.def.size * 9) * sim.stat.rope; L.pull = 1; m.y = damp(m.y, sim.world.ground(m.x, m.z, m.y, 0.7), 14, dt);
      if (A.part && m.parts[A.part].on) { const P = m.parts[A.part]; P.hp -= dt * 13; if (P.hp <= 0) { breakPart(sim, m, A.part, 'rope'); L.gone = true; } }
      if (O.m) { O.m.x -= dx / l * ex * 0.25; O.m.z -= dz / l * ex * 0.25; }
      if (L.hp <= 0) { L.gone = true; sim.emit('snap', { x: h.x, y: h.y, z: h.z }); }
    } else L.pull = damp(L.pull || 0, 0, 5, dt);
  }
  // stretched across the way: it trips
  if (m.speed > 1.4 && !m.def.fly) for (const L of sim.lines) if (!L.gone && L.b && !L.a.m && !L.b.m && (L.armed -= 0) <= sim.time) { const a = sim.endPos(L.a), b = sim.endPos(L.b); if (Math.min(a.y, b.y) > m.y + 2) continue; const q = segPoint({ x: a.x, y: 0, z: a.z }, { x: b.x, y: 0, z: b.z }, { x: m.x, y: 0, z: m.z }); if (q.d < m.def.radius * 0.8) { L.gone = true; const f = m.speed; stagger(sim, m, m.def.size > 2 ? 1.8 : 2.8, true); push(sim, m, -6 - f * 1.4); sim.emit('trip', { m: m.uid, x: m.x, y: m.y, z: m.z }); if (L.essence) sim.douse(m, L.essence, 9); startle(sim, m, sim.player, 0.3); break; } }
}

function stepTuned(sim, m, dt) {
  const p = sim.player; m.tunedT += dt;
  const T = targetOf(sim, m);
  if (m.atk || T) { if (m.state !== 'fight') st(m, 'fight'); fight(sim, m, dt, 1); } else { if (m.state !== 'work') st(m, 'work'); if (m.stay) { move(sim, m, dt, null, 0); clip(m, 'idle'); } else if (dist2(m, p) > 6 && dist2(m, p) < 60 && Math.abs(p.y - m.y) < 3) follow(sim, m, dt, p, m.def.run * (dist2(m, p) > 12 ? 1 : 0.6), 4); else { move(sim, m, dt, null, 0); face(m, p, dt, 0.3); clip(m, 'idle'); } }
  lines(sim, m, dt); place(sim, m);
}
