import test from 'node:test';
import assert from 'node:assert/strict';
import { MEOWS, MEOW_KINDS, pickMeow } from '../js/meows.js';

test('there are many kinds of meow and each is well formed', () => {
  assert.ok(MEOW_KINDS.length >= 6);
  for (const [k, m] of Object.entries(MEOWS)) {
    assert.ok(m.dur > 0.1 && m.dur < 1.2, k); assert.ok(m.base > 300 && m.base < 1500, k);
    assert.ok(m.pitch.length >= 2 && m.pitch[0][0] === 0 && m.pitch.at(-1)[0] === 1, k);
    assert.ok(m.vowel.length >= 2 && m.vowel[0][0] === 0 && m.vowel.at(-1)[0] === 1, k);
    for (let i = 1; i < m.pitch.length; i++) assert.ok(m.pitch[i][0] > m.pitch[i - 1][0], k + ' contour must move forward in time');
    assert.ok(m.vol > 0 && m.vol < 0.6, k);
  }
});

test('pickMeow never repeats the previous kind and varies pitch and length', () => {
  let last = null; const seen = new Set(); let lo = 9, hi = 0;
  for (let i = 0; i < 400; i++) {
    const m = pickMeow(last); assert.notEqual(m.kind, last); last = m.kind; seen.add(m.kind);
    assert.ok(m.pitch >= 0.92 && m.pitch <= 1.08 && m.len >= 0.88 && m.len <= 1.12); lo = Math.min(lo, m.pitch); hi = Math.max(hi, m.pitch);
  }
  assert.equal(seen.size, MEOW_KINDS.length); assert.ok(hi - lo > 0.1);
});

test('pickMeow follows the random source it is given', () => {
  const a = pickMeow(null, () => 0), b = pickMeow(null, () => 0.999);
  assert.notEqual(a.kind, b.kind);
});
