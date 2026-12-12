import test from 'node:test';
import assert from 'node:assert/strict';
import { STATIONS, STATION_IDS, SCALE, TIMERS, stationOf, notesOf, createStation, cleanRadio } from '../js/radio.js';
import { STRINGS } from '../js/strings.js';

test('four stations with names in both languages, and the controls are written', () => {
  assert.deepEqual(STATION_IDS, ['rain', 'box', 'cafe', 'purr']); for (const id of STATION_IDS) for (const l of ['en', 'it']) assert.ok(STRINGS[l]['radio.' + id], `${l} ${id}`);
  for (const k of ['title', 'intro', 'open', 'help', 'play', 'stop', 'sleep', 'off', 'min', 'now', 'idle']) for (const l of ['en', 'it']) assert.ok(STRINGS[l]['radio.' + k], `${l} ${k}`);
  assert.equal(stationOf('nope').id, 'rain'); assert.deepEqual(TIMERS, [0, 15, 30]);
});
test('every note is on the pentatonic scale of its station, in a gentle range, and a seed always plays the same evening', () => {
  for (const st of STATIONS) {
    const ok = new Set(notesOf(st)); assert.equal(ok.size, st.span); assert.ok(notesOf(st).every((m) => SCALE.includes((m - st.root) % 12)), st.id);
    const a = createStation(st.id, 7), b = createStation(st.id, 7), c = createStation(st.id, 8); let plays = 0, same = true, diff = false, wait = 0, lo = 999, hi = 0;
    for (let i = 0; i < 400; i++) { const x = a.next(), y = b.next(), z = c.next(); if (JSON.stringify(x) !== JSON.stringify(y)) same = false; if (JSON.stringify(x) !== JSON.stringify(z)) diff = true; assert.ok(x.wait > 0.1 && x.wait < 2.5, `${st.id} wait ${x.wait}`); wait += x.wait;
      for (const n of x.notes) { if (n.inst === st.inst) { plays++; assert.ok(ok.has(n.midi), `${st.id} ${n.midi}`); lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); } else assert.equal(n.midi, st.root - 12, 'bass is the root'); } }
    assert.ok(same, `${st.id} deterministic`); assert.ok(diff, `${st.id} depends on the seed`); const density = plays / 400; assert.ok(Math.abs(density - st.density) < 0.08, `${st.id} density ${density}`); assert.ok(hi - lo <= 24 && lo >= 40 && hi <= 100, `${st.id} range`);
    assert.ok(Math.abs(wait / 400 - 30 / st.bpm) < 0.02, `${st.id} keeps the tempo on average (swing is an even give and take)`);
  }
});
test('the saved radio is repaired', () => {
  assert.deepEqual(cleanRadio(null), { station: 'rain', timer: 0 }); assert.deepEqual(cleanRadio({ station: 'cafe', timer: 30 }), { station: 'cafe', timer: 30 }); assert.deepEqual(cleanRadio({ station: 'jazz', timer: 7 }), { station: 'rain', timer: 0 });
});
