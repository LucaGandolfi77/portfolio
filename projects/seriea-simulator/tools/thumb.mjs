// A simulated thumb: human delay, finger noise, the real gesture code and the
// real slow motion, compared with handing everything to the assistant.
// node tools/thumb.mjs [matches] [level]
import { Moment, DT, GOAL_Y } from '../js/engine/moment.js';
import { Policy } from '../js/engine/policy.js';
import { Rng } from '../js/engine/rng.js';
import { Match } from '../js/engine/match.js';
import { makeSquad, pickEleven, resetNames } from '../js/engine/people.js';
import { club } from '../js/data/clubs.js';
import { LEVELS, ASSISTANT } from '../js/engine/levels.js';
import { readAttack, readTap, readRun, readDefTap, readDive, chooseDefender, source, GAIN } from '../js/engine/gesture.js';
const N = +process.argv[2] || 60, only = process.argv[3], W = 390, H = 844, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function view(P, L, fov) { // a pinhole camera in world space (x, up, -y)
  const n = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], f = n([L[0] - P[0], L[1] - P[1], L[2] - P[2]]), r = n(X(f, [0, 1, 0])), u = X(r, f), t = Math.tan((fov * Math.PI) / 360), k = H / 2 / t;
  const ray = (px, py) => { const a = (px - W / 2) / k, b = (H / 2 - py) / k; return [0, 1, 2].map((i) => f[i] + r[i] * a + u[i] * b); };
  return { toScreen: (x, z, y) => { const d = [x - P[0], z - P[1], -y - P[2]], q = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], w = Math.max(0.1, q); return { x: W / 2 + ((d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / w) * k, y: H / 2 - ((d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / w) * k, on: q > 0 }; },
    toPitch: (px, py) => { const d = ray(px, py); if (d[1] > -0.004) return { x: P[0] + d[0] * 200, y: 90 }; const s = -P[1] / d[1]; return { x: P[0] + d[0] * s, y: -(P[2] + d[2] * s) }; }, toGoal: (px, py) => { const d = ray(px, py), s = (-52.5 - P[2]) / d[2]; return { x: P[0] + d[0] * s, z: P[1] + d[1] * s }; } };
}
const mix = (a, b, e) => a.map((v, i) => v + (b[i] - v) * e), wing = (b, far, F, D) => { const w = clamp((Math.abs(b.x) - 13) / 11, 0, 1) * clamp((F - far) / D, 0, 1); return w * w * (3 - 2 * w); };
// The two portrait cameras of render/stage.js, along the cross near the goal line.
export function attackView(b, lift) { const far = clamp(52.5 - b.y, 0, 62), a = clamp(Math.atan2(-b.x, Math.max(4, 52.5 - b.y)), -1.12, 1.12) * 0.94, sx = Math.sin(a), sz = -Math.cos(a), back = 10.5 + lift * 6 + clamp(far - 26, 0, 30) * 0.1, h = 13.5 + lift * 7 + clamp(far - 24, 0, 40) * 0.08, ah = clamp(far * 0.36, 5, 17) + lift * 2, e = wing(b, far, 20, 12), l = Math.hypot(b.x, b.y - 44) || 1, ux = -b.x / l, uy = (44 - b.y) / l, B = 12 + lift * 5, A = 10.5 + lift * 2;
  return view(mix([b.x - sx * back, h, -b.y - sz * back], [b.x - ux * B, 14 + lift * 5, -(b.y - uy * B)], e), mix([b.x + sx * ah, 0, -b.y + sz * ah], [b.x + ux * A, 0, -(b.y + uy * A)], e), 62); }
function defendView(b, s, lift) { const x = s ? (b.x + clamp(s.x, b.x - 14, b.x + 14)) / 2 : b.x, far = clamp(52.5 - b.y, 0, 62), a = clamp(Math.atan2(-x, Math.max(6, 52.5 - b.y)), -1, 1) * 0.85, sx = Math.sin(a), sz = -Math.cos(a), D = Math.min(19, far + 10) + lift * 5, e = wing(b, far, 24, 13), l = Math.hypot(b.x, b.y - 45) || 1, ux = -b.x / l, uy = (45 - b.y) / l, C = 13 + lift * 4;
  return view(mix([x + sx * D, 13.5 + lift * 5, -b.y + sz * D], [ux * C, 16.5 + lift * 4, -(45 + uy * C)], e), mix([x + sx * 5.5, 0, -b.y + sz * 5.5], [b.x * 0.34, 0, -(45 + (b.y - 45) * 0.34)], e), 60); }
const HAND = { sharp: { see: 0.95, wait: 0.35, px: 6, dive: 0.45 }, average: { see: 0.8, wait: 0.55, px: 10, dive: 0.8 }, clumsy: { see: 0.45, wait: 0.9, px: 20, dive: 1.4 } };

export function playMoment(n, me, hand, lv, rng, tally) {
  const m = new Moment(n.spec), att = n.side === me, H0 = HAND[hand], h = { ...H0 }; if (!H0) { const p = new Policy(new Rng(n.spec.seed ^ 1), att ? ASSISTANT.vision : lv.vision); let g = 0; while (!m.done && g++ < 1500) { p.attack(m); m.step(); } return m.done; }
  m.manual = !att; const foe = att ? null : new Policy(new Rng(n.spec.seed ^ 1), lv.vision), eye = new Policy(rng, h.see); let think = lv.think, spent = false, settle = lv.settle + 0.5, clock = 0, acc = 0, idle = h.wait * rng.range(0.7, 1.4), g = null, sel = null, last = null, real = 0, acts = 0, shotSeen = 0; const RT = 1 / 30;
  while (!m.done && real < 90) {
    real += RT; const shot = m.ball.flight?.type === 'shot'; let ts = lv.live; const free = att && m.setPiece && !m.touches && !m.carrier?.wind;
    if (free) ts = 0; else if (!att && shot) ts = m.dive?.by === 'order' ? 0.85 : lv.dive; else if (g && !spent) { ts = lv.slow; think -= RT; if (think <= 0) spent = true; } else if (!g) { spent = false; if (att && m.carrier?.side === 0 && settle > 0) { settle -= RT; ts = Math.max(lv.slow * 2.2, 0.3); } }
    acc += RT * ts; while (acc >= DT && !m.done) { acc -= DT; foe?.attack(m); m.step(); } if (m.done) break; if (m.carrier !== last) { last = m.carrier; settle = lv.settle; if (g && att) { g = null; idle = h.wait * 0.5; } else idle = Math.min(idle, h.wait) + rng.range(0, 0.2); }
    // the thumb
    if (g) { g.t += RT; const k = Math.min(1, g.t / g.T); g.x = 195 + g.dx * k + g.n[0] * k; g.y = 690 + g.dy * k + g.n[1] * k; g.path.push([g.x, g.y]); if (k >= 1) { const v = att ? attackView(m.ball, 0.55) : defendView(m.ball, sel, 0.55); let c = null; if (g.kind === 'dive') c = readDive(m, g); else if (att) { if (g.to2 && m.carrier) { const p = m.players.find((q) => q.id === g.to2), T = Math.hypot(p.x - m.ball.x, p.y - m.ball.y) / 15 + 0.13, a = v.toScreen(m.ball.x, 0.1, m.ball.y), b = v.toScreen(p.x + p.vx * T, 0.1, Math.min(49, p.y + p.vy * T + (g.ahead ? 4 : 0))); g.x = 195 + (b.x - a.x) / GAIN + g.n[0]; g.y = 690 + (b.y - a.y) / GAIN + g.n[1]; const r = readAttack(m, { ...g, path: g.path }, v, { snap: lv.snap }); if (r && r.kind === 'pass' && r.sure < 0.45 && !g.again && rng.chance(h.see)) { g = null; idle = 0.12; continue; } } // the line turned red: think again
         const s = { ...g, path: g.path }; if (g.goal) { s.goal = null; s.x = 195 + g.to[0]; s.y = 690 + g.to[1]; const q = readAttack(m, s, v, { snap: lv.snap }); if (q?.lens) { const room = clamp(3.55 - q.spread * h.see, 1.2, 3.1) / 0.027; g.fine[0] = clamp(g.fine[0], -room, room); } /* the lens shows the ring: keep it inside the post */ s.x += g.fine[0]; s.y += g.fine[1]; } c = readAttack(m, s, v, { snap: lv.snap })?.cmd; } else c = readRun(m, sel, g, v)?.cmd; if (c && m.act(c)) { acts++; if (c.type === 'run') sel.hold = true; } g = null; idle = h.wait * rng.range(0.8, 1.5); } continue; }
    idle -= RT;
    if (att) { if (idle > 0 || !m.carrier || m.carrier.side) continue; const v = attackView(m.ball, 0.55), noise = 0.012 + (1 - h.see) * 0.1; let o = null, bv = -1; for (const q of eye.options(m)) { const w = q.v * (1 + rng.gauss((1 - h.see) * 0.55)) + rng.gauss(noise * 0.35); if (w > bv) { bv = w; o = q; } } if (!o) continue; const a = v.toScreen(m.ball.x, 0.1, m.ball.y), c = o.cmd, isShot = c.type === 'shot', x = isShot ? Math.sign(c.x) * rng.range(1.9, 3.1) : c.x, z = rng.range(0.3, 1.6), b = isShot ? v.toScreen(0, 0.9, GOAL_Y) : v.toScreen(c.x, 0.1, c.y); g = { x0: 195, y0: 690, x: 195, y: 690, path: [[195, 690]], t: 0, T: rng.range(0.35, 0.7) + (isShot ? 0.35 : 0), dx: (b.x - a.x) / GAIN, dy: (b.y - a.y) / GAIN, n: [rng.gauss(h.px), rng.gauss(h.px)], goal: null, to2: o.to, ahead: o.to ? c.y - m.players.find((p) => p.id === o.to).y > 3.5 : false }; if (isShot) { g.goal = true; g.to = [g.dx, g.dy]; g.fine = [x / 0.027 + rng.gauss(h.px * 1.4), -(z - 0.9) / 0.019 + rng.gauss(h.px * 1.4)]; } continue; }
    if (shot) { shotSeen += RT; if (!m.dive && shotSeen > h.wait * 0.75) { const f = m.ball.flight, k = m.keeper(1), x = f.tx * 0.92 + rng.gauss(h.dive), z = f.tz + rng.gauss(h.dive * 0.6); g = { kind: 'dive', x0: 195, y0: 690, x: 195, y: 690, path: [[195, 690]], t: 0, T: 0.16, dx: -(x - k.x) / 0.034, dy: -(z - 0.75) / 0.022, n: [0, 0] }; shotSeen = -99; } continue; } shotSeen = 0;
    sel = chooseDefender(m, sel); const c = m.carrier; if (!sel || !c) continue; const v = defendView(m.ball, sel, 0), d = Math.hypot(sel.x - c.x, sel.y - c.y);
    if (d < 1.9 && sel.y > c.y - 0.4) { sel.hold = true; if (m.exposed(c) && rng.chance(RT / (h.wait * 0.45))) { const q = v.toScreen(c.x, 0.9, c.y), k = readDefTap(m, sel, q.x, q.y, v); if (k && m.act(k)) { acts++; idle = h.wait; } } } else if (idle <= 0) { const q = v.toScreen(c.x, 0.9, c.y), k = readDefTap(m, sel, q.x + rng.gauss(h.px), q.y + rng.gauss(h.px), v); if (k && m.act(k)) { acts++; sel.hold = true; } idle = h.wait * 1.6; }
  }
  while (!m.done) { m.step(); } if (tally) { tally.real += real; tally.acts += acts; tally.n++; } return m.done;
}
export function table(n, level) {
  const lv = LEVELS[level]; for (const [a, d] of [['vice', 'vice'], ['clumsy', 'clumsy'], ['average', 'vice'], ['vice', 'average'], ['average', 'average'], ['sharp', 'sharp']]) {
    const r = { f: 0, c: 0, w: 0, d: 0, a: 0 }, T = { real: 0, acts: 0, n: 0 }; for (let i = 0; i < n; i++) {
      resetNames(); const rng = new Rng(900 + i * 7), me = i % 2, sd = (id, o) => { const c = club(id), s = makeSquad(rng, id, 58); return { club: id, squad: s, shape: c.shape, plan: c.plan, lineup: pickEleven(s, c.shape), ...o }; }, X = sd('borgorivo', ASSISTANT), Y = sd('roccabruma', { vision: lv.vision, brain: lv.brain }), M = new Match({ seed: 900 + i * 7, home: me ? Y : X, away: me ? X : Y, human: me }), hr = new Rng(i + 5);
      for (let g = 0; g < 500; g++) { const q = M.next(); if (q.type === 'end') break; if (q.type === 'half') { M.coach(1 - me); continue; } if (q.type !== 'moment') continue; r.a += q.side === me; M.resolve(playMoment(q, me, q.side === me ? a : d, lv, hr, T)); }
      const s = M.score[me], o = M.score[1 - me]; r.f += s; r.c += o; r.w += s > o; r.d += s === o; }
    console.log(level.padEnd(12), `attacco ${a}`.padEnd(17), `difesa ${d}`.padEnd(16), 'gol', (r.f / n).toFixed(2), 'per attacco', (r.f / r.a * 100).toFixed(1) + '%', 'subiti', (r.c / n).toFixed(2), 'V/N/P', [r.w, r.d, n - r.w - r.d].map((v) => Math.round((v / n) * 100)).join('/'), T.n ? `azione ${(T.real / T.n).toFixed(1)} s, ${(T.acts / T.n).toFixed(1)} gesti` : ''); }
}
if (process.argv[1]?.endsWith('thumb.mjs')) for (const l of only ? [only] : Object.keys(LEVELS)) table(N, l);
