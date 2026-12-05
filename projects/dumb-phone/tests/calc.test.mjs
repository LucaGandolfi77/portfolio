import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, nextOperator } from '../js/calc.js';

test('left-to-right integer calculator', () => {
  assert.equal(calculate('12+3'), '15');
  assert.equal(calculate('12*3'), '36');
  assert.equal(calculate('12-3'), '9');
  assert.equal(calculate('12/3'), '4');
  assert.equal(calculate('2+3*4'), '20');
  assert.equal(calculate('2+3*4-5'), '15');
});

test('invalid and division by zero', () => {
  assert.equal(calculate('12/0'), 'Error');
  assert.equal(calculate('12+'), 'Error');
  assert.equal(calculate('abc'), 'Error');
  assert.equal(calculate(''), 'Error');
});

test('operator cycle', () => {
  assert.equal(nextOperator('+'), '-');
  assert.equal(nextOperator('-'), '*');
  assert.equal(nextOperator('*'), '/');
  assert.equal(nextOperator('/'), '+');
});
