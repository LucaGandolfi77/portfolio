import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { softmax, topP, bpeInit, bpePairs, bpeMerge } = createRequire(import.meta.url)('../js/math.js');
const sum = a => a.reduce((x, y) => x + y, 0);

test('softmax sums to 1, T=0 is greedy, higher T is flatter', () => {
  const z = [4, 3, 2.2, 1.4, 0.6, 0];
  assert.ok(Math.abs(sum(softmax(z)) - 1) < 1e-12);
  assert.deepEqual(softmax(z, 0), [1, 0, 0, 0, 0, 0]);
  assert.ok(softmax(z, 2)[0] < softmax(z, 1)[0]);
});

test('thermostat goals are all reachable on the slider grid', () => {
  const z = [4, 3, 2.2, 1.4, 0.6, 0];
  const grid = Array.from({ length: 31 }, (_, i) => i / 10);
  const alive = a => a.filter(v => v > 0).length;
  assert.ok(grid.some(t => softmax(z, t)[0] >= 0.9));
  assert.ok(grid.some(t => { const p = softmax(z, t)[0]; return p >= 0.35 && p <= 0.5; }));
  assert.ok(grid.some(t => softmax(z, t)[5] >= 0.05));
  assert.equal(alive(topP(softmax(z, 1), 0.9)), 3);
  assert.ok(grid.some(t => alive(topP(softmax(z, t), 0.9)) >= 5));
});

test('top-p keeps the smallest nucleus and renormalises', () => {
  const out = topP([0.5, 0.3, 0.15, 0.05], 0.8);
  assert.equal(out.filter(Boolean).length, 2);
  assert.ok(Math.abs(sum(out) - 1) < 1e-12);
});

test('BPE reproduces the first merges of the Sennrich example', () => {
  let words = bpeInit({ low: 5, lower: 2, newest: 6, widest: 3 });
  const [best] = bpePairs(words);
  assert.equal(best.count, 9);
  words = bpeMerge(words, ['e', 's']);
  assert.equal(bpePairs(words)[0].count, 9);
});
