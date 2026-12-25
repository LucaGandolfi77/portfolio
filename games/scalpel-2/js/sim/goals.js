/* Every instrument has its own gesture. A goal owns the gesture while it is the
   current phase; suction, gauze, cautery and forceps-on-gauze always work.
   Positions given to these handlers are tissue-local: breath, swell and
   heartbeat are already subtracted, so a still hand drifts over moving tissue. */
import { clamp, dist, slitToLocal, slitToField, slitGape, slitPush, SLIT_N } from './geom.js';
import { track } from './debrief.js';

const GOOD_V = .5;            // ideal blade speed, units per second
export const BITE = .062;     // half length of the blade contact

const segD = (px, py, a, b) => {
  const vx = b.x - a.x, vy = b.y - a.y, l = vx * vx + vy * vy || 1e-6;
  const t = clamp(((px - a.x) * vx + (py - a.y) * vy) / l);
  return { d: dist(px, py, a.x + vx * t, a.y + vy * t), t };
};

/** Position of a stitch dot on the (moving, gaping) lip. */
export function stitchDot(slit, u, side) {
  const d = side * .1;
  return slitToField(slit, u, d + slitPush(d, slitGape(slit, u)));
}

export const goals = {
  /* Blade: slow bites deep, fast only marks. */
  cut: {
    tools: ['scalpel'],
    init(op, g) { g.s = op.slits[g.slit]; g.dev = 0; g.devN = 0; g.deep = 0; g.lift = 0; g.last = null; g.ramp = 0; g.off = 0; g.pathSpan = g.s.half - .02; },
    down(op, g) { g.ramp = 0; g.last = null; if (g.touched) g.lift++; g.touched = true; },
    hold(op, g, p, dt) {
      const l = slitToLocal(g.s, p.x, p.y), tol = .062 * op.lv.tol, e = Math.abs(l.d);
      g.ramp = Math.min(1, g.ramp + dt * 7);
      const v = g.last ? Math.hypot(l.u - g.last.u, l.d - g.last.d) / dt : GOOD_V;
      g.last = l; g.v = (g.v || v) * .8 + v * .2;
      if (Math.abs(l.u) > g.s.half + .03) return;
      track(op, g, Math.min(3, e / tol), dt);
      if (e > tol * 1.9) {
        g.off += dt * (1 + e * 4);
        if (g.off > .16) { g.off = -.35; op.hurt('graze', p.x, p.y, 2.5, { rate: .35 }); }
        return;
      }
      g.off = Math.max(0, g.off - dt * .3);
      g.dev += e / tol * dt; g.devN += dt;
      const rate = GOOD_V / (BITE * 1.55) * g.ramp;
      let bit = 0;
      for (let i = 0; i < SLIT_N; i++) {
        const u = (i / (SLIT_N - 1) * 2 - 1) * g.s.half, w = 1 - Math.abs(u - l.u) / BITE;
        if (w <= 0) continue;
        const was = g.s.depth[i];
        const next = was + rate * dt * Math.min(1, w * 1.6);
        g.s.depth[i] = next; bit += next - was;
        if (was < 2.6 && next >= 2.6) { g.deep++; if (g.deep % 3 === 1) op.hurt('deep', p.x, p.y, 3.5, { rate: .8 }); }
        if (was < .55 && next >= .55 && i % 4 === 2) op.ooze(p.x, p.y, g.s.blood ?? .22);
      }
      op.emit('cut', { v: g.v, bit });
    },
    progress(op, g) { let n = 0; for (const d of g.s.depth) n += d >= .6 ? 1 : 0; return n / SLIT_N; },
    done(op, g) { return !op.tip.down && goals.cut.progress(op, g) >= .97 || goals.cut.progress(op, g) === 1; },
    quality(op, g) { const e = g.devN ? g.dev / g.devN : 1; return clamp(1.10 - e * .62 - g.lift * .09 - g.deep * .05); },
    end(op, g) { for (let i = 0; i < SLIT_N; i++) g.s.depth[i] = Math.max(1, Math.min(2, g.s.depth[i])); },
  },

  /* Elastic: the tissue follows late, clicks into ratchet notches. */
  retract: {
    tools: ['retractor'],
    init(op, g) { g.s = op.slits[g.slit]; g.to = g.to || .85; g.from = g.s.open; g.yank = 0; g.start = null; g.notch = 0; },
    down(op, g, p) {
      const l = slitToLocal(g.s, p.x, p.y);
      g.start = Math.abs(l.u) < g.s.half && Math.abs(l.d) < .3 + g.s.open * g.s.max ? { ...p, open: g.s.open } : null;
      if (!g.start) op.emit('miss');
    },
    hold(op, g, p, dt) {
      if (!g.start) return;
      const pull = Math.max(0, dist(p.x, p.y, g.start.x, g.start.y) - .03);
      const want = Math.min(1, g.start.open + 1 - Math.exp(-pull / .38)), gap = want - g.s.open;
      g.tension = Math.max(0, gap); g.peak = Math.max(g.peak || 0, gap);
      if (gap > 0) g.s.open += Math.min(gap, dt * (.35 + gap * 1.7));
      if (gap > .52) { g.strain = (g.strain || 0) + dt; if (g.strain > .22) { g.strain = -.6; g.yank++; op.hurt('tear', ...xy(slitToField(g.s, op.rng.range(-.5, .5) * g.s.half, .02)), 3, { rate: .6 }); } }
      const n = Math.floor(g.s.open * 8); if (n > g.notch) { g.notch = n; op.emit('ratchet', { v: g.s.open }); }
    },
    up(op, g) { if (g.start) g.s.open = Math.max(g.from, Math.floor(g.s.open * 8 + .15) / 8); g.start = null; g.tension = 0; },
    progress(op, g) { return clamp((g.s.open - g.from) / (g.to - g.from)); },
    done(op, g) { return !op.tip.down && g.s.open >= g.to - .001; },
    quality(op, g) { return clamp(1.06 - g.yank * .28 - Math.max(0, (g.peak || 0) - .28) * .9); },
  },

  /* Forceps: close on it, follow its axis, never force the edges. */
  extract: {
    tools: ['forceps'],
    init(op, g) { g.scr = 0; g.yank = 0; g.slip = 0; g.o = null; },
    down(op, g, p) {
      let best = null, bd = .115 * op.lv.tol;
      for (const id of g.ids) { const o = op.objs[id]; if (o.gone || o.hidden) continue; const q = grip(o); const d = dist(p.x, p.y, q.x, q.y); if (d < bd) { bd = d; best = o; } }
      g.o = best;
      if (best) { g.start = { x: p.x, y: p.y, out: best.out }; g.side = 0; best.gripped = true; op.emit('grip', { id: best.id }); } else op.emit('miss');
    },
    hold(op, g, p, dt) {
      const o = g.o; if (!o) return;
      const ax = Math.cos(o.ang), ay = Math.sin(o.ang), dx = p.x - g.start.x, dy = p.y - g.start.y;
      const along = dx * ax + dy * ay, perp = -dx * ay + dy * ax, len = o.len;
      const want = clamp(g.start.out + along / len, 0, 1.05), gap = want - o.out;
      g.tension = Math.max(0, gap); g.side = perp;
      const drag = o.drag || 1; if (!o.free && o.out < .95) { g.devS = (g.devS || 0) + Math.abs(perp) / ((o.tol || .075) * op.lv.tol) * dt; g.devT = (g.devT || 0) + dt; track(op, g, Math.abs(perp), dt); }
      if (gap > 0) o.out += Math.min(gap, dt * (.22 + gap * 2.2) / drag);
      else o.out = Math.max(0, o.out + Math.max(gap, -dt * .8));
      o.lean = clamp(perp / .2, -1, 1);
      const tol = (o.tol || .075) * op.lv.tol;
      if (Math.abs(perp) > tol && o.out < .96) { g.scrape = (g.scrape || 0) + dt * Math.abs(perp) / tol; op.emit('scrape', { v: Math.abs(perp) / tol }); if (g.scrape > .32) { g.scrape = -.25; g.scr++; op.hurt('scrape', o.x, o.y, 2.6, { rate: .45 }); } }
      if (gap * len > (o.give || .3) && o.out < .9) { g.strain = (g.strain || 0) + dt; if (g.strain > .12) { g.strain = -.5; g.yank++; op.hurt('yank', o.x, o.y, 4, { rate: .9 }); if (o.fragile) op.fx(o.onYank); } }
      if (o.out >= 1 && !o.free) { o.free = true; o.lean = 0; op.emit('free', { id: o.id }); if (o.onFree) op.fx(o.onFree, o); }
      if (o.free && !o.park) { o.px = p.x; o.py = p.y; }
    },
    up(op, g) {
      const o = g.o; g.o = null; g.tension = 0; if (!o) return;
      o.gripped = false; o.lean = 0;
      if (o.free) { o.gone = true; if (o.park) { o.free = false; o.out = 1; op.emit('parked', { id: o.id }); } else op.emit('dish', { id: o.id, kind: o.kind }); }
      else { g.slip++; o.out *= .7; }
    },
    progress(op, g) { let n = 0; for (const id of g.ids) n += op.objs[id].gone ? 1 : Math.min(.9, op.objs[id].out); return n / g.ids.length; },
    done(op, g) { return g.ids.every((id) => op.objs[id].gone); },
    quality(op, g) { return clamp(1.10 - (g.devT ? g.devS / g.devT : 0) * .42 - g.scr * .14 - g.yank * .24 - g.slip * .06); },
  },

  /* Clamp: put it on the vessel, slide to close, stop on the right click. */
  clamp: {
    tools: ['clamp'],
    init(op, g) { g.miss = 0; g.crush = 0; g.c = null; },
    down(op, g, p) {
      let best = null, bd = .12 * op.lv.tol;
      for (const id of g.ids) { const c = op.clamps[id]; if (c.set) continue; const d = dist(p.x, p.y, c.x, c.y); if (d < bd) { bd = d; best = c; } }
      g.c = best; g.start = { x: p.x, y: p.y };
      if (best) { best.clicks = 0; best.on = true; op.emit('grip', {}); } else { g.miss++; op.emit('miss'); }
    },
    hold(op, g, p) {
      const c = g.c; if (!c) return;
      const n = Math.min(6, Math.floor(dist(p.x, p.y, g.start.x, g.start.y) / .085));
      if (n > c.clicks) { c.clicks = n; op.emit('click', { v: n }); if (n === 5) { g.crush++; op.hurt('crush', c.x, c.y, 5, null); } }
    },
    up(op, g) {
      const c = g.c; g.c = null; if (!c) return;
      if (c.clicks >= 3) { c.set = true; if (c.clicks === 4) g.tight = (g.tight || 0) + 1; op.emit('clamped', { id: c.id }); op.occlude(c.vessel); } else { c.on = false; c.clicks = 0; op.emit('slip'); }
    },
    progress(op, g) { return g.ids.filter((i) => op.clamps[i].set).length / g.ids.length; },
    done(op, g) { return g.ids.every((i) => op.clamps[i].set); },
    quality(op, g) { return clamp(1 - g.crush * .32 - (g.tight || 0) * .14 / g.ids.length - g.miss * .07); },
  },

  /* Ligature: circle the stump, then pull the thread to the right tension. */
  tie: {
    tools: ['needle'],
    init(op, g) { g.i = 0; g.snap = 0; g.loose = 0; g.wind = 0; g.looped = false; g.ten = 0; },
    down(op, g, p) { g.a = null; g.wind = 0; g.looped = false; g.rad = 0; g.path = []; g.start = p; },
    hold(op, g, p, dt) {
      const k = op.ties[g.ids[g.i]]; if (!k) return;
      const d = dist(p.x, p.y, k.x, k.y), a = Math.atan2(p.y - k.y, p.x - k.x);
      if (!g.looped) {
        g.path.push(p); if (g.path.length > 90) g.path.shift();
        if (d > .42) { g.wind *= Math.exp(-dt * 4); g.a = null; return; }
        if (d < .035) return;
        if (g.a != null) { let s = a - g.a; if (s > Math.PI) s -= 2 * Math.PI; if (s < -Math.PI) s += 2 * Math.PI; g.wind += s; }
        g.a = a;
        if (Math.abs(g.wind) > 5.6) { g.looped = true; g.base = d; g.ten = 0; k.loop = 1; op.emit('loop'); }
      } else {
        const want = clamp((d - g.base - .04) / .5, 0, 1.2);
        g.ten += (want - g.ten) * Math.min(1, dt * 9); k.ten = g.ten;
        if (g.ten > .93) { g.snap++; g.looped = false; g.wind = 0; g.a = null; k.loop = 0; k.ten = 0; op.hurt('snap', k.x, k.y, 1.5, null); }
      }
    },
    up(op, g) {
      const k = op.ties[g.ids[g.i]]; if (!k) return;
      if (g.looped) {
        if (g.ten >= .42) { g.toff = (g.toff || 0) + Math.abs(g.ten - .62); g.tsum = (g.tsum || 0) + g.ten - .62; k.done = true; k.loop = 1; k.ten = 1; g.i++; op.emit('tied', { id: k.id }); if (k.vessel) op.occlude(k.vessel); } else { g.loose++; k.loop = 0; op.emit('slip'); }
      }
      g.looped = false; g.wind = 0; g.ten = 0;
    },
    progress(op, g) { return (g.i + (g.looped ? .6 : Math.min(.5, Math.abs(g.wind) / 12))) / g.ids.length; },
    done(op, g) { return g.i >= g.ids.length; },
    quality(op, g) { return clamp(1.04 - (g.toff || 0) / g.ids.length * 1.1 - g.snap * .22 - g.loose * .09); },
  },

  /* One clean pass across a structure: between two ties. */
  sever: {
    tools: ['scalpel'],
    init(op, g) { g.k = 0; g.err = 0; const a = Math.atan2(g.b.y - g.a.y, g.b.x - g.a.x); g.ang = a; g.seen = new Set(); },
    down(op, g) { g.off = 0; },
    hold(op, g, p, dt) {
      const q = segD(p.x, p.y, g.a, g.b), tol = (g.tol || .06) * op.lv.tol;
      if (q.d < tol) { g.seen.add(Math.round(q.t * 8)); g.k = g.seen.size / 9; op.emit('cut', { v: .5, bit: .1 }); }
      else if (q.d > tol * 2.2) { g.off += dt; if (g.off > .22) { g.off = -.3; g.err++; op.hurt('nick', p.x, p.y, 4, { rate: 1 }); } }
    },
    progress(op, g) { return g.k; },
    done(op, g) { return g.k >= .99; },
    quality(op, g) { return clamp(1 - g.err * .25); },
  },

  /* Needle and thread: in on one lip, out on the other, with a steady cadence. */
  suture: {
    tools: ['needle'],
    init(op, g) {
      g.s = op.slits[g.slit]; g.n = g.n || 5; g.s.need = g.n; g.s.stitches = []; g.s.open = g.gape ?? .3; g.err = 0; g.bad = 0; g.times = []; g.cur = null;
      g.us = Array.from({ length: g.n }, (_, i) => ((i + .5) / g.n * 2 - 1) * g.s.half * .9);
    },
    next(g) { return g.us.findIndex((u) => !g.s.stitches.some((s) => s.u === u)); },
    down(op, g, p) {
      g.cur = null; let bd = .11 * op.lv.tol;
      g.us.forEach((u, i) => { if (g.s.stitches.some((s) => s.u === u)) return; for (const side of [-1, 1]) { const q = stitchDot(g.s, u, side), d = dist(p.x, p.y, q.x, q.y); if (d < bd) { bd = d; g.cur = { i, side, e: d, t: op.t, q }; } } });
      if (g.cur && op.fluid.at(p.x, p.y) > .9) { g.cur = null; op.note('wet'); }
      if (g.cur && g.heart && op.beatPh < .24) { op.emit('slip'); op.note('onBeat'); g.bad++; g.onBeat = (g.onBeat || 0) + 1; g.cur = null; return; }
      if (g.cur) op.emit('pierce', {}); else { g.bad++; op.emit('miss'); }
    },
    hold(op, g, p) { if (g.cur) { g.cur.x = p.x; g.cur.y = p.y; } },
    up(op, g, p) {
      const c = g.cur; g.cur = null; if (!c) return;
      const u = g.us[c.i], q = stitchDot(g.s, u, -c.side), d = dist(p.x, p.y, q.x, q.y), tol = .105 * op.lv.tol;
      if (d > tol) { g.bad++; op.emit('slip'); if (d > tol * 2.2) op.hurt('prick', p.x, p.y, 1.2, { rate: .25 }); return; }
      g.err += (c.e + d) / (tol * 2); track(op, g, d, 1);
      const last = g.times[g.times.length - 1]; g.times.push(op.t);
      let steady = false;
      if (g.times.length > 2) { const a = last - g.times[g.times.length - 3], b = op.t - last; steady = Math.abs(a - b) < .35 * Math.max(a, b); if (steady) g.steady = (g.steady || 0) + 1; }
      g.s.stitches.push({ u, pull: 0, side: c.side, e: (c.e + d) / 2, slant: (p.x - q.x + p.y - q.y) * .5 });
      op.emit('stitch', { n: g.s.stitches.length, steady });
    },
    progress(op, g) { return g.s.stitches.length / g.n; },
    done(op, g) { return g.s.stitches.length >= g.n && g.s.stitches.every((s) => s.pull > .97); },
    quality(op, g) { return clamp(1.04 - g.err / g.n * .62 - g.bad * .06 + (g.steady || 0) * .03); },
  },

  /* Syringe: find the point, press the plunger evenly, stop at the mark. */
  inject: {
    tools: ['syringe'],
    init(op, g) { g.dose = 0; g.sting = 0; g.miss = 0; g.on = false; g.want = g.want || 1; },
    down(op, g, p) { g.on = dist(p.x, p.y, g.x, g.y) < .13 * op.lv.tol; g.y0 = p; g.from = g.dose; if (!g.on) { g.miss++; op.emit('miss'); } else op.emit('pierce', {}); },
    hold(op, g, p, dt) {
      if (!g.on) return;
      const want = g.from + Math.max(0, dist(p.x, p.y, g.y0.x, g.y0.y) - .04) / .55, gap = want - g.dose;
      if (gap > 0) { const q = Math.min(gap, dt * (.25 + gap * 1.6)); g.dose += q; op.emit('flow', { v: g.dose }); if (g.floods) op.flood(g.x, g.y, q * g.floods); }
      if (gap > .45) { g.strain = (g.strain || 0) + dt; if (g.strain > .2) { g.strain = -.6; g.sting++; op.hurt('sting', g.x, g.y, 1.5, null); } }
    },
    up(op, g) { g.on = false; },
    progress(op, g) { return clamp(g.dose / g.want); },
    done(op, g) { return !op.tip.down && g.dose >= g.want * .9; },
    quality(op, g) { return clamp(1.1 - Math.max(0, g.dose - g.want * 1.12) * 1.6 - g.sting * .15 - g.miss * .05); },
  },

  /* Suction until the field is clear. */
  drain: {
    tools: ['suction'],
    init(op, g) { g.to = g.to ?? .05; g.top = Math.max(op.fluid.total, .1); g.q0 = op.stuck; },
    progress(op, g) { g.top = Math.max(g.top, op.fluid.total); return clamp(1 - (op.fluid.total - g.to) / (g.top - g.to)); },
    done(op, g) { return op.fluid.total <= g.to; },
    end(op) { op.fluid.wash(.25); },
    quality(op, g) { return clamp(1 - (op.stuck - g.q0) * .2); },
  },

  /* Every listed (or every open) bleeder has to stop. */
  seal: {
    tools: ['cautery'],
    init(op, g) { g.hq0 = op.heatN || 0; g.hs0 = op.heatS || 0; g.hd0 = op.heatD || 0; g.b0 = op.count.burn; g.n0 = Math.max(1, open(op, g).length); },
    progress(op, g) { return clamp(1 - open(op, g).length / g.n0); },
    done(op, g) { return open(op, g).length === 0; },
    quality(op, g) { const n = (op.heatN || 0) - g.hq0; return clamp(1.04 - (n ? ((op.heatS || 0) - g.hs0) / n : 0) * 1.1 - (op.count.burn - g.b0) * .18); },
  },

  /* Hot blade along a line, with a nerve on one side. */
  trace: {
    tools: ['cautery'],
    init(op, g) { g.got = new Float32Array(g.pts.length); g.dev = 0; g.devN = 0; g.nerveHit = 0; g.pathLen = 0; },
    hold(op, g, p, dt) {
      let bd = 9, bi = 0;
      for (let i = 0; i < g.pts.length; i++) { const q = g.pts[i], d = dist(p.x, p.y, q.x, q.y); if (d < bd) { bd = d; bi = i; } }
      const tol = .07 * op.lv.tol; track(op, g, Math.min(3, bd / tol), dt);
      let nd = 9; for (const q of op.nerve || []) nd = Math.min(nd, dist(p.x, p.y, q.x, q.y));
      op.near = nd;
      if (nd < .05) { g.nt = (g.nt || 0) + dt; if (g.nt > .18) { g.nt = -.7; g.nerveHit++; op.hurt('nerve', p.x, p.y, 6, null); } }
      if (bd < tol) {
        g.dev += bd / tol * dt; g.devN += dt;
        for (let i = Math.max(0, bi - 1); i <= Math.min(g.pts.length - 1, bi + 1); i++) { const was = g.got[i]; g.got[i] = Math.min(1, was + dt * 5.2); }
        op.emit('sizzle', { v: .6 });
      } else if (bd > tol * 2) { g.off = (g.off || 0) + dt; if (g.off > .3) { g.off = -.3; op.hurt('burn', p.x, p.y, 2.5, null); } }
    },
    up(op) { op.near = 9; },
    progress(op, g) { let n = 0; for (const v of g.got) n += v >= .6 ? 1 : 0; return n / g.got.length; },
    done(op, g) { return goals.trace.progress(op, g) >= .97; },
    quality(op, g) { return clamp(1.1 - (g.devN ? g.dev / g.devN : 1) * .6 - g.nerveHit * .25); },
  },

  /* Probe: keep the beam on something you can only see through it. */
  scan: {
    tools: ['probe'],
    init(op, g) { g.k = 0; g.o = op.objs[g.obj]; g.lost = 0; },
    hold(op, g, p, dt) {
      const d = dist(p.x, p.y, g.o.x, g.o.y), r = .14 * op.lv.tol; op.beam = { x: p.x, y: p.y };
      op.emit('ping', { v: clamp(1 - d / .9) });
      if (d < r) g.k = Math.min(1, g.k + dt / (g.time || 1.4)); else { if (g.k > .3 && !g.was) g.lost++; g.k = Math.max(0, g.k - dt * .35); }
      g.was = d >= r;
    },
    up(op) { op.beam = null; },
    progress(op, g) { return g.k; },
    done(op, g) { return g.k >= 1; },
    quality(op, g) { return clamp(1 - g.lost * .1); },
  },

  /* Fingers: touch the place you believe is the right one. */
  spot: {
    tools: ['fingers'],
    init(op, g) { g.wrong = 0; g.hit = false; },
    down(op, g, p) {
      if (dist(p.x, p.y, g.x, g.y) < .16 * op.lv.tol) { g.hit = true; op.emit('found'); } else { g.wrong++; op.emit('miss'); op.note('notHere'); }
    },
    progress(op, g) { return g.hit ? 1 : 0; },
    done(op, g) { return g.hit; },
    quality(op, g) { return clamp(1 - g.wrong * .15); },
  },

  /* Hands: press with the beat. */
  massage: {
    tools: ['fingers'],
    init(op, g) { g.ok = 0; g.n = g.n || 10; g.bad = 0; g.t0 = op.t; g.beat = g.beat || .6; g.press = 0; },
    down(op, g) {
      const ph = ((op.t - g.t0) / g.beat) % 1, e = Math.min(ph, 1 - ph) * g.beat;
      g.press = 1;
      if (e < .15 * op.lv.tol) { g.ok++; op.emit('press', { good: true, n: g.ok }); } else { g.bad++; g.ok = Math.max(0, g.ok - .5); op.emit('press', { good: false }); }
    },
    always(op, g, dt) { g.press = Math.max(0, g.press - dt * 4); },
    progress(op, g) { return clamp(g.ok / g.n); },
    done(op, g) { return g.ok >= g.n; },
    quality(op, g) { return clamp(1 - g.bad * .06); },
  },

  /* Steady palm: press and keep still, through a breath. */
  press: {
    tools: ['gauze', 'fingers'],
    init(op, g) { g.k = 0; g.slip = 0; g.r = g.r || .16; },
    down(op, g, p) { g.on = dist(p.x, p.y, g.x, g.y) < .2 * op.lv.tol; if (!g.on) op.emit('miss'); },
    hold(op, g, p, dt) {
      if (!g.on) return; const d = dist(p.x, p.y, g.x, g.y);
      if (d < g.r * op.lv.tol) g.k = Math.min(1, g.k + dt / (g.time || 3)); else { g.k = Math.max(0, g.k - dt * .5); if (!g.was) g.slip++; }
      g.was = d >= g.r * op.lv.tol;
    },
    up(op, g) { g.on = false; if (g.k < 1) g.k *= .6; },
    progress(op, g) { return g.k; },
    done(op, g) { return g.k >= 1; },
    quality(op, g) { return clamp(1 - g.slip * .1); },
  },

  /* Before closing: nothing may stay inside. */
  count: {
    tools: ['forceps', 'gauze'],
    init() {},
    progress(op) { return op.gauzes.length ? 0 : 1; },
    done(op) { return op.gauzes.length === 0; },
    quality() { return 1; },
  },

  /* A pause the story needs. */
  wait: {
    tools: [], init(op, g) { g.k = 0; },
    always(op, g, dt) { g.k += dt / (g.time || 2); },
    progress(op, g) { return clamp(g.k); }, done(op, g) { return g.k >= 1; }, quality() { return 1; }, free: true,
  },
};

const xy = (p) => [p.x, p.y];
/** Where the forceps have to close: the outer end of the object. */
export function grip(o) {
  if (o.gx != null) return { x: o.x + o.gx + Math.cos(o.ang) * o.out * o.len, y: o.y + o.gy + Math.sin(o.ang) * o.out * o.len };
  const k = (o.show || .4) * o.len * .5 + o.out * o.len; return { x: o.x + Math.cos(o.ang) * k, y: o.y + Math.sin(o.ang) * k }; }
export function open(op, g) { return op.bleeders.filter((b) => !b.sealed && !b.dry && (!g.ids || g.ids.includes(b.id)) && (g.ids || !b.vessel)); }
