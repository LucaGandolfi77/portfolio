// From a thumb on glass to a command, with no DOM and no renderer: the view
// passes two projections and the finger's path, so this can be tested in Node.
import { passChance } from './policy.js';
import { GOAL_Y, GOAL_W, GOAL_H } from './moment.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const GAIN = 1.75; // the line runs ahead of the thumb, which can stay low on the screen
const FINE = { x: 0.027, z: 0.019 }; // metres per pixel once the goal is being aimed at

/** Where the next touch will happen: at the carrier's feet, or where the pass is going. */
export function source(m) {
  const c = m.carrier;
  if (c) return c.side === 0 ? { x: m.ball.x, y: m.ball.y, p: c } : null;
  const f = m.ball.flight;
  if (f?.type !== 'pass' || f.side !== 0) return null;
  let best = null, bd = 1e9;
  for (const p of m.players) { if (p.side || p === f.by || p.slot === 'GK') continue; const d = Math.hypot(p.x - f.tx, p.y - f.ty); if (d < bd) { bd = d; best = p; } }
  return best && bd < 12 ? { x: f.tx, y: f.ty, p: best, early: true } : null;
}
/** Signed bow of the drawn path as a share of its length. Positive bends to the right of travel. */
export function bow(path) {
  if (path.length < 4) return 0;
  const [ax, ay] = path[0], [bx, by] = path[path.length - 1], L = Math.hypot(bx - ax, by - ay); if (L < 30) return 0;
  let s = 0; for (const [x, y] of path) { const d = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / L; if (Math.abs(d) > Math.abs(s)) s = d; }
  const r = s / L; return Math.abs(r) < 0.09 ? 0 : clamp(r - Math.sign(r) * 0.05, -0.32, 0.32);
}
const lead = (m, src, p, loft) => { const L = Math.hypot(p.x - src.x, p.y - src.y), T = loft ? L / clamp(9.5 + L * 0.32, 10, 23) : L / 15 + 0.13; return [clamp(p.x + p.vx * T, -32, 32), clamp(p.y + p.vy * T * 0.95, -44, 50)]; };

/**
 * g: { x0, y0, x, y, path, goal } finger state, kept by the caller between frames
 * view: { toScreen(x,z,y), toPitch(px,py), toGoal(px,py) }
 * Returns null or { cmd, kind, from, to, sure, spread, mate, loft, curve, z1, lens }
 */
export function readAttack(m, g, view, { snap = 0.6, loftMode = 'auto' } = {}) {
  const src = source(m); if (!src) return null;
  const moved = Math.hypot(g.x - g.x0, g.y - g.y0); if (moved < 12) { g.goal = null; return null; }
  const s = view.toScreen(src.x, 0.1, src.y), curve = bow(g.path);
  let px = s.x + (g.x - g.x0) * GAIN, py = s.y + (g.y - g.y0) * GAIN;
  const post = [[-GOAL_W, 0], [-GOAL_W, GOAL_H], [GOAL_W, 0], [GOAL_W, GOAL_H]].map(([x, z]) => view.toScreen(x, z, GOAL_Y)), X = post.map((q) => q.x), Y = post.map((q) => q.y); // all four corners: seen from the wing the goal leans
  const L = { x: Math.min(...X), y: Math.min(...Y) }, R = { x: Math.max(...X), y: Math.max(...Y) }, far = Math.hypot(src.x, GOAL_Y - src.y);
  const can = far < 42 && !(m.kind === 'angolo' && !m.touches);
  if (can && !g.goal && px > L.x - 24 && px < R.x + 24 && py < R.y + 8 && py > L.y - 70) { const q = view.toGoal(px, py); g.goal = { x: g.x, y: g.y, ax: clamp(q.x, -3.2, 3.2), az: 0.9 }; }
  if (g.goal) {
    const ax = g.goal.ax + (g.x - g.goal.x) * FINE.x, az = g.goal.az - (g.y - g.goal.y) * FINE.z;
    if (Math.abs(ax) > 5.6 || az < -1) { // pulled out of the goal: back to passing, from where the line is
      const q = view.toScreen(clamp(ax, -6, 6), 0, GOAL_Y - 6); g.x0 = g.x - (q.x - s.x) / GAIN; g.y0 = g.y - (q.y - s.y) / GAIN; g.goal = null; px = q.x; py = q.y;
    } else {
      const x = clamp(ax, -5.4, 5.4), z = clamp(az, 0.12, 3.4), c = curve * Math.min(9, far * 0.42), v = m.value(src.p), r = m.spread(src.p, 'shot', far) * far;
      return { kind: 'shot', cmd: { type: 'shot', x, z, curve: c }, from: [src.x, src.y], to: [x, GOAL_Y], z1: z, curve: c, sure: clamp(v * 2.6, 0, 1), chance: v, spread: r, lens: { x, z, r }, by: src.p };
    }
  }
  const w = view.toPitch(px, py); const wide = m.kind === 'angolo' && !m.touches ? 33 : 31; let x = clamp(w.x, -wide, wide), y = clamp(w.y, -44, 49.5); // nobody means to put it out
  let d = Math.hypot(x - src.x, y - src.y); const still = m.setPiece && !m.touches;
  let mate = null, md = 4.6; const line = m.offsideLine();
  for (const p of m.players) { if (p.side || p === src.p || p.slot === 'GK' || p.stun > 0) continue; const [lx, ly] = lead(m, src, p, loftMode === 'alta'); const q = Math.hypot(lx - x, ly - y); if (q < md) { md = q; mate = p; } }
  // Nobody there and not far: he takes the ball there himself, rather than giving it away.
  if ((d < 4.5 || (!mate && d < 12)) && !still && !src.early) { const risk = m.pressure(src.p); return { kind: 'carry', cmd: { type: 'carry', x: clamp(src.x + ((x - src.x) / (d || 1)) * 7, -31.5, 31.5), y: clamp(src.y + ((y - src.y) / (d || 1)) * 7, -48, 49.5) }, from: [src.x, src.y], to: [x, y], curve: 0, sure: clamp(1 - risk * 0.5, 0, 1), chance: null, spread: 0.7, by: src.p }; }
  const from = { x: src.x, y: src.y, side: 0 };
  if (mate) { // the line leans towards the best ball for the man you mean: to feet, or into the space ahead of him
    const [lx, ly] = lead(m, src, mate, loftMode === 'alta'), high = loftMode !== 'bassa' && d > 11; let bx = lx, by = ly, bv = -9;
    for (const [ax, ay] of [[0, 0], [0, 2.5], [0, 5], [-2, 1], [2, 1], [0, -2]]) { const qx = clamp(lx + ax, -32, 32), qy = clamp(ly + ay, -44, 49.5), v = Math.max(loftMode === 'alta' ? 0 : passChance(m, from, qx, qy, false), high ? passChance(m, from, qx, qy, true) - 0.05 : 0) * (ay === 5 ? 0.9 : 1) - Math.hypot(qx - x, qy - y) * 0.075; if (v > bv) { bv = v; bx = qx; by = qy; } }
    const k = snap * clamp(1.6 - md / 4.6, 0, 1); x += (bx - x) * k; y += (by - y) * k; d = Math.hypot(x - src.x, y - src.y);
  }
  const low = passChance(m, from, x, y, false), high = d > 11 ? passChance(m, from, x, y, true) : 0;
  const loft = loftMode === 'alta' ? d > 7 : loftMode === 'bassa' ? false : high > low + 0.07, c = curve * d * 0.75, bent = Math.abs(c) > 1.2 ? 0.1 : 0;
  return { kind: 'pass', cmd: { type: 'pass', x, y, loft, curve: c }, from: [src.x, src.y], to: [x, y], loft, curve: c, sure: clamp((loft ? high : low) + (low < 0.6 && !loft ? bent : 0), 0, 1), chance: loft ? high : low, spread: Math.max(0.6, m.spread(src.p, 'pass', d) * d), mate: mate?.id, offside: !!mate && mate.y > line + 0.25 && m.kind !== 'angolo', by: src.p };
}
/** Free team-mates the camera cannot see, pinned to the edge of the screen. */
export function offscreen(m, view, w, h) {
  const src = source(m), out = []; if (!src) return out; const line = m.offsideLine();
  for (const p of m.players) { if (p.side || p === src.p || p.slot === 'GK' || p.stun > 0 || p.y < src.y - 22 || p.y > line + 0.3) continue; const s = view.toScreen(p.x, 0.9, p.y); if (s.on && s.x > 6 && s.x < w - 6 && s.y > 80 && s.y < h - 20) continue; const c = view.toScreen(src.x, 0.9, src.y); let dx = s.x - c.x, dy = s.y - c.y; if (!s.on) { dx = -dx; dy = -dy; } const k = Math.min((dx > 0 ? w - 26 - c.x : c.x - 26) / Math.max(1, Math.abs(dx)), (dy > 0 ? h - 146 - c.y : c.y - 130) / Math.max(1, Math.abs(dy))); out.push({ id: p.id, num: p.src?.num, x: c.x + dx * k, y: c.y + dy * k, a: Math.atan2(dy, dx) }); }
  return out;
}
/** A tap: to a team-mate's feet, or into space where he is running. */
export function readTap(m, px, py, view, edge = []) {
  const src = source(m); if (!src) return null; let best = null, bd = 46;
  for (const p of m.players) { if (p.side || p === src.p || p.slot === 'GK') continue; const s = view.toScreen(p.x, 0.9, p.y), d = Math.hypot(s.x - px, s.y - py); if (d < bd) { bd = d; best = p; } }
  for (const e of edge) { const d = Math.hypot(e.x - px, e.y - py); if (d < bd) { bd = d; best = m.players.find((p) => p.id === e.id); } }
  if (!best) return null; const from = { x: src.x, y: src.y, side: 0 }, L = Math.hypot(best.x - src.x, best.y - src.y); let [x, y] = lead(m, src, best, false); const loft = L > 13 && passChance(m, from, x, y, true) > passChance(m, from, x, y) + 0.07; if (loft) [x, y] = lead(m, src, best, true);
  return { type: 'pass', x, y, loft, curve: 0 };
}

// ------------------------------------------------------------ without the ball
/** The man you are moving: nearest to the play, a little sticky so he does not flicker. */
export function chooseDefender(m, held) {
  const b = m.ball.flight?.type === 'pass' ? { x: m.ball.flight.tx, y: m.ball.flight.ty } : m.ball; let best = null, bd = 1e9;
  for (const p of m.players) { if (p.side !== 1 || p.slot === 'GK' || p.stun > 0.3) continue; const d = Math.hypot(p.x - b.x, p.y - b.y) - (p.y > b.y ? 1.5 : 0) - (p === held ? 2.2 : 0); if (d < bd) { bd = d; best = p; } }
  return best;
}
export function readRun(m, p, g, view) {
  if (!p || Math.hypot(g.x - g.x0, g.y - g.y0) < 12) return null; const s = view.toScreen(p.x, 0.1, p.y), w = view.toPitch(s.x + (g.x - g.x0) * GAIN, s.y + (g.y - g.y0) * GAIN), x = clamp(w.x, -33, 33), y = clamp(w.y, -10, 51.5);
  return { cmd: { type: 'run', id: p.id, x, y }, from: [p.x, p.y], to: [x, y], sure: 1, spread: 0.8, curve: 0, kind: 'carry' };
}
export function readDefTap(m, sel, px, py, view) {
  const c = m.carrier; let best = null, bd = 42;
  for (const p of m.players) { if (p.side !== 0 || p === c || p.slot === 'GK') continue; const s = view.toScreen(p.x, 0.9, p.y), d = Math.hypot(s.x - px, s.y - py); if (d < bd) { bd = d; best = p; } }
  if (c && best) { const s = view.toScreen(c.x, 0.9, c.y); if (Math.hypot(s.x - px, s.y - py) < bd) best = null; }
  if (best) { const who = m.players.filter((p) => p.side === 1 && p !== sel && p.slot !== 'GK' && p.stun <= 0).sort((a, b) => Math.hypot(a.x - best.x, a.y - best.y) - Math.hypot(b.x - best.x, b.y - best.y))[0]; return who && { type: 'run', id: who.id, x: best.x, y: best.y, mark: best.id }; }
  if (!c || !sel) return null; if (Math.hypot(sel.x - c.x, sel.y - c.y) <= 2.1) return { type: 'tackle', id: sel.id };
  return { type: 'run', id: sel.id, x: c.x, y: c.y + 1, mark: c.id };
}
/** A swipe from the keeper's hands. dir is -1 when the camera faces the attack. */
export function readDive(m, g, dir = -1) { const k = m.keeper(1); return { type: 'dive', x: clamp(k.x + (g.x - g.x0) * 0.034 * dir, -4, 4), z: clamp(0.75 - (g.y - g.y0) * 0.022, 0.15, 2.4) }; }
