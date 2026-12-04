import test from 'node:test';
import assert from 'node:assert/strict';

import { LOOKS, LOOK_GROUPS, findLook, isValidLook, looksByGroup, nextLook } from '../js/looks.js';
import { SHADERS } from '../js/shaders.js';

test('look registry: unique IDs, valid groups and shaders', () => {
  const ids = LOOKS.map((look) => look.id);
  assert.equal(new Set(ids).size, ids.length);
  const groups = new Set(LOOK_GROUPS.map((group) => group.id));
  for (const look of LOOKS) {
    assert.ok(groups.has(look.group), look.id);
    assert.ok(SHADERS[look.shader], look.id + ' -> ' + look.shader);
    assert.ok(look.name && look.icon && look.gradient && look.note, look.id);
  }
  assert.ok(LOOKS.length >= 20);
});

test('look lookup and fallback', () => {
  assert.equal(findLook('vangogh').name, 'Van Gogh');
  assert.equal(findLook('unknown').id, 'none');
  assert.equal(isValidLook('cyber'), true);
  assert.equal(isValidLook('unknown'), false);
  assert.ok(looksByGroup('art').length >= 10);
});

test('nextLook wraps in both directions', () => {
  assert.equal(nextLook('none', 1).id, 'vangogh');
  assert.equal(nextLook('none', -1).id, 'noir');
  assert.equal(nextLook('noir', 1).id, 'none');
  assert.equal(nextLook('unknown', 1).id, 'vangogh');
});

test('every art shader exists and is non-empty GLSL', () => {
  for (const id of ['vangogh', 'picasso', 'monet', 'hokusai', 'warhol', 'klimt', 'matisse', 'sketch', 'cyber', 'watercolor']) {
    assert.ok(SHADERS[id].includes('void main'), id);
  }
  for (const id of ['bw', 'sepia', 'contrast', 'invert', 'thermal', 'colorsplash', 'vignette', 'dream', 'noir']) {
    assert.ok(SHADERS[id].includes('void main'), id);
  }
});
