import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Core = require('../js/beat-core.js');

test('Swatch .beat: BMT midnight is @000 and one beat lasts 86.4 seconds', () => {
  // 23:00 UTC == 00:00 BMT (UTC+1, no DST)
  const bmtMidnight = new Date('1999-01-01T23:00:00.000Z');
  assert.equal(Core.beatFloat(bmtMidnight), 0);
  assert.equal(Core.beatFromDate(bmtMidnight), 0);
  assert.equal(Core.formatBeatTag(Core.beatFromDate(bmtMidnight)), '@000');

  // 86.4 seconds later the next beat begins
  const nextBeat = new Date(bmtMidnight.getTime() + 86400);
  assert.equal(Core.beatFloat(nextBeat), 1);
  assert.equal(Core.beatFromDate(nextBeat), 1);

  // 00:00 UTC == 01:00 BMT == 41.666... beats
  const utcMidnight = new Date('2026-12-16T00:00:00.000Z');
  assert.equal(Core.beatFromDate(utcMidnight), 41);

  // 11:00 UTC == 12:00 BMT == exactly @500
  assert.equal(Core.beatFromDate(new Date('2026-12-16T11:00:00.000Z')), 500);

  // 12:00 UTC == 13:00 BMT == 541.66 -> @541
  assert.equal(Core.beatFromDate(new Date('2026-12-16T12:00:00.000Z')), 541);

  // Last instant before BMT midnight is still @999, never @1000
  const almostMidnight = new Date('2026-12-16T22:59:59.999Z');
  assert.equal(Core.beatFromDate(almostMidnight), 999);
  assert.equal(Core.formatBeatTag(Core.beatFromDate(almostMidnight)), '@999');
});

test('formatBeat wraps, floors and pads to three digits', () => {
  assert.equal(Core.formatBeat(0), '000');
  assert.equal(Core.formatBeat(7), '007');
  assert.equal(Core.formatBeat(500.9), '500');
  assert.equal(Core.formatBeat(999), '999');
  assert.equal(Core.formatBeat(1000), '000');
  assert.equal(Core.formatBeat(-1), '999');
  assert.equal(Core.formatBeat(undefined), '000');
  assert.equal(Core.formatBeatTag(42), '@042');
});

test('BMT date and clock use UTC+1 without DST', () => {
  const winter = new Date('2026-12-16T22:05:06.000Z');
  assert.deepEqual(Core.bmtClock(winter), { hours: 23, minutes: 5, seconds: 6 });
  assert.equal(Core.formatBmtClock(winter), '23:05:06');

  const rollover = new Date('2026-12-16T23:05:06.000Z');
  assert.equal(Core.formatBmtClock(rollover), '00:05:06');
  assert.deepEqual(Core.bmtDateParts(rollover), { weekday: 4, day: 17, month: 12, year: 2026 });

  const summer = new Date('2026-07-01T22:00:00.000Z');
  assert.equal(Core.formatBmtClock(summer), '23:00:00');
});

test('local clock supports 24h and 12h AM/PM using local time', () => {
  const midnight = new Date(2026, 0, 5, 0, 7, 9);
  const p24 = Core.localParts(midnight, true);
  assert.equal(p24.hours, 0);
  assert.equal(p24.h24, 0);
  assert.equal(p24.suffix, '');
  assert.equal(p24.weekday, midnight.getDay());
  assert.equal(p24.day, 5);
  assert.equal(p24.month, 1);
  assert.equal(p24.year, 2026);

  const p12 = Core.localParts(midnight, false);
  assert.equal(p12.hours, 12);
  assert.equal(p12.suffix, 'AM');

  const afternoon = new Date(2026, 0, 5, 13, 7, 9);
  assert.equal(Core.localParts(afternoon, false).hours, 1);
  assert.equal(Core.localParts(afternoon, false).suffix, 'PM');
  const noon = new Date(2026, 0, 5, 12, 0, 0);
  assert.equal(Core.localParts(noon, false).hours, 12);
  assert.equal(Core.localParts(noon, false).suffix, 'PM');

  assert.equal(Core.formatLocalClock(midnight), '00:07');
  assert.equal(Core.formatLocalClock(afternoon, false), '01:07');
  assert.equal(Core.formatLocalClockSeconds(afternoon), '13:07:09');
  assert.equal(Core.formatLocalClockSeconds(midnight, false), '12:07:09');
});

test('weekday, date and UTC offset labels are Italian and padded', () => {
  assert.equal(Core.WEEKDAYS_SHORT.length, 7);
  assert.equal(Core.weekdayShort(0), 'DOM');
  assert.equal(Core.weekdayShort(6), 'SAB');
  assert.equal(Core.weekdayShort(7), 'DOM');
  assert.equal(Core.weekdayLong(3), 'Mercoledì');
  assert.equal(Core.formatDateShort({ day: 5, month: 3 }), '05.03');
  assert.equal(Core.formatDateLong({ day: 5, month: 3, year: 2026 }), '05.03.2026');

  const now = new Date();
  const label = Core.utcOffsetLabel(now);
  assert.match(label, /^UTC[+-]\d{2}:\d{2}$/);
  const expectedMinutes = -now.getTimezoneOffset();
  const sign = expectedMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(expectedMinutes);
  const expected = `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  assert.equal(label, expected);
});

test('chrono formatting caps at 99:59.99 and has centisecond precision', () => {
  assert.equal(Core.formatChrono(0), '00:00.00');
  assert.equal(Core.formatChrono(9), '00:00.00');
  assert.equal(Core.formatChrono(10), '00:00.01');
  assert.equal(Core.formatChrono(61230), '01:01.23');
  assert.equal(Core.formatChrono(-500), '00:00.00');
  assert.equal(Core.formatChrono(99 * 60000 + 59999), '99:59.99');
  assert.equal(Core.formatChrono(999999999), '99:59.99');

  assert.deepEqual(Core.chronoParts(61230), {
    minutes: 1,
    seconds: 1,
    centis: 23,
    text: '01:01.23'
  });
});

test('timer counts back in whole seconds, rounds up and reports completion', () => {
  assert.deepEqual(Core.timerParts(300000), { minutes: 5, seconds: 0, text: '05:00', done: false });
  assert.deepEqual(Core.timerParts(1), { minutes: 0, seconds: 1, text: '00:01', done: false });
  assert.deepEqual(Core.timerParts(0), { minutes: 0, seconds: 0, text: '00:00', done: true });
  assert.deepEqual(Core.timerParts(-10), { minutes: 0, seconds: 0, text: '00:00', done: true });
  assert.equal(Core.formatTimer(90000), '01:30');
  assert.equal(Core.formatTimer(59999), '01:00');
  assert.equal(Core.formatTimer(61000), '01:01');

  assert.equal(Core.timerDurationFromMinutes(5), 300000);
  assert.equal(Core.timerDurationFromMinutes(0), 60000);
  assert.equal(Core.timerDurationFromMinutes(300), 99 * 60000);
  assert.equal(Core.adjustTimerMinutes(5, 1), 6);
  assert.equal(Core.adjustTimerMinutes(1, -1), 1);
  assert.equal(Core.adjustTimerMinutes(99, 1), 99);
  assert.equal(Core.adjustTimerMinutes(5, NaN), 5);
});

test('alarm matching, editing and occurrence keys', () => {
  const when = new Date(2026, 11, 16, 6, 30, 15);
  const alarm = { hour: 6, minute: 30, enabled: true };
  assert.equal(Core.isAlarmDue(when, alarm), true);
  assert.equal(Core.isAlarmDue(new Date(2026, 11, 16, 6, 31, 0), alarm), false);
  assert.equal(Core.isAlarmDue(when, { hour: 6, minute: 30, enabled: false }), false);
  assert.equal(Core.isAlarmDue(when, null), false);

  assert.equal(Core.alarmOccurrenceKey(when), '2026-12-16-06-30');
  assert.notEqual(Core.alarmOccurrenceKey(when), Core.alarmOccurrenceKey(new Date(2026, 11, 16, 6, 31, 0)));
  assert.notEqual(Core.alarmOccurrenceKey(when), Core.alarmOccurrenceKey(new Date(2026, 11, 17, 6, 30, 0)));

  assert.deepEqual(Core.adjustAlarmField({ hour: 23, minute: 59, enabled: true }, 'hour', 1), { hour: 0, minute: 59, enabled: true });
  assert.deepEqual(Core.adjustAlarmField({ hour: 0, minute: 0, enabled: false }, 'hour', -1), { hour: 23, minute: 0, enabled: false });
  assert.deepEqual(Core.adjustAlarmField({ hour: 23, minute: 59, enabled: true }, 'minute', 1), { hour: 23, minute: 0, enabled: true });
  assert.deepEqual(Core.adjustAlarmField({ hour: 1, minute: 0, enabled: true }, 'minute', -1), { hour: 1, minute: 59, enabled: true });
  assert.deepEqual(Core.adjustAlarmField({ hour: 1, minute: 2, enabled: true }, 'other', 1), { hour: 1, minute: 2, enabled: true });
  assert.equal(Core.formatAlarm({ hour: 6, minute: 5 }), '06:05');
});

test('snooze delays an alarm and formats the target time', () => {
  assert.equal(Core.SNOOZE_MINUTES, 5);
  const t = Date.UTC(2026, 11, 17, 6, 30, 0);
  assert.equal(Core.snoozeUntil(t), t + 5 * 60000);
  assert.equal(Core.snoozeUntil(new Date(t)), t + 5 * 60000);
  assert.equal(Core.snoozeUntil(t, 7), t + 7 * 60000);
  assert.equal(Core.snoozeUntil(t, 0), t + 5 * 60000);
  assert.equal(Core.snoozeUntil(t, -3), t + 5 * 60000);
  assert.equal(Core.snoozeUntil(t, 500), t + 99 * 60000);
  assert.equal(Core.snoozeUntil(t, NaN), t + 5 * 60000);

  assert.equal(Core.isSnoozeDue(t + 299999, t + 300000), false);
  assert.equal(Core.isSnoozeDue(t + 300000, t + 300000), true);
  assert.equal(Core.isSnoozeDue(t + 300001, t + 300000), true);
  assert.equal(Core.isSnoozeDue(t, 0), false);
  assert.equal(Core.isSnoozeDue('bad', t), false);

  const local = new Date(2026, 11, 17, 7, 5, 0);
  assert.equal(Core.formatSnoozeTime(local.getTime()), '07:05');
  assert.equal(Core.formatSnoozeTime('bad'), '--:--');
});

test('sanitizeSaved falls back to defaults and clamps corrupted values', () => {
  const defaults = Core.sanitizeSaved(null);
  assert.deepEqual(defaults, {
    use24h: true,
    sound: true,
    haptics: true,
    tilt: true,
    mode: 'beat',
    alarm: { hour: 6, minute: 30, enabled: true },
    timerMinutes: 5
  });

  const custom = Core.sanitizeSaved({
    use24h: false,
    sound: false,
    haptics: false,
    tilt: false,
    mode: 'chrono',
    alarm: { hour: 21, minute: 5, enabled: false },
    timerMinutes: 12
  });
  assert.deepEqual(custom, {
    use24h: false,
    sound: false,
    haptics: false,
    tilt: false,
    mode: 'chrono',
    alarm: { hour: 21, minute: 5, enabled: false },
    timerMinutes: 12
  });

  const corrupted = Core.sanitizeSaved({
    use24h: 0,
    sound: 0,
    tilt: null,
    mode: 'not-a-mode',
    alarm: { hour: 99, minute: -4, enabled: 0 },
    timerMinutes: 1000
  });
  assert.equal(corrupted.use24h, true);
  assert.equal(corrupted.sound, true);
  assert.equal(corrupted.haptics, true);
  assert.equal(corrupted.tilt, true);
  assert.equal(corrupted.mode, 'beat');
  assert.deepEqual(corrupted.alarm, { hour: 23, minute: 0, enabled: true });
  assert.equal(corrupted.timerMinutes, 99);

  for (const mode of ['beat', 'time', 'alarm', 'chrono', 'timer']) {
    assert.equal(Core.sanitizeSaved({ mode }).mode, mode);
  }
  assert.equal(Core.sanitizeSaved({ mode: 42 }).mode, 'beat');
  assert.equal(Core.sanitizeSaved({ haptics: false }).haptics, false);

  const garbage = Core.sanitizeSaved('not-an-object');
  assert.deepEqual(garbage, defaults);
  assert.equal(Core.sanitizeSaved({ alarm: { hour: 'abc', minute: null } }).alarm.hour, 6);
  assert.equal(Core.sanitizeSaved({ alarm: { hour: 'abc', minute: null } }).alarm.minute, 30);
  assert.equal(Core.sanitizeSaved({ timerMinutes: 'abc' }).timerMinutes, 5);
  assert.equal(Core.sanitizeSaved({ timerMinutes: 0 }).timerMinutes, 1);
});

test('seven-segment maps cover every digit', () => {
  for (const digit of '0123456789') {
    assert.ok(Array.isArray(Core.SEGMENTS[digit]), `missing segments for ${digit}`);
    assert.ok(Core.SEGMENTS[digit].length >= 2);
    for (const seg of Core.SEGMENTS[digit]) assert.ok('abcdefg'.includes(seg));
  }
  assert.equal(Core.SEGMENTS['8'].length, 7);
  assert.equal(Core.SEGMENTS['1'].length, 2);
});
