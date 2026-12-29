/** A pretend player with human limits: sees a warning after `react` seconds, sometimes makes a mistake.
 *  style: 'mix' follows the central rule, 'guns' never casts, 'spells' hardly shoots. */
import { inside, face, dist, wrap, Rng } from '../src/sim/math.js';
import { WEAPONS } from '../src/data/arms.js';
import { goalNext } from '../src/sim/goals.js';
export class Bot {
  constructor(S, { style = 'mix', react = 0.26, slip = 0.12, seed = 3 } = {}) { this.S = S; this.style = style; this.react = react; this.slip = slip; this.r = new Rng(seed); this.miss = new Map(); this.side = 1; this.t = 0; this.seen = []; this.lift = 0; }
  danger(x, z, soon = 9) { const S = this.S; let n = 0; for (const t of S.tells) { if (t.side !== 'foe' || t.t < this.react) continue; if (!this.miss.has(t.id)) this.miss.set(t.id, this.r.next() < this.slip); if (this.miss.get(t.id)) continue; if (t.time - t.t < soon && inside(t, x, z, 0.55)) n += 3; } for (const o of S.orbs) { if (o.wait > 0) continue; const dx = x - o.x, dz = z - o.z, al = dx * Math.sin(o.a) + dz * Math.cos(o.a), off = Math.abs(dx * Math.cos(o.a) - dz * Math.sin(o.a)); if (al > -0.3 && al < 3 && off < 0.8) n += 2; } for (const q of S.puddles) if (Math.hypot(q.x - x, q.z - z) < q.r + 0.5) n += 2; for (const f of S.foes) if (!f.hidden && Math.hypot(f.x - x, f.z - z) < f.r + 1.3) n += 0.7; if (!S.walkable(x, z, 0.4) || S.solid(x, z, 0.3)) n += 6; return n; }
  /** something solid between here and there? */
  blocked(x, z, r = 0.45) { const S = this.S, p = S.p, d = Math.hypot(x - p.x, z - p.z), n = Math.ceil(d / 0.4); for (let k = 1; k < n; k++) { const u = p.x + (x - p.x) * k / n, v = p.z + (z - p.z) * k / n; for (const c of S.zone.c) if (Math.hypot(u - c[0], v - c[1]) < c[2] + r) return true; for (const b of S.zone.b) if (Math.abs(u - b[0]) < b[2] + r && Math.abs(v - b[1]) < b[3] + r) return true; } return false; }
  input() {
    const S = this.S, p = S.p, i = { mx: 0, mz: 0, aim: null, fire: false, dodge: false, swap: false, cast: -1, no: true }; this.t++;
    if (S.done) { const d = S.zone.door; if (d) { // first to the doorway, then straight through it
      const n = S.place.zones[S.zi + 1], cx = (d[0] + d[2]) / 2, inline = Math.abs(p.x - cx) < 0.5 && p.z < d[3] + 0.5, tx = cx, tz = inline ? n.z1 - 3 : d[3]; let a = face(tx - p.x, tz - p.z); if (!inline && this.blocked(tx, tz)) a += 1.6 * this.side; if (this.t % 400 === 0) this.side *= -1; i.mx = Math.sin(a); i.mz = Math.cos(a); } return i; }
    /* the eye reads the gauge late, and one thumb has to leave the trigger before it can press anything else */ this.seen.push(p.press); const press = this.seen.length > 24 ? this.seen.shift() : p.press; if (this.lift > 0) this.lift--; if (p.castT > 0 || p.press < 5) this.seen.fill(p.press);
    const G = goalNext(S), kind = S.goal?.kind, shootG = G?.full && S.foes.length <= 3, beam = S.goal?.beam; if (beam && beam.id == null) { beam.id = 1; this.late = this.r.next() < this.slip * 1.5; }
    const T = shootG ? G : S.target(null), here = this.danger(p.x, p.z), now = this.danger(p.x, p.z, 0.2);
    const wall = T && this.blocked(T.x, T.z, 0.15); let best = 0, bs = 1e9; const w = WEAPONS[S.arms[p.slot]], like = Math.min(7, w.range * 0.62);
    if (this.t % 90 === 0 && this.r.next() < 0.4) this.side *= -1;
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = p.x + Math.sin(a) * 1.5, z = p.z + Math.cos(a) * 1.5; let s = this.danger(x, z) * 3 + this.danger(p.x + Math.sin(a) * 3, p.z + Math.cos(a) * 3); if (T) { s += Math.abs(Math.hypot(T.x - x, T.z - z) - like) * 0.5; if (wall) s -= Math.cos(wrap(a - face(T.x - p.x, T.z - p.z) - 1.25 * this.side)) * 2.5; s -= Math.sin(wrap(a - face(T.x - p.x, T.z - p.z)) ) * this.side * 0.4; } const z0 = S.zone; s += Math.hypot(x - (z0.x0 + z0.x1) / 2, z - (z0.z0 + z0.z1) / 2) * 0.06; if (G && !G.full) s += Math.max(0, Math.hypot(x - G.x, z - G.z) - (kind === 'leve' ? 1.2 : 2.6)) * 1.6; if (S.ice && S.ice.zi === S.zi) s += Math.max(0, z - S.ice.z + 3.4) * 1.2; if (s < bs) { bs = s; best = a; } }
    if (T || G || here > 0.5) { i.mx = Math.sin(best); i.mz = Math.cos(best); }
    if (beam && !this.late && beam.z < p.z && (p.z - beam.z) / beam.v < 0.15 && p.dodgeCd <= 0) i.dodge = true;
    if (now >= 2 && p.dodgeCd <= 0) { i.dodge = true; this.lift = 10; }
    if (T) {
      if (shootG) i.aim = face(T.x - p.x, T.z - p.z); const d = dist(p, T) - T.r, hurt = p.hp < p.cap * 0.55, sp = S.spells, red = press >= S.red, want = this.style === 'spells' ? press >= 24 : red;
      if (this.style !== 'guns' && p.jam <= 0 && (want || (hurt && p.press > 55)) && p.castGap <= 0) { let k = hurt ? sp.indexOf('cuore') : -1; if (k < 0) { const o = sp.map((id, n) => [id, n]).filter(([id]) => id !== 'cuore' && !(id === 'brace' && d > 5) && !(id === 'gelo' && d > 4.4) && !(id === 'sguardo' && S.foes.length < 2 && !T.boss)); if (o.length) k = this.r.pick(o)[1]; } if (k >= 0) { if (!this.ready) { this.ready = true; this.lift = 15; } if (this.lift > 0) return i; this.ready = false; i.cast = k; return i; } } else this.ready = false;
      const limit = this.style === 'guns' ? 100 - w.heat * 1.05 : 100 - w.heat * 1.05; i.fire = this.style !== 'spells' && !wall && press < limit && this.lift <= 0;
      const other = WEAPONS[S.arms[1 - p.slot]]; if (d > w.range * 0.9 && other.range > w.range || (d < 4 && other.n > 1 && w.n === 1)) i.swap = this.t % 40 === 0;
    }
    return i;
  }
}
/** ends early, and says so, when nothing has been hurt for a while: that is a fault, not a long fight */
export function play(S, bot, limit = 600, idle = 45) { const out = { t: 0, ev: {} }; let last = 0; while (!S.over && S.t < limit && !(S.done && !S.zone.door)) { S.step(bot.input()); if (S.t - last > idle) { out.stuck = `${S.zone.id} wave ${S.wave} at ${S.p.x.toFixed(1)},${S.p.z.toFixed(1)} foes ${S.foes.map((f) => `${f.kind}@${f.x.toFixed(1)},${f.z.toFixed(1)}`)}`; break; } for (const e of S.drain()) { out.ev[e.type] = (out.ev[e.type] || 0) + 1; if (e.type === 'hit' || e.type === 'goalpart' || e.type === 'zone' || e.type === 'die') last = S.t; } } out.t = S.t; out.win = S.done && !S.zone.door; return out; }
