import test from 'node:test';
import assert from 'node:assert/strict';
import { createCalibration, mapSticks, validMap } from '../src/input/calibrate.js';
import { deadzone } from '../src/input/sticks.js';
import { atlas, themes } from '../src/missions/atlas.js';
import { emptySave } from '../src/missions/progress.js';
import { pixelRatioFor } from '../src/render/quality.js';
import finale from '../src/missions/data/finale.js';
import eras from '../src/missions/data/eras.js';

test('the radio wizard learns swapped and reversed axes', () => {
  // throttle on axis 2 resting at -1, yaw on 3, pitch reversed on 0, roll on 1
  const wizard = createCalibration();
  const rest = [0, 0, -1, 0];
  const held = (axis, value) => rest.map((v, i) => i === axis ? value : v);
  assert.ok(wizard.take(rest));
  assert.ok(!wizard.take(rest), 'nothing moved');
  assert.ok(wizard.take(held(2, 1)));
  assert.ok(wizard.take(held(3, 1)));
  assert.ok(wizard.take(held(0, -1)));
  assert.ok(wizard.take(held(1, 1)));
  const map = wizard.result();
  assert.ok(validMap(map));
  assert.deepEqual(mapSticks(rest, map, deadzone), { throttle: 0, yaw: 0, pitch: 0, roll: 0 });
  const out = mapSticks([1, -1, 0, -1], map, deadzone);
  assert.deepEqual(out, { throttle: 0.5, yaw: -1, pitch: -1, roll: -1 });
  assert.ok(!validMap(null) && !validMap({ throttle: { axis: 0, rest: 0, full: 0 } }));
});

test('the Atlas fills from flights and colours unlock by rank', () => {
  const save = emptySave();
  const page = id => atlas(save, [...eras, ...finale]).find(p => p.id === id);
  assert.equal(page('jade').boss, false);
  assert.equal(page('hangar').boss, null);
  save.stars['boss-02'] = [true, false, false];
  assert.ok(page('fjord').boss && page('fjord').landmark);
  assert.deepEqual(themes(save).map(t => t.id), ['classic']);
  save.fp = 10000;
  assert.equal(themes(save).length, 4);
});

test('a hand-picked graphics tier never exceeds the screen', () => {
  assert.equal(pixelRatioFor('low', 3), 0.8);
  assert.equal(pixelRatioFor('high', 1), 1);
});
