/* Rustmites, Dot's UV burst and the rust meter. Pure: plain objects in, plain objects out, seeded randomness, so the
   whole chase is unit-tested (including a "fairness" run along the real level). World: x right, z towards the camera. */
export const MITE = { speed: 2.3, surge: 3.0, near: 2.2, bite: 0.42, climb: 0.35, flee: 3.8, sep: 0.3, r: 0.1, uvR: 4, uvDur: 3, uvCool: 6, sitY: 0.45 };

export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** spawns: [{group, n, mode, x, z}] from the level. Only the given group is created. */
export function createSwarm({ spawns = [], group = null, seed = 7 } = {}) {
  const r = rng(seed), mites = []; let mode = 'hunt';
  for (const sp of spawns) {
    if (group && sp.group !== group) continue; mode = sp.mode || 'hunt';
    for (let i = 0; i < sp.n; i++) mites.push({ x: sp.x + (r() - 0.5) * 1.4, z: sp.z + (r() - 0.5) * 1.4, h: r() * 6.28, v: 0.92 + r() * 0.16, stun: 0, wake: r() * 0.7, ph: r() * 6.28, wx: 0, wz: 0, wt: 0, spd: 0 });
  }
  return { mites, r, mode, t: 0 };
}

const blocking = (boxes) => boxes.filter((b) => b.top > MITE.climb);
/** Does the straight line from (ax, az) to (bx, bz) cross a box the mites cannot climb? (2D slab test) */
export function blocked(bx, ax, az, cx, cz) {
  const dx = cx - ax, dz = cz - az;
  for (const b of bx) {
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[ax, dx, b.minx, b.maxx], [az, dz, b.minz, b.maxz]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { t0 = 2; break; } } else { let a = (lo - p) / d, c = (hi - p) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) break; }
    }
    if (t0 <= t1) return true;
  }
  return false;
}
const nearestLane = (lane, x, z) => { let bi = 0, bd = Infinity; for (let i = 0; i < lane.length; i++) { const d = Math.hypot(lane[i].x - x, lane[i].z - z); if (d < bd) { bd = d; bi = i; } } return bi; };
export const lit = (lamps, x, z, pad = 0) => (lamps || []).some((l) => Math.hypot(x - l.x, z - l.z) < l.r + pad);

/** One step. env: {boxes, bounds, lamps:[{x,z,r}], lane:[{x,z}], uv:{active,x,z,r}}. Returns {contacts, nearest}. */
export function stepSwarm(sw, cat, dt, env = {}) {
  sw.t += dt; const M = sw.mites, bx = blocking(env.boxes || []), lane = env.lane || [], uv = env.uv, lamps = env.lamps || [];
  let contacts = 0, nearest = Infinity;
  const catIdx = lane.length ? nearestLane(lane, cat.x, cat.z) : 0;
  for (const m of M) {
    if (sw.mode === 'off') break;
    if (m.wake > 0) { m.wake -= dt; continue; }
    const dxc = cat.x - m.x, dzc = cat.z - m.z, dc = Math.hypot(dxc, dzc) || 1e-6;
    let dx = 0, dz = 0, sp = 0;
    const du = uv && uv.active > 0 ? Math.hypot(m.x - uv.x, m.z - uv.z) : Infinity;
    if (du < (uv ? uv.r : 0)) { m.stun = Math.max(m.stun, 1.0); }
    if (m.stun > 0) {                                                  // scattered by the UV light: run from the burst, then freeze a moment
      m.stun -= dt;
      if (uv && du < uv.r * 1.3 && du > 1e-6) { dx = (m.x - uv.x) / du; dz = (m.z - uv.z) / du; sp = MITE.flee; }
    } else if (sw.mode === 'idle') {                                    // calm: wander, shy of the cat
      if (dc < 3) { dx = -dxc / dc; dz = -dzc / dc; sp = 2.0; }
      else { m.wt -= dt; if (m.wt <= 0) { const a = sw.r() * 6.283; m.wx = Math.cos(a); m.wz = Math.sin(a); m.wt = 0.6 + sw.r() * 1.4; } dx = m.wx; dz = m.wz; sp = 0.35; }
    } else {                                                            // hunt: straight at the cat if it can be seen, else along the lane
      let tx = cat.x, tz = cat.z;
      if (blocked(bx, m.x, m.z, cat.x, cat.z) && lane.length) {
        const mi = nearestLane(lane, m.x, m.z), ni = mi === catIdx ? mi : mi + Math.sign(catIdx - mi); tx = lane[ni].x; tz = lane[ni].z;
        if (Math.hypot(tx - m.x, tz - m.z) < 0.5 && ni !== catIdx) { const nj = ni + Math.sign(catIdx - ni); tx = lane[nj].x; tz = lane[nj].z; }
      }
      const vx = tx - m.x, vz = tz - m.z, vl = Math.hypot(vx, vz) || 1e-6, weave = Math.sin(sw.t * 3 + m.ph) * 0.35;
      dx = vx / vl - (vz / vl) * weave; dz = vz / vl + (vx / vl) * weave; sp = (dc < MITE.near ? MITE.surge : MITE.speed) * m.v;
    }
    const len = Math.hypot(dx, dz) || 1; m.spd = sp; if (sp > 0) { m.h = Math.atan2(-dx / len, -dz / len); }
    m.x += (dx / len) * sp * dt; m.z += (dz / len) * sp * dt;
    for (const o of M) {                                                // separation
      if (o === m) continue; const sx = m.x - o.x, sz = m.z - o.z, d = Math.hypot(sx, sz);
      if (d < MITE.sep && d > 1e-6) { const k = (MITE.sep - d) * 0.5; m.x += (sx / d) * k; m.z += (sz / d) * k; }
    }
    for (const l of lamps) { const lx = m.x - l.x, lz = m.z - l.z, d = Math.hypot(lx, lz); if (d < l.r) { const k = d < 1e-6 ? 1 : l.r / d; m.x = l.x + (lx || 1) * k; m.z = l.z + lz * k; } }
    for (const b of bx) {                                               // walls and crates
      const r = MITE.r;
      if (m.x > b.minx - r && m.x < b.maxx + r && m.z > b.minz - r && m.z < b.maxz + r) {
        const pl = m.x - (b.minx - r), pr = b.maxx + r - m.x, pu = m.z - (b.minz - r), pd = b.maxz + r - m.z, mn = Math.min(pl, pr, pu, pd);
        if (mn === pl) m.x = b.minx - r; else if (mn === pr) m.x = b.maxx + r; else if (mn === pu) m.z = b.minz - r; else m.z = b.maxz + r;
      }
    }
    const B = env.bounds; if (B) { m.x = Math.min(B.maxx - 0.15, Math.max(B.minx + 0.15, m.x)); m.z = Math.min(B.maxz - 0.15, Math.max(B.minz + 0.15, m.z)); }
    const d2 = Math.hypot(cat.x - m.x, cat.z - m.z); nearest = Math.min(nearest, d2);
    if (sw.mode === 'hunt' && m.stun <= 0 && cat.y < MITE.sitY && d2 < MITE.bite) contacts++;
  }
  return { contacts, nearest };
}

/** Dot's UV burst: key F / button. Charge shows as a ring: ready when cd <= 0. */
export const createUv = () => ({ active: 0, cd: 0, x: 0, z: 0, r: MITE.uvR });
export function fireUv(uv, cat) { if (uv.cd > 0) return false; uv.active = MITE.uvDur; uv.cd = MITE.uvCool; uv.x = cat.x; uv.z = cat.z; return true; }
export function stepUv(uv, dt) { uv.active = Math.max(0, uv.active - dt); uv.cd = Math.max(0, uv.cd - dt); return uv; }
export const uvCharge = (uv) => 1 - uv.cd / MITE.uvCool;

/** The rust meter: fills while mites touch the cat (faster with more), drains otherwise (faster in UV light). */
export const createRust = () => ({ v: 0, caught: false });
export function stepRust(r, dt, contacts, inLight = false) {
  if (contacts > 0) r.v += dt * (0.5 + 0.12 * Math.min(contacts, 5)); else r.v -= dt * (inLight ? 0.9 : 0.3);
  r.v = Math.max(0, Math.min(1, r.v)); if (r.v >= 1) r.caught = true; return r;
}
