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
