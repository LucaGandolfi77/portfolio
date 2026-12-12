import test from 'node:test';
import assert from 'node:assert/strict';
import { THEATRE_IDS, SIDES, TOTAL_ENDINGS, cleanTheatre, recordEnding, endingsFound, openDreams, theatreKey } from '../js/theatre.js';
import { STRINGS } from '../js/strings.js';
import { createSequence, beatsOf } from '../js/dreams.js';

test('eight dreams, two endings each, every question, button and ending exists in both languages', () => {
  assert.equal(THEATRE_IDS.length, 8); assert.equal(TOTAL_ENDINGS, 16);
  for (const id of THEATRE_IDS) for (const l of ['en', 'it']) for (const part of ['q', 'a', 'b', 'a.btn', 'b.btn']) { const s = STRINGS[l][theatreKey(id, part)]; assert.ok(s && s.length > 2, `${l} ${id} ${part}`); assert.ok(part.endsWith('btn') ? s.length <= 26 : s.length <= 170, `${l} ${id} ${part} is short`); }
  for (const k of ['theatre.title', 'theatre.intro', 'theatre.open', 'theatre.help', 'theatre.count', 'theatre.locked', 'theatre.found']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
test('recording endings: first time is fresh, both sides make "ab", never mutates, strangers ignored, storage repaired', () => {
  const m0 = Object.freeze({}); const a = recordEnding(m0, 'cafe', 'b'); assert.deepEqual(a.map, { cafe: 'b' }); assert.ok(a.fresh);
  const again = recordEnding(a.map, 'cafe', 'b'); assert.ok(!again.fresh); const both = recordEnding(a.map, 'cafe', 'a'); assert.equal(both.map.cafe, 'ab'); assert.equal(endingsFound(both.map), 2); assert.deepEqual(a.map, { cafe: 'b' });
  assert.ok(!recordEnding({}, 'nope', 'a').fresh && !recordEnding({}, 'cafe', 'z').fresh);
  assert.deepEqual(cleanTheatre({ cafe: 'zba', alley: 5, tower: 'x', ghost: 'a' }), { cafe: 'ab' }); assert.deepEqual(cleanTheatre(null), {});
  assert.deepEqual(openDreams({ dreams: ['alley', 'prologue', 'tower'] }), ['alley', 'tower']); assert.deepEqual(openDreams(null), []);
});
test('a choice beat fits the sequencer: it holds until the choice replaces it, then the quote follows', () => {
  const beats = beatsOf('garden'); beats.splice(3, 0, { n: 3, kind: 'choice', key: theatreKey('garden', 'q') });
  assert.deepEqual(beats.map((b) => b.kind), ['told', 'told', 'told', 'choice', 'quote']);
  const q = createSequence(beats, { instant: true }); q.start('x'); q.i = 3; q.start('question?'); assert.equal(q.beat().kind, 'choice');
  beats[q.i] = { n: 3, kind: 'told', key: theatreKey('garden', 'a') }; q.start('ending'); assert.equal(q.beat().key, 'theatre.garden.a'); assert.equal(q.next(), true); assert.equal(q.beat().kind, 'quote');
  assert.equal(SIDES.length, 2);
});
