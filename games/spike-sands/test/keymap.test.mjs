import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, DEFAULT, sanitize, rebind, actionOf, label } from '../js/keymap.js';

test('keymap: defaults cover every action once, and keys are not shared between actions', () => {
  assert.deepEqual(ACTIONS, ['tap', 'left', 'right', 'up', 'pause']);
  const all = ACTIONS.flatMap((a) => DEFAULT[a]); assert.equal(new Set(all).size, all.length);
  assert.equal(actionOf(DEFAULT, 'Space'), 'tap'); assert.equal(actionOf(DEFAULT, 'KeyP'), 'pause'); assert.equal(actionOf(DEFAULT, 'KeyZ'), null);
});
test('keymap: sanitize repairs whatever was saved', () => {
  assert.deepEqual(sanitize(null), DEFAULT); assert.deepEqual(sanitize('x'), DEFAULT); assert.deepEqual(sanitize({ tap: [] }), DEFAULT);
  assert.deepEqual(sanitize({ tap: ['KeyJ'] }).tap, ['KeyJ']); assert.deepEqual(sanitize({ tap: ['KeyJ'] }).left, DEFAULT.left, 'missing actions keep their defaults');
  assert.deepEqual(sanitize({ tap: ['ShiftLeft'] }).tap, DEFAULT.tap, 'a reserved key is refused'); assert.deepEqual(sanitize({ tap: [5] }), DEFAULT);
  assert.deepEqual(sanitize({ tap: ['KeyJ'], left: ['KeyJ'] }), DEFAULT, 'a key shared by two actions resets everything');
});
test('keymap: rebinding sets the main key, swaps with the action that had it, and refuses reserved keys', () => {
  const m = rebind(DEFAULT, 'tap', 'KeyJ'); assert.equal(m.tap[0], 'KeyJ'); assert.deepEqual(m.tap.slice(1), ['Enter']); assert.equal(DEFAULT.tap[0], 'Space', 'the original is not changed');
  const sw = rebind(DEFAULT, 'tap', 'ArrowLeft'); assert.equal(sw.tap[0], 'ArrowLeft'); assert.ok(sw.left.includes('Space') && !sw.left.includes('ArrowLeft'), 'left gets the old tap key');
  const all = ACTIONS.flatMap((a) => sw[a]); assert.equal(new Set(all).size, all.length);
  assert.equal(rebind(DEFAULT, 'tap', 'ShiftLeft'), null); assert.equal(rebind(DEFAULT, 'tap', 'Tab'), null); assert.equal(rebind(DEFAULT, 'tap', 'ArrowDown'), null); assert.equal(rebind(DEFAULT, 'nope', 'KeyJ'), null); assert.equal(rebind(DEFAULT, 'tap', ''), null);
  assert.equal(rebind(DEFAULT, 'tap', 'Enter').tap[0], 'Enter', 'a second key of the same action becomes the main one');
  assert.deepEqual(sanitize(sw), sw, 'what rebind makes always passes sanitize');
});
test('keymap: labels are short and readable', () => { assert.equal(label('KeyJ'), 'J'); assert.equal(label('Space'), 'Space'); assert.equal(label('Escape'), 'Esc'); assert.equal(label('ArrowLeft'), 'Left'); assert.equal(label('Digit4'), '4'); assert.equal(label(null), ''); });
