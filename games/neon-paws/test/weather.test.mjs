import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeAt, todName, withRain, createWeather, CYCLE, START, INDOOR, TODS, WEATHERS } from '../js/weather.js';
import { MOODS } from '../js/score.js';
import { STRINGS } from '../js/strings.js';

test('the day is neutral at noon and a smooth loop around the clock', () => {
  const day = gradeAt(0.35); assert.deepEqual(day.tint, [1, 1, 1]); assert.equal(day.hemi, 1); assert.equal(day.sun, 1); assert.equal(day.name, 'day');
  assert.equal(todName(0.0), 'dawn'); assert.equal(todName(0.72), 'dusk'); assert.equal(todName(0.9), 'night');
  const a = gradeAt(0), b = gradeAt(1), c = gradeAt(1.0000001); for (let i = 0; i < 3; i++) { assert.ok(Math.abs(a.tint[i] - b.tint[i]) < 1e-9); assert.ok(Math.abs(a.tint[i] - c.tint[i]) < 1e-3); }
  let worst = 0, prev = gradeAt(0); for (let p = 0.001; p <= 1; p += 0.001) { const g = gradeAt(p); worst = Math.max(worst, Math.abs(g.hemi - prev.hemi), Math.abs(g.sun - prev.sun), ...g.tint.map((v, i) => Math.abs(v - prev.tint[i]))); prev = g; }
  assert.ok(worst < 0.03, 'no jumps: ' + worst);
  assert.ok(gradeAt(0.9).night > gradeAt(0.35).night && gradeAt(0.9).sun < gradeAt(0.35).sun && gradeAt(0.9).lamp > 1.5);
});
test('rain greys and dims the light but never makes it dark or negative', () => {
  const g = withRain(gradeAt(0.35), 1); assert.ok(g.hemi < 1 && g.hemi > 0.8); assert.ok(g.sun < 0.6 && g.sun > 0.3); assert.ok(g.tint.every((v) => v > 0.7 && v < 1.01));
  const g0 = gradeAt(0.5); assert.equal(withRain(g0, 0), g0);
  for (let p = 0; p < 1; p += 0.05) { const w = withRain(gradeAt(p), 1); assert.ok(w.hemi > 0.5 && w.sun >= 0 && w.tint.every((v) => v > 0.25 && v < 1.1)); }
});
test('automatic weather: clear spells, showers that last about a minute, then a rainbow in daylight', () => {
  const W = createWeather({ seed: 3 }); W.clock = 0.35 * CYCLE; let rained = 0, bow = 0, maxRain = 0, first = null, t = 0;
  for (; t < 1500; t += 0.25) { const f = W.step(0.25, { tod: 'day', wx: 'auto' }); if (f.rain > 0.2) { rained += 0.25; if (first === null) first = t; } maxRain = Math.max(maxRain, f.rain); if (f.rainbow > 0.5) bow += 0.25; assert.ok(f.rain >= 0 && f.rain <= 1 && f.rainbow >= 0 && f.rainbow <= 1); }
  assert.ok(first > 20, 'the first rain does not start at once: ' + first); assert.ok(rained > 100 && rained < 900, 'rained ' + rained); assert.ok(maxRain > 0.4); assert.ok(bow > 20, 'rainbow ' + bow);
});
test('forced clear weather never rains; forced rain reaches the target and ends in a rainbow only in daylight', () => {
  const clear = createWeather({ seed: 1 }); for (let i = 0; i < 4000; i++) assert.equal(clear.step(0.25, { tod: 'day', wx: 'clear' }).rain, 0);
  const rain = createWeather({ seed: 1 }); let f; for (let i = 0; i < 200; i++) f = rain.step(0.25, { tod: 'day', wx: 'rain' }); assert.ok(f.rain > 0.7);
  let bow = 0; for (let i = 0; i < 400; i++) { f = rain.step(0.25, { tod: 'day', wx: 'clear' }); bow = Math.max(bow, f.rainbow); } assert.ok(bow > 0.6, 'rainbow ' + bow);
  const night = createWeather({ seed: 1 }); for (let i = 0; i < 200; i++) night.step(0.25, { tod: 'night', wx: 'rain' }); let nb = 0; for (let i = 0; i < 400; i++) nb = Math.max(nb, night.step(0.25, { tod: 'night', wx: 'clear' }).rainbow); assert.equal(nb, 0);
});
test('thunder rumbles now and then in a heavy evening rain, never in clear weather or by day', () => {
  const W = createWeather({ seed: 5 }); let n = 0; for (let i = 0; i < 2400; i++) if (W.step(0.25, { tod: 'night', wx: 'rain' }).thunder) n++; assert.ok(n >= 6 && n <= 25, 'thunders ' + n);
  const D = createWeather({ seed: 5 }); let d = 0; for (let i = 0; i < 2400; i++) if (D.step(0.25, { tod: 'day', wx: 'rain' }).thunder) d++; assert.equal(d, 0);
  const C = createWeather({ seed: 5 }); let c = 0; for (let i = 0; i < 2400; i++) if (C.step(0.25, { tod: 'night', wx: 'clear' }).thunder) c++; assert.equal(c, 0);
});
test('automatic time passes: a whole day in about seven minutes, each chapter starts at its own hour', () => {
  const W = createWeather(); W.reset('rooftop'); const names = new Set(); for (let t = 0; t < CYCLE; t += 1) names.add(todName(W.step(1, { tod: 'auto', wx: 'clear' }).p)); assert.deepEqual([...names].sort(), ['dawn', 'day', 'dusk', 'night']);
  for (const k of Object.keys(START)) assert.ok(START[k] >= 0 && START[k] < 1 && MOODS[k], k);
  W.reset('garden'); assert.equal(todName(W.step(0, { tod: 'auto', wx: 'clear' }).p), 'dusk');
});
test('indoors: the undercroft has no weather and no tint, the cafe is dry but hears the rain', () => {
  assert.deepEqual(INDOOR, { undercroft: 'none', cafe: 'muffled', bakery: 'muffled', library: 'muffled' });
  const W = createWeather({ seed: 2 }); for (let i = 0; i < 200; i++) W.step(0.25, { tod: 'night', wx: 'rain' }, null);
  const u = W.step(0.25, { tod: 'night', wx: 'rain' }, 'none'); assert.equal(u.rain, 0); assert.equal(u.heard, 0); assert.deepEqual(u.grade.tint, [1, 1, 1]); assert.equal(u.rainbow, 0);
  const c = W.step(0.25, { tod: 'night', wx: 'rain' }, 'muffled'); assert.equal(c.rain, 0); assert.ok(c.heard > 0.5); assert.ok(c.grade.night > 0.5);
});
test('the settings names exist in both languages', () => {
  for (const l of ['en', 'it']) { const S = STRINGS[l]; for (const k of ['set.tod', 'set.wx', ...TODS.map((x) => 'tod.' + x), ...WEATHERS.map((x) => 'wx.' + x), 'cap.rain', 'cap.thunder']) assert.ok(S[k], l + ' ' + k); }
});
