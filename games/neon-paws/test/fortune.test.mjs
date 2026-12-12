import test from 'node:test';
import assert from 'node:assert/strict';
import { FORTUNES, FORTUNE_IDS, textKey, whoKey, emptyJar, dayKey, cleanJar, pickFor, canBreak, breakCookie, foundCount, yearText } from '../js/fortune.js';
import { STRINGS } from '../js/strings.js';
import { wordsOwned } from '../js/poetry.js';

test('twenty-four fortunes, all old enough to be public domain, short, with texts in both languages', () => {
  assert.equal(FORTUNES.length, 24); assert.equal(new Set(FORTUNE_IDS).size, 24);
  for (const f of FORTUNES) { assert.ok(f.year < 1925, f.id); for (const l of ['en', 'it']) { const s = STRINGS[l][textKey(f.id)]; assert.ok(s && s.length > 10 && s.length <= 120, `${l} ${f.id} ${s && s.length}`); assert.ok(STRINGS[l][whoKey(f.id)], `${l} who ${f.id}`); } }
  for (const k of ['jar.title', 'jar.intro', 'jar.open', 'jar.ready', 'jar.wait', 'jar.count', 'jar.new', 'jar.again', 'jar.words']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
  assert.equal(yearText(-23, 'en'), '23 BC'); assert.equal(yearText(-23, 'it'), '23 a.C.'); assert.equal(yearText(1865), '1865');
});
test('one cookie a day: the same day gives nothing more, a skipped week loses nothing, new ones come first', () => {
  assert.equal(dayKey(new Date(2026, 11, 2)), '2026-12-02'); assert.ok(canBreak(emptyJar(), '2026-12-12'));
  const a = breakCookie(emptyJar(), '2026-12-12'); assert.ok(a.fresh && a.id && a.jar.got.length === 1 && !canBreak(a.jar, '2026-12-12'));
  const again = breakCookie(a.jar, '2026-12-12'); assert.deepEqual(again, { jar: a.jar, id: null, fresh: false });
  assert.equal(breakCookie(emptyJar(), '2026-12-12').id, a.id, 'deterministic for a day'); assert.equal(pickFor('2026-12-12', []), a.id);
  let jar = emptyJar(), seen = new Set(); for (let d = 1; d <= 24; d++) { const r = breakCookie(jar, `2027-01-${String(d).padStart(2, '0')}`); assert.ok(r.fresh, `day ${d} is new`); seen.add(r.id); jar = r.jar; }
  assert.equal(seen.size, 24); assert.equal(foundCount(jar), 24); const more = breakCookie(jar, '2027-02-01'); assert.ok(!more.fresh && more.id && more.jar.got.length === 24, 'once you have them all, old ones return');
  assert.ok(canBreak(jar, '2028-01-01')); assert.deepEqual(a.jar.got, [a.id]);
});
test('the jar is repaired from storage and five cookies unlock two poetry words', () => {
  assert.deepEqual(cleanJar(null), emptyJar()); assert.deepEqual(cleanJar({ day: 'yesterday', got: ['horace', 'horace', 'nobody', 5] }), { day: '', got: ['horace'] }); assert.equal(cleanJar({ day: '2026-01-01', got: 'x' }).got.length, 0);
  assert.ok(!wordsOwned({ cookies: 4 }).includes('fate') && wordsOwned({ cookies: 5 }).includes('fate') && wordsOwned({ cookies: 5 }).includes('fortune'));
});
