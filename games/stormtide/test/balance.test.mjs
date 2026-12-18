import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, chooseCard, STEP } from '../src/sim/run.js';
import { botInput, botPick } from '../src/sim/bot.js';
import { ISLANDS, ENEMIES, ENEMY_TYPES } from '../src/data/islands.js';
import { CREW } from '../src/data/crew.js';

const playBot = (crew, island, seed, duration = 300) => {
  const s = createRun({ seed, crew, island, duration });
  for (let k = 0; k < duration / STEP * 1.3 && !s.over; k++) {
    if (s.offer) chooseCard(s, botPick(s.offer));
    step(s, botInput(s));
  }
  return s;
};

test('islands carry a 1-5 threat ladder and bounded tuning', () => {
  const ids = ['shoals', 'fogbone', 'ember', 'frostmast', 'fortress'];
  assert.deepEqual(ids.map(id => ISLANDS[id].threat), [1, 2, 3, 4, 5]);
  for (const id of ids) {
    const { hp, damage, rate } = ISLANDS[id].tune;
    assert.ok(hp >= 0.9 && hp <= 1, `${id} hp`);
    assert.ok(damage >= 0.78 && damage <= 1, `${id} damage`);
    assert.ok(rate >= 0.88 && rate <= 1, `${id} rate`);
  }
  assert.ok(ISLANDS.ember.tune.damage < 0.85, 'Ember Reef gets a gentler damage curve');
  assert.ok(ISLANDS.ember.tune.rate < 1, 'Ember Reef spawns a little slower');
});

test('island tuning scales spawned enemy health', () => {
  const s = createRun({ seed: 2, crew: 'marla', island: 'ember' });
  for (let k = 0; k < 120 && s.enemies.n === 0; k++) step(s, { x: 0, y: 0 });
  assert.ok(s.enemies.n > 0);
  const def = ENEMIES[ENEMY_TYPES[s.enemies.type[0]]];
  assert.ok(s.enemies.maxHp[0] <= def.hp * ISLANDS.ember.tune.hp * 1.15);
  assert.ok(s.enemies.maxHp[0] > 0);
});

test('the crew stays inside the intended stat band', () => {
  assert.equal(CREW.length, 8);
  for (const c of CREW) {
    assert.ok(c.stats.hp >= 94 && c.stats.hp <= 145, c.id);
    assert.ok(c.stats.speed >= 4.3 && c.stats.speed <= 5.5, c.id);
    assert.ok(c.stats.armor >= 0 && c.stats.armor <= 2, c.id);
  }
  assert.ok(CREW.find(c => c.id === 'ines').stats.might >= 1.2, 'Ines keeps her high damage');
});

test('the bot can clear every island with Marla in a five-minute voyage', () => {
  const seeds = [3, 4];
  for (const island of ['shoals', 'fogbone', 'ember', 'frostmast', 'fortress']) {
    const runs = seeds.map(seed => playBot('marla', island, seed));
    const wins = runs.filter(r => r.won).length;
    const best = Math.max(...runs.map(r => r.t));
    assert.ok(wins >= 1, `${island}: ${wins}/2 wins`);
    assert.ok(best > 280, `${island} ends too early (${best.toFixed(0)}s)`);
    assert.ok(runs.every(r => r.player.level >= 24), `${island} level curve`);
  }
});
