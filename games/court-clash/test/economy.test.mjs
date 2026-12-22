import test from 'node:test';
import assert from 'node:assert/strict';
import { report, simulate } from '../tools/economy-sim.mjs';

const R = report(40, 400);

test('coins never go negative and nobody gets stuck', () => {
  for (const [id, r] of Object.entries(R)) assert.ok(r.min >= 0, `${id} min ${r.min}`);
  const s = simulate('azzardo', 3, 200);
  assert.ok(s.trace.at(-1).coins >= 0);
});

test('no runaway: median balance stays bounded over 400 matches', () => {
  for (const [id, r] of Object.entries(R)) assert.ok(r.c400 < 5000, `${id} ${r.c400}`);
});

test('staking does not beat simply playing (declared negative edge)', () => {
  assert.ok(R.massimo.c400 <= R.nostake.c400 * 1.1, `${R.massimo.c400} vs ${R.nostake.c400}`);
  assert.ok(R.azzardo.c400 <= R.nostake.c400 * 1.1);
});

test('no forced grind: deck grows by playing, and staking off progresses the same', () => {
  assert.ok(R.nostake.deck100 >= 3, `deck at 100 = ${R.nostake.deck100}`);
  assert.ok(Math.abs(R.nostake.trophies400 - R.massimo.trophies400) / R.nostake.trophies400 < 0.1);
  assert.ok(R.nostake.deck400 >= R.massimo.deck400 - 0.5);
});
