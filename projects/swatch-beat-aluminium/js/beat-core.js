/*
 * Beat Aluminium — pure logic for Swatch Internet Time (.beat), local/BMT
 * clocks, chrono, timer, alarm and persisted settings.
 * UMD: usable as window.BeatCore in the PWA and via require() in Node tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BeatCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DAY_MS = 86400000;
  var BMT_OFFSET_MS = 3600000; // Swatch Internet Time is based on BMT = UTC+1 (no DST)
  var SNOOZE_MINUTES = 5;
  var MODES = ['beat', 'time', 'alarm', 'chrono', 'timer'];
  var WEEKDAYS_SHORT = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'];
  var WEEKDAYS_LONG = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];

  var SEGMENTS = {
    '0': ['a', 'b', 'c', 'd', 'e', 'f'],
    '1': ['b', 'c'],
    '2': ['a', 'b', 'd', 'e', 'g'],
    '3': ['a', 'b', 'c', 'd', 'g'],
    '4': ['b', 'c', 'f', 'g'],
    '5': ['a', 'c', 'd', 'f', 'g'],
    '6': ['a', 'c', 'd', 'e', 'f', 'g'],
    '7': ['a', 'b', 'c'],
    '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
    '9': ['a', 'b', 'c', 'd', 'f', 'g']
  };

  var DEFAULT_SETTINGS = {
    use24h: true,
    sound: true,
    haptics: true,
    tilt: true,
    mode: 'beat',
    alarm: { hour: 6, minute: 30, enabled: true },
    timerMinutes: 5
  };

  function pad(value, length) {
    var n = Math.trunc(Math.abs(Number(value) || 0));
    return String(n).padStart(length || 2, '0');
  }

  function wrap(value, modulo) {
    return ((value % modulo) + modulo) % modulo;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  /* ------------------------------------------------------------ Swatch .beat */

  function beatFloat(date) {
    var bmtMs = date.getTime() + BMT_OFFSET_MS;
    var dayMs = wrap(bmtMs, DAY_MS);
    return (dayMs / DAY_MS) * 1000;
  }

  function beatFromDate(date) {
    return Math.floor(beatFloat(date)) % 1000;
  }

  function formatBeat(value) {
    var beat = Math.floor(wrap(Number(value) || 0, 1000));
    return pad(beat, 3);
  }

  function formatBeatTag(value) {
    return '@' + formatBeat(value);
  }

  function bmtDate(date) {
    return new Date(date.getTime() + BMT_OFFSET_MS);
  }

  function bmtClock(date) {
    var d = bmtDate(date);
    return {
      hours: d.getUTCHours(),
      minutes: d.getUTCMinutes(),
      seconds: d.getUTCSeconds()
    };
  }

  function formatBmtClock(date) {
    var c = bmtClock(date);
    return pad(c.hours) + ':' + pad(c.minutes) + ':' + pad(c.seconds);
  }

  function bmtDateParts(date) {
    var d = bmtDate(date);
    return {
      weekday: d.getUTCDay(),
      day: d.getUTCDate(),
      month: d.getUTCMonth() + 1,
      year: d.getUTCFullYear()
    };
  }

  /* ------------------------------------------------------------ local clock */

  function localParts(date, use24h) {
    var h24 = date.getHours();
    var suffix = '';
    var hours = h24;
    if (use24h === false) {
      suffix = h24 >= 12 ? 'PM' : 'AM';
      hours = h24 % 12;
      if (hours === 0) hours = 12;
    }
    return {
      hours: hours,
      h24: h24,
      minutes: date.getMinutes(),
      seconds: date.getSeconds(),
      suffix: suffix,
      weekday: date.getDay(),
      day: date.getDate(),
      month: date.getMonth() + 1,
      year: date.getFullYear()
    };
  }

  function formatLocalClock(date, use24h) {
    var p = localParts(date, use24h);
    return pad(p.hours) + ':' + pad(p.minutes);
  }

  function formatLocalClockSeconds(date, use24h) {
    var p = localParts(date, use24h);
    return pad(p.hours) + ':' + pad(p.minutes) + ':' + pad(p.seconds);
  }

  function weekdayShort(index) {
    return WEEKDAYS_SHORT[wrap(Number(index) || 0, 7)];
  }

  function weekdayLong(index) {
    return WEEKDAYS_LONG[wrap(Number(index) || 0, 7)];
  }

  function formatDateShort(parts) {
    return pad(parts.day) + '.' + pad(parts.month);
  }

  function formatDateLong(parts) {
    return pad(parts.day) + '.' + pad(parts.month) + '.' + parts.year;
  }

  function utcOffsetLabel(date) {
    var offset = -date.getTimezoneOffset();
    var sign = offset >= 0 ? '+' : '-';
    var abs = Math.abs(offset);
    return 'UTC' + sign + pad(Math.floor(abs / 60)) + ':' + pad(abs % 60);
  }

  /* ------------------------------------------------------------ chrono & timer */

  function formatChrono(ms) {
    var maxMs = 99 * 60000 + 59999;
    var capped = clamp(Number(ms) || 0, 0, maxMs);
    var totalCentis = Math.floor(capped / 10);
    var centis = totalCentis % 100;
    var totalSeconds = Math.floor(totalCentis / 100);
    var seconds = totalSeconds % 60;
    var minutes = Math.floor(totalSeconds / 60);
    return pad(minutes) + ':' + pad(seconds) + '.' + pad(centis);
  }

  function chronoParts(ms) {
    var text = formatChrono(ms);
    return {
      minutes: Number(text.slice(0, 2)),
      seconds: Number(text.slice(3, 5)),
      centis: Number(text.slice(6, 8)),
      text: text
    };
  }

  function timerParts(ms) {
    var capped = clamp(Number(ms) || 0, 0, 99 * 60000 + 59000);
    var totalSeconds = Math.ceil(capped / 1000);
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    return {
      minutes: minutes,
      seconds: seconds,
      text: pad(minutes) + ':' + pad(seconds),
      done: capped <= 0
    };
  }

  function formatTimer(ms) {
    return timerParts(ms).text;
  }

  function timerDurationFromMinutes(minutes) {
    var clean = clamp(Math.round(Number(minutes) || 1), 1, 99);
    return clean * 60000;
  }

  function adjustTimerMinutes(minutes, delta) {
    return clamp(Math.round(Number(minutes) || 1) + Math.round(Number(delta) || 0), 1, 99);
  }

  /* ------------------------------------------------------------ alarm */

  function alarmOccurrenceKey(date) {
    return (
      date.getFullYear() +
      '-' +
      pad(date.getMonth() + 1) +
      '-' +
      pad(date.getDate()) +
      '-' +
      pad(date.getHours()) +
      '-' +
      pad(date.getMinutes())
    );
  }

  function isAlarmDue(date, alarm) {
    if (!alarm || !alarm.enabled) return false;
    return date.getHours() === alarm.hour && date.getMinutes() === alarm.minute;
  }

  function adjustAlarmField(alarm, field, delta) {
    var next = {
      hour: alarm.hour,
      minute: alarm.minute,
      enabled: Boolean(alarm.enabled)
    };
    if (field === 'hour') next.hour = wrap(next.hour + Math.round(delta || 0), 24);
    else if (field === 'minute') next.minute = wrap(next.minute + Math.round(delta || 0), 60);
    return next;
  }

  function formatAlarm(alarm) {
    return pad(alarm.hour) + ':' + pad(alarm.minute);
  }

  function timestampOf(value) {
    if (value instanceof Date) return value.getTime();
    var n = Number(value);
    return Number.isFinite(n) ? n : NaN;
  }

  function snoozeUntil(from, minutes) {
    var base = timestampOf(from);
    var span = finiteNumber(minutes);
    if (!Number.isFinite(base)) base = Date.now();
    var wait = Number.isFinite(span) && span > 0 ? clamp(Math.round(span), 1, 99) : SNOOZE_MINUTES;
    return base + wait * 60000;
  }

  function isSnoozeDue(nowMs, untilMs) {
    var now = timestampOf(nowMs);
    var until = timestampOf(untilMs);
    return Number.isFinite(now) && Number.isFinite(until) && until > 0 && now >= until;
  }

  function formatSnoozeTime(untilMs) {
    var ms = timestampOf(untilMs);
    if (!Number.isFinite(ms)) return '--:--';
    return formatLocalClock(new Date(ms), true);
  }

  /* ------------------------------------------------------------ persistence */

  function finiteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : NaN;
  }

  function sanitizeSaved(raw) {
    var source = raw && typeof raw === 'object' ? raw : {};
    var alarm = source.alarm && typeof source.alarm === 'object' ? source.alarm : {};
    var hour = finiteNumber(alarm.hour);
    var minute = finiteNumber(alarm.minute);
    var timer = finiteNumber(source.timerMinutes);
    return {
      use24h: source.use24h !== false,
      sound: source.sound !== false,
      haptics: source.haptics !== false,
      tilt: source.tilt !== false,
      mode: MODES.indexOf(source.mode) !== -1 ? source.mode : DEFAULT_SETTINGS.mode,
      alarm: {
        hour: Number.isFinite(hour) ? clamp(Math.round(hour), 0, 23) : DEFAULT_SETTINGS.alarm.hour,
        minute: Number.isFinite(minute) ? clamp(Math.round(minute), 0, 59) : DEFAULT_SETTINGS.alarm.minute,
        enabled: alarm.enabled !== false
      },
      timerMinutes: clamp(
        Math.round(Number.isFinite(timer) ? timer : DEFAULT_SETTINGS.timerMinutes),
        1,
        99
      )
    };
  }

  return {
    DAY_MS: DAY_MS,
    BMT_OFFSET_MS: BMT_OFFSET_MS,
    SNOOZE_MINUTES: SNOOZE_MINUTES,
    MODES: MODES,
    WEEKDAYS_SHORT: WEEKDAYS_SHORT,
    WEEKDAYS_LONG: WEEKDAYS_LONG,
    SEGMENTS: SEGMENTS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    pad: pad,
    wrap: wrap,
    clamp: clamp,
    beatFloat: beatFloat,
    beatFromDate: beatFromDate,
    formatBeat: formatBeat,
    formatBeatTag: formatBeatTag,
    bmtClock: bmtClock,
    formatBmtClock: formatBmtClock,
    bmtDateParts: bmtDateParts,
    localParts: localParts,
    formatLocalClock: formatLocalClock,
    formatLocalClockSeconds: formatLocalClockSeconds,
    weekdayShort: weekdayShort,
    weekdayLong: weekdayLong,
    formatDateShort: formatDateShort,
    formatDateLong: formatDateLong,
    utcOffsetLabel: utcOffsetLabel,
    formatChrono: formatChrono,
    chronoParts: chronoParts,
    timerParts: timerParts,
    formatTimer: formatTimer,
    timerDurationFromMinutes: timerDurationFromMinutes,
    adjustTimerMinutes: adjustTimerMinutes,
    alarmOccurrenceKey: alarmOccurrenceKey,
    isAlarmDue: isAlarmDue,
    adjustAlarmField: adjustAlarmField,
    formatAlarm: formatAlarm,
    snoozeUntil: snoozeUntil,
    isSnoozeDue: isSnoozeDue,
    formatSnoozeTime: formatSnoozeTime,
    sanitizeSaved: sanitizeSaved
  };
});
