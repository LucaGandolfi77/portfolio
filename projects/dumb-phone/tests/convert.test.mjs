import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONVERT_CATEGORIES, convertValue, formatConversion, cycleIndex, findCategory
} from '../js/convert.js';

test('length conversions use metres as the base unit', () => {
  assert.equal(convertValue('length', 'm', 'cm', 1), 100);
  assert.equal(convertValue('length', 'km', 'm', 1), 1000);
  assert.equal(formatConversion(convertValue('length', 'in', 'cm', 1)), '2.54');
});

test('weight conversions use grams as the base unit', () => {
  assert.equal(convertValue('weight', 'kg', 'g', 1), 1000);
  assert.equal(formatConversion(convertValue('weight', 'lb', 'kg', 1)), '0.4536');
});

test('temperature conversions handle Celsius, Fahrenheit and Kelvin', () => {
  assert.equal(convertValue('temperature', 'C', 'F', 0), 32);
  assert.equal(convertValue('temperature', 'F', 'C', 32), 0);
  assert.equal(formatConversion(convertValue('temperature', 'C', 'K', 100)), '373.15');
});

test('bad input formats as a dash and category lookup falls back', () => {
  assert.equal(formatConversion(NaN), '—');
  assert.equal(findCategory('nope').id, CONVERT_CATEGORIES[0].id);
});

test('cycleIndex wraps in both directions', () => {
  assert.equal(cycleIndex(0, 3, -1), 2);
  assert.equal(cycleIndex(2, 3, 1), 0);
  assert.equal(cycleIndex(1, 0, 1), 0);
});
