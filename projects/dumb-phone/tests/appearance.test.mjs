import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UI_MODES, THEMES, ACCENTS, FORMS, FINISHES, DEFAULT_APPEARANCE,
  findById, cycleValue, normalizeAppearance
} from '../js/appearance.js';

test('registers the five UI modes and expected option counts', () => {
  assert.deepEqual(UI_MODES.map((mode) => mode.id), ['classic', 'metro', 'pocket', 'glass', 'terminal']);
  assert.equal(THEMES.length, 10);
  assert.equal(ACCENTS.length, 6);
  assert.equal(FORMS.length, 3);
  assert.equal(FINISHES.length, 6);
  assert.equal(DEFAULT_APPEARANCE.ui, 'classic');
  assert.equal(DEFAULT_APPEARANCE.form, 'brick');
});

test('findById falls back to the first option', () => {
  assert.equal(findById(UI_MODES, 'metro').name, 'Metro');
  assert.equal(findById(UI_MODES, 'nope').id, 'classic');
});

test('cycleValue moves forwards and backwards with wrap', () => {
  assert.equal(cycleValue(UI_MODES, 'classic', 1), 'metro');
  assert.equal(cycleValue(UI_MODES, 'classic', -1), 'terminal');
  assert.equal(cycleValue(FORMS, 'slider', 1), 'brick');
});

test('normalizeAppearance repairs invalid values and preserves explicit booleans', () => {
  const appearance = normalizeAppearance({
    ui: 'metro', theme: 'cyber', accent: 'nope', form: 'flip', finish: 'gold',
    scanlines: false, largeText: true, highContrast: true, motion: false
  });
  assert.equal(appearance.ui, 'metro');
  assert.equal(appearance.theme, 'cyber');
  assert.equal(appearance.accent, 'cyan');
  assert.equal(appearance.form, 'flip');
  assert.equal(appearance.finish, 'gold');
  assert.equal(appearance.scanlines, false);
  assert.equal(appearance.largeText, true);
  assert.equal(appearance.highContrast, true);
  assert.equal(appearance.motion, false);
});

test('normalizeAppearance creates defaults from an empty save', () => {
  assert.deepEqual(normalizeAppearance(null), DEFAULT_APPEARANCE);
  assert.deepEqual(normalizeAppearance({}), DEFAULT_APPEARANCE);
});
