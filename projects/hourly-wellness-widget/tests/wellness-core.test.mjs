import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BREAK_SECONDS,
  TOTAL_CYCLES,
  breathingSnapshot,
  orbScale,
  nextReminder,
  countdownParts,
  dayKey,
  dateFromDayKey,
  addDays,
  normalizeSettings,
  normalizeStats,
  emptyStats,
  computeStreak,
  todayBreaks,
  recordBreak,
  weekDays,
  weeklyActiveDays,
  weeklyBreaks,
  totalMinutes
} from '../js/wellness-core.js';
import { STR } from '../js/i18n.js';

const local = (y, m, d, h = 0, mi = 0, s = 0) => new Date(y, m - 1, d, h, mi, s, 0);
const hhmm = (date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

test('respiro: 60s = 6 cicli da 10s (4s inspira + 6s espira)', () => {
  assert.equal(BREAK_SECONDS, 60);
  assert.equal(TOTAL_CYCLES, 6);

  const start = breathingSnapshot(0);
  assert.equal(start.phase, 'inhale');
  assert.equal(start.phaseRemainingSeconds, 4);
  assert.equal(start.remainingSeconds, 60);
  assert.equal(start.cycleIndex, 0);
  assert.equal(start.done, false);

  const endInhale = breathingSnapshot(3999);
  assert.equal(endInhale.phase, 'inhale');
  assert.equal(endInhale.phaseRemainingSeconds, 1);

  const startExhale = breathingSnapshot(4000);
  assert.equal(startExhale.phase, 'exhale');
  assert.equal(startExhale.phaseRemainingSeconds, 6);
  assert.equal(startExhale.phaseElapsedMs, 0);

  const lateExhale = breathingSnapshot(9999);
  assert.equal(lateExhale.phase, 'exhale');
  assert.equal(lateExhale.phaseRemainingSeconds, 1);

  const secondCycle = breathingSnapshot(10000);
  assert.equal(secondCycle.phase, 'inhale');
  assert.equal(secondCycle.cycleIndex, 1);
  assert.equal(secondCycle.remainingSeconds, 50);

  const lastSecond = breathingSnapshot(59001);
  assert.equal(lastSecond.remainingSeconds, 1);
  assert.equal(lastSecond.phase, 'exhale');

  const done = breathingSnapshot(60000);
  assert.equal(done.done, true);
  assert.equal(done.phase, 'done');
  assert.equal(done.remainingSeconds, 0);
  assert.equal(done.progress, 1);

  const clamped = breathingSnapshot(999999);
  assert.equal(clamped.elapsedMs, 60000);
  assert.equal(clamped.done, true);
  assert.equal(breathingSnapshot(-50).elapsedMs, 0);
});

test('orb: scala tra inspira ed espira senza salti', () => {
  assert.ok(orbScale(breathingSnapshot(0)) < orbScale(breathingSnapshot(2000)));
  assert.ok(orbScale(breathingSnapshot(3999)) >= orbScale(breathingSnapshot(4000)) - 0.002);
  assert.ok(orbScale(breathingSnapshot(7000)) < orbScale(breathingSnapshot(4000)));
  assert.ok(orbScale(breathingSnapshot(3950)) > orbScale(breathingSnapshot(5000)));
  assert.equal(orbScale(breathingSnapshot(60000)), 0.96);
  for (let ms = 0; ms <= 60000; ms += 250) {
    const scale = orbScale(breathingSnapshot(ms));
    assert.ok(scale >= 0.9 && scale <= 1.16, `scala fuori range a ${ms}ms: ${scale}`);
  }
});

test('promemoria: slot allineati all’orologio per 1h, 2h, 3h e off', () => {
  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 10, 0, 0), '1h')), '11:00');
  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 10, 0, 1), '1h')), '11:00');
  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 10, 59, 59), '1h')), '11:00');
  assert.equal(nextReminder(local(2026, 12, 28, 23, 30), '1h').getDate(), 29);

  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 10, 15), '2h')), '12:00');
  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 11, 0), '2h')), '12:00');
  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 12, 0, 0), '2h')), '14:00');
  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 21, 30), '2h')), '22:00');

  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 10, 15), '3h')), '12:00');
  assert.equal(hhmm(nextReminder(local(2026, 12, 28, 12, 0, 0), '3h')), '15:00');
  const midnight = nextReminder(local(2026, 12, 28, 22, 15), '3h');
  assert.equal(hhmm(midnight), '00:00');
  assert.equal(midnight.getDate(), 29);

  assert.equal(nextReminder(local(2026, 12, 28, 10, 15), 'off'), null);
  assert.equal(nextReminder(local(2026, 12, 28, 10, 15), 'boh').getHours(), 11);
});

test('countdown: formato esatto senza 60m 60s', () => {
  assert.deepEqual(countdownParts(3600000), { totalSeconds: 3600, minutes: 60, seconds: 0 });
  assert.deepEqual(countdownParts(3599000), { totalSeconds: 3599, minutes: 59, seconds: 59 });
  assert.deepEqual(countdownParts(61000), { totalSeconds: 61, minutes: 1, seconds: 1 });
  assert.deepEqual(countdownParts(0), { totalSeconds: 0, minutes: 0, seconds: 0 });
  assert.deepEqual(countdownParts(-500), { totalSeconds: 0, minutes: 0, seconds: 0 });

  const now = local(2026, 12, 28, 10, 0, 0);
  const ms = nextReminder(now, '1h').getTime() - now.getTime();
  assert.equal(countdownParts(ms).minutes, 60);
  const late = local(2026, 12, 28, 10, 0, 30);
  assert.equal(countdownParts(nextReminder(late, '1h').getTime() - late.getTime()).totalSeconds, 3570);
});

test('giorni locali: niente slittamenti UTC a tarda sera', () => {
  assert.equal(dayKey(local(2026, 12, 28, 23, 59, 59)), '2026-12-28');
  assert.equal(dayKey(local(2026, 12, 28, 0, 0, 1)), '2026-12-28');
  assert.equal(dayKey(local(2026, 1, 2, 3, 4, 5)), '2026-01-02');
  assert.equal(dayKey(dateFromDayKey('2026-03-01')), '2026-03-01');
  assert.equal(dayKey(addDays(local(2026, 12, 31, 23, 30), 1)), '2027-01-01');
  assert.equal(dateFromDayKey('non-data'), null);
});

test('serie: giorni locali consecutivi, oggi facoltativo fino a mezzanotte', () => {
  const today = local(2026, 12, 28, 18, 0);
  const k = (d) => dayKey(d);
  assert.equal(computeStreak({}, today), 0);
  assert.equal(computeStreak({ [k(today)]: 1 }, today), 1);
  assert.equal(computeStreak({ [k(today)]: 2, [k(addDays(today, -1))]: 1 }, today), 2);
  assert.equal(computeStreak({ [k(addDays(today, -1))]: 1, [k(addDays(today, -2))]: 3 }, today), 2);
  assert.equal(computeStreak({ [k(addDays(today, -2))]: 1 }, today), 0);
  assert.equal(computeStreak({ [k(addDays(today, -3))]: 1, [k(today)]: 1 }, today), 1);
  assert.equal(computeStreak({ [k(today)]: 1, [k(addDays(today, -1))]: 1, [k(addDays(today, -2))]: 1 }, today), 3);
});

test('registrazione pausa: log giornaliero, totale, ultima pausa e minuti', () => {
  const now = local(2026, 12, 28, 10, 30);
  let stats = emptyStats();
  stats = recordBreak(stats, now);
  assert.equal(stats.totalBreaks, 1);
  assert.equal(stats.lastBreak, now.toISOString());
  assert.equal(stats.log[dayKey(now)], 1);
  assert.equal(computeStreak(stats.log, now), 1);
  assert.equal(todayBreaks(stats.log, now), 1);

  stats = recordBreak(stats, local(2026, 12, 28, 15, 10));
  assert.equal(stats.totalBreaks, 2);
  assert.equal(stats.log[dayKey(now)], 2);
  assert.equal(computeStreak(stats.log, now), 1);

  stats = recordBreak(stats, local(2026, 12, 29, 9, 0));
  assert.equal(computeStreak(stats.log, local(2026, 12, 29, 9, 0)), 2);
  assert.equal(totalMinutes(stats), 3);
});

test('settimana: ultimi 7 giorni reali, più vecchio → oggi', () => {
  const now = local(2026, 12, 28, 12, 0);
  const log = {
    [dayKey(now)]: 2,
    [dayKey(addDays(now, -1))]: 1,
    [dayKey(addDays(now, -3))]: 4,
    [dayKey(addDays(now, -7))]: 9
  };
  const days = weekDays(log, now);
  assert.equal(days.length, 7);
  assert.equal(days[0].key, dayKey(addDays(now, -6)));
  assert.equal(days[6].key, dayKey(now));
  assert.equal(days[6].isToday, true);
  assert.equal(days[6].count, 2);
  assert.equal(days[5].count, 1);
  assert.equal(days[4].count, 0);
  assert.equal(days[3].count, 4);
  assert.equal(weeklyActiveDays(days), 3);
  assert.equal(weeklyBreaks(days), 7);
});

test('migrazione statistiche v0.1 e dati corrotti', () => {
  assert.deepEqual(normalizeStats(null), emptyStats());
  assert.deepEqual(normalizeStats({ log: {}, totalBreaks: 0, lastBreak: null }), emptyStats());

  const legacy = normalizeStats({ streak: 3, totalBreaks: 10, lastBreak: '2026-12-27', minutesSaved: 10 }, local(2026, 12, 28, 9));
  assert.equal(legacy.totalBreaks, 10);
  assert.equal(Object.keys(legacy.log).length, 3);
  assert.equal(legacy.log['2026-12-27'], 1);
  assert.equal(legacy.log['2026-12-26'], 1);
  assert.equal(legacy.log['2026-12-25'], 1);
  assert.equal(computeStreak(legacy.log, local(2026, 12, 28, 9)), 3);
  assert.equal(new Date(legacy.lastBreak).getDate(), 27);

  const iso = normalizeStats({ streak: 2, totalBreaks: 2, lastBreak: local(2026, 12, 27, 18).toISOString() }, local(2026, 12, 28, 9));
  assert.equal(computeStreak(iso.log, local(2026, 12, 28, 9)), 2);

  const dirty = normalizeStats({ log: { bad: 4, '2026-12-27': -2, '2026-12-26': 3.9 }, totalBreaks: '7', lastBreak: 'not-a-date' }, local(2026, 12, 28));
  assert.equal(dirty.totalBreaks, 7);
  assert.equal(dirty.log['2026-12-26'], 3);
  assert.equal(dirty.log.bad, undefined);
  assert.equal(Number.isNaN(new Date(dirty.lastBreak).getTime()), false);
});

test('impostazioni normalizzate', () => {
  assert.deepEqual(normalizeSettings(null), { frequency: '1h', sound: true });
  assert.deepEqual(normalizeSettings({ frequency: '3h', sound: false }), { frequency: '3h', sound: false });
  assert.deepEqual(normalizeSettings({ frequency: 'boh', sound: 0 }), { frequency: '1h', sound: true });
  assert.equal(normalizeSettings({ frequency: 'off' }).frequency, 'off');
});

test('i18n: dizionari EN/IT allineati e completi', () => {
  assert.deepEqual(Object.keys(STR.en).sort(), Object.keys(STR.it).sort());
  for (const lang of ['en', 'it']) {
    for (const [key, value] of Object.entries(STR[lang])) {
      assert.equal(typeof value, 'string', `${lang}.${key} non è stringa`);
      assert.ok(value.trim().length > 0, `${lang}.${key} è vuoto`);
    }
  }
  for (const key of ['startBreak', 'pause', 'resume', 'completedTitle', 'weekTitle', 'freq2h', 'notifyTitle', 'orbInhale', 'orbExhale']) {
    assert.ok(STR.en[key] && STR.it[key], `manca ${key}`);
  }
});
