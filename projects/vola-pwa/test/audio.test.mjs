import test from 'node:test';
import assert from 'node:assert/strict';
import { chimeFreq, windParams, PENTA, Sfx } from '../js/audio.js';

test('ring chime climbs the pentatonic scale with the combo and stays on the top note', () => {
  let prev = 0; for (let c = 1; c <= PENTA.length; c++) { const f = chimeFreq(c); assert.ok(f > prev); prev = f; }
  assert.equal(chimeFreq(99), chimeFreq(PENTA.length)); assert.equal(chimeFreq(0), chimeFreq(1));
  assert.ok(Math.abs(chimeFreq(1) - 523.25) < 1e-9); assert.ok(Math.abs(chimeFreq(6) / chimeFreq(1) - 2) < 1e-9, 'an octave up');
});

test('wind gets louder and brighter with speed and dive, softer when exhausted, and stays in range', () => {
  const slow = windParams(10, false, false), fast = windParams(30, false, false), dive = windParams(46, true, false), tired = windParams(30, false, true);
  assert.ok(fast.gain > slow.gain && fast.freq > slow.freq); assert.ok(dive.gain > fast.gain && dive.freq > fast.freq); assert.ok(tired.gain < fast.gain);
  for (const p of [slow, fast, dive, tired, windParams(-5, false, false), windParams(999, true, false)]) assert.ok(p.gain > 0 && p.gain < 0.35 && p.freq > 300 && p.freq < 2600);
});

test('Sfx is inert without Web Audio: no throw, nothing ready', () => {
  const s = new Sfx(); assert.doesNotThrow(() => { s.unlock(); s.ring(3); s.crash(); s.flap(); s.update(20, false, false, true); s.setEnabled(false); s.sleep(); s.wake(); });
  assert.equal(s.ready, false);
});
