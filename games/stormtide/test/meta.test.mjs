import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, bonuses, buyUpgrade, unlockCrew, applyRun, upgradeCost } from '../src/meta/save.js';
import { UPGRADES, CREW_COST, ACHIEVEMENTS } from '../src/data/meta.js';
import { CREW } from '../src/data/crew.js';
import { ENEMY_TYPES } from '../src/data/islands.js';
import { createRun, runSummary, hitEnemy, step, TYPE_INDEX } from '../src/sim/run.js';
import en from '../src/i18n/en.js';
import it from '../src/i18n/it.js';

const run = extra => ({ crew: 'marla', island: 'shoals', duration: 300, t: 100, kills: 10, level: 3, reward: 5, won: false, evolved: 0, tally: { crab: 10 }, ...extra });

test('old and damaged saves become valid ones', () => {
  const s = migrate({ crew: 'sable', doubloons: 'x', upgrades: { hull: 99, nope: 3 }, island: 'toString', runs: 4 });
  assert.equal(s.crew, 'marla'); // sable is not unlocked
  assert.equal(s.doubloons, 0);
  assert.deepEqual(s.upgrades, { hull: 5 });
  assert.equal(s.island, 'shoals');
  assert.equal(s.runs, 4);
  assert.deepEqual(migrate(null).unlocked, ['marla', 'kenji', 'pip']);
});

test('buying upgrades and crew spends doubloons and never goes negative', () => {
  const s = migrate({});
  assert.equal(buyUpgrade(s, 'hull'), false);
  s.doubloons = 60 + 120;
  assert.ok(buyUpgrade(s, 'hull') && buyUpgrade(s, 'hull'));
  assert.equal(s.doubloons, 0);
  assert.equal(upgradeCost(s, UPGRADES[0]), 180);
  assert.equal(unlockCrew(s, 'bruno'), false);
  s.doubloons = 200;
  assert.ok(unlockCrew(s, 'bruno'));
  assert.equal(unlockCrew(s, 'bruno'), false);
  assert.equal(s.doubloons, 0);
});

test('upgrades make the captain stronger', () => {
  const s = migrate({ upgrades: { hull: 5, plating: 3, cannons: 5, bell: 5 } });
  const plain = createRun({}), buffed = createRun({ upgrades: bonuses(s) });
  assert.equal(buffed.player.maxHp, Math.round(plain.player.maxHp * 1.3));
  assert.equal(buffed.player.hp, buffed.player.maxHp);
  assert.equal(buffed.stats.armor, plain.stats.armor + 3);
  assert.ok(buffed.stats.might > plain.stats.might && buffed.stats.cooldown < plain.stats.cooldown);
});

test('a voyage fills the bestiary and pays each achievement once', () => {
  const s = migrate({});
  const first = applyRun(s, run({ won: true, kills: 600, tally: { crab: 599, clawdius: 1 } }));
  assert.deepEqual(first, ['maiden', 'reaper', 'giant']);
  assert.equal(s.doubloons, 5 + 20 + 40 + 60);
  assert.equal(s.wins.shoals, 1);
  assert.deepEqual(applyRun(s, run({ kills: 600 })), []);
  assert.equal(s.bestiary.crab, 609);
});

test('the run summary reports what was defeated', () => {
  const r = createRun({ seed: 4 });
  for (let k = 0; k < 200 && !r.enemies.n; k++) step(r, { x: 0, y: 0 });
  const type = r.enemies.type[0];
  hitEnemy(r, 0, 1e9);
  const sum = runSummary(r);
  assert.equal(sum.tally[ENEMY_TYPES[type]], 1);
  assert.equal(sum.crew, 'marla');
  assert.ok(TYPE_INDEX.crab >= 0);
});

test('every meta item has a price, a price list entry and texts in both languages', () => {
  assert.deepEqual(Object.keys(CREW_COST), CREW.map(c => c.id));
  for (const d of [en, it]) {
    for (const u of UPGRADES) assert.ok(d.upgrades[u.id]?.name && d.upgrades[u.id].desc, u.id);
    for (const a of ACHIEVEMENTS) assert.ok(d.achievements[a.id]?.name && d.achievements[a.id].desc, a.id);
    for (const t of ENEMY_TYPES) assert.ok(d.enemies[t] || d.bosses[t], t);
  }
});
