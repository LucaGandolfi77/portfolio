import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/worlds/index.js';
import eras from '../src/missions/data/eras.js';
import eras2 from '../src/missions/data/eras2.js';
import finale from '../src/missions/data/finale.js';
import { environment, spawnQuad } from '../src/sim/env.js';
import school from '../src/missions/data/school.js';
import jobs from '../src/missions/data/hangar.js';
import { validate } from '../src/missions/schema.js';
import arcade, { KINDS } from '../src/missions/data/arcade.js';
import { createRun, levelFor, tick } from '../src/missions/engine.js';
import { createPilot } from '../src/missions/autopilot.js';
import { completed, emptySave, licences, rank, record, shards, unlocked } from '../src/missions/progress.js';
import { arm, createQuad, SPEC, step, STEP } from '../src/sim/quad.js';
import { buildColliders, collide } from '../src/sim/collide.js';
import { PRESETS } from '../src/sim/rates.js';
import { vec } from '../src/sim/math.js';

const all = [...school, ...jobs, ...eras, ...eras2, ...finale, ...arcade];
const rates = PRESETS.freestyle;

function fly(mission) {
  const level = levelFor(mission);
  const colliders = buildColliders(level);
  const quad = spawnQuad(level);
  const run = createRun(mission);
  const pilot = createPilot(level);
  assert.ok(arm(quad, mission.mode === 'assist' ? 0.5 : 0, mission.mode));
  while (run.status === 'running') {
    step(quad, pilot(quad, run, mission.mode, rates, STEP), { mode: mission.mode, rates });
    tick(run, quad, environment(quad, level, run.time, STEP, collide(quad, colliders)), STEP);
  }
  return { run, quad };
}

test('every mission validates and its links resolve', () => {
  const ids = new Set(all.map(m => m.id));
  assert.equal(ids.size, all.length);
  assert.equal(school.length, 20);
  for (const m of all) {
    assert.deepEqual(validate(m), []);
    for (const id of m.requires) assert.ok(ids.has(id), `${m.id} requires ${id}`);
    const level = levelFor(m);
    for (const o of m.objectives) {
      if (o.actor) assert.ok(level.actors.some(a => a.id === o.actor), m.id);
      for (const g of o.list ?? []) assert.ok(level.gates[g], m.id);
      for (const p of [o.at, ...(o.items ?? [])].filter(Boolean)) {
        assert.ok(Math.abs(p.x) < level.size.width / 2 && Math.abs(p.z) < level.size.depth / 2 && p.y < level.size.height - 2, m.id);
      }
    }
  }
});

for (const mission of all) {
  test(`${mission.id} can be flown to the end within its time limit`, () => {
    const { run, quad } = fly(mission);
    assert.equal(run.status, 'done', `${run.reason} at objective ${run.index}, ${run.time.toFixed(1)}s, pos ${JSON.stringify(quad.pos)} held ${run.held} passed ${run.passed}`);
  });
}

test('each era has six jobs behind its Chrono Shards', () => {
  for (const [world, need] of [['giza', 3], ['colosseum', 6], ['fjord', 9], ['kyoto', 12]]) {
    const set = eras.filter(m => m.world === world);
    assert.equal(set.length, 6);
    assert.ok(!unlocked(emptySave(), set[0], need - 1) && unlocked(emptySave(), set[0], need));
  }
});

test('spawns and gate approaches are clear of the scenery', () => {
  for (const level of Object.values(LEVELS)) {
    const { boxes } = buildColliders(level);
    const inside = p => boxes.some(b => ['x', 'y', 'z'].every(k => p[k] > b.min[k] - 0.2 && p[k] < b.max[k] + 0.2));
    assert.ok(!inside({ ...level.spawn, y: 0.3 }), level.id);
    for (const g of level.gates) for (const d of [-3, 0, 3]) {
      assert.ok(!inside({ x: g.x + Math.sin(g.yaw) * d, y: g.y, z: g.z + Math.cos(g.yaw) * d }), `${level.id} gate at ${g.x},${g.z}`);
    }
  }
});

test('every P5 mode has at least two missions', () => {
  for (const kind of KINDS) assert.ok(arcade.filter(m => m.arcade === kind).length >= 2, kind);
});

test('touching an echo, or knocking fragile cargo, ends the run', () => {
  const echo = arcade.find(m => m.arcade === 'echo');
  const quad = createQuad(vec(0, 3, 0));
  quad.armed = true;
  const run = createRun(echo);
  run.started = true;
  run.state.past.push(Array.from({ length: 200 }, () => [0, 3, 0]));  // a past self parked in the way
  for (let i = 0; i < 400 && run.status === 'running'; i++) tick(run, quad, { speed: 0, gate: -1 }, STEP);
  assert.equal(run.reason, 'echo');
  const porcelain = createRun(arcade.find(m => m.id === 'courier-02'));
  porcelain.started = true;
  porcelain.state.carrying = true;
  tick(porcelain, quad, { speed: 3, gate: -1 }, STEP);
  assert.equal(porcelain.reason, 'broken');
});

test('a paradox hoop only counts in its own era', () => {
  const run = createRun(arcade.find(m => m.id === 'paradox-01'));
  const quad = createQuad(vec(0, 3, 3.9));
  quad.armed = run.started = true;
  quad.prev = vec(0, 3, 4.1);
  run.era = 'future';
  tick(run, quad, { speed: 0, gate: -1 }, STEP);
  assert.equal(run.passed, 0);
  run.era = 'past';
  tick(run, quad, { speed: 0, gate: -1 }, STEP);
  assert.equal(run.passed, 1);
});

test('each later world has four jobs, openable with the shards earned before it', () => {
  let earnable = [...jobs, ...eras].length;
  for (const [world, need] of [['workshop', 15], ['steam', 18], ['jade', 21], ['neon', 24], ['shard', 27], ['abyss', 30], ['selene', 33], ['paper', 36], ['dino', 39]]) {
    const set = eras2.filter(m => m.world === world);
    assert.equal(set.length, 4);
    assert.equal(set[0].shardsNeeded, need);
    assert.ok(earnable >= need, world);
    earnable += set.length;
  }
});

test('world rules: the Moon falls slowly, the void and paper break the craft', () => {
  const fall = level => {
    const quad = spawnQuad(level);
    quad.pos.y = 20;
    for (let i = 0; i < 240; i++) step(quad, { throttle: 0 }, { mode: 'acro', rates });
    return 20 - quad.pos.y;
  };
  assert.ok(fall(LEVELS.selene) < fall(LEVELS.hangar) / 3);
  for (const [level, pos, speed] of [[LEVELS.shard, vec(10, 0.18, 0), 0], [LEVELS.paper, vec(0, 5, 0), 4]]) {
    const quad = spawnQuad(level);
    quad.pos = pos;
    quad.armed = true;
    environment(quad, level, 0, STEP, { speed, gate: -1 });
    assert.ok(quad.crashed, level.id);
  }
});

test('the same mission flies the same way twice', () => {
  assert.equal(fly(school[4]).run.time, fly(school[4]).run.time);
});

test('stars, points, shards, licences and unlocking', () => {
  const save = emptySave();
  assert.ok(unlocked(save, school[0]) && !unlocked(save, school[1]) && !unlocked(save, jobs[0]));
  const run = { status: 'done', mission: school[0], stars: [true, false, true], time: 20 };
  assert.equal(record(save, run), school[0].fp + 50);
  assert.equal(record(save, run), 0);
  assert.equal(record(save, { ...run, stars: [true, true, false], time: 9 }), 25);
  assert.equal(save.best['school-01'], 9);
  assert.ok(unlocked(save, school[1]));
  assert.deepEqual(licences(save), []);
  for (const m of [...school.slice(0, 5), jobs[0]]) record(save, { status: 'done', mission: m, stars: [true, true, true], time: 1 });
  assert.ok(completed(save, 'school-05') && unlocked(save, jobs[0]));
  assert.deepEqual(licences(save), ['hover']);
  assert.equal(shards(save, jobs), 1);
  assert.equal(rank(0), 1);
  assert.equal(rank(1e9), 30);
});

test('a crash or running out of time fails the mission', () => {
  const quad = createQuad();
  quad.armed = true;
  const late = createRun(school[0]);
  late.time = school[0].timeLimit;
  assert.equal(tick(late, quad, { speed: 0, gate: -1 }, STEP), 'failed');
  quad.crashed = true;
  const crashed = createRun(school[0]);
  crashed.started = true;
  tick(crashed, quad, { speed: 9, gate: -1 }, STEP);
  assert.equal(crashed.reason, 'crash');
});

test('a boss flight ends on the third knock, and the Fracture waits for 45 shards', () => {
  const boss = finale.find(m => m.id === 'boss-01');
  const run = createRun(boss);
  const quad = createQuad(vec(0, 3, 0));
  quad.armed = true;
  for (let i = 0; i < 3; i++) tick(run, quad, { speed: 2, gate: -1 }, STEP);
  assert.equal(run.reason, 'hits');
  const first = finale.find(m => m.id === 'fracture-01');
  assert.ok(!unlocked(emptySave(), first, 44) && unlocked(emptySave(), first, 45));
  const others = [...jobs, ...eras, ...eras2].filter(m => m.shards).reduce((n, m) => n + m.shards, 0);
  assert.ok(others >= 45, `only ${others} shards before the finale`);
});
