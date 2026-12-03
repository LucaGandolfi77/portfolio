/* The P5 objectives. Each is a small state machine on run.state, fed once per sim step. */
import { SPEC } from '../sim/quad.js';
import { gateLocal } from '../sim/collide.js';
import { actorAt } from '../sim/env.js';
import { rotate, vec } from '../sim/math.js';
import { createTricks, trackTricks } from './tricks.js';

export const BALL = { radius: 0.6, goal: 3 };
export const TRACE_HZ = 30;
const NOSE = vec(0, 0, -1), nose = vec(), there = vec(), a = vec(), b = vec(), UP = vec(0, 1, 0), up = vec();
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);

/* did the last step cross the hoop? */
export function through(quad, hoop, half = 1.5) {
  gateLocal(quad.prev, hoop, a);
  gateLocal(quad.pos, hoop, b);
  if (a.z * b.z >= 0) return false;
  const k = a.z / (a.z - b.z);
  return Math.hypot(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k) < half;
}

/* where a recorded line was `t` seconds in */
export function traceAt(trace, t) {
  const i = Math.min(trace.length - 1, Math.max(0, Math.floor(t * TRACE_HZ)));
  return trace[i];
}
const point = p => [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.z * 100) / 100];

function record(state, quad, time) {
  while (state.line.length <= time * TRACE_HZ) state.line.push(point(quad.pos));
}

/* how well the subject is framed right now, 0..1: centred, at a good distance, held steady */
export function framing(quad, subject) {
  rotate(quad.q, NOSE, nose);
  const dx = subject.x - quad.pos.x, dz = subject.z - quad.pos.z, flat = Math.hypot(dx, dz);
  const reach = distance(quad.pos, subject);
  if (reach < 2 || reach > 18 || flat < 0.1) return 0;
  const noseFlat = Math.hypot(nose.x, nose.z) || 1;
  const off = Math.acos(Math.max(-1, Math.min(1, (nose.x * dx + nose.z * dz) / (noseFlat * flat))));
  const centred = Math.max(0, 1 - off / 0.6);
  const range = reach < 4 ? (reach - 2) / 2 : reach > 13 ? (18 - reach) / 5 : 1;
  const steady = Math.max(0.4, 1 - Math.abs(quad.omega.y) / 4);
  return centred * range * steady;
}

function stepBall(ball, quad, level, dt) {
  const r = BALL.radius;
  ball.prev = { ...ball.pos };
  ball.vel.y += (ball.home - ball.pos.y) * 1.2 * dt;     // it floats back to its own height
  const drag = Math.exp(-0.7 * dt);
  for (const k of ['x', 'y', 'z']) { ball.vel[k] *= drag; ball.pos[k] += ball.vel[k] * dt; }
  if (ball.pos.y < r) { ball.pos.y = r; ball.vel.y = Math.abs(ball.vel.y) * 0.4; }
  for (const k of ['x', 'z']) {
    const edge = (k === 'x' ? level.size.width : level.size.depth) / 2 - r;
    if (Math.abs(ball.pos[k]) > edge) { ball.pos[k] = Math.sign(ball.pos[k]) * edge; ball.vel[k] *= -0.5; }
  }
  const d = distance(quad.pos, ball.pos), min = r + SPEC.radius;
  if (d >= min || d === 0) return;
  const n = { x: (ball.pos.x - quad.pos.x) / d, y: (ball.pos.y - quad.pos.y) / d, z: (ball.pos.z - quad.pos.z) / d };
  const closing = (quad.vel.x - ball.vel.x) * n.x + (quad.vel.y - ball.vel.y) * n.y + (quad.vel.z - ball.vel.z) * n.z;
  for (const k of ['x', 'y', 'z']) {
    ball.pos[k] += n[k] * (min - d);
    if (closing > 0) { ball.vel[k] += n[k] * closing * 1.15; quad.vel[k] -= n[k] * closing * 0.15; }
  }
}

const newBall = o => ({ home: o.ball.y, pos: { ...o.ball }, prev: { ...o.ball }, vel: { x: 0, y: 0, z: 0 } });

/* initial state of an objective; null when it needs none */
export const START = {
  race: () => ({ line: [], splits: [], lapStart: 0, bestLap: Infinity }),
  echo: () => ({ line: [], past: [], lapStart: 0 }),
  score: () => createTricks(),
  frame: () => ({ quality: 0, sum: 0, seconds: 0 }),
  deliver: () => ({ carrying: false, rest: 0 }),
  canopy: () => ({}),
  ball: o => ({ ball: newBall(o), goals: 0 }),
  paradox: () => ({})
};

/* Each returns true when done; it may call fail(reason). */
export const done = {
  race(o, run, quad, hit, dt, level, fail) {
    const s = run.state;
    record(s, quad, run.time);
    if (hit.gate === o.course[run.passed % o.course.length]) {
      run.passed++;
      s.splits.push(Math.round(run.time * 100) / 100);
      if (run.passed % o.course.length === 0) {
        s.bestLap = Math.min(s.bestLap, run.time - s.lapStart);
        s.lapStart = run.time;
      }
    }
    return run.passed >= o.course.length * o.laps;
  },
  echo(o, run, quad, hit, dt, level, fail) {
    const s = run.state;
    const since = run.time - s.lapStart;
    record(s, quad, since);
    // the earlier laps fly again from the start of this one
    if (since > 1.2 && s.past.some(line => {
      const p = line[Math.floor(since * TRACE_HZ)];
      return p && Math.hypot(p[0] - quad.pos.x, p[1] - quad.pos.y, p[2] - quad.pos.z) < 0.35;
    })) { fail('echo'); return false; }
    if (hit.gate === o.course[run.passed % o.course.length]) {
      run.passed++;
      if (run.passed % o.course.length === 0) {
        s.past.push(s.line);
        s.line = [];
        s.lapStart = run.time;
      }
    }
    return run.passed >= o.course.length * o.laps;
  },
  score(o, run, quad, hit, dt, level) {
    trackTricks(run.state, quad, hit, dt, { boxes: level.colliders, landmark: level.landmark });
    return run.state.score >= o.target;
  },
  frame(o, run, quad, hit, dt, level) {
    const s = run.state;
    actorAt(level.actors.find(x => x.id === o.actor), run.time, there);
    s.quality = framing(quad, there);
    if (s.quality > 0.25) { s.seconds += dt; s.sum += s.quality * dt; }
    return s.seconds >= o.seconds;
  },
  deliver(o, run, quad, hit, dt, level, fail) {
    const s = run.state;
    if (!s.carrying) {
      if (distance(quad.pos, o.from) <= 1.4) { s.carrying = true; quad.load = o.mass; }
      return false;
    }
    if (o.fragile && hit.speed > 1.2) { fail('broken'); return false; }
    const resting = quad.pos.y <= (o.to.y ?? 0) + SPEC.radius + 0.03
      && Math.hypot(quad.pos.x - o.to.x, quad.pos.z - o.to.z) <= 1.5
      && Math.hypot(quad.vel.x, quad.vel.y, quad.vel.z) < 0.6 && rotate(quad.q, UP, up).y > 0.9;
    s.rest = resting ? s.rest + dt : 0;
    if (s.rest < 0.5) return false;
    quad.load = 0;
    return true;
  },
  canopy(o, run, quad, hit, dt, level) {
    actorAt(level.actors.find(x => x.id === o.actor), run.time, there);
    return there.open && distance(quad.pos, there) <= o.radius;
  },
  ball(o, run, quad, hit, dt, level) {
    const s = run.state;
    stepBall(s.ball, quad, level, dt);
    if (through({ prev: s.ball.prev, pos: s.ball.pos }, o.hoop, BALL.goal - BALL.radius)) {
      s.goals++;
      s.ball = newBall(o);
    }
    return s.goals >= o.goals;
  },
  paradox(o, run, quad) {
    const hoop = o.hoops[run.passed];
    if (hoop.era === run.era && through(quad, hoop)) run.passed++;
    return run.passed >= o.hoops.length;
  }
};

export function progress(o, run) {
  const s = run.state;
  const of = (now, total) => ({ type: o.type, now, of: total });
  if (o.type === 'race' || o.type === 'echo') return of(run.passed, o.course.length * o.laps);
  if (o.type === 'score') return of(s.score, o.target);
  if (o.type === 'frame') return of(Math.floor(s.seconds), o.seconds);
  if (o.type === 'deliver') return { type: s.carrying ? 'drop' : 'pickup' };
  if (o.type === 'ball') return of(s.goals, o.goals);
  if (o.type === 'paradox') return of(run.passed, o.hoops.length);
  return { type: o.type };
}
