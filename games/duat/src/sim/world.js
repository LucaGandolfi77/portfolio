/* Collision on the ground plane (circles and boxes), ground height, and a projectile pool.
   Pure logic, no three.js: the renderer only reads positions. Nothing here allocates per frame. */

export function createWorld() {
  return {
    circles: [],     // { x, z, r, id? }
    boxes: [],       // { minX, maxX, minZ, maxZ, id?, off? }
    floors: [],      // { minX, maxX, minZ, maxZ, y0, y1, axis: 'z'|'x' } later entries win
    baseY: 0,
    bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 300 },
    projectiles: Array.from({ length: 40 }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, r: 0.4, dmg: 0, life: 0, owner: 'enemy', kind: '', src: null })),
  };
}

export function addCircle(w, x, z, r, id) { const c = { x, z, r, id }; w.circles.push(c); return c; }
export function addBox(w, cx, cz, sx, sz, id) {
  const b = { minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2, id, off: false };
  w.boxes.push(b);
  return b;
}
export function addFloor(w, f) { w.floors.push({ axis: 'z', y1: f.y0, ...f }); }

export function groundAt(w, x, z) {
  let y = w.baseY;
  for (let i = 0; i < w.floors.length; i++) {
    const f = w.floors[i];
    if (x < f.minX || x > f.maxX || z < f.minZ || z > f.maxZ) continue;
    if (f.y0 === f.y1) { y = f.y0; continue; }
    const t = f.axis === 'x' ? (x - f.minX) / (f.maxX - f.minX) : (z - f.minZ) / (f.maxZ - f.minZ);
    y = f.y0 + (f.y1 - f.y0) * t;
  }
  return y;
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

export function move(w, e, dx, dz, r = e.radius || 0.4) {
  /* sub-step long moves (dodges, lunges) so nothing tunnels through thin walls */
  const len = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(len / (r * 0.8)));
  for (let i = 0; i < steps; i++) {
    e.x += dx / steps;
    e.z += dz / steps;
    resolve(w, e, r);
  }
  e.y = groundAt(w, e.x, e.z);
}

export function spawnProjectile(w, x, y, z, vx, vz, opts) {
  const p = w.projectiles.find(q => !q.on);
  if (!p) return null;
  p.on = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vz = vz;
  p.r = opts.r ?? 0.45; p.dmg = opts.dmg; p.life = opts.life ?? 3; p.owner = opts.owner; p.kind = opts.kind; p.src = opts.src || null; p.poise = opts.poise ?? null;
  return p;
}

/* True when the segment a→b is blocked by a box (used for the sun beam and line of sight). */
export function blocked(w, ax, az, bx, bz) {
  for (let i = 0; i < w.boxes.length; i++) {
    const b = w.boxes[i];
    if (b.off) continue;
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    const clip = (p, q) => {
      if (p === 0) return q >= 0;
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
      return true;
    };
    if (clip(-dx, ax - b.minX) && clip(dx, b.maxX - ax) && clip(-dz, az - b.minZ) && clip(dz, b.maxZ - az)) return true;
  }
  return false;
}
