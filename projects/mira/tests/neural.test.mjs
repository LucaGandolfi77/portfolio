import test from 'node:test';
import assert from 'node:assert/strict';

import { NEURAL_STYLES, findNeuralStyle } from '../../_vision/neural/styles.js';

test('neural style pack has five unique ONNX models', () => {
  const ids = NEURAL_STYLES.map((style) => style.id);
  assert.equal(ids.length, 5);
  assert.equal(new Set(ids).size, ids.length);
  for (const style of NEURAL_STYLES) {
    assert.match(style.model, /^https:\/\/media\.githubusercontent\.com\/.*\.onnx$/);
    assert.ok(style.name && style.emoji);
  }
  assert.equal(findNeuralStyle('candy').name, 'Candy');
  assert.equal(findNeuralStyle('unknown').id, 'candy');
});
