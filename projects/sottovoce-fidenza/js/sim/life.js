/** Everybody else in town: walkers, cyclists, a few cars, the train. They give way; nobody is ever hurt. */
import { CAR_KINDS } from './world.js';
import { track, pointAt } from './auto.js';
import { wrap } from './ride.js';
const COATS = [[0.30, 0.25, 0.22], [0.18, 0.22, 0.30], [0.42, 0.33, 0.22], [0.36, 0.16, 0.15], [0.26, 0.32, 0.27], [0.50, 0.46, 0.38], [0.14, 0.14, 0.16], [0.44, 0.36, 0.40]], LIGHT = [[0.60, 0.58, 0.52], [0.36, 0.46, 0.55], [0.62, 0.42, 0.34], [0.55, 0.55, 0.32], [0.66, 0.62, 0.55], [0.30, 0.38, 0.34], [0.58, 0.32, 0.30], [0.42, 0.50, 0.44]];
const PAINT = [[0.52, 0.53, 0.54], [0.62, 0.62, 0.6], [0.16, 0.17, 0.19], [0.24, 0.3, 0.4], [0.42, 0.14, 0.12], [0.3, 0.36, 0.3]], BIKES = [[0.5, 0.2, 0.17], [0.2, 0.26, 0.36], [0.6, 0.58, 0.5], [0.2, 0.33, 0.25]];
const WALK = new Set(['pedestrian', 'footway', 'residential', 'path', 'living_street', 'cycleway', 'tertiary', 'unclassified', 'track']);
export class Life {
  constructor(world, seats = [], rnd = Math.random) { this.w = world; this.seats = seats; this.rnd = rnd; this.a = []; this.sit = []; this.crowd = 1; this.light = false; this.train = null; this.nextTrain = 25; this.t = 0; this.rail = this.#rail(); this.events = []; }
  /** How lively the town is, from hour, season and weather. */
  mood({ hour = 'golden', weather = 'clear', season = 'autumn' } = {}) {
    let k = { dawn: 0.3, morning: 1, noon: 0.75, golden: 1, dusk: 0.8, night: 0.3 }[hour] ?? 1; if (weather === 'rain') k *= 0.45; if (weather === 'fog') k *= 0.6; if (season === 'summer' && hour === 'dusk') k = 1.3; if (season === 'summer' && hour === 'noon') k *= 0.6; this.crowd = k; this.light = season === 'summer' || (season === 'spring' && hour !== 'dawn'); this.a = [];
    const out = weather !== 'rain' && !(season === 'winter' && hour !== 'noon') && hour !== 'dawn'; this.sit = out ? this.seats.filter((s) => s.r < 0.52 * k).map((s) => ({ ...s, kind: ['man', 'woman', 'elder', 'girl'][Math.floor(s.r * 971) % 4], c: this.#coat(s.r * 53) })) : [];
  }
  #coat(q) { const a = this.light ? LIGHT : COATS; return a[Math.floor(q * 997) % a.length]; }
  #pick(kind, x, z, r0, r1) {
    for (let k = 0; k < 14; k++) { const a = this.rnd() * 6.283, d = r0 + this.rnd() * (r1 - r0), e = this.w.nearestEdge(x + Math.cos(a) * d, z + Math.sin(a) * d, (e) => this.#ok(kind, e)); if (e && Math.hypot(e.x - x, e.z - z) > r0 * 0.8 && e.e.len > 12) return e; } return null;
  }
  #ok(kind, e) { const r = e.r; if (kind === 'car') return CAR_KINDS.has(r.k) && !r.centre && r.k !== 'service' && r.w > 3.4; if (kind === 'bike') return r.w > 2.2 && r.k !== 'footway' && !/primary|secondary/.test(r.k); return WALK.has(r.k) && (r.centre || r.w < 9); }
  #off(kind, e) { const r = e.r, h = r.w / 2; if (kind === 'car') return Math.max(0.9, h / 2); if (kind === 'bike') return r.w > 4 ? h * 0.45 : 0.4; return r.centre ? (this.rnd() - 0.5) * Math.max(0, r.w - 2) * 0.8 : CAR_KINDS.has(r.k) ? h + 0.75 : 0.3; }
  spawn(kind, x, z, r0 = 55, r1 = 115) {
    const e = this.#pick(kind, x, z, r0, r1); if (!e) return null; const q = this.rnd, dir = e.e.ring || q() < 0.5 ? 1 : -1, t = track(e.e.p), d = t.s[e.i / 2] + Math.hypot(e.x - e.e.p[e.i], e.z - e.e.p[e.i + 1]), a = { kind, e: e.e, t, dir, d: dir > 0 ? d : e.e.len - d, off: this.#off(kind, e.e), x: e.x, z: e.z, h: 0, v: 0, ph: q() * 6, m: kind === 'car' ? (q() < 0.55 ? 'small' : q() < 0.85 ? 'saloon' : 'van') : ['man', 'woman', 'elder', 'girl'][Math.floor(q() * 4)], c: kind === 'car' ? PAINT[Math.floor(q() * PAINT.length)] : this.#coat(q()), bc: BIKES[Math.floor(q() * BIKES.length)], cruise: kind === 'car' ? 6.2 + q() * 2.4 : kind === 'bike' ? 3 + q() * 1.4 : 0.95 + q() * 0.5, r: kind === 'car' ? 1.0 : 0.3, step: 0 };
    const p = this.#aim(a, 0); a.x = p.x; a.z = p.z; const f = this.#aim(a, 2); a.h = Math.atan2(f.x - a.x, -(f.z - a.z)); if (this.a.some((b) => Math.hypot(b.x - a.x, b.z - a.z) < 3 + a.r * 3)) return null; const o = { x: a.x, z: a.z }; if (this.w.push(o, a.r * 0.8) && kind === 'car') return null; this.a.push(a); return a;
  }
  #aim(a, ahead) { const s = a.d + ahead, p = pointAt(a.t, a.dir > 0 ? s : a.e.len - s), dx = p.dx * a.dir, dz = p.dz * a.dir, o = a.off + (a.aside || 0); return { x: p.x - dz * o, z: p.z + dx * o }; }
  #next(a) {
    const n = this.w.nodes[a.dir > 0 ? a.e.b : a.e.a], h = a.h; let best = null, bs = -9; for (const i of n.e) { const e = this.w.edges[i]; if (e === a.e || !this.#ok(a.kind, e)) continue; const f = Math.hypot(e.p[0] - n.x, e.p[1] - n.z) < 0.5; if (e.ring && !f) continue; const m = e.p.length, dx = f ? e.p[2] - e.p[0] : e.p[m - 4] - e.p[m - 2], dz = f ? e.p[3] - e.p[1] : e.p[m - 3] - e.p[m - 1], s = -Math.abs(wrap(Math.atan2(dx, -dz) - h)) * (a.kind === 'walk' ? 0.4 : 0.9) + this.rnd() * 1.4; if (s > bs) { bs = s; best = [e, f ? 1 : -1]; } }
    if (!best) best = [a.e, -a.dir]; a.e = best[0]; a.dir = best[1]; a.t = track(a.e.p); a.d = 0; const s = Math.sign(a.off) || 1; a.off = this.#off(a.kind, a.e); if (a.kind === 'walk' && !a.e.r.centre) a.off = Math.abs(a.off) * s;
  }
  update(dt, me) {
    this.t += dt; const rural = Math.hypot(me.x + 80, me.z) > 620, want = { walk: Math.round((rural ? 4 : 17) * this.crowd), bike: Math.round((rural ? 3 : 4) * this.crowd), car: Math.round(6 * Math.min(1, this.crowd + 0.2)) }, have = { walk: 0, bike: 0, car: 0 };
    this.a = this.a.filter((a) => Math.hypot(a.x - me.x, a.z - me.z) < 150); for (const a of this.a) have[a.kind]++; if (!this.full) { for (const k in want) for (let i = have[k]; i < want[k]; i++) this.spawn(k, me.x, me.z, k === 'car' ? 40 : 12, 110); this.full = true; } else for (const k in want) if (have[k] < want[k] && this.rnd() < dt * 2.5) this.spawn(k, me.x, me.z);
    this.w.obstacles.length = 0;
    for (const a of this.a) {
      const f = this.#aim(a, a.kind === 'car' ? 3.6 : a.kind === 'bike' ? 1.8 : 0.9), dx = f.x - a.x, dz = f.z - a.z, h = Math.atan2(dx, -dz), fx = Math.sin(a.h), fz = -Math.cos(a.h); let v = a.cruise * (a.kind === 'car' ? 1 - Math.min(0.62, Math.abs(wrap(h - a.h)) * 1.1) : 1);
      const see = a.kind === 'car' ? 10 : a.kind === 'bike' ? 5 : 1.4, wide = a.kind === 'car' ? 1.6 : 0.8; const look = (o) => { const ox = o.x - a.x, oz = o.z - a.z, fw = ox * fx + oz * fz, sd = Math.abs(-ox * fz + oz * fx); if (fw > 0 && fw < see + a.r + (o.r || 0.4) && sd < wide + (o.r || 0.4) * 0.6) v = Math.min(v, Math.max(0, (fw - a.r - (o.r || 0.4) - (a.kind === 'car' ? 2.4 : 0.5)) * 0.8)); }; if (!(me.alt > 2.5)) look(me); if (a.kind !== 'walk') for (const o of this.a) if (o !== a) look(o);
      const md = Math.hypot(me.x - a.x, me.z - a.z, (me.alt || 0) * 2); if (a.kind === 'walk') { const side = (me.x - a.x) * -fz + (me.z - a.z) * fx > 0 ? -1 : 1; if (!(md < 10 && a.way)) a.way = side; const goal = md < 10 ? a.way * 1.25 * Math.min(1, (10 - md) / 5) : 0; a.aside = (a.aside || 0) + (goal - (a.aside || 0)) * Math.min(1, dt * 2.2); if (me.bell && md < 14) a.look = 1.4; a.look = Math.max(0, (a.look || 0) - dt); if (a.look > 0) v *= 0.35; }
      if (v < 0.12 && a.kind !== 'walk') { a.stuck = (a.stuck || 0) + dt; if (a.stuck > 9 && md > 25) a.x = 1e6; } else a.stuck = 0;
      a.v += (v - a.v) * Math.min(1, dt * (a.kind === 'car' ? 1.6 : 3)); const turn = wrap(h - a.h), mt = a.kind === 'walk' ? 3 : Math.min(2.2, a.v * (a.kind === 'car' ? 0.36 : 0.9)); a.h = wrap(a.h + Math.max(-mt * dt, Math.min(mt * dt, turn * Math.min(1, dt * 5)))); const nx = Math.sin(a.h), nz = -Math.cos(a.h); a.x += nx * a.v * dt; a.z += nz * a.v * dt; if (a.kind !== 'car') { const o = { x: a.x, z: a.z }; if (this.w.pushStatic(o, 0.28)) { a.x = o.x; a.z = o.z; } }
      a.d += a.v * dt * (a.kind === 'walk' ? 1 : Math.max(0.3, Math.cos(turn))); const lag = Math.hypot(this.#aim(a, 0).x - a.x, this.#aim(a, 0).z - a.z); if (lag > (a.kind === 'car' ? 5 : 3)) a.d -= a.v * dt * 0.8; if (a.d >= a.e.len - 0.1) this.#next(a); a.ph += a.v * dt * (a.kind === 'walk' ? 4.3 : 1.6); a.y = this.w.groundY(a.x, a.z);
      if (md < 40) { if (a.kind === 'car') { for (const q of [-1.2, 0, 1.2]) this.w.obstacles.push({ x: a.x + nx * q, z: a.z + nz * q, r: 0.9 }); } else this.w.obstacles.push({ x: a.x, z: a.z, r: 0.28 }); }
    }
    for (const s of this.sit) if (Math.hypot(s.x - me.x, s.z - me.z) < 20) this.w.obstacles.push({ x: s.x, z: s.z, r: 0.3 });
    this.#train(dt, me);
  }
  /* the line Milano–Bologna, joined from its longest pieces */
  #rail() { let best = null, bl = 0; for (const l of this.w.town.l) { const t = track(l.map((v) => v / 10)), near = Math.min(...Array.from({ length: Math.ceil(t.len / 20) }, (_, i) => { const p = pointAt(t, i * 20); return Math.hypot(p.x - 170, p.z + 140); })); if (near < 45 && t.len > bl) { bl = t.len; best = l; } } if (!best) return null; let p = best.map((v) => v / 10); for (let k = 0; k < 6; k++) for (const l of this.w.town.l) { if (l === best) continue; const q = l.map((v) => v / 10), a = [q[0], q[1]], b = [q.at(-2), q.at(-1)], s = [p[0], p[1]], e = [p.at(-2), p.at(-1)], d = (m, n) => Math.hypot(m[0] - n[0], m[1] - n[1]), rev = (o) => { const r = []; for (let i = o.length - 2; i >= 0; i -= 2) r.push(o[i], o[i + 1]); return r; }; const seen = q.every((v, i) => p.includes(v)); if (seen) continue; if (d(e, a) < 0.3) p = p.concat(q.slice(2)); else if (d(e, b) < 0.3) p = p.concat(rev(q).slice(2)); else if (d(s, b) < 0.3) p = q.concat(p.slice(2)); else if (d(s, a) < 0.3) p = rev(q).concat(p.slice(2)); } return track(p); }
  #train(dt, me) {
    if (!this.rail) return; if (!this.train) { this.nextTrain -= dt; if (this.nextTrain <= 0) { const dir = this.rnd() < 0.5 ? 1 : -1; let bd = 1e9, bs = 0; for (let d = 0; d < this.rail.len; d += 25) { const p = pointAt(this.rail, d), k = Math.hypot(p.x - me.x, p.z - me.z); if (k < bd) { bd = k; bs = d; } } const s = Math.max(0, Math.min(this.rail.len, bs - dir * 700)); this.train = { dir, s, v: 21, cars: [], near: 1e9 }; } return; }
    const T = this.train, n = 5, P = (s) => pointAt(this.rail, s); T.s += T.dir * T.v * dt; T.cars = []; let near = 1e9; for (let i = 0; i < n; i++) { const c = T.s - T.dir * i * 25.6, a = P(c - 8.5), b = P(c + 8.5), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; let h = Math.atan2(b.x - a.x, -(b.z - a.z)); const first = i === 0, last = i === n - 1; if ((first && T.dir < 0) || (last && T.dir > 0)) h += Math.PI; if (c > 13 && c < this.rail.len - 13) T.cars.push({ x, z, h, m: first || last ? 'cab' : 'coach' }); near = Math.min(near, Math.hypot(x - me.x, z - me.z)); }
    T.near = near; if (T.s > this.rail.len + 140 || T.s < -140 || near > 1100) { this.train = null; this.nextTrain = 70 + this.rnd() * 80; }
  }
}
