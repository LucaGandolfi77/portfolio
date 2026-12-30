import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { TABLES, TABLE_H, TABLE_W, getTable } from '../js/tables.js';
import { dictKeys, t, getLang, initLang, setLang } from '../js/i18n.js';
import {
  CAMERAS,
  PREFS_KEY,
  PROFILE_KEY,
  QUALITIES,
  defaultPrefs,
  defaultProfile,
  loadPrefs,
  loadProfile,
  missionSummary,
  normalizePrefs,
  normalizeProfile,
  recordCircuit,
  recordScore,
  savePrefs,
  saveProfile
} from '../js/storage.js';
import {
  FIXED_DT,
  createBall,
  createPhysicsState,
  launchBall,
  nudge,
  releaseCapturedBall,
  resetBallInLane,
  resetTargets,
  spawnBall,
  update as updatePhysics
} from '../js/physics.js';
import {
  actionMove,
  canFireCannon,
  createSession,
  drainFx,
  fireCannon,
  getHud,
  launch,
  nudgeSession,
  pauseSession,
  resumeSession,
  startSession,
  updateSession
} from '../js/rules.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

/* ------------------------------------------------------------------ helpers */

function withSeed(seed, fn) {
  const original = Math.random;
  let state = seed >>> 0;
  Math.random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

function placeBall(session, x, y, vx = 0, vy = 0) {
  const ball = session.physics.balls[0] || createBall(x, y);
  ball.active = true;
  ball.inLane = false;
  ball.capturedBy = null;
  ball.x = x;
  ball.y = y;
  ball.vx = vx;
  ball.vy = vy;
  ball.stuckX = null;
  ball.stuckY = null;
  ball.stuckTime = 0;
  session.physics.balls = [ball];
  return ball;
}

function clearCooldowns(physics) {
  for (const sensor of physics.sensors) {
    sensor.cooldown = 0;
    sensor.active = true;
  }
  for (const obj of physics.objects) obj.cooldown = 0;
}

function hitObject(session, id) {
  const obj = session.physics.objects.find((o) => o.id === id);
  assert.ok(obj, `object ${id} exists`);
  obj.active = true;
  obj.cooldown = 0;
  placeBall(session, obj.x, obj.y, 0, 0);
  return updateSession(session, 1 / 60, {});
}

function triggerSensor(session, sensorId) {
  const sensor = session.physics.sensors.find((s) => s.id === sensorId);
  assert.ok(sensor, `sensor ${sensorId} exists`);
  clearCooldowns(session.physics);
  placeBall(session, sensor.x, sensor.y, 0, 0);
  return updateSession(session, 1 / 60, {});
}

function advance(session, seconds, input = {}) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames && session.state === 'playing'; i += 1) {
    updateSession(session, 1 / 60, input);
  }
  drainFx(session);
}

function readGlbJson(file) {
  const buf = fs.readFileSync(file);
  assert.equal(buf.toString('utf8', 0, 4), 'glTF');
  assert.equal(buf.readUInt32LE(4), 2);
  const jsonLength = buf.readUInt32LE(12);
  assert.equal(buf.toString('utf8', 16, 20), 'JSON');
  return JSON.parse(buf.toString('utf8', 20, 20 + jsonLength));
}

/* ------------------------------------------------------------------ i18n */

test('i18n: EN and IT dictionaries are aligned, complete and interpolate', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.en, keys.it);
  assert.ok(keys.en.length > 150);
  assert.ok(keys.en.every((key) => typeof t(key, null, 'en') === 'string' && t(key, null, 'en').length > 0));
  assert.ok(keys.it.every((key) => typeof t(key, null, 'it') === 'string' && t(key, null, 'it').length > 0));
  assert.equal(t('bannerMission', { name: 'X' }, 'en'), 'Mission complete: X');
  assert.equal(t('circuitTable', { n: 2 }, 'it'), 'Tavolo 2/4');
  assert.equal(t('missing_key_xyz', null, 'en'), 'missing_key_xyz');

  setLang('en');
  assert.equal(getLang(), 'en');
  initLang('it-IT');
  assert.equal(getLang(), 'it');
  initLang('fr');
  assert.equal(getLang(), 'en');
  const required = [
    'title', 'heroTitle', 'playBtn', 'circuitBtn', 'rulesBtn', 'moveBtn', 'nudgeBtn',
    'pausedTitle', 'gameOverTitle', 'circuitTitle', 'tableFamily', 'motionLabel',
    'flipLeft', 'flipRight', 'rulesControlsLabel', 'footer', 'privacyNote'
  ];
  for (const key of required) {
    assert.ok(keys.en.includes(key), `missing ${key}`);
  }
  for (const table of TABLES) {
    for (const key of [table.taglineKey, table.specialKey, table.specialDescKey, ...table.missions.map((m) => m.key)]) {
      assert.ok(keys.en.includes(key), `missing table i18n ${key}`);
    }
  }
});

/* ------------------------------------------------------------------ tables & assets */

test('tables: four distinct tables with missions, assets and valid Blender GLBs', () => {
  assert.equal(TABLES.length, 4);
  assert.deepEqual(TABLES.map((table) => table.id), ['orbital', 'clockwork', 'abyssal', 'vinyl']);
  assert.equal(new Set(TABLES.map((table) => table.specialKey)).size, 4);
  assert.equal(new Set(TABLES.map((table) => table.taglineKey)).size, 4);

  for (const table of TABLES) {
    assert.equal(table.missions.length, 3);
    assert.ok(table.difficulty >= 1 && table.difficulty <= 3);
    assert.ok(table.bpm >= 60 && table.bpm <= 200);
    assert.ok(fs.existsSync(path.join(ROOT, table.preview)), `preview exists: ${table.preview}`);
    const modelPath = path.join(ROOT, table.model);
    assert.ok(fs.existsSync(modelPath), `model exists: ${table.model}`);
    const glb = readGlbJson(modelPath);
    const names = new Set((glb.nodes || []).map((node) => node.name));
    for (const required of ['FlipperL', 'FlipperR', 'Bumper_0', 'Bumper_1', 'Bumper_2', 'Target_0', 'Spinner', 'Saucer', 'Centerpiece', `${table.id}_Cabinet`]) {
      assert.ok(names.has(required), `${table.id} GLB has ${required}`);
    }
    assert.ok(glb.meshes && glb.meshes.length >= 20, `${table.id} GLB has meshes`);
    assert.ok(fs.statSync(modelPath).size > 150_000, `${table.id} GLB is non-trivial`);

    for (const obj of [...table.layout.bumpers, ...table.layout.targets, ...table.layout.sensors]) {
      assert.ok(obj.x > 0 && obj.x < TABLE_W && obj.y > 0 && obj.y < TABLE_H, `${table.id} ${obj.id} inside playfield`);
      assert.ok(obj.r > 0 && obj.r < 12);
    }
    const ids = [...table.layout.bumpers, ...table.layout.targets, ...table.layout.sensors].map((obj) => obj.id);
    assert.equal(new Set(ids).size, ids.length, `${table.id} ids unique`);
    for (let i = 0; i < table.layout.bumpers.length; i += 1) {
      for (let j = i + 1; j < table.layout.bumpers.length; j += 1) {
        const a = table.layout.bumpers[i];
        const b = table.layout.bumpers[j];
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r, `${table.id} bumpers ${i}-${j} do not overlap`);
      }
    }
    assert.equal(getTable(table.id).name, table.name);
  }
  assert.equal(getTable('unknown').id, 'orbital');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/og.webp')));
  assert.ok(fs.existsSync(path.join(ROOT, 'icons/icon-192.png')));
  assert.ok(fs.existsSync(path.join(ROOT, 'icons/icon-512.png')));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets/hero.webp')));
});

/* ------------------------------------------------------------------ storage */

test('storage: normalizes prefs and profile safely', () => {
  assert.deepEqual(defaultPrefs(), { quality: 'high', camera: 'classic', sound: true, reducedMotion: false });
  assert.deepEqual(normalizePrefs('{bad json'), defaultPrefs());
  assert.deepEqual(normalizePrefs(null), defaultPrefs());
  assert.deepEqual(normalizePrefs([1, 2]), defaultPrefs());
  assert.deepEqual(normalizePrefs({ quality: 'ultra', camera: 'side', sound: 0, reducedMotion: 1 }), {
    quality: 'high', camera: 'classic', sound: false, reducedMotion: true
  });
  assert.deepEqual(QUALITIES, ['high', 'balanced', 'low']);
  assert.deepEqual(CAMERAS, ['classic', 'cabinet', 'close']);

  const fallback = defaultProfile();
  assert.equal(Object.keys(fallback.tables).length, 4);
  assert.equal(fallback.circuitBest, 0);
  const normalized = normalizeProfile({
    tables: {
      orbital: {
        best: '1200.9',
        plays: -4,
        top: [100, 'bad', -3, 500, '900', 200, 300, 400, 600],
        missions: { 'orbital-cdt': true, 'orbital-orbits': 0, unknown: true }
      },
      ghost: { best: 999 }
    },
    circuitBest: '5000',
    circuits: 2.8
  });
  assert.deepEqual(normalized.tables.orbital.best, 1200);
  assert.equal(normalized.tables.orbital.plays, 0);
  assert.deepEqual(normalized.tables.orbital.top, [900, 600, 500, 400, 300]);
  assert.deepEqual(normalized.tables.orbital.missions, { 'orbital-cdt': true });
  assert.equal(normalized.tables.ghost, undefined);
  assert.equal(normalized.tables.vinyl.best, 0);
  assert.equal(normalized.circuitBest, 5000);
  assert.equal(normalized.circuits, 2);
});

test('storage: records top five, records, missions and circuit totals', () => {
  let profile = defaultProfile();
  const missions = [{ id: 'orbital-cdt', done: true }, { id: 'orbital-orbits', done: false }];
  for (const score of [1000, 5000, 3000, 0, 7000, 2000, 4000]) {
    const result = recordScore(profile, 'orbital', score, missions);
    profile = result.profile;
  }
  assert.equal(profile.tables.orbital.best, 7000);
  assert.equal(profile.tables.orbital.plays, 7);
  assert.deepEqual(profile.tables.orbital.top, [7000, 5000, 4000, 3000, 2000]);
  assert.equal(profile.tables.orbital.missions['orbital-cdt'], true);
  assert.equal(profile.tables.orbital.missions['orbital-orbits'], undefined);

  const noRecord = recordScore(profile, 'orbital', 100);
  assert.equal(noRecord.record, false);
  assert.equal(noRecord.profile.tables.orbital.best, 7000);
  const record = recordScore(profile, 'vinyl', 12000);
  assert.equal(record.record, true);
  assert.equal(record.best, 12000);

  const circuited = recordCircuit(record.profile, 25000);
  assert.equal(circuited.circuitBest, 25000);
  assert.equal(circuited.circuits, 1);
  const lower = recordCircuit(circuited, 9000);
  assert.equal(lower.circuitBest, 25000);
  assert.equal(lower.circuits, 2);

  assert.deepEqual(missionSummary(circuited, 'orbital'), { done: 1, total: 3 });
  assert.deepEqual(missionSummary(circuited, 'nope'), { done: 0, total: 0 });

  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
  savePrefs({ quality: 'low', camera: 'close', sound: false, reducedMotion: true });
  saveProfile(circuited);
  assert.ok(store.has(PREFS_KEY));
  assert.ok(store.has(PROFILE_KEY));
  assert.equal(PREFS_KEY, 'pf.pinball-classic.prefs');
  assert.equal(PROFILE_KEY, 'pf.pinball-classic.profile');
  assert.deepEqual(loadPrefs(), { quality: 'low', camera: 'close', sound: false, reducedMotion: true });
  assert.equal(loadProfile().circuitBest, 25000);
  assert.equal(loadProfile().tables.vinyl.best, 12000);
  store.set(PREFS_KEY, 'not-json');
  assert.deepEqual(loadPrefs(), defaultPrefs());
});

/* ------------------------------------------------------------------ physics */

test('physics: fixed-step simulation is deterministic for identical inputs', () => {
  const run = () => withSeed(42, () => {
    const table = getTable('orbital');
    const state = createPhysicsState(table);
    resetBallInLane(state);
    assert.equal(launchBall(state, 0.65), true);
    assert.equal(launchBall(state, 0.65), false);
    const events = [];
    for (let i = 0; i < 240; i += 1) {
      events.push(...updatePhysics(state, 1 / 60, { left: i % 50 < 15, right: i % 70 > 40 }));
    }
    return {
      events: events.map((event) => `${event.type}:${event.kind || event.id || event.sensorId || ''}`),
      balls: state.balls.map((ball) => ({ x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy })),
      flippers: { left: state.flippers.left.angle, right: state.flippers.right.angle }
    };
  });
  const first = run();
  const second = run();
  assert.deepEqual(first, second);
  assert.equal(FIXED_DT, 1 / 120);
  assert.ok(first.events.includes('launch:'));
});

test('physics: launch exits up the lane, flippers swing, captured balls release, nudges tilt', () => {
  const state = createPhysicsState(getTable('orbital'));
  const ball = resetBallInLane(state);
  assert.equal(ball.inLane, true);
  assert.equal(updatePhysics(state, 0.2, {}).length, 0, 'lane ball is held until launched');
  launchBall(state, 0.8);
  let sawPlayfield = false;
  for (let i = 0; i < 120; i += 1) {
    updatePhysics(state, 1 / 60, { left: true, right: false });
    const active = state.balls[0];
    if (active && active.x < 85 && active.y < 140) sawPlayfield = true;
  }
  assert.ok(sawPlayfield, 'ball leaves the launch lane into the playfield');
  assert.ok(state.flippers.left.angle < state.flippers.left.restAngle, 'left flipper swings up');
  assert.ok(Math.abs(state.flippers.left.angle - state.flippers.left.activeAngle) < 1e-6);
  assert.ok(Math.abs(state.flippers.right.angle - state.flippers.right.restAngle) < 1e-6);

  // Expand test state fresh for capture release + nudge.
  const s2 = createPhysicsState(getTable('orbital'));
  resetBallInLane(s2);
  launchBall(s2, 0.5);
  updatePhysics(s2, 1 / 60, {});
  const b2 = s2.balls[0];
  b2.x = 50; b2.y = 112; b2.capturedBy = 'saucer';
  const sensor = s2.sensors.find((sensorObj) => sensorObj.id === 'saucer');
  assert.equal(releaseCapturedBall(s2, 'saucer'), true);
  assert.equal(b2.capturedBy, null);
  assert.ok(s2.balls[0].vy < -200);
  assert.ok(sensor.cooldown > 0.5);
  assert.equal(releaseCapturedBall(s2, 'saucer'), false);

  const s3 = createPhysicsState(getTable('vinyl'));
  resetBallInLane(s3);
  launchBall(s3, 0.5);
  updatePhysics(s3, 1 / 60, {});
  const firstNudge = nudge(s3, 1);
  assert.equal(firstNudge.tilted, false);
  assert.equal(nudge(s3, 1).cooldown, true);
  s3.time += 0.4;
  s3.nudgeCooldown = 0;
  nudge(s3, 1);
  s3.time += 0.4;
  s3.nudgeCooldown = 0;
  const third = nudge(s3, 1);
  assert.equal(third.tilted, true);
  assert.ok(s3.tiltedUntil > s3.time);

  const s4 = createPhysicsState(getTable('orbital'));
  const a = createBall(40, 60);
  const b = spawnBall(s4, { x: 42, y: 60, vx: -60, vy: 0, extra: true });
  const ballBefore = a.x;
  assert.ok(b.extra);
  assert.ok(ballBefore < 41);
});

/* ------------------------------------------------------------------ session lifecycle */

test('rules: start, launch, ball save, drain and game over flow', () => {
  const session = createSession('orbital');
  assert.equal(session.state, 'ready');
  assert.equal(session.ballsLeft, 3);
  assert.equal(launch(session, 0.7), false, 'cannot launch before start');
  startSession(session);
  assert.equal(session.state, 'playing');
  assert.equal(launch(session, 0.7), true);
  assert.equal(session.launches, 1);
  advance(session, 0.6);
  assert.equal(session.launches, 1, 'launch is counted once');
  assert.ok(session.stats.skillShots >= 1, 'launch orbit grants skill shot');
  assert.ok(session.score > 0);
  assert.ok(session.ballSaveUntil > session.elapsed);

  // Force a drain during ball save.
  const ballsLeft = session.ballsLeft;
  placeBall(session, 50, TABLE_H + 20, 0, 100);
  updateSession(session, 1 / 60, {});
  assert.equal(session.ballsLeft, ballsLeft);
  assert.equal(session.ballSaveUsed, true);
  assert.equal(session.physics.balls.length, 1);
  assert.equal(session.physics.balls[0].inLane, true);
  assert.ok(drainFx(session).some((fx) => fx.type === 'banner' && fx.key === 'bannerBallSave'));

  // Expire ball save and drain three times.
  session.elapsed = 60;
  session.ballSaveUntil = 0;
  for (let expected = 2; expected >= 0; expected -= 1) {
    placeBall(session, 50, TABLE_H + 20, 0, 100);
    updateSession(session, 1 / 60, {});
    if (expected > 0) {
      assert.equal(session.state, 'playing');
      assert.equal(session.ballsLeft, expected);
      assert.equal(session.physics.balls[0].inLane, true);
      session.elapsed = 60;
      session.ballSaveUntil = 0;
    }
  }
  assert.equal(session.ballsLeft, 0);
  assert.equal(session.state, 'gameover');
  assert.equal(updateSession(session, 1 / 60, {}).length, 0);

  pauseSession(session);
  resumeSession(session);
  assert.equal(session.state, 'gameover');
  const live = createSession('vinyl');
  startSession(live);
  pauseSession(live);
  assert.equal(live.state, 'paused');
  updateSession(live, 1 / 60, {});
  assert.equal(live.elapsed, 0);
  resumeSession(live);
  assert.equal(live.state, 'playing');

  const nudged = nudgeSession(live, 1);
  assert.equal(nudged.tilted, false);
  assert.equal(live.stats.nudges, 1);
});

/* ------------------------------------------------------------------ orbital */

test('orbital cadet: lanes, orbits, kickback, overdrive and satellite swarm', () => {
  const session = createSession('orbital');
  startSession(session);

  // C-D-T lanes.
  triggerSensor(session, 'laneC');
  triggerSensor(session, 'laneD');
  let hud = getHud(session);
  assert.equal(hud.widget.lanes.C, true);
  assert.equal(hud.widget.lanes.D, true);
  assert.equal(hud.widget.lanes.T, false);
  const beforeLanes = session.score;
  triggerSensor(session, 'laneT');
  hud = getHud(session);
  assert.equal(hud.widget.lanes.C, false);
  assert.equal(session.stats.lanes, 1);
  assert.equal(session.multiplier, 2);
  assert.ok(session.score - beforeLanes >= 2500 * 1 + 250);
  assert.ok(session.missions.find((m) => m.id === 'orbital-cdt').done);
  drainFx(session);

  // Kickback every three bumpers.
  for (let i = 0; i < 2; i += 1) hitObject(session, 'b0');
  assert.equal(session.physics.kickbackArmed, false);
  hitObject(session, 'b0');
  assert.equal(session.physics.kickbackArmed, true);
  drainFx(session);

  // Orbit target x3 arms Warp.
  const multBefore = session.multiplier;
  for (let i = 0; i < 3; i += 1) {
    hitObject(session, 't0');
    resetTargets(session.physics, ['t0']);
    clearCooldowns(session.physics);
  }
  hud = getHud(session);
  assert.equal(hud.widget.warpReady, true);
  assert.ok(session.stats.orbits >= 3);
  assert.ok(session.multiplier >= multBefore);
  drainFx(session);

  // Saucer with warp ready launches Satellite Swarm.
  const orbitMission = session.missions.find((m) => m.id === 'orbital-orbits');
  assert.equal(orbitMission.done, true);
  triggerSensor(session, 'saucer');
  assert.equal(session.stats.multiballs, 1);
  assert.ok(session.physics.balls.filter((b) => b.active).length >= 3);
  assert.ok(session.missions.find((m) => m.id === 'orbital-multiball').done);
  assert.ok(drainFx(session).some((fx) => fx.type === 'banner' && fx.key === 'bannerSatelliteSwarm'));

  // Overdrive doubles scoring.
  const fresh = createSession('orbital');
  startSession(fresh);
  fresh.moveCharge = 5;
  assert.equal(actionMove(fresh), true);
  assert.equal(fresh.movesUsed, 1);
  assert.ok(fresh.modes.overdriveUntil > fresh.elapsed);
  const scoreBefore = fresh.score;
  hitObject(fresh, 't1');
  // t1 gives 100 base + 800 bonus, both doubled by Overdrive.
  assert.equal(fresh.score - scoreBefore, 1800);
  assert.ok(drainFx(fresh).some((fx) => fx.type === 'banner' && fx.key === 'bannerOverdrive'));
  fresh.moveCharge = 4;
  assert.equal(actionMove(fresh), false);
});

/* ------------------------------------------------------------------ clockwork */

test('clockwork alchemist: gear sequence, transmutation, bell and time dilation', () => {
  const session = createSession('clockwork');
  startSession(session);

  // Gear order b0 -> b1 -> b2 repeated three times.
  hitObject(session, 'b0');
  assert.equal(session.gearIndex, 1);
  hitObject(session, 'b2');
  assert.equal(session.gearIndex, 0, 'wrong gear resets sequence');
  for (let round = 0; round < 3; round += 1) {
    hitObject(session, 'b0');
    hitObject(session, 'b1');
    hitObject(session, 'b2');
    clearCooldowns(session.physics);
  }
  assert.equal(session.stats.gears, 3);
  assert.ok(session.gearLevel >= 3);
  assert.ok(session.multiplier >= 4);
  assert.ok(session.physics.kickbackArmed);
  assert.ok(session.missions.find((m) => m.id === 'clockwork-gears').done);
  drainFx(session);

  // Transmutation.
  const multBefore = session.multiplier;
  for (const id of ['ignis', 'aqua', 'aer']) hitObject(session, id);
  assert.equal(session.stats.transmutations, 1);
  assert.ok(session.modes.transmuteUntil > session.elapsed);
  assert.equal(session.multiplier, multBefore + 1);
  assert.deepEqual(session.alchemy, { ignis: false, aqua: false, aer: false });
  assert.ok(session.missions.find((m) => m.id === 'clockwork-transmute').done);
  drainFx(session);

  // Bell capture, scoring and automatic release without instant recapture.
  const sensor = session.physics.sensors.find((s) => s.id === 'bell');
  clearCooldowns(session.physics);
  placeBall(session, sensor.x, sensor.y, 0, 0);
  updateSession(session, 1 / 60, {});
  assert.equal(session.stats.bells, 1);
  assert.equal(session.physics.balls[0].capturedBy, 'bell');
  advance(session, 1.25);
  assert.equal(session.stats.bells, 1, 'bell does not instantly recapture');
  assert.equal(session.physics.balls.some((b) => b.capturedBy === 'bell'), false);
  drainFx(session);

  // Time Dilation slows physics and expires.
  const fresh = createSession('clockwork');
  startSession(fresh);
  fresh.physics.balls[0].inLane = true;
  fresh.moveCharge = 5;
  assert.equal(actionMove(fresh), true);
  updateSession(fresh, 1 / 60, {});
  assert.ok(Math.abs(fresh.physics.timeScale - 0.62) < 1e-9);
  assert.equal(getHud(fresh).widget.timeDilationRemaining > 5, true);
  advance(fresh, 6.3);
  updateSession(fresh, 1 / 60, {});
  assert.equal(fresh.physics.timeScale, 1);
});

/* ------------------------------------------------------------------ abyssal */

test('abyssal pearl: pearl bank, clam jackpot, cannon, kraken, tide and surge', () => {
  const session = createSession('abyssal');
  startSession(session);

  // Tide sensor flips tide.
  assert.equal(session.tide, 1);
  triggerSensor(session, 'tideL');
  assert.equal(session.tide, -1);
  assert.ok(drainFx(session).some((fx) => fx.type === 'banner' && fx.key === 'bannerTideRight'));

  // Pearl bank opens the clam.
  for (const id of ['pearl0', 'pearl1', 'pearl2', 'pearl3']) hitObject(session, id);
  assert.equal(session.clamOpen, true);
  assert.equal(session.stats.pearlBanks, 1);
  assert.equal(session.multiplier, 2);
  assert.ok(session.missions.find((m) => m.id === 'abyssal-pearls').done);
  drainFx(session);

  // Clam jackpot.
  const beforeJackpot = session.score;
  triggerSensor(session, 'clam');
  assert.equal(session.score - beforeJackpot >= 8000, true);
  assert.equal(session.clamOpen, false);
  assert.deepEqual(session.pearls, { pearl0: false, pearl1: false, pearl2: false, pearl3: false });
  assert.ok(drainFx(session).some((fx) => fx.type === 'banner' && fx.key === 'bannerPearlJackpot'));
  assert.equal(session.physics.balls[0].capturedBy, 'clam');
  advance(session, 1.3);
  assert.equal(session.physics.balls.some((b) => b.capturedBy === 'clam'), false, 'clam releases ball');

  // Cannon capture, manual fire, Kraken window and multiball.
  const fresh = createSession('abyssal');
  startSession(fresh);
  triggerSensor(fresh, 'cannon');
  assert.equal(fresh.physics.balls[0].capturedBy, 'cannon');
  assert.equal(canFireCannon(fresh), true);
  assert.ok(drainFx(fresh).some((fx) => fx.type === 'banner' && fx.key === 'bannerCannonReady'));
  assert.equal(fireCannon(fresh), true);
  assert.equal(canFireCannon(fresh), false);
  assert.equal(fresh.stats.cannonShots, 1);
  assert.ok(fresh.krakenWindowUntil > fresh.elapsed);
  assert.equal(fresh.physics.balls[0].capturedBy, null);
  const freshFx = [];
  for (let i = 0; i < 21; i += 1) {
    updateSession(fresh, 1 / 60, {});
    freshFx.push(...drainFx(fresh));
  }
  assert.equal(fresh.stats.krakenMultiballs, 1);
  assert.ok(fresh.stats.multiballs >= 1);
  assert.ok(fresh.physics.balls.filter((b) => b.active).length >= 3);
  assert.ok(fresh.missions.find((m) => m.id === 'abyssal-kraken').done);
  assert.ok(freshFx.some((fx) => fx.type === 'banner' && fx.key === 'bannerKrakenMultiball'));

  // Auto-fire after holding in cannon.
  const auto = createSession('abyssal');
  startSession(auto);
  triggerSensor(auto, 'cannon');
  auto.physics.balls.forEach((b) => { if (b.capturedBy) b.capturedBy = 'cannon'; });
  placeBall(auto, 78, 102, 0, 0);
  auto.physics.balls[0].capturedBy = 'cannon';
  auto.captures = { cannon: { at: 0.9, manual: true } };
  auto.cannonHeldUntil = 0.9;
  auto.elapsed = 0.5;
  advance(auto, 0.6);
  assert.equal(auto.stats.cannonShots, 1, 'cannon auto-fires after the hold timer');

  // Tide Surge signature move.
  const surge = createSession('abyssal');
  startSession(surge);
  surge.tide = 1;
  surge.moveCharge = 5;
  surge.physics.balls[0].inLane = true;
  assert.equal(actionMove(surge), true);
  assert.equal(surge.tide, -1);
  assert.ok(surge.modes.surgeUntil > surge.elapsed);
  updateSession(surge, 1 / 60, {});
  assert.ok(Math.abs(surge.physics.currentX) === 26);
  const hud = getHud(surge);
  assert.equal(hud.widget.tideSurge, true);
  assert.ok(hud.widget.surgeRemaining > 9);
  assert.ok(drainFx(surge).some((fx) => fx.type === 'banner' && fx.key === 'bannerTideSurge'));
});

/* ------------------------------------------------------------------ vinyl */

test('vinyl rush: beat sync, groove, Drop the Bass, tracks and Scratch Burst', () => {
  const period = 60 / getTable('vinyl').bpm;

  // Beat sync fills Groove and triggers Drop the Bass.
  const beat = createSession('vinyl');
  startSession(beat);
  const bumper = beat.physics.objects.find((o) => o.id === 'b0');
  for (let i = 0; i < 8; i += 1) {
    beat.elapsed = period * (i + 1);
    bumper.cooldown = 0;
    placeBall(beat, bumper.x, bumper.y, 0, 0);
    updateSession(beat, 1 / 60, {});
  }
  assert.equal(beat.stats.beatHits, 8);
  assert.equal(beat.stats.bassDrops, 1);
  assert.equal(beat.bassDropActive, true);
  assert.equal(beat.multiplier, 2);
  assert.equal(beat.physics.kickbackArmed, true);
  assert.ok(beat.stats.maxBallsInPlay >= 3);
  assert.ok(beat.missions.find((m) => m.id === 'vinyl-beats').done);
  assert.ok(beat.missions.find((m) => m.id === 'vinyl-bass').done);
  const bassFx = drainFx(beat);
  assert.ok(bassFx.some((fx) => fx.type === 'banner' && fx.key === 'bannerDropTheBass'));
  assert.ok(bassFx.some((fx) => fx.type === 'beat'));

  // Track bank A-D completes and steps the multiplier.
  const tracks = createSession('vinyl');
  startSession(tracks);
  for (const id of ['trackA', 'trackB', 'trackC', 'trackD']) hitObject(tracks, id);
  assert.equal(tracks.stats.tracks, 1);
  assert.equal(tracks.multiplier, 2);
  assert.deepEqual(tracks.tracks, { trackA: false, trackB: false, trackC: false, trackD: false });
  assert.ok(tracks.missions.find((m) => m.id === 'vinyl-tracks').progress >= 1);
  assert.ok(drainFx(tracks).some((fx) => fx.type === 'banner' && fx.key === 'bannerTrackComplete'));
  // Pending reset restores the targets.
  tracks.elapsed += 1.3;
  updateSession(tracks, 1 / 60, {});
  assert.ok(tracks.physics.objects.filter((o) => o.kind === 'target').every((o) => o.active));

  // Scratch Burst: x3 scoring for 6s and wider beat window.
  const scratch = createSession('vinyl');
  startSession(scratch);
  scratch.elapsed = period * 0.5;
  scratch.moveCharge = 5;
  assert.equal(actionMove(scratch), true);
  assert.equal(scratch.multiplier, 2);
  assert.ok(scratch.modes.scratchUntil > scratch.elapsed + 5);
  assert.equal(getHud(scratch).widget.scratchRemaining > 5, true);
  const scoreBefore = scratch.score;
  const b0 = scratch.physics.objects.find((o) => o.id === 'b0');
  b0.cooldown = 0;
  placeBall(scratch, b0.x, b0.y, 0, 0);
  updateSession(scratch, 1 / 60, {});
  // 170 base * multiplier 2 * Scratch x3; off-beat so no Beat Sync extra.
  assert.equal(scratch.score - scoreBefore, 170 * 2 * 3);
  assert.ok(drainFx(scratch).some((fx) => fx.type === 'banner' && fx.key === 'bannerScratchBurst'));
});

/* ------------------------------------------------------------------ full games */

test('all four tables play through to game over without stuck balls', () => {
  for (const table of TABLES) {
    withSeed(20261229, () => {
      const session = createSession(table.id);
      startSession(session);
      let relaunches = 0;
      let maximumUnstuck = 0;
      for (let frame = 0; frame < 60 * 90 && session.state === 'playing'; frame += 1) {
        const inLane = session.physics.balls.some((ball) => ball.active && ball.inLane && !ball.capturedBy);
        if (inLane && frame % 45 === 0) {
          assert.equal(launch(session, 0.72), true);
          relaunches += 1;
        }
        for (const event of updateSession(session, 1 / 60, {})) {
          if (event.type === 'unstuck') maximumUnstuck += 1;
        }
      }
      drainFx(session);
      assert.equal(session.state, 'gameover', `${table.id} ends`);
      assert.equal(session.ballsLeft, 0);
      assert.ok(session.score > 0, `${table.id} scores`);
      assert.equal(session.stats.drains, 6, `${table.id} drains three balls plus ball saves`);
      assert.equal(session.launches, 6, `${table.id} launches every ball`);
      assert.ok(session.stats.skillShots >= 3, `${table.id} skill shots`);
      assert.ok(session.elapsed < 90);
      assert.equal(relaunches, 6);
      assert.ok(maximumUnstuck <= 3, `${table.id} anti-stuck is only a safety net (${maximumUnstuck})`);
    });
  }
});
