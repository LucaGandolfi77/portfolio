/** The people of the city, down in the street: errands, fear, relief, and what each ending makes of them.
 *  They have dice of their own and never touch machines, shots or missions: with or without them the hunt is the same. */
import { Rng, angDiff, clamp, dist2, yawTo } from '../core/math.js';
import { frontDoors } from '../data/doors.js';
import { hostile } from './machine.js';
import { MAIN } from '../data/quests.js';

const WALK = 1.25, JOG = 3, RUN = 4.1, FAR = 74, UNDER = 236, TOWER = { x: 75, z: 75 };
export const BODIES = 5, CROWD = { bassa: 4, media: 8, alta: 12 };
const TINTS = [[0.12, 0.18, 0.32], [0.36, 0.13, 0.08], [0.15, 0.24, 0.16], [0.46, 0.31, 0.11], [0.24, 0.11, 0.17], [0.11, 0.25, 0.27], [0.55, 0.49, 0.4], [0.13, 0.13, 0.15], [0.29, 0.19, 0.12]];
const places = new WeakMap();

/** Doors, seats, stalls, water, and corners wide enough for a fire: read once from the layout. */
export function survey(layout, world) {
  let P = places.get(layout); if (P) return P; const doors = frontDoors(layout, world), jobs = [];
  const add = (x, z, y, yaw, clip) => { const k = world.navSnap(x, z, 1); if (k < 0 || z > UNDER) return false; const n = world.navPoint(k), t = { x, y: y + 0.1, z }; if (Math.hypot(n.x - x, n.z - z) > 3 || Math.abs(n.y - y) > 0.7) return false; if (clip !== 'sit') { world.resolve(t, 0.25, 1.6); if (Math.hypot(t.x - x, t.z - z) > 0.15) return false; } jobs.push({ x, y, z, yaw, clip }); return true; };
  for (const b of layout.props) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw);
    if (b.k === 'bench') for (const i of [-0.45, 0.45]) add(b.x + i * c + 0.05 * s, b.z - i * s + 0.05 * c, b.y, b.yaw, 'sit');
    if (b.k === 'stall') for (const i of [-0.6, 0.6]) add(b.x + i * c + 0.95 * s, b.z - i * s + 0.95 * c, b.y, b.yaw + Math.PI, 'labour') || add(b.x + i * c - 0.95 * s, b.z - i * s - 0.95 * c, b.y, b.yaw, 'labour'); }
  for (const h of layout.hydrants) for (let i = 0; i < 4; i++) { const a = h.yaw + i * Math.PI / 2; if (add(h.x + Math.sin(a) * 0.85, h.z + Math.cos(a) * 0.85, h.y, a + Math.PI, 'labour')) break; }
  // fires: open ground, doors around, not on top of each other
  const n = world.nav, fires = []; for (let k = 0; k < n.clear.length; k++) { if (n.clear[k] < 3) continue; const p = world.navPoint(k); if (p.z > UNDER || Math.abs(p.y) > 0.1 || fires.some((f) => dist2(f, p) < 40) || doors.filter((d) => dist2(d, p) < 26).length < 3) continue; if (layout.solids.some((s) => !s.walk && !s.ghost && s.y0 < 2 && s.y1 > 0.3 && Math.hypot(s.x - p.x, s.z - p.z) < 2.4 + Math.min(s.hx, s.hz))) continue; fires.push(p); }
  P = { doors, jobs, fires }; places.set(layout, P); return P;
}

export class Crowd {
  constructor(sim) { this.sim = sim; this.rng = new Rng(4711); this.list = []; this.max = CROWD.media; this.id = 0; this.n = 0; this.seed = true; this.wait = 0; this.opened = new Map(); this.fires = []; this.paths = 0; }
  get places() { return survey(this.sim.layout, this.sim.world); }

  /** How many are about: nobody before Colombe has shown it can be done, then more with every mission. */
  want() {
    const s = this.sim, Q = s.quests; if (!Q?.done('m1') || s.player.z > UNDER || s.boss && !s.boss.over) return 0; if (s.city) return this.max;
    return Math.max(2, Math.round(this.max * (0.4 + 0.07 * MAIN.filter((m) => Q.done(m)).length) * (1 - 0.35 * s.night) * (1 - 0.5 * s.rain)));
  }

  /** What people are afraid of. */
  scary(m) { const s = this.sim; return hostile(m) && !m.gone && !m.pupil && !m.asleep && m.state !== 'stall' && m.state !== 'dead' && !(s.peace && !m.hurtOnce); }
  threat(q) { let b = null, bd = 1e9; for (const m of this.sim.machines) { if (Math.abs(m.x - q.x) > 24 || !this.scary(m)) continue; const d = dist2(m, q) - m.def.radius; if (d < (m.state === 'fight' || m.state === 'burst' ? 21 : 10) && d < bd && Math.abs(m.y - q.y) < 6) { b = m; bd = d; } } return b; }

  step(dt) {
    const s = this.sim, p = s.player, L = this.list; this.n++; this.paths = 0;
    if (this.last && Math.hypot(this.last.x - p.x, this.last.z - p.z) > 25) { this.list = []; this.seed = true; return void (this.last = { x: p.x, z: p.z }); } this.last = { x: p.x, z: p.z };
    this.fires = s.city === 'silenzio' ? this.places.fires : NONE; for (const f of this.fires) { const d = dist2(f, p); if (d < 0.6 && Math.abs(p.y - f.y) < 1) { const k = (0.6 - d) / (d || 1); p.x += (p.x - f.x) * k; p.z += (p.z - f.z) * k; } }
    const want = this.want(); if (!want && !L.length) return;
    if (this.n % 20 === 0) { const out = L.filter((q) => !q.guest).length; if (this.seed) { this.seed = false; for (let i = 0; i < want; i++) this.enter(true); } else if (out < want && (this.wait -= dt * 20) <= 0) { this.wait = this.rng.range(0.8, 3); this.enter(false); } }
    for (const q of L) this.live(q, dt, want);
    for (const [k, t] of this.opened) if (t <= 0) this.opened.delete(k); else this.opened.set(k, t - dt);
    if (L.some((q) => q.gone)) this.list = L.filter((q) => !q.gone);
  }

  make(o) { const r = this.rng, body = r.int(BODIES), q = { id: ++this.id, body, size: body === 4 ? 0.74 : r.range(0.94, 1.04), tint: [r.pick(TINTS), r.pick(TINTS)], x: 0, y: 0, z: 0, yaw: 0, speed: 0, pace: r.range(0.9, 1.12), clip: 'stand', t: 0, st: 'in', tries: 0, stuck: 0, path: null, goal: null, look: null, ...o }; this.list.push(q); return q; }

  /** Somebody new. seed: the scene is just opening, so they may already be about their business. */
  enter(seed) {
    const s = this.sim, p = s.player, r = this.rng, ring = (R) => this.places.doors.filter((d) => { const l = dist2(d, p); return l > 7 && l < R && Math.abs(d.y - p.y) < 25; }); let near = ring(44); if (near.length < 2) near = ring(66); if (!near.length) return; // the gardens are a long way from any door
    let from = near; if (this.fires.length) { const f = near.filter((d) => this.fires.some((o) => dist2(o, d) < 26)); if (f.length) from = f; } const home = r.pick(from); if (this.list.some((q) => q.home === home && q.st === 'in') || this.threat({ x: home.ox, y: home.y, z: home.oz })) return;
    if (s.city === 'la') { const to = this.other(home); if (!to) return; const tint = [[0.3, 0.32, 0.36], [0.16, 0.17, 0.2]]; for (let i = 0; i < 4 && this.list.length < this.max; i++) this.make({ home, to, tint, pace: 1, file: 1, x: home.x, y: home.y, z: home.z, t: 0.2 + i * 0.95 }); return; }
    const q = this.make({ home, x: home.x, y: home.y, z: home.z, t: 0.1 }); if (!seed) return;
    q.goal = this.errand(q); if (!q.goal || dist2(q.goal, p) < 6 || this.threat(q.goal)) return; const g = q.goal; Object.assign(q, { x: g.x, y: g.y, z: g.z, yaw: g.yaw, st: 'do', t: r.range(2, 9) });
  }
  other(home) { const l = this.places.doors.filter((d) => d !== home && dist2(d, home) > 14 && dist2(d, home) < 46); return l.length ? this.rng.pick(l) : null; }

  /** Something to do: sit, buy, fetch water, warm up, keep a machine company, call on a neighbour. */
  errand(q) {
    const s = this.sim, r = this.rng, at = { x: q.x, z: q.z }, free = (g) => !this.list.some((o) => o !== q && o.goal && Math.hypot(o.goal.x - g.x, o.goal.z - g.z) < 0.5);
    if (s.city === 'silenzio') { const F = this.fires.filter((f) => dist2(f, at) < 48).sort((a, b) => dist2(a, at) - dist2(b, at)).slice(0, 2); if (F.length && r.chance(0.85)) { const f = F[r.chance(0.75) ? 0 : F.length - 1]; for (let i = 0, a0 = r.int(6); i < 6; i++) { const a = (a0 + i) / 6 * 6.283, g = { x: f.x + Math.sin(a) * 1.25, y: f.y, z: f.z + Math.cos(a) * 1.25, yaw: a + Math.PI, clip: 'warm', dur: r.range(35, 80) }; if (free(g)) return g; } } }
    if (s.city === 'accordo' && r.chance(0.7)) { const M = s.machines.filter((m) => !m.gone && m.def.size < 3 && !m.def.fly && !m.ridden && !m.hurtOnce && m.z < UNDER && dist2(m, at) < 40 && !this.list.some((o) => o.goal?.m === m && o !== q && r.chance(0.6))); if (M.length) return this.beside(r.pick(M)); }
    const J = this.places.jobs.filter((g) => dist2(g, at) < 40 && dist2(g, s.player) < 50 && free(g)); if (J.length && r.chance(0.72)) return { ...r.pick(J), dur: r.range(6, 16) };
    const d = this.other(q.home); return d && { x: d.ox, y: d.y, z: d.oz, yaw: d.yaw + Math.PI, clip: 'talk', dur: r.range(2, 5), door: d };
  }
  beside(m) { const a = m.yaw + this.rng.pick([-1.3, 1.3, -0.7, 0.7]), d = m.def.radius + 1.1; return { x: m.x + Math.sin(a) * d, y: m.y, z: m.z + Math.cos(a) * d, yaw: a + Math.PI, clip: this.rng.pick(['talk', 'labour', 'stand']), dur: this.rng.range(8, 18), m }; }

  go(q, to, st) { if (this.paths) return false; this.paths++; const w = this.sim.world, P = w.path(q, to, 1, 900); if (!P) return false; const e = P.at(-1); if (dist2(e, to) > 4) return false; P[P.length - 1] = { x: to.x, y: to.y, z: to.z }; q.path = P; q.i = P.length > 1 ? 1 : 0; q.st = st; q.stuck = 0; return true; }

  /** One step along the path. True on arrival. */
  move(q, dt, v) {
    const w = this.sim.world, p = this.sim.player; let T = q.path?.[q.i]; if (!T) return true; let d = dist2(q, T); const last = q.i === q.path.length - 1; if (d < (last ? 0.12 : 0.6)) { if (last) { q.speed = 0; return true; } T = q.path[++q.i]; d = dist2(q, T); }
    const want = yawTo(q, T); q.yaw += clamp(angDiff(want, q.yaw), -7 * dt, 7 * dt); q.speed += clamp(v * q.pace - q.speed, -8 * dt, 5 * dt); const l = Math.min(d, q.speed * dt), ox = q.x, oz = q.z; q.x += (T.x - q.x) / d * l; q.z += (T.z - q.z) / d * l;
    // round Colombe and round each other, never through a wall
    const side = (o, r) => { const dx = q.x - o.x, dz = q.z - o.z, e = Math.hypot(dx, dz); if (e < r && e > 1e-4) { const k = (r - e) / e * Math.min(1, 6 * dt); q.x += (dx - dz * 0.6) * k; q.z += (dz + dx * 0.6) * k; } };
    if (Math.abs(p.y - q.y) < 1.5) side(p, 1); if (!q.file) for (const o of this.list) if (o !== q && o.st !== 'in') side(o, 0.75);
    const wet = (x, z) => w.water(x, z) > -1e9 && w.ground(x, z, q.y, 0.75) < q.y - 0.4; if (wet(q.x, q.z)) { if (!wet(q.x, oz)) q.z = oz; else if (!wet(ox, q.z)) q.x = ox; else { q.x = ox; q.z = oz; } } // along the edge, not in
    if (!(last && d < 1.3)) w.resolve(q, 0.28, 1.6); const g = w.ground(q.x, q.z, q.y, 0.75); q.y += clamp(g - q.y, -4 * dt, 4 * dt);
    if (Math.hypot(q.x - ox, q.z - oz) < v * dt * 0.25) q.stuck += dt; else q.stuck = Math.max(0, q.stuck - dt); return false;
  }
  open(d) { this.opened.set(d, 0.7); }
  /** Through the doorway, straight. dir 1 out, -1 in. True when through. */
  pass(q, d, dt, dir, v) { this.open(d); const s = Math.sin(d.yaw), c = Math.cos(d.yaw), k = (q.x - d.x) * s + (q.z - d.z) * c, end = dir > 0 ? 1.2 : -0.75, n = dir > 0 ? Math.min(end, k + v * dt) : Math.max(end, k - v * dt), lx = ((q.x - d.x) * c - (q.z - d.z) * s) * (1 - Math.min(1, 6 * dt)); q.x = d.x + s * n + c * lx; q.z = d.z + c * n - s * lx; q.y = d.y; q.speed = v; q.clip = 'walk'; const want = dir > 0 ? d.yaw : d.yaw + Math.PI; q.yaw += clamp(angDiff(want, q.yaw), -9 * dt, 9 * dt); return n === end; }

  /** The way home when something is wrong: the nearest door that is not past the danger. */
  flee(q, m) { const D = this.places.doors.filter((d) => dist2(d, q) < 45).sort((a, b) => cost(a) - cost(b)); function cost(d) { const e = dist2(d, q); return e + (dist2(d, m) < e + 2 ? 40 : 0); } const d = D[0]; q.goal = null; if (d && this.go(q, { x: d.ox, y: d.y, z: d.oz }, 'flee')) { q.to = d; return true; } return false; }

  live(q, dt, want) {
    const s = this.sim, p = s.player, r = this.rng, far = dist2(q, p); q.t -= dt; q.look = null;
    if (far > FAR) { q.gone = true; return; }
    const out = q.st !== 'in' && q.st !== 'exit' && q.st !== 'home'; if (out && (this.n + q.id) % 12 === 0) q.fear = this.threat(q);
    if (out && q.fear && !['fright', 'flee'].includes(q.st)) { q.st = 'fright'; q.t = 0.55; q.yaw = yawTo(q, q.fear); q.clip = 'startle'; q.speed = 0; q.path = null; if (!this.said || s.time - this.said > 6) { this.said = s.time; s.emit('folk', { k: 'fright', x: q.x, y: q.y + 1.4, z: q.z }); } return; }
    if (s.unison > 0 && out) { q.speed = 0; q.clip = 'stand'; q.yaw += clamp(angDiff(yawTo(q, TOWER), q.yaw), -3 * dt, 3 * dt); q.t += dt; return; }
    switch (q.st) {
      case 'in': q.clip = 'stand'; q.speed = 0; if (q.t > 0) break; if (!want || this.list.length > want + 4 && !q.guest) { q.gone = true; break; } if ((this.n + q.id) % 15) break; if (this.threat({ x: q.home.ox, y: q.home.y, z: q.home.oz })) { q.t = 2; break; } Object.assign(q, { x: q.home.x - Math.sin(q.home.yaw) * 0.75, z: q.home.z - Math.cos(q.home.yaw) * 0.75, y: q.home.y, yaw: q.home.yaw, st: 'exit' }); break;
      case 'exit': if (this.pass(q, q.home, dt, 1, q.shy ? 0.8 : WALK)) { q.speed = 0; if (q.shy) { q.st = 'peek'; q.t = r.range(1.6, 3); q.clip = 'peek'; } else q.st = 'think'; } break;
      case 'peek': q.clip = 'peek'; if (q.t <= 0) { q.shy = false; q.st = 'think'; } break;
      case 'think': { q.clip = 'stand'; q.speed = 0; if ((this.n + q.id * 3) % 9) break;
        if (q.file) { if (!this.go(q, { x: q.to.ox, y: q.to.y, z: q.to.oz }, 'visit') && ++q.tries > 5) q.st = 'back'; break; }
        if (q.relief) { const g = q.relief; q.relief = null; if (this.go(q, g, 'walk')) { q.goal = g; q.hurry = true; } break; }
        const g = this.errand(q); if (g && this.go(q, g, 'walk')) { q.goal = g; q.tries = 0; } else if (!this.paths || (q.tries = (q.tries || 0) + 1) > 5) { q.tries = 0; q.st = 'back'; } break; }
      case 'walk': { const m = q.goal.m; if (m && (m.gone || dist2(m, q.goal) > m.def.radius + 4)) { q.goal = null; q.st = 'think'; break; } q.clip = q.speed > 2 ? 'run' : 'walk'; if (this.move(q, dt, q.hurry ? JOG : WALK)) { q.st = 'do'; q.hurry = false; q.t = q.goal.dur; } else if (q.stuck > 1.2) { q.goal = null; q.st = 'think'; } break; }
      case 'do': { const g = q.goal; q.speed = 0; q.clip = g.clip; if (g.m) { if (g.m.gone || dist2(g.m, q) > g.m.def.radius + 3.2) { q.goal = null; q.st = 'think'; break; } q.yaw += clamp(angDiff(yawTo(q, g.m), q.yaw), -4 * dt, 4 * dt); } else q.yaw += clamp(angDiff(g.face ? yawTo(q, p) : g.yaw, q.yaw), -5 * dt, 5 * dt);
        if (g.cheer) { g.cheer -= dt; q.clip = g.cheer > 0 ? 'cheer' : (Math.floor(s.time / 2.5) + q.id) % 2 ? 'talk' : 'stand'; } if (far < 4.5 && !g.m) q.look = p;
        if (q.t <= 0) { q.goal = null; if (q.guest && this.list.length > want) { q.st = 'back'; } else if (g.door && r.chance(0.7)) { q.home = g.door; q.st = 'home'; } else q.st = r.chance(0.45) ? 'back' : 'think'; } break; }
      case 'visit': q.clip = 'walk'; if (this.move(q, dt, WALK)) { q.home = q.to; q.st = 'home'; } else if (q.stuck > 2) q.st = 'back'; break;
      case 'back': q.clip = 'stand'; q.speed = 0; if ((this.n + q.id) % 7 === 0 && !this.go(q, { x: q.home.ox, y: q.home.y, z: q.home.oz }, 'return') && (q.tries = (q.tries || 0) + 1) > 6) { q.tries = 0; const d = this.places.doors.reduce((a, b) => (dist2(b, q) < dist2(a, q) ? b : a)); q.home = d; } break;
      case 'return': q.clip = 'walk'; if (this.move(q, dt, WALK)) q.st = 'home'; else if (q.stuck > 2) { q.st = 'back'; q.stuck = 0; } break;
      case 'home': if (this.pass(q, q.home, dt, -1, q.scared ? 3 : WALK)) { q.st = 'in'; q.speed = 0; if (q.scared) { q.scared = false; q.shy = true; q.t = r.range(5, 9); } else if (q.guest || q.file || this.list.length > want) q.gone = true; else q.t = r.range(4, 14); } break;
      case 'fright': q.clip = 'startle'; if (q.t <= 0) { if (q.fear && !this.flee(q, q.fear) && q.t < -2) { q.clip = 'cower'; } else if (!q.fear) q.st = 'think'; } break;
      case 'flee': q.clip = 'run'; if (this.move(q, dt, RUN)) { q.home = q.to; q.scared = true; q.st = 'home'; } else if (q.stuck > 0.8) { q.st = 'fright'; q.t = 0; } break;
    }
  }

  /** A machine has been stopped near by: whoever was hiding, and somebody else, comes to see. */
  relief(m) {
    const s = this.sim, p = s.player, r = this.rng; if (!this.want() || s.city === 'la' || dist2(m, p) > 40) return; const a0 = yawTo(p, m), L = this.list, at = (i) => { const a = a0 + [0.55, -0.6, 1.15, -1.2][i], g = { x: m.x + Math.sin(a) * 3.2, y: m.y, z: m.z + Math.cos(a) * 3.2 }, k = s.world.navSnap(g.x, g.z, 1); if (k < 0) return null; const n = s.world.navPoint(k); if (Math.abs(n.y - m.y) > 1.2) return null; if (dist2(n, g) > 1.2) Object.assign(g, n); return { ...g, y: n.y, yaw: 0, clip: 'stand', face: 1, cheer: r.range(4, 6), dur: r.range(10, 15) }; };
    let n = 0; const call = (q) => { const g = at(n); if (!g) return; q.relief = g; q.shy = false; q.fear = null; n++; };
    for (const q of L.filter((o) => dist2(o, m) < 45 && !q0(o)).sort((a, b) => dist2(a, m) - dist2(b, m))) { if (n >= 3) break; call(q); if (q.st === 'in') q.t = 0.5 + n * 0.5; else if (q.st !== 'home' && q.st !== 'exit' && q.st !== 'peek') { q.goal = null; q.st = 'think'; } else if (q.st === 'peek') q.t = 0.2; }
    const D = this.places.doors.filter((d) => dist2(d, m) < 34 && dist2(d, p) > 3).sort((a, b) => dist2(a, m) - dist2(b, m)); for (let i = 0; i < D.length && n < 4; i++) { const d = D[i]; if (L.some((q) => q.home === d && q.st === 'in')) continue; const q = this.make({ home: d, x: d.x, y: d.y, z: d.z, t: 0.7 + n * 0.55, guest: 1 }); call(q); }
    if (n) s.emit('folk', { k: 'relief', x: m.x, y: m.y + 1, z: m.z, n });
  }
}
const NONE = [], q0 = (o) => o.file || o.relief;
