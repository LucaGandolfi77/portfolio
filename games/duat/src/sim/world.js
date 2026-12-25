/* Collision on the ground plane: circles, boxes, floors at different heights, water, moving
   platforms and a projectile pool. Where a zone has no floor there is a void nobody can step
   into, and ledges higher than a step stop you too, so levels need no invisible walls.
   Pure logic, no three.js. Nothing here allocates per frame. */

export const STEP_UP = 0.55, STEP_DOWN = 0.95, DEEP = 1.15;

export function createWorld() {
  return {
    circles: [],     // { x, z, r, id?, off? }
    boxes: [],       // { minX, maxX, minZ, maxZ, id?, off?, low? } low: does not stop arrows or sight
    floors: [],      // { minX, maxX, minZ, maxZ, y0, y1, axis: 'z'|'x', off? } later entries win
    waters: [],      // { minX, maxX, minZ, maxZ } ponds sharing waterY
    waterY: -99,
    baseY: 0,        // null: no floor means void
    bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 300 },
    projectiles: Array.from({ length: 48 }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, r: 0.4, dmg: 0, life: 0, owner: 'enemy', kind: '', src: null })),
  };
}

export function addCircle(w, x, z, r, id) { const c = { x, z, r, id, off: false }; w.circles.push(c); return c; }
export function addBox(w, cx, cz, sx, sz, id, low = false) {
  const b = { minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2, id, off: false, low };
  w.boxes.push(b);
  return b;
}
export function addFloor(w, f) { const r = { axis: 'z', y1: f.y0, off: false, ...f }; w.floors.push(r); return r; }
export const inRect = (r, x, z, m = 0) => x >= r.minX - m && x <= r.maxX + m && z >= r.minZ - m && z <= r.maxZ + m;

export function floorAt(w, x, z) {
  for (let i = w.floors.length - 1; i >= 0; i--) { const f = w.floors[i]; if (!f.off && x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) return f; }
  return null;
}
export function floorY(f, x, z) {
  if (f.y0 === f.y1) return f.y0;
  const t = f.axis === 'x' ? (x - f.minX) / (f.maxX - f.minX) : (z - f.minZ) / (f.maxZ - f.minZ);
  return f.y0 + (f.y1 - f.y0) * t;
}
/* height of the ground, or null over a void */
export function groundAt(w, x, z) { const f = floorAt(w, x, z); return f ? floorY(f, x, z) : w.baseY; }

/* how deep the water is at a point (0 = dry) */
export function depthAt(w, x, z, y = groundAt(w, x, z)) {
  if (y === null) return 0;
  for (let i = 0; i < w.waters.length; i++) if (inRect(w.waters[i], x, z)) return Math.max(0, w.waterY - y);
  return 0;
}

/* Pushes a circle of radius r at (e.x, e.z) out of every obstacle. */
export function resolve(w, e, r) {
  const b = w.bounds;
  if (e.x < b.minX + r) e.x = b.minX + r;
  if (e.x > b.maxX - r) e.x = b.maxX - r;
  if (e.z < b.minZ + r) e.z = b.minZ + r;
  if (e.z > b.maxZ - r) e.z = b.maxZ - r;
  for (let i = 0; i < w.circles.length; i++) {
    const c = w.circles[i];
    if (c.off) continue;
    const dx = e.x - c.x, dz = e.z - c.z, rr = r + c.r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= rr * rr) continue;
    const d = Math.sqrt(d2) || 1e-4;
    e.x = c.x + (dx / d) * rr;
    e.z = c.z + (dz / d) * rr;
  }
  for (let i = 0; i < w.boxes.length; i++) {
    const bx = w.boxes[i];
    if (bx.off) continue;
    const nx = Math.max(bx.minX, Math.min(e.x, bx.maxX));
    const nz = Math.max(bx.minZ, Math.min(e.z, bx.maxZ));
    const dx = e.x - nx, dz = e.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      e.x = nx + (dx / d) * r;
      e.z = nz + (dz / d) * r;
    } else {
      /* centre inside the box: leave by the nearest side */
      const l = e.x - bx.minX, rt = bx.maxX - e.x, f = e.z - bx.minZ, bk = bx.maxZ - e.z;
      const m = Math.min(l, rt, f, bk);
      if (m === l) e.x = bx.minX - r; else if (m === rt) e.x = bx.maxX + r;
      else if (m === f) e.z = bx.minZ - r; else e.z = bx.maxZ + r;
    }
  }
}

/* can a body standing at height y step to (x, z)? */
function footing(w, e, x, z) {
  const g = groundAt(w, x, z);
  if (g === null) return false;
  if (w.baseY === null || w.stepped) {
    if (g - e.y > STEP_UP || e.y - g > STEP_DOWN) return false;
  }
  return e.swims || depthAt(w, x, z, g) <= DEEP;
}

export function move(w, e, dx, dz, r = e.radius || 0.4) {
  /* sub-step long moves (dodges, lunges) so nothing tunnels through thin walls */
  const len = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(len / (r * 0.8)));
  const sx = dx / steps, sz = dz / steps;
  for (let i = 0; i < steps; i++) {
    const x0 = e.x, z0 = e.z;
    e.x += sx; e.z += sz;
    resolve(w, e, r);
    if (!footing(w, e, e.x, e.z)) {
      /* slide along the edge: one axis at a time */
      const bx = e.x, bz = e.z;
      if (footing(w, e, bx, z0)) { e.x = bx; e.z = z0; }
      else if (footing(w, e, x0, bz)) { e.x = x0; e.z = bz; }
      else { e.x = x0; e.z = z0; }
    }
    const g = groundAt(w, e.x, e.z);
    if (g !== null) e.y = g;
  }
}

export function spawnProjectile(w, x, y, z, vx, vz, opts) {
  const p = w.projectiles.find(q => !q.on);
  if (!p) return null;
  p.on = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vz = vz;
  p.r = opts.r ?? 0.45; p.dmg = opts.dmg; p.life = opts.life ?? 3; p.owner = opts.owner; p.kind = opts.kind; p.src = opts.src || null; p.poise = opts.poise ?? null;
  return p;
}

/* True when the segment a→b is blocked by a box (used for beams and line of sight). */
export function blocked(w, ax, az, bx, bz, skip = null) {
  const dx = bx - ax, dz = bz - az;
  for (let i = 0; i < w.boxes.length; i++) {
    const b = w.boxes[i];
    if (b.off || b.low || b === skip) continue;
    if (clipBox(b, ax, az, dx, dz) >= 0) return true;
  }
  return false;
}
/* where along a + t*d (0..1) the segment enters the box, or -1 */
export function clipBox(b, ax, az, dx, dz) {
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 4; k++) {
    const p = k === 0 ? -dx : k === 1 ? dx : k === 2 ? -dz : dz;
    const q = k === 0 ? ax - b.minX : k === 1 ? b.maxX - ax : k === 2 ? az - b.minZ : b.maxZ - az;
    if (p === 0) { if (q < 0) return -1; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return -1; if (r > t0) t0 = r; } else { if (r < t0) return -1; if (r < t1) t1 = r; }
  }
  return t0;
}

/* Grid path finding (A*) for the automatic player in the tests, and for enemies that lost sight of
   you behind a wall. Cells of `cell` metres; returns a list of points or null. */
export function findPath(w, ax, az, bx, bz, { cell = 0.8, radius = 0.45, limit = 12000, reach = 0, avoid = null } = {}) {
  const key = (i, j) => (i + 2000) * 5000 + (j + 2000);
  const probe = { x: 0, z: 0, y: 0, radius };
  const free = (i, j, y) => {
    const x = i * cell, z = j * cell;
    const g = groundAt(w, x, z);
    if (g === null || (y !== null && (g - y > STEP_UP || y - g > STEP_DOWN))) return null;
    if (depthAt(w, x, z, g) > DEEP) return null;
    probe.x = x; probe.z = z;
    resolve(w, probe, radius);
    if (Math.abs(probe.x - x) + Math.abs(probe.z - z) > cell * 0.45) return null;
    return g;
  };
  const si = Math.round(ax / cell), sj = Math.round(az / cell);
  const h = (i, j) => Math.max(0, Math.hypot(i * cell - bx, j * cell - bz) - reach);
  const nodes = new Map(), open = [];
  const push = n => { let k = open.length; open.push(n); while (k) { const q = (k - 1) >> 1; if (open[q].f <= n.f) break; open[k] = open[q]; k = q; } open[k] = n; };
  const pop = () => { const top = open[0], n = open.pop(); if (open.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1].f < open[c].f) c++; if (open[c].f >= n.f) break; open[k] = open[c]; k = c; } open[k] = n; } return top; };
  const g0 = groundAt(w, ax, az);
  const s = { i: si, j: sj, y: g0, g: 0, f: h(si, sj), from: null, done: false };
  nodes.set(key(si, sj), s); push(s);
  let n = 0, best = s;
  while (open.length && n++ < limit) {
    const c = pop();
    if (c.done) continue;
    c.done = true;
    const hc = h(c.i, c.j);
    if (hc < h(best.i, best.j)) best = c;
    if (hc <= cell * 0.75) { best = c; break; }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const i = c.i + di, j = c.j + dj, k = key(i, j);
      const old = nodes.get(k);
      if (old?.done) continue;
      const y = free(i, j, c.y);
      if (y === null || (di && dj && (free(c.i + di, c.j, c.y) === null || free(c.i, c.j + dj, c.y) === null))) continue;
      const g = c.g + Math.hypot(di, dj) * cell * (1 + (avoid ? avoid(i * cell, j * cell) : 0));
      if (old && old.g <= g) continue;
      const m = { i, j, y, g, f: g + h(i, j), from: c, done: false };
      nodes.set(k, m); push(m);
    }
  }
  const complete = h(best.i, best.j) <= cell * 0.75;
  const out = [];
  for (let c = best; c; c = c.from) out.push({ x: c.i * cell, z: c.j * cell });
  out.reverse();
  return { path: out, complete };
}
