/* Runs one mission against the sim, one fixed step at a time. Deterministic. */
import { SPEC } from '../sim/quad.js';
import { rotate, vec } from '../sim/math.js';
import { actorAt } from '../sim/env.js';
import { buildColliders } from '../sim/collide.js';
import { LEVELS } from '../worlds/index.js';
import * as arcade from './modes.js';

const UP = vec(0, 1, 0), up = vec();
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const FULL = 2 * Math.PI * 0.93;
const actor = vec();

const cache = new Map();
/* the world a mission is flown in, with the mission's own actors added */
export function levelFor(mission, world = mission?.world ?? 'hangar') {
  // custom tracks bring their own gates, the Daily Anomaly its own rules
  const key = mission?.actors || mission?.gates || mission?.rules ? mission.id : world;
  if (!cache.has(key)) {
    const level = LEVELS[world];
    cache.set(key, { ...level, ...(mission?.rules ?? {}), wind: [...(level.wind ?? []), ...(mission?.rules?.wind ?? [])],
      gates: mission?.gates ?? level.gates, actors: [...(level.actors ?? []), ...(mission?.actors ?? [])], colliders: buildColliders(level).boxes });
  }
  return cache.get(key);
}

export function createRun(mission) {
  return {
    mission, status: 'running', reason: '', time: 0, index: 0, started: false, bumps: 0,
    held: 0, passed: 0, taken: new Set(), turn: 0, still: 0, tricks: 0, stars: null,
    era: 'past', state: arcade.START[mission.objectives[0].type]?.(mission.objectives[0]) ?? null
  };
}

function fail(run, reason) {
  run.status = 'failed';
  run.reason = reason;
}

function next(run) {
  run.index++;
  run.held = run.passed = run.turn = run.still = run.tricks = 0;
  run.taken.clear();
  const o = run.mission.objectives[run.index];
  if (o) {
    run.state = arcade.START[o.type]?.(o) ?? null;
    return;
  }
  run.status = 'done';
  run.stars = [true, run.time <= run.mission.par, run.bumps === 0];
}

const done = {
  ...arcade.done,
  follow(o, run, quad, hit, dt) {
    const a = levelFor(run.mission).actors.find(x => x.id === o.actor);
    if (distance(quad.pos, actorAt(a, run.time, actor)) <= o.radius) run.held += dt;
    return run.held >= o.hold;
  },
  reach(o, run, quad, hit, dt) {
    run.held = distance(quad.pos, o.at) <= o.radius ? run.held + dt : 0;
    return run.held >= (o.hold ?? dt);
  },
  land(o, run, quad, hit, dt) {
    const resting = quad.pos.y <= SPEC.radius + 0.03
      && Math.hypot(quad.pos.x - o.at.x, quad.pos.z - o.at.z) <= o.radius
      && Math.hypot(quad.vel.x, quad.vel.y, quad.vel.z) < 0.6
      && rotate(quad.q, UP, up).y > 0.9;
    run.held = resting ? run.held + dt : 0;
    return run.held >= 0.5;
  },
  gates(o, run, quad, hit) {
    if (hit.gate === o.list[run.passed]) run.passed++;
    return run.passed >= o.list.length;
  },
  collect(o, run, quad) {
    o.items.forEach((item, i) => { if (distance(quad.pos, item) <= (o.radius ?? 0.9)) run.taken.add(i); });
    return run.taken.size >= o.items.length;
  },
  trick(o, run, quad, hit, dt) {
    const w = o.kind === 'roll' ? quad.omega.z : quad.omega.x;
    run.turn += w * dt;
    run.still = Math.abs(w) < 1.5 ? run.still + dt : 0;
    if (Math.abs(run.turn) >= FULL && rotate(quad.q, UP, up).y > 0.5) { run.tricks++; run.turn = 0; }
    if (run.still > 0.25) run.turn = 0;
    return run.tricks >= o.count;
  }
};

/* `hit` is what collide() returned for this step. */
export function tick(run, quad, hit, dt) {
  if (run.status !== 'running') return run.status;
  run.started ||= quad.armed;
  if (!run.started) return run.status;
  run.time += dt;
  if (hit.speed > 1.8) run.bumps++;
  if (quad.crashed) fail(run, 'crash');
  else if (quad.charge <= 0) fail(run, 'battery');
  else if (run.time > run.mission.timeLimit) fail(run, 'time');
  else if (run.mission.hits && run.bumps >= run.mission.hits) fail(run, 'hits');
  else {
    const objective = run.mission.objectives[run.index];
    const complete = done[objective.type](objective, run, quad, hit, dt, levelFor(run.mission), reason => fail(run, reason));
    if (complete) next(run);
  }
  return run.status;
}

/* "2/4" style progress of the current objective, for the HUD. */
export function progress(run) {
  const o = run.mission.objectives[run.index];
  if (!o) return null;
  if (arcade.START[o.type]) return arcade.progress(o, run);
  if (o.type === 'gates') return { type: o.type, now: run.passed, of: o.list.length };
  if (o.type === 'collect') return { type: o.type, now: run.taken.size, of: o.items.length };
  if (o.type === 'follow') return { type: o.type, now: Math.floor(run.held), of: o.hold };
  if (o.type === 'trick') return { type: o.kind, now: run.tricks, of: o.count };
  if (o.type === 'reach' && o.hold) return { type: 'hold', now: Math.floor(run.held), of: o.hold };
  return { type: o.type };
}
