import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, SOURCES, inFrame, record, cleanBook, foundCount } from '../js/naturalist.js';
import { NATART, natSvg } from '../js/natart.js';
import { STRINGS } from '../js/strings.js';
import { createStory } from '../js/story.js';
import { DEFS, profileOf } from '../js/achievements.js';

const proj = (x, y, z) => (z > 0 ? null : { nx: x / 5, ny: y / 5, depth: 0.5, dist: Math.hypot(x, y, z) });

test('seven species, each with a picture, a name, a note and a hint in English and Italian, and a source in the public domain', () => {
  assert.equal(SPECIES.length, 7);
  for (const id of SPECIES) {
    assert.ok(NATART[id] && natSvg(id).startsWith('<svg'), id); assert.ok(SOURCES[id].year < 1925, id + ' is public domain');
    for (const l of ['en', 'it']) for (const k of ['', '.note', '.hint']) assert.ok(STRINGS[l]['nat.' + id + k]?.length > 2, `${l} nat.${id}${k}`);
  }
  for (const k of ['menu.notebook', 'nat.title', 'nat.help', 'nat.count', 'nat.seen', 'nat.unknown', 'nat.new', 'ach.naturalist', 'ach.naturalist.d']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
test('inFrame: in the middle of the picture, not behind the camera, not too near or far', () => {
  const s = [{ id: 'sparrow', x: 0, y: 0, z: -4 }, { id: 'frog', x: 4.9, y: 0, z: -4 }, { id: 'kitten', x: 0, y: 0, z: 2 }, { id: 'dot', x: 0, y: 0, z: -0.1 }, { id: 'duckling', x: 0, y: 0, z: -30 }, { id: 'nope', x: 0, y: 0, z: -3 }];
  assert.deepEqual(inFrame(s, proj), ['sparrow']);                                  // the frog is at the edge, the kitten behind, Dot too close, the duckling too far, 'nope' unknown
  assert.deepEqual(inFrame([{ id: 'frog', x: 4.9, y: 0, z: -4 }], proj, { margin: 1.1 }), ['frog']);
  assert.deepEqual(inFrame([{ id: 'sparrow', x: 0, y: 0, z: -4 }, { id: 'sparrow', x: 1, y: 0, z: -4 }], proj), ['sparrow'], 'one entry per species');
  assert.deepEqual(inFrame(null, proj), []);
});
test('record: new pages, counts, never mutates, ignores strangers; cleanBook repairs a messy save', () => {
  const b0 = Object.freeze({}); const a = record(b0, ['sparrow', 'frog', 'unicorn'], '2026-12-12T10:00');
  assert.deepEqual(a.fresh, ['sparrow', 'frog']); assert.deepEqual(a.book.sparrow, { n: 1, first: '2026-12-12' });
  const b = record(a.book, ['sparrow', 'kitten'], '2027-01-01'); assert.deepEqual(b.fresh, ['kitten']); assert.equal(b.book.sparrow.n, 2); assert.equal(b.book.sparrow.first, '2026-12-12'); assert.equal(a.book.sparrow.n, 1);
  assert.deepEqual(cleanBook({ sparrow: { n: -3 }, frog: { n: 'x' }, kitten: { n: 2.7, first: 5 }, bogus: { n: 1 } }), { kitten: { n: 2, first: '' } });
  assert.equal(foundCount(b.book), 3); assert.equal(foundCount(null), 0);
});
test('the story keeps the notebook, saves it and earns Naturalist when every page is full', () => {
  const s = createStory({}); let ev = s.spot(['sparrow', 'frog'], '2026-12-12');
  assert.deepEqual(ev.map((e) => e.type), ['spotted', 'spotted']); assert.deepEqual(s.spot(['sparrow'], '2026-12-13'), [], 'nothing new, no event'); assert.equal(s.snapshot().nb.sparrow.n, 2);
  const again = createStory(s.snapshot()); assert.equal(again.nb.frog.n, 1);
  ev = again.spot(['kitten', 'duckling', 'dot', 'firefly', 'rainbow'], '2026-12-14'); assert.ok(ev.some((e) => e.type === 'achievement' && e.id === 'naturalist'));
  const d = DEFS.find((x) => x.id === 'naturalist'); assert.equal(d.goal, 7); assert.equal(d.value(profileOf(again.snapshot())), 7);
  assert.equal(createStory({ nb: { sparrow: { n: 'bad' } } }).snapshot().nb.sparrow, undefined);
});
