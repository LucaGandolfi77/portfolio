import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dayIndexFor,
  dailyConfig,
  dailySeed,
  isPreviousDay,
  isValidDateKey,
  localDateKey
} from '../src/engine/daily.ts';
import { DAILY_FINISH_DIST } from '../src/engine/terrain.ts';

test('localDateKey formats local dates as YYYY-MM-DD', () => {
  assert.equal(localDateKey(new Date(2026, 11, 19, 23, 59)), '2026-12-19');
  assert.equal(localDateKey(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
  assert.equal(localDateKey(new Date(2027, 1, 28, 12, 0)), '2027-02-28');
});

test('isValidDateKey rejects malformed and impossible dates', () => {
  assert.equal(isValidDateKey('2026-12-19'), true);
  assert.equal(isValidDateKey('2024-02-29'), true);
  assert.equal(isValidDateKey('2026-02-29'), false);
  assert.equal(isValidDateKey('2026-13-01'), false);
  assert.equal(isValidDateKey('2026-1-1'), false);
  assert.equal(isValidDateKey(''), false);
  assert.equal(isValidDateKey(20261219), false);
});

test('isPreviousDay spans month and year boundaries', () => {
  assert.equal(isPreviousDay('2026-12-18', '2026-12-19'), true);
  assert.equal(isPreviousDay('2026-12-31', '2027-01-01'), true);
  assert.equal(isPreviousDay('2024-02-28', '2024-02-29'), true);
  assert.equal(isPreviousDay('2026-12-19', '2026-12-19'), false);
  assert.equal(isPreviousDay('2026-12-19', '2026-12-21'), false);
  assert.equal(isPreviousDay('2026-12-19', '2026-12-18'), false);
  assert.equal(isPreviousDay('', '2026-12-19'), false);
  assert.equal(isPreviousDay('bad', '2026-12-19'), false);
});

test('dayIndexFor advances by exactly one per calendar day', () => {
  assert.equal(dayIndexFor('2026-12-20') - dayIndexFor('2026-12-19'), 1);
  assert.equal(dayIndexFor('2027-01-01') - dayIndexFor('2026-12-31'), 1);
  assert.equal(dayIndexFor('2026-03-01') - dayIndexFor('2026-02-28'), 1);
  assert.equal(dayIndexFor('not-a-date'), 0);
});

test('dailySeed is deterministic, non-zero and changes with the date', () => {
  const a = dailySeed('2026-12-19');
  const b = dailySeed('2026-12-19');
  const c = dailySeed('2026-12-20');
  assert.equal(a, b);
  assert.notEqual(a, 0);
  assert.notEqual(a, c);
  assert.ok(Number.isInteger(a) && a > 0 && a < 1_000_000);
  assert.notEqual(dailySeed('2026-12-19'), dailySeed('2026-12-21'));
});

test('dailyConfig is deterministic and rotates the lighting theme every day', () => {
  const cfg = dailyConfig('2026-12-19');
  assert.deepEqual(cfg, dailyConfig('2026-12-19'));
  assert.equal(cfg.dateKey, '2026-12-19');
  assert.equal(cfg.finishDist, DAILY_FINISH_DIST);
  assert.equal(cfg.finishDist, 1500);
  assert.equal(cfg.themeKey, `daily.theme.${cfg.lighting}`);
  assert.ok(['noon', 'sunset', 'night'].includes(cfg.lighting));

  const themes = ['2026-12-18', '2026-12-19', '2026-12-20'].map((key) => dailyConfig(key).lighting);
  assert.equal(new Set(themes).size, 3, 'three consecutive days use three different themes');
  // A week later the same weekday theme comes back (7 % 3 === 1, so compare 3 days later)
  assert.equal(dailyConfig('2026-12-19').lighting, dailyConfig('2026-12-22').lighting);
  assert.notEqual(dailyConfig('2026-12-19').seed, dailyConfig('2026-12-22').seed);
});
