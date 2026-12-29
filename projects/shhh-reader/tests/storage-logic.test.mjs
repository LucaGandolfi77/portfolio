import test from 'node:test';
import assert from 'node:assert/strict';
import StorageModule from '../js/storage-logic.js';

const St = StorageModule.default || StorageModule;
const day = (d, h = 12) => new Date(2026, 11, d, h, 0, 0);

test('sanitizeSettings clamps ranges and validates enumerations', () => {
  const s = St.sanitizeSettings({ mode: 'fade', threshold: 99, hysteresis: 0, gracePeriod: 99, floor: 5, ceiling: -99, micChoice: 'granted', sound: false });
  assert.equal(s.mode, 'fade');
  assert.equal(s.threshold, -5);
  assert.equal(s.hysteresis, 1);
  assert.equal(s.gracePeriod, 5);
  assert.equal(s.floor, -10);
  assert.equal(s.ceiling, 0);
  assert.ok(s.ceiling > s.floor + 4);
  assert.equal(s.micChoice, 'granted');
  assert.equal(s.sound, false);

  const bad = St.sanitizeSettings({ mode: 'other', micChoice: 'maybe', sound: 'yes' });
  assert.deepEqual(bad, St.DEFAULT_SETTINGS);
  assert.deepEqual(St.sanitizeSettings(null), St.DEFAULT_SETTINGS);
});

test('sanitizeStats resets today on a new day and keeps history', () => {
  const raw = { today: 125, total: 500, streak: 4, bestStreak: 6, pages: 12, focusMinutes: 30, day: '2026-12-28', lastGoalDay: '2026-12-28', history: { '2026-12-28': 125, '2026-12-27': 300 } };
  const sameDay = St.sanitizeStats(raw, day(28));
  assert.equal(sameDay.today, 125);
  const newDay = St.sanitizeStats(raw, day(29));
  assert.equal(newDay.today, 0);
  assert.equal(newDay.total, 500);
  assert.equal(newDay.pages, 12);
  assert.equal(newDay.focusMinutes, 30);
  assert.equal(newDay.history['2026-12-28'], 125);
  assert.equal(newDay.day, '2026-12-29');

  raw.day = '2026-12-28';
  const kept = St.sanitizeStats(raw, day(28));
  assert.equal(kept.today, 125);
  assert.equal(kept.history['2026-12-28'], 125);
  assert.equal(kept.bestStreak, 6);

  const empty = St.sanitizeStats(null, day(29));
  assert.equal(empty.day, '2026-12-29');
  assert.equal(empty.total, 0);
});

test('migrateLegacy maps old shhh_* data and drops legacy counters when stale', () => {
  const legacy = {
    mode: 'fade',
    micChoice: 'skipped',
    settings: { threshold: -18, floor: -38, ceiling: -14, hysteresis: 4, gracePeriod: 2 },
    stats: { total: 420, today: 61, pages: 9, streak: 3, day: '2026-12-29' },
    lastSuccessDay: '2026-12-28'
  };
  const migrated = St.migrateLegacy(legacy, day(29));
  assert.equal(migrated.settings.mode, 'fade');
  assert.equal(migrated.settings.micChoice, 'skipped');
  assert.equal(migrated.settings.threshold, -18);
  assert.equal(migrated.stats.total, 420);
  assert.equal(migrated.stats.today, 61);
  assert.equal(migrated.stats.pages, 9);
  assert.equal(migrated.stats.streak, 3);
  assert.equal(migrated.stats.bestStreak, 3);
  assert.equal(migrated.stats.lastGoalDay, '2026-12-28');
  assert.equal(migrated.stats.history['2026-12-29'], 61);

  const stale = St.migrateLegacy({ stats: { total: 100, today: 40, day: '2026-12-27' } }, day(29));
  assert.equal(stale.stats.today, 0);
  assert.equal(stale.stats.total, 100);
});

test('addQuiet accumules seconds and awards the daily 300s goal streak', () => {
  let stats = St.emptyStats(day(28));
  stats = St.addQuiet(stats, 120, day(28));
  assert.equal(stats.today, 120);
  assert.equal(stats.total, 120);
  assert.equal(stats.streak, 0);
  assert.equal(stats.lastGoalDay, null);

  stats = St.addQuiet(stats, 200, day(28));
  assert.equal(stats.today, 320);
  assert.equal(stats.streak, 1);
  assert.equal(stats.bestStreak, 1);
  assert.equal(stats.lastGoalDay, '2026-12-28');
  assert.equal(stats.history['2026-12-28'], 320);

  // Same day more quiet does not increment the streak twice
  stats = St.addQuiet(stats, 100, day(28));
  assert.equal(stats.streak, 1);

  // Next day goal extends the streak
  stats = St.addQuiet(stats, 300, day(29));
  assert.equal(stats.today, 300);
  assert.equal(stats.streak, 2);
  assert.equal(stats.bestStreak, 2);
  assert.equal(stats.total, 720);

  // Gap day resets the streak to 1
  stats = St.addQuiet(stats, 300, day(31));
  assert.equal(stats.streak, 1);
  assert.equal(stats.bestStreak, 2);

  // Non-positive or invalid amounts are ignored
  const before = JSON.stringify(stats);
  assert.equal(JSON.stringify(St.addQuiet(stats, 0, day(31))), before);
  assert.equal(JSON.stringify(St.addQuiet(stats, -5, day(31))), before);
});

test('pages, focus, reset and week series', () => {
  let stats = St.emptyStats(day(29));
  stats = St.addPage(stats, day(29));
  stats = St.addPage(stats, day(29), 2);
  assert.equal(stats.pages, 3);
  stats = St.addFocus(stats, 25, day(29));
  assert.equal(stats.focusMinutes, 25);
  stats = St.addQuiet(stats, 300, day(28));
  stats = St.addQuiet(stats, 60, day(29));
  const series = St.weekSeries(stats, day(29));
  assert.equal(series.length, 7);
  assert.equal(series[6].key, '2026-12-29');
  assert.equal(series[6].seconds, 60);
  assert.equal(series[6].goal, false);
  assert.equal(series[5].key, '2026-12-28');
  assert.equal(series[5].seconds, 300);
  assert.equal(series[5].goal, true);
  assert.equal(series[0].seconds, 0);
  assert.ok(St.goalProgress(stats, day(29)) > 0 && St.goalProgress(stats, day(29)) < 1);
  assert.equal(St.goalProgress({ ...stats, today: 900 }, day(29)), 1);

  const reset = St.resetStats(day(29));
  assert.equal(reset.total, 0);
  assert.equal(reset.today, 0);
  assert.equal(reset.pages, 0);
  assert.equal(reset.streak, 0);
  assert.equal(reset.day, '2026-12-29');
});

test('format helpers render clocks and compact durations', () => {
  assert.equal(St.formatClock(0), '00:00');
  assert.equal(St.formatClock(65), '01:05');
  assert.equal(St.formatClock(3661), '1:01:01');
  assert.equal(St.formatCompact(0), '0s');
  assert.equal(St.formatCompact(59), '59s');
  assert.equal(St.formatCompact(65), '1m 05s');
  assert.equal(St.formatCompact(3720), '1h 02m');
});
