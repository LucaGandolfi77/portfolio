import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTrack, decode, encode, trackId, WORLD_IDS } from '../src/builder/codes.js';
import { dailyAnomaly, trackMission, weekKey, weeklyTrack } from '../src/builder/tracks.js';
import { LEVELS } from '../src/worlds/index.js';
import { createRun, levelFor, tick } from '../src/missions/engine.js';
import { createPilot } from '../src/missions/autopilot.js';
import { validate } from '../src/missions/schema.js';
import { buildColliders, collide } from '../src/sim/collide.js';
import { environment, spawnQuad } from '../src/sim/env.js';
import { arm, step, STEP } from '../src/sim/quad.js';
import { PRESETS } from '../src/sim/rates.js';

function fly(mission) {
  const level = levelFor(mission);
  const colliders = buildColliders(level);
  const quad = spawnQuad(level);
  const run = createRun(mission);
  const pilot = createPilot(level);
  const rates = PRESETS.freestyle;
  assert.ok(arm(quad, 0, mission.mode));
  while (run.status === 'running') {
    step(quad, pilot(quad, run, mission.mode, rates, STEP), { mode: mission.mode, rates });
    tick(run, quad, environment(quad, level, run.time, STEP, collide(quad, colliders)), STEP);
  }
  return run;
}

const built = {
  name: 'Prova', world: 'hangar', laps: 1,
  gates: [{ x: 0, y: 3, z: 3, yaw: 0 }, { x: -7, y: 4, z: -8, yaw: 0.8 }, { x: 8, y: 3.5, z: -6, yaw: -0.9 }]
};

test('build, share, import and race the ghost', () => {
  const mine = fly(trackMission(built));
  assert.equal(mine.status, 'done');
  const code = encode(built, { time: mine.time, line: mine.state.line, splits: mine.state.splits });
  const { track, ghost } = decode(code);
  assert.deepEqual(track, cleanTrack(built));
  assert.equal(trackId(track), trackId(cleanTrack(built)));
  assert.ok(Math.abs(ghost.line.length - mine.state.line.length) <= 3);
  for (const i of [0, 90, 200]) for (const k of [0, 1, 2]) assert.ok(Math.abs(ghost.line[i][k] - mine.state.line[i][k]) < 0.5);
  const theirs = fly(trackMission(track));
  assert.equal(theirs.status, 'done');
  assert.equal(theirs.state.splits.length, ghost.splits.length);
});

test('a code from a stranger is checked, clamped or refused', () => {
  const code = encode(built);
  for (const bad of ['', 'hello', code.slice(0, -1), code.replace('CD1', 'CD9'), `${code}x`, 'a'.repeat(100000)]) {
    assert.throws(() => decode(bad), bad.slice(0, 20));
  }
  const wild = cleanTrack({ ...built, name: 'x'.repeat(99), laps: 99, gates: [{ x: 1e9, y: -4, z: 0, yaw: 0, extra: 1 }, built.gates[0]] });
  assert.deepEqual(wild.gates[0], { x: 55, y: 1.5, z: 0, yaw: 0 });
  assert.equal(wild.name.length, 30);
  assert.equal(wild.laps, 5);
  assert.throws(() => cleanTrack({ ...built, world: '__proto__' }));
  assert.throws(() => cleanTrack({ ...built, gates: [built.gates[0]] }));
  assert.throws(() => cleanTrack({ ...built, gates: [{ x: NaN, y: 3, z: 0, yaw: 0 }, built.gates[0]] }));
  assert.deepEqual([...WORLD_IDS].sort(), Object.keys(LEVELS).sort());
});

test('the date alone fixes the weekly track and the Daily Anomaly', () => {
  assert.equal(weekKey(new Date('2026-12-03T12:00:00Z')), '2026-W49');
  assert.equal(weekKey(new Date('2027-01-01T12:00:00Z')), '2026-W53');
  assert.deepEqual(weeklyTrack(new Date('2026-11-30T01:00:00Z')), weeklyTrack(new Date('2026-12-06T23:00:00Z')));
  assert.deepEqual(dailyAnomaly(new Date('2026-12-03T00:10:00Z')), dailyAnomaly(new Date('2026-12-03T23:50:00Z')));
  assert.deepEqual(validate({ ...dailyAnomaly(new Date('2026-12-03T00:00:00Z')), id: 'daily-01' }), []);
});

test('ten weeks of contests and thirty days of anomalies can all be flown', () => {
  const failed = [];
  for (let i = 0; i < 10; i++) {
    const run = fly(trackMission(cleanTrack(weeklyTrack(new Date(Date.UTC(2026, 11, 3 + i * 7))))));
    if (run.status !== 'done') failed.push(`week ${i} ${run.mission.world} ${run.reason} ${run.passed}`);
  }
  for (let i = 0; i < 30; i++) {
    const run = fly(dailyAnomaly(new Date(Date.UTC(2026, 11, 3 + i))));
    if (run.status !== 'done') failed.push(`day ${i} ${run.mission.world} ${JSON.stringify(run.mission.rules)} ${run.reason}`);
  }
  assert.deepEqual(failed, []);
});
