import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_IDS, GAP_MS, MAX_CATCHUP, cardKey, cleanBox, emptyBox, writers, deliver, unread, markAllRead } from '../js/mail.js';
import { NPCS } from '../js/dialogue.js';
import { STRINGS } from '../js/strings.js';

const T0 = 1_800_000_000_000;
test('every Tinker has a postcard in both languages, and the screen texts exist', () => {
  assert.deepEqual(CARD_IDS, Object.keys(NPCS)); assert.equal(CARD_IDS.length, 20);
  for (const id of CARD_IDS) for (const l of ['en', 'it']) { const s = STRINGS[l][cardKey(id)]; assert.ok(s && s.length > 20 && s.includes('{cat}'), `${l} ${id}`); }
  for (const k of ['mail.title', 'mail.help', 'mail.open', 'mail.new', 'mail.none', 'mail.empty', 'mail.from']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
test('only friends with a heart write, the closest first, the same order every time', () => {
  assert.deepEqual(writers({}), []); assert.deepEqual(writers({ friends: { luma: 0.5 } }), []);
  const snap = { friends: { luma: 30, fig: 60, pom: 4.5, dune: 60 } }; assert.deepEqual(writers(snap), ['dune', 'fig', 'luma', 'pom']);
});
test('deliver: the first card comes at once, then one per twenty minutes (a few at most after a long absence), never twice from one friend, never mutates', () => {
  const snap = { friends: { luma: 30, fig: 60, pom: 30, dune: 30, wren: 30 } }, b0 = Object.freeze(emptyBox());
  const a = deliver(b0, snap, T0); assert.deepEqual(a.fresh, ['fig']); assert.equal(a.box.last, T0); assert.deepEqual(a.box.got, ['fig']);
  assert.deepEqual(deliver(a.box, snap, T0 + GAP_MS - 1).fresh, [], 'too soon');
  const b = deliver(a.box, snap, T0 + GAP_MS); assert.equal(b.fresh.length, 1); assert.notEqual(b.fresh[0], 'fig');
  const c = deliver(b.box, snap, T0 + GAP_MS * 20); assert.equal(c.fresh.length, MAX_CATCHUP); assert.equal(new Set(c.box.got).size, c.box.got.length);
  assert.deepEqual(deliver(c.box, { friends: {} }, T0 + GAP_MS * 90).fresh, [], 'nobody left to write');
  assert.deepEqual(a.box.got, ['fig'], 'the earlier box is untouched');
});
test('read and unread, and a messy box from storage is repaired', () => {
  const box = { last: T0, got: ['luma', 'fig'], read: ['luma'] }; assert.deepEqual(unread(box), ['fig']); assert.deepEqual(unread(markAllRead(box)), []);
  assert.deepEqual(cleanBox({ last: 'x', got: ['luma', 'luma', 'ghost', 5], read: ['ghost', 'fig'] }), { last: 0, got: ['luma'], read: [] });
  assert.deepEqual(cleanBox(null), emptyBox());
});
