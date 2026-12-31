import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACT_IDS,
  DB,
  POP_RANK,
  USA,
  blend,
  cohortProfile,
  counts,
  dominant,
  hourlySeries,
  metrics,
  normalize,
  stateDensity,
  stateLocalDate,
  stateProfile,
  timezoneLabel,
  topActivities
} from '../js/model.js';
import { ACTIVITIES, EVENTS, STATES, TIMEZONES } from '../js/config.js';
import { mixColor } from '../js/geo.js';

test('model: 51 states/regions with coherent data', () => {
  assert.equal(STATES.length, 51);
  assert.equal(Object.keys(DB).length, 51);
  assert.ok(USA.pop > 300e6);
  assert.ok(USA.gdpB > 20_000);
  assert.ok(USA.density > 0);
  assert.equal(ACT_IDS.length, ACTIVITIES.length);
  assert.equal(ACT_IDS.length, 13);
  for (const s of STATES) {
    assert.ok(s[2] > 500_000, `${s[0]} population`);
    assert.ok(s[7] > 0 && s[9] > 0, `${s[0]} gdp/area`);
    assert.ok(TIMEZONES[s[0]] !== undefined, `${s[0]} timezone`);
  }
});

test('model: activity mix always sums to 100', () => {
  for (const date of [new Date(2026, 0, 15, 3), new Date(2026, 0, 15, 12), new Date(2026, 0, 17, 22)]) {
    for (const name of [null, 'California', 'New York', 'Texas']) {
      const p = stateProfile(name, date);
      const sum = Object.values(p.mix).reduce((a, b) => a + b, 0);
      assert.equal(sum, 100, `${name} ${date.toISOString()}`);
    }
  }
  assert.equal(normalize({ home: 0, sleep: 0 }).home, 100);
  assert.equal(normalize({ work: -5, home: 3 }).work, 0);
  assert.deepEqual(Object.keys(blend([normalize({ work: 100 }), normalize({ home: 100 })], [0.5, 0.5])).sort(), [...ACT_IDS].sort());
});

test('model: night is sleep dominated, noon is work dominated', () => {
  const night = stateProfile('New York', new Date(2026, 0, 15, 3));
  const noon = stateProfile('New York', new Date(2026, 0, 15, 12));
  assert.equal(dominant(night.mix), 'sleep');
  assert.equal(dominant(noon.mix), 'work');
});

test('model: weekend reduces work and holiday boosts leisure', () => {
  const weekday = stateProfile('Texas', new Date(2026, 0, 14, 12));
  const weekend = stateProfile('Texas', new Date(2026, 0, 18, 12));
  assert.ok(weekend.mix.work < weekday.mix.work);
  const normal = stateProfile('Florida', new Date(2026, 0, 15, 12), 'none');
  const holiday = stateProfile('Florida', new Date(2026, 0, 15, 12), 'holiday');
  assert.ok(holiday.mix.work < normal.mix.work);
  assert.ok(holiday.mix.leisure > normal.mix.leisure);
  const snow = stateProfile('Florida', new Date(2026, 0, 15, 12), 'snow');
  assert.ok(snow.mix.school < normal.mix.school);
});

test('model: lunch break shifts adults toward eating, events are all handled', () => {
  const lunch = cohortProfile('adult', 12, 3, 'none');
  const morning = cohortProfile('adult', 9, 3, 'none');
  assert.ok(lunch.eating > morning.eating);
  for (const ev of EVENTS) {
    const p = cohortProfile('adult', 15, 2, ev.id);
    assert.equal(Object.values(p).reduce((a, b) => a + b, 0), 100, ev.id);
  }
  assert.equal(cohortProfile('unknown', 15, 2).work > 0, true);
});

test('model: counts scale with population and dominant picks the max', () => {
  assert.equal(counts({ home: 50, sleep: 50, work: 0 }, 1000).home, 500);
  assert.equal(dominant({ home: 10, work: 60, sleep: 30 }), 'work');
  assert.equal(dominant({}), 'sleep');
});

test('model: metrics are bounded 0..100', () => {
  const m = metrics({ work: 90, sleep: 0, leisure: 0, travel: 0, home: 10 });
  for (const k of ['happiness', 'traffic', 'energy', 'productivity', 'sleepDebt']) {
    assert.ok(k in m, k);
    assert.ok(m[k] >= 0 && m[k] <= 100, k);
  }
});

test('model: hourly series has 24 entries with iso timestamps', () => {
  const start = new Date(2026, 0, 15, 0, 0, 0);
  const s = hourlySeries('Ohio', start, 'none', 24);
  assert.equal(s.length, 24);
  assert.ok(s.every((x) => x.dominant && x.metrics && typeof x.iso === 'string' && Number.isFinite(x.hour)));
  assert.equal(s[0].iso, start.toISOString());
  assert.equal(s[23].iso, new Date(start.getTime() + 23 * 3600000).toISOString());
  for (const entry of s) assert.equal(Object.values(entry.mix).reduce((a, b) => a + b, 0), 100);
});

test('model: population ranking is descending', () => {
  assert.equal(POP_RANK[0], 'California');
  for (let i = 1; i < POP_RANK.length; i += 1) {
    assert.ok(DB[POP_RANK[i - 1]].pop >= DB[POP_RANK[i]].pop);
  }
});

test('model: density, timezone labels, local date and top activities helpers', () => {
  assert.ok(stateDensity('New Jersey') > stateDensity('Alaska'));
  assert.ok(Math.abs(stateDensity(null) - USA.density) < 1e-9);
  assert.equal(timezoneLabel('New York'), 'ET');
  assert.equal(timezoneLabel('Texas'), 'CT');
  assert.equal(timezoneLabel('Colorado'), 'MT');
  assert.equal(timezoneLabel('California'), 'PT');
  assert.equal(timezoneLabel('Alaska'), 'AKT');
  assert.equal(timezoneLabel('Hawaii'), 'HST');
  assert.equal(timezoneLabel(null), 'ET');
  const base = new Date('2026-01-15T12:00:00Z');
  assert.equal(stateLocalDate('California', base).getTime(), base.getTime() - 3 * 3600000);
  assert.equal(stateLocalDate(null, base).getTime(), base.getTime());
  const top = topActivities({ sleep: 20, work: 50, home: 30 }, 2);
  assert.deepEqual(top, [{ id: 'work', value: 50 }, { id: 'home', value: 30 }]);
});

test('model: mixColor blends toward the dominant activity colour', () => {
  const high = mixColor({ work: 60, home: 40 }, '#1b2844');
  const low = mixColor({ work: 10, sleep: 90 }, '#1b2844');
  assert.match(high, /^#[0-9a-f]{6}$/);
  assert.match(low, /^#[0-9a-f]{6}$/);
  assert.notEqual(high, low);
  assert.equal(mixColor({}, '#123456'), mixColor({}, '#123456'));
  const workColor = mixColor({ work: 90 }, '#000000');
  assert.ok(parseInt(workColor.slice(1, 3), 16) > 150, 'red channel high for amber work');
});
