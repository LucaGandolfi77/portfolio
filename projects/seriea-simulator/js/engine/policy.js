// The coach's eye: chooses commands for a side that no person is driving.
// It sees only what is on the pitch and speaks through Moment.act(), exactly
// like a finger on the screen. `quality` (0..1) is how well it judges.
import { shotValue, GOAL_Y, GOAL_W } from './moment.js';

const hyp = (a, b) => Math.sqrt(a * a + b * b);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Chance that a pass from a to (x,y) gets there, read from the lanes. */
export function passChance(m, from, x, y, loft = false) {
  const dx = x - from.x, dy = y - from.y, L = hyp(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const v = loft ? clamp(9.5 + L * 0.32, 10, 23) : 16;
  let ok = loft ? 0.88 : 0.96;
  for (const q of m.players) {
    if (q.side === from.side || q.stun > 0.4) continue;
    const rx = q.x + q.vx * 0.15 - from.x, ry = q.y + q.vy * 0.15 - from.y;
    let along = rx * ux + ry * uy;
    if (along < 0.3) continue;
    along = Math.min(along, L);
    const px = ux * along - rx, py = uy * along - ry, d = hyp(px, py);
    const t = along / v;
    const keeper = q.slot === 'GK';
    let reach = (keeper ? 1.3 : 0.85) + q.top * 0.7 * Math.max(0, t - 0.45);
    if (loft && along < L * 0.8) reach = along < 4 ? 0.5 : 0; // over their heads
    ok *= 1 / (1 + Math.exp((reach - d) * 1.7));
  }
  return ok * (1 - Math.max(0, L - 25) * 0.012);
}
const threat = (m, x, y, side0 = true) => {
  let near = 9;
  for (const q of m.players) if (q.side === 1 && q.slot !== 'GK' && q.stun <= 0) near = Math.min(near, hyp(q.x - x, q.y - y + 0.6));
  return shotValue(x, y, { pressure: clamp(1 - (near - 0.7) / 3, 0, 1) }) * 0.85 + clamp((y + 12) / 64, 0, 1) ** 1.5 * 0.1;
};

export class Policy {
  constructor(rng, quality = 0.7) { this.rng = rng; this.q = quality; this.wait = 0.35; this.last = null; }

  options(m) {
    const c = m.carrier, out = [];
    if (!c || c.side !== 0) return out;
    const d = hyp(c.x, GOAL_Y - c.y);
    if (d < 34 && m.kind !== 'angolo' || m.passes) {
      const k = m.keeper(1);
      const far = k.x > c.x * 0.05 ? -1 : 1;
      const sx = far * (GOAL_W - 0.75);
      out.push({ cmd: { type: 'shot', x: sx, z: 0.6, curve: 0 }, v: m.value(c) * (d > 25 ? 0.8 : 1), p: m.value(c) });
    }
    if (m.kind === 'rigore' && !m.passes) return out;
    const line = m.offsideLine();
    for (const p of m.players) {
      if (p.side !== 0 || p === c || p.slot === 'GK' || p.stun > 0) continue;
      const L = hyp(p.x - c.x, p.y - c.y);
      if (L < 4 || L > 45 || (p.y > line + 0.1 && m.kind !== 'angolo')) continue;
      for (const lead of [0, 1]) {
        const T = L / 15 + 0.13;
        const x = clamp(p.x + p.vx * T + (lead ? -Math.sign(p.x) * 1 : 0), -29.5, 29.5);
        const y = clamp(p.y + p.vy * T * 0.95 + (lead ? 5 : 0), -40, 48.5);
        for (const loft of [false, true]) {
          if (loft && L < 13) continue;
          const ok = passChance(m, c, x, y, loft) * (lead ? 0.85 : 1);
          out.push({ cmd: { type: 'pass', x, y, loft, curve: 0 }, to: p.id, v: ok * threat(m, x, y) * (loft ? 0.8 : 1), p: ok });
        }
      }
    }
    if (!m.setPiece || m.touches) {
      for (const a of [-0.8, 0, 0.8]) {
        const x = clamp(c.x + Math.sin(a) * 6, -32, 32), y = Math.min(50, c.y + Math.cos(a) * 6);
        let risk = 0;
        for (const q of m.players) if (q.side === 1 && q.stun <= 0) risk = Math.max(risk, clamp(1.15 - hyp(q.x + q.vx * 0.3 - x * 0.6 - c.x * 0.4, q.y + q.vy * 0.3 - y * 0.6 - c.y * 0.4) / 4.4, 0, 1));
        const ok = 1 - risk * (0.95 - c.a.dri * 0.004);
        out.push({ cmd: { type: 'carry', x, y }, v: ok * threat(m, x, y) * 0.94, p: ok });
      }
    }
    return out.sort((a, b) => b.v - a.v);
  }

  /** Call once per step while this side attacks. */
  attack(m) {
    const c = m.carrier;
    if (!c || c.side !== 0 || c.wind || m.done) return;
    if (this.last !== c) { this.last = c; this.wait = (m.setPiece && !m.touches ? 0.9 : 0.24 + (1 - this.q) * 0.35) * this.rng.range(0.7, 1.3); }
    this.wait -= 1 / 30;
    if (m.pressure(c) > 0.6) this.wait -= 1 / 60;
    if (this.wait > 0) return;
    this.wait = this.rng.range(0.28, 0.5);
    const opts = this.options(m);
    if (!opts.length) return;
    const noise = 0.012 + (1 - this.q) * 0.1;
    let best = null, bv = -1;
    for (const o of opts) { const v = o.v * (1 + this.rng.gauss((1 - this.q) * 0.55)) + this.rng.gauss(noise * 0.35); if (v > bv) { bv = v; best = o; } }
    const cmd = { ...best.cmd };
    if (cmd.type === 'shot') {
      const wide = GOAL_W - 0.35 - (1 - this.q) * 0.5 - (100 - c.a.sho) * 0.012;
      cmd.x = Math.sign(cmd.x) * this.rng.range(wide * 0.6, wide);
      if (m.kind === 'rigore') cmd.x = this.rng.pick([-1, -1, 1, 1, 0.1]) * wide;
      cmd.z = this.rng.range(0.25, 1.7); cmd.curve = this.rng.range(-0.6, 0.6);
    } else if (cmd.type === 'pass') { const e = (1 - this.q) * 1.4; cmd.x += this.rng.gauss(e); cmd.y += this.rng.gauss(e); }
    m.act(cmd);
  }
}

/** Plays a whole moment without a screen. Policies default to the same judgement. */
export function autoplay(m, atk, onStep) {
  let guard = 0;
  while (!m.done && guard++ < 1500) { atk?.attack(m); onStep?.(m); m.step(); }
  return m.done;
}
