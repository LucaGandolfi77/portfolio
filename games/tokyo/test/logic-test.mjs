import assert from 'node:assert/strict';
import { describeRoll, rollDie } from '../js/rules.mjs';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

const expected = (a, b) => {
  const k = [a, b].sort((x, y) => x - y).join('');
  if (a === b) return { kind: 'pair', text: `Coppia di ${a}!` };
  if (k === '12') return { kind: 'tokyo', text: 'TOKYO' };
  if (k === '13') return { kind: 'trokyo', text: 'TROKYO' };
  if (k === '24') return { kind: 'lasen', text: 'LASEN' };
  return { kind: 'plain', text: k[1] + k[0] };
};

t('all 36 combinations give the documented text', () => {
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    const r = describeRoll(a, b), e = expected(a, b);
    assert.equal(r.kind, e.kind, `${a},${b}`);
    assert.equal(r.text, e.text, `${a},${b}`);
  }
});
t('order of the dice does not matter', () => {
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++)
    assert.deepEqual(describeRoll(a, b), describeRoll(b, a));
});
t('exactly the 6 ordered pairs produce the three words', () => {
  const words = {};
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    const r = describeRoll(a, b);
    if (r.word) (words[r.text] ||= []).push(`${a}${b}`);
  }
  assert.deepEqual(words, { TOKYO: ['12', '21'], TROKYO: ['13', '31'], LASEN: ['24', '42'] });
});
t('no word shown for other combinations', () => {
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    const r = describeRoll(a, b);
    if (!r.word) assert.ok(!/TOKYO|TROKYO|LASEN/.test(r.text));
  }
});
t('dice stay within 1..6 and cover every face', () => {
  const seen = new Set();
  for (let i = 0; i < 6000; i++) { const v = rollDie(); assert.ok(v >= 1 && v <= 6); seen.add(v); }
  assert.equal(seen.size, 6);
  assert.equal(rollDie(() => 0), 1);
  assert.equal(rollDie(() => 0.9999), 6);
});
console.log(`${n}/${n} passed`);
