import test from 'node:test';
import assert from 'node:assert/strict';
import { SEASONS, SEASON_SETTINGS, LOOKS, seasonOf, resolveSeason, festive, seasonGrade } from '../js/season.js';
import { createParticles, seasonal, stepParticles } from '../js/particles.js';
import { STRINGS } from '../js/strings.js';

test('seasons follow the months and the setting can pick or switch them off', () => {
  const m = (n, d = 10) => new Date(2026, n, d);
  assert.deepEqual([2, 4, 5, 7, 8, 10, 11, 0, 1].map((n) => seasonOf(m(n))), ['spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter', 'winter']);
  assert.equal(resolveSeason('auto', m(9)), 'autumn'); assert.equal(resolveSeason('winter', m(5)), 'winter'); assert.equal(resolveSeason('off', m(5)), null); assert.equal(resolveSeason('banana', m(0)), 'winter');
  assert.deepEqual(SEASON_SETTINGS, ['auto', 'off', 'spring', 'summer', 'autumn', 'winter']);
  assert.ok(festive(new Date(2026, 11, 25)) && festive(new Date(2027, 0, 3)) && !festive(new Date(2026, 11, 10)) && !festive(new Date(2026, 6, 1)));
});
test('the grade gets a gentle tint outdoors and none indoors or without a season, and is never mutated', () => {
  const g = Object.freeze({ tint: Object.freeze([1, 1, 1]), night: 0 });
  assert.equal(seasonGrade(g, null), g); assert.equal(seasonGrade(g, 'winter', 'muffled'), g); assert.equal(seasonGrade(null, 'winter'), null);
  for (const s of SEASONS) { const o = seasonGrade(g, s); assert.deepEqual(o.tint, LOOKS[s].tint); for (const v of o.tint) assert.ok(v > 0.8 && v < 1.12, s + ' stays gentle'); }
  const dim = { tint: [0.4, 0.5, 0.9], night: 1 }; assert.ok(Math.abs(seasonGrade(dim, 'autumn').tint[0] - 0.4 * LOOKS.autumn.tint[0]) < 1e-9);
});
test('every season has a look, names in both languages, and its particles stay near Pip and fall or drift', () => {
  for (const s of [...SEASON_SETTINGS, 'set.season']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][s === 'set.season' ? s : 'season.' + s], `${l} ${s}`);
  for (const s of SEASONS) {
    const ps = createParticles(400, 3); for (let i = 0; i < 240; i++) { seasonal(ps, LOOKS[s].kind, 5, 0, -2, 1 / 30, 1); stepParticles(ps, 1 / 30); }
    assert.ok(ps.list.length > 5, s + ' has particles'); for (const p of ps.list) { assert.ok(Math.hypot(p.x - 5, p.z + 2) < 14 && p.y > -1 && p.y < 7, s); assert.ok(p.life >= 1); }
  }
  const fall = createParticles(50, 1); seasonal(fall, 'snow', 0, 0, 0, 1, 1); stepParticles(fall, 0.5); assert.ok(fall.list.every((p) => p.vy < 0), 'snow falls');
  const sp = createParticles(400, 1); for (let i = 0; i < 400; i++) seasonal(sp, 'snow', 0, 0, 0, 0.1, 1, true); assert.ok(sp.list.some((p) => p.color[0] === 1 && p.color[2] < 0.6), 'festive gold sparkles');
  const none = createParticles(10, 1); seasonal(none, 'nonsense', 0, 0, 0, 5, 1); assert.equal(none.list.length, 0);
});
