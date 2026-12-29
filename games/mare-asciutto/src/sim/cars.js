/** Vehicles on their road: speed, distance, damage, crews that get down and get back in. */
import { clamp, hyp, wrap } from './math.js';
import { HITS } from '../data/hits.js'; import { CARS } from '../data/things.js';
import { Person } from './people.js';
const BOXES = Object.fromEntries(Object.entries(HITS).map(([n, list]) => [n, list.map(({ k, c, s }) => ({ k, x: c[0], y: c[2], z: -c[1], w: s[0] / 2, h: s[2] / 2, d: s[1] / 2 }))]));
export class Car {
  constructor(S, o) {
    Object.assign(this, { S, model: 'chiatta', road: null, s: 0, dir: 1, side: 0, v: 0, yaw: 0, tilt: 0, spin: 0, crew: [], friend: false, load: null, water: 100, dead: false, gone: false, halt: 0, held: 0, wait: 0, broken: [], leak: 0, slow: 1, stall: 0, follow: null, leader: null, stopAt: null }, o); this.id = o.id || `v${S.cars.length}`; this.D = CARS[this.model]; this.vmax = o.vmax || this.D.v; this.boxes = BOXES[this.model]; this.wheels = this.boxes.filter((b) => /^w\d/.test(b.k)).length; this.parts = {}; for (const b of this.boxes) this.parts[b.k] = b.k === 'motor' ? 2 : b.k === 'tank' ? 3 : b.k === 'coupling' ? 2 : 1; this.lane = this.side; this.place(); this.v = o.v ?? this.vmax * .9;
    for (let i = 0; i < this.D.crew.length; i++) if (o.crewless !== true) { const p = new Person(S, { role: this.D.crew[i][0], id: `${this.id}.${i}`, car: this, seat: i }); p.friend = p.friend || this.friend; S.people.push(p); this.crew.push(p); if (i === 0) this.driver = p; } this.auto = !this.D.crew.length || o.crewless;
  }
  place() { const q = this.S.map.roads[this.road].at(this.s), k = this.dir; this.yaw = Math.atan2(q.dx * k, q.dz * k); this.x = q.x + q.dz * k * -this.side; this.z = q.z + q.dx * k * this.side; const h = this.S.map.height, l = this.D.len * .3, f = Math.sin(this.yaw) * l, g = Math.cos(this.yaw) * l, a = h(this.x + f, this.z + g), b = h(this.x - f, this.z - g); this.y = (a + b) / 2; this.tilt = Math.atan2(a - b, 2 * l); }
  get flat() { return this.boxes.reduce((n, b) => n + (/^w\d/.test(b.k) && this.parts[b.k] <= 0 ? 1 : 0), 0); }
  get r() { return this.D.len * .5; }
  canGo(ifDriven = false) { return !this.dead && (this.auto || !!this.driver || ifDriven) && this.parts.motor !== 0 && this.flat < (this.wheels > 6 ? 5 : this.wheels > 4 ? 3 : 2) && this.stall <= 0; }
  get stuck() { return !this.canGo(); }
  board(p) { if (p.out) return; const free = this.D.crew.findIndex((_, i) => !this.crew.some((q) => q.seat === i)); if (free < 0) return; p.car = this; p.seat = free; p.set('calmo'); this.crew.push(p); if (free === 0) this.driver = p; this.S.emit('board', { id: p.id, car: this.id }); }
  bail(why) { for (const p of [...this.crew]) if (!p.out && !p.captive) { p.leave(); p.fear = 1; p.hide = null; p.there = false; p.set('riparo', this.S.rng.range(9, 14)); } this.S.emit('bail', { car: this.id, why }); }
  local(b, o = {}) { const C = Math.cos(this.yaw), N = Math.sin(this.yaw), t = Math.sin(this.tilt); o.x = this.x + b.x * C + b.z * N; o.y = this.y + b.y + b.z * t; o.z = this.z - b.x * N + b.z * C; o.c = C; o.s = N; o.w = b.w; o.h = b.h; o.d = b.d; o.k = b.k; return o; }
  /** a bolt met part k; returns what happened */
  hurt(k, ammo) {
    const S = this.S, punta = ammo === 'punta'; if (k === 'driver') return this.driver && !this.driver.out ? (punta ? 'body' : (this.driver.salt(), 'driver')) : 'body'; if (this.parts[k] == null || this.parts[k] <= 0) return 'body';
    if (k === 'horn' || k === 'lamp') { this.parts[k] = 0; S.stats.broken++; S.emit('break', { car: this.id, part: k }); return k; } if (ammo === 'sale' && k === 'motor') { this.stall = 9; S.emit('stall', { car: this.id }); return 'motor'; } if (ammo === 'sale' && this.leak && (k === 'tank' || k === 'body')) { this.leak = 0; S.emit('plugged', { car: this.id }); return 'tank'; } if (!punta) return 'body';
    if (/^w\d/.test(k)) { this.parts[k] = 0; this.broken.push(+k.slice(1)); S.stats.broken++; S.emit('break', { car: this.id, part: k }); this.shock(); return k; }
    if (k === 'cargo') { if (this.load === 'polvere') { S.boom(this.x, this.y + 2, this.z, 13, this); this.wreck(); return 'cargo'; } return 'body'; }
    if (k === 'tank' && this.model === 'cisterna' || k === 'valve' && this.model === 'cisterna') { this.leak += k === 'valve' ? 6 : 3; S.emit('leak', { car: this.id, part: k }); if (k === 'valve') this.parts.valve = 0; this.shock(); return k; }
    if (k === 'body' || k === 'cabin') return 'body'; this.parts[k]--; const out = this.parts[k] <= 0; S.emit(out ? 'break' : 'dent', { car: this.id, part: k }); if (out) S.stats.broken++; if (k === 'motor') { if (out) { this.broken.push('motor'); if (this.model === 'zanzara') { S.boom(this.x, this.y + 1, this.z, 4, this); this.wreck(); } } this.slow = out ? this.slow : Math.min(this.slow, .55); this.shock(); } if (/^boiler/.test(k)) this.slow *= .72; if (k === 'coupling' && out) S.uncouple(this); if (k === 'mast' && out) this.dead = true; return k;
  }
  wreck() { if (this.dead) return; this.dead = true; this.burnt = true; this.bail('scoppio'); for (const p of this.S.people) if (hyp(p.x - this.x, p.z - this.z) < 9 && !p.out) p.knock((p.x - this.x) * 1.2, (p.z - this.z) * 1.2); this.S.stats.broken++; this.S.emit('wreck', { car: this.id, x: this.x, y: this.y, z: this.z }); }
  shock() { for (const p of this.crew) p.fear = 1; this.shaken = 3; }
  step(dt) {
    if (this.gone) return; const S = this.S, R = S.map.roads[this.road]; this.stall = Math.max(0, this.stall - dt); if (this.leak && this.water > 0) { this.water = Math.max(0, this.water - this.leak * dt * .5); if (this.water <= 0) S.emit('dry', { car: this.id }); }
    if (this.leader) { const L = this.leader; if (L.gone) this.gone = true; const want = L.s - this.dir * (L.D.len / 2 + this.D.len / 2 + .5); this.v = L.v; this.s = want; this.spin += this.v * dt; this.place(); return; }
    let want = this.canGo() ? this.vmax * this.slow * (this.flat ? .45 : 1) : 0; if (this.started === false) want = 0;
    // keep off the one in front, stones and wrecks; after a while go round
    let front = 1e9; for (const c of S.cars) { if (c === this || c.gone || c.road !== this.road || Math.abs(c.side - this.side) > 3.2 || c.leader) continue; const g = (c.s - this.s) * this.dir - (c.D.len + this.D.len) / 2; if (g > -2 && g < front) { front = g; this.ahead = c; } } for (const b of S.blocks) if (b.road === this.road && Math.abs(this.side) < 6) { const g = (b.s - this.s) * this.dir - this.D.len / 2 - 3; if (g > -3 && g < front) { front = g; this.ahead = b; } }
    if (front < 40) want = Math.min(want, Math.max(0, (front - 5) * .55)); if (this.stopAt != null && (this.stopAt - this.s) * this.dir < 14) want = Math.min(want, Math.max(0, (this.stopAt - this.s) * this.dir * .5));
    if (this.v < .4 && want < .4 && this.canGo() && front < 12 && this.stopAt == null && this.started !== false && this.ahead?.started !== false) { this.held += dt; if (this.held > 11 && !this.ahead?.solid) { this.lane = this.side > 1 ? 0 : 6.5; this.held = 0; S.emit('round', { car: this.id }); } } else this.held = 0; if (Math.abs(this.lane - this.side) > .05 && this.canGo()) { this.side += clamp(this.lane - this.side, -1.3 * dt, 1.3 * dt); want = Math.max(want, 2.2); }
    this.v += clamp(want - this.v, -(this.canGo() ? 4.2 : 3.4) * dt, 1.6 * dt); if (this.v < .02) this.v = 0; this.s += this.v * dt * this.dir; this.spin += this.v * dt; this.shaken = Math.max(0, (this.shaken || 0) - dt); this.place();
    // stopped by damage, or with danger about: the crew gets down
    if (this.v < .3 && this.crew.length && !this.friend) { this.wait += dt; if (this.wait > 1.1 && (this.stuck || (S.alarmed && S.quiet < 6))) this.bail('fermo'); } else this.wait = 0;
    const end = this.dir > 0 ? this.s >= R.len - .5 : this.s <= .5; if (end) { this.gone = true; S.emit('exit', { car: this.id, model: this.model }); for (const p of this.crew) p.gone = true; }
  }
}
export { wrap };
