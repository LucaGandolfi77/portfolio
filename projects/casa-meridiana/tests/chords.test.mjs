import test from 'node:test';
import assert from 'node:assert/strict';
import { CHORDS, ChordDetector, chordById, matchChord } from '../js/chords.js';

test('chord catalogue has four original combinations', () => {
  assert.equal(CHORDS.length, 4);
  assert.ok(chordById('wormhole').secret);
  assert.deepEqual(chordById('rainbow').buttons.slice().sort(), ['BtnLight', 'BtnStart']);
  assert.deepEqual(chordById('pixel-rain').buttons.slice().sort(), ['BtnMode', 'BtnReset']);
  assert.deepEqual(chordById('glitch').buttons.slice().sort(), ['BtnReset', 'BtnStart']);
});

test('two-button chord triggers only when pressed inside the window', () => {
  const d = new ChordDetector();
  assert.equal(d.press('BtnLight', 1000), null);
  const chord = d.press('BtnStart', 1080);
  assert.equal(chord.id, 'rainbow');
  assert.equal(d.press('BtnStart', 1090), null, 'already held does not retrigger');
  d.release('BtnStart');
  d.release('BtnLight');
  assert.equal(d.press('BtnStart', 2000), null);
  assert.equal(d.press('BtnLight', 2300), null, 'too late for a chord');
});

test('single button never produces a chord', () => {
  const d = new ChordDetector();
  for (const b of ['BtnMode', 'BtnLight', 'BtnStart', 'BtnReset']) {
    assert.equal(d.press(b, 100), null);
    d.release(b);
  }
});

test('four-button chord triggers wormhole within a wider window', () => {
  const d = new ChordDetector();
  assert.equal(d.press('BtnMode', 0), null);
  assert.equal(d.press('BtnLight', 120), null);
  assert.equal(d.press('BtnStart', 260), null);
  const chord = d.press('BtnReset', 420);
  assert.equal(chord.id, 'wormhole');
  assert.equal(chord.secret, true);
});

test('glitch and pixel rain chords are distinct', () => {
  let d = new ChordDetector();
  d.press('BtnStart', 10);
  assert.equal(d.press('BtnReset', 40).id, 'glitch');
  d = new ChordDetector();
  d.press('BtnMode', 10);
  assert.equal(d.press('BtnReset', 50).id, 'pixel-rain');
});

test('matchChord accepts plain maps as well as Maps', () => {
  const held = new Set(['BtnMode', 'BtnReset']);
  assert.equal(matchChord(held, { BtnMode: 0, BtnReset: 50 }, 60).id, 'pixel-rain');
  assert.equal(matchChord(held, new Map([['BtnMode', 0], ['BtnReset', 900]]), 900), null);
});
