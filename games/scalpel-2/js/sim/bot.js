/* Plays an operation through the same pointer interface a finger uses.
   Tests drive the simulation with it, and the browser tests turn its output
   into real touch events. skill: 1 careful … 0 clumsy. */
import { slitToField, slitGape, slitToLocal, makeRng, SLIT_N, dist, clamp } from './geom.js';
import { grip, stitchDot, open } from './goals.js';

export class Bot {
  constructor(op, { skill = 1, seed = 5, pick = 0, useHold = true, slow = 0 } = {}) { Object.assign(this, { op, skill, pick, useHold, slow }); this.rng = makeRng(seed); this.s = null; this.gi = -1; this.wait = 0; this.cmd = { down: false, x: 0, y: -1 }; }
  wob() { const a = 1 - this.skill, t = this.op.t; return { x: a * .055 * (Math.sin(t * 2.9 + 1) + .6 * Math.sin(t * 6.1)), y: a * .055 * (Math.sin(t * 3.7) + .6 * Math.sin(t * 5.3 + 2)) }; }
  j(k = 1) { return (this.rng() - .5) * 2 * (.012 + (1 - this.skill) * .075) * k; }
  /** One decision per step. Returns {tool, down, x, y, hold, choose}. x/y are field coordinates. */
  step(dt) {
    const op = this.op, c = this.cmd; c.hold = null; c.choose = null; c.tool = op.tool;
    if (op.over) { c.down = false; return c; }
    if (op.mode === 'choice') { c.down = false; if ((this.wait -= dt) < 0) { c.choose = Math.min(this.pick, op.choice.options.length - 1); this.wait = .5; } return c; }
    if (op.crisis) { const k = op.crisis, ph = (k.t / k.beat) % 1; const on = ph < .12; c.down = on && !this.was; this.was = on; return c; }
    if (this.gi !== op.pi || this.goal !== op.goal) { this.gi = op.pi; this.goal = op.goal; this.s = null; this.wait = .25 + (1 - this.skill) * .5 + this.slow * 1.6; c.down = false; return c; }
    if (this.wait > 0) { this.wait -= dt; c.down = false; return c; }
    if (!this.s) { this.s = this.plan(); if (!this.s) { this.wait = op.goal?.heart ? .02 : .3; return c; } this.k = 0; }
    const s = this.s; c.tool = s.tool;
    if (op.tool !== s.tool) { c.down = false; return c; }
    if (s.still && !s.go) { // wait for the quiet part of the breath, or ask for it
      if (op.breath.held || op.breath.quiet > .75 || !(s.still > 0)) s.go = true; else { c.down = false; if (this.useHold && op.breath.canHold && !op.breath.cool && op.breath.o2 > 95 && this.rng() < .02 * this.skill) c.hold = true; return c; }
    }
    if (op.breath.held && op.breath.o2 < 88 - (1 - this.skill) * 6) c.hold = false;
    this.k += dt; const q = s.at(this.k);
    if (!q || this.k > 14) { c.down = false; this.s = null; this.wait = .12 + (1 - this.skill) * .25 + this.slow * .7; if (op.breath.held && !s.keep) c.hold = false; return c; }
    const w = this.wob(); const lag = 1 - this.skill; this.mx = (this.mx ?? op.m.x) + (op.m.x - (this.mx ?? op.m.x)) * (1 - lag * .93); this.my = (this.my ?? op.m.y) + (op.m.y - (this.my ?? op.m.y)) * (1 - lag * .93); c.x = q.x + this.mx + w.x; c.y = q.y + this.my + w.y; c.down = true; return c;
  }
  line(tool, pts, v, o = {}) {
    let L = 0; const seg = pts.map((p, i) => { if (i) L += dist(p.x, p.y, pts[i - 1].x, pts[i - 1].y); return L; });
    const jx = pts.map(() => ({ x: this.j(o.j ?? 1), y: this.j(o.j ?? 1) })), dwell = o.dwell || 0;
    return { tool, still: o.still, at: (t) => { const l = t * v; if (l > L + dwell * v) return null; let i = 1; while (i < pts.length - 1 && seg[i] < l) i++; const a = pts[i - 1], b = pts[i] || a, f = clamp((l - seg[i - 1]) / ((seg[i] - seg[i - 1]) || 1)); return { x: a.x + (b.x - a.x) * f + jx[i - 1].x * (1 - f) + (jx[i] || jx[i - 1]).x * f, y: a.y + (b.y - a.y) * f + jx[i - 1].y * (1 - f) + (jx[i] || jx[i - 1]).y * f }; } };
  }
  dab(tool, x, y, time, o = {}) { const jx = this.j(o.j), jy = this.j(o.j); return { tool, still: o.still, at: (t) => (t > time || o.until?.() ? null : { x: x + jx, y: y + jy }) }; }
  sweep() {
    const f = this.op.fluid; let best = 0, bx = 0, by = 0; const N = 48, H = 1.25;
    for (let j = 1; j < N; j += 2) for (let i = 1; i < N; i += 2) { const v = f.a[j * N + i]; if (v > best) { best = v; bx = (i + .5) / N * 2 * H - H; by = (j + .5) / N * 2 * H - H; } }
    return this.line('suction', [{ x: bx, y: by }, { x: bx + .06, y: by + .05 }, { x: bx - .06, y: by - .04 }], .5, { dwell: .1, j: .5 });
  }
  stopBleeding() {
    const op = this.op, b = op.bleeders.find((q) => !q.sealed && !q.dry && !q.vessel); if (!b || !op.def.tools.includes('cautery')) return null;
    if (op.fluid.at(b.x, b.y) > .6) return this.line('suction', [{ x: b.x - .05, y: b.y }, { x: b.x + .05, y: b.y }], .25, { dwell: .15, j: .3 });
    if (op.gauzes.some((g) => dist(g.x, g.y, b.x, b.y) < g.r)) return this.dab('gauze', op.gauzes[0].x, op.gauzes[0].y, .1, { j: .2 });
    return this.dab('cautery', b.x, b.y, 2.2, { j: .8, until: () => b.sealed || b.heat > .86 + (1 - this.skill) * .55 * this.rng() });
  }
  plan() {
    const op = this.op, g = op.goal, T = g.type;
    if (this.skill > .15 && T !== 'massage' && T !== 'wait' && (op.flow > .3 || T === 'count' || T === 'suture')) { const s = this.stopBleeding(); if (s) return s; }
    switch (T) {
      case 'cut': {
        const s = g.s; let a = -1, b = -1; for (let i = 0; i < SLIT_N; i++) if (s.depth[i] < .6) { if (a < 0) a = i; b = i; }
        const U = (i) => (i / (SLIT_N - 1) * 2 - 1) * s.half, pts = []; const u0 = U(a) - .03, u1 = U(b) + .03; for (let i = 0; i <= 8; i++) pts.push(slitToField(s, u0 + (u1 - u0) * i / 8, 0));
        return this.line('scalpel', pts, .5 * (1 + (1 - this.skill) * (this.rng() - .3)), { still: .5 });
      }
      case 'retract': { const s = g.s, a = slitToField(s, 0, .03), n = slitToField(s, 0, .85); return this.line('retractor', [a, n], .34 + (1 - this.skill) * .7, { dwell: .6, j: .4 }); }
      case 'extract': {
        const o = g.ids.map((i) => op.objs[i]).find((q) => !q.gone && !q.hidden); if (!o) return null;
        const p = grip(o), d = (1.15 - o.out) * o.len; return { ...this.line('forceps', [p, { x: p.x + Math.cos(o.ang) * d, y: p.y + Math.sin(o.ang) * d }, { x: p.x + Math.cos(o.ang) * d, y: p.y + Math.sin(o.ang) * d + .02 }], (.13 + (1 - this.skill) * .35) / (o.drag || 1) ** .7, { dwell: 1.2, j: .7 }) };
      }
      case 'clamp': { const c = g.ids.map((i) => op.clamps[i]).find((q) => !q.set); if (!c) return null; return this.line('clamp', [{ x: c.x, y: c.y }, { x: c.x, y: c.y - .3 - (1 - this.skill) * this.rng() * .2 }], .4, { dwell: .15 }); }
      case 'tie': {
        const k = op.ties[g.ids[g.i]], pts = []; if (!k) return null; for (let i = 0; i <= 22; i++) { const a = i / 20 * Math.PI * 2; pts.push({ x: k.x + Math.cos(a) * .15, y: k.y + Math.sin(a) * .15 }); }
        const e = pts[pts.length - 1], q = .15 + .04 + .33 + (1 - this.skill) * this.rng() * .16, a = Math.atan2(e.y - k.y, e.x - k.x); pts.push({ x: k.x + Math.cos(a) * q, y: k.y + Math.sin(a) * q });
        return this.line('needle', pts, .85, { dwell: .5, j: .6 });
      }
      case 'sever': return this.line('scalpel', [g.a, g.b], .4, { still: .4, dwell: .1 });
      case 'suture': {
        const i = g.us.findIndex((u) => !g.s.stitches.some((s) => s.u === u)); if (i < 0) return null;
        const p = stitchDot(g.s, g.us[i], -1), q = stitchDot(g.s, g.us[i], 1); if (op.fluid.at(p.x, p.y) > .8) return this.sweep();
        if (g.heart && (op.beatPh < .28 || op.beatPh > .5)) { this.wait = .01; return null; }
        return this.line('needle', [p, q], .8, { still: this.skill > .4 ? .3 : 0, dwell: .06 });
      }
      case 'inject': { const p = { x: g.x, y: g.y }, L = .04 + .55 * (g.want * (1 + (1 - this.skill) * .2) - g.dose); return this.line('syringe', [p, { x: p.x, y: p.y - L }], .26, { dwell: .5, j: .5 }); }
      case 'drain': return this.sweep();
      case 'seal': { const b = open(op, g)[0]; if (!b) return null; if (op.fluid.at(b.x, b.y) > .6) return this.line('suction', [{ x: b.x - .05, y: b.y }, { x: b.x + .05, y: b.y }], .25, { dwell: .2, j: .3 }); return this.stopBleeding(); }
      case 'trace': { let i = 0; while (i < g.pts.length - 1 && g.got[i] >= .6) i++; const pts = g.pts.slice(Math.max(0, i - 1)); if (pts.length < 2) return this.dab('cautery', pts[0].x, pts[0].y, .4); return this.line('cautery', pts, .3, { still: op.breath.canHold ? .3 : 0, dwell: .2, j: .6 }); }
      case 'scan': return { tool: 'probe', at: (t) => (t > 5 ? null : { x: g.o.x + this.sj, y: g.o.y + this.sj * .5 }), sj: (this.sj = this.j(1)) };
      case 'spot': return this.dab('fingers', g.x, g.y, .1);
      case 'massage': { const ph = ((op.t - g.t0) / g.beat) % 1; if (ph > .06 && ph < .93) return null; return this.dab('fingers', g.x || 0, g.y || 0, .08); }
      case 'press': return this.dab(op.def.tools.includes('gauze') ? 'gauze' : 'fingers', g.x, g.y, (g.time || 3) + .3, { j: .5 });
      case 'count': return op.gauzes[0] ? this.dab('forceps', op.gauzes[0].x, op.gauzes[0].y, .1) : null;
      default: return null;
    }
  }
}
/** Runs a whole operation headless. */
export function autoplay(op, opts = {}, limit = 420) {
  const bot = new Bot(op, opts); let was = false; const log = [];
  while (!op.over && op.t < limit) {
    const c = bot.step(1 / 60);
    if (c.choose != null) op.choose(c.choose);
    if (c.tool !== op.tool) op.setTool(c.tool);
    if (c.hold != null) op.hold(c.hold);
    if (c.down && !was) op.pointer('down', c.x, c.y); else if (c.down) op.pointer('move', c.x, c.y); else if (was) op.pointer('up', c.x, c.y);
    was = c.down; op.step(); if (opts.log) for (const e of op.events) if (!['cut', 'beat', 'sizzle', 'inhale', 'exhale', 'flow', 'ping', 'touch', 'lift', 'scrape'].includes(e.k)) log.push(`${op.t.toFixed(1)} ${e.k} ${e.kind || e.id || e.p?.id || e.p?.type || ''}`);
    op.events.length = 0;
  }
  return log;
}
/** Two beds: a bot at each table, crossing over when the other one calls. */
export function autoplayDuo(duo, opts = {}, limit = 420) {
  const st = duo.ops.map((op) => ({ bot: new Bot(op, opts), was: false })); let n = 0;
  while (!duo.over && n++ < limit * 60) {
    const i = duo.cur, op = duo.op, s = st[i], c = s.bot.step(1 / 60);
    if (!opts.stay && duo.other.st < 48 && op.st > 60 && op.mode === 'work' && !op.tip.down && duo.swap()) { s.was = false; continue; }
    if (c.choose != null) op.choose(c.choose); if (c.tool !== op.tool) op.setTool(c.tool); if (c.hold != null) op.hold(c.hold);
    if (c.down && !s.was) op.pointer('down', c.x, c.y); else if (c.down) op.pointer('move', c.x, c.y); else if (s.was) op.pointer('up', c.x, c.y);
    s.was = c.down; duo.step(); if (duo.cur !== i) s.was = false; duo.ops.forEach((o) => { o.events.length = 0; });
  }
  return duo.over;
}
