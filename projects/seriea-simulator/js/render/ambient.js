// The minutes nobody plays: both teams keep their shape and pass the ball
// around, so the ground is alive behind the match centre. Looks only: it has
// its own random stream and no say in the match.
import { SHAPES } from '../engine/tactics.js';

export class Ambient {
  constructor(lineups, shapes, seed = 1) { this.s = seed; this.P = []; this.t = 0; this.set(lineups, shapes); this.ball = { x: 0, y: 0, z: 0.11 }; this.side = 0; this.own = this.#near(0, 0, 0); this.hold = 0.8; this.push = 0; }
  rnd() { this.s = (this.s * 16807 + 11) % 2147483647; return this.s / 2147483647; }
  set(lineups, shapes) {
    const old = new Map(this.P.map((p) => [p.id, p])); this.P = [];
    lineups.forEach((L, side) => L.forEach((id, i) => { if (!id) return; const [slot, sx, sy] = SHAPES[shapes[side]][i], g = side ? -1 : 1, hx = sx * 27 * g, hy = (-47 + sy * 74) * g, o = old.get(id); this.P.push(o ? Object.assign(o, { hx, hy, slot }) : { id, side, slot, hx, hy, x: hx, y: hy, vx: 0.001, vy: 0.001, h: side ? Math.PI : 0, j: this.rnd() * 6 }); }));
    if (this.own && !this.P.includes(this.own)) this.own = null;
  }
  #near(x, y, side, not) { let b = null, d = 1e9; for (const p of this.P) if (p.side === side && p !== not && p.slot !== 'GK') { const q = (p.x - x) ** 2 + (p.y - y) ** 2; if (q < d) { d = q; b = p; } } return b; }
  /** share: how much of the ball the home side has; push -1..1: where play sits. */
  step(dt, share = 0.5, push = 0) {
    this.t += dt; const b = this.ball; this.push += (push - this.push) * dt * 0.5;
    if (this.fly) { const f = this.fly; f.t += dt / f.T; const k = Math.min(1, f.t); b.x = f.x0 + (f.to.x - f.x0) * k; b.y = f.y0 + (f.to.y - f.y0) * k; b.z = 0.11 + (f.h || 0) * 4 * k * (1 - k); if (k >= 1) { this.own = f.to; this.side = f.to.side; this.fly = null; this.hold = 0.5 + this.rnd() * 1.1; } }
    else { this.own ??= this.#near(b.x, b.y, this.side); const o = this.own; if (o) { b.x += (o.x + Math.sin(o.h) * 0.5 - b.x) * Math.min(1, dt * 12); b.y += (o.y + Math.cos(o.h) * 0.5 - b.y) * Math.min(1, dt * 12); b.z = 0.11; } this.hold -= dt;
      if (this.hold <= 0 && o) { const lose = this.rnd() < (this.side ? share : 1 - share) * 0.4, c = this.P.filter((p) => p !== o && p.slot !== 'GK' && (p.side === this.side) !== lose && Math.hypot(p.x - o.x, p.y - o.y) < (lose ? 14 : 27)); const to = c[Math.floor(this.rnd() * c.length)]; if (to) { const L = Math.hypot(to.x - o.x, to.y - o.y); this.fly = { x0: b.x, y0: b.y, to, t: 0, T: Math.max(0.35, L / 15), h: L > 20 ? 3 : 0 }; this.events = [{ type: 'wind', id: o.id, act: 'pass', dur: 0.05 }]; } else this.hold = 0.4; } }
    for (const p of this.P) { const gk = p.slot === 'GK', near = Math.hypot(b.x - p.x, b.y - p.y); let tx = p.hx * 0.8 + b.x * (gk ? 0.04 : 0.24) + Math.sin(this.t * 0.4 + p.j) * 1.2, ty = p.hy + (gk ? 0 : b.y * 0.42 + this.push * 9) + Math.cos(this.t * 0.33 + p.j) * 1.4; ty = Math.max(-50, Math.min(50, ty)); if (near < 9 && p.side !== this.side && !gk) { tx = tx * 0.5 + b.x * 0.5; ty = ty * 0.5 + (b.y - (p.side ? -1 : 1) * 1.6) * 0.5; }
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1, v = Math.min(p === this.own ? 3 : 4.6, d * 0.9); p.vx += ((dx / d) * v - p.vx) * Math.min(1, dt * 2.4); p.vy += ((dy / d) * v - p.vy) * Math.min(1, dt * 2.4); p.x += p.vx * dt; p.y += p.vy * dt; const w = Math.hypot(p.vx, p.vy), a = w > 1 ? Math.atan2(p.vx, p.vy) : Math.atan2(b.x - p.x, b.y - p.y); let q = a - p.h; while (q > Math.PI) q -= 6.2832; while (q < -Math.PI) q += 6.2832; p.h += q * Math.min(1, dt * 5); }
    const e = this.events || []; this.events = []; return { ball: { ...b }, players: this.P, events: e, owner: this.own?.id };
  }
}
