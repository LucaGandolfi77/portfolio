/* A 5" quad at a fixed step. Y up, nose -Z, right +X.
 * Sticks: throttle 0..1; yaw, pitch, roll -1..1 (positive = turn right, push forward, roll right).
 * P1 models collective thrust and rate response; per-motor mixing comes with damage (P8). */
import { clamp, fromYaw, rotate, spin, vec } from './math.js';
import { rate } from './rates.js';

export const STEP = 1 / 240;
export const SPEC = {
  mass: 0.65, gravity: 9.81, twr: 4, motorLag: 0.045, rateLag: 0.035, radius: 0.18,
  drag: { x: 0.016, y: 0.034, z: 0.012 }, linear: 0.09,
  capacity: 150,           // seconds of hover-equivalent flight
  cells: 6, crashSpeed: 5.5
};
export const MODES = ['assist', 'angle', 'horizon', 'acro'];
const TILT = { assist: 28 * Math.PI / 180, angle: 45 * Math.PI / 180, horizon: 50 * Math.PI / 180 };
const RAD = Math.PI / 180;

const up = vec(), want = vec(), local = vec(), force = vec(), UP = vec(0, 1, 0);

export function createQuad(spawn = vec(0, SPEC.radius, 0), yaw = 0) {
  return {
    pos: vec(spawn.x, spawn.y, spawn.z), prev: vec(spawn.x, spawn.y, spawn.z), vel: vec(),
    q: fromYaw(yaw), omega: vec(), motor: 0, charge: 1, voltage: SPEC.cells * 4.2,
    armed: false, crashed: false, time: 0, wash: 0, holdY: spawn.y
  };
}

/* Arming needs the throttle down (assist holds height by itself). */
export function arm(quad, throttle, mode) {
  if (quad.crashed || quad.charge <= 0) return false;
  if (mode !== 'assist' && throttle > 0.06) return false;
  quad.armed = true;
  quad.holdY = quad.pos.y;
  return true;
}

/* rate (rad/s, body) that turns the craft towards a tilt of `pitch` forward and `roll` right */
function levelRate(quad, pitch, roll, out) {
  want.x = -Math.sin(roll) * Math.cos(pitch);
  want.y = Math.cos(roll) * Math.cos(pitch);
  want.z = Math.sin(pitch);
  rotate(quad.q, UP, up, true);
  const k = 7;
  out.x = k * (want.y * up.z - want.z * up.y);
  out.y = 0;
  out.z = k * (want.x * up.y - want.y * up.x);
  // upside down the cross product vanishes: keep rolling until it no longer does
  if (up.x * want.x + up.y * want.y + up.z * want.z < -0.9) out.z += k;
  return out;
}

const target = vec(), level = vec();

export function step(quad, input, { mode, rates }, dt = STEP) {
  const { throttle = 0, yaw = 0, pitch = 0, roll = 0 } = input;
  const flying = quad.armed && !quad.crashed;
  quad.time += dt;
  Object.assign(quad.prev, quad.pos);

  let cmd = 0;
  if (flying) {
    const yawRate = -rate(yaw, rates) * rates.yawScale * RAD;
    if (mode === 'acro') {
      target.x = -rate(pitch, rates) * RAD;
      target.y = yawRate;
      target.z = -rate(roll, rates) * RAD;
    } else if (mode === 'horizon') {
      const stick = clamp(Math.max(Math.abs(pitch), Math.abs(roll)), 0, 1);
      const hold = 1 - stick * stick;
      levelRate(quad, pitch * TILT.horizon, roll * TILT.horizon, level);
      target.x = level.x * hold - rate(pitch, rates) * RAD * (1 - hold);
      target.y = yawRate;
      target.z = level.z * hold - rate(roll, rates) * RAD * (1 - hold);
    } else {
      // assist: one thumb steers, the roll stick also turns
      const turn = mode === 'assist' ? clamp(yaw + roll * 0.7, -1, 1) : yaw;
      const bank = mode === 'assist' ? roll * 0.6 : roll;
      levelRate(quad, pitch * TILT[mode], bank * TILT[mode], level);
      target.x = level.x;
      target.y = -rate(turn, rates) * rates.yawScale * RAD * (mode === 'assist' ? 0.45 : 1);
      target.z = level.z;
    }
    if (mode === 'assist') {
      const lift = throttle - 0.5;
      if (Math.abs(lift) > 0.08) quad.holdY = quad.pos.y;
      const climb = Math.abs(lift) > 0.08 ? lift * 10 : clamp((quad.holdY - quad.pos.y) * 2, -3, 3);
      rotate(quad.q, UP, up);
      const accel = (quad.gravity ?? SPEC.gravity) + clamp((climb - quad.vel.y) * 5, -7, 12);
      cmd = Math.sqrt(clamp(accel / Math.max(0.4, up.y) / (SPEC.gravity * SPEC.twr * sag(quad)), 0, 1));
    } else {
      cmd = clamp(throttle, 0, 1);
      cmd = 0.04 + cmd * 0.96;       // idle keeps the props turning
    }
    const k = 1 - Math.exp(-dt / SPEC.rateLag);
    quad.omega.x += (target.x - quad.omega.x) * k;
    quad.omega.y += (target.y - quad.omega.y) * k;
    quad.omega.z += (target.z - quad.omega.z) * k;
  } else {
    const fade = Math.exp(-dt * 2);
    quad.omega.x *= fade; quad.omega.y *= fade; quad.omega.z *= fade;
  }
  quad.motor += (cmd - quad.motor) * (1 - Math.exp(-dt / SPEC.motorLag));

  // prop wash: falling fast through your own air shakes the craft (deterministic)
  rotate(quad.q, quad.vel, local, true);
  quad.wash = flying ? clamp((-local.y - 3) / 6, 0, 1) * clamp(quad.motor * 2, 0, 1) : 0;
  if (quad.wash > 0) {
    quad.omega.x += Math.sin(quad.time * 83) * quad.wash * 9 * dt;
    quad.omega.z += Math.sin(quad.time * 67 + 1.7) * quad.wash * 9 * dt;
  }
  spin(quad.q, quad.omega, dt);

  // forces in the body frame: thrust along +Y and drag larger when flat to the wind
  let thrust = quad.motor * quad.motor * SPEC.mass * SPEC.gravity * SPEC.twr * sag(quad) * (1 - quad.wash * 0.18);
  const height = quad.pos.y - SPEC.radius;
  if (height < 0.25) thrust *= 1 + 0.12 * (1 - Math.max(0, height) / 0.25);    // ground effect
  const thick = quad.drag ?? 1;      // 0 on the Moon, high in the breathable sea
  force.x = -local.x * (SPEC.linear + SPEC.drag.x * Math.abs(local.x)) * thick;
  force.y = thrust - local.y * (SPEC.linear + SPEC.drag.y * Math.abs(local.y)) * thick;
  force.z = -local.z * (SPEC.linear + SPEC.drag.z * Math.abs(local.z)) * thick;
  rotate(quad.q, force, force);
  quad.vel.x += force.x / SPEC.mass * dt;
  quad.vel.y += (force.y / SPEC.mass - (quad.gravity ?? SPEC.gravity)) * dt;
  quad.vel.z += force.z / SPEC.mass * dt;
  quad.pos.x += quad.vel.x * dt;
  quad.pos.y += quad.vel.y * dt;
  quad.pos.z += quad.vel.z * dt;

  if (quad.armed) {
    quad.charge = Math.max(0, quad.charge - (0.1 + 3.6 * quad.motor * quad.motor) * dt / SPEC.capacity);
    if (quad.charge === 0) quad.armed = false;
  }
  quad.voltage = SPEC.cells * (3.4 + 0.8 * quad.charge - 0.35 * quad.motor * quad.motor);
}

/* thrust fades as the battery empties, and a payload takes its share */
export function sag(quad) {
  return (0.72 + 0.28 * Math.min(1, quad.charge * 1.6)) / (1 + (quad.load ?? 0));
}
