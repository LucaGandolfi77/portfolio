/* Ball physics for Rally Beans. PURE (no DOM, no Three.js): fixed 120 Hz step, gravity, quadratic air drag,
   Magnus lift from spin, floor bounce with friction (a hollow sphere), net, wall events, and a shot solver
   that finds the launch angle that reaches a goal. Units: metres, seconds, radians. +y up, the player looks
   towards -z, +x is the player's right. A tennis court is 23.77 m long and 8.23 m wide (singles). */

export const R = 0.0335, G = 9.81, DT = 1 / 120;
const KD = 0.0204;     // drag: 0.5 * rho * Cd * A / m
const KM = 9e-4;       // Magnus: roughly CL * 0.5 * rho * A / m / |v|, folded into one constant
export const NET_H = 0.914, NET_HALF = 6.4;
export const SURFACES = {
  hard:  { e: 0.76, mu: 0.55 },
  clay:  { e: 0.80, mu: 0.85 },   // grabs the ball: slower, higher
  grass: { e: 0.66, mu: 0.30 },   // skids: faster, lower
  sand:  { e: 0.58, mu: 0.95 },   // beach: dead and grippy
  snow:  { e: 0.62, mu: 0.12 }    // chalet: the ball slides on, barely slows
};
/** A court's physics: {surface, gravity (m/s^2), wind:{x,z} (m/s^2 sideways push on the ball)}. Strings mean {surface}. */
export const envOf = (e) => (typeof e === 'string' ? { surface: e } : (e || {}));

/** @param {{x:number,y:number,z:number}} p  @param {{x:number,y:number,z:number}} v
 *  @param {number} top spin in rad/s around the axis perpendicular to the travel direction:
 *  positive = topspin (the ball dips), negative = backspin / slice (the ball floats). */
export function makeBall(p, v, top = 0) {
  const h = Math.hypot(v.x, v.z) || 1, dx = v.x / h, dz = v.z / h;
  // spin axis = up x d  =>  Magnus = w x v points down for topspin
  return { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, wx: top * dz, wy: 0, wz: -top * dx, t: 0, bounces: 0 };
}
export const copyBall = (b) => ({ ...b });
export const speedOf = (b) => Math.hypot(b.vx, b.vy, b.vz);

function bounceFloor(b, s) {
  const vn = -b.vy, jn = (1 + s.e) * vn;
  // contact point velocity (horizontal part): v + w x (0,-R,0)
  const cx = b.vx + b.wz * R, cz = b.vz - b.wx * R, ct = Math.hypot(cx, cz);
  if (ct > 1e-6) {
    const jt = Math.min(s.mu * jn, ct / 2.5);       // 2.5 = 1 + m R^2 / I for a hollow sphere (I = 2/3 m R^2)
    const tx = cx / ct, tz = cz / ct;
    b.vx -= jt * tx; b.vz -= jt * tz;
    b.wx += 1.5 * jt * tz / R; b.wz -= 1.5 * jt * tx / R;
  }
  b.vy = s.e * vn; b.y = R; b.bounces++;
}

/** Advances the ball one fixed step. env = {surface, net, wallZ}. Returns an array of events (usually empty). */
export function step(b, env = {}, dt = DT) {
  const ev = [];
  const sp = Math.hypot(b.vx, b.vy, b.vz);
  const ax = -KD * sp * b.vx + KM * (b.wy * b.vz - b.wz * b.vy);
  const ay = -(env.gravity ?? G) - KD * sp * b.vy + KM * (b.wz * b.vx - b.wx * b.vz);
  const az = -KD * sp * b.vz + KM * (b.wx * b.vy - b.wy * b.vx);
  const wnd = env.wind;
  b.vx += (ax + (wnd ? wnd.x : 0)) * dt; b.vy += ay * dt; b.vz += (az + (wnd ? wnd.z : 0)) * dt;
  const pz = b.z;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.t += dt;
  if (b.y < R && b.vy < 0) {
    bounceFloor(b, SURFACES[env.surface] || SURFACES.hard);
    ev.push({ type: 'bounce', x: b.x, z: b.z, t: b.t });
  }
  if (env.net && pz * b.z < 0 && Math.abs(b.x) < NET_HALF && b.y < NET_H + R) {
    b.z = pz; b.vz *= -0.1; b.vx *= 0.3; ev.push({ type: 'net', x: b.x, y: b.y, t: b.t });
  }
  if (env.wallZ !== undefined && b.z < env.wallZ + R && b.vz < 0) {
    b.z = env.wallZ + R;
    ev.push({ type: 'wall', x: b.x, y: b.y, speed: Math.hypot(b.vx, b.vy, b.vz), vz: b.vz, t: b.t });
    b.vz = -b.vz * 0.8; b.vx *= 0.9;
  }
  return ev;
}

/** Runs the ball forward until z crosses `planeZ` (moving the way it already moves in z).
 *  Returns {t,x,y,z,state,bounces} or null if it does not get there (floor stops it, or tMax). */
export function predictPlane(b0, planeZ, env = {}, tMax = 4) {
  const b = copyBall(b0), dir = Math.sign(planeZ - b.z) || 1;
  for (let i = 0, n = Math.ceil(tMax / DT); i < n; i++) {
    const pz = b.z, py = b.y, px = b.x;
    step(b, env);
    if ((planeZ - b.z) * dir <= 0) {
      const f = (planeZ - pz) / (b.z - pz || 1);
      const st = { ...b, x: px + (b.x - px) * f, y: py + (b.y - py) * f, z: planeZ };
      return { t: b0.t === undefined ? 0 : (b.t - b0.t) - DT * (1 - f), x: st.x, y: st.y, z: planeZ, state: st, bounces: b.bounces - (b0.bounces || 0) };
    }
    if (Math.abs(b.vy) < 0.05 && b.y <= R + 1e-3) return null; // rolling on the floor
  }
  return null;
}

/** Simulates a launch and returns the error against the goal, or null if it never gets there.
 *  goal {type:'plane', z, y}: height at the plane;  goal {type:'floor', d}: horizontal distance at first landing. */
function launchError(from, h, speed, top, th, goal, env) {
  const c = Math.cos(th), s = Math.sin(th);
  const b = makeBall(from, { x: speed * c * h.x, y: speed * s, z: speed * c * h.z }, top);
  for (let i = 0; i < 1200; i++) {
    const pz = b.z, py = b.y;
    step(b, { ...env, net: false, wallZ: undefined });
    if (goal.type === 'plane') {
      if ((goal.z - b.z) * h.z <= 0) { const f = (goal.z - pz) / (b.z - pz || 1); return (py + (b.y - py) * f) - goal.y; }
      if (b.bounces > 0) return -5;                       // fell short: treated as "too low"
    } else if (b.bounces > 0) {
      return Math.hypot(b.x - from.x, b.z - from.z) - goal.d;
    }
  }
  return null;
}

/** Finds the launch (flat branch: the lowest angle that works) that reaches the goal with a given speed and spin.
 *  @param from {x,y,z}  @param to {x,z,(y)}  @param o {speed, top, goal:'plane'|'floor', surface}
 *  @returns {ok:boolean, v:{x,y,z}, angle:number, err:number} */
export function solveShot(from, to, { speed = 16, top = 0, goal = 'plane', surface = 'hard', env: envIn } = {}) {
  const dx = to.x - from.x, dz = to.z - from.z, dist = Math.hypot(dx, dz) || 1;
  const h = { x: dx / dist, z: dz / dist };
  const g = goal === 'plane' ? { type: 'plane', z: to.z, y: to.y ?? 1 } : { type: 'floor', d: dist };
  const env = envIn ? { ...envOf(envIn) } : { surface };
  let prev = null, best = { th: 0, err: Infinity };
  for (let th = -0.35; th <= 1.0; th += 0.025) {
    const e = launchError(from, h, speed, top, th, g, env);
    if (e === null) { prev = null; continue; }
    if (Math.abs(e) < Math.abs(best.err)) best = { th, err: e };
    if (prev && prev.e <= 0 && e > 0) {
      let lo = prev.th, hi = th, el = prev.e;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2, em = launchError(from, h, speed, top, mid, g, env);
        if (em === null) break;
        if (em <= 0) { lo = mid; el = em; } else hi = mid;
      }
      const a = (lo + hi) / 2;
      return pack(h, speed, a, el, true);
    }
    prev = { th, e };
  }
  return pack(h, speed, best.th, best.err, false);
}
const pack = (h, speed, a, err, ok, clear) => ({ ok, clear, angle: a, err, v: { x: speed * Math.cos(a) * h.x, y: speed * Math.sin(a), z: speed * Math.cos(a) * h.z } });

/* ---------- landing solver with net clearance (used by the full match) ---------- */
function landSim(from, h, speed, top, th, env) {
  const c = Math.cos(th), s = Math.sin(th);
  const b = makeBall(from, { x: speed * c * h.x, y: speed * s, z: speed * c * h.z }, top);
  let clear = Infinity;
  for (let i = 0; i < 900; i++) {
    const pz = b.z, py = b.y;
    step(b, env);
    if (pz * b.z < 0) { const f = (0 - pz) / (b.z - pz); clear = py + (b.y - py) * f - (NET_H + R); }
    if (b.bounces > 0) return { dist: Math.hypot(b.x - from.x, b.z - from.z), clear, x: b.x, z: b.z };
  }
  return null;
}
/** Launch that lands on the floor at `to` {x,z} and clears the net.
 *  prefer 'flat' = the lowest working angle, 'high' = the lob branch. Returns {ok, v, angle, clear}.
 *  ok=false means no angle both lands there and clears the net: `v` is then the best flat attempt
 *  (the caller can still hit it: the net or the line will decide). */
export function solveLanding(from, to, { speed = 20, top = 0, surface = 'hard', env: envIn, prefer = 'flat', margin = 0.1 } = {}) {
  const env = envIn ? { ...envOf(envIn) } : { surface };
  let aim = { x: to.x, z: to.z }, res = null;
  const windy = env.wind && (Math.abs(env.wind.x) > 1e-6 || Math.abs(env.wind.z) > 1e-6);
  for (let iter = 0; iter < (windy ? 3 : 1); iter++) {
    res = solveLandingOnce(from, aim, speed, top, env, prefer, margin);
    if (!windy || !res.ok) break;
    // the wind pushes the ball sideways: measure where it really lands and shift the aim by the miss
    const dx = aim.x - from.x, dz = aim.z - from.z, D = Math.hypot(dx, dz) || 1, h = { x: dx / D, z: dz / D };
    const th = res.angle, c = Math.cos(th), sn = Math.sin(th);
    const b = makeBall(from, { x: speed * c * h.x, y: speed * sn, z: speed * c * h.z }, top);
    for (let i = 0; i < 900 && b.bounces === 0; i++) step(b, env);
    const mx = b.x - to.x, mz = b.z - to.z;
    if (Math.hypot(mx, mz) < 0.12) break;
    aim = { x: aim.x - mx, z: aim.z - mz };
  }
  return res;
}
function solveLandingOnce(from, to, speed, top, env, prefer, margin) {
  const dx = to.x - from.x, dz = to.z - from.z, D = Math.hypot(dx, dz) || 1, h = { x: dx / D, z: dz / D };
  const pts = [];
  for (let th = -0.25; th <= 1.2; th += 0.03) { const r = landSim(from, h, speed, top, th, env); if (r) pts.push({ th, e: r.dist - D, clear: r.clear }); }
  const roots = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if ((a.e <= 0) === (b.e <= 0)) continue;
    let lo = a.th, hi = b.th, elo = a.e, clear = a.clear;
    for (let k = 0; k < 11; k++) {
      const mid = (lo + hi) / 2, r = landSim(from, h, speed, top, mid, env);
      if (!r) break;
      if ((r.dist - D <= 0) === (elo <= 0)) { lo = mid; elo = r.dist - D; } else hi = mid;
      clear = r.clear;
    }
    roots.push({ th: (lo + hi) / 2, clear, flat: a.e <= 0 });
  }
  const good = roots.filter((r) => r.clear >= margin);
  const pick = prefer === 'high' ? (good.filter((r) => !r.flat).pop() || good.pop()) : good.find((r) => r.flat) || good[0];
  if (pick) return pack(h, speed, pick.th, 0, true, pick.clear);
  const fb = roots[0] || pts.reduce((m, p) => (Math.abs(p.e) < Math.abs(m.e) ? p : m), pts[0] || { th: 0.2, e: 99, clear: 0 });
  return pack(h, speed, fb.th, fb.e || 0, false, fb.clear);
}
