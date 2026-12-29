import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_ID,
  DAY,
  DAY_MS,
  DEFAULT_END_OFFSET_MS,
  END_PRESETS,
  FUN_IDS,
  MONTH,
  PLANETS,
  START_PRESETS,
  STATE_KEY,
  UNITS,
  UNIT_KEYS,
  WEEK,
  YEAR,
  applyEndPreset,
  applyStartPreset,
  breakdownRows,
  decimalsFor,
  defaultState,
  diffSeconds,
  floorMinute,
  formatAdaptive,
  formatInput,
  formatNumber,
  funRows,
  isSingular,
  nextNewYear,
  parseInput,
  parseStoredState,
  planetYears,
  serializeState,
  splitTime,
  unitValue
} from '../js/time-logic.js';

const D = (y, m, d, h = 0, mi = 0, s = 0, ms = 0) => new Date(y, m - 1, d, h, mi, s, ms);

test('costanti e unità: durate medie coerenti', () => {
  assert.equal(APP_ID, 'seconds-distance');
  assert.equal(STATE_KEY, 'pf.seconds-distance.state');
  assert.equal(DAY, 86400);
  assert.equal(WEEK, 604800);
  assert.equal(MONTH, 2629746);
  assert.equal(YEAR, 31556952);
  assert.equal(DAY_MS, 86400000);
  assert.deepEqual(UNIT_KEYS, ['seconds', 'minutes', 'hours', 'days', 'weeks']);
  assert.equal(UNITS.days, DAY);
  assert.ok(START_PRESETS.includes('-10y'));
  assert.ok(END_PRESETS.includes('ny'));
  assert.equal(PLANETS.length, 9);
  assert.equal(FUN_IDS.length, 5);
});

test('datetime-local: formatInput, parseInput e floorMinute', () => {
  const date = D(2026, 12, 29, 9, 5, 30, 900);
  assert.equal(formatInput(date), '2026-12-29T09:05');
  const parsed = parseInput('2026-12-29T09:05');
  assert.equal(parsed.getTime(), D(2026, 12, 29, 9, 5).getTime());
  const withSeconds = parseInput('2026-12-29T09:05:30');
  assert.equal(withSeconds.getSeconds(), 30);
  assert.equal(parseInput(formatInput(date)).getTime(), D(2026, 12, 29, 9, 5).getTime());

  for (const bad of ['', 'not-a-date', '2026-02-31T10:00', '2026-13-01T10:00', '2026-12-29T24:00', '2026-12-29T09:60', '2026-12-29T9:05', '2026-00-10T10:00']) {
    assert.equal(parseInput(bad), null, bad);
  }
  assert.equal(formatInput('invalid'), '');
  assert.equal(floorMinute(date).getTime(), D(2026, 12, 29, 9, 5).getTime());
  assert.equal(floorMinute(date).getMilliseconds(), 0);
  assert.equal(floorMinute('nope'), null);
});

test('diffSeconds: positivo, negativo, zero e date invalide', () => {
  assert.equal(diffSeconds(D(2026, 12, 29, 9), D(2026, 12, 29, 10, 30)), 5400);
  assert.equal(diffSeconds(D(2026, 12, 29, 10), D(2026, 12, 29, 9)), -3600);
  assert.equal(diffSeconds(D(2026, 12, 29, 9), D(2026, 12, 29, 9)), 0);
  assert.equal(diffSeconds(D(2026, 12, 31, 23, 59), D(2027, 1, 1, 0, 1)), 120);
  assert.equal(diffSeconds(null, D(2026, 12, 29, 9)), null);
  assert.equal(diffSeconds(D(2026, 12, 29, 9), 'bad'), null);
});

test('preset di inizio: ogni voce sottrae la durata giusta (non solo 1 ora)', () => {
  const now = D(2026, 12, 29, 9, 30, 45, 500);
  assert.equal(applyStartPreset(now, '-1h').getTime(), D(2026, 12, 29, 8, 30).getTime());
  assert.equal(applyStartPreset(now, '-1d').getTime(), D(2026, 12, 28, 9, 30).getTime());
  assert.equal(applyStartPreset(now, '-1w').getTime(), D(2026, 12, 22, 9, 30).getTime());
  assert.equal(applyStartPreset(now, '-1y').getTime(), D(2025, 12, 29, 9, 30).getTime());
  assert.equal(applyStartPreset(now, '-10y').getTime(), D(2016, 12, 29, 9, 30).getTime());
  assert.equal(applyStartPreset(now, 'nope'), null);
  assert.equal(applyStartPreset('invalid', '-1h'), null);

  // Regressione del vecchio bug parseInt: durate distinte e plausibili.
  const hours = (key) => (now.getTime() - applyStartPreset(now, key).getTime()) / 3600000;
  assert.ok(Math.abs(hours('-1h') - 1) < 0.02);
  assert.ok(Math.abs(hours('-1d') - 24) < 0.02);
  assert.ok(Math.abs(hours('-1w') - 168) < 0.02);
  assert.ok(Math.abs(hours('-1y') - 8760) < 10);
  assert.ok(hours('-10y') > 80000);

  const monthEnd = D(2026, 3, 31, 10, 15);
  assert.equal(applyStartPreset(monthEnd, '-1d').getTime(), D(2026, 3, 30, 10, 15).getTime());
});

test('preset di fine: secondi, minuti, ore, giorni, settimane e Capodanno', () => {
  const base = D(2026, 12, 29, 9, 30, 0);
  assert.equal(applyEndPreset(base, '10').getTime(), D(2026, 12, 29, 9, 30, 10).getTime());
  assert.equal(applyEndPreset(base, '60').getTime(), D(2026, 12, 29, 9, 31).getTime());
  assert.equal(applyEndPreset(base, '3600').getTime(), D(2026, 12, 29, 10, 30).getTime());
  assert.equal(applyEndPreset(base, '86400').getTime(), D(2026, 12, 30, 9, 30).getTime());
  assert.equal(applyEndPreset(base, '604800').getTime(), D(2027, 1, 5, 9, 30).getTime());
  assert.equal(applyEndPreset(base, 'ny').getTime(), D(2027, 1, 1).getTime());
  assert.equal(applyEndPreset(D(2026, 1, 1), 'ny').getTime(), D(2027, 1, 1).getTime());
  assert.equal(nextNewYear(D(2026, 12, 31, 23, 59, 59)).getTime(), D(2027, 1, 1).getTime());
  assert.equal(applyEndPreset(base, 'abc'), null);
  assert.equal(applyEndPreset(base, '-5'), null);
  assert.equal(applyEndPreset(base, '1.5'), null);
  assert.equal(applyEndPreset('bad', '10'), null);
  assert.equal(nextNewYear('bad'), null);
});

test('conversioni unità, decimali, formattazione locale e singolare/plurale', () => {
  assert.equal(unitValue(90, 'seconds'), 90);
  assert.equal(unitValue(90.9, 'seconds'), 90);
  assert.equal(unitValue(90, 'minutes'), 1.5);
  assert.equal(unitValue(90, 'hours'), 0.025);
  assert.equal(unitValue(3 * DAY, 'days'), 3);
  assert.equal(unitValue(WEEK, 'weeks'), 1);
  assert.equal(unitValue(-5, 'seconds'), 0);

  assert.equal(decimalsFor(0), 0);
  assert.equal(decimalsFor(1500), 0);
  assert.equal(decimalsFor(150), 1);
  assert.equal(decimalsFor(5), 2);
  assert.equal(decimalsFor(0.5), 3);
  assert.equal(decimalsFor(0.0005), 4);
  assert.equal(decimalsFor(0.00005), 6);

  assert.equal(formatNumber(1234.5, 'en-US', 2), '1,234.5');
  assert.equal(formatNumber(1234.5, 'it-IT', 2), '1.234,5');
  assert.equal(formatNumber(1234.5, 'en-US'), '1,235');
  assert.equal(formatNumber(NaN, 'en-US'), '\u2014');
  assert.equal(formatAdaptive(0.0000992, 'en-US'), '0.000099');
  assert.doesNotMatch(formatAdaptive(0.0000992, 'en-US'), /e/i);
  assert.equal(formatAdaptive(0.0000992, 'it-IT'), '0,000099');

  assert.equal(isSingular(1), true);
  assert.equal(isSingular(1.004), true);
  assert.equal(isSingular(0.999), false);
  assert.equal(isSingular(2), false);
  assert.equal(isSingular(0), false);
});

test('splitTime e breakdownRows: anni, mesi, giorni, ore, minuti, secondi', () => {
  assert.deepEqual(splitTime(0), { y: 0, mo: 0, d: 0, h: 0, m: 0, s: 0 });
  assert.deepEqual(splitTime(-50), { y: 0, mo: 0, d: 0, h: 0, m: 0, s: 0 });
  const total = YEAR + 2 * MONTH + 3 * DAY + 4 * 3600 + 5 * 60 + 6;
  assert.deepEqual(splitTime(total), { y: 1, mo: 2, d: 3, h: 4, m: 5, s: 6 });
  assert.deepEqual(splitTime(3661), { y: 0, mo: 0, d: 0, h: 1, m: 1, s: 1 });

  const rows = breakdownRows(total);
  assert.deepEqual(rows.map((row) => row.id), ['y', 'mo', 'd', 'h', 'm', 's']);
  assert.deepEqual(rows.map((row) => row.value), [1, 2, 3, 4, 5, 6]);
  for (const row of rows) assert.match(row.color, /^#[0-9a-f]{6}$/i);
});

test('pianeti e unità curiose: valori coerenti', () => {
  const planets = planetYears(365.256 * DAY);
  assert.equal(planets.length, PLANETS.length);
  assert.equal(planets.find((p) => p.id === 'earth').value, 1);
  assert.ok(planets.find((p) => p.id === 'mercury').value > 4);
  assert.ok(planets.find((p) => p.id === 'pluto').value < 0.01);
  assert.equal(planetYears(-10).every((p) => p.value === 0), true);
  assert.deepEqual(planetYears(0).map((p) => p.id), ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']);

  const fun = funRows(DAY);
  assert.deepEqual(fun.map((f) => f.id), FUN_IDS);
  const byId = Object.fromEntries(fun.map((f) => [f.id, f]));
  assert.equal(byId.sunrises.value, 1);
  assert.ok(Math.abs(byId.moons.value - 1 / 29.5306) < 1e-9);
  assert.equal(byId.heartbeats.value, DAY * 1.2);
  assert.equal(byId.breaths.value, DAY / 5);
  assert.equal(byId.light.value, DAY * 299792.458);
  assert.equal(byId.light.unit, 'km');
  assert.equal(byId.sunrises.unit, '');
  assert.equal(funRows(0).every((f) => f.value === 0), true);
});

test('stato: default, parsing tollerante, roundtrip e serializzazione', () => {
  const now = D(2026, 12, 29, 9, 30, 45, 200);
  const def = defaultState(now);
  assert.equal(def.unit, 'seconds');
  assert.equal(def.mode, 'live');
  assert.equal(def.startMs, null);
  assert.equal(def.endMs, D(2027, 1, 1, 9, 30).getTime());
  assert.equal(def.endMs - floorMinute(now).getTime(), DEFAULT_END_OFFSET_MS);

  assert.deepEqual(parseStoredState(null, now), def);
  assert.deepEqual(parseStoredState('{broken', now), def);
  assert.deepEqual(parseStoredState([], now), def);

  const range = {
    unit: 'weeks',
    mode: 'range',
    startMs: D(2026, 12, 29, 9).getTime(),
    endMs: D(2026, 12, 29, 10).getTime()
  };
  assert.deepEqual(parseStoredState(JSON.stringify(serializeState(range)), now), range);
  assert.deepEqual(parseStoredState(range, now), range);

  const live = parseStoredState({ unit: 'hours', mode: 'live', startMs: 123, endMs: D(2027, 1, 2, 10).getTime() }, now);
  assert.equal(live.unit, 'hours');
  assert.equal(live.mode, 'live');
  assert.equal(live.startMs, null);
  assert.equal(live.endMs, D(2027, 1, 2, 10).getTime());

  const badLive = parseStoredState({ unit: 'bogus', mode: 'live', endMs: 'nope' }, now);
  assert.equal(badLive.unit, 'seconds');
  assert.equal(badLive.endMs, def.endMs);
  assert.equal(parseStoredState({ mode: 'other', endMs: null }, now).mode, 'live');

  const partial = parseStoredState({ mode: 'range', startMs: 'bad', endMs: null }, now);
  assert.deepEqual(partial, { unit: 'seconds', mode: 'range', startMs: null, endMs: null });

  const serialized = serializeState({ unit: 'nope', mode: 'range', startMs: null, endMs: 5 });
  assert.deepEqual(serialized, { app: APP_ID, version: 1, unit: 'seconds', mode: 'range', startMs: null, endMs: 5 });
  assert.equal(serializeState({ mode: 'live', startMs: 123, endMs: 456 }).startMs, null);
  assert.equal(serializeState({ endMs: Infinity }).endMs, null);
  assert.deepEqual(serializeState(null), { app: APP_ID, version: 1, unit: 'seconds', mode: 'live', startMs: null, endMs: null });
});
