/** Colombe: movement, climbing, tools in hand. */
import { clamp, damp, angDiff, turnTo, dist2, yawTo } from '../core/math.js';
import { PLAYER as P } from '../data/rules.js';
import { TOOLS, NOTE_FROM, NOTE_LEN, MELEE } from '../data/tools.js';

export function makePlayer(x, y, z, yaw) {
  return { x, y, z, yaw, vx: 0, vy: 0, vz: 0, speed: 0, state: 'ground', t: 0, crouch: false, hp: P.hp, hpMax: P.hp, focus: 100, inv: 0, tool: 'cannetta', essence: 'gelo', held: 0, aiming: false, aimYaw: yaw, aimPitch: 0, cool: 0, listen: 0, listenCd: 0, dodges: 2, dodgeCd: 0, hurtT: 0, safe: { x, y, z }, lineA: null, move: null, stillT: 0, golden: 0, spray: 0, fallY: y, combo: 0 };
}

/** Which voice the cannetta sings after `held` seconds: -1 before the first. */
export const noteAt = (held, len = NOTE_LEN) => (held < NOTE_FROM ? -1 : Math.floor((held - NOTE_FROM) / len) % 3);
export const notePhase = (held, len = NOTE_LEN) => (held < NOTE_FROM ? held / NOTE_FROM : ((held - NOTE_FROM) / len) % 1);

/** Shoulder camera shared by the drawing and by the shots, so that what is under the reticle is what gets hit. */
export function aimCamera(p, yaw, pitch, o = {}) {
  const s = Math.sin(yaw), c = Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), side = o.side ?? 0.62, back = o.back ?? 2.3, up = o.up ?? (p.crouch ? 1.15 : 1.62);
  o.x = p.x - c * side - s * cp * back; o.y = p.y + up - sp * back; o.z = p.z + s * side - c * cp * back;
  o.dx = s * cp; o.dy = sp; o.dz = c * cp;
  return o;
}

export function stepPlayer(sim, inp, dt) {
  const p = sim.player, w = sim.world;
  p.t += dt; p.inv = Math.max(0, p.inv - dt); p.cool = Math.max(0, p.cool - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.golden = Math.max(0, p.golden - dt);
  p.listenCd = Math.max(0, p.listenCd - dt); p.listen = Math.max(0, p.listen - dt);
  if (p.dodges < sim.stat.dodges) { p.dodgeCd -= dt; if (p.dodgeCd <= 0) { p.dodges++; p.dodgeCd = 1.5; } }
  if (p.state === 'down') return;
  const mag = clamp(Math.hypot(inp.mx, inp.mz)), dir = mag > 0.05 ? Math.atan2(inp.mx, inp.mz) : p.yaw;

  // ── scripted moves ──
  if (p.state === 'vault' || p.state === 'zip') {
    const m = p.move; m.t += dt / m.dur; const t = clamp(m.t);
    if (p.state === 'vault') { const up = clamp(t * 1.7), over = clamp((t - 0.45) / 0.55); p.y = m.a.y + (m.b.y - m.a.y) * (up * up * (3 - 2 * up)); p.x = m.a.x + (m.b.x - m.a.x) * over; p.z = m.a.z + (m.b.z - m.a.z) * over; } else { p.x = m.a.x + (m.b.x - m.a.x) * t; p.z = m.a.z + (m.b.z - m.a.z) * t; p.y = m.a.y + (m.b.y - m.a.y) * t - Math.sin(t * Math.PI) * m.sag - 2.1; }
    if (t >= 1 || (p.state === 'zip' && inp.dodge && t > 0.1)) { if (p.state === 'zip') { p.vx = Math.sin(p.yaw) * 5; p.vz = Math.cos(p.yaw) * 5; p.vy = 0; p.fallY = p.y; set(p, 'air'); } else { p.speed = Math.min(p.speed, 3); set(p, 'ground'); } p.move = null; }
    return;
  }
  if (p.state === 'climb') {
    const c = p.move, out = Math.sin(c.yaw), oz = Math.cos(c.yaw);
    // up on the stick climbs; without input Colombe holds on
    const into = mag > 0.2 ? -(inp.mx * out + inp.mz * oz) : 0, v = Math.abs(into) > 0.25 ? Math.sign(into) : mag > 0.5 ? 1 : 0;
    p.climbV = v; p.y += v * sim.stat.climb * dt; p.x = damp(p.x, c.x + out * 0.3, 12, dt); p.z = damp(p.z, c.z + oz * 0.3, 12, dt); p.yaw = c.yaw + Math.PI;
    if (inp.dodge || p.y <= c.y0 + 0.02 && v < 0) { p.x += out * 0.4; p.z += oz * 0.4; p.vx = p.vz = p.vy = 0; p.fallY = p.y; set(p, 'air'); p.move = null; return; }
    if (p.y >= c.y1 - 1.2) { const tx = c.x - out * 0.62, tz = c.z - oz * 0.62; startVault(p, { x: tx, y: w.ground(tx, tz, c.y1 + 0.6), z: tz }, 0.75); }
    return;
  }
  if (p.state === 'busy') { // kneeling over a machine, picking herbs, tuning
    const b = p.busy; if (b.t !== undefined) { b.t += dt; if (b.t >= b.dur) { const f = b.done; p.busy = null; set(p, 'ground'); f(); return; } }
    if (inp.dodge && b.cancel !== false) { p.busy = null; sim.tune = null; set(p, 'ground'); }
    if (b.face) p.yaw = turnTo(p.yaw, yawTo(p, b.face), 8 * dt);
    p.speed = damp(p.speed, 0, 12, dt);
    return;
  }
  if (p.state === 'ride') return sim.stepRide(inp, dt);

  // ── orders ──
  if (inp.crouch && p.state === 'ground') { p.crouch = !p.crouch; sim.emit('crouch', { on: p.crouch }); }
  if (inp.listen && p.listenCd <= 0) { p.listen = sim.stat.listenT; p.listenCd = 1.2; sim.listen(); }
  if (inp.tool) p.tool = inp.tool;
  if (inp.essence) p.essence = inp.essence;
  if (inp.heal) sim.heal();
  if (inp.dodge && p.state !== 'dodge' && p.dodges > 0 && p.state !== 'melee' || inp.dodge && p.state === 'melee' && p.t > 0.12 && p.dodges > 0) {
    p.dodges--; p.dodgeCd = Math.max(p.dodgeCd, 1.5) || 1.5; p.crouch = false; p.held = 0;
    const d = mag > 0.05 ? dir : p.aiming ? p.aimYaw + Math.PI : p.yaw;
    p.vx = Math.sin(d) * P.dodge; p.vz = Math.cos(d) * P.dodge; p.dodgeYaw = d; if (!p.aiming) p.yaw = d; p.inv = Math.max(p.inv, P.iframes); set(p, 'dodge'); sim.emit('dodge', { x: p.x, z: p.z }); sim.noise(p.x, p.z, 5);
  }

  // ── aim, charge, shoot ──
  const tool = TOOLS[p.tool], canAim = p.state === 'ground' || p.state === 'air' || p.state === 'dodge';
  p.aimYaw = inp.yaw; p.aimPitch = inp.pitch;
  const wants = inp.fire && canAim && p.cool <= 0 && p.state !== 'melee';
  p.aiming = (inp.fire || inp.aim) && canAim;
  if (p.tool === 'mantice') { p.held = wants ? p.held + dt : 0; if (wants) sim.spray(dt); else p.spray = 0; }
  else if (wants) { p.held += dt / sim.timeScale; }
  else if (p.held > 0) { if (canAim && !inp.cancel) sim.shoot(p.held); p.held = 0; }
  if (p.aiming) p.yaw = turnTo(p.yaw, p.aimYaw, 14 * dt);

  // ── wrench ──
  if (inp.melee && p.state === 'ground' && !p.aiming) { p.combo = p.t < 0.6 && p.state === 'melee' ? 1 - p.combo : 1 - p.combo; p.struck = false; set(p, 'melee'); const m = sim.nearestMachine(p, 3.2); if (m) p.yaw = yawTo(p, m); sim.emit('swing', { n: p.combo }); }
  if (p.state === 'melee') { if (!p.struck && p.t >= MELEE.wind) { p.struck = true; sim.melee(); } if (p.t >= MELEE.wind + MELEE.rec) set(p, 'ground'); }

  // ── on foot ──
  const run = mag > 0.72 && !p.aiming && !p.crouch;
  let top = p.crouch ? P.crouch * sim.stat.sneak : p.aiming ? P.aim : run ? P.run * sim.stat.run : P.walk * clamp(mag * 1.3, 0.3, 1);
  if (p.state === 'melee') top *= 0.25;
  if (p.state === 'dodge') {
    const k = 1 - p.t / P.dodgeT; p.vx = Math.sin(p.dodgeYaw) * P.dodge * (0.45 + 0.55 * k); p.vz = Math.cos(p.dodgeYaw) * P.dodge * (0.45 + 0.55 * k);
    if (p.t >= P.dodgeT) set(p, 'ground');
  } else if (p.state !== 'air') {
    const tx = mag > 0.05 ? Math.sin(dir) * top : 0, tz = mag > 0.05 ? Math.cos(dir) * top : 0, k = mag > 0.05 ? 11 : 14;
    p.vx = damp(p.vx, tx, k, dt); p.vz = damp(p.vz, tz, k, dt);
    if (!p.aiming && mag > 0.05 && p.state === 'ground') p.yaw = turnTo(p.yaw, dir, (run ? 9 : 11) * dt);
  } else { p.vx += inp.mx * 5 * dt; p.vz += inp.mz * 5 * dt; }
  p.speed = Math.hypot(p.vx, p.vz); p.running = run && p.speed > 3.6;

  const ox = p.x, oz = p.z;
  p.x += p.vx * dt; p.z += p.vz * dt;
  const wall = w.resolve(p, P.r, p.crouch ? P.crouchH : P.h);
  for (const m of sim.machines) if (!m.gone && m.state !== 'dead') { const d = dist2(p, m), r = m.def.radius + P.r; if (d < r && p.y < m.y + m.def.height && p.y + 1.6 > m.y) { const k = (r - d) / (d || 1); p.x += (p.x - m.x) * k; p.z += (p.z - m.z) * k; } }

  if (p.state === 'air') {
    p.vy -= P.gravity * dt; p.y += p.vy * dt;
    if (wall && p.vy < 2 && mag > 0.3) { const v = findLedge(sim, Math.atan2(p.vx || inp.mx, p.vz || inp.mz), 2.2, -0.2); if (v) { startVault(p, v, 0.5); sim.emit('grab', p); return; } }
    const g = w.ground(p.x, p.z, p.y + 0.3, 0.3);
    if (p.vy <= 0 && p.y <= g) {
      p.y = g; const drop = p.fallY - g; set(p, 'ground');
      const wat = w.water(p.x, p.z); if (g < wat) return splash(sim);
      sim.emit('land', { x: p.x, y: g, z: p.z, drop });
      if (drop > 1.5 && !p.crouch) sim.noise(p.x, p.z, 4 + drop);
      { const lim = 8.5 + (sim.stat.fall || 0); if (drop > lim) sim.hurt((drop - lim) * 7 + 8, null, 0); }
    } else if (g < w.water(p.x, p.z) && p.y < w.water(p.x, p.z)) return splash(sim);
  } else {
    const g = w.ground(p.x, p.z, p.y);
    if (g < p.y - 0.6) {
      const wet = w.water(p.x, p.z) > g, fast = p.speed > 4 || p.state === 'dodge';
      const leap = fast ? findLanding(sim, Math.atan2(p.vx, p.vz), p.y) : null;
      if (!fast && p.y - g > 1.3 || (wet || p.y - g > 7) && !leap) { p.x = ox; p.z = oz; p.vx = p.vz = 0; w.resolve(p, P.r, P.h); if (w.ground(p.x, p.z, p.y) < p.y - 0.6) { p.x = p.safe.x; p.z = p.safe.z; p.y = p.safe.y; } } else {
        if (p.state === 'dodge') p.dodgeCd = Math.max(p.dodgeCd, 0.6);
        set(p, 'air'); p.fallY = p.y;
        if (leap) { p.vy = leap.vy; p.vx = Math.sin(leap.yaw) * leap.v; p.vz = Math.cos(leap.yaw) * leap.v; sim.emit('leap', { x: p.x, y: p.y, z: p.z }); } else p.vy = fast ? 2.4 : 0;
      }
    } else {
      p.y = g > p.y ? damp(p.y, g, 22, dt) : damp(p.y, g, 26, dt);
      p.stillT += dt; if (p.stillT > 0.5) { p.stillT = 0; p.safe = { x: ox, y: g, z: oz }; }
      // running into something low: over it
      if (wall && mag > 0.6 && p.state === 'ground' && !p.aiming) { p.pushT = (p.pushT || 0) + dt; if (p.pushT > (run ? 0.05 : 0.22)) { const v = findLedge(sim, dir, run ? 2 : 1.35, 0.5); if (v) { p.pushT = 0; startVault(p, v, 0.32 + (v.y - p.y) * 0.17); sim.emit('grab', p); return; } } } else p.pushT = 0;
    }
  }
  // footsteps are heard
  if (p.state === 'ground' && p.speed > 0.6) { p.stride = (p.stride || 0) + p.speed * dt; const len = p.running ? 2.3 : 1.5; if (p.stride > len) { p.stride = 0; const k = p.crouch ? 0 : p.running ? 8.5 : 3; sim.emit('step', { x: p.x, y: p.y, z: p.z, run: p.running, soft: p.crouch, on: w.lastGround?.kind || 'cobble' }); if (k) sim.noise(p.x, p.z, k * sim.stat.quiet, true); } }
}

const set = (p, s) => { p.state = s; p.t = 0; };
function splash(sim) { const p = sim.player; sim.emit('splash', { x: p.x, y: p.y, z: p.z }); p.x = p.safe.x; p.y = p.safe.y; p.z = p.safe.z; p.vx = p.vy = p.vz = 0; set(p, 'ground'); sim.hurt(10, null, 0, true); }
export function startVault(p, to, dur) { p.move = { a: { x: p.x, y: p.y, z: p.z }, b: to, t: 0, dur, high: to.y - p.y > 1.4 }; p.vx = p.vz = p.vy = 0; p.held = 0; set(p, 'vault'); }

/** A ledge in front, between min and max above the feet, with room to stand on. */
export function findLedge(sim, yaw, max, min) {
  const p = sim.player, w = sim.world, s = Math.sin(yaw), c = Math.cos(yaw);
  for (const d of [0.55, 0.8]) {
    const x = p.x + s * d, z = p.z + c * d, g = w.ground(x, z, p.y + max, 0);
    if (g - p.y < min || g - p.y > max) continue;
    const q = { x: p.x + s * (d + 0.25), y: g, z: p.z + c * (d + 0.25) }; if (Math.abs(w.ground(q.x, q.z, g + 0.1, 0) - g) > 0.2) { q.x = x; q.z = z; }
    const t = { x: q.x, y: g, z: q.z }; w.resolve(t, 0.2, 1.5); if (Math.hypot(t.x - q.x, t.z - q.z) > 0.25) continue;
    return q;
  }
  return null;
}

/** Something to land on along the run-up: a roof across the lane, a lower terrace. Returns the leap that gets there. */
function findLanding(sim, yaw, y) {
  const p = sim.player, w = sim.world, G = P.gravity, vy = P.jump;
  for (const da of [0, 0.18, -0.18]) {
    const s = Math.sin(yaw + da), c = Math.cos(yaw + da);
    for (let d = 1.6; d < 7.6; d += 0.3) {
      const g = w.ground(p.x + s * d, p.z + c * d, y + 1.1, 0);
      if (g < y - 5 || g < w.water(p.x + s * d, p.z + c * d)) continue;
      const g2 = w.ground(p.x + s * (d + 0.6), p.z + c * (d + 0.6), y + 1.1, 0); if (Math.abs(g2 - g) > 0.4) continue;
      const disc = vy * vy - 2 * G * (g - y); if (disc < 0) continue;
      const v = (d + 0.7) / ((vy + Math.sqrt(disc)) / G); if (v > 9.6) return null;
      return { yaw: yaw + da, v: Math.max(v, 4), vy };
    }
  }
  return null;
}
