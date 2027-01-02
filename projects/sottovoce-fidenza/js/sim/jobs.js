/**
 * Small jobs: parcels, taxi rides, races against the clock. No graphics, testable in Node.
 * Goals are points of the real streets, never at the door of a real shop. Nobody fails: being quick and gentle only earns more.
 */
import { CAR_KINDS } from './world.js';
import { track, pointAt } from './auto.js';
import { SPEC } from './drive.js';
/** Courses: points joined through the streets open to cars. */
export const RACES = [
  { id: 'viali', via: [[230, -70], [600, 240], [540, 375], [90, 185]] },
  { id: 'ponente', via: [[-440, -20], [-100, 455], [-345, 420]] },
  { id: 'dritta', via: [[-270, -247], [-500, -330], [-510, -212], [-900, -340]] },
];
/** Usual speed for the tips and the gold medal's average speed, m/s. */
const USUAL = { foot: 1.8, bike: 4, kick: 3.8, moped: 6.5, jet: 8, car: 7 }, GOLD = { foot: 3.4, bike: 5.4, kick: 4.8, moped: 9, jet: 11, car: 12 }, PARCELS = 3;
const open = (e) => CAR_KINDS.has(e.r.k), halted = (b) => Math.hypot(b.v, b.slip || 0) < 1.2 && !(b.alt > 0.5), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Part of a street from a point on it to one of its ends. */
const toEnd = (n, end) => { const p = n.e.p; if (end) return [n.x, n.z, ...p.slice(n.i + 2)]; const r = [n.x, n.z]; for (let i = n.i; i >= 0; i -= 2) r.push(p[i], p[i + 1]); return r; };
const turned = (p) => { const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); return r; }, long = (p) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };
/** The way through the streets between two points, as a track. */
export function way(world, a, b, car = false) {
  const on = (q) => world.nearestEdge(q.x, q.z, car ? open : null) || world.nearestEdge(q.x, q.z), A = on(a), B = on(b), flat = (l) => track(l.filter((v, i, o) => { const k = i - i % 2; return k < 2 || Math.hypot(o[k] - o[k - 2], o[k + 1] - o[k - 1]) > 0.01; })); if (!A || !B) return track([a.x, a.z, b.x, b.z]);
  let best = null; const keep = (p) => { const l = long(p); if (!best || l < best.l) best = { l, p }; };
  if (A.e === B.e && !A.e.ring) { const fwd = A.i < B.i || A.i === B.i && A.t <= B.t, [u, v] = fwd ? [A, B] : [B, A], m = [u.x, u.z, ...u.e.p.slice(u.i + 2, v.i + 2), v.x, v.z]; keep(fwd ? m : turned(m)); }
  else for (const ea of A.e.ring ? [1] : [0, 1]) for (const eb of B.e.ring ? [0] : [0, 1]) { const from = ea ? A.e.b : A.e.a, to = eb ? B.e.b : B.e.a, r = world.route(from, to, car); if (!r) continue; const p = toEnd(A, ea); for (const s of r) p.push(...(s.from === s.e.a ? s.e.p : turned(s.e.p))); p.push(...turned(toEnd(B, eb))); keep(p); }
  const p = best?.p || [a.x, a.z, b.x, b.z]; return p.length < 4 || best && best.l < 0.05 ? track([a.x, a.z, b.x, b.z]) : flat(p);
}
/** A whole race: its line and the gates along it. */
export function course(world, race) {
  const p = []; for (let i = 1; i < race.via.length; i++) { const [a, b] = [race.via[i - 1], race.via[i]].map(([x, z]) => ({ x, z })); p.push(...way(world, a, b, true).p); }
  const line = track(p.filter((v, i) => { const k = i - i % 2; return k < 2 || Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]) > 0.01; })), n = Math.round(line.len / 95), gates = []; for (let i = 1; i <= n; i++) { const q = pointAt(line, line.len * i / n); gates.push({ x: q.x, z: q.z, r: 9 }); }
  const s = pointAt(line, 0), f = pointAt(line, 6); return { line, gates, start: { x: s.x, z: s.z, h: Math.atan2(f.x - s.x, -(f.z - s.z)), r: 7 } };
}
/** The streets a car can reach without leaving them: the largest joined piece of the net. Beyond the railway there is another one. */
export function mainNet(W) {
  const seen = new Set(); let best = new Set(), bl = 0; for (const s of W.edges) { if (!open(s) || seen.has(s)) continue; const got = new Set([s]), q = [s]; let l = 0; seen.add(s); while (q.length) { const e = q.pop(); l += e.len; for (const n of [e.a, e.b]) for (const i of W.nodes[n].e) { const o = W.edges[i]; if (open(o) && !seen.has(o)) { seen.add(o); got.add(o); q.push(o); } } } if (l > bl) { bl = l; best = got; } } return best;
}
export class Jobs {
  constructor(world, garage, rnd = Math.random) { this.w = world; this.g = garage; this.rnd = rnd; this.ev = []; this.on = null; this.courses = {}; }
  /** id: 'post', 'taxi' or a race. */
  start(id, b) { this.stop(); const race = RACES.find((r) => r.id === id); Object.assign(this, { on: race ? 'race' : id, id, n: 0, t: 0, held: 0, wait: 0, pay: 0, tip: 0, bumps: 0, sore: 0, done: null, path: null, seek: 0 }); if (race) { this.c = this.courses[id] ||= course(this.w, race); this.step = 'line'; this.main = this.c.start; } else { this.step = 'pick'; this.main = this.#place(b, id === 'taxi' ? 160 : 130); } this.#aim(b, 0); this.ev.push({ t: 'start' }); }
  stop() { this.on = this.goal = this.path = this.main = null; this.wait = 0; }
  get guest() { return this.on === 'taxi' && this.step === 'pick' ? this.main.side : null; }
  /** A named street about this far away, with room to stand beside it. */
  #place(b, far) {
    const ok = [], air = far * 0.75; for (const e of this.w.net ||= mainNet(this.w)) { if (e.ring || !e.r.n || e.r.k === 'service' || e.len < 24) continue; const q = pointAt(e.t ||= track(e.p), e.len * (0.3 + 0.4 * this.rnd())); ok.push({ q, e, d: Math.abs(Math.hypot(q.x - b.x, q.z - b.z) - air) * (0.6 + 0.8 * this.rnd()) + (this.last === e.r.n ? 60 : 0) }); }
    ok.sort((x, y) => x.d - y.d); let any = null; for (const { q, e } of ok.slice(0, 40)) for (const s of [1, -1]) { const o = s * (e.r.w / 2 + 0.95), p = { x: q.x - q.dz * o, z: q.z + q.dx * o }, c = { x: q.x, z: q.z }, g = { x: q.x, z: q.z, r: e.r.w / 2 + 4, name: e.r.n }; any ||= g; if (this.w.pushStatic({ ...p }, 0.4) || this.w.pushStatic(c, 1.2) || !this.w.clear(q.x, q.z, p.x, p.z)) continue; this.last = e.r.n; g.side = { x: p.x, z: p.z, h: Math.atan2(q.dz * s, q.dx * s), q: this.rnd() }; return g; }
    return any;
  }
  /* where to go now: in a taxi without a car, first of all to a car */
  #aim(b, dt) {
    const lost = this.on === 'taxi' && b.mode !== 'car'; let g = this.main; this.seek -= dt;
    if (lost) { g = this.goal?.car && this.seek > 0 ? this.goal : null; if (!g) { let bd = Infinity; this.seek = 2; for (const k in SPEC) for (const o of this.g.things[k] || []) { const d = Math.hypot(o.x - b.x, o.z - b.z); if (d < bd) { bd = d; g = { x: o.x, z: o.z, r: 2.2, car: true }; } } g ||= this.main; if (this.goal?.car && g.x === this.goal.x && g.z === this.goal.z) g = this.goal; } }
    if (g !== this.goal) { this.goal = g; this.path = null; this.held = 0; } if (!this.path || this.off > 14 && this.again <= 0) { this.path = way(this.w, b, g, b.mode === 'car'); this.s = 0; this.again = 1; } this.again -= dt;
    let bd = Infinity, bs = this.s; for (let s = Math.max(0, this.s - 6); s <= Math.min(this.path.len, this.s + 30); s += 1) { const q = pointAt(this.path, s), d = Math.hypot(q.x - b.x, q.z - b.z); if (d < bd) { bd = d; bs = s; } } this.s = bs; this.off = bd; this.near = Math.hypot(g.x - b.x, g.z - b.z); this.left = b.alt > 3 ? this.near : Math.max(this.near, this.path.len - bs);
  }
  /** Which way to look, clockwise from ahead. */
  bearing(b) { const q = b.alt > 3 || this.path.len - this.s < 3 ? this.goal : pointAt(this.path, this.s + 12); return Math.atan2(Math.sin(Math.atan2(q.x - b.x, b.z - q.z) - b.h), Math.cos(Math.atan2(q.x - b.x, b.z - q.z) - b.h)); }
  #leg(b) { this.par = way(this.w, b, this.main, b.mode === 'car').len / USUAL[b.mode] + 12; this.t = 0; }
  #reward(top) { return Math.round(top * clamp(2 - this.t / this.par, 0, 1)); }
  #end(r) { this.done = r; this.step = 'done'; this.goal = this.path = this.main = null; this.ev.push({ t: 'end', ...r }); }
  update(dt, b) {
    if (!this.on || this.step === 'done' || dt <= 0) return;
    if (this.on === 'race' && (this.step === 'count' || this.step === 'run') && b.mode !== this.mode) { this.stop(); this.ev.push({ t: 'void' }); return; }
    if (this.step === 'count') { const was = Math.ceil(this.wait); this.wait -= dt; if (this.wait <= 0) { this.wait = 0; this.step = 'run'; this.t = 0; this.ev.push({ t: 'go' }); } else if (Math.ceil(this.wait) < was) this.ev.push({ t: 'tick', n: Math.ceil(this.wait) }); return; }
    this.#aim(b, dt); this.t += dt; if (b.k.car && b.sore > this.sore + 0.05 && this.on === 'taxi' && this.step === 'drop') { this.bumps++; this.ev.push({ t: 'bump' }); } this.sore = b.sore || 0; if (this.goal !== this.main) return;
    if (this.step === 'run') { if (this.near > this.goal.r + (b.k.car ? 1 : 0) || b.alt > 14) return; if (++this.n < this.c.gates.length) { this.main = this.c.gates[this.n]; this.ev.push({ t: 'gate' }); this.#aim(b, 0); return; } const T = this.c.line.len / GOLD[b.mode], m = this.t <= T ? 3 : this.t <= T * 1.25 ? 2 : this.t <= T * 1.6 ? 1 : 0; this.pay = [2, 6, 12, 20][m]; this.#end({ medal: m, time: this.t, pay: this.pay, mode: b.mode, id: this.id }); return; }
    this.held = this.near < this.goal.r && halted(b) ? this.held + dt : 0; if (this.held < 0.45) return; this.held = 0;
    if (this.step === 'line') { this.mode = b.mode; b.place(this.c.start); this.step = 'count'; this.wait = 3; this.main = this.c.gates[0]; this.#aim(b, 0); this.ev.push({ t: 'tick', n: 3 }); return; }
    if (this.step === 'pick') { this.step = 'drop'; this.main = this.#place(b, this.on === 'taxi' ? 600 : 300); this.#leg(b); this.fare = 4 + Math.round(this.main && way(this.w, b, this.main, true).len / 100); this.#aim(b, 0); this.ev.push({ t: 'got' }); return; }
    if (this.on === 'taxi') { const tip = Math.max(0, this.#reward(6) - 2 * this.bumps); this.pay = this.fare + tip; this.tip = tip; this.#end({ pay: this.pay, tip, bumps: this.bumps }); return; }
    const tip = this.#reward(3); this.pay += 3 + tip; this.tip += tip; if (++this.n >= PARCELS) { this.#end({ pay: this.pay, tip: this.tip }); return; } this.main = this.#place(b, 300); this.#leg(b); this.#aim(b, 0); this.ev.push({ t: 'given' });
  }
}
