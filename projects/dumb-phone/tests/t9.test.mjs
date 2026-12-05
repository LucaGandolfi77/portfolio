import test from 'node:test';
import assert from 'node:assert/strict';
import { T9Input } from '../js/t9.js';

test('multi-tap cycles letters and falls back to the digit', () => {
  const input = new T9Input();
  input.press('2', 1000);
  assert.equal(input.value, 'a');
  input.press('2', 1100);
  assert.equal(input.value, 'b');
  input.press('2', 1200);
  assert.equal(input.value, 'c');
  input.press('2', 1300);
  assert.equal(input.value, '2');
  input.press('2', 1400);
  assert.equal(input.value, 'a');
});

test('a pause starts a new character', () => {
  const input = new T9Input({ timeout: 500 });
  input.press('2', 1000);
  input.press('2', 1600);
  assert.equal(input.value, 'aa');
  input.press('0', 1700);
  input.press('3', 1800);
  assert.equal(input.value, 'aa d');
});

test('caps, symbols, punctuation, backspace and clear', () => {
  const input = new T9Input();
  input.press('#', 1000);
  input.press('2', 1100);
  assert.equal(input.value, 'A');
  input.press('#', 1200);
  input.press('*', 1300);
  assert.ok(input.value.endsWith('.'));
  input.press('1', 1500);
  assert.ok(/[.,!?'"]/.test(input.value.slice(-1)));
  input.press('0', 1700);
  assert.ok(input.value.endsWith(' '));
  const before = input.value;
  input.backspace();
  assert.equal(input.value, before.slice(0, -1));
  input.clear();
  assert.equal(input.value, '');
});
