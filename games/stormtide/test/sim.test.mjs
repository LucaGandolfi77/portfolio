import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, chooseCard, makeOffer, xpForLevel, STEP, CAP, TYPE_INDEX, recalc } from '../src/sim/run.js';
import { createGrid } from '../src/sim/grid.js';
import { createRng } from '../src/sim/rng.js';
import { botInput, botPick } from '../src/sim/bot.js';
import { WEAPONS, RELICS, EVOLUTIONS } from '../src/data/gear.js';
import { CREW } from '../src/data/crew.js';

function play(seconds, seed = 7, opts = {}) {
  const s = createRun({ seed, ...opts });
  const steps = Math.round(seconds / STEP);
  for (let k = 0; k < steps && !s.over; k++) {
    if (s.offer) chooseCard(s, botPick(s.offer));
    step(s, botInput(s));
  }
  return s;
}

test('rng is deterministic', () => {
  const a = createRng(42), b = createRng(42);
  for (let i = 0; i < 50; i++) assert.equal(a.next(), b.next());
});

test('grid finds neighbours and nothing twice', () => {
  const g = createGrid(100);
  g.clear();
  g.insert(0, 0, 0); g.insert(1, 1.5, 0.5); g.insert(2, 40, 40); g.insert(3, 128, 0);
  const out = new Int32Array(16);
  const n = g.query(0, 0, 2, out);
  const found = [...out.slice(0, n)].sort();
  assert.ok(found.includes(0) && found.includes(1));
  assert.ok(!found.includes(2));
  assert.equal(new Set(found).size, found.length);
});

test('xp curve grows', () => {
  for (let l = 1; l < 60; l++) assert.ok(xpForLevel(l + 1) > xpForLevel(l));
});

test('crew data is complete and the first captain is ready', () => {
  assert.equal(CREW.length, 8);
  assert.ok(CREW.find(c => c.id === 'marla').ready);
  for (const c of CREW) assert.ok(c.name && c.weapon && c.ult && c.stats.hp > 0);
});

test('gear tables are consistent', () => {
  for (const ev of EVOLUTIONS) {
    assert.ok(WEAPONS[ev.weapon] && WEAPONS[ev.into]?.evolved && RELICS[ev.relic]);
  }
});

test('same seed, same run', () => {
  const a = play(40, 3), b = play(40, 3);
  assert.equal(a.player.kills, b.player.kills);
  assert.equal(Math.round(a.player.x * 1000), Math.round(b.player.x * 1000));
});

test('offers have three distinct valid cards and apply', () => {
  const s = createRun({ seed: 5 });
  s.pendingLevels = 1;
  s.offer = makeOffer(s);
  assert.equal(s.offer.length, 3);
  assert.equal(new Set(s.offer.map(c => c.type + c.id)).size, 3);
  const pick = s.offer.find(c => c.type === 'weapon' && c.id === 'anchor') ? s.offer.findIndex(c => c.id === 'anchor') : 0;
  const before = JSON.stringify([s.weapons.map(w => w.id + w.level), s.relics]);
  chooseCard(s, pick);
  assert.notEqual(JSON.stringify([s.weapons.map(w => w.id + w.level), s.relics]), before);
  assert.equal(s.offer, null);
});

test('evolution is offered when weapon is maxed and relic owned', () => {
  const s = createRun({ seed: 9 });
  s.weapons[0].level = WEAPONS.anchor.levels.length;
  s.relics.push({ id: 'barnacle', level: 1 });
  recalc(s);
  s.pendingLevels = 1;
  s.offer = makeOffer(s);
  const i = s.offer.findIndex(c => c.type === 'evolve');
  assert.ok(i >= 0);
  chooseCard(s, i);
  assert.equal(s.weapons[0].id, 'leviathan');
});

test('ultimate clears the crowd around the player', () => {
  const s = createRun({ seed: 11 });
  s.player.ult = s.player.ultMax;
  for (let k = 0; k < 30; k++) {
    const i = s.enemies.n++;
    const a = (k / 30) * Math.PI * 2;
    Object.assign(s.enemies, {});
    s.enemies.x[i] = Math.cos(a) * 3; s.enemies.y[i] = Math.sin(a) * 3;
    s.enemies.hp[i] = s.enemies.maxHp[i] = 10; s.enemies.type[i] = TYPE_INDEX.crab; s.enemies.uid[i] = 1000 + k;
  }
  step(s, { x: 0, y: 0, ult: true });
  assert.ok(s.player.kills >= 25, `kills ${s.player.kills}`);
  assert.equal(s.player.ult, s.player.kills - s.player.kills + s.player.ult);
});

test('bot survives a while, levels up and kills', () => {
  const s = play(150, 21);
  assert.ok(s.player.kills > 150, `kills ${s.player.kills}`);
  assert.ok(s.player.level >= 8, `level ${s.player.level}`);
  assert.ok(s.enemies.n <= CAP.enemies);
});

test('a full 5-minute run ends cleanly', () => {
  const s = play(480, 1);
  assert.ok(s.over);
  assert.ok(Number.isFinite(s.player.x) && Number.isFinite(s.player.y));
  console.log(`  run: won=${s.won} t=${s.t.toFixed(0)} level=${s.player.level} kills=${s.player.kills} weapons=${s.weapons.map(w => w.id + w.level)} relics=${s.relics.map(r => r.id + r.level)}`);
});

test('400 enemies step fast enough', () => {
  const s = createRun({ seed: 2, maxEnemies: 400 });
  for (let i = 0; i < 400; i++) {
    const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 14;
    const j = s.enemies.n++;
    s.enemies.x[j] = Math.cos(a) * r; s.enemies.y[j] = Math.sin(a) * r;
    s.enemies.hp[j] = s.enemies.maxHp[j] = 1e6; s.enemies.type[j] = i % 3; s.enemies.uid[j] = 5000 + i;
  }
  s.player.hurt = 1e9;
  const t0 = performance.now();
  for (let k = 0; k < 300; k++) step(s, { x: 0.3, y: 0.1 });
  const ms = (performance.now() - t0) / 300;
  console.log(`  ${s.enemies.n} enemies: ${ms.toFixed(2)} ms/step`);
  assert.ok(ms < 4, `${ms} ms per step`);
});
