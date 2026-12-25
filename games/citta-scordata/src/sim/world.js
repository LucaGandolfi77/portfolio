/** Collision, line of sight and paths, all read from the plain layout data (src/data/city.js). No meshes involved. */
import { clamp } from '../core/math.js';

export const STEP = 0.5;
const CELL = 8;
const NAV = 2;

export class World {
  constructor(layout) {
    this.layout = layout;
    this.solids = layout.solids;
    this.hash = new Map();
    this.bounds = layout.bounds;
    this.solids.forEach((s, i) => {
      s.c = Math.cos(s.yaw || 0); s.s = Math.sin(s.yaw || 0); s.i = i;
      const ex = s.r || Math.abs(s.c) * s.hx + Math.abs(s.s) * s.hz, ez = s.r || Math.abs(s.s) * s.hx + Math.abs(s.c) * s.hz;
      for (let a = Math.floor((s.x - ex) / CELL); a <= Math.floor((s.x + ex) / CELL); a++)
        for (let b = Math.floor((s.z - ez) / CELL); b <= Math.floor((s.z + ez) / CELL); b++) {
          const k = a * 4096 + b; let l = this.hash.get(k); if (!l) this.hash.set(k, l = []); l.push(s);
        }
    });
    this.stamp = 0; this.marks = new Int32Array(this.solids.length);
    this.nav = null;
  }

  cell(x, z) { return this.hash.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || EMPTY; }

  /** Point in the solid's own axes. */
  local(s, x, z, o) { const dx = x - s.x, dz = z - s.z; o.x = dx * s.c - dz * s.s; o.z = dx * s.s + dz * s.c; return o; }

  top(s, l) { return s.y2 === undefined ? s.y1 : s.y1 + (s.y2 - s.y1) * clamp((l.z + s.hz) / (2 * s.hz)); }

  inside(s, l, grow = 0) { return s.r ? l.x * l.x + l.z * l.z < (s.r + grow) ** 2 : Math.abs(l.x) < s.hx + grow && Math.abs(l.z) < s.hz + grow; }

  /** Highest surface one can stand on at x,z without rising more than STEP above y. */
  ground(x, z, y, step = STEP) {
    let best = this.base(x, z), hit = null;
    if (best > y + step) best = -Infinity;
    for (const s of this.cell(x, z)) {
      if (s.ghost) continue;
      const l = this.local(s, x, z, L1);
      if (!this.inside(s, l)) continue;
      const t = this.top(s, l);
      if (t <= y + step && t > best) { best = t; hit = s; }
    }
    this.lastGround = hit;
    return best === -Infinity ? this.base(x, z) : best;
  }

  base(x, z) {
    for (const p of this.layout.pits) if (Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz) return p.bottom;
    for (const p of this.layout.floors) if (Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz) return p.y;
    return 0;
  }

  water(x, z) { for (const p of this.layout.pits) if (p.water !== undefined && Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz) return p.water; return -Infinity; }

  /** Pushes a standing cylinder out of walls. Returns the last wall touched. */
  resolve(p, r, h, step = STEP) {
    let wall = null;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      const x0 = Math.floor((p.x - r) / CELL), x1 = Math.floor((p.x + r) / CELL), z0 = Math.floor((p.z - r) / CELL), z1 = Math.floor((p.z + r) / CELL);
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) for (const s of this.hash.get(a * 4096 + b) || EMPTY) {
        if (s.ghost || s.y0 >= p.y + h) continue;
        const l = this.local(s, p.x, p.z, L1);
        if (s.r) {
          const d = Math.hypot(l.x, l.z);
          if (d >= s.r + r || s.y1 <= p.y + step) continue;
          const k = (s.r + r - d) / (d || 1); p.x += (p.x - s.x) * k; p.z += (p.z - s.z) * k; wall = s; moved = true; continue;
        }
        const cx = clamp(l.x, -s.hx, s.hx), cz = clamp(l.z, -s.hz, s.hz);
        if (s.y2 !== undefined) { L2.x = cx; L2.z = cz; if (this.top(s, L2) <= p.y + step) continue; } else if (s.y1 <= p.y + step) continue;
        let dx = l.x - cx, dz = l.z - cz; const d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-6) { const k = (r - d) / d; dx *= k; dz *= k; } else {
          const ox = s.hx - Math.abs(l.x) + r, oz = s.hz - Math.abs(l.z) + r;
          if (ox < oz) { dx = l.x < 0 ? -ox : ox; dz = 0; } else { dz = l.z < 0 ? -oz : oz; dx = 0; }
        }
        p.x += dx * s.c + dz * s.s; p.z += -dx * s.s + dz * s.c; wall = s; moved = true;
      }
      if (!moved) break;
    }
    const b = this.bounds;
    p.x = clamp(p.x, b.x0 + r, b.x1 - r); p.z = clamp(p.z, b.z0 + r, b.z1 - r);
    return wall;
  }

  /** Distance along a normalised ray to the first solid (or the ground), up to max. */
  ray(o, d, max, skipGround = false, past = false) { // past: a camera looks past lamp posts and trunks
    let best = max, hit = null; const stamp = ++this.stamp;
    if (!skipGround && d.y < -1e-5) {
      // streets, pits and floors: march down in short steps only near the crossing with their level
      for (const lvl of [0, ...this.layout.levels]) { const t = (lvl - o.y) / d.y; if (t > 0 && t < best && Math.abs(this.base(o.x + d.x * t, o.z + d.z * t) - lvl) < 0.01) { best = t; hit = GROUND; } }
    }
    let cx = Math.floor(o.x / CELL), cz = Math.floor(o.z / CELL);
    const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
    const dx = Math.abs(d.x) < 1e-9 ? Infinity : Math.abs(CELL / d.x), dz = Math.abs(d.z) < 1e-9 ? Infinity : Math.abs(CELL / d.z);
    let tx = dx === Infinity ? Infinity : ((cx + (sx > 0 ? 1 : 0)) * CELL - o.x) / d.x, tz = dz === Infinity ? Infinity : ((cz + (sz > 0 ? 1 : 0)) * CELL - o.z) / d.z;
    for (let n = 0, t0 = 0; n < 80 && t0 < best; n++) {
      for (const s of this.hash.get(cx * 4096 + cz) || EMPTY) {
        if (this.marks[s.i] === stamp || s.ghost || past && s.r && s.r < 0.3) continue;
        this.marks[s.i] = stamp;
        const t = this.rayBox(s, o, d, best);
        if (t < best) { best = t; hit = s; }
      }
      if (tx < tz) { t0 = tx; tx += dx; cx += sx; } else { t0 = tz; tz += dz; cz += sz; }
    }
    this.lastHit = hit;
    return best;
  }

  rayBox(s, o, d, max) {
    const l = this.local(s, o.x, o.z, L1), ex = d.x * s.c - d.z * s.s, ez = d.x * s.s + d.z * s.c;
    let a = 0, b = max;
    const hx = s.r ? s.r * 0.9 : s.hx, hz = s.r ? s.r * 0.9 : s.hz, y1 = s.y2 === undefined ? s.y1 : Math.max(s.y1, s.y2);
    if (Math.abs(ex) < 1e-9) { if (Math.abs(l.x) > hx) return Infinity; } else { let u = (-hx - l.x) / ex, v = (hx - l.x) / ex; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); }
    if (Math.abs(ez) < 1e-9) { if (Math.abs(l.z) > hz) return Infinity; } else { let u = (-hz - l.z) / ez, v = (hz - l.z) / ez; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); }
    if (Math.abs(d.y) < 1e-9) { if (o.y < s.y0 || o.y > y1) return Infinity; } else { let u = (s.y0 - o.y) / d.y, v = (y1 - o.y) / d.y; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); }
    if (a > b) return Infinity;
    if (s.y2 !== undefined) { // sloped top: a few samples are enough for ramps
      for (let i = 0; i <= 8; i++) { const t = a + (b - a) * i / 8; L2.z = l.z + ez * t; if (o.y + d.y * t <= this.top(s, L2)) return t; }
      return Infinity;
    }
    return a;
  }

  sees(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    if (l < 0.01) return true;
    D.x = dx / l; D.y = dy / l; D.z = dz / l;
    return this.ray(a, D, l, true) >= l - 0.05;
  }

  // ── paths for street machines ─────────────────────────────────────────────
  buildNav() {
    const b = this.bounds, w = Math.ceil((b.x1 - b.x0) / NAV), h = Math.ceil((b.z1 - b.z0) / NAV);
    const y = new Float32Array(w * h), room = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = b.x0 + (i + 0.5) * NAV, z = b.z0 + (j + 0.5) * NAV, k = j * w + i;
      let g = this.base(x, z), ok = this.water(x, z) === -Infinity;
      // the walkable level of a cell is its lowest open one: terraces, ramps and bridges count, roofs do not
      let deck = -Infinity;
      for (const s of this.cell(x, z)) { if (s.ghost || !s.walk) continue; const l = this.local(s, x, z, L1); if (this.inside(s, l)) deck = Math.max(deck, this.top(s, l)); }
      if (deck > -Infinity) { g = Math.max(g, deck); ok = true; }
      if (ok) for (const s of this.cell(x, z)) { if (s.ghost || s.walk) continue; const l = this.local(s, x, z, L1); if (this.inside(s, l, 0.55) && s.y1 > g + STEP && s.y0 < g + 2) { ok = false; break; } }
      y[k] = g; room[k] = ok ? 1 : 0;
    }
    // clearance, in cells, up to 3
    const clear = new Uint8Array(room);
    for (let r = 2; r <= 3; r++) { const old = clear.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (old[k] === r - 1 && old[k - 1] >= r - 1 && old[k + 1] >= r - 1 && old[k - w] >= r - 1 && old[k + w] >= r - 1) clear[k] = r; } }
    this.nav = { w, h, y, clear, g: new Float32Array(w * h), from: new Int32Array(w * h), seen: new Int32Array(w * h), run: 0 };
    return this.nav;
  }

  navCell(x, z) { const n = this.nav, i = clamp(Math.floor((x - this.bounds.x0) / NAV), 0, n.w - 1), j = clamp(Math.floor((z - this.bounds.z0) / NAV), 0, n.h - 1); return j * n.w + i; }

  navPoint(k) { const n = this.nav; return { x: this.bounds.x0 + (k % n.w + 0.5) * NAV, y: n.y[k], z: this.bounds.z0 + (Math.floor(k / n.w) + 0.5) * NAV }; }

  /** Closest cell with enough room. */
  navSnap(x, z, size = 1) {
    const n = this.nav, k0 = this.navCell(x, z); if (n.clear[k0] >= size) return k0;
    let best = -1, bd = 1e9; const ci = k0 % n.w, cj = Math.floor(k0 / n.w);
    for (let r = 1; r < 9 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= n.w || j >= n.h || Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
      const k = j * n.w + i; if (n.clear[k] < size) continue; const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  /** A* over the street grid. Returns smoothed points, or null. */
  path(from, to, size = 1, limit = 5000) {
    const n = this.nav, a = this.navSnap(from.x, from.z, 1), b = this.navSnap(to.x, to.z, size);
    if (a < 0 || b < 0) return null;
    if (a === b) return [this.navPoint(b)];
    const run = ++n.run, { w, g, from: prev, seen, y, clear } = n, bx = b % w, bz = Math.floor(b / w);
    const H = (k) => { const dx = Math.abs(k % w - bx), dz = Math.abs(Math.floor(k / w) - bz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const heap = [[H(a), a]]; g[a] = 0; seen[a] = run; prev[a] = -1; let count = 0, near = a, nearH = H(a);
    while (heap.length && count++ < limit) {
      const k = pop(heap)[1]; if (k === b) { near = b; break; }
      const ci = k % w, h0 = H(k); if (h0 < nearH) { nearH = h0; near = k; }
      for (let q = 0; q < 8; q++) {
        const di = DI[q], dj = DJ[q]; if (ci + di < 0 || ci + di >= w) continue;
        const m = k + di + dj * w; if (m < 0 || m >= clear.length || !clear[m] || Math.abs(y[m] - y[k]) > 1.3) continue;
        if (di && dj && (!clear[k + di] || !clear[k + dj * w])) continue;
        const c = g[k] + (di && dj ? 1.414 : 1) + (clear[m] < size ? 6 : clear[m] < 3 ? 0.35 : 0);
        if (seen[m] === run && c >= g[m]) continue;
        seen[m] = run; g[m] = c; prev[m] = k; push(heap, [c + H(m), m]);
      }
    }
    const cells = []; for (let k = near; k >= 0; k = prev[k]) cells.push(k);
    cells.reverse();
    const pts = [this.navPoint(cells[0])]; let i = 0;
    while (i < cells.length - 1) { let j = Math.min(cells.length - 1, i + 12); while (j > i + 1 && !this.clearLine(cells[i], cells[j], size)) j--; pts.push(this.navPoint(cells[j])); i = j; }
    return pts;
  }

  clearLine(a, b, size) {
    const n = this.nav, w = n.w, ax = a % w, az = Math.floor(a / w), bx = b % w, bz = Math.floor(b / w), s = Math.max(Math.abs(ax - bx), Math.abs(az - bz)) * 2; let py = n.y[a];
    for (let i = 1; i <= s; i++) { const k = Math.round(az + (bz - az) * i / s) * w + Math.round(ax + (bx - ax) * i / s); if (n.clear[k] < size || Math.abs(n.y[k] - py) > 0.8) return false; py = n.y[k]; }
    return true;
  }
}

const EMPTY = [], GROUND = { ground: true, kind: 'ground' }, L1 = { x: 0, z: 0 }, L2 = { x: 0, z: 0 }, D = { x: 0, y: 0, z: 0 };
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
function push(h, v) { let i = h.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= v[0]) break; h[i] = h[p]; i = p; } h[i] = v; }
function pop(h) { const r = h[0], v = h.pop(); if (h.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= v[0]) break; h[i] = h[c]; i = c; } h[i] = v; } return r; }
