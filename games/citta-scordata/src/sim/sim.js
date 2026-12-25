/** The whole game without a single pixel: fixed steps, seeded dice, events out. Runs the same in Node and in the browser. */
import { answers } from './after.js';
import { Crowd } from './crowd.js';
import { Rng, clamp, damp, angDiff, dist2, yawTo, segPoint, smooth, lerp } from '../core/math.js';
import { World } from './world.js';
import { makePlayer, stepPlayer, noteAt, aimCamera, startVault, findLedge } from './player.js';
import { makeMachine, stepMachine, singing, hit, push, breakPart, startle, stagger, hostile, has, alert, place } from './machine.js';
import { tuningStep, tuningStart } from './tuning.js';
import { Boss } from './boss.js';
import { DT, DIFFICULTY, PLAYER as P, GAUGE, DAY } from '../data/rules.js';
import { TOOLS, ESSENCES, TUNED, UNTUNED, RAW, MELEE, NOTE_LEN } from '../data/tools.js';
import { ITEMS, CRAFT } from '../data/items.js';
import { MACHINES } from '../data/machines.js';
import { SOCKETS } from '../data/sockets.js';

export const NO_INPUT = Object.freeze({ mx: 0, mz: 0, yaw: 0, pitch: 0 });
export const BASE_STAT = { dodges: 2, listenT: P.listenT, listenR: P.listenR, climb: 2.6, sneak: 1, run: 1, quiet: 1, rope: 1, armor: 1, part: 1, tuneSlack: 1, focus: 1, loot: 1, hp: 100, steal: 1, spray: 1, heat: 1, wire: 0, golden: 0, tamed: 2, ride: 1 };

export class Sim {
  constructor(layout, o = {}) {
    this.layout = layout; this.world = o.world || new World(layout); if (!this.world.nav) this.world.buildNav();
    this.rng = new Rng(o.seed ?? 7); this.difficulty = o.difficulty || 'caccia'; this.time = 0; this.clock = (o.hour ?? 20.5) / 24 * DAY; this.timeScale = 1; this.alarms = 0;
    this.stat = { ...BASE_STAT }; this.events = []; this.machines = []; this.bolts = []; this.shots = []; this.lines = []; this.clouds = []; this.pickups = []; this.lures = []; this.blasts = [];
    this.lamps = layout.lamps.map((l, i) => ({ ...l, i, lit: l.lit, broken: false })); this.hydrants = layout.hydrants.map((h, i) => ({ ...h, i, open: 0 }));
    this.weather = 'clear'; this.fog = 0.15; this.rain = 0; this.clear = 1; this.know = {}; this.kills = {}; this.hidden = false; this.tune = null; this.prompts = []; this.combat = 0;
    this.bag = { ottone: 6, ferro: 8, vetro: 2, gomma: 2, carbone: 3, salvia: 4 }; this.ammo = { spilli: 24, gelo: 24, olio: 12, brace: 24, scintilla: 12, fili: 4, carillon: 2, tisana: 2 }; this.coins = 20;
    const s = o.at || layout.spots.start; this.player = makePlayer(s.x, s.y, s.z, s.yaw);
    this.lampCells = new Map(); for (const l of this.lamps) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor(l.x / 12) + a) * 4096 + Math.floor(l.z / 12) + b; (this.lampCells.get(k) || this.lampCells.set(k, []).get(k)).push(l); }
    if (o.spawns !== false) for (const q of layout.spawns) this.spawn(q);
    this.updateSky(); if (o.crowd !== false) this.crowd = new Crowd(this);
  }

  get diff() { return DIFFICULTY[this.difficulty]; }
  emit(t, d = {}) { d.t = t; this.events.push(d); }
  drain() { const e = this.events; this.events = []; return e; }
  spawn(q) { const m = makeMachine(this, q.kind, q); m.src = this.layout.spawns.includes(q) ? q : null; this.machines.push(m); return m; }

  step(inp = NO_INPUT) {
    if (this.dialog) { this.timeScale = 1; if (inp.act || inp.dodge || inp.fireTap) this.quests.next(); return; }
    const dt = DT * this.timeScale; this.time += dt; this.clock = (this.clock + dt) % DAY; const p = this.player;
    this.updateSky();
    // slow aim: time stretches while the breath lasts
    const slow = inp.fire && p.tool !== 'mantice' && p.focus > 1 && inp.focus !== false && p.held > 0.12 && this.combat > 0;
    p.focus = clamp(p.focus + (slow ? -24 / this.stat.focus : p.aiming ? 5 : 13) * DT, 0, 100); if (p.focus <= 1) this.tired = 1; this.tired = Math.max(0, (this.tired || 0) - DT);
    this.timeScale = damp(this.timeScale, slow && !this.tired ? 0.45 : 1, 14, DT); if (this.timeScale > 0.995) this.timeScale = 1;
    stepPlayer(this, inp, dt);
    if (p.lineA) { p.lineA.t -= dt; const e = this.endPos(p.lineA); if (p.lineA.t <= 0 || p.lineA.m?.gone || Math.hypot(e.x - p.x, e.z - p.z) > 24) { p.lineA = null; this.ammo.fili++; this.emit('lineLost'); } }
    this.combat = Math.max(0, this.combat - dt); this.attackers = 0; if (this.unison > 0) this.unison -= dt;
    for (const m of this.machines) { if (m.gone) continue; const far = dist2(m, p); if (far > 95 && !m.def.boss && m.state === 'work') { if ((m.nap = (m.nap || 0) + dt) < 0.25) continue; stepMachine(this, m, 0.1); m.nap = 0; continue; } if (m.ridden) { rideParts(this, m, dt); continue; } stepMachine(this, m, dt); if ((m.state === 'fight' || m.state === 'flee') && !m.tuned) this.combat = 4; }
    this.stepBolts(dt); this.stepShots(dt);
    this.lines = this.lines.filter((l) => !l.gone && !(l.a.m?.gone || l.b.m?.gone));
    for (const c of this.clouds) c.t -= dt; this.clouds = this.clouds.filter((c) => c.t > 0);
    for (const h of this.hydrants) if (h.open > 0) { h.open -= dt; if (h.open > 0 && Math.floor(h.open * 2) !== Math.floor((h.open + dt) * 2)) this.cloud(h.x, h.z, 4.2, 1.4, h.y); }
    for (const l of this.lures) this.stepLure(l, dt); this.lures = this.lures.filter((l) => l.t > 0);
    this.stepPickups(dt);
    if (this.tune) tuningStep(this, inp, DT);
    this.prompts = p.state === 'ground' && !p.aiming ? this.findPrompts() : [];
    if (inp.act && this.prompts[0]) this.act(this.prompts[0]); else if (inp.act2 && this.prompts[1]) this.act(this.prompts[1]);
    this.quests?.step(dt);
    if (this.machines.some((m) => m.gone)) { for (const m of this.machines) if (m.gone) this.quests?.fell(m); this.machines = this.machines.filter((m) => !m.gone); }
    this.crowd?.step(dt);
  }

  // ── sky, light, steam ─────────────────────────────────────────────────────
  updateSky() { const h = this.hour = this.clock / DAY * 24; this.night = 1 - smooth((h - 5.6) / 1.6) * (1 - smooth((h - 18.4) / 1.8)); this.clear = 1 - this.fog * 0.75 - this.rain * 0.15; }
  lampNear(x, z) { let b = null, bd = 3; for (const l of this.lamps) { const d = Math.hypot(l.x - x, l.z - z); if (d < bd) { bd = d; b = l; } } return b; }
  lightAt(x, y, z) { const night = z > 236 ? 1 : this.night; let s = (1 - night) * 0.9 + 0.1; if (night > 0.15) for (const l of this.lampCells.get(Math.floor(x / 12) * 4096 + Math.floor(z / 12)) || []) if (l.lit && Math.abs(l.y - y) < 4) { const d = Math.hypot(l.x - x, l.z - z); if (d < l.r) s += (1 - d / l.r) ** 1.3 * 1.1; } return clamp(s); }
  grateOn(g) { return !g.period || (this.time + g.phase) % g.period < g.period * 0.7; }
  inSteam(p) { for (const g of this.layout.grates) if (Math.abs(g.x - p.x) < g.r && Math.abs(g.z - p.z) < g.r && Math.abs(g.y - p.y) < 2 && this.grateOn(g)) return true; for (const c of this.clouds) if (Math.hypot(c.x - p.x, c.z - p.z) < c.r && Math.abs(c.y - p.y) < 2.5) return true; return false; }
  cloud(x, z, r, t, y = 0) { this.clouds.push({ x, z, r, t, y }); this.emit('cloud', { x, y, z, r, dur: t }); }
  noise(x, z, r, soft = false) { for (const m of this.machines) if (hostile(m) && m.state !== 'fight' && m.state !== 'flee') { const d = Math.hypot(m.x - x, m.z - z); if (d < r) startle(this, m, { x, z }, (soft ? 0.09 : 0.42) * (1.2 - d / r)); } }
  nearestHydrant(m) { let b = null, bd = 32; for (const h of this.hydrants) if (h.open <= 0) { const d = dist2(h, m); if (d < bd) { bd = d; b = h; } } return b; }
  openHydrant(h) { if (h.open > 0) return; h.open = 16; this.emit('hydrant', { x: h.x, y: h.y, z: h.z, i: h.i }); this.noise(h.x, h.z, 12); }

  // ── shooting ──────────────────────────────────────────────────────────────
  /** The part nearest to the reticle, for the sticky aim and for the last nudge of the shot. */
  assist(yaw, pitch, cone = 0.16) {
    const p = this.player, c = aimCamera(p, yaw, pitch, CAM); let best = null, bs = cone;
    for (const m of this.machines) { if (m.gone || m.tuned || m.asleep || m.state === 'dead') continue; const d0 = Math.hypot(m.x - p.x, m.z - p.z); if (d0 > 46) continue;
      for (const id in m.parts) { const q = m.parts[id]; if (!singing(m, id)) continue; const dx = q.x - c.x, dy = q.y - c.y, dz = q.z - c.z, l = Math.hypot(dx, dy, dz), dot = (dx * c.dx + dy * c.dy + dz * c.dz) / l; if (dot < 0.9) continue;
        const a = Math.max(0, Math.acos(Math.min(1, dot)) - m.def.parts[id].r * 0.5 / l) + (q.heard ? 0 : 0.012) + (q.on ? 0 : (m.def.parts[id].push > 0) === (m.gauge > GAUGE.rest) ? 0.015 : 0.07); if (a < bs) { const e = { x: p.x, y: p.y + (p.crouch ? 1 : 1.5), z: p.z }, ex = q.x - e.x, ey = q.y - e.y, ez = q.z - e.z, el = Math.hypot(ex, ey, ez); if (el > 1.5 && this.world.ray(e, { x: ex / el, y: ey / el, z: ez / el }, el) < el - 0.7) continue; bs = a; best = { m, id, x: q.x, y: q.y, z: q.z, d: l, a }; } } }
    return best;
  }

  aimPoint(yaw, pitch, mag = 0.035) {
    const p = this.player, a = this.assist(yaw, pitch, mag);
    if (a) return a;
    const c = aimCamera(p, yaw, pitch, CAM), dir = { x: c.dx, y: c.dy, z: c.dz }, o = { x: c.x + c.dx * 2.2, y: c.y + c.dy * 2.2, z: c.z + c.dz * 2.2 }, d = this.world.ray(o, dir, 60);
    return { x: o.x + dir.x * d, y: o.y + dir.y * d, z: o.z + dir.z * d, d };
  }

  muzzle() { const p = this.player, s = Math.sin(p.aimYaw), c = Math.cos(p.aimYaw); return { x: p.x - c * 0.25 + s * 0.45, y: p.y + (p.crouch ? 0.95 : 1.38), z: p.z + s * 0.25 + c * 0.45 }; }

  shoot(held) {
    const p = this.player, T = TOOLS[p.tool]; if (this.ammo[T.ammo] < T.cost) { this.emit('empty', { tool: p.tool }); p.cool = 0.3; return; }
    const o = this.muzzle(), t = this.aimPoint(p.aimYaw, p.aimPitch, p.magnet ?? 0.045); this.ammo[T.ammo] -= T.cost; p.cool = T.recoil || 0.4;
    let tx = t.x, ty = t.y, tz = t.z;
    if (t.m) { const lead = t.d / T.speed; tx += Math.sin(t.m.yaw) * t.m.speed * lead; tz += Math.cos(t.m.yaw) * t.m.speed * lead; }
    const dx = tx - o.x, dy = ty - o.y, dz = tz - o.z, l = Math.hypot(dx, dy, dz) || 1, sp = T.speed;
    let note = noteAt(held); const grace = [noteAt(held - 0.1), noteAt(held + 0.05)]; if (note >= 0 && (this.diff.autoNote || p.golden > 0) && t.m) note = t.m.parts[t.id].voice; if (p.golden > 0 && note >= 0) p.golden = 0;
    this.bolts.push({ kind: p.tool, x: o.x, y: o.y, z: o.z, vx: dx / l * sp, vy: dy / l * sp + (p.tool === 'carillon' ? 3.5 : 0), vz: dz / l * sp, g: p.tool === 'carillon' ? 12 : 0, note, grace, t: 0, from: { x: p.x, y: p.y, z: p.z } });
    this.emit('shoot', { tool: p.tool, note, x: o.x, y: o.y, z: o.z }); this.noise(p.x, p.z, p.tool === 'cannetta' ? 5 : 4);
  }

  stepBolts(dt) {
    const w = this.world;
    for (const b of this.bolts) {
      b.t += dt; b.vy -= b.g * dt; const a = { x: b.x, y: b.y, z: b.z }, e = { x: b.x + b.vx * dt, y: b.y + b.vy * dt, z: b.z + b.vz * dt }, l = Math.hypot(b.vx, b.vy, b.vz) * dt;
      const d = { x: b.vx * dt / l, y: b.vy * dt / l, z: b.vz * dt / l }; let best = w.ray(a, d, l), solid = best < l ? w.lastHit : null, mh = null, part = null;
      for (const m of this.machines) {
        if (m.gone || m.state === 'dead' || Math.hypot(m.x - b.x, m.z - b.z) > 9 + l) continue;
        for (const id in m.parts) { const q = m.parts[id]; if (!singing(m, id)) continue; const deep = m.def.sealed?.includes(id) ? 2.6 : 0, E2 = deep ? { x: e.x + d.x * deep, y: e.y + d.y * deep, z: e.z + d.z * deep } : e, s = segPoint(a, E2, q), r = m.def.parts[id].r * (q.on ? 1 : 0.8) + 0.05; s.t *= (l + deep) / l; if (s.d < r && s.t * l < best + 0.6 + deep && (!deep || best >= l)) { const at = Math.max(0, s.t * l - r); if (!part || at < best) { best = at; mh = m; part = id; solid = null; } } }
        if (mh === m && part) continue;
        const c = Math.cos(m.yaw), s0 = Math.sin(m.yaw);
        for (const h of m.def.hull) { const q = { x: m.x + (h.z || 0) * s0 + (h.x || 0) * c, y: m.y + h.y + (m.lift || 0), z: m.z + (h.z || 0) * c - (h.x || 0) * s0 }, s = segPoint(a, e, q); if (s.d < h.r && s.t * l - h.r < best) { best = Math.max(0, s.t * l - h.r); mh = m; part = null; solid = null; } }
      }
      const hitAt = { x: a.x + d.x * best, y: a.y + d.y * best, z: a.z + d.z * best };
      if (mh || solid) { this.land(b, hitAt, mh, part, solid); b.gone = true; } else { b.x = e.x; b.y = e.y; b.z = e.z; if (b.t > 2.5 || b.y < -30) b.gone = true; }
    }
    this.bolts = this.bolts.filter((b) => !b.gone);
  }

  land(b, at, m, part, solid) {
    const p = this.player;
    if (b.kind === 'cannetta') {
      if (m) {
        if (this.boss?.mercy && m === this.boss.m && !part) part = this.boss.guide(at);
        const quiet = m.state === 'work' && m.aware < 0.4, v = part ? m.parts[part].voice : -1, mercy = this.boss?.mercy && m === this.boss.m, tuned = part && (mercy || b.note >= 0 && (b.note === v || b.grace?.includes(v))); // a thumb is a tenth late: that still counts
        const k = b.note < 0 && !mercy ? RAW : tuned ? TUNED : UNTUNED; if (part && b.note >= 0 && !tuned) this.emit('sour', { x: at.x, y: at.y, z: at.z });
        if (quiet && tuned) this.noise(at.x, at.z, 6); m.hurtOnce = true;
        hit(this, m, part, TOOLS.cannetta.dmg * k * this.stat.part * (quiet ? 1.5 : 1), { x: at.x, y: at.y, z: at.z, tuned, note: b.note, leak: part ? 2 : b.note < 0 ? 0.7 : 1.6, from: b.from });
      } else {
        const l = this.lamps.find((q) => !q.broken && Math.hypot(q.x - at.x, q.z - at.z) < 0.7 && at.y > q.y + q.h - 1.1);
        if (l) { l.broken = true; l.lit = false; this.emit('lamp', { i: l.i, on: false, smash: true, x: l.x, y: l.y + l.h - 0.4, z: l.z }); this.noise(at.x, at.z, 9); } else { const h = this.hydrants.find((q) => Math.hypot(q.x - at.x, q.z - at.z) < 0.6 && at.y < q.y + 1.5); if (h) this.openHydrant(h); else { this.emit('chip', { x: at.x, y: at.y, z: at.z, kind: solid.kind }); this.noise(at.x, at.z, 7); } }
        if (this.rng.chance(0.35)) this.drop('spilli', 1, at.x, at.y, at.z);
      }
    } else if (b.kind === 'argano') {
      const end = m ? { m, part } : { pos: { ...at } };
      if (!p.lineA) { p.lineA = { ...end, t: 9 }; this.ammo.fili -= 0; this.emit('lineA', { x: at.x, y: at.y, z: at.z, m: m?.uid }); if (m) startle(this, m, b.from, 0.5); } else {
        const A = p.lineA, a = this.endPos(A), l = Math.hypot(a.x - at.x, a.y - at.y, a.z - at.z); this.ammo.fili++; // the second end is free
        if (A.m && A.m === m) { this.emit('sour', at); return; }
        if (l > TOOLS.argano.len) { this.emit('lineFar', at); return; }
        const fixed = !A.m && !m, ess = fixed && this.ammo[p.essence] >= 4 ? p.essence : null; if (ess) this.ammo[ess] -= 4;
        this.lines.push({ a: A, b: end, len: Math.max(1.6, l * (fixed ? 1 : 0.8)), hp: 100, essence: ess, armed: this.time + 0.4 }); p.lineA = null; this.emit('line', { x: at.x, y: at.y, z: at.z }); const mine = this.lines.filter((q) => !q.gone); if (mine.length > 4) mine[0].gone = true;
        for (const q of [A.m, m]) if (q) { startle(this, q, b.from, 0.7); if (q.speed > 4) stagger(this, q, 0.8); }
      }
    } else if (b.kind === 'carillon') { this.lures.push({ x: at.x, y: at.y, z: at.z, t: TOOLS.carillon.time, beat: 0 }); this.emit('lure', { x: at.x, y: at.y, z: at.z }); }
  }

  endPos(E) { if (E.m) { const q = E.part && E.m.parts[E.part]; return q && q.on ? q : { x: E.m.x, y: E.m.y + 0.7, z: E.m.z }; } return E.pos; }
  stepLure(l, dt) { l.t -= dt; l.beat -= dt; if (l.beat <= 0) { l.beat = 0.8; this.emit('chime', { x: l.x, y: l.y, z: l.z }); for (const m of this.machines) if (hostile(m) && (m.state === 'work' || m.state === 'curious' || m.state === 'search') && dist2(m, l) < TOOLS.carillon.noise) { m.aware = Math.max(m.aware, 0.5); m.last = { x: l.x, y: l.y, z: l.z }; if (m.state === 'work') { m.state = 'curious'; m.t = 0; m.path = null; } else if (m.state === 'search') { m.state = 'curious'; m.t = 0.8; } else m.t = Math.min(m.t, 4); } } }

  spray(dt) {
    const p = this.player, T = TOOLS.mantice; p.spray -= dt; if (p.spray > 0) return; p.spray = T.rate;
    if (this.ammo[p.essence] < T.cost) { this.emit('empty', { tool: 'mantice' }); p.spray = 0.5; return; }
    this.sprayN = (this.sprayN || 0) + 1; if (this.sprayN % 2) this.ammo[p.essence] -= T.cost;
    const o = this.muzzle(); this.emit('spray', { e: p.essence, x: o.x, y: o.y, z: o.z, yaw: p.aimYaw, pitch: p.aimPitch });
    for (const m of this.machines) { if (m.gone || m.tuned || m.state === 'dead') continue; const d = Math.hypot(m.x - o.x, m.z - o.z); if (d > T.range + m.def.radius) continue; if (Math.abs(angDiff(yawTo(o, m), p.aimYaw)) > T.half + m.def.radius / Math.max(d, 1)) continue; if (Math.abs(m.y + m.def.height * 0.5 - (o.y + Math.tan(p.aimPitch) * d)) > m.def.height * 0.5 + 1.5) continue; this.douse(m, p.essence, this.stat.spray); m.hurtOnce = true; startle(this, m, p, 0.35); }
    for (const h of this.hydrants) if (p.essence === 'brace' && Math.hypot(h.x - o.x, h.z - o.z) < 3 && h.open <= 0) this.openHydrant(h);
  }

  /** One dose of an essence, and what it does together with what is already there. */
  douse(m, e, k = 1) {
    const E = ESSENCES[e]; if (!E || m.gone) return;
    push(this, m, E.push * k * (e === 'brace' ? this.stat.heat : 1));
    if (e === 'olio') { m.oil = Math.min(12, m.oil + E.oil * k); if (m.burn > 0) m.burn = Math.min(9, m.burn + 1.2 * k); }
    if (e === 'gelo') { const was = m.frost; m.frost = Math.min(1.35, m.frost + E.frost * k * (m.wet > 0 ? 1.7 : 1) / Math.sqrt(m.def.cap)); m.burn = 0; if (was < 1 && m.frost >= 1) this.emit('frozen', { m: m.uid, x: m.x, y: m.y + 1, z: m.z }); }
    if (e === 'brace' || e === 'scintilla') { if (m.oil > 0 && m.burn <= 0) { m.burn = Math.min(9, 3 + m.oil * 0.5); m.oil = 0; this.emit('ignite', { m: m.uid, x: m.x, y: m.y + 1, z: m.z }); } }
    if (e === 'brace') { if (m.frost >= 1) { m.frost = 0; this.emit('shock', { m: m.uid, x: m.x, y: m.y + 1, z: m.z }); const sh = Object.values(m.parts).find((q) => q.on && m.def.parts[q.id].kind === 'shell'); if (sh) breakPart(this, m, sh.id, 'shock'); for (const q of Object.values(m.parts)) if (q.on && m.def.parts[q.id].kind !== 'shell') { q.hp -= 14 * this.diff.part; if (q.hp <= 0) breakPart(this, m, q.id, 'shock'); } stagger(this, m, 1.2, true); } else m.frost = Math.max(0, m.frost - 0.1 * k); }
    if (e === 'scintilla') { const was = m.spark; m.spark = Math.min(4, m.spark + E.spark * k * (m.wet > 0 || this.rain > 0.5 ? 2.6 : 1.3)); if (was < 1 && m.spark >= 1) { stagger(this, m, m.wet > 0 ? 2.4 : 1.3, true); this.emit('zap', { m: m.uid, x: m.x, y: m.y + 1, z: m.z }); if (m.wet > 0) for (const o of this.machines) if (o !== m && hostile(o) && o.wet > 0 && dist2(o, m) < 6) { stagger(this, o, 1.8, true); o.spark = 2; this.emit('zap', { m: o.uid, x: o.x, y: o.y + 1, z: o.z, x2: m.x, z2: m.z }); } } }
  }

  melee() {
    const p = this.player, heavy = false; let any = false;
    for (const m of this.machines) { if (m.gone || m.tuned || m.state === 'dead') continue; const d = dist2(m, p); if (d > MELEE.reach + m.def.radius || Math.abs(m.y - p.y) > 2) continue; if (Math.abs(angDiff(yawTo(p, m), p.yaw)) > MELEE.arc) continue;
      let part = null, bd = 1.7; for (const id in m.parts) { const q = m.parts[id]; if (!q.on || q.sealed) continue; const k = Math.hypot(q.x - p.x - Math.sin(p.yaw) * 0.9, q.y - p.y - 1.1, q.z - p.z - Math.cos(p.yaw) * 0.9); if (k < bd) { bd = k; part = id; } }
      any = true; m.hurtOnce = true; hit(this, m, part, MELEE.dmg * this.stat.part, { leak: 5, from: p, how: 'wrench' }); if (m.def.size === 1) m.stun = Math.max(m.stun, 0.12); }
    for (const h of this.hydrants) if (!any && dist2(h, p) < 1.6) { this.openHydrant(h); any = true; }
    this.emit(any ? 'clang' : 'whiff', { x: p.x + Math.sin(p.yaw), y: p.y + 1, z: p.z + Math.cos(p.yaw) }); if (any) this.noise(p.x, p.z, 8);
  }

  // ── blows received ────────────────────────────────────────────────────────
  victims(m) { const v = []; if (m.tuned) { for (const o of this.machines) if (o !== m && hostile(o)) v.push(o); } else { if (this.player.state !== 'down') v.push(this.player); for (const o of this.machines) if (o.tuned && !o.gone && o.state !== 'stall') v.push(o); } return v; }
  mayAttack(m) { if (m.def.size > 2 || m.tuned) return true; let n = 0; for (const o of this.machines) if (o !== m && o.atk && !o.tuned && o.atk.phase !== 'rec') n++; return n < (this.difficulty === 'virtuosa' ? 3 : this.difficulty === 'storia' ? 1 : 2); }
  hurt(dmg, from, knock = 0, sure = false) {
    const p = this.player; if (p.state === 'down' || p.inv > 0 && !sure || this.god) return;
    dmg *= this.diff.hurt * this.stat.armor; p.hp -= dmg; p.inv = 0.45; p.hurtT = 0.35; p.held = 0;
    if (p.state === 'climb' || p.state === 'busy') { p.busy = null; this.tune = null; p.state = 'ground'; p.move = null; }
    if (from && knock && p.state !== 'ride') { const a = yawTo(from, p); p.vx += Math.sin(a) * knock; p.vz += Math.cos(a) * knock; }
    this.emit('hurt', { dmg, x: p.x, y: p.y + 1, z: p.z, fx: from?.x, fz: from?.z });
    if (p.hp <= 0) { p.hp = 0; p.state = 'down'; p.t = 0; this.emit('down'); }
  }
  dodged(m) { const p = this.player; if (p.golden > 1.5) return; p.golden = 2.6 + this.stat.golden; p.focus = Math.min(100, p.focus + 12); this.emit('golden', { x: p.x, y: p.y + 1, z: p.z }); }
  heal() { const p = this.player; if (this.ammo.tisana <= 0 || p.hp >= p.hpMax - 1) return; this.ammo.tisana--; p.hp = Math.min(p.hpMax, p.hp + 48 * this.diff.heal); this.emit('heal'); this.emit('healed', { x: p.x, y: p.y + 1, z: p.z }); }
  blast(x, y, z, r, dmg, knock, from) { for (const T of this.victims(from || { tuned: false })) { const d = Math.hypot(T.x - x, T.z - z); if (d > r || Math.abs(T.y - y) > 3) continue; if (T === this.player) { if (T.inv > 0) this.dodged(from); else this.hurt(dmg * (1.15 - d / r * 0.5), { x, z }, knock); } else hit(this, T, null, dmg, { foe: true, leak: dmg * 0.6 }); } }
  explode(m) {
    const B = GAUGE, k = 0.8 + m.def.size * 0.25; m.state = 'dead'; m.t = 0; m.gone = true; this.emit('explode', { m: m.uid, kind: m.kind, x: m.x, y: m.y + 1, z: m.z, r: B.burstR * k, yaw: m.yaw });
    this.noise(m.x, m.z, 26); const p = this.player, d = dist2(p, m); if (d < B.burstR * k && Math.abs(p.y - m.y) < 3.5) this.hurt(B.burstDmg * (1.2 - d / (B.burstR * k)), m, 9);
    for (const o of this.machines) if (o !== m && !o.gone && o.state !== 'dead' && dist2(o, m) < B.burstR * k * 1.15) { push(this, o, 22 * k, 'blast'); stagger(this, o, 1.2); const q = Object.values(o.parts).filter((a) => a.on && !a.sealed); if (q.length) hit(this, o, this.rng.pick(q).id, 26, { foe: o.tuned, from: p, how: 'blast' }); }
    this.drop('ferro', 2, m.x, m.y + 1, m.z); this.drop('carbone', 1, m.x, m.y + 1, m.z); this.finish(m, 'burst');
  }

  // ── the end of a hunt ─────────────────────────────────────────────────────
  onStall(m) { this.emit('objective', { k: 'stall', kind: m.kind }); }
  onBreak(m, id, how) { this.stats('break', m.kind, id); this.quests?.heard('break', { kind: m.kind, part: id, m, how }); }
  stats(k, a) { const s = (this.record ??= {}); s[k] = (s[k] || 0) + 1; }
  finish(m, how) { this.kills[m.kind] = (this.kills[m.kind] || 0) + 1; this.stats(how, m.kind); this.gainXp?.(m.def.xp * (how === 'tuned' ? 1.3 : how === 'burst' ? 0.8 : 1)); this.emit('finish', { kind: m.kind, how, m: m.uid }); this.crowd?.relief(m); this.quests?.heard('finish', { kind: m.kind, how, m }); }
  drop(k, n, x, y, z) { this.pickups.push({ k, n: Math.max(1, Math.round(n)), x, y, z, vx: this.rng.range(-2, 2), vy: this.rng.range(2.5, 4.5), vz: this.rng.range(-2, 2), t: 0 }); }
  gain(k, n) { if (CRAFT[k]) this.ammo[k] = Math.min(this.maxOf(k), (this.ammo[k] || 0) + n); else this.bag[k] = (this.bag[k] || 0) + n; this.emit('gain', { k, n }); }
  stepPickups(dt) { const p = this.player; for (const q of this.pickups) { q.t += dt; const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.t > 0.5 && d < 3.2 && Math.abs(q.y - p.y - 0.8) < 3) { const k = Math.min(1, dt * 9); q.x += (p.x - q.x) * k; q.y += (p.y + 0.9 - q.y) * k; q.z += (p.z - q.z) * k; if (d < 0.7) { q.gone = true; this.gain(q.k, q.n); } continue; } const g = this.world.ground(q.x, q.z, q.y + 0.2, 0.3) + 0.15; if (q.y > g || q.vy > 0) { q.vy -= 14 * dt; q.x += q.vx * dt; q.y = Math.max(g, q.y + q.vy * dt); q.z += q.vz * dt; } if (q.t > 240) q.gone = true; } if (this.pickups.some((q) => q.gone)) this.pickups = this.pickups.filter((q) => !q.gone); }
  maxOf(k) { return Math.round(CRAFT[k].max * (this.stat.bag || 1)); }
  canCraft(k) { const c = CRAFT[k]; return (this.ammo[k] || 0) < this.maxOf(k) && Object.entries(c.cost).every(([i, n]) => (this.bag[i] || 0) >= n); }
  craft(k) { if (!this.canCraft(k)) return false; const c = CRAFT[k]; for (const [i, n] of Object.entries(c.cost)) this.bag[i] -= n; this.ammo[k] = Math.min(this.maxOf(k), (this.ammo[k] || 0) + c.n); if (this.quests) this.quests.crafted++; this.emit('craft', { k }); return true; }

  // ── listening ─────────────────────────────────────────────────────────────
  listen() {
    const p = this.player, R = this.stat.listenR; this.emit('listen', { x: p.x, y: p.y + 1.3, z: p.z, r: R });
    for (const m of this.machines) if (!m.gone && dist2(m, p) < R) this.hear(m);
    if (this.city === 'accordo') this.emit('answers', { list: answers(this) });
    this.quests?.heard('listen', { x: p.x, z: p.z });
  }
  hear(m) { const k = (this.know[m.kind] ??= []); let fresh = 0; for (const id in m.parts) { if (m.parts[id].sealed) continue; m.parts[id].heard = true; if (!k.includes(id)) { k.push(id); fresh++; } } m.heardT = this.stat.listenT; if (fresh) { this.emit('learn', { kind: m.kind, full: this.knows(m.kind) }); this.gainXp?.(5 * fresh); } }
  knows(kind) { return (this.know[kind]?.length || 0) >= Object.keys(MACHINES[kind].parts).length; }

  // ── what the action button offers ─────────────────────────────────────────
  nearestMachine(p, r, f = hostile) { let b = null, bd = r; for (const m of this.machines) if (!m.gone && f(m)) { const d = dist2(m, p) - m.def.radius; if (d < bd && Math.abs(m.y - p.y) < 2.5) { bd = d; b = m; } } return b; }
  findPrompts() {
    const p = this.player, out = [];
    for (const m of this.machines) { if (m.gone || m.state === 'dead' || m.def.boss) continue; const d = dist2(m, p) - m.def.radius; if (d > 1.5 || Math.abs(m.y - p.y) > 2) continue;
      if (m.tuned) { if (m.def.ride && m.state !== 'stall') out.push({ k: 'ride', m }); continue; }
      const can = this.canTune(m); if (m.pupil) continue; if (m.asleep) { if (can) out.push({ k: 'tune', m }); break; }
      if (m.state === 'stall') { out.push({ k: 'dismantle', m }); if (can) out.push({ k: 'tune', m }); break; }
      if ((m.state === 'work' || m.state === 'curious' && m.aware < 0.8) && (Math.abs(angDiff(yawTo(m, p), m.yaw)) > 1.5 || this.city === 'accordo' && !m.hurtOnce)) { if (m.def.size === 1) out.push({ k: 'silent', m }); if (can) out.push({ k: 'tune', m }); if (out.length) break; }
    }
    if (out.length < 2) { const e = this.extraPrompts?.(p); if (e) out.push(...e); }
    if (!out.length) for (const c of this.layout.pipes) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), px = c.x + s * 0.3, pz = c.z + k * 0.3; if (Math.hypot(px - p.x, pz - p.z) < 1.1 && p.y < c.y1 - 1.5 && p.y > c.y0 - 1) { out.push({ k: 'climb', c }); break; } if (Math.abs(p.y - c.y1) < 0.7 && Math.hypot(c.x - s * 0.7 - p.x, c.z - k * 0.7 - p.z) < 1.3) { out.push({ k: 'down', c }); break; } }
    if (!out.length) for (const z of this.layout.zips) if (Math.hypot(z.a.x - p.x, z.a.y - 1.9 - p.y, z.a.z - p.z) < 2) { out.push({ k: 'zip', z }); break; }
    if (!out.length) { const v = findLedge(this, p.yaw, 3.45, 0.9); if (v) out.push({ k: 'vault', v }); }
    return out.slice(0, 2);
  }
  canTune(m) { return this.knows(m.kind) && !m.def.boss && (m.def.size < 3 || this.keys?.[m.def.rank]) && this.machines.filter((o) => o.tuned && !o.gone).length < this.stat.tamed + (m.def.ride ? 1 : 0); }
  busy(o) { const p = this.player; p.busy = { t: 0, ...o }; p.state = 'busy'; p.t = 0; }
  act(q) {
    const p = this.player, m = q.m;
    if (q.k === 'climb') { p.move = q.c; p.crouch = false; p.state = 'climb'; p.t = 0; p.y += 0.15; this.emit('grab', p); }
    else if (q.k === 'down') { const c = q.c; p.move = c; p.state = 'climb'; p.t = 0; p.y = c.y1 - 1.5; p.x = c.x + Math.sin(c.yaw) * 0.3; p.z = c.z + Math.cos(c.yaw) * 0.3; }
    else if (q.k === 'zip') { const { a, b } = q.z, l = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); p.move = { a, b, t: 0, dur: l / 12, sag: l * 0.035 }; p.yaw = yawTo(a, b); p.state = 'zip'; p.t = 0; this.emit('zip'); }
    else if (q.k === 'vault') { startVault(p, q.v, 0.35 + (q.v.y - p.y) * 0.2); this.emit('grab', p); }
    else if (q.k === 'dismantle') { m.held = true; this.busy({ kind: 'dismantle', dur: 1.5, face: m, cancel: false, done: () => this.dismantle(m) }); this.emit('dismantle', { m: m.uid, x: m.x, y: m.y, z: m.z }); }
    else if (q.k === 'silent') { m.stun = 1.4; this.busy({ kind: 'silent', dur: 0.9, face: m, cancel: false, done: () => { m.hurtOnce = true; push(this, m, -100 * m.def.cap); this.stats('silent'); this.quests?.heard('silent', { kind: m.kind }); } }); this.emit('dismantle', { m: m.uid, x: m.x, y: m.y, z: m.z }); }
    else if (q.k === 'tune') tuningStart(this, m); else if (q.k === 'ride') this.mount(m);
    else this.extraAct?.(q);
  }
  dismantle(m) {
    if (m.gone) return; const L = m.def.loot, k = this.stat.loot; for (const [i, [a, b]] of Object.entries(L)) { const n = Math.round(this.rng.range(a, b + 0.99) * k - 0.5); if (n > 0) this.gain(i, n); }
    for (const id in m.parts) if (m.parts[id].on) for (const [i, n] of Object.entries(m.def.parts[id].drop || {})) this.gain(i, n);
    m.gone = true; m.state = 'dead'; this.emit('dismantled', { m: m.uid, kind: m.kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw }); this.finish(m, 'clean');
  }

  // machines that throw things
  enemyShot(m, a, T, n) { const o = m.parts[a.part] && m.parts[a.part].on ? m.parts[a.part] : { x: m.x, y: m.y + 1.4, z: m.z }, lead = 0.35, tx = T.x + (T.vx || 0) * lead, tz = T.z + (T.vz || 0) * lead, dx = tx - o.x, dy = T.y + 0.9 - o.y, dz = tz - o.z, l = Math.hypot(dx, dy, dz) || 1, sp = a.speed || 15, sway = this.rng.range(-1, 1) * (a.spread || 0.05); this.shots.push({ x: o.x, y: o.y, z: o.z, vx: (dx / l + dz / l * sway) * sp, vy: dy / l * sp, vz: (dz / l - dx / l * sway) * sp, g: 0, t: 0, dmg: a.dmg, r: a.rad || 0.4, m, kind: a.shot || 'spark', knock: a.knock || 2 }); this.emit('enemyShot', { x: o.x, y: o.y, z: o.z, kind: a.shot }); }
  lob(m, a, A) { const n = a.count || 1; for (let i = 0; i < n; i++) { const o = m.parts[a.part]?.on ? m.parts[a.part] : { x: m.x, y: m.y + 2, z: m.z }, tx = A.x + (i ? this.rng.range(-3.5, 3.5) : 0), tz = A.z + (i ? this.rng.range(-3.5, 3.5) : 0), T = a.fly || 1.15, g = 14; this.shots.push({ x: o.x, y: o.y, z: o.z, vx: (tx - o.x) / T, vy: (A.y - o.y) / T + g * T / 2, vz: (tz - o.z) / T, g, t: 0, dmg: a.dmg, blast: a.rad, m, kind: a.shot || 'capsule', knock: a.knock || 4, tx, tz, life: T, elem: a.elem }); this.emit('mark', { x: tx, y: A.y, z: tz, r: a.rad, dur: T }); } this.emit('enemyShot', { x: m.x, y: m.y + 2, z: m.z, kind: a.shot }); }
  stepShots(dt) {
    for (const s of this.shots) { const a = { x: s.x, y: s.y, z: s.z }; s.t += dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const l = Math.hypot(s.x - a.x, s.y - a.y, s.z - a.z) || 1e-6, d = { x: (s.x - a.x) / l, y: (s.y - a.y) / l, z: (s.z - a.z) / l };
      if (s.blast) { if (s.t >= s.life || this.world.ray(a, d, l) < l && s.t > 0.3) { s.gone = true; this.emit('boom', { x: s.x, y: s.y, z: s.z, r: s.blast, kind: s.kind }); this.blast(s.x, s.y, s.z, s.blast, s.dmg, s.knock, s.m); if (s.elem === 'steam') this.cloud(s.x, s.z, s.blast, 4, s.y); } continue; }
      for (const T of this.victims(s.m)) { const isP = T === this.player, q = segPoint(a, s, { x: T.x, y: T.y + (isP ? (T.crouch ? 0.6 : 1) : 1), z: T.z }); if (q.d < s.r + (isP ? 0.4 : T.def.radius)) { if (isP) { if (T.inv > 0) { this.dodged(s.m); continue; } this.hurt(s.dmg, s.m, s.knock); } else hit(this, T, null, s.dmg, { foe: true, leak: s.dmg * 0.7 }); s.gone = true; break; } }
      if (!s.gone && (this.world.ray(a, d, l) < l || s.t > 4)) { s.gone = true; this.emit('chip', { x: s.x, y: s.y, z: s.z, kind: 'spark' }); } }
    this.shots = this.shots.filter((s) => !s.gone);
  }

  bossFight(kind, o) { const m = this.spawn({ kind, id: `boss-${kind}`, ...o }); m.y = o.y ?? 0; this.boss = new Boss(this, m, o); return this.boss; }

  // ── in the saddle ─────────────────────────────────────────────────────────
  mount(m) { const p = this.player; p.ride = m; m.ridden = true; m.atk = null; m.path = null; p.state = 'ride'; p.t = 0; p.crouch = false; p.held = 0; this.emit('mount', { m: m.uid, x: m.x, y: m.y, z: m.z }); }
  dismount(jump) { const p = this.player, m = p.ride; if (!m) return; p.ride = null; m.ridden = false; m.clip = 'idle'; p.x = m.x + Math.cos(m.yaw) * (jump ? 0 : 0.9); p.z = m.z - Math.sin(m.yaw) * (jump ? 0 : 0.9); p.y = jump ? m.y + 1.2 : m.y; p.vx = Math.sin(m.yaw) * m.speed; p.vz = Math.cos(m.yaw) * m.speed; p.vy = jump ? 6 : 0; p.fallY = p.y; p.state = jump ? 'air' : 'ground'; p.t = 0; m.speed *= 0.3; if (!jump) this.world.resolve(p, P.r, P.h); this.emit('dismount'); }
  stepRide(inp, dt) {
    const p = this.player, m = p.ride; if (!m || m.gone || m.state === 'stall') { this.dismount(); return; }
    if (inp.dodge) return this.dismount(true); if (inp.act) return this.dismount(false);
    if (inp.tool) p.tool = inp.tool; if (inp.essence) p.essence = inp.essence; if (inp.heal) this.heal(); if (inp.listen && p.listenCd <= 0) { p.listen = this.stat.listenT; p.listenCd = 1.2; this.listen(); }
    const mag = clamp(Math.hypot(inp.mx, inp.mz)), want = mag > 0.1 ? Math.atan2(inp.mx, inp.mz) : m.yaw, off = angDiff(want, m.yaw), top = mag > 0.1 ? 11.5 * this.stat.ride * mag * (1 - Math.min(0.7, Math.abs(off) * 0.35)) : 0;
    m.speed = damp(m.speed, top, top > m.speed ? 1.6 : 3, dt); m.yaw += clamp(off, -1, 1) * (3.2 - Math.min(1.6, m.speed * 0.13)) * dt; const ox = m.x, oz = m.z;
    m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt; const hit = this.world.resolve(m, 0.5, 2.2, 0.6); const g = this.world.ground(m.x, m.z, m.y, 0.7); if (g < m.y - 1.6 || g < this.world.water(m.x, m.z)) { m.x = ox; m.z = oz; m.speed *= 0.2; } else m.y = damp(m.y, g, 16, dt); if (hit) m.speed = Math.min(m.speed, 4);
    for (const o of this.machines) if (o !== m && hostile(o) && m.speed > 7 && dist2(o, m) < o.def.radius + 0.9) { hit2(this, o, m); m.speed *= 0.3; }
    m.clip = m.speed > 7 ? 'run' : m.speed > 0.4 ? 'walk' : 'idle'; m.lean = damp(m.lean || 0, -off * Math.min(1, m.speed / 8) * 0.35, 6, dt);
    p.x = m.x; p.z = m.z; p.y = m.y + 0.95; p.yaw = m.yaw; p.speed = m.speed; p.vx = Math.sin(m.yaw) * m.speed; p.vz = Math.cos(m.yaw) * m.speed; p.fallY = p.y;
    p.aimYaw = inp.yaw; p.aimPitch = inp.pitch; const T = TOOLS[p.tool], wants = inp.fire && p.cool <= 0; p.aiming = !!(inp.fire || inp.aim);
    if (p.tool === 'mantice') { p.held = wants ? p.held + dt : 0; if (wants) this.spray(dt); else p.spray = 0; } else if (wants) p.held += dt / this.timeScale; else if (p.held > 0) { if (!inp.cancel) this.shoot(p.held); p.held = 0; } void T;
    if (m.speed > 5) this.noise(m.x, m.z, 9, true);
  }

  // back on her feet
  revive(at) { const p = this.player, s = at || this.checkpoint || p.safe; Object.assign(p, makePlayer(s.x, s.y, s.z, s.yaw ?? p.yaw), { tool: p.tool, essence: p.essence, hp: p.hpMax, hpMax: p.hpMax }); if (this.quests?.sim) p.ride = null; this.shots = []; this.lines = []; for (const m of this.machines) if (m.state !== 'stall' && !m.tuned && !m.def.boss) { m.aware = 0; m.atk = null; m.state = 'work'; m.t = 0; m.path = null; if (!m.def.boss) m.gauge = GAUGE.rest; } this.boss?.reset(); this.combat = 0; this.timeScale = 1; this.emit('revive'); }
}
const CAM = {};
function rideParts(sim, m, dt) { const r = SOCKETS[m.kind]?.[m.clip]; m.clipT += r?.stride ? dt * m.speed / r.stride * r.dur : dt; place(sim, m); }
function hit2(sim, o, m) { hit(sim, o, null, 18, { leak: 12, from: m }); stagger(sim, o, 1.2); sim.emit('crash', { m: o.uid, x: o.x, y: o.y + 0.8, z: o.z }); }
export { noteAt, hostile, has, alert, place };
