import test from 'node:test';
import assert from 'node:assert/strict';
import { hitVoice, bounceVoice, crowdVoice, createSound, speak, isCall, play, pointVoice, matchVoice } from '../js/sound.js';

const rec = () => { const c = []; return { c, init: () => true, resume() {}, setSound() {}, tone: (...a) => c.push(['tone', ...a]), noise: (...a) => c.push(['noise', ...a]) }; };

test('shots sound different: slice is thin, smash is louder and lower, perfect adds a bright ping', () => {
  const top = hitVoice({ spin: 'topspin', kind: 'drive' }, 'good'), slice = hitVoice({ spin: 'slice' }, 'good'), smash = hitVoice({ kind: 'smash', spin: 'flat' }, 'good'), perf = hitVoice({ spin: 'topspin' }, 'perfect');
  assert.notDeepEqual(top, slice); assert.ok(smash[0].v > top[0].v && smash[0].f < top[0].f);
  assert.equal(perf.length, top.length + 1); assert.ok(perf[0].f > top[0].f);
});
test('every surface has its own bounce and low gravity lengthens it', () => {
  const keys = ['hard', 'clay', 'grass', 'sand', 'snow'].map((s) => JSON.stringify(bounceVoice(s)));
  assert.equal(new Set(keys).size, 5);
  assert.ok(bounceVoice('clay', 4)[0].d > bounceVoice('clay', 9.81)[0].d);
});
test('applause grows with the rally; point and match jingles differ for win and loss', () => {
  assert.ok(crowdVoice(2).length < crowdVoice(7).length && crowdVoice(7).length < crowdVoice(15).length);
  assert.notDeepEqual(pointVoice(true), pointVoice(false)); assert.notDeepEqual(matchVoice(true), matchVoice(false));
});
test('nothing plays before the first user gesture, nor when muted; unlock then sound works', () => {
  const a = rec(), s = createSound({ audio: a });
  s.hit({}, 'good'); assert.equal(a.c.length, 0);
  s.unlock(); s.hit({}, 'good'); assert.ok(a.c.length > 0);
  const n = a.c.length; s.setOn(false); s.hit({}, 'good'); s.bounce('hard'); assert.equal(a.c.length, n);
});
test('the judge speaks short calls in the right language, and stays quiet when switched off or unavailable', () => {
  const said = []; const speech = (t, l) => { said.push([t, l]); return t; };
  const s = createSound({ audio: rec(), speech });
  assert.equal(s.call('Out!', 'en'), 'Out!'); assert.equal(s.call('Il tuo servizio: colpisci quando l’anello si chiude', 'it'), null);
  assert.equal(s.call('Your serve: swing when the ring closes', 'en'), null);
  s.setJudge(false); assert.equal(s.call('Deuce', 'en'), null); s.setJudge(true); s.setOn(false); assert.equal(s.call('Deuce', 'en'), null);
  assert.deepEqual(said, [['Out!', 'en']]);
  assert.equal(speak('Out!', 'en', { synth: null, Utter: null }), null);
  const calls = []; const synth = { cancel() {}, speak: (u) => calls.push(u) }; class U { constructor(t) { this.text = t; } }
  assert.equal(speak('Fuori!', 'it', { synth, Utter: U }), 'Fuori!'); assert.equal(calls[0].lang, 'it-IT');
  assert.ok(isCall('Deuce') && !isCall('x'.repeat(60)));
});
test('play() hands tones and noise to the audio layer', () => {
  const a = rec(); play([{ k: 'tone', f: 440, d: 0.1, type: 'sine', v: 0.1, slide: 0 }, { k: 'noise', d: 0.05, v: 0.1 }], a);
  assert.deepEqual(a.c.map((x) => x[0]), ['tone', 'noise']);
});
