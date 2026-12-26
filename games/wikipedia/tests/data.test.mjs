import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS, CATEGORIES } from '../data/atlas.js';
import { TEXTS } from '../data/clues.js';
import { leaks } from '../js/core/text.js';

test('the atlas is complete in both languages', () => {
  assert.equal(new Set(ATLAS.map((a) => a.id)).size, ATLAS.length);
  assert.ok(ATLAS.length >= 160);
  for (const a of ATLAS) for (const l of ['it', 'en']) {
    assert.ok(CATEGORIES.includes(a.cat), a.id);
    assert.ok(a[l].label && a[l].line.length > 10 && a[l].line.length < 75, `${a.id} ${l} line`);
    assert.ok(TEXTS[a.id]?.[l]?.fact, `${a.id} ${l} fact`);
    assert.equal(TEXTS[a.id][l].clues.length, a.core ? 3 : 0, `${a.id} ${l} clues`);
  }
  assert.equal(Object.keys(TEXTS).length, ATLAS.length);
});
test('no clue gives its own title away', () => {
  const bad = [];
  for (const a of ATLAS.filter((x) => x.core)) for (const l of ['it', 'en']) for (const c of [...TEXTS[a.id][l].clues, a[l].line]) {
    const w = leaks(c, a[l].label, a[l].article);
    if (w.length) bad.push(`${a.id} ${l}: ${w} in "${c}"`);
  }
  assert.deepEqual(bad, []);
});
