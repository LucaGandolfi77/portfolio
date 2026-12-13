/* Flight model: pure functions over a plain bird object. Controls come in as {climb, yaw, roll, dive} in -1..1 (dive is a boolean),
 * whatever their source (arms, keyboard, finger). No allocations per step. */
import { clamp, wrapAngle } from './util.js';
import { terrainH, WATER_Y, WORLD_R, MAX_Y } from './terrain.js';

export const TUNING = {
  cruise: 16, cruiseGain: 7, dive: 46, glide: 11,
  grace: 3.0,                  // seconds of crash immunity after take-off
  spawnY: 95,
  crashMargin: 1.2,
  turnRoll: 1.0, turnYaw: 1.15,   // rad/s at full bank / full yaw input (0.1.0 used 1.35 and 1.7: loops at full lock)
  edgeStart: 0.86,             // fraction of WORLD_R where the world starts to steer you back
};

export function createBird() {
  return { x: 0, y: TUNING.spawnY, z: 0, yaw: 0, pitch: 0, roll: 0, speed: 16, flap: 0, stamina: 100, exhausted: false, ground: 999, edge: 0, crashed: false, vy: 0, warn: 0 };
}

export function resetBird(b) {
  b.x = 0; b.y = TUNING.spawnY; b.z = 0; b.yaw = 0; b.pitch = 0; b.roll = 0; b.speed = 16; b.flap = 0;
  b.stamina = 100; b.exhausted = false; b.ground = 999; b.edge = 0; b.crashed = false; b.vy = 0; b.warn = 0;
  return b;
}

/** 0 (calm) .. 1 (hard): grows with the rings collected in the run. */
export const difficulty = (rings) => clamp(rings / 36, 0, 1);
/** Human level shown on the HUD: 1 + one per six rings, capped at 7. */
export const levelFor = (rings) => Math.min(7, 1 + Math.floor(rings / 6));

/**
 * Advance the bird by dt seconds.
 * env: { d (difficulty 0..1), grace (seconds left), lift (m/s of rising air), regen (stamina per second from rising air) }
 * Returns 'crash' on touching the ground, otherwise null.
 */
export function stepBird(b, c, dt, env) {
  const d = env.d || 0;
  const wasExhausted = b.exhausted;
  b.exhausted = b.stamina <= 0;
  const dive = !!c.dive && !b.exhausted;

  const cruise = TUNING.cruise + TUNING.cruiseGain * d;
  const targetSpeed = dive ? TUNING.dive : b.exhausted ? TUNING.glide : cruise + (1 - Math.abs(c.climb)) * 4;
  b.speed += (targetSpeed - b.speed) * Math.min(1, 2.2 * dt);

  const targetPitch = b.exhausted
    ? clamp(-0.18 + c.climb * 0.25, -0.5, 0.2)
    : clamp(c.climb * 0.85 - (dive ? 1.3 : 0), -1.1, 0.7);
  b.pitch += (targetPitch - b.pitch) * Math.min(1, 4 * dt);

  const targetRoll = c.roll * 0.9 * (dive ? 0.35 : 1);
  b.roll += (targetRoll - b.roll) * Math.min(1, 5 * dt);

  // bank-to-turn plus direct yaw input (positive = right, as seen on screen)
  let yawRate = -(b.roll * TUNING.turnRoll + c.yaw * TUNING.turnYaw);

  // the edge of the world gently turns you back towards the middle
  const dist = Math.hypot(b.x, b.z);
  const edgeAt = WORLD_R * TUNING.edgeStart;
  b.edge = dist > edgeAt ? clamp((dist - edgeAt) / (WORLD_R - edgeAt), 0, 1) : 0;
  if (b.edge > 0) yawRate += wrapAngle(Math.atan2(-b.x, -b.z) - b.yaw) * b.edge * 2.2;
  b.yaw = wrapAngle(b.yaw + yawRate * dt);

  const cp = Math.cos(b.pitch);
  const step = b.speed * dt;
  b.x += Math.sin(b.yaw) * cp * step;
  b.z += Math.cos(b.yaw) * cp * step;
  b.y += Math.sin(b.pitch) * step;
  const climbRate = (b.exhausted ? 2.5 : 9) * c.climb;
  const lift = env.lift || 0;
  const sink = b.exhausted ? -6 * (1 - Math.min(1, lift / 8)) : 0;
  b.vy = climbRate + lift + sink;
  b.y += b.vy * dt;
  if (b.y > MAX_Y - 14) b.y -= (b.y - (MAX_Y - 14)) * Math.min(1, 3 * dt);   // soft ceiling
  if (b.y > MAX_Y) b.y = MAX_Y;

  // stamina ("fiato"): climbing and diving cost, rising air and rings give it back
  const drain = (0.9 + 1.1 * Math.max(0, c.climb) + (dive ? 0.5 : 0)) * (1 + 0.5 * d);
  b.stamina = clamp(b.stamina - drain * dt + (env.regen || 0) * dt, 0, 100);
  if (!wasExhausted && b.stamina <= 0) b.exhausted = true;
  if (wasExhausted && b.stamina > 12) b.exhausted = false;

  b.flap += dt * (dive ? 4 : 9 + 3 * Math.abs(c.climb) + (b.exhausted ? -3 : 0));

  const ground = Math.max(terrainH(b.x, b.z), WATER_Y - 0.4);
  b.ground = b.y - ground;
  if ((env.grace || 0) <= 0 && b.y <= ground + TUNING.crashMargin) {
    b.y = ground + 0.5;
    b.crashed = true;
    return 'crash';
  }
  return null;
}

export function addStamina(b, n) { b.stamina = clamp(b.stamina + n, 0, 100); if (b.stamina > 12) b.exhausted = false; }
