import test from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, station, turn } from '../js/data/radio.js';
import { SONGS, CHORDS, line, length, tune, midi } from '../js/audio/tunes.js';
import { RATE } from '../js/audio/synth.js';
import { T } from '../js/data/strings.js';
test('the dial goes round all the stations and through off, both ways', () => { let s = 'off'; const seen = []; for (let i = 0; i <= STATIONS.length; i++) seen.push(s = turn(s)); assert.deepEqual(seen, [...STATIONS.map((v) => v.id), 'off']); assert.equal(turn('off', -1), STATIONS.at(-1).id); assert.equal(turn('nonsense'), STATIONS[0].id); assert.equal(station('off'), null); for (const v of STATIONS) assert.ok(SONGS[v.id] && T.it.genres[v.id] && T.en.genres[v.id]); });
test('every tune fits its bars, stays in reach and lands on the chords', () => {
  assert.equal(midi('A4'), 69); assert.equal(midi('Bb4'), 70); assert.equal(midi('C5'), 72);
  for (const [id, s] of Object.entries(SONGS)) for (const [k, p] of Object.entries(s.parts)) { const c = p.ch.split(' '), n = line(p.tune); assert.equal(n.at(-1).t, c.length * s.bar, `${id} ${k}: the melody does not fill the bars`); for (const x of c) assert.ok(CHORDS[x], x);
    let good = 0, all = 0; for (const { t, l, n: m } of n) if (m) { assert.ok(m >= 60 && m <= 86); const ch = CHORDS[c[Math.floor(t / s.bar)]].map((v) => v % 12); all += l; if (ch.includes(m % 12)) good += l; } assert.ok(!all || good / all > 0.6, `${id} ${k}: ${(good / all).toFixed(2)} on the chord`); }
});
test('every tune is clean, lasts about a minute and loops without a click', () => {
  for (const { id } of STATIONS) { const t0 = performance.now(), b = tune(id, RATE), ms = performance.now() - t0; let m = 0, e = 0, jump = 0; for (let i = 0; i < b.length; i++) { const v = b[i]; if (!Number.isFinite(v)) assert.fail(id); m = Math.max(m, Math.abs(v)); e += v * v; if (i) jump = Math.max(jump, Math.abs(v - b[i - 1])); } const rms = Math.sqrt(e / b.length); if (process.env.SHOW) console.log(id, length(SONGS[id]).toFixed(1) + 's', 'rms', rms.toFixed(3), 'giunta', Math.abs(b[0] - b.at(-1)).toFixed(3), 'salto max', jump.toFixed(2), ms.toFixed(0) + 'ms'); assert.ok(m <= 0.73 && rms > 0.05 && Math.abs(b[0] - b.at(-1)) < jump + 0.01 && length(SONGS[id]) > 45 && length(SONGS[id]) < 90, id); }
});
