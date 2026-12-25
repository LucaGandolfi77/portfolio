/* The quality governor: gives way when slow, does not bounce, and is not fooled by a 30 Hz phone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGovernor, LEVELS } from '../src/sim/quality.js';
const run = (g, sec, ms) => { let n = 0; for (let t = 0; t < sec; t += ms(g.level) / 1000) if (g.sample(ms(g.level) / 1000)) n++; return n; };

test('a slow phone gives up looks until it is smooth, then stays there', () => {
  const g = createGovernor(2), cost = l => [40, 34, 30, 26, 15, 9][l]; run(g, 20, l => Math.max(16.6, cost(l)));
  assert.equal(g.level, 4); assert.ok(run(g, 600, l => Math.max(16.6, cost(l))) <= 6, 'hardly any bouncing in ten minutes');
});
test('a fast one climbs', () => { const g = createGovernor(2); run(g, 60, () => 16.6); assert.equal(g.level, 0); });
test('a steady 30 is a power saver, not slowness: looks come back', () => {
  const g = createGovernor(2); run(g, 30, () => 33.3); assert.equal(g.level, 2); assert.ok(g.capped); assert.equal(run(g, 60, () => 33.3), 0);
});
test('really slow at 30 keeps falling', () => { const g = createGovernor(2); run(g, 40, l => [90, 80, 70, 60, 52, 45][l]); assert.equal(g.level, LEVELS.length - 1); });
test('a slow phone on a 60 Hz screen, where every frame lasts 16.7 or 33.3, is not mistaken for one saving power', () => {
  const g = createGovernor(2), cost = l => ([50, 40, 32, 29, 24, 14][l] > 16.7 ? 33.3 : 16.7); run(g, 30, cost); assert.equal(g.level, 5); assert.equal(g.capped, false);
});
