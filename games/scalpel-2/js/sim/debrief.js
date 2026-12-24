/* After the last stitch: where the points went, and why. Every quality formula in goals.js has a
   matching list of causes here, so the advice is about what the hand did, not about the phase. */

/** How much a gesture counts: the ones that need a hand weigh more than the ones that need patience. */
const LIGHT = { retract: .4, press: .5, spot: .5, scan: .4, seal: .6, sever: .5, massage: .6, drain: .15, count: .15 };
export const weight = (type) => LIGHT[type] ?? 1;

/** Deviation is remembered apart for a moving and for a resting chest. */
export function track(op, g, e, dt) {
  const k = op.breath.still ? 'rest' : 'move', d = g.dv ||= { rest: 0, restT: 0, move: 0, moveT: 0 };
  d[k] += e * dt; d[`${k}T`] += dt;
}
function byBreath(g) {
  const d = g.dv; if (!d || !d.moveT) return false;
  return d.restT < .15 * (d.moveT + d.restT) || d.move / d.moveT > 1.35 * (d.rest / d.restT);
}
const off = (g, code) => (byBreath(g) ? `${code}Breath` : code);

const WHY = {
  cut: (op, g) => ({ [off(g, 'cut')]: (g.devN ? g.dev / g.devN : 1) * .62, lift: g.lift * .09, deep: g.deep * .05 }),
  retract: (op, g) => ({ tear: g.yank * .28 + Math.max(0, (g.peak || 0) - .28) * .9 }),
  extract: (op, g) => ({ [off(g, 'axis')]: (g.devT ? g.devS / g.devT : 0) * .42 + g.scr * .14, yank: g.yank * .24, dropped: g.slip * .06 }),
  clamp: (op, g) => ({ crush: g.crush * .32, tight: (g.tight || 0) * .14 / g.ids.length, missed: g.miss * .07 }),
  tie: (op, g) => ({ [(g.tsum || 0) > 0 ? 'tieTight' : 'loose']: (g.toff || 0) / g.ids.length * 1.1, snap: g.snap * .22, loose2: g.loose * .09 }),
  sever: (op, g) => ({ strayed: g.err * .25 }),
  suture: (op, g) => ({ [off(g, 'stitch')]: g.err / g.n * .62, badStitch: (g.bad - (g.onBeat || 0)) * .06, onBeat: (g.onBeat || 0) * .06 }),
  inject: (op, g) => ({ overdose: Math.max(0, g.dose - g.want * 1.12) * 1.6, sting: g.sting * .15, missed: g.miss * .05 }),
  drain: (op, g) => ({ dry: (op.stuck - g.q0) * .2 }),
  seal: (op, g) => ({ [(op.heatD || 0) - (g.hd0 || 0) > 0 ? 'heatHigh' : 'heatLow']: ((op.heatS || 0) - g.hs0) / Math.max(1, (op.heatN || 0) - g.hq0) * 1.1, burn: (op.count.burn - g.b0) * .18 }),
  trace: (op, g) => ({ [off(g, 'trace')]: (g.devN ? g.dev / g.devN : 1) * .6, nerve: g.nerveHit * .25 }),
  scan: (op, g) => ({ lostBeam: g.lost * .1 }),
  spot: (op, g) => ({ wrongSpot: g.wrong * .15 }),
  massage: (op, g) => ({ offBeat: g.bad * .06 }),
  press: (op, g) => ({ slipped: g.slip * .1 }),
};
const HURT = { graze: 'cut', deep: 'deep', tear: 'tear', scrape: 'axis', yank: 'yank', crush: 'crush', snap: 'snap', nick: 'nick', prick: 'badStitch', sting: 'sting', nerve: 'nerve', burn: 'burn' };
const SHAKES = new Set(['tear', 'yank', 'snap', 'sting']);
const SAME = { loose2: 'loose' };

/** Causes of one finished phase, as shares of the quality it lost. */
export function why(op, g, q) {
  const w = WHY[g.type]?.(op, g), loss = 1 - q; if (!w || loss < .02) return null;
  const sum = Object.values(w).reduce((a, b) => a + Math.max(0, b), 0); if (sum <= 0) return null;
  const out = {}; for (const [k, v] of Object.entries(w)) if (v > 0) { const c = SAME[k] || k; out[c] = (out[c] || 0) + v / sum * loss; } return out;
}

/** Points lost by cause over the whole operation, largest first. The sum is what is missing from 100. */
export function costs(op, r) {
  const by = {}, add = (code, pts, id) => { if (!(pts > 0)) return; const c = by[code] ||= { code, pts: 0, top: 0, id: null }; c.pts += pts; if (id && pts > c.top) { c.top = pts; c.id = id; } };
  const W = op.qs.reduce((a, q) => a + weight(q.type), 0) || 1;
  for (const q of op.qs) for (const [c, v] of Object.entries(q.why || {})) add(c, v * weight(q.type) / W * 50, q.id);
  for (const s of op.slips) { let c = HURT[s.kind]; if (!c) continue; if (by[`${c}Breath`] && !by[c]) c = `${c}Breath`; add(c, .7 + (SHAKES.has(s.kind) ? 1.4 : 0), s.id); }
  add('held', Math.max(0, op.breath.total * .0085 - .02) * 20); add('air', Math.max(0, 90 - op.breath.low) * .4); add('crisis', op.crises * 5);
  add('gauze', op.gauzes.length * 2.4); add('wrongTool', op.count.wrong * .6); add('choice', Math.max(0, 100 - op.order - 20 * op.gauzes.length) * .12);
  add('slow', (100 - r.pace) * .08); add('blood', (100 - r.life) * .10);
  return share(Object.values(by), 100 - r.total);
}
/** Clamping makes the parts add up to more than was lost: scale them back to the real score. */
export function share(list, lost) {
  const sum = list.reduce((a, c) => a + c.pts, 0), k = sum > 0 ? lost / sum : 0;
  return list.map((c) => ({ code: c.code, id: c.id, pts: +(c.pts * k).toFixed(1) })).filter((c) => c.pts > 0).sort((a, b) => b.pts - a.pts);
}
/** What the player is told: at most two things, and only if they were worth something. */
export const lessons = (list, n = 2, min = 1.5) => (list || []).filter((c) => c.code !== 'choice' && c.pts >= min).slice(0, n);
