/* Pocket Tails: gesture recogniser for training. Pure: takes a list of {x, y, t} points (screen pixels, t in ms) and says what was drawn.
   Gestures: tap, up, down, left, right (swipes), circle, zigzag. Thresholds scale with `size` (the shorter side of the play area). */

const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

export function pathLength(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}

/** Sum of signed turning angles along the path (radians). A full circle is about +-2 pi. */
export function totalTurn(pts) {
  let sum = 0, prev = null;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x, dy = pts[i].y - pts[i - 1].y;
    if (Math.hypot(dx, dy) < 2) continue;
    const a = Math.atan2(dy, dx);
    if (prev !== null) { let d = a - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; sum += d; }
    prev = a;
  }
  return sum;
}

/** Counts reversals of horizontal direction that each travelled at least `minRun` pixels (a zigzag has several). */
export function reversals(pts, minRun) {
  let count = 0, dir = 0, runStart = pts[0] ? pts[0].x : 0, extreme = runStart;
  for (let i = 1; i < pts.length; i++) {
    const x = pts[i].x, d = Math.sign(x - extreme);
    if (d === 0) continue;
    if (dir === 0) { dir = d; extreme = x; continue; }
    if (d === dir) { extreme = x; continue; }
    if (Math.abs(extreme - runStart) >= minRun) { count++; runStart = extreme; dir = d; extreme = x; }
    else if (Math.abs(x - extreme) > minRun) { dir = d; runStart = extreme; extreme = x; }
  }
  return count;
}

export function bounds(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/**
 * @returns {{type: string, length: number, dx: number, dy: number, confidence: number}}
 *  type: 'none' | 'tap' | 'up' | 'down' | 'left' | 'right' | 'circle' | 'zigzag'
 */
export function classify(pts, size = 390) {
  const out = { type: 'none', length: 0, dx: 0, dy: 0, confidence: 0 };
  if (!pts || pts.length < 2) return out;
  const a = pts[0], b = pts[pts.length - 1];
  const len = pathLength(pts), disp = dist(a, b);
  out.length = len; out.dx = b.x - a.x; out.dy = b.y - a.y;
  const s = size / 390;
  if (len < 14 * s) { out.type = 'tap'; out.confidence = 1; return out; }
  const bb = bounds(pts);
  const turn = Math.abs(totalTurn(pts));
  // circle: comes back near its start, turns about a full revolution and is roughly round
  if (len > 90 * s && disp < 0.5 * len && turn > 1.7 * Math.PI && Math.min(bb.w, bb.h) > 40 * s && Math.max(bb.w, bb.h) / Math.max(1, Math.min(bb.w, bb.h)) < 2.6) {
    out.type = 'circle'; out.confidence = Math.min(1, turn / (2 * Math.PI)); return out;
  }
  // zigzag: wide, mostly horizontal, several reversals
  if (bb.w > 70 * s && bb.h < bb.w * 0.9 && reversals(pts, 28 * s) >= 3) { out.type = 'zigzag'; out.confidence = 0.8; return out; }
  // swipe: fairly straight, long enough
  if (len > 38 * s && disp / len > 0.62) {
    const ax = Math.abs(out.dx), ay = Math.abs(out.dy);
    if (ay > ax * 1.1) out.type = out.dy < 0 ? 'up' : 'down';
    else if (ax > ay * 1.1) out.type = out.dx < 0 ? 'left' : 'right';
    else out.type = 'none';
    out.confidence = out.type === 'none' ? 0 : disp / len;
    return out;
  }
  return out;
}

/** Stroke tracker for petting: feeds on pointer moves and says how much "petting" happened (path length / scale). */
export class Stroker {
  constructor() { this.reset(); }
  reset() { this.last = null; this.acc = 0; this.speed = 0; }
  move(x, y, t) {
    let d = 0;
    if (this.last) {
      d = Math.hypot(x - this.last.x, y - this.last.y);
      const dt = Math.max(1, t - this.last.t);
      this.speed = this.speed * 0.7 + (d / dt) * 0.3;            // px per ms, smoothed
    }
    this.last = { x, y, t };
    return d;
  }
}
