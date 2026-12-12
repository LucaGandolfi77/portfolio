import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, VARIANTS, KEEP_DAYS, MAX_LINES, dayOf, counters, emptyDiary, cleanDiary, deltaOf, rollover, compose, entries, dayLabel } from '../js/diary.js';
import { STRINGS } from '../js/strings.js';

test('every kind of activity, and the opening, quiet and goodnight lines, has three variants in both languages', () => {
  for (const l of ['en', 'it']) { for (const k of [...KINDS, 'open', 'quiet', 'end']) for (let i = 0; i < VARIANTS; i++) { const s = STRINGS[l][`diary.${k}.${i}`]; assert.ok(s && s.length > 8, `${l} diary.${k}.${i}`); if (KINDS.includes(k)) assert.ok(s.includes('{n}'), `${l} diary.${k}.${i} has the count`); }
    for (const k of ['title', 'intro', 'open', 'help', 'today']) assert.ok(STRINGS[l]['diary.' + k], `${l} diary.${k}`); }
});
test('counters and deltas: only growth counts, junk counts as zero', () => {
  assert.deepEqual(counters({ sips: 3, games: -2, cookies: 'x', picks: 2.9 }), { sips: 3, games: 0, cookies: 0, riddles: 0, picks: 2, letters: 0, cats: 0, dreams: 0, hearts: 0 });
  assert.deepEqual(deltaOf({ sips: 3 }, { sips: 5, games: 2 }), { sips: 2, games: 2 }); assert.deepEqual(deltaOf({ sips: 9 }, { sips: 5 }), {}); assert.deepEqual(deltaOf(null, null), {});
  assert.equal(dayOf(new Date(2026, 0, 5)), '2026-01-05'); assert.equal(dayOf(new Date(2026, 11, 25)), '2026-12-25');
});
test('the first opening sets a base, the same day changes nothing, a new day saves the day before as an entry', () => {
  const a = rollover(null, '2026-03-01', { sips: 2, picks: 5 }); assert.deepEqual(a.base.c.sips, 2); assert.deepEqual(a.days, {});
  const same = rollover(a, '2026-03-01', { sips: 9 }); assert.deepEqual(same.base, a.base);
  const b = rollover(a, '2026-03-02', { sips: 5, picks: 5, games: 1 }); assert.deepEqual(b.days['2026-03-01'], { sips: 3, games: 1 }); assert.equal(b.base.day, '2026-03-02'); assert.equal(b.base.c.sips, 5);
  const quiet = rollover(b, '2026-03-03', { sips: 5, picks: 5, games: 1 }); assert.deepEqual(Object.keys(quiet.days), ['2026-03-01'], 'a day with nothing is not saved'); assert.deepEqual(a.days, {}, 'never mutates');
  assert.deepEqual(rollover(a, 'nonsense', {}), a);
});
test('an entry opens, tells the three biggest things, says goodnight; a quiet day is quiet; the same day always reads the same', () => {
  const l = compose({ sips: 1, games: 4, cookies: 2, hearts: 3, picks: 1 }, '2026-03-01'); assert.equal(l.length, MAX_LINES + 2); assert.ok(l[0].key.startsWith('diary.open.') && l.at(-1).key.startsWith('diary.end.'));
  assert.deepEqual(l.slice(1, -1).map((x) => x.n), [4, 3, 2]); assert.ok(l[1].key.startsWith('diary.games.')); assert.deepEqual(compose({ sips: 1, games: 4, cookies: 2, hearts: 3, picks: 1 }, '2026-03-01'), l);
  const q = compose({}, '2026-03-01'); assert.equal(q.length, 3); assert.ok(q[1].key.startsWith('diary.quiet.')); for (const x of [...l, ...q]) assert.ok(STRINGS.en[x.key], x.key);
  assert.notDeepEqual(new Set([...Array(20)].map((_, i) => compose({ sips: 1 }, `2026-03-${String(i + 1).padStart(2, '0')}`)[0].key)).size, 1, 'days differ');
});
test('the page lists today first and earlier days newest first; storage is repaired and trimmed', () => {
  let d = rollover(null, '2026-03-01', { sips: 0 }); d = rollover(d, '2026-03-02', { sips: 2 }); d = rollover(d, '2026-03-03', { sips: 2, picks: 3 });
  const e = entries(d, '2026-03-03', { sips: 2, picks: 4 }); assert.deepEqual(e.map((x) => x.day), ['2026-03-03', '2026-03-02', '2026-03-01']); assert.ok(e[0].today && !e[1].today); assert.equal(e[0].lines[1].n, 1);
  assert.deepEqual(cleanDiary(null), emptyDiary()); assert.deepEqual(cleanDiary({ base: { day: 'x' }, days: { 'bad': { sips: 1 }, '2026-01-01': { sips: -1, games: 2, zzz: 4 } } }), { base: null, days: { '2026-01-01': { games: 2 } } });
  const many = {}; for (let i = 1; i <= 40; i++) many[`2026-01-${String(i % 28 + 1).padStart(2, '0')}`] = { sips: 1 }; for (let m = 2; m <= 6; m++) for (let i = 1; i <= 7; i++) many[`2026-0${m}-0${i}`] = { sips: 1 }; assert.ok(Object.keys(cleanDiary({ days: many }).days).length <= KEEP_DAYS);
  assert.ok(dayLabel('2026-03-01', 'en').length > 5 && dayLabel('2026-03-01', 'it').length > 5);
});
