/** Everyone on foot: routines, fright, cover, mutual help. People are crusted with salt, never killed. */
import { clamp, hyp, wrap } from './math.js';
import { trace, boxHit } from './terrain.js';
import { ROLES } from '../data/things.js';
const WALK = 1.35, RUN = 4.3;
export class Person {
  constructor(S, o) { Object.assign(this, { S, role: 'scorta', x: 0, z: 0, yaw: 0, h: 0, state: 'calmo', t: 0, wait: 0, leg: 0, route: null, car: null, seat: null, crust: false, down: 0, low: 0, speed: 0, clip: 'fermo', fear: 0, seen: false, work: null, gone: false, post: null, react: 0 }, o); this.id = o.id || `u${S.people.length}`; this.R = ROLES[this.role]; this.friend = !!this.R.friend; this.home = { x: this.x, z: this.z, yaw: this.yaw }; this.y = o.y ?? S.map.height(this.x, this.z); this.fix = o.y != null; }
  get out() { return this.crust || this.down > 0 || this.gone; }
  get able() { return !this.out && !this.captive; }
  /** the box a bolt can meet */
  box(o = {}) { const h = this.crust || this.down > 0 ? .95 : this.low > .5 ? 1.12 : 1.78; o.x = this.x; o.y = this.y + h / 2; o.z = this.z; o.c = Math.cos(this.yaw); o.s = Math.sin(this.yaw); o.w = .29; o.h = h / 2; o.d = .26; return o; }
  set(state, t = 0) { if (this.state !== state) { this.state = state; this.t = 0; } this.wait = t; }
  salt() { if (this.out) return false; this.crust = true; this.speed = 0; this.work = null; this.helped = 0; this.S.stats.crusted++; this.S.emit('crust', { id: this.id, x: this.x, y: this.y, z: this.z, car: this.car?.id }); if (this.car && this.seat === 0) this.car.driver = null; this.set('incrostato'); return true; }
  knock(dx, dz, t = 9) { if (this.out) return; this.leave(); this.down = t; this.vx = dx; this.vz = dz; this.S.emit('knock', { id: this.id, x: this.x, y: this.y, z: this.z }); this.set('a terra'); }
  leave() { const c = this.car; if (!c) return; const s = this.seat % 2 ? -1 : 1; this.x = c.x + Math.cos(c.yaw) * 2.6 * s - Math.sin(c.yaw) * (this.seat * 1.1 - 1); this.z = c.z - Math.sin(c.yaw) * 2.6 * s - Math.cos(c.yaw) * (this.seat * 1.1 - 1); this.y = this.S.map.height(this.x, this.z); this.car = null; if (this.seat === 0) c.driver = null; c.crew = c.crew.filter((p) => p !== this); this.from = c; this.home = { x: this.x, z: this.z, yaw: this.yaw }; }
  /** something happened close by, or a shot was heard */
  alarm(k, x, z) { if (this.out || this.captive) return; this.fear = Math.max(this.fear, k); this.look = { x, z }; if (this.friend) { if (!this.car) this.set('riparo'); return; } if (this.state === 'calmo' || this.state === 'curioso' || this.state === 'cerca') { this.react = this.S.rng.range(.25, 1.0); this.set('sorpreso'); this.S.emit('alarm', { id: this.id, x: this.x, y: this.y, z: this.z }); } else if (this.state === 'riparo') this.wait = Math.max(this.wait, 6); }
  curious(x, z) { if (this.out || this.captive || this.friend || this.car || this.fix || !['calmo', 'cerca', 'curioso'].includes(this.state)) return; this.goal = { x: x + this.S.rng.range(-2, 2), z: z + this.S.rng.range(-2, 2) }; this.set('curioso', this.S.rng.range(7, 10)); this.S.emit('curious', { id: this.id }); }
  go(tx, tz, v, dt, near = .5) {
    const dx = tx - this.x, dz = tz - this.z, d = hyp(dx, dz); if (d < near) { this.speed = 0; return true; } let ux = dx / d, uz = dz / d;
    for (const b of this.S.blocksNear(this.x, this.z)) { const ax = this.x - b.x, az = this.z - b.z, r = b.r + .7, q = hyp(ax, az) || .01; if (q < r && hyp(tx - b.x, tz - b.z) > b.r * .5) { const side = ux * -az + uz * ax > 0 ? 1 : -1; ux = ux * .3 + ax / q * (1 - q / r) * 2 + -az / q * side; uz = uz * .3 + az / q * (1 - q / r) * 2 + ax / q * side; const l = hyp(ux, uz) || 1; ux /= l; uz /= l; } }
    this.speed = v; this.x += ux * v * dt; this.z += uz * v * dt; this.y = this.S.map.height(this.x, this.z); this.turn(Math.atan2(ux, uz), dt, 7); return false;
  }
  turn(a, dt, k = 5) { this.yaw += wrap(a - this.yaw) * Math.min(1, dt * k); }
  face(x, z, dt) { this.turn(Math.atan2(x - this.x, z - this.z), dt); }
  cover() {
    const S = this.S, e = S.suspect || S.gun.eye; let best = null, bd = 1e9;
    for (const b of S.blocksNear(this.x, this.z, 42)) { const dx = b.x - e.x, dz = b.z - e.z, l = hyp(dx, dz) || 1, q = { x: b.x + dx / l * (b.r * .75 + .9), z: b.z + dz / l * (b.r * .75 + .9) }, d = hyp(q.x - this.x, q.z - this.z); if (d < bd && d < 46) { best = q; bd = d; } } return best || { x: this.x + (this.x - e.x) / hyp(this.x - e.x, this.z - e.z) * 6, z: this.z + (this.z - e.z) / hyp(this.x - e.x, this.z - e.z) * 6, open: true };
  }
  step(dt) {
    const S = this.S; this.t += dt; this.wait -= dt; this.speed = 0; if (this.gone) return;
    if (this.crust) { if (this.car) this.ride(); this.clip = 'incrostato'; return; }
    if (this.down > 0) { this.down -= dt; const k = Math.max(0, 1 - this.t * 1.6); this.x += (this.vx || 0) * dt * k; this.z += (this.vz || 0) * dt * k; this.y = S.map.height(this.x, this.z); this.low = 0; this.clip = this.down > 1 ? 'a terra' : 'rialza'; if (this.down <= 0) { this.down = 0; this.set('riparo', 8); this.hide = null; } return; }
    if (this.captive) { this.clip = 'legato'; return; } if (this.car) { this.ride(); return; } this.low += ((this.state === 'riparo' && this.there ? 1 : 0) - this.low) * Math.min(1, dt * 6); const f = this[`do_${this.state.replace(' ', '_')}`]; f?.call(this, dt);
    if (this.speed > 2.5) this.clip = 'corre'; else if (this.speed > .1) this.clip = 'cammina'; else if (this.low > .5) this.clip = 'accucciato'; else if (this.work) this.clip = this.work; else this.clip = { calmo: this.idle || 'fermo', sorpreso: 'spavento', cerca: 'guarda', curioso: 'guarda' }[this.state] || 'fermo';
  }
  ride() { const c = this.car, [, x, y, z] = c.D.crew[this.seat] || [0, 0, 1, 0]; const C = Math.cos(c.yaw), N = Math.sin(c.yaw); this.x = c.x + x * C + z * N; this.z = c.z - x * N + z * C; this.y = c.y + y; this.yaw = c.yaw; this.clip = this.seat === 0 ? 'guida' : this.fear > .3 ? 'spavento' : 'a bordo'; }
  do_calmo(dt) { const r = this.route; if (r?.length) { if (this.wait > 0) { this.turn(r[this.leg][2] ?? this.yaw, dt, 3); return; } const n = (this.leg + 1) % r.length; if (this.go(r[n][0], r[n][1], WALK, dt)) { this.leg = n; this.wait = r[n][3] ?? this.S.rng.range(2, 5); } } else { if (hyp(this.home.x - this.x, this.home.z - this.z) > 1 && !this.fix) this.go(this.home.x, this.home.z, WALK, dt); else this.turn(this.home.yaw + (this.role === 'vedetta' ? Math.sin(this.t * .35) * .9 : 0), dt, 2); } }
  do_sorpreso(dt) { if (this.look) this.face(this.look.x, this.look.z, dt); if (this.t > this.react) { this.hide = null; this.there = false; this.set('riparo', this.S.rng.range(11, 17)); } }
  do_riparo(dt) {
    const S = this.S; if (this.fix) { this.there = true; if (this.wait <= 0) this.set('cerca', 8); return; } if (!this.hide) { this.hide = this.cover(); this.there = false; } if (!this.there) { this.there = this.go(this.hide.x, this.hide.z, RUN, dt, .6); if (this.t > 14) this.there = true; return; }
    if (S.suspect) this.face(S.suspect.x, S.suspect.z, dt); if (this.friend) { if (this.wait <= 0 && S.quiet > 12) this.set('calmo'); return; }
    const job = S.quiet > 4 && this.t > 5 ? this.job() : null; if (job) { this.task = job; this.set('lavora'); } else if (this.wait <= 0 && S.quiet > 9) this.set('cerca', S.rng.range(9, 14));
  }
  /** somebody to free, or something to mend */
  job() { const S = this.S; let best = null, bd = 60; for (const p of S.people) { if (!p.crust || p.friend || p.fix || p.helper && !p.helper.out && p.helper !== this) continue; const d = hyp(p.x - this.x, p.z - this.z); if (d < bd) { bd = d; best = { k: 'libera', p }; } } if (this.R.fixes) for (const c of S.cars) { if (c.friend || c.dead || !c.broken.length || c.fixer && !c.fixer.out && c.fixer !== this) continue; const d = hyp(c.x - this.x, c.z - this.z); if (d < 70 && d - 25 < bd) { bd = d; best = { k: 'ripara', c }; } } if (best) { if (best.p) best.p.helper = this; if (best.c) best.c.fixer = this; } return best; }
  do_lavora(dt) {
    const S = this.S, j = this.task; this.low = 0; if (!j) { this.set('cerca', 6); return; } const e = S.gun.eye, o = j.p || j.c, side = j.p ? 1 : 2.4, tx = o.x + (j.p ? .9 : Math.cos(o.yaw) * side * (j.c.broken[0] % 2 ? -1 : 1)), tz = o.z + (j.p ? .2 : -Math.sin(o.yaw) * side * (j.c.broken[0] % 2 ? -1 : 1)); if (j.p && (!j.p.crust || j.p.gone)) { this.set('cerca', 6); return; } if (j.c && !j.c.broken.length) { this.set('cerca', 4); return; }
    if (hyp(tx - this.x, tz - this.z) > .9) { this.work = null; this.go(tx, tz, 3.1, dt, .8); this.wt = 0; return; } this.speed = 0; this.face(o.x, o.z, dt); this.work = j.p ? 'martella' : 'ripara'; this.wt = (this.wt || 0) + dt;
    if (this.wt > (j.p ? 5 : 9)) { this.wt = 0; this.work = null; if (j.p) { j.p.crust = false; j.p.helper = null; j.p.hide = null; j.p.set('riparo', 6); S.stats.freed++; S.emit('freed', { id: j.p.id, x: j.p.x, y: j.p.y, z: j.p.z }); if (j.p.car && j.p.seat === 0) j.p.car.driver = j.p; } else { const w = j.c.broken.shift(); j.c.parts[w === 'motor' ? 'motor' : `w${w}`] = w === 'motor' ? 2 : 1; S.emit('fixed', { car: j.c.id, w }); } this.set('cerca', 5); }
  }
  do_cerca(dt) { const S = this.S; this.work = null; this.there = false; if (this.from && !this.from.dead && this.from.canGo(true) && S.quiet > 7) { const c = this.from; if (this.go(c.x, c.z, 2.6, dt, 3.4)) { c.board(this); return; } if (this.t < 25) return; } this.turn(this.yaw + Math.sin(this.t * .9) * .5, dt, 1.6); if (this.wait <= 0) { const j = this.job(); if (j) { this.task = j; this.set('lavora'); } else { this.fear = 0; this.set('calmo'); } } }
  do_curioso(dt) { if (this.go(this.goal.x, this.goal.z, 2.1, dt, 1.4)) { this.turn(this.yaw + .6, dt, .8); if (this.wait <= 0) this.set('calmo'); } else if (this.t > 30) this.set('calmo'); else this.wait = Math.max(this.wait, 5); }
  do_fuga(dt) { if (this.go(this.flee.x, this.flee.z, RUN, dt, 2)) { this.gone = true; this.S.emit('away', { id: this.id }); } }
}
/** can a pair of eyes at a see b? */
export function sees(S, a, b, h = 1.2) { const d = hyp(b.x - a.x, b.z - a.z); if (d > 75 * (1 - (S.storm || 0) * .75)) return false; return trace(S.map, a.x, a.y + 1.6, a.z, b.x, b.y + h, b.z).t > .99; }
export { clamp, boxHit };
