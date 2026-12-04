import test from 'node:test';
import assert from 'node:assert/strict';
import { createGovernor, LEVELS, defaultReduce } from '../js/perf.js';

const feed = (g, dt, seconds, level) => { let out = null; for (let t = 0; t < seconds; t += dt) out = g.frame(dt, level) || out; return out; };
test('governor: slow frames step the quality down one level at a time and a fast device keeps its level', () => {
  const g = createGovernor({ target: 50, window: 1, strikes: 2 });
  assert.equal(feed(g, 1 / 20, 4, 'high'), 'medium'); assert.equal(feed(g, 1 / 20, 4, 'medium'), 'low'); assert.equal(feed(g, 1 / 20, 8, 'low'), null, 'nothing below low');
  const f = createGovernor({ target: 50, window: 1, strikes: 2 }); assert.equal(feed(f, 1 / 60, 10, 'high'), null);
});
test('governor: stalls (tab switch, loading) are ignored and quality never goes up', () => {
  const g = createGovernor({ target: 50, window: 1, strikes: 2 }); for (let i = 0; i < 40; i++) assert.equal(g.frame(1.5, 'high'), null);
  assert.deepEqual(LEVELS, ['high', 'medium', 'low']); assert.equal(feed(createGovernor({ window: 1 }), 1 / 60, 20, 'low'), null);
});
test('defaultReduce follows the system preference and never throws', () => {
  assert.equal(defaultReduce(() => ({ matches: true })), true); assert.equal(defaultReduce(() => ({ matches: false })), false); assert.equal(defaultReduce(() => { throw new Error('x'); }), false); assert.equal(defaultReduce(null), false);
});
