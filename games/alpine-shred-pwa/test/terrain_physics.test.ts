import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MountainTerrain, CHUNK_LENGTH, DAILY_FINISH_DIST, SLOPESTYLE_FINISH_DIST, finishDistanceFor } from '../src/engine/terrain.ts';
import { RiderPhysics } from '../src/engine/physics.ts';
import { TrickEngine } from '../src/engine/tricks.ts';
import type { ChunkFeatures, InputState } from '../src/types.ts';

const NEUTRAL: InputState = {
  steerX: 0,
  steerY: 0,
  jumpHeld: false,
  jumpPressed: false,
  jumpReleased: false,
  grab: 'none',
  boostHeld: false
};

function input(patch: Partial<InputState>): InputState {
  return { ...NEUTRAL, ...patch };
}

test('piste centerline and zone sequence are deterministic and continuous', () => {
  const terrain = new MountainTerrain();
  const c0 = terrain.getPisteCenterX(-10);
  const c1 = terrain.getPisteCenterX(-10.5);
  assert.ok(Math.abs(c1 - c0) < 2, 'centerline should move smoothly');
  assert.ok(Math.abs(terrain.getPisteYaw(-10)) < Math.PI / 2);
  assert.ok(Math.abs(terrain.getPisteYaw(-40) - terrain.getPisteYaw(-40)) < 1e-12);

  assert.equal(terrain.getZone(-20), 'SNOW PARK');
  assert.equal(terrain.getZone(-200), 'SLALOM CURVES');
  assert.equal(terrain.getZone(-520), 'SNOW PARK');
  assert.equal(terrain.getZone(-840), 'PINE GLADES');
  assert.equal(terrain.getZone(-1160), 'CLIFF DROPS');
});

test('height field, normals and open snow banks stay well-behaved', () => {
  const terrain = new MountainTerrain();
  const z = -42;
  const cx = terrain.getPisteCenterX(z);
  const centre = terrain.getHeight(cx, z);
  const bank = terrain.getHeight(cx + 30, z);
  assert.ok(Number.isFinite(centre) && Number.isFinite(bank));
  assert.ok(bank > centre, 'bank rises outside the piste');
  assert.ok(bank - centre < 16, 'banks stay open so the skyline remains visible');
  assert.ok(terrain.getHeight(cx, -10) > terrain.getHeight(cx, -110), 'mountain descends downhill');

  const n = terrain.getNormal(cx, z, new THREE.Vector3());
  assert.ok(Math.abs(n.length() - 1) < 1e-6);
  assert.ok(n.y > 0.7, 'piste normal points up');
});

test('chunk features are deterministic and include finish arch only in slopestyle', () => {
  const terrain = new MountainTerrain();
  const a = terrain.generateChunkFeatures(4, 'slopestyle');
  const b = terrain.generateChunkFeatures(4, 'slopestyle');
  assert.deepEqual(a, b, 'same chunk index generates identical features');
  assert.equal(terrain.generateChunkFeatures(0, 'slopestyle').kickers.length, 0, 'spawn chunk is clear');
  assert.notEqual(terrain.generateChunkFeatures(4, 'slopestyle'), null);

  const slalomChunk = Math.floor(200 / CHUNK_LENGTH) + 1; // around z ≈ -200
  const slalom = terrain.generateChunkFeatures(slalomChunk, 'slopestyle');
  assert.equal(slalom.zone, 'SLALOM CURVES');
  assert.equal(slalom.gates.length, 3);

  const finishChunk = Math.floor(2500 / CHUNK_LENGTH);
  const finishStyle = terrain.generateChunkFeatures(finishChunk, 'slopestyle');
  const finishEndless = terrain.generateChunkFeatures(finishChunk, 'endless');
  assert.equal(finishStyle.hasFinishArch, true);
  assert.equal(finishStyle.finishArchZ, -SLOPESTYLE_FINISH_DIST);
  assert.equal(finishEndless.hasFinishArch, false);
});

test('finish distances follow the mode: 2500m slopestyle, 1500m daily, endless open', () => {
  assert.equal(finishDistanceFor('slopestyle'), SLOPESTYLE_FINISH_DIST);
  assert.equal(finishDistanceFor('daily'), DAILY_FINISH_DIST);
  assert.equal(finishDistanceFor('daily'), 1500);
  assert.equal(finishDistanceFor('endless'), Infinity);

  const terrain = new MountainTerrain();
  const dailyChunk = Math.floor(DAILY_FINISH_DIST / CHUNK_LENGTH); // 18
  const dailyArch = terrain.generateChunkFeatures(dailyChunk, 'daily');
  assert.equal(dailyArch.hasFinishArch, true);
  assert.equal(dailyArch.finishArchZ, -DAILY_FINISH_DIST);
  assert.equal(terrain.generateChunkFeatures(dailyChunk, 'slopestyle').hasFinishArch, false);
  assert.equal(terrain.generateChunkFeatures(Math.floor(2500 / CHUNK_LENGTH), 'daily').hasFinishArch, false);
});

test('curated lines give every Snow Park chunk a paired kicker and rail', () => {
  const terrain = new MountainTerrain();
  assert.equal(terrain.generateChunkFeatures(0, 'slopestyle').lineId, 'spawn');

  // Chunks 6..9 sit in the first full Snow Park zone after the spawn area
  const expected: Array<[number, string, string]> = [
    [6, 'tabletop', 'park-tabletop-line'],
    [7, 'kicker', 'park-kicker-rail'],
    [8, 'quarterpipe', 'park-quarterpipe-rail'],
    [9, 'tabletop', 'park-tabletop-line']
  ];
  for (const [chunkIndex, kind, lineId] of expected) {
    const f = terrain.generateChunkFeatures(chunkIndex, 'slopestyle');
    assert.equal(f.zone, 'SNOW PARK', `chunk ${chunkIndex} zone`);
    assert.equal(f.lineId, lineId, `chunk ${chunkIndex} line`);
    assert.equal(f.kickers.length, 1, `chunk ${chunkIndex} kicker`);
    assert.equal(f.rails.length, 1, `chunk ${chunkIndex} rail`);
    assert.equal(f.kickers[0]!.kind, kind);
    assert.equal(f.rails[0]!.kind, chunkIndex % 2 === 0 ? 'funbox' : 'rail');
    // Rail continues the kicker's lane (curated combo) and stays on the piste
    const railStartZ = f.rails[0]!.startZ;
    const railLateral = f.rails[0]!.startX - terrain.getPisteCenterX(railStartZ);
    assert.ok(Math.abs(railLateral) <= 11.5 + 1e-6, 'rail inside piste corridor');
    assert.ok(f.rails[0]!.startZ < f.kickers[0]!.z, 'rail comes after the kicker');
  }

  // Other zones carry their curated signatures
  const slalom = terrain.generateChunkFeatures(3, 'slopestyle');
  assert.equal(slalom.zone, 'SLALOM CURVES');
  assert.equal(slalom.lineId, 'slalom-gates');
  assert.equal(slalom.gates.length, 3);

  const glades = terrain.generateChunkFeatures(10, 'slopestyle');
  assert.equal(glades.zone, 'PINE GLADES');
  assert.equal(glades.lineId, 'glade-corridor');

  const cliffs = terrain.generateChunkFeatures(14, 'slopestyle');
  assert.equal(cliffs.zone, 'CLIFF DROPS');
  assert.equal(cliffs.lineId, 'cliff-drop');
  assert.equal(cliffs.kickers.length, 1, 'cliff drop chunks always launch');
});

test('daily layout seed reshuffles features deterministically while keeping curated lines', () => {
  const terrain = new MountainTerrain();
  const seedA = 246810;
  const seedB = 135791;
  const a1 = terrain.generateChunkFeatures(7, 'daily', seedA);
  const a2 = terrain.generateChunkFeatures(7, 'daily', seedA);
  const b = terrain.generateChunkFeatures(7, 'daily', seedB);
  const standard = terrain.generateChunkFeatures(7, 'slopestyle', 0);

  assert.deepEqual(a1, a2, 'same date seed → identical chunk');
  assert.notDeepEqual(a1, b, 'different date seeds → different layout');
  assert.notDeepEqual(a1, standard, 'daily layout differs from the standard park');
  for (const f of [a1, b, standard]) {
    assert.equal(f.kickers.length, 1);
    assert.equal(f.rails.length, 1);
    assert.ok(f.lineId.startsWith('park-'));
  }
  // The seeded slalom keeps its three gates
  const slalomA = terrain.generateChunkFeatures(3, 'daily', seedA);
  assert.equal(slalomA.gates.length, 3);
  assert.equal(slalomA.lineId, 'slalom-gates');
});

test('daily runs finish at the 1,500m arch; endless never finishes', () => {
  const terrain = new MountainTerrain();
  const runTo = (mode: 'slopestyle' | 'daily' | 'endless', z: number) => {
    const tricks = new TrickEngine();
    let finishes = 0;
    const physics = new RiderPhysics(terrain, tricks, { onRunFinish: () => { finishes++; } });
    physics.reset(mode, 'snowboard');
    physics.pos.set(terrain.getPisteCenterX(z), terrain.getHeight(terrain.getPisteCenterX(z), z), z);
    physics.update(1 / 60, NEUTRAL, []);
    return { state: physics.state, finishes };
  };

  const dailyFinish = runTo('daily', -1502);
  assert.equal(dailyFinish.finishes, 1);
  assert.equal(dailyFinish.state, 'finished');

  const slopestyleNotYet = runTo('slopestyle', -1502);
  assert.equal(slopestyleNotYet.finishes, 0);
  assert.notEqual(slopestyleNotYet.state, 'finished');

  const slopestyleFinish = runTo('slopestyle', -2502);
  assert.equal(slopestyleFinish.finishes, 1);
  assert.equal(slopestyleFinish.state, 'finished');

  const endless = runTo('endless', -3000);
  assert.equal(endless.finishes, 0);
  assert.notEqual(endless.state, 'finished');
});

test('rider accelerates downhill, carves, boosts and jumps under neutral control', () => {
  const terrain = new MountainTerrain();
  const tricks = new TrickEngine();
  const popped: number[] = [];
  const landed: number[] = [];
  const physics = new RiderPhysics(terrain, tricks, {
    onOlliePop: (power) => popped.push(power),
    onLandStomp: (_impact, banked) => landed.push(banked)
  });
  physics.reset('slopestyle', 'snowboard');
  const start = physics.getSnapshot();
  assert.equal(start.state, 'grounded');
  assert.ok(start.speed > 10);

  // Tuck for a second
  for (let i = 0; i < 60; i++) physics.update(1 / 60, input({ steerY: 1 }), []);
  const tucked = physics.getSnapshot();
  assert.ok(tucked.speed > start.speed, 'tucking accelerates down the slope');
  assert.ok(tucked.speedKmh > 50);

  // Carve left changes heading and lean
  for (let i = 0; i < 30; i++) physics.update(1 / 60, input({ steerX: -1 }), []);
  const carved = physics.getSnapshot();
  assert.ok(Math.abs(carved.heading) > 0.01);
  assert.ok(Math.abs(carved.carveLean) > 0.1);

  // Charge and release an ollie
  for (let i = 0; i < 20; i++) physics.update(1 / 60, input({ jumpHeld: true }), []);
  const beforePop = physics.getSnapshot();
  assert.ok(beforePop.crouchCharge > 0.5);
  physics.update(1 / 60, input({ jumpReleased: true }), []);
  assert.equal(physics.getSnapshot().state, 'airborne');
  assert.equal(popped.length, 1);

  // Fly and land
  let landedState = '';
  for (let i = 0; i < 360; i++) {
    physics.update(1 / 60, input({ grab: 'indy' }), []);
    landedState = physics.getSnapshot().state;
    if (landedState === 'grounded' || landedState === 'wipeout') break;
  }
  assert.ok(landedState === 'grounded' || landedState === 'wipeout');
  assert.ok(landed.length >= 1, 'landing callback fired');
});

test('boost consumes adrenaline only when the meter is charged', () => {
  const terrain = new MountainTerrain();
  const tricks = new TrickEngine();
  let boosts = 0;
  const physics = new RiderPhysics(terrain, tricks, { onBoostActivate: () => { boosts++; } });
  physics.reset('endless', 'skis');
  assert.equal(physics.gear, 'skis');
  assert.ok(physics.adrenaline >= 30);

  physics.update(1 / 60, input({ boostHeld: true }), []);
  assert.equal(physics.boosting, true);
  assert.equal(boosts, 1);
  const after = physics.adrenaline;
  assert.ok(after < 30);

  physics.adrenaline = 5;
  physics.boosting = false;
  physics.update(1 / 60, input({ boostHeld: true }), []);
  assert.equal(physics.boosting, false, 'boost requires 30% adrenaline');
  assert.equal(boosts, 1);
});

test('slalom gates score when the rider passes through an active chunk', () => {
  const terrain = new MountainTerrain();
  const tricks = new TrickEngine();
  const popups: string[] = [];
  tricks.onPopup = (ev) => popups.push(ev.text);
  const physics = new RiderPhysics(terrain, tricks);
  physics.reset('slopestyle', 'snowboard');
  const snap = physics.getSnapshot();

  const gate = { id: 'test-gate', x: snap.x, z: snap.z, width: 5.2, isRed: false, passed: false };
  const nearby: ChunkFeatures[] = [{
    index: 0,
    zStart: 0,
    zEnd: -80,
    zone: 'SLALOM CURVES',
    lineId: 'slalom-gates',
    kickers: [],
    rails: [],
    gates: [gate],
    trees: [],
    boulders: [],
    fences: [],
    hasFinishArch: false,
    finishArchX: 0,
    finishArchZ: -2500
  }];
  const beforeAdrenaline = physics.adrenaline;
  physics.update(1 / 60, NEUTRAL, nearby);
  assert.equal(gate.passed, true);
  assert.equal(tricks.bankedScore, 300);
  assert.ok(physics.adrenaline > beforeAdrenaline);
  assert.ok(popups.includes('SLALOM GATE +300'));
});
