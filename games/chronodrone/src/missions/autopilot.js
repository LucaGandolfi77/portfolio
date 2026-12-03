/* A scripted pilot that flies a mission with the same sticks a player has.
 * It draws the "watch the demo" flights and proves in the tests that every mission can be done. */
import { SPEC, sag } from '../sim/quad.js';
import { rate } from '../sim/rates.js';
import { clamp, rotate, vec } from '../sim/math.js';
import { actorAt } from '../sim/env.js';
import { BALL } from './modes.js';

const DEG = Math.PI / 180;
const NOSE = vec(0, 0, -1), nose = vec(), lean = vec(), local = vec();

/* the stick that asks for this many rad/s */
function stickFor(radians, rates) {
  const wanted = Math.abs(radians) / DEG;
  let low = 0, high = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    if (rate(mid, rates) < wanted) low = mid;
    else high = mid;
  }
  return Math.sign(radians) * low;
}

export function createPilot(level) {
  let index = -1, leg = 0, trickTurn = 0, phase = 0;

  /* Sticks that take the craft to `target`, no faster than `top` m/s. */
  function goTo(quad, target, mode, rates, top = 5, landing = false) {
    const dx = target.x - quad.pos.x, dy = target.y - quad.pos.y, dz = target.z - quad.pos.z;
    const flat = Math.hypot(dx, dz);
    const speed = Math.min(top, flat * 1.1);
    // in weak gravity it can only lean a little before the thrust throws it upwards
    const g = quad.gravity ?? SPEC.gravity;
    const tiltRoom = Math.min(4.5, g * 0.7);
    const ax = clamp(((flat > 0.01 ? dx / flat * speed : 0) - quad.vel.x) * 2.2, -tiltRoom, tiltRoom);
    const az = clamp(((flat > 0.01 ? dz / flat * speed : 0) - quad.vel.z) * 2.2, -tiltRoom, tiltRoom);
    const climb = clamp(dy * 1.6, landing ? -0.45 : -Math.min(2.5, g * 0.4), Math.min(3, g * 0.6));
    rotate(quad.q, NOSE, nose);
    const yaw = Math.atan2(-nose.x, -nose.z);

    if (mode === 'assist') {
      // one thumb steers: turn towards the target, then push
      const heading = Math.atan2(-dx, -dz);
      let off = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw));
      let forward = flat;
      if (Math.abs(off) > Math.PI / 2 && flat < 2) { off = Math.atan2(Math.sin(off + Math.PI), Math.cos(off + Math.PI)); forward = -flat; }
      const facing = Math.max(0, Math.cos(off)) ** 3;
      const along = quad.vel.x * -Math.sin(yaw) + quad.vel.z * -Math.cos(yaw);
      const want = clamp(forward * 0.8, -top, top) * facing;
      const lift = Math.abs(dy) < 0.35 ? 0 : clamp(dy * 0.18, landing ? -0.14 : -0.3, 0.35);
      // a little bank kills the sideways drift; the yaw stick takes back the turn it would add
      const slide = quad.vel.x * Math.cos(yaw) + quad.vel.z * -Math.sin(yaw);
      const roll = clamp(-slide * 0.3, -0.6, 0.6);
      const turn = flat > 0.4 ? clamp(-off * 2, -1, 1) : 0;
      return {
        throttle: 0.5 + (lift && Math.abs(lift) < 0.1 ? 0.1 * Math.sign(lift) : lift),
        yaw: clamp(turn - roll * 0.7, -1, 1),
        pitch: clamp((want - along) * 0.35, -0.8, 0.8), roll
      };
    }

    const ay = clamp((climb - quad.vel.y) * 3.5, -0.8 * g, 8) + g;
    const thrust = Math.hypot(ax, ay, az);
    const cmd = Math.sqrt(clamp(thrust / (SPEC.gravity * SPEC.twr * sag(quad)), 0, 1));
    const throttle = clamp((cmd - 0.04) / 0.96, 0, 1);

    if (mode !== 'acro') {
      const forward = ax * -Math.sin(yaw) + az * -Math.cos(yaw);
      const right = ax * Math.cos(yaw) + az * -Math.sin(yaw);
      const max = (mode === 'angle' ? 45 : 50) * DEG;
      return {
        throttle, yaw: 0,
        pitch: clamp(Math.atan2(forward, ay) / max, -0.75, 0.75),
        roll: clamp(Math.atan2(right, ay) / max, -0.75, 0.75)
      };
    }
    lean.x = ax / thrust; lean.y = ay / thrust; lean.z = az / thrust;
    rotate(quad.q, lean, local, true);
    return {
      throttle,
      yaw: 0,
      pitch: stickFor(-7 * local.z, rates),
      roll: stickFor(7 * local.x, rates)
    };
  }

  function setDown(quad, at, radius, mode, rates, top = 5) {
    if (Math.hypot(at.x - quad.pos.x, at.z - quad.pos.z) < radius * 0.5) phase = 1;
    if (!phase) return goTo(quad, { x: at.x, y: Math.max(2, quad.pos.y > 4 ? 3 : 2), z: at.z }, mode, rates, top);
    if (quad.pos.y < SPEC.radius + 0.05) return { throttle: mode === 'assist' ? 0.2 : 0, yaw: 0, pitch: 0, roll: 0 };
    return goTo(quad, { x: at.x, y: 0, z: at.z }, mode, rates, 1.5, true);
  }

  /* through a gate or hoop: line up on the near side, then straight across */
  function thread(quad, gate, key, mode, rates) {
    const n = { x: Math.sin(gate.yaw), z: Math.cos(gate.yaw) };
    if (Math.floor(leg / 10) !== key) leg = key * 10;
    if (leg % 10 === 0) {
      phase = Math.sign((quad.pos.x - gate.x) * n.x + (quad.pos.z - gate.z) * n.z) || 1;
      leg++;
    }
    const start = { x: gate.x + n.x * 3.5 * phase, y: gate.y, z: gate.z + n.z * 3.5 * phase };
    const away = Math.hypot(start.x - quad.pos.x, start.y - quad.pos.y, start.z - quad.pos.z);
    if (leg % 10 === 1 && away < 0.55 && Math.hypot(quad.vel.x, quad.vel.z) < 1.6) leg++;
    if (leg % 10 === 1) return goTo(quad, start, mode, rates, 4.5);
    return goTo(quad, { x: gate.x - n.x * 3 * phase, y: gate.y, z: gate.z - n.z * 3 * phase }, mode, rates, 2.5);
  }

  /* run: the mission run; returns the sticks for this step */
  return function pilot(quad, run, mode, rates, dt) {
    const o = run.mission.objectives[run.index];
    if (!o) return { throttle: mode === 'assist' ? 0.5 : 0, yaw: 0, pitch: 0, roll: 0 };
    if (index !== run.index) { index = run.index; leg = 0; phase = 0; trickTurn = 0; }

    if (o.type === 'reach') return goTo(quad, o.at, mode, rates);
    if (o.type === 'follow') {
      // aim a little ahead of the actor, and above it so hazards pass underneath
      const a = level.actors.find(x => x.id === o.actor);
      const there = actorAt(a, run.time + 0.8);
      return goTo(quad, { x: there.x, y: there.y + 1.5, z: there.z }, mode, rates, 7);
    }
    if (o.type === 'collect') {
      const left = o.items.find((item, i) => !run.taken.has(i)) ?? o.items[0];
      return goTo(quad, left, mode, rates);
    }
    if (o.type === 'land') return setDown(quad, o.at, o.radius, mode, rates);
    if (o.type === 'gates') return thread(quad, level.gates[o.list[run.passed]], run.passed, mode, rates);
    if (o.type === 'race' || o.type === 'echo') {
      const gate = level.gates[o.course[run.passed % o.course.length]];
      // each echo lap takes its own height through the gates
      const lap = Math.floor(run.passed / o.course.length);
      const lift = o.type === 'echo' ? [-0.75, 0.75, 0][lap % 3] : 0;
      return thread(quad, { ...gate, y: gate.y + lift }, run.passed, mode, rates);
    }
    if (o.type === 'paradox') {
      run.era = o.hoops[run.passed].era;
      return thread(quad, o.hoops[run.passed], run.passed, mode, rates);
    }
    if (o.type === 'frame') {
      const there = actorAt(level.actors.find(x => x.id === o.actor), run.time + 0.6);
      const dx = there.x - quad.pos.x, dz = there.z - quad.pos.z, d = Math.hypot(dx, dz) || 1;
      const sticks = goTo(quad, { x: there.x - dx / d * 7, y: there.y + 1.5, z: there.z - dz / d * 7 }, mode, rates, 7);
      rotate(quad.q, NOSE, nose);
      const off = Math.atan2(-dx, -dz) - Math.atan2(-nose.x, -nose.z);
      sticks.yaw = clamp(-Math.atan2(Math.sin(off), Math.cos(off)) * 1.5, -1, 1);
      return sticks;
    }
    if (o.type === 'canopy') {
      const there = actorAt(level.actors.find(x => x.id === o.actor), run.time + 0.8);
      return goTo(quad, { x: there.x, y: there.y + 2, z: there.z + 2 }, mode, rates, 7);
    }
    if (o.type === 'deliver') {
      if (!run.state.carrying) return goTo(quad, o.from, mode, rates, 3.5);
      return setDown(quad, o.to, 1.5, mode, rates, 3.5);
    }
    if (o.type === 'ball') {
      const ball = run.state.ball.pos;
      const dx = o.hoop.x - ball.x, dz = o.hoop.z - ball.z, d = Math.hypot(dx, dz) || 1;
      const behind = { x: ball.x - dx / d * 2.2, y: ball.y, z: ball.z - dz / d * 2.2 };
      const along = ((quad.pos.x - ball.x) * dx + (quad.pos.z - ball.z) * dz) / d;
      const aside = Math.abs((quad.pos.x - ball.x) * dz - (quad.pos.z - ball.z) * dx) / d;
      if (along < -0.4 && aside < 0.5 && Math.abs(quad.pos.y - ball.y) < 0.6) {
        // push, aiming a touch under the middle so the ball stays up
        return goTo(quad, { x: ball.x + dx / d * 2, y: ball.y - 0.15, z: ball.z + dz / d * 2 }, mode, rates, 3.5);
      }
      // go round rather than through
      if (along > -0.6) return goTo(quad, { x: behind.x + dz / d * 2, y: ball.y + 1.6, z: behind.z - dx / d * 2 }, mode, rates, 4);
      return goTo(quad, behind, mode, rates, 3);
    }
    // trick: climb a little, spin on one axis with the stick at the stop, then catch it
    const kind = o.type === 'score' ? 'roll' : o.kind;
    const spin = kind === 'roll' ? 'roll' : 'pitch';
    if (phase === 0 && quad.vel.y > 3.5) phase = 1;
    if (phase === 1) {
      trickTurn += Math.abs(kind === 'roll' ? quad.omega.z : quad.omega.x) * dt;
      if (trickTurn < 5.55) return { throttle: 0.15, yaw: 0, pitch: 0, roll: 0, [spin]: 1 };
      phase = 2;
      trickTurn = 0;
    }
    if (phase === 2 && Math.abs(quad.vel.y) < 1 && quad.pos.y > 4) phase = 0;
    if (phase === 0 && quad.pos.y > 10) phase = 2;
    if (phase === 0) {
      const up = goTo(quad, { x: quad.pos.x, y: quad.pos.y + 4, z: quad.pos.z }, mode, rates);
      up.throttle = mode === 'assist' ? 0.95 : 0.8;
      return up;
    }
    return goTo(quad, { x: 0, y: 7, z: level.spawn.z - 6 }, mode, rates);
  };
}
