import test from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../tools/story-strings.mjs';
import { IT_LINES } from '../js/story-it.js';

test('every story line has an Italian translation', () => {
  const missing = collect().filter((s) => !(s in IT_LINES));
  assert.deepEqual(missing, [], `${missing.length} untranslated lines, first: ${missing[0]}`);
});
test('no stale or empty Italian entries', () => {
  const all = new Set(collect());
  for (const [k, v] of Object.entries(IT_LINES)) { assert.ok(v.trim().length > 0, k); assert.ok(all.has(k), 'unused key: ' + k.slice(0, 50)); }
});

test('the English and Italian UI dictionaries have the same keys, and the slot names survive', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.document ??= { documentElement: { lang: 'en' }, addEventListener() {}, querySelectorAll: () => [] };
  const { DICT } = await import('../js/strings.js'); await import('../js/strings-rpg.js');
  const paths = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? paths(v, p + k + '.') : [p + k]));
  const en = new Set(paths(DICT.en)), it = new Set(paths(DICT.it));
  assert.deepEqual([...en].filter((k) => !it.has(k)), [], 'missing in Italian'); assert.deepEqual([...it].filter((k) => !en.has(k)), [], 'missing in English');
  assert.equal(DICT.en.slot.after, 'After school'); assert.equal(DICT.it.slot.after, 'Dopo scuola');
});
