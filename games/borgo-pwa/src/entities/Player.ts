import type { CollisionWorld } from '../data/colliders';
import { moveAndCollide } from '../world/Navigation';
import type { Point } from '../content/catalog';
const WALK_SPEED = 3.15;
export const RUN_SPEED = 5.45;
const ACCELERATION = 13;
export const JUMP_SPEED = 5.1;
const GRAVITY = 16.5;
export const PLAYER_RADIUS = 0.34;

interface Body {
  position: Point & { y: number };
  velocity: Point;
  radius: number;
  speed: number;
  facing: number;
  grounded: boolean;
  verticalVelocity: number;
}
export function stepPlayer(
  body: Body,
  dt: number,
  axis: Point,
  run: boolean,
  cameraYaw: number,
  world: CollisionWorld,
  speedMultiplier = 1
) {
  let ax = axis.x;
  let az = axis.z;
  const magnitude = Math.hypot(ax, az);
  if (magnitude > 1) {
    ax /= magnitude;
    az /= magnitude;
  }

  const forwardX = -Math.sin(cameraYaw);
  const forwardZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);
  const maxSpeed = (run ? RUN_SPEED : WALK_SPEED) * speedMultiplier;

  const targetX = (rightX * ax + forwardX * az) * maxSpeed;
  const targetZ = (rightZ * ax + forwardZ * az) * maxSpeed;
  const blend = Math.min(1, ACCELERATION * dt);
  body.velocity.x += (targetX - body.velocity.x) * blend;
  body.velocity.z += (targetZ - body.velocity.z) * blend;

  const speedSq = body.velocity.x * body.velocity.x + body.velocity.z * body.velocity.z;
  body.speed = Math.sqrt(speedSq);

  const dx = body.velocity.x * dt;
  const dz = body.velocity.z * dt;
  const stepLength = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(stepLength / 0.16));

  for (let i = 0; i < steps; i++) {
    const moved = moveAndCollide(body.position, { x: dx / steps, z: dz / steps }, body.radius, world);
    body.position.x = moved.x;
    body.position.z = moved.z;
    if (moved.collided) {
      body.velocity.x *= 0.72;
      body.velocity.z *= 0.72;
    }
  }

  if (!body.grounded) {
    body.verticalVelocity -= GRAVITY * dt;
    body.position.y += body.verticalVelocity * dt;
    if (body.position.y <= 0) {
      body.position.y = 0;
      body.verticalVelocity = 0;
      body.grounded = true;
    }
  }

  if (body.speed > 0.16) {
    const targetFacing = Math.atan2(body.velocity.x, body.velocity.z);
    let delta = targetFacing - body.facing;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    body.facing += delta * Math.min(1, dt * 11);
  }
}
