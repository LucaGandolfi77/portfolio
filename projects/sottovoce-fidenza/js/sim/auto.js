/** Auto-ride: follows the street, keeps right among cars, slows for corners. Also drives guided rides and other cyclists. */
import { CAR_KINDS } from './world.js';
import { wrap } from './ride.js';
import { MODES } from './modes.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A line with constant-time lookups by distance. */
export function track(p) { const s = [0]; for (let i = 2; i < p.length; i += 2) s.push(s.at(-1) + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return { p, s, len: s.at(-1) }; }
export function pointAt(t, d) {
  d = clamp(d, 0, t.len); let lo = 0, hi = t.s.length - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (t.s[m] <= d) lo = m; else hi = m; }
  const l = t.s[hi] - t.s[lo] || 1, k = (d - t.s[lo]) / l, i = lo * 2, dx = (t.p[i + 2] - t.p[i]) / l, dz = (t.p[i + 3] - t.p[i + 1]) / l;
  return { x: t.p[i] + dx * l * k, z: t.p[i + 1] + dz * l * k, dx, dz };
}
/** How far to the right of the centre line a bicycle keeps on this street. */
export const keepRight = (r) => CAR_KINDS.has(r.k) ? Math.max(0.5, r.w / 2 - 1.1) : r.k === 'cycleway' ? r.w / 4 : r.w > 4 ? 0.6 : 0;
/** Joins street edges into one ridable line, already moved to the right side. */
export function rideLine(steps, world) {
  const c = [], off = [];
  for (const st of steps) { const p = st.e.p, fwd = st.from === st.e.a; for (let i = 0; i < p.length; i += 2) { const j = fwd ? i : p.length - 2 - i, x = p[j], z = p[j + 1]; if (c.length && Math.hypot(x - c.at(-2), z - c.at(-1)) < 0.05) continue; c.push(x, z); off.push(keepRight(st.e.r)); } }
  const raw = track(c), out = [], want = [], n = Math.max(2, Math.ceil(raw.len / 1.5));
  let o = off[0] || 0, oi = 0;
  for (let i = 0; i <= n; i++) {
    const d = raw.len * i / n; while (oi < off.length - 1 && raw.s[oi + 1] < d) oi++;
    o += clamp(off[oi] - o, -0.12, 0.12); const a = pointAt(raw, d - 1.5), b = pointAt(raw, d + 1.5), q = pointAt(raw, d), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    out.push(q.x, q.z); want.push(q.x - dz / l * o, q.z + dx / l * o);
  }
  // Round the corners and keep an elbow's room from walls. Every move is shorter than the clearance, so a point can never jump through a wall.
  const free = (i, r) => { if (!world) return; const q = { x: out[i], z: out[i + 1] }; if (world.push(q, r)) { out[i] = q.x; out[i + 1] = q.z; } };
  const move = (i, x, z) => { const dx = x - out[i], dz = z - out[i + 1], l = Math.hypot(dx, dz), k = l > 0.35 ? 0.35 / l : 1; out[i] += dx * k; out[i + 1] += dz * k; };
  for (let i = 0; i < out.length; i += 2) free(i, 0.7);
  for (let k = 0; k < 14; k++) for (let i = 0; i < out.length; i += 2) {
    const last = i === 0 || i === out.length - 2, w = k < 9 ? 0.35 : 0.12;   // first towards the lane, then only smoothing
    let x = out[i], z = out[i + 1];
    if (k < 9) { x += (want[i] - x) * 0.5; z += (want[i + 1] - z) * 0.5; }
    if (!last) { x = x * (1 - 2 * w) + (out[i - 2] + out[i + 2]) * w; z = z * (1 - 2 * w) + (out[i - 1] + out[i + 3]) * w; }
    move(i, x, z); free(i, 0.75);
  }
  return track(out);
}
export class AutoRide {
  constructor(world, rng = Math.random) { this.world = world; this.rng = rng; this.line = null; this.d = 0; this.guide = false; this.seen = new Map(); }
  /** Starts from where the bike is, in the direction it faces. */
  join(bike) {
    const on = this.world.nearestEdge(bike.x, bike.z, (e) => e.r.k !== 'service' || e.len > 60, true), n = on && on.d < 3 ? on : this.world.nearestEdge(bike.x, bike.z, (e) => (e.r.k !== 'service' || e.len > 60) && (e.r.w > 2.4 || e.len > 40), true) || this.world.nearestEdge(bike.x, bike.z); if (!n) return false;
    const p = n.e.p, dx = p[n.i + 2] - p[n.i], dz = p[n.i + 3] - p[n.i + 1], fwd = n.e.ring || dx * Math.sin(bike.h) - dz * Math.cos(bike.h) >= 0;
    this.steps = [{ e: n.e, from: fwd ? n.e.a : n.e.b, to: fwd ? n.e.b : n.e.a }]; this.guide = false; this.#extend(0); this.#locate(bike, true); return true;
  }
  /** Follows a list of points [x, z] through the streets. */
  follow(points, bike = null) {
    const nodes = points.map(([x, z]) => this.world.nearestNode(x, z)), steps = [];
    for (let i = 1; i < nodes.length; i++) { const r = this.world.route(nodes[i - 1], nodes[i]); if (r) steps.push(...r); }
    if (!steps.length) return false;
    this.steps = steps; this.guide = true; this.line = rideLine(steps, this.world); this.d = 0; if (bike) this.#locate(bike, true); return true;
  }
  #extend(bias) {
    while (this.steps.reduce((a, s) => a + s.e.len, 0) < 160 && this.steps.length < 40) {
      const last = this.steps.at(-1), n = this.world.nodes[last.to], p = last.e.p, fwd = last.from === last.e.a, k = p.length;
      const hx = fwd ? p[k - 2] - p[k - 4] : p[0] - p[2], hz = fwd ? p[k - 1] - p[k - 3] : p[1] - p[3], h = Math.atan2(hx, -hz); let best = null, bs = -Infinity;
      for (const ei of n.e) {
        const e = this.world.edges[ei]; const f = e.a === last.to; if (e === last.e || e.ring && !f) continue; const q = e.p, m = q.length, ex = f ? q[2] - q[0] : q[m - 4] - q[m - 2], ez = f ? q[3] - q[1] : q[m - 3] - q[m - 1];
        const turn = wrap(Math.atan2(ex, -ez) - h); let s = -Math.abs(wrap(turn - bias * 1.3)) + (e.r.n && e.r.n === last.e.r.n ? 0.5 : 0) + (e.r.k === 'service' ? -1 : e.r.w < 2.5 ? -0.8 : 0) + (this.world.nodes[f ? e.b : e.a].e.length < 2 && e.len < 90 ? -1.6 : 0) + this.rng() * 0.12 - (this.seen.get(ei) || 0) * 0.9;
        if (s > bs) { bs = s; best = { e, from: last.to, to: f ? e.b : e.a }; }
      }
      if (!best) { this.steps.push({ e: last.e, from: last.to, to: last.from }); continue; } // dead end: turn round
      this.steps.push(best); this.seen.set(best.e.i, (this.seen.get(best.e.i) || 0) + 1);
    }
    this.line = rideLine(this.steps, this.world); this.d = 0;
  }
  #locate(b, wide = false) {
    let bd = Infinity, bs = this.d; const a = wide ? 0 : this.d - 2, z = wide ? this.line.len : this.d + 8;
    for (let d = Math.max(0, a); d <= Math.min(this.line.len, z); d += 0.4) { const q = pointAt(this.line, d), k = Math.hypot(q.x - b.x, q.z - b.z) + (wide ? d * 0.002 : 0); if (k < bd) { bd = k; bs = d; } }
    this.d = bs; this.off = bd;
  }
  /** Returns the hands' input for the bike. bias -1..1 is where the rider would like to turn next. */
  drive(b, { bias = 0, pace = 1, dt = 1 / 60 } = {}) {
    if (!this.line) return { steer: 0, pedal: 0, brake: 0 };
    this.watch = (this.watch || 0) + dt;                                                // caught somewhere: step back, look again
    if (this.watch > 3.5) { if (this.mark && Math.hypot(b.x - this.mark.x, b.z - this.mark.z) < 0.9) { this.backing = 1.8; this.again = !this.again; } this.mark = { x: b.x, z: b.z }; this.watch = 0; }
    if (this.backing > 0) { this.backing -= dt; if (this.backing <= 0) { if (!this.guide) { if (this.again) b.h = wrap(b.h + 2.4); this.join(b); } this.mark = null; this.watch = 0; } return { steer: 0, pedal: 0, brake: 0, back: true }; }
    this.#locate(b);
    this.since = (this.since || 0) + dt;
    if (!this.guide && this.line.len - this.d < 45 && this.since > 1) {
      this.since = 0;
      let acc = 0, i = 0; while (i < this.steps.length - 1 && acc + this.steps[i].e.len < this.d - 4) acc += this.steps[i++].e.len;
      this.steps = this.steps.slice(i); this.#extend(bias); this.#locate(b, true);
    }
    if (this.off > 9) { const q = pointAt(this.line, this.d), want = Math.atan2(q.x - b.x, -(q.z - b.z)), e = wrap(want - b.h); return { steer: clamp(e * 1.6, -1, 1), pedal: 0.45, brake: 0 }; }
    const left = this.line.len - this.d; if (this.guide && left < 2.5) return { steer: 0, pedal: 0, brake: 0.8, done: true };
    const look = 1.9 + b.v * 0.62, q = pointAt(this.line, this.d + look), e = wrap(Math.atan2(q.x - b.x, -(q.z - b.z)) - b.h);
    const K = b.k || MODES.bike, CRUISE = K.cruise; if (!K.wheels) return { steer: clamp(e * 1.3, -1, 1), pedal: Math.abs(e) > 1.3 ? 0.15 : 1, brake: 0 };
    let bend = 0; for (let k = 0; k <= (CRUISE > 5 ? 24 : 15); k += 3) { const m = pointAt(this.line, this.d + k), n = pointAt(this.line, this.d + k + 3); bend = Math.max(bend, Math.abs(wrap(Math.atan2(n.dx, -n.dz) - Math.atan2(m.dx, -m.dz)))); }
    const v = Math.min(CRUISE * pace, clamp(CRUISE * 1.07 - bend * (CRUISE > 5 ? 8 : 4.4), 1.5, 9), this.guide ? 0.9 + left * 0.35 : 9);
    // the same angle limit the bike uses, so the pursuit asks for a real steering angle
    const angle = Math.atan(2 * K.wb * Math.sin(e) / Math.max(1.5, look)), va = Math.max(b.v, 0.9), lim = Math.min(0.85, Math.atan(K.wb * 9.81 * Math.tan(K.lean) * 0.8 / (va * va)));
    return { steer: Math.abs(e) > 1.2 ? Math.sign(e) : clamp(angle / lim * 1.25, -1, 1), pedal: b.v < v ? clamp(v / CRUISE + 0.1, 0, 1) : 0, brake: b.v > v + 0.5 ? clamp((b.v - v) * 0.4, 0, 0.7) : 0 };
  }
}
