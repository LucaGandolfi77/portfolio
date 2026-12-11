import test from 'node:test';
import assert from 'node:assert/strict';
import { barEvents, chordOf, MOODS, mtof, scaleTones, beatSeconds } from '../js/score.js';

test('every mood is complete and its bars are deterministic', () => {
  for (const [name, M] of Object.entries(MOODS)) {
    assert.ok(M.bpm >= 48 && M.bpm <= 100, name + ' tempo is gentle'); assert.equal(M.prog.length, 4);
    for (let bar = 0; bar < 32; bar++) assert.deepEqual(barEvents(name, bar), barEvents(name, bar), `${name} bar ${bar}`);
  }
  assert.deepEqual(barEvents('nope', 0), []);
});
test('notes are always sweet: melody in the scale, in range, inside the bar, gentle density', () => {
  for (const [name, M] of Object.entries(MOODS)) {
    const inScale = new Set(scaleTones(M, 0, 127)); let leads = 0;
    for (let bar = 0; bar < 64; bar++) {
      const ev = barEvents(name, bar), n = ev.length; assert.ok(n > 0 && n < 40, `${name} bar ${bar} has ${n} events`);
      for (const e of ev) {
        assert.ok(e.t >= 0 && e.t < 4 + M.swing && e.dur > 0 && e.vel > 0 && e.vel <= 1, JSON.stringify(e));
        if (e.kind === 'lead') { leads++; assert.ok(inScale.has(e.midi), `${name} lead ${e.midi} is in the scale`); assert.ok(e.midi >= 67 && e.midi <= 88); }
        if (e.kind === 'pad') assert.ok(e.midi >= 55 && e.midi <= 74); if (e.kind === 'bass') assert.ok(e.midi >= 36 && e.midi <= 60);
      }
    }
    assert.ok(leads > 40 && leads < 64 * 8, `${name} sings a melody (${leads})`);
  }
});
test('chords follow their loop and the melody changes between phrases but repeats on the loop', () => {
  assert.deepEqual(chordOf('rooftop', 0), chordOf('rooftop', 4)); assert.notDeepEqual(chordOf('rooftop', 0).tones, chordOf('rooftop', 1).tones);
  const a = JSON.stringify(barEvents('alley', 0)), b = JSON.stringify(barEvents('alley', 2)); assert.notEqual(a, b, 'phrases differ');
  assert.ok(Math.abs(mtof(69) - 440) < 1e-9); assert.ok(Math.abs(beatSeconds('rooftop') - 60 / 66) < 1e-9);
});
test('the market is the only bouncy mood: swing and a shaker', () => {
  assert.ok(barEvents('market', 0).some((e) => e.kind === 'shake')); assert.ok(!barEvents('alley', 0).some((e) => e.kind === 'shake'));
});
