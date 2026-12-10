import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { createMatch } from '../src/sim/modes.js';
import { DT, CLASSES, KN } from '../src/sim/data.js';
import { THEATERS, THEATER_ORDER, applyTheater, currentAt } from '../src/sim/theaters.js';
import { fireGuns } from '../src/sim/combat.js';

const mk = (w, cls, team, x, z, h = 0, extra = {}) => w.addShip({ cls, team, x, z, h, ...extra });
const run = (w, secs) => { for (let i = 0; i < secs / DT; i++) w.step(DT); };

test('five theaters exist and every one is playable in every mode', () => {
  assert.deepEqual(THEATER_ORDER, ['sunset', 'thunderhead', 'maelstrom', 'midnight', 'ring']);
  for (const id of THEATER_ORDER) {
    const T = THEATERS[id];
    assert.ok(T.name && T.blurb && T.hint && T.gravity > 0 && T.detect > 0 && T.reward >= 1, id);
    for (const mode of ['domination', 'escort', 'intercept']) {
      const w = createMatch(mode, { seed: 3, playerClass: 'cruiser', theater: id });
      assert.equal(w.theater.id, id); assert.equal(w.gravity, T.gravity);
      run(w, 25);
      for (const s of w.ships) assert.ok(Number.isFinite(s.x + s.y + s.z + s.h + s.speed + s.hp), `${id}/${mode}: ${s.cls} is finite`);
    }
  }
});

test('low gravity throws shells twice as far on the same elevation', () => {
  const reach = id => {
    const w = new World(1); applyTheater(w, id, 'domination');
    const s = mk(w, 'cruiser', 0, 0, 0); s.aim = { x: 0, y: s.y, z: 1000, id: 0 };
    fireGuns(w, s, 'he');
    const sh = w.shells.find(x => x.alive); let t = 0, far = 0;
    sh.vy = 55; sh.vx = 0; sh.vz = 480;                          // identical launch for both worlds
    while (sh.alive && t < 30) { w.step(DT); t += DT; far = Math.max(far, sh.z); }
    return far;
  };
  assert.ok(reach('ring') > reach('sunset') * 1.6);
});

test('the maelstrom current swirls round the eye, is calm inside it and drags ships along', () => {
  const w = new World(1); applyTheater(w, 'maelstrom', 'domination');
  const o = { x: 0, z: 0 };
  currentAt(w, 20, 20, o); assert.ok(Math.hypot(o.x, o.z) < 0.5, 'calm in the eye');
  currentAt(w, 1000, 0, o); assert.ok(o.z > 8 && o.x < 0, 'counter-clockwise on the rim, a little inward');
  currentAt(w, 0, 1000, o); assert.ok(o.x < -8);
  currentAt(w, 5000, 0, o); assert.ok(Math.hypot(o.x, o.z) < 0.5, 'nothing far outside');
  const s = mk(w, 'dread', 0, 1000, 0, 0); s.throttleIdx = 1; s.speed = 0;
  run(w, 4); assert.ok(s.z > 20, `drifted ${s.z}`);
  const flat = new World(1); const f = mk(flat, 'dread', 0, 1000, 0, 0); f.throttleIdx = 1; run(flat, 4); assert.ok(Math.abs(f.z) < 1);
});

test('maelstrom islands orbit the eye on their own radius; the beacon ring stays still', () => {
  const w = createMatch('domination', { seed: 5, playerClass: 'cruiser', theater: 'maelstrom' });
  assert.ok(w.orbiters.length >= 2, `${w.orbiters.length} orbiting islands`);
  const o = w.orbiters[0], r0 = Math.hypot(o.isl.x, o.isl.z), x0 = o.isl.x, z0 = o.isl.z;
  run(w, 20);
  assert.ok(Math.hypot(o.isl.x - x0, o.isl.z - z0) > 100, 'moved');
  assert.ok(Math.abs(Math.hypot(o.isl.x, o.isl.z) - r0) < 1, 'same radius');
  for (const k of w.orbiters) { const r = k.rad; assert.ok(!(r > 1500 && r < 2100)); }
  const conv = createMatch('escort', { seed: 5, playerClass: 'cruiser', theater: 'maelstrom' });
  assert.equal(conv.orbiters.length, 0, 'the canyon walls stay put');
});

test('lightning warns, then strikes the stratosphere; low ships are safe and Tesla hulls drink the bolt', () => {
  const w = new World(9); applyTheater(w, 'thunderhead', 'domination'); w.autoClear = false;
  const hi = mk(w, 'frigate', 0, 0, 0), lo = mk(w, 'dread', 0, 20, 0), tes = mk(w, 'battlecruiser', 0, -30, 10);      // one team: no Gatling fire muddies the numbers
  hi.y = 900; hi.tierCmd = 2; lo.y = 170; lo.tierCmd = 0; tes.y = 900; tes.tierCmd = 2; tes.reload[2] = 5;
  w.hazards.push({ k: 'bolt', x: 0, z: 0, t: 0, T: 1.8, r: 90, dmg: 0.1, ax: 1, az: 0 });
  const hp = [hi.hp, lo.hp, tes.hp];
  for (let i = 0; i < 1.7 / DT; i++) w.step(DT);
  assert.ok(w.hazards.length === 1 || w.hazards.length === 2, 'still warning');
  assert.equal(hi.hp, hp[0]);
  for (let i = 0; i < 0.3 / DT; i++) w.step(DT);
  assert.ok(hi.hp < hp[0], 'high ship struck'); assert.equal(lo.hp, hp[1]); assert.equal(tes.hp, hp[2]);
  assert.equal(tes.reload[2], 0, 'coil recharged'); assert.ok(hi.rudderJam > 0);
  assert.ok(w.events.some(e => e.t === 'strike' && e.k === 'bolt' && e.hits === 2) && w.events.some(e => e.t === 'absorb'));
});

test('hazards fall on a schedule, give a warning event first and never repeat a strike', () => {
  const w = createMatch('domination', { seed: 4, playerClass: 'cruiser', theater: 'thunderhead' }); w.autoClear = false;
  let warns = 0, strikes = 0, lastWarn = -1;
  for (let i = 0; i < 60 / DT; i++) { w.step(DT); for (const e of w.events) { if (e.t === 'warn') { warns++; lastWarn = w.time; } if (e.t === 'strike') { strikes++; assert.ok(w.time - lastWarn < 12); } } w.events.length = 0; }
  assert.ok(warns >= 10 && warns <= 25, `${warns} warnings in 60 s`);
  assert.ok(strikes >= warns - 2 && strikes <= warns, `${strikes} strikes`);
  const w2 = createMatch('domination', { seed: 4, playerClass: 'cruiser', theater: 'ring' }); w2.autoClear = false;
  let m = 0; for (let i = 0; i < 60 / DT; i++) { w2.step(DT); for (const e of w2.events) if (e.t === 'strike' && e.k === 'meteor') m++; w2.events.length = 0; }
  assert.ok(m >= 6, `${m} meteors`);
});

test('meteors hurt with distance falloff at any altitude', () => {
  const w = new World(2); applyTheater(w, 'ring', 'domination'); w.autoClear = false;
  const a = mk(w, 'cruiser', 0, 0, 0), b = mk(w, 'cruiser', 0, 100, 0), c = mk(w, 'cruiser', 0, 400, 0);
  a.y = 170; b.y = 170; c.y = 170;
  w.hazards.push({ k: 'meteor', x: 0, z: 0, t: 2.3, T: 2.4, r: 135, dmg: 0.12, ax: 1, az: 0 });
  w.hzT = 99; run(w, 0.3);
  assert.ok(a.hp < b.hp && b.hp < b.maxHp && c.hp === c.maxHp, [a.hp, b.hp, c.hp].join());
});

test('night halves detection and a captured beacon lights ships around it for its owner', () => {
  const w = new World(1); applyTheater(w, 'midnight', 'domination');
  const a = mk(w, 'cruiser', 0, 0, 0), e = mk(w, 'cruiser', 1, 0, 1900);
  w.updateVisibility(); assert.ok(!w.isSpotted(0, e), 'unseen at 1900 m by night (range ~1485 m)');
  const day = new World(1); applyTheater(day, 'sunset', 'domination');
  const a2 = mk(day, 'cruiser', 0, 0, 0), e2 = mk(day, 'cruiser', 1, 0, 1900);
  day.updateVisibility(); assert.ok(day.isSpotted(0, e2));
  w.beacons.push({ name: 'B', x: 0, z: 1900, y: 500, owner: 0, progress: 1, r: 450 });
  w.updateVisibility(); assert.ok(w.isSpotted(0, e), 'lit by our beacon');
  assert.ok(w.detectRange(a) < day.detectRange(a2) * 0.7);
});

test('harder theaters pay more', () => {
  const rewards = THEATER_ORDER.map(id => {
    const w = createMatch('domination', { seed: 1, playerClass: 'cruiser', theater: id });
    w.player.stat.dmg = 3600; w.result = { winner: 0, reason: 'x' };
    return w.reward().sov;
  });
  assert.ok(rewards[0] < rewards[1] && rewards[1] <= rewards[3] && rewards[3] < rewards[4], rewards.join());
});

test('a full 5v5 plays out in every theater without the fleet freezing or flying away', () => {
  for (const id of THEATER_ORDER.slice(1)) {
    const w = createMatch('domination', { seed: 21, playerClass: null, theater: id });
    let n = 0; while (!w.result && n++ < 60 * 900) w.step(DT);
    assert.ok(w.result, `${id} ended`);
    for (const s of w.ships) if (s.alive) assert.ok(Math.abs(s.x) < 4600 && Math.abs(s.z) < 4600, `${id}: ${s.cls} stayed near the arena`);
  }
});

import { MODES, PLAYABLE } from '../src/sim/data.js';

test('Colossus Hunt sets up five ships against the Brass Leviathan', () => {
  assert.ok(MODES.colossus && !PLAYABLE.includes('colossus'));
  const c = CLASSES.colossus;
  assert.ok(c.boss && c.pd && c.hp > CLASSES.monitor.hp * 1.5 && c.L > 300 && c.turrets.length === 6 && c.model === 'leviathan_colossus');
  const w = createMatch('colossus', { seed: 2, playerClass: 'cruiser' });
  assert.equal(w.mode.id, 'colossus');
  assert.equal(w.ships.filter(s => s.team === 0).length, 5); assert.ok(w.player && w.player.cls === 'cruiser');
  assert.equal(w.boss.cls, 'colossus'); assert.equal(w.boss.team, 1); assert.equal(w.ships.filter(s => s.team === 1).length, 1);
  assert.ok(w.islands.every(o => Math.hypot(o.x, o.z) > 700), 'centre of the arena is open');
});

test('the Leviathan warns before each Aether pulse; the pulse hurts only its enemies, at any altitude', () => {
  const w = createMatch('colossus', { seed: 2, playerClass: null }); w.autoClear = false;
  const boss = w.boss, a = w.ships.find(s => s.team === 0), far = w.ships.filter(s => s.team === 0)[1];
  for (const s of w.ships) { s.brain = null; s.throttleIdx = 1; }                    // nobody shoots in this test
  boss.x = 0; boss.z = 0; boss.y = 460; boss.speed = 0;
  a.x = 740; a.z = 0; a.y = 900; a.speed = 0; far.x = 3000; far.z = 3000; far.speed = 0;
  w.hazards.push({ k: 'pulse', x: 0, y: 460, z: 0, t: 0, T: 2.6, r: 820, dmg: 0.05, team: 1, follow: boss.id, ax: 0, az: 0 });
  const hp = [a.hp, far.hp, boss.hp];
  run(w, 2.5); assert.equal(a.hp, hp[0], 'still warning');
  run(w, 0.3);
  assert.ok(a.hp < hp[0], 'ship inside the ring hit'); assert.equal(far.hp, hp[1]); assert.equal(boss.hp, hp[2], 'its own pulse spares the Leviathan');
  assert.ok(a.rudderJam > 0);
  assert.ok(w.events.some(e => e.t === 'strike' && e.k === 'pulse' && e.hits >= 1));
  let warned = false; const w2 = createMatch('colossus', { seed: 4, playerClass: null }); w2.autoClear = false;
  for (let i = 0; i < 40 / DT; i++) { w2.step(DT); if (w2.events.some(e => e.t === 'warn' && e.k === 'pulse')) warned = true; w2.events.length = 0; }
  assert.ok(warned, 'a pulse is announced within 40 s');
});

test('the Leviathan enrages at 66% and 33%, launching drones and speeding up', () => {
  const w = createMatch('colossus', { seed: 6, playerClass: null }); w.autoClear = false;
  const boss = w.boss; boss.hp = boss.maxHp * 0.6; const rl = boss.st.reload, sp = boss.st.maxSpeed, n0 = w.ships.length;
  run(w, 0.5);
  assert.ok(w.events.some(e => e.t === 'phase' && e.n === 2)); assert.ok(boss.st.reload < rl && boss.st.maxSpeed > sp && w.ships.length > n0);
  w.events.length = 0; boss.hp = boss.maxHp * 0.3; run(w, 0.5);
  assert.ok(w.events.some(e => e.t === 'phase' && e.n === 3));
  assert.ok(w.ships.filter(s => s.team === 1 && s !== boss).every(s => s.brain.drone));
});

test('sinking the Leviathan wins and pays a bonus; losing the flagship loses', () => {
  const win = createMatch('colossus', { seed: 3, playerClass: 'dread' });
  win.player.stat.dmg = 20000; win.boss.hp = 1; win.damage(win.boss, 50, win.player, 'he'); win.step(DT);
  assert.deepEqual([win.result.winner, win.result.reason], [0, 'The Brass Leviathan is down']);
  const dom = createMatch('domination', { seed: 3, playerClass: 'dread' }); dom.player.stat.dmg = 20000; dom.result = { winner: 0, reason: 'x' };
  assert.ok(win.reward().sov >= dom.reward().sov + 700 && win.reward().xp >= dom.reward().xp + 350);
  const lose = createMatch('colossus', { seed: 3, playerClass: 'dread' });
  lose.damage(lose.player, 1e9, lose.boss, 'he'); lose.step(DT);
  assert.equal(lose.result.winner, 1); assert.equal(lose.reward().sov < win.reward().sov, true);
});

test('an AI fleet can take the Leviathan down or at least wound it badly, in any theater, without freezing', () => {
  let wins = 0;
  for (const [seed, theater] of [[1, 'sunset'], [2, 'sunset'], [3, 'sunset'], [1, 'thunderhead'], [1, 'maelstrom'], [1, 'midnight'], [1, 'ring']]) {
    const w = createMatch('colossus', { seed, playerClass: null, theater });
    let n = 0; while (!w.result && n++ < 60 * 1250) w.step(DT);
    assert.ok(w.result, `${theater}/${seed} ended`);
    if (w.result.winner === 0) wins++;
    assert.ok(w.boss.hp < w.boss.maxHp * 0.7, `${theater}/${seed}: boss hp ${Math.round(w.boss.hp)}`);
    for (const s of w.ships) assert.ok(Number.isFinite(s.x + s.z + s.hp), `${theater}: finite`);
  }
  assert.ok(wins >= 2, `${wins} wins`);
});
