import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, TYPE_INDEX } from '../src/sim/run.js';
import { abilityState } from '../src/sim/abilities.js';
import { ABILITIES, ABILITY_IDS, MANA, UNLOCK } from '../src/data/abilities.js';
import { CREW } from '../src/data/crew.js';
import en from '../src/i18n/en.js';
import it from '../src/i18n/it.js';

/* a ring of sturdy dummies around the captain */
function arena(crew) {
  const s = createRun({ seed: 3, crew });
  s.weapons.length = 0;
  s.player.level = 10;
  s.island = { ...s.island, waves: [{ from: 0, rate: 0, mix: { crab: 1 } }], events: [] };
  const e = s.enemies;
  for (let i = 0; i < 40; i++) {
    const a = i * 0.7, d = 1.2 + (i % 8) * 0.5;
    e.x[i] = Math.cos(a) * d; e.y[i] = Math.sin(a) * d;
    e.hp[i] = e.maxHp[i] = 1e6; e.type[i] = TYPE_INDEX.crab; e.uid[i] = 100 + i;
  }
  e.n = 40;
  return s;
}
const run = (s, seconds, input = {}) => { for (let k = 0; k < seconds * 60; k++) { s.player.hurt = Math.max(s.player.hurt, 0.1); step(s, { x: 0, y: 0, ...input }); } };

test('every captain has three different abilities with texts', () => {
  assert.equal(new Set(ABILITY_IDS).size, 24);
  for (const c of CREW) {
    assert.equal(ABILITIES[c.id].length, 3, c.id);
    for (const a of ABILITIES[c.id]) assert.ok(a.mana <= MANA[c.id].max && a.cd > 0, a.id);
  }
  for (const d of [en, it]) for (const id of ABILITY_IDS) assert.ok(d.abilities[id]?.name && d.abilities[id].desc, id);
});

for (const c of CREW) {
  for (let i = 0; i < 3; i++) {
    const def = ABILITIES[c.id][i];
    test(`${c.id}: ${def.id} costs mana, cools down and does something`, () => {
      const s = arena(c.id);
      s.player.hp = 20;
      const mana = s.mana;
      step(s, { x: 0, y: 0, cast: 1 << i });
      assert.ok(s.mana < mana - def.mana + 1, 'mana spent');
      assert.equal(abilityState(s, i), 'cooldown');
      assert.ok(s.effects.some(f => f.id === def.id), 'effect on screen');
      run(s, 2);
      const damage = s.player.damage;
      const helped = s.player.hp > 20 || def.ghost || def.shield || def.speed;
      assert.ok(damage > 0 || helped, 'no damage and no benefit');
      run(s, 12);
      assert.ok(!s.effects.some(f => f.id === def.id), 'effect ends');
    });
  }
}

test('abilities unlock with levels and need mana', () => {
  const s = createRun({ crew: 'pip' });
  assert.deepEqual([0, 1, 2].map(i => abilityState(s, i)), ['ready', 'locked', 'locked']);
  assert.deepEqual(UNLOCK, [1, 3, 6]);
  s.mana = 0;
  assert.equal(abilityState(s, 0), 'mana');
  step(s, { x: 0, y: 0, cast: 1 });
  assert.equal(s.effects.length, 0);
});

test('a shield soaks damage before health', () => {
  const s = arena('marla');
  step(s, { x: 0, y: 0, cast: 4 });
  const hp = s.player.hp, shield = s.shield;
  assert.ok(shield > 0);
  const e = s.enemies;
  e.x[0] = s.player.x; e.y[0] = s.player.y; e.stun[0] = 0;
  s.player.hurt = 0;
  step(s, { x: 0, y: 0 });
  assert.equal(s.player.hp, hp);
  assert.ok(s.shield < shield);
});

test('every ability has its own Blender model', async () => {
  const { inspect } = await import('../scripts/budgets.mjs');
  const roots = Object.keys(inspect(new URL('../models/abilities.glb', import.meta.url)).roots);
  for (const id of ABILITY_IDS) assert.ok(roots.includes(id), id);
});
