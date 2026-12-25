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
  var BPM_MIN = 40;
  var BPM_MAX = 240;
  var BPM_DEFAULT = 120;
  var PUBLIC_MODES = ['beat', 'time', 'alarm', 'chrono', 'timer', 'world', 'date', 'metronome', 'calc'];
  var SECRET_MODES = ['run'];
  var MODES = PUBLIC_MODES.concat(SECRET_MODES);
  var WORLD_CITIES = [
    { name: 'ROMA', offset: 60 },
    { name: 'LONDRA', offset: 0 },
    { name: 'NEW YORK', offset: -300 },
    { name: 'LOS ANGELES', offset: -480 },
    { name: 'SAN PAOLO', offset: -180 },
    { name: 'DUBAI', offset: 240 },
    { name: 'TOKYO', offset: 540 },
    { name: 'SYDNEY', offset: 660 }
  ];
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
    timerMinutes: 5,
    metronomeBpm: BPM_DEFAULT,
    worldCity: 0,
    runUnlocked: false,
    runBest: 0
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

  /* ------------------------------------------------------------ world clock & calendar */

  function cityClock(date, offsetMinutes) {
    var shifted = new Date(date.getTime() + (Number(offsetMinutes) || 0) * 60000);
    return {
      hours: shifted.getUTCHours(),
      minutes: shifted.getUTCMinutes(),
      seconds: shifted.getUTCSeconds(),
      weekday: shifted.getUTCDay(),
      day: shifted.getUTCDate(),
      month: shifted.getUTCMonth() + 1,
      year: shifted.getUTCFullYear()
    };
  }

  function formatCityTime(date, offsetMinutes) {
    var c = cityClock(date, offsetMinutes);
    return pad(c.hours) + ':' + pad(c.minutes);
  }

  function formatUtcOffset(offsetMinutes) {
    var offset = Math.round(Number(offsetMinutes) || 0);
    var sign = offset >= 0 ? '+' : '-';
    var abs = Math.abs(offset);
    var hours = Math.floor(abs / 60);
    var minutes = abs % 60;
    return 'UTC' + sign + hours + (minutes ? ':' + pad(minutes) : '');
  }

  function adjustCityIndex(index, delta) {
    return wrap((Math.round(Number(index) || 0) + Math.round(Number(delta) || 0)), WORLD_CITIES.length);
  }

  function dayOfYear(date) {
    var start = Date.UTC(date.getFullYear(), 0, 1);
    var day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.floor((day - start) / DAY_MS) + 1;
  }

  function isoWeek(date) {
    var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    var dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return {
      week: Math.ceil(((d - yearStart) / DAY_MS + 1) / 7),
      year: d.getUTCFullYear()
    };
  }

  /* ------------------------------------------------------------ metronome */

  function clampBpm(value) {
    var n = Number(value);
    return Number.isFinite(n) ? clamp(Math.round(n), BPM_MIN, BPM_MAX) : BPM_DEFAULT;
  }

  function adjustBpm(bpm, delta) {
    return clampBpm(clampBpm(bpm) + Math.round(Number(delta) || 0));
  }

  function metronomeIntervalMs(bpm) {
    return 60000 / clampBpm(bpm);
  }

  /* ------------------------------------------------------------ calculator */

  var CALC_OPS = ['+', '-', '*', '/'];

  function calcClear() {
    return { current: '0', previous: null, op: null, overwrite: true, error: false };
  }

  function calcError() {
    return { current: '0', previous: null, op: null, overwrite: true, error: true };
  }

  function calcFormat(value) {
    if (!Number.isFinite(value) || Math.abs(value) >= 100000000) return null;
    var text = String(Number(value.toPrecision(8)));
    if (/e/i.test(text)) return null;
    if (text.length > 8) {
      if (Math.abs(value) < 1) {
        for (var p = 7; p >= 0; p -= 1) {
          text = Number(value).toFixed(p).replace(/0+$/, '').replace(/\.$/, '');
          if (text === '' || text === '-0') text = '0';
          if (text.length <= 8) break;
        }
      } else {
        text = String(Math.round(value));
        if (text.length > 8) return null;
      }
    }
    return text === '-0' ? '0' : text;
  }

  function calcApply(a, b, op) {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        return b === 0 ? NaN : a / b;
      default:
        return NaN;
    }
  }

  function calcPress(state, key) {
    var s = state && typeof state === 'object' && state.current !== undefined
      ? { current: state.current, previous: state.previous, op: state.op, overwrite: state.overwrite, error: state.error }
      : calcClear();
    if (key === 'C') return calcClear();
    if (key === '=') {
      if (s.error || s.op === null || s.previous === null) return s;
      var result = calcApply(s.previous, parseFloat(s.current), s.op);
      var formatted = calcFormat(result);
      if (formatted === null) return calcError();
      return { current: formatted, previous: null, op: null, overwrite: true, error: false };
    }
    if (CALC_OPS.indexOf(key) !== -1) {
      if (s.error) return s;
      var value = parseFloat(s.current);
      if (s.op !== null && s.previous !== null && !s.overwrite) {
        var computed = calcApply(s.previous, value, s.op);
        var text = calcFormat(computed);
        if (text === null) return calcError();
        s.previous = computed;
        s.current = text;
      } else if (s.previous === null || s.op === null) {
        s.previous = value;
      }
      s.op = key;
      s.overwrite = true;
      return s;
    }
    if (key === '.') {
      if (s.error) s = calcClear();
      if (s.overwrite) {
        s.current = '0.';
        s.overwrite = false;
        return s;
      }
      if (s.current.indexOf('.') === -1) s.current += '.';
      return s;
    }
    if (/^[0-9]$/.test(key)) {
      if (s.error) s = calcClear();
      if (s.overwrite) {
        s.current = key;
        s.overwrite = false;
        return s;
      }
      if (s.current === '0') {
        s.current = key;
        return s;
      }
      if (s.current.replace(/[-.]/g, '').length >= 8) return s;
      s.current += key;
      return s;
    }
    return s;
  }

  function calcTokens(state) {
    if (!state || state.error) return '--------';
    return String(state.current || '0');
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
    var bpm = finiteNumber(source.metronomeBpm);
    var city = finiteNumber(source.worldCity);
    var best = finiteNumber(source.runBest);
    var unlocked = source.runUnlocked === true;
    var mode = MODES.indexOf(source.mode) !== -1 ? source.mode : DEFAULT_SETTINGS.mode;
    if (mode === 'run' && !unlocked) mode = DEFAULT_SETTINGS.mode;
    return {
      use24h: source.use24h !== false,
      sound: source.sound !== false,
      haptics: source.haptics !== false,
      tilt: source.tilt !== false,
      mode: mode,
      alarm: {
        hour: Number.isFinite(hour) ? clamp(Math.round(hour), 0, 23) : DEFAULT_SETTINGS.alarm.hour,
        minute: Number.isFinite(minute) ? clamp(Math.round(minute), 0, 59) : DEFAULT_SETTINGS.alarm.minute,
        enabled: alarm.enabled !== false
      },
      timerMinutes: clamp(
        Math.round(Number.isFinite(timer) ? timer : DEFAULT_SETTINGS.timerMinutes),
        1,
        99
      ),
      metronomeBpm: Number.isFinite(bpm) ? clamp(Math.round(bpm), BPM_MIN, BPM_MAX) : BPM_DEFAULT,
      worldCity: Number.isFinite(city) ? clamp(Math.round(city), 0, WORLD_CITIES.length - 1) : 0,
      runUnlocked: unlocked,
      runBest: Number.isFinite(best) ? clamp(Math.round(best), 0, 9999) : 0
    };
  }

  return {
    DAY_MS: DAY_MS,
    BMT_OFFSET_MS: BMT_OFFSET_MS,
    SNOOZE_MINUTES: SNOOZE_MINUTES,
    BPM_MIN: BPM_MIN,
    BPM_MAX: BPM_MAX,
    BPM_DEFAULT: BPM_DEFAULT,
    PUBLIC_MODES: PUBLIC_MODES,
    SECRET_MODES: SECRET_MODES,
    MODES: MODES,
    WORLD_CITIES: WORLD_CITIES,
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
    cityClock: cityClock,
    formatCityTime: formatCityTime,
    formatUtcOffset: formatUtcOffset,
    adjustCityIndex: adjustCityIndex,
    dayOfYear: dayOfYear,
    isoWeek: isoWeek,
    clampBpm: clampBpm,
    adjustBpm: adjustBpm,
    metronomeIntervalMs: metronomeIntervalMs,
    calcClear: calcClear,
    calcPress: calcPress,
    calcFormat: calcFormat,
    calcTokens: calcTokens,
    sanitizeSaved: sanitizeSaved
  };
});
