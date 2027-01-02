/**
 * The town wardens. Overdo it in a car and they come after you: stop and you pay a small fine, get out of sight and they give up.
 * No graphics, testable in Node. They drive with the same rules as everybody, brake for people and never ram.
 */
import { CAR_KINDS } from './world.js';
import { Ride } from './ride.js';
import { pointAt, track } from './auto.js';
import { way, mainNet } from './jobs.js';
export const FINES = [0, 5, 10, 18], TOP = 3;
const SPEED = [9, 15, 18, 21], MARK = [0.86, 0.87, 0.88], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** What is fast here, m/s: 50 km/h in town with some patience, 90 outside. */
export const limit = (x, z) => Math.hypot(x + 80, z) > 620 ? 27 : 15.5;
export class Watch {
  constructor(world, rnd = Math.random) { this.w = world; this.rnd = rnd; this.units = []; this.ev = []; this.clear(); }
  clear() { this.heat = this.chase = 0; this.met = false; this.calm = 0; this.hid = 0; this.held = 0; this.units.length = 0; this.fresh = 0; this.jumped = new WeakMap(); this.t = 0; }
  get level() { return Math.min(TOP, Math.floor(this.heat)); }
  #more(k) { const was = this.level; this.heat = Math.min(TOP + 0.9, this.heat + k); this.calm = 0; if (this.level > was) this.ev.push({ t: was ? 'more' : 'seen', level: this.level }); }
  /** me: the ride after its step; people: everybody in the street; off: streets closed for a race, or wardens switched off. */
  update(dt, me, people = [], off = false) {
    this.t += dt; if (off) { if (this.heat || this.units.length) this.clear(); return; }
    this.calm += dt;
    if (me.k.car) {
      const v = Math.hypot(me.v, me.slip), over = v - limit(me.x, me.z); if (over > 0 && !(this.level && this.hid > 0)) this.#more(Math.min(0.35, over * 0.032 + 0.05) * dt);
      for (const e of me.events) if (e.t === 'crash') { if (e.k === 4 && e.f > 2) this.#more(0.55); else if (e.f > 5) this.#more(0.25); }
      for (const a of people) if (a.hop > 0.4 && v > 5 && !(this.t - this.jumped.get(a) < 6)) { this.jumped.set(a, this.t); this.#more(0.22); }
    }
    const on = this.level > 0; if (!on && this.calm > 3) this.heat = Math.max(0, this.heat - dt * 0.06);
    if (on) {
      this.fresh -= dt; if (this.units.filter((u) => !u.away).length < this.level && this.fresh <= 0) this.fresh = this.#call(me) ? 3 : 0.1;
      let near = Infinity, seen = false; for (const u of this.units) { if (u.away) continue; const d = Math.hypot(u.b.x - me.x, u.b.z - me.z); near = Math.min(near, d); if (d < 55 && this.w.clear(u.b.x, u.b.z, me.x, me.z) && !(me.alt > 12)) seen = true; }
      this.chase += dt; if (seen) this.met = true; this.hid = seen ? 0 : near < 25 || !this.met && this.chase < 50 ? this.hid : this.hid + dt;   // they look for you until they have seen you once
      if (this.hid > 8 && this.calm > 4) { this.#over(); this.ev.push({ t: 'lost' }); }
      else { this.held = near < 9.5 && seen && Math.hypot(me.v, me.slip || 0) < (me.k.car ? 1.5 : 2.6) && !(me.alt > 2) ? this.held + dt : Math.max(0, this.held - dt); if (this.held > 1.6) { const level = this.level; this.#over(); this.ev.push({ t: 'fine', level, sum: FINES[level] }); } }
    }
    const all = this.w.obstacles, mine = me.k.car ? [-me.k.arm, 0, me.k.arm].map((q) => ({ x: me.x + Math.sin(me.h) * q, z: me.z - Math.cos(me.h) * q, r: me.k.rad })) : me.alt > 2.5 ? [] : [{ x: me.x, z: me.z, r: 0.5, who: true }];
    for (const u of this.units) { this.w.obstacles = [...all, ...mine, ...this.units.filter((o) => o !== u).flatMap((o) => o.round)]; this.#drive(u, me, dt); } this.w.obstacles = all;
    for (let i = this.units.length - 1; i >= 0; i--) { const u = this.units[i], d = Math.hypot(u.b.x - me.x, u.b.z - me.z); if (u.away && (d > 110 || u.age > 45 && d > 35) || u.gone) this.units.splice(i, 1); else if (d < 70) all.push(...u.round); }
  }
  #over() { this.heat = this.chase = 0; this.met = false; this.held = this.hid = 0; for (const u of this.units) { u.away = true; u.age = 0; u.again = 0; u.path = null; u.back = 1.6; } }
  /* a car turns up from a street nearby, out of sight if it can. One place is tried at a time: finding the way costs */
  #call(me) {
    const net = this.w.net ||= mainNet(this.w); let any = null; for (let k = 0, l = [...net]; k < 60; k++) { const e = l[Math.floor(this.rnd() * l.length)]; if (e.ring || e.len < 14 || e.r.k === 'service') continue; const q = pointAt(e.t ||= track(e.p), e.len * (0.2 + 0.6 * this.rnd())), d = Math.hypot(q.x - me.x, q.z - me.z); if (d < 55 || d > 150 || this.w.pushStatic({ x: q.x, z: q.z }, 1) || this.units.some((u) => Math.hypot(u.b.x - q.x, u.b.z - q.z) < 12) || this.w.obstacles.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 5)) continue; if (!this.w.clear(q.x, q.z, me.x, me.z)) { any = q; break; } any ||= d > 90 ? q : null; } if (!any) return false;
    const p = way(this.w, any, me, true); this.tried = (this.tried || 0) + 1; if (p.len > 260 + this.tried * 25 || this.tried < 30 && !this.#fits(p)) return false; this.tried = 0; const s = pointAt(p, 2), b = new Ride(this.w, any, 'foot'); b.board('saloon', { x: any.x, z: any.z, h: Math.atan2(s.dx, -s.dz) }, MARK); const u = { b, path: p, s: 0, again: 1, age: 0, away: false, x: 0, z: 0, r: 2, round: [] }; this.#shape(u); this.units.push(u); return true;
  }
  /* is there room for a car all along? some lanes are narrower than that */
  #fits(p) { for (let s = 0; s < p.len; s += 2.5) { const q = pointAt(p, s), o = { x: q.x, z: q.z }; this.w.pushStatic(o, 0.95); if (Math.hypot(o.x - q.x, o.z - q.z) > 0.8 || this.w.pushStatic({ ...o }, 0.8)) return false; } return true; }
  #shape(u) { const b = u.b; u.x = b.x; u.z = b.z; u.round = [-b.k.arm, 0, b.k.arm].map((q) => ({ x: b.x + Math.sin(b.h) * q, z: b.z - Math.cos(b.h) * q, r: b.k.rad, a: u })); }
  #drive(u, me, dt) {
    const b = u.b, d = Math.hypot(me.x - b.x, me.z - b.z); u.age += dt; u.again -= dt;
    if (u.kx || u.kz) { const o = { x: b.x + u.kx * dt, z: b.z + u.kz * dt }; this.w.pushStatic(o, 0.9); b.x = o.x; b.z = o.z; const k = Math.exp(-dt * 4); u.kx *= k; u.kz *= k; if (Math.hypot(u.kx, u.kz) < 0.05) u.kx = u.kz = 0; } if (u.stun > 0) { u.stun -= dt; b.update(dt, { brake: 1 }); b.events.length = 0; this.#shape(u); return; }
    const sight = !u.away && d < 32 && this.w.clear(b.x, b.z, me.x, me.z); if (!sight && (!u.path || u.again <= 0)) { u.again = u.away ? 1e9 : 2.2; if (u.away) { const a = Math.atan2(b.x - me.x, b.z - me.z) + this.rnd() - 0.5, e = this.w.nearestEdge(b.x + Math.sin(a) * 220, b.z + Math.cos(a) * 220, (q) => CAR_KINDS.has(q.r.k)) || this.w.nodes[this.w.nearestNode(b.x, b.z)]; u.path = way(this.w, b, e, true); } else u.path = way(this.w, b, me, true); u.s = 0; }
    let to = me, left = d; if (!sight) { let bd = Infinity, bs = u.s; for (let s = Math.max(0, u.s - 3); s <= Math.min(u.path.len, u.s + 24); s += 1) { const q = pointAt(u.path, s), k = Math.hypot(q.x - b.x, q.z - b.z); if (k < bd) { bd = k; bs = s; } } u.s = bs; left = u.path.len - bs; to = pointAt(u.path, bs + 5 + Math.abs(b.v) * 0.45); const far = pointAt(u.path, bs + 14 + Math.abs(b.v) * 0.9); u.bend = Math.abs(wrap(Math.atan2(far.dx, -far.dz) - b.h)); } else u.bend = 0;
    if (u.tries) { const k = (u.tries % 2 ? 1.9 : -1.9); to = { x: to.x - Math.cos(b.h) * -k, z: to.z + Math.sin(b.h) * k }; }   // something in the way: round it, one side and then the other
    const e = wrap(Math.atan2(to.x - b.x, -(to.z - b.z)) - b.h), v = Math.abs(b.v), cap = SPEED[u.away ? 0 : Math.max(1, this.level)]; let want = cap / (1 + Math.max(u.bend, Math.abs(e)) * 1.7); if (!u.away) want = Math.min(want, Math.sqrt(7 * Math.max(0, (sight ? d : Math.max(d, left)) - 6.5)) + (sight ? Math.hypot(me.v, me.slip || 0) * 0.8 : 0)); else if (left < 6) { u.gone = d > 45; u.path = null; u.again = 0; want = 0; }
    if (u.back > 0) { u.back -= dt; b.update(dt, { back: true, steer: -Math.sign(e || 1) * 0.8 }); } else { b.update(dt, { steer: clamp(e * 2.1, -1, 1), pedal: v < want ? 0.3 + Math.min(1, want / b.k.cruise) * 0.99 : 0, brake: v > want + 1 || want < 0.5 ? clamp((v - want) * 0.25, 0.3, 1) : 0 }); u.still = want > 2 && v < 0.7 ? (u.still || 0) + dt : 0; if (u.still > 1.3) { u.still = 0; u.back = 1.3; u.tries = (u.tries || 0) + 1; if (u.tries > 2 && d > 30 && !sight) u.gone = true; } if (v > 6) u.tries = 0; }
    b.events.length = 0; this.#shape(u);
  }
}
