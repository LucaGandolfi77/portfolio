import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, DEGREES, SCALE, TRACKS, TRACK_IDS, TEMPOS, emptyPattern, startPattern, cleanPattern, tracksOwned, cycleCell, midiOf, notesAt, activeTracks, createPlayer, NEED_FOR_CONCERT } from '../js/concert.js';
import { STRINGS } from '../js/strings.js';
import { NPCS } from '../js/dialogue.js';
import { wordsOwned } from '../js/poetry.js';

test('four tracks on a pentatonic scale, strings in both languages, friends who bring instruments are real Tinkers', () => {
  assert.deepEqual(TRACK_IDS, ['kalimba', 'bell', 'box', 'arp']); assert.equal(SCALE.length, DEGREES);
  for (const tr of TRACKS) { for (const l of ['en', 'it']) assert.ok(STRINGS[l]['concert.' + tr.id], `${l} ${tr.id}`); if (tr.who) assert.ok(NPCS[tr.who], tr.who); }
  for (const k of ['concert.title', 'concert.intro', 'concert.open', 'concert.help', 'concert.locked', 'concert.play', 'concert.stop', 'concert.reset', 'concert.tempo', 'concert.tempo.0', 'concert.tempo.1', 'concert.tempo.2', 'concert.first', 'concert.again', 'concert.words']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
  assert.equal(TEMPOS.length, 3);
});
test('patterns: the starting tune uses every track, cycling a cell goes through the degrees and back to empty, and storage is repaired', () => {
  const s = startPattern(); for (const id of TRACK_IDS) { assert.equal(s[id].length, STEPS); assert.ok(s[id].some((v) => v >= 0), id); }
  let p = emptyPattern(); const seen = []; for (let i = 0; i < DEGREES + 1; i++) { p = cycleCell(p, 'bell', 3); seen.push(p.bell[3]); } assert.deepEqual(seen, [0, 1, 2, 3, 4, -1].slice(0, DEGREES + 1));
  assert.deepEqual(cleanPattern(null), startPattern()); const bad = cleanPattern({ kalimba: [9, 'x', 2, null, -4, 1.5, 3, 4, 99], ghost: [1], bell: 'no' });
  assert.deepEqual(bad.kalimba, [-1, -1, 2, -1, -1, -1, 3, 4]); assert.deepEqual(bad.bell, Array(STEPS).fill(-1)); assert.equal(Object.keys(bad).length, 4);
  const frozen = Object.freeze(emptyPattern()); assert.equal(cycleCell(frozen, 'nope', 1).kalimba.length, STEPS); assert.equal(cycleCell(frozen, 'bell', 99).bell[0], -1);
});
test('notes: scale tones only, in the right octave, only for tracks you own; friends unlock their tracks', () => {
  assert.deepEqual(tracksOwned({}), ['kalimba', 'bell']); assert.deepEqual(tracksOwned({ friends: { mabel: 30, rook: 0.2 } }), ['kalimba', 'bell', 'box']); assert.deepEqual(tracksOwned({ friends: { mabel: 30, rook: 30 } }), TRACK_IDS);
  assert.equal(midiOf('kalimba', 0), 72); assert.equal(midiOf('kalimba', 4), 81);
  const p = startPattern(), n0 = notesAt(p, TRACK_IDS, 0); assert.deepEqual(n0.map((n) => n.track), ['kalimba', 'box']); assert.deepEqual(notesAt(p, ['kalimba'], 0).map((n) => n.track), ['kalimba']); assert.equal(notesAt(p, TRACK_IDS, 8).length, n0.length, 'steps wrap');
  for (let s = 0; s < STEPS; s++) for (const n of notesAt(p, TRACK_IDS, s)) assert.ok(SCALE.includes((n.midi - TRACKS.find((x) => x.id === n.track).base)), 'on the scale');
  assert.equal(activeTracks(p, TRACK_IDS), 4); assert.equal(activeTracks(p, ['kalimba', 'bell']), 2); assert.ok(activeTracks(p, ['kalimba', 'bell']) < NEED_FOR_CONCERT); assert.equal(activeTracks(emptyPattern(), TRACK_IDS), 0);
});
test('the clock: steps begin on time, wrap at eight, count loops, and stop', () => {
  const pl = createPlayer(120); assert.deepEqual(pl.tick(1), [], 'not started'); pl.start();
  assert.deepEqual(pl.tick(0), [0]); assert.deepEqual(pl.tick(0.1), []); assert.deepEqual(pl.tick(0.15), [1]);                  // an eighth note at 120 bpm is 0.25 s
  let all = []; for (let i = 0; i < 40; i++) all.push(...pl.tick(0.25)); assert.deepEqual(all.slice(0, 9), [2, 3, 4, 5, 6, 7, 0, 1, 2]); assert.ok(pl.loops >= 4);
  pl.stop(); assert.deepEqual(pl.tick(5), []); assert.deepEqual(createPlayer(90).tick(-1), []);
  assert.ok(wordsOwned({ concert: 1 }).includes('applause') && !wordsOwned({}).includes('applause'));
});
