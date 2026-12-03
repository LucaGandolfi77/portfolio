import test from 'node:test';
import assert from 'node:assert/strict';
import level from '../src/worlds/hangar.js';
import school from '../src/missions/data/school.js';
import jobs from '../src/missions/data/hangar.js';
import { validate } from '../src/missions/schema.js';
import { createRun, tick } from '../src/missions/engine.js';
import { createPilot } from '../src/missions/autopilot.js';
import { completed, emptySave, licences, rank, record, shards, unlocked } from '../src/missions/progress.js';
import { arm, createQuad, SPEC, step, STEP } from '../src/sim/quad.js';
import { buildColliders, collide } from '../src/sim/collide.js';
import { PRESETS } from '../src/sim/rates.js';
import { vec } from '../src/sim/math.js';

const all = [...school, ...jobs];
const colliders = buildColliders(level);
const rates = PRESETS.freestyle;

function fly(mission) {
  const quad = createQuad(vec(level.spawn.x, SPEC.radius, level.spawn.z));
  const run = createRun(mission);
  const pilot = createPilot(level);
  assert.ok(arm(quad, mission.mode === 'assist' ? 0.5 : 0, mission.mode));
  while (run.status === 'running') {
    step(quad, pilot(quad, run, mission.mode, rates, STEP), { mode: mission.mode, rates });
    tick(run, quad, collide(quad, colliders), STEP);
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
    for (const o of m.objectives) {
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
