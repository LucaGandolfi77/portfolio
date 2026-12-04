import test from 'node:test';
import assert from 'node:assert/strict';
import { createTutorial, feed, promptOf, STEPS } from '../js/tutorial.js';

const touch = (kind, band, team = 0) => ({ type: 'touch', team, kind, band });
test('tutorial: the steps come in rally order and need a good or perfect touch of the wanted kind', () => {
  assert.deepEqual(STEPS, ['dig', 'set', 'spike', 'serve', 'block']);
  const tu = createTutorial(); assert.equal(promptOf(tu), 'tut.dig');
  assert.equal(feed(tu, touch('set', 'perfect')), null, 'a set is not what the step wants');
  assert.equal(feed(tu, touch('dig', 'perfect', 1)), null, 'the CPU does not count');
  assert.deepEqual(feed(tu, touch('dig', 'weak')), { type: 'retry', step: 'dig' }); assert.equal(tu.tries, 1);
  assert.deepEqual(feed(tu, touch('dig', 'good')), { type: 'pass', step: 'dig' }); assert.equal(tu.tries, 0); assert.equal(promptOf(tu), 'tut.set');
  assert.equal(feed(tu, touch('set', 'good')).type, 'pass');
  assert.equal(feed(tu, touch('shot', 'perfect')).type, 'pass', 'a soft shot counts as the attack');
  assert.equal(feed(tu, touch('serve', 'miss')).type, 'retry'); assert.equal(feed(tu, touch('serve', 'perfect')).type, 'pass');
  assert.deepEqual(feed(tu, { type: 'blockMiss', team: 0 }), { type: 'retry', step: 'block' });
  assert.deepEqual(feed(tu, touch('block', 'good')), { type: 'done', step: 'block' }); assert.ok(tu.done); assert.equal(promptOf(tu), 'tut.done'); assert.equal(feed(tu, touch('dig', 'perfect')), null);
});
