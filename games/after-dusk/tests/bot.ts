/** Someone patient who plays by the rules. The same code plays in Vitest and inside the real page. */
import type { World } from '../src/sim/world';
import type { Input } from '../src/sim/types';
import { PLANS } from './plans';

export interface Policy { tags?: boolean; honest?: boolean; believe?: boolean; pick?: (w: World, call: string, node: string) => number | undefined; final?: string }
export type Target = string | [number, number] | null;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Bot {
  yaw = 0; pitch = 0; private wait = 0; private stuck = 0; private side = 0; private lx = 0; private lz = 0; private calmT = 0; why = '';
  private skip = new Set<string>(); private aim = ''; private aimT = 0;
  constructor(readonly policy: Policy = {}) {}
  act(w: World, dt = 1 / 60): Input {
    const e = w.emma, i: Input = { mx: 0, my: 0, yaw: this.yaw, pitch: this.pitch, run: false, crouch: false, breathe: false };
    if (w.time < .1 || w.blackout > 0 || w.pending || Math.abs(wrap(e.yaw - this.yaw)) > .6) { this.yaw = i.yaw = e.yaw; }
    if (w.over || w.blackout > 0 || w.frozen > 0) return i;
    this.wait -= dt;
    if (w.phone.ring && !w.phone.ring.land && w.phone.ring.t > 1.2) w.answer();
    if (w.call?.asking && w.call.askT > .8) w.choose(this.choice(w));
    if (w.call && !w.call.land && w.call.def.voice === 'false' && !w.call.asking && !this.policy.believe && w.call.t > 1 && w.call.line >= 1) w.hang();
    const dark = e.lit < .25 && !e.hidden;
    if (this.wait <= 0 && w.phone.battery > 3) { const want = dark, on = w.phone.hold === 'torch' || w.phone.hold === 'speaker'; const quiet = w.shades.some((s) => s.kind === 'receiver'); if (want !== on && !(w.call && quiet) && !(w.call?.land && !w.flags.has('cord'))) { w.torch(); this.wait = 1.5; } }
    if (e.panic > 74) this.calmT = 7; if (this.calmT > 0) { this.calmT -= dt; i.breathe = true; }
    // the rules of the unanswered
    const rec = w.shades.find((s) => s.kind === 'receiver' && s.near < 9); if (rec) { i.crouch = true; if (rec.near < 2.3) { this.why = 'still'; return this.turn(i, this.yaw, 0, dt); } }
    const spill = w.shades.find((s) => s.kind === 'spill' && s.near < 7 && w.place.sees(e.x, e.z, s.x, s.z)); if (spill && dark) { if (!w.lightOn) w.torch(); this.why = 'burn'; return this.turn(i, Math.atan2(-(spill.x - e.x), -(spill.z - e.z)), -.2, dt); }
    const t = this.target(w); if (!t) { this.why = 'wait'; return this.turn(i, this.yaw, this.shy(w) ? -.8 : 0, dt); }
    const u = typeof t === 'string' ? w.uses.get(t) ?? null : null; if (typeof t === 'string' && !u) { this.why = `no ${t}`; return this.turn(i, this.yaw, this.shy(w) ? -.8 : 0, dt); }
    const key = String(t); if (key !== this.aim) { this.aim = key; this.aimT = 0; } this.aimT += dt; if (this.aimT > 90 && typeof t === 'string' && /^t\d/.test(t)) this.skip.add(t);
    const gx = u ? u.pos[0] : (t as number[])[0], gz = u ? u.pos[2] : (t as number[])[1], d = Math.hypot(gx - e.x, gz - e.z); this.why = `go ${key} ${d.toFixed(1)}`;
    if (e.hidden) { if (key !== `hide_${e.hidden}`) { i.my = 1; return i; } return i; }
    if (u && d < Math.min(u.r - .15, 1.45) && w.place.sees(e.x, e.z, gx, gz, true)) {
      const py = Math.atan2(u.pos[1] - e.eye, Math.max(.2, d)); this.turn(i, Math.atan2(-(gx - e.x), -(gz - e.z)), py, dt); this.pitch = i.pitch = py;
      if (w.focus?.id === u.id) { if (!w.using && this.wait <= 0) { w.use(); this.wait = u.hold ? .1 : .7; } } else if (d > .55) i.my = .35; else i.my = -.3;
      return i;
    }
    let dir = w.place.way(e.x, e.z, gx, gz, true); if (!dir && d > .5) dir = [(gx - e.x) / d, (gz - e.z) / d]; if (!dir) return i;
    for (const q of w.place.doors) { const cx = q.x + (q.axis === 'x' ? q.w / 2 : 0), cz = q.z + (q.axis === 'z' ? q.w / 2 : 0), dd = Math.hypot(cx - e.x, cz - e.z); if (!q.open && !q.locked && dd < 1.2 && ((cx - e.x) * dir[0] + (cz - e.z) * dir[1]) / dd > .3) { this.turn(i, Math.atan2(-(cx - e.x), -(cz - e.z)), 0, dt); this.pitch = i.pitch = 0; if (w.focus?.id === q.id) { if (this.wait <= 0) { w.use(); this.wait = .8; } } else i.my = -.2; return i; } }
    const want = Math.atan2(-dir[0], -dir[1]); this.turn(i, want, this.shy(w) ? -.8 : -.05, dt); if (Math.abs(wrap(want - this.yaw)) < .7) { i.my = 1; i.mx = this.side; }
    if (Math.hypot(e.x - this.lx, e.z - this.lz) < .004 && i.my) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * .5); this.lx = e.x; this.lz = e.z; this.side = this.stuck > .6 ? (Math.floor(w.time) % 2 ? 1 : -1) : 0; return i;
  }
  private shy(w: World): boolean { return w.shades.some((s) => s.kind === 'waiting' && s.near < 32); }
  private turn(i: Input, yaw: number, pitch: number, dt: number): Input { this.yaw += Math.max(-4.5 * dt, Math.min(4.5 * dt, wrap(yaw - this.yaw))); this.pitch += Math.max(-3 * dt, Math.min(3 * dt, pitch - this.pitch)); i.yaw = this.yaw; i.pitch = this.pitch; return i; }
  private choice(w: World): number {
    const c = w.call!, a = c.asking!, p = this.policy.pick?.(w, c.def.id, c.node); if (p !== undefined && p < a.length) return p;
    const sure = a.findIndex((q) => q.believe); if (sure >= 0) return this.policy.believe ? sure : a.findIndex((q) => !q.believe);
    const honest = a.findIndex((q) => /honest\(/.test(String(q.fx))); if (honest >= 0) return this.policy.honest === false ? a.findIndex((q) => !/honest\(/.test(String(q.fx))) : honest; const ok = a.findIndex((q) => (this.policy.final === 'deadline' && w.run.night === 5 ? q.bad : !q.bad)); return Math.max(0, ok);
  }
  private target(w: World): Target {
    if (this.policy.tags !== false && !w.shades.some((s) => s.near < 6)) for (const [k, u] of w.uses) if (u.kind === 'tag' && !this.skip.has(k) && w.place.distance(w.emma.x, w.emma.z, u.pos[0], u.pos[2]) < 1e8) return k;
    if (w.phone.ring?.land && w.uses.has('answer')) return 'answer'; if (w.call?.land) return null;
    return PLANS[w.beat.id]?.(w, this.policy) ?? null;
  }
}
export function play(w: World, bot: Bot, max = 1500, watch?: (w: World) => void): string {
  const n = max * 60; for (let i = 0; i < n && !w.over; i++) { w.step(bot.act(w)); watch?.(w); w.drain(); } return w.over ?? `stopped at ${w.beat.id} (${bot.why}) x${w.emma.x.toFixed(1)} z${w.emma.z.toFixed(1)}`;
}
