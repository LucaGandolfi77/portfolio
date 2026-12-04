import {
  ARENA_WIDTH,
  BRIDGE_HALF_WIDTH,
  BRIDGE_LEFT_X,
  BRIDGE_RIGHT_X,
  RIVER_Y_CENTER,
  RIVER_Y_MAX,
  RIVER_Y_MIN,
  clampArena,
  isInRiver,
} from './arena-map.ts';
import type { MutatorId, SimBridge, SimEntity } from './types.ts';

function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/**
 * Computes the next waypoint for a mobile unit.
 * - Infantry & Wheeled units MUST cross via intact bridges (rerouting to the surviving bridge,
 *   or waiting at the riverbank if both bridges are collapsed).
 * - Martian Walkers wade straight through the Thames at 0.8x speed.
 * - Air units fly unimpeded over river and bridges.
 */
export function computeMovementWaypoint(
  unit: SimEntity,
  target: SimEntity | null,
  bridges: readonly SimBridge[],
): { wx: number; wy: number; holdAtBank: boolean } {
  const isPlayer = unit.team === 'player';
  const defaultGoalX = unit.x < ARENA_WIDTH * 0.5 ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
  const defaultGoalY = isPlayer ? 29.0 : 3.0;

  const goalX = target ? target.x : defaultGoalX;
  const goalY = target ? target.y : defaultGoalY;

  const mustUseBridge = unit.movement === 'infantry' || unit.movement === 'wheeled';
  if (!mustUseBridge) {
    return { wx: goalX, wy: goalY, holdAtBank: false };
  }

  const unitOnSouthBank = unit.y < RIVER_Y_MIN;
  const unitOnNorthBank = unit.y > RIVER_Y_MAX;
  const goalOnNorthBank = goalY > RIVER_Y_MAX;
  const goalOnSouthBank = goalY < RIVER_Y_MIN;

  const needsToCrossRiver =
    (unitOnSouthBank && !goalOnSouthBank) ||
    (unitOnNorthBank && !goalOnNorthBank) ||
    isInRiver(unit.y);

  if (!needsToCrossRiver) {
    return { wx: goalX, wy: goalY, holdAtBank: false };
  }

  // If unit is already on a bridge deck, keep moving straight across
  const onLeftBridge = Math.abs(unit.x - BRIDGE_LEFT_X) <= BRIDGE_HALF_WIDTH;
  const onRightBridge = Math.abs(unit.x - BRIDGE_RIGHT_X) <= BRIDGE_HALF_WIDTH;
  const leftIntact = !bridges[0].destroyed;
  const rightIntact = !bridges[1].destroyed;

  if (isInRiver(unit.y) && ((onLeftBridge && leftIntact) || (onRightBridge && rightIntact))) {
    const exitY = isPlayer ? RIVER_Y_MAX + 0.6 : RIVER_Y_MIN - 0.6;
    return { wx: onLeftBridge ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X, wy: exitY, holdAtBank: false };
  }

  // Pick nearest intact bridge
  const intactBridges = bridges.filter((b) => !b.destroyed);
  if (intactBridges.length === 0) {
    // Both bridges collapsed: hold just before the riverbank until rebuilt
    const bankY = unit.y <= RIVER_Y_CENTER ? RIVER_Y_MIN - 0.55 : RIVER_Y_MAX + 0.55;
    const holdX = unit.x < ARENA_WIDTH * 0.5 ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
    const closeToBank = Math.abs(unit.y - bankY) < 0.35;
    return { wx: holdX, wy: bankY, holdAtBank: closeToBank };
  }

  let chosen = intactBridges[0];
  if (intactBridges.length > 1) {
    const d0 = distSq(unit.x, unit.y, intactBridges[0].x, intactBridges[0].y);
    const d1 = distSq(unit.x, unit.y, intactBridges[1].x, intactBridges[1].y);
    chosen = d0 <= d1 ? intactBridges[0] : intactBridges[1];
  }

  // Steer to the bridge approach first if not aligned with the span
  if (Math.abs(unit.x - chosen.x) > BRIDGE_HALF_WIDTH * 0.72) {
    const approachY = unit.y <= RIVER_Y_CENTER ? RIVER_Y_MIN - 0.45 : RIVER_Y_MAX + 0.45;
    return { wx: chosen.x, wy: approachY, holdAtBank: false };
  }

  const acrossY = unit.y <= RIVER_Y_CENTER ? RIVER_Y_MAX + 0.65 : RIVER_Y_MIN - 0.65;
  return { wx: chosen.x, wy: acrossY, holdAtBank: false };
}

export function stepEntityMovement(
  unit: SimEntity,
  target: SimEntity | null,
  allEntities: readonly SimEntity[],
  bridges: readonly SimBridge[],
  dt: number,
  mutator: MutatorId,
): void {
  unit.inRiver = isInRiver(unit.y);

  if (unit.category === 'building' || unit.speed <= 0 || unit.stunTimer > 0) {
    unit.vx = 0;
    unit.vy = 0;
    return;
  }

  // Check if target is already in attack range
  if (target) {
    const dist = Math.hypot(target.x - unit.x, target.y - unit.y) - target.radius;
    if (dist <= unit.range) {
      unit.vx = 0;
      unit.vy = 0;
      unit.facing = Math.atan2(target.y - unit.y, target.x - unit.x);
      unit.sprintTimer = 0;
      unit.chargeReady = false;
      return;
    }
  }

  const { wx, wy, holdAtBank } = computeMovementWaypoint(unit, target, bridges);
  if (holdAtBank) {
    unit.vx = 0;
    unit.vy = 0;
    unit.sprintTimer = 0;
    unit.chargeReady = false;
    return;
  }

  const dx = wx - unit.x;
  const dy = wy - unit.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    unit.vx = 0;
    unit.vy = 0;
    return;
  }

  let effectiveSpeed = unit.speed;
  if (unit.movement === 'walker' && unit.inRiver) {
    effectiveSpeed *= 0.8; // Walkers wade across Thames at 80% speed
  }
  if (unit.movement === 'air' && mutator === 'airArmada') {
    effectiveSpeed *= 1.25;
  }
  if (unit.slowTimer > 0) {
    effectiveSpeed *= 0.7; // Red Weed 30% slow
  }

  // Steam Lancers charge mechanic (3s sprint => 2x impact)
  if (unit.special === 'charge') {
    unit.sprintTimer += dt;
    if (unit.sprintTimer >= 3.0) {
      unit.chargeReady = true;
      effectiveSpeed *= 1.25;
    }
  }

  let vx = (dx / len) * effectiveSpeed;
  let vy = (dy / len) * effectiveSpeed;

  // Soft separation from nearby same-layer units
  let sepX = 0;
  let sepY = 0;
  const isAir = unit.movement === 'air';
  for (let i = 0; i < allEntities.length; i++) {
    const other = allEntities[i];
    if (other.uid === unit.uid || other.hp <= 0) continue;
    if ((other.movement === 'air') !== isAir) continue;
    const ox = unit.x - other.x;
    const oy = unit.y - other.y;
    const minSep = unit.radius + other.radius;
    const d2 = ox * ox + oy * oy;
    if (d2 > 0.0001 && d2 < minSep * minSep) {
      const d = Math.sqrt(d2);
      const push = ((minSep - d) / minSep) * 1.4;
      sepX += (ox / d) * push;
      sepY += (oy / d) * push;
    }
  }

  vx += sepX;
  vy += sepY;

  const clamped = clampArena(unit.x + vx * dt, unit.y + vy * dt);
  unit.x = clamped.x;
  unit.y = clamped.y;
  unit.vx = vx;
  unit.vy = vy;
  unit.facing = Math.atan2(vy, vx);
}
