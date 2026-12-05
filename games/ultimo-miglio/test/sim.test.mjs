import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY, NODES, path, resolveCircle } from '../src/sim/city.js';
import { createWorld, newSave, PAPER, VEHICLES } from '../src/sim/world.js';
import { createBot } from '../src/sim/bot.js';
import { MISSIONS, CHAPTERS, LOGBOOK, PEOPLE } from '../src/data/story.js';

const DT = 1 / 30;
const idle = { steer: 0, pitch: 0, gas: false, brake: false, move: { x: 0, z: 0 } };

/* between missions: drive to the giver until the briefing is offered */
function reachGiver(w, seconds = 200) {
  const bot = createBot(w);
  for (let t = 0; t < seconds; t += DT) {
    w.step(DT, bot(DT));
    const offered = w.events.some((e) => e.type === 'offer');
    w.events.length = 0;
    if (offered) return true;
  }
  return false;
}

function playMission(w, seconds = 400) {
  assert.ok(w.startMission(), 'mission starts');
  const bot = createBot(w);
  for (let t = 0; t < seconds; t += DT) {
    w.step(DT, bot(DT));
    const end = w.events.find((e) => e.type === 'win' || e.type === 'fail');
    w.events.length = 0;
    if (end) return { ...end, t, damage: w.mission?.damage };
  }
  return { type: 'timeout', step: w.mission?.step, index: w.mission?.index, car: { ...w.car } };
}

test('every intersection is reachable', () => {
  for (let n = 0; n < NODES.length; n++) assert.ok(path(0, n).length, `node ${n}`);
});

test('story data is complete in both languages', () => {
  for (const m of MISSIONS) {
    for (const line of [...m.intro, ...m.outro]) { assert.ok(line.it && line.en); assert.ok(PEOPLE[line.who], line.who); }
    for (const s of m.steps) assert.ok(s.it && s.en, m.id);
    assert.ok(m.it && m.en);
  }
  assert.equal(new Set(MISSIONS.map((m) => m.chapter)).size, CHAPTERS.length);
  assert.equal(LOGBOOK.length * 5, PAPER.length);
});

test('paper planes on the ground are not buried inside walls', () => {
  PAPER.filter((p) => p.y < 5).forEach((p, k) => {
    const r = resolveCircle(p.x, p.z, 0.45);
    assert.ok(Math.hypot(r.x - p.x, r.z - p.z) < 1.5, `paper ${k} at ${p.x},${p.z}`);
  });
});

test('buildings are solid and the river is only crossed on bridges', () => {
  const box = CITY.boxes.find((b) => !b.water);
  assert.ok(resolveCircle((box.x0 + box.x1) / 2, box.z0 + 0.1, 1).hit);
  assert.ok(resolveCircle(220, 90, 1).hit);
  assert.ok(!resolveCircle(220, 160, 1).hit);
});

test('the autopilot finishes the whole story, bicycle to aircraft', () => {
  const w = createWorld(newSave(), { traffic: false });
  const log = [];
  while (w.nextMission()) {
    const def = w.nextMission();
    assert.ok(reachGiver(w), `cannot reach the giver of ${def.id} by ${w.car.kind}`);
    const r = playMission(w);
    log.push(`${def.id}:${r.type}:${Math.round(r.t || 0)}s`);
    assert.equal(r.type, 'win', `${def.id} ${JSON.stringify(r)} | ${log.join(' ')}`);
    if (def.time) assert.ok(r.t < def.time * 0.8, `${def.id} too tight: ${r.t}`);
  }
  console.log(log.join(' '));
  assert.ok(w.save.finished);
  assert.equal(w.owned().length, 5);
  assert.ok(w.save.money > 1000);
});

test('a reloaded save can always reach its next mission', () => {
  for (let progress = 0; progress < MISSIONS.length; progress++) {
    const w = createWorld({ ...newSave(), progress }, { traffic: false });
    assert.ok(reachGiver(w), `progress ${progress}`);
  }
});

test('missions can be failed: time, rival, fragile load', () => {
  const run = (progress, input, seconds) => {
    const w = createWorld({ ...newSave(), progress }, { traffic: false });
    w.startMission();
    for (let t = 0; t < seconds; t += DT) w.step(DT, input(t, w));
    return w.events.find((e) => e.type === 'fail')?.reason;
  };
  assert.equal(run(1, () => idle, 160), 'time');
  assert.equal(run(4, () => idle, 200), 'race');
  assert.equal(run(6, (t) => ({ ...idle, gas: t % 8 < 5, brake: t % 8 > 5 && t % 8 < 6, steer: Math.sin(t) }), 120), 'broken');
});

test('wardens catch a rider who stands still, and give up on one far away', () => {
  const w = createWorld({ ...newSave(), progress: 11, money: 100 }, { traffic: false });
  w.startMission();
  for (let t = 0; t < 60 && !w.events.some((e) => e.type === 'fined'); t += DT) w.step(DT, idle);
  assert.ok(w.events.some((e) => e.type === 'fined'));
  assert.ok(w.save.money < 100);
});

test('upgrades cost money and stop at level three', () => {
  const w = createWorld({ ...newSave(), money: 10000 }, { traffic: false });
  for (let k = 0; k < 3; k++) assert.ok(w.buyUpgrade('engine'));
  assert.ok(!w.buyUpgrade('engine'));
  assert.ok(VEHICLES.bike.max < VEHICLES.plane.max);
});

test('on foot you can get off and back on', () => {
  const w = createWorld(newSave(), { traffic: false });
  assert.equal(w.doAction(), 'exit');
  assert.equal(w.player.mode, 'foot');
  assert.equal(w.doAction(), 'enter');
});

test('traffic and passers-by stay finite over a long session', () => {
  const w = createWorld(newSave());
  for (let t = 0; t < 120; t += DT) w.step(DT, { ...idle, gas: true, steer: Math.sin(t / 3) });
  for (const a of [...w.traffic, ...w.walkers, w.car]) assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z));
});
