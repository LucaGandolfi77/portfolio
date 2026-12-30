/* Pinball Classic 3D — deterministic fixed-step planar pinball physics */

import { BALL_R, TABLE_H, TABLE_W, tableLayout } from './tables.js';

export const FIXED_DT = 1 / 120;
export const GRAVITY = 260;
export const MAX_SPEED = 950;
export const FLIPPER_SPEED = 19;
export const LANE_BALL = Object.freeze({ x: 95, y: 146 });
export const LANE_GATE_Y = 38;

function buildWalls() {
  const walls = [];
  const add = (x1, y1, x2, y2, restitution = 0.55) => walls.push({ x1, y1, x2, y2, restitution });
  // Top arc around center (50, 50), radius 50.
  const steps = 22;
  for (let i = 0; i < steps; i += 1) {
    const a1 = Math.PI + (Math.PI * i) / steps;
    const a2 = Math.PI + (Math.PI * (i + 1)) / steps;
    add(50 + Math.cos(a1) * 50, 50 + Math.sin(a1) * 50, 50 + Math.cos(a2) * 50, 50 + Math.sin(a2) * 50, 0.62);
  }
  // Left outer wall and inlane guide (ends just above the left flipper).
  add(0, 50, 0, 132);
  add(0, 132, 26, 136);
  // Right outer lane wall, lane divider and right inlane guide.
  add(100, 50, 100, TABLE_H);
  add(90, 35, 90, TABLE_H);
  add(90, 132, 74, 136);
  return walls;
}

function makeFlipper(side) {
  const isLeft = side === 'left';
  return {
    side,
    pivotX: isLeft ? 30 : 70,
    pivotY: 138,
    length: 15,
    radius: 2.3,
    restAngle: isLeft ? 0.5 : Math.PI - 0.5,
    activeAngle: isLeft ? -0.45 : Math.PI + 0.45,
    angle: isLeft ? 0.5 : Math.PI - 0.5,
    omega: 0,
    pressed: false
  };
}

function makeCircle(obj, kind) {
  return { ...obj, kind: kind || obj.kind, active: true, cooldown: 0, flash: 0 };
}

function makeSensor(obj) {
  return { ...obj, active: true, cooldown: 0, flash: 0, captures: Boolean(obj.captures) };
}

export function createPhysicsState(table) {
  const layout = tableLayout(table);
  let nextBallId = 1;
  const state = {
    tableId: table.id,
    time: 0,
    simTime: 0,
    accumulator: 0,
    timeScale: 1,
    currentX: 0,
    tiltedUntil: 0,
    nudgeTimes: [],
    nudgeCooldown: 0,
    flippers: { left: makeFlipper('left'), right: makeFlipper('right') },
    walls: buildWalls(),
    objects: [
      ...layout.slings.map((obj) => makeCircle(obj, 'sling')),
      ...layout.bumpers.map((obj) => makeCircle(obj, 'bumper')),
      ...layout.targets.map((obj) => makeCircle(obj, 'target'))
    ],
    sensors: layout.sensors.map((obj) => makeSensor(obj)),
    balls: [],
    events: [],
    nextBallId: () => nextBallId++,
    kickbackArmed: false
  };
  return state;
}

export function createBall(x, y, options = {}) {
  return {
    id: options.id || `ball-${Math.random().toString(36).slice(2, 8)}`,
    x,
    y,
    vx: options.vx || 0,
    vy: options.vy || 0,
    radius: BALL_R,
    active: true,
    extra: Boolean(options.extra),
    inLane: Boolean(options.inLane),
    capturedBy: null,
    launchedAt: stateTime(options),
    lastHit: null,
    stuckX: null,
    stuckY: null,
    stuckTime: 0
  };
}

function stateTime() {
  return 0;
}

export function resetBallInLane(state, options = {}) {
  const ball = createBall(LANE_BALL.x, LANE_BALL.y, { id: `ball-${state.nextBallId()}`, inLane: true, extra: options.extra });
  state.balls = [ball];
  state.kickbackArmed = false;
  return ball;
}

export function spawnBall(state, options = {}) {
  const ball = createBall(options.x == null ? 50 : options.x, options.y == null ? 48 : options.y, {
    id: `ball-${state.nextBallId()}`,
    vx: options.vx == null ? (Math.random() - 0.5) * 140 : options.vx,
    vy: options.vy == null ? 160 + Math.random() * 80 : options.vy,
    extra: options.extra !== false
  });
  state.balls.push(ball);
  return ball;
}

export function launchBall(state, power = 0.7) {
  const ball = state.balls.find((b) => b.active && b.inLane && !b.capturedBy);
  if (!ball) return false;
  const p = Math.max(0.15, Math.min(1, Number(power) || 0.7));
  ball.inLane = false;
  ball.launchedAt = state.time;
  ball.vx = 0;
  ball.vy = -(360 + p * 180);
  state.events.push({ type: 'launch', ballId: ball.id, power: p, time: state.time });
  return true;
}

export function releaseCapturedBall(state, sensorId, vx = 0, vy = -320) {
  const ball = state.balls.find((b) => b.active && b.capturedBy === sensorId);
  if (!ball) return false;
  const sensor = state.sensors.find((s) => s.id === sensorId);
  ball.capturedBy = null;
  if (sensor) {
    ball.x = sensor.x;
    ball.y = sensor.y;
    sensor.cooldown = Math.max(sensor.cooldown, 1.1);
  }
  const sideKick = Math.abs(vx) < 1 ? (sensor && sensor.x < 50 ? 95 : -95) : vx;
  ball.vx = sideKick;
  ball.vy = vy;
  ball.lastHit = null;
  state.events.push({ type: 'release', sensorId, ballId: ball.id });
  return true;
}

export function resetTargets(state, ids) {
  const wanted = ids ? new Set(ids) : null;
  for (const obj of state.objects) {
    if (obj.kind !== 'target') continue;
    if (wanted && !wanted.has(obj.id)) continue;
    obj.active = true;
    obj.cooldown = 0.25;
  }
}

export function nudge(state, dir = 0) {
  if (state.time < state.tiltedUntil) return { tilted: true };
  if (state.nudgeCooldown > 0) return { cooldown: true };
  const sign = dir < 0 ? -1 : 1;
  for (const ball of state.balls) {
    if (!ball.active || ball.capturedBy) continue;
    ball.vx += sign * 65;
    ball.vy -= 30;
  }
  state.nudgeCooldown = 0.35;
  state.nudgeTimes.push(state.time);
  state.nudgeTimes = state.nudgeTimes.filter((t) => state.time - t <= 3);
  if (state.nudgeTimes.length >= 3) {
    state.tiltedUntil = state.time + 2.2;
    state.nudgeTimes = [];
    state.events.push({ type: 'tilt', time: state.time });
    return { tilted: true };
  }
  state.events.push({ type: 'nudge', dir: sign, time: state.time });
  return { tilted: false, warnings: state.nudgeTimes.length };
}

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_SPEED) {
    const k = MAX_SPEED / speed;
    ball.vx *= k;
    ball.vy *= k;
  }
}

function collideSegment(ball, seg) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const lenSq = dx * dx + dy * dy || 1;
  let t = ((ball.x - seg.x1) * dx + (ball.y - seg.y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = seg.x1 + dx * t;
  const cy = seg.y1 + dy * t;
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  let dist = Math.hypot(nx, ny);
  const minDist = ball.radius + 0.75;
  if (dist >= minDist) return false;
  if (dist < 1e-6) {
    nx = -dy;
    ny = dx;
    dist = Math.hypot(nx, ny) || 1;
  }
  nx /= dist;
  ny /= dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const rest = seg.restitution == null ? 0.55 : seg.restitution;
    ball.vx -= nx * (1 + rest) * vn;
    ball.vy -= ny * (1 + rest) * vn;
  }
  return true;
}

function collideCircle(ball, obj, state) {
  const dx = ball.x - obj.x;
  const dy = ball.y - obj.y;
  const minDist = ball.radius + obj.r;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) return false;
  let dist = Math.sqrt(distSq);
  let nx = dx / dist;
  let ny = dy / dist;
  if (dist < 1e-6) {
    nx = 0;
    ny = -1;
    dist = 1;
  }
  ball.x = obj.x + nx * (minDist + 0.05);
  ball.y = obj.y + ny * (minDist + 0.05);
  const vn = ball.vx * nx + ball.vy * ny;
  let kick = 0;
  let rest = 0.7;
  if (obj.kind === 'bumper') { kick = 330; rest = 1.02; }
  else if (obj.kind === 'sling') { kick = 380; rest = 1.08; }
  else if (obj.kind === 'target') { kick = 80; rest = 0.72; }
  if (vn < 0) {
    ball.vx -= nx * (1 + rest) * vn;
    ball.vy -= ny * (1 + rest) * vn;
  }
  ball.vx += nx * kick;
  ball.vy += ny * kick;
  clampSpeed(ball);
  const scored = obj.kind === 'target' || obj.cooldown <= 0;
  obj.flash = Math.max(obj.flash, scored ? 1 : 0.35);
  if (scored) {
    obj.cooldown = Math.max(obj.cooldown, obj.kind === 'target' ? 0.2 : 0.12);
    if (obj.kind === 'target') obj.active = false;
    state.events.push({
      type: 'hit',
      kind: obj.kind,
      id: obj.id,
      points: obj.points || 0,
      x: obj.x,
      y: obj.y,
      ballId: ball.id,
      time: state.time
    });
  }
  return true;
}

function collideFlipper(ball, flipper, state) {
  const cos = Math.cos(flipper.angle);
  const sin = Math.sin(flipper.angle);
  const tipX = flipper.pivotX + cos * flipper.length;
  const tipY = flipper.pivotY + sin * flipper.length;
  const dx = tipX - flipper.pivotX;
  const dy = tipY - flipper.pivotY;
  const lenSq = dx * dx + dy * dy;
  let t = ((ball.x - flipper.pivotX) * dx + (ball.y - flipper.pivotY) * dy) / lenSq;
  t = Math.max(0.08, Math.min(1, t));
  const cx = flipper.pivotX + dx * t;
  const cy = flipper.pivotY + dy * t;
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  let dist = Math.hypot(nx, ny);
  const minDist = ball.radius + flipper.radius;
  if (dist >= minDist) return false;
  if (dist < 1e-6) {
    nx = 0;
    ny = -1;
    dist = 1;
  }
  nx /= dist;
  ny /= dist;
  ball.x = cx + nx * (minDist + 0.05);
  ball.y = cy + ny * (minDist + 0.05);
  const rx = cx - flipper.pivotX;
  const ry = cy - flipper.pivotY;
  const fvx = -ry * flipper.omega;
  const fvy = rx * flipper.omega;
  const rvx = ball.vx - fvx;
  const rvy = ball.vy - fvy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    ball.vx -= nx * 1.55 * vn;
    ball.vy -= ny * 1.55 * vn;
  }
  if (flipper.pressed || Math.abs(flipper.omega) > 4) {
    ball.vx += nx * 45;
    ball.vy += ny * 45;
    state.events.push({
      type: 'flipper',
      side: flipper.side,
      ballId: ball.id,
      x: cx,
      y: cy,
      time: state.time
    });
  }
  clampSpeed(ball);
  return true;
}

function collideBalls(a, b) {
  if (a === b || !a.active || !b.active || a.capturedBy || b.capturedBy) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq < 1e-9) return;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const j = -(1 + 0.9) * vn / 2;
    a.vx -= nx * j;
    a.vy -= ny * j;
    b.vx += nx * j;
    b.vy += ny * j;
  }
}

function updateFlipper(flipper, pressed, dt) {
  const target = pressed ? flipper.activeAngle : flipper.restAngle;
  const diff = target - flipper.angle;
  const maxStep = FLIPPER_SPEED * dt;
  const step = Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
  flipper.angle += step;
  flipper.omega = Math.abs(step) > 1e-5 ? step / dt : 0;
  flipper.pressed = pressed;
}

function updateSensorCooldowns(state, dt) {
  for (const sensor of state.sensors) {
    if (sensor.cooldown > 0) sensor.cooldown = Math.max(0, sensor.cooldown - dt);
    if (sensor.flash > 0) sensor.flash = Math.max(0, sensor.flash - dt * 4);
  }
  for (const obj of state.objects) {
    if (obj.cooldown > 0) obj.cooldown = Math.max(0, obj.cooldown - dt);
    if (obj.flash > 0) obj.flash = Math.max(0, obj.flash - dt * 3.5);
  }
}

function checkSensors(state, ball) {
  if (ball.capturedBy) return;
  for (const sensor of state.sensors) {
    if (!sensor.active || sensor.cooldown > 0) continue;
    const dx = ball.x - sensor.x;
    const dy = ball.y - sensor.y;
    if (dx * dx + dy * dy > sensor.r * sensor.r) continue;

    if (sensor.kind === 'kickback') {
      if (!state.kickbackArmed) continue;
      state.kickbackArmed = false;
      sensor.flash = 1;
      sensor.cooldown = 0.7;
      ball.vy = -560;
      ball.vx = ball.x < 50 ? 120 : -120;
      state.events.push({ type: 'kickback', sensorId: sensor.id, ballId: ball.id, time: state.time });
      continue;
    }
    if (sensor.captures && sensor.kind !== 'spinner') {
      ball.capturedBy = sensor.id;
      ball.x = sensor.x;
      ball.y = sensor.y;
      ball.vx = 0;
      ball.vy = 0;
      sensor.flash = 1;
      sensor.cooldown = 0.5;
      state.events.push({ type: 'capture', kind: sensor.kind, sensorId: sensor.id, ballId: ball.id, time: state.time });
      continue;
    }
    sensor.flash = 1;
    sensor.cooldown = sensor.kind === 'spinner' ? 0.22 : sensor.kind === 'lane' || sensor.kind === 'orbit' || sensor.kind === 'tide' ? 0.45 : 0.35;
    state.events.push({
      type: 'sensor',
      kind: sensor.kind,
      sensorId: sensor.id,
      label: sensor.label || '',
      ballId: ball.id,
      x: sensor.x,
      y: sensor.y,
      time: state.time
    });
  }
}

function fixedStep(state, input) {
  const dt = FIXED_DT * Math.max(0.2, Math.min(1.5, state.timeScale || 1));
  state.time += FIXED_DT;
  state.simTime += dt;
  if (state.nudgeCooldown > 0) state.nudgeCooldown = Math.max(0, state.nudgeCooldown - FIXED_DT);
  updateSensorCooldowns(state, FIXED_DT);

  const tilted = state.time < state.tiltedUntil;
  updateFlipper(state.flippers.left, !tilted && Boolean(input.left), dt);
  updateFlipper(state.flippers.right, !tilted && Boolean(input.right), dt);

  for (const ball of state.balls) {
    if (!ball.active || ball.capturedBy || ball.inLane) continue;
    const speedBefore = Math.hypot(ball.vx, ball.vy);
    if (ball.stuckX == null) { ball.stuckX = ball.x; ball.stuckY = ball.y; ball.stuckTime = 0; }
    if (Math.hypot(ball.x - ball.stuckX, ball.y - ball.stuckY) > 9 || speedBefore > 85) {
      ball.stuckX = ball.x;
      ball.stuckY = ball.y;
      ball.stuckTime = 0;
    } else {
      ball.stuckTime += dt;
    }
    ball.vy += GRAVITY * dt;
    ball.vx += (state.currentX || 0) * dt;
    const drag = Math.exp(-0.38 * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    clampSpeed(ball);

    for (const wall of state.walls) collideSegment(ball, wall);
    // One-way launch lane gate: balls can leave upward but cannot fall back down the lane.
    if (ball.x > 90 && ball.x < 101 && ball.vy > 0) {
      const minDist = ball.radius + 0.75;
      if (ball.y > LANE_GATE_Y - minDist && ball.y <= LANE_GATE_Y + 0.5) {
        ball.y = LANE_GATE_Y - minDist;
        ball.vy = -Math.abs(ball.vy) * 0.5;
      }
    }
    for (const obj of state.objects) {
      if (!obj.active) continue;
      collideCircle(ball, obj, state);
    }
    collideFlipper(ball, state.flippers.left, state);
    collideFlipper(ball, state.flippers.right, state);
    checkSensors(state, ball);
    if (ball.stuckTime > 2.4 && !ball.capturedBy) {
      const dir = ball.x < 50 ? 1 : -1;
      ball.vx += dir * 190;
      ball.vy -= 210;
      ball.stuckTime = 0;
      ball.stuckX = null;
      ball.stuckY = null;
      state.events.push({ type: 'unstuck', ballId: ball.id, time: state.time });
    }
  }

  for (let i = 0; i < state.balls.length; i += 1) {
    for (let j = i + 1; j < state.balls.length; j += 1) {
      collideBalls(state.balls[i], state.balls[j]);
    }
  }

  for (const ball of state.balls) {
    if (!ball.active) continue;
    if (ball.y > TABLE_H + 6 || ball.y < -12 || ball.x < -12 || ball.x > TABLE_W + 12) {
      ball.active = false;
      state.events.push({ type: 'drain', ballId: ball.id, extra: ball.extra, time: state.time });
    }
  }
  state.balls = state.balls.filter((ball) => ball.active);
}

export function update(state, realDt, input = {}) {
  const dt = Math.max(0, Math.min(0.1, Number(realDt) || 0));
  state.accumulator += dt;
  let steps = 0;
  while (state.accumulator >= FIXED_DT && steps < 24) {
    fixedStep(state, input);
    state.accumulator -= FIXED_DT;
    steps += 1;
  }
  if (steps === 24) state.accumulator = 0;
  const events = state.events;
  state.events = [];
  return events;
}

export function activeBallCount(state) {
  return state.balls.filter((ball) => ball.active).length;
}

export function freeBallCount(state) {
  return state.balls.filter((ball) => ball.active && !ball.capturedBy).length;
}
