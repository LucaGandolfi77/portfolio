/* Casa Meridiana — pure horology helpers (browser + Node tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TimeCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DAY_MS = 86400000;
  var SYNODIC_DAYS = 29.530588853;
  var NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14);

  var CITIES = [
    { id: 'roma', name: 'Roma', offset: 1, region: 'Europa' },
    { id: 'londra', name: 'Londra', offset: 0, region: 'Europa' },
    { id: 'lisbona', name: 'Lisbona', offset: 0, region: 'Europa' },
    { id: 'il-cairo', name: 'Il Cairo', offset: 2, region: 'Africa' },
    { id: 'dubai', name: 'Dubai', offset: 4, region: 'Asia' },
    { id: 'mumbai', name: 'Mumbai', offset: 5.5, region: 'Asia' },
    { id: 'singapore', name: 'Singapore', offset: 8, region: 'Asia' },
    { id: 'tokyo', name: 'Tokyo', offset: 9, region: 'Asia' },
    { id: 'sydney', name: 'Sydney', offset: 10, region: 'Oceania' },
    { id: 'new-york', name: 'New York', offset: -5, region: 'America' },
    { id: 'citta-del-messico', name: 'Città del Messico', offset: -6, region: 'America' },
    { id: 'los-angeles', name: 'Los Angeles', offset: -8, region: 'America' }
  ];

  function pad(n, width) {
    var s = String(Math.abs(Math.trunc(n)));
    while (s.length < (width || 2)) s = '0' + s;
    return s;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function dayOfYear(d) {
    var start = new Date(d.getFullYear(), 0, 0);
    return Math.floor((d - start) / DAY_MS);
  }

  function isoWeek(d) {
    var date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - day);
    var yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil((((date - yearStart) / DAY_MS) + 1) / 7);
  }

  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function daysInMonth(year, monthIndex) {
    return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][monthIndex];
  }

  function addDays(date, n) {
    var out = new Date(date.getTime());
    out.setDate(out.getDate() + n);
    return out;
  }

  function addMonthsClamped(date, n) {
    var d = new Date(date.getTime());
    var targetMonth = d.getMonth() + n;
    var day = d.getDate();
    d.setDate(1);
    d.setMonth(targetMonth);
    d.setDate(Math.min(day, daysInMonth(d.getFullYear(), d.getMonth())));
    return d;
  }

  function addYearsClamped(date, n) {
    var d = new Date(date.getTime());
    var targetYear = d.getFullYear() + n;
    var month = d.getMonth();
    var day = Math.min(d.getDate(), daysInMonth(targetYear, month));
    return new Date(targetYear, month, day, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  }

  function monthKey(year, monthIndex) {
    return year + '-' + pad(monthIndex + 1);
  }

  function moonPhase(date) {
    var age = (((date.getTime() - NEW_MOON_REF) / DAY_MS) % SYNODIC_DAYS + SYNODIC_DAYS) % SYNODIC_DAYS;
    var fraction = age / SYNODIC_DAYS;
    var illumination = (1 - Math.cos(2 * Math.PI * fraction)) / 2;
    var index = Math.round(fraction * 8) % 8;
    var keys = ['new', 'waxing-crescent', 'first-quarter', 'waxing-gibbous', 'full', 'waning-gibbous', 'last-quarter', 'waning-crescent'];
    return {
      fraction: fraction,
      ageDays: age,
      illumination: illumination,
      phaseIndex: index,
      key: keys[index]
    };
  }

  function nextMoonPhase(date, targetFraction) {
    var current = moonPhase(date).fraction;
    var delta = ((targetFraction === undefined ? 0.5 : targetFraction) - current + 1) % 1;
    if (delta < 1e-9) delta = 1;
    return new Date(date.getTime() + delta * SYNODIC_DAYS * DAY_MS);
  }

  function fullMoonsInMonth(year, monthIndex) {
    var start = new Date(year, monthIndex, 1, 0, 0, 0, 0);
    var end = new Date(year, monthIndex + 1, 1, 0, 0, 0, 0);
    var list = [];
    var d = nextMoonPhase(start, 0.5);
    while (d < end) {
      list.push(d);
      d = new Date(d.getTime() + SYNODIC_DAYS * DAY_MS);
    }
    return list;
  }

  function isBlueMoon(year, monthIndex) {
    return fullMoonsInMonth(year, monthIndex).length >= 2;
  }

  function localParts(date) {
    return {
      year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(),
      hours: date.getHours(), minutes: date.getMinutes(), seconds: date.getSeconds(),
      milliseconds: date.getMilliseconds(), weekday: date.getDay(), doy: dayOfYear(date), week: isoWeek(date)
    };
  }

  function timeInZone(date, offsetHours) {
    var shifted = new Date(date.getTime() + offsetHours * 3600000);
    return {
      hours: shifted.getUTCHours(),
      minutes: shifted.getUTCMinutes(),
      seconds: shifted.getUTCSeconds(),
      day: shifted.getUTCDate(),
      month: shifted.getUTCMonth() + 1,
      weekday: shifted.getUTCDay(),
      dayOffset: Math.floor((date.getTime() + offsetHours * 3600000) / DAY_MS) - Math.floor(date.getTime() / DAY_MS)
    };
  }

  function formatHM(hours, minutes) {
    return pad(hours) + ':' + pad(minutes);
  }

  function formatDate(d) {
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear();
  }

  function formatOffset(offset) {
    var sign = offset < 0 ? '−' : '+';
    var abs = Math.abs(offset);
    var h = Math.floor(abs);
    var m = Math.round((abs - h) * 60);
    return 'UTC' + sign + h + (m ? ':' + pad(m) : '');
  }

  function chronoParts(ms) {
    var total = Math.max(0, Number(ms) || 0);
    var hours = Math.floor(total / 3600000);
    var minutes = Math.floor(total / 60000) % 60;
    var seconds = Math.floor(total / 1000) % 60;
    var centis = Math.floor(total / 10) % 100;
    return { hours: hours, minutes: minutes, seconds: seconds, centis: centis, total: total };
  }

  function formatChrono(ms) {
    var p = chronoParts(ms);
    if (p.hours > 0) return p.hours + ':' + pad(p.minutes) + ':' + pad(p.seconds) + '.' + pad(p.centis);
    return pad(p.minutes) + ':' + pad(p.seconds) + '.' + pad(p.centis);
  }

  function tachymeterSpeed(seconds) {
    var s = Number(seconds);
    if (!Number.isFinite(s) || s <= 0) return 0;
    return 3600 / s;
  }

  function slideRule(a, b, op) {
    var x = Number(a), y = Number(b);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return NaN;
    if (op === 'dividi' || op === 'divide') return y === 0 ? NaN : x / y;
    return x * y;
  }

  function solarCharge(percent, lightSeconds, lightLevel) {
    var level = lightLevel === undefined ? 1 : Number(lightLevel);
    var gain = Math.max(0, Number(lightSeconds) || 0) * 0.55 * level;
    return clamp((Number(percent) || 0) + gain, 0, 100);
  }

  function sunBearing(date) {
    var p = localParts(date);
    var hours = p.hours + p.minutes / 60 + p.seconds / 3600;
    var bearing = (180 + (hours - 12) * 15) % 360;
    if (bearing < 0) bearing += 360;
    var hourHandDeg = ((hours % 12) * 30 + 360) % 360;
    var southBisectorDeg = (hourHandDeg + 360) / 2;
    return {
      bearing: bearing,
      hourHandDeg: hourHandDeg,
      southBisectorDeg: southBisectorDeg,
      method: 'northern'
    };
  }

  function siderealHours(date) {
    var jd = date.getTime() / DAY_MS + 2440587.5;
    var gmst = (280.46061837 + 360.98564736629 * (jd - 2451545.0)) % 360;
    if (gmst < 0) gmst += 360;
    var localSidereal = (gmst + (date.getTimezoneOffset() / -60) * 15) % 360;
    return (localSidereal / 15 + 24) % 24;
  }

  function formatSidereal(hours) {
    var totalSec = Math.floor(((hours % 24) + 24) % 24 * 3600);
    var h = Math.floor(totalSec / 3600);
    var m = Math.floor(totalSec / 60) % 60;
    var s = totalSec % 60;
    return pad(h) + ':' + pad(m) + ':' + pad(s);
  }

  function weekdaysShort() { return ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']; }

  return {
    DAY_MS: DAY_MS,
    SYNODIC_DAYS: SYNODIC_DAYS,
    CITIES: CITIES,
    pad: pad,
    clamp: clamp,
    isLeapYear: isLeapYear,
    daysInMonth: daysInMonth,
    addDays: addDays,
    addMonthsClamped: addMonthsClamped,
    addYearsClamped: addYearsClamped,
    monthKey: monthKey,
    moonPhase: moonPhase,
    nextMoonPhase: nextMoonPhase,
    fullMoonsInMonth: fullMoonsInMonth,
    isBlueMoon: isBlueMoon,
    localParts: localParts,
    timeInZone: timeInZone,
    formatHM: formatHM,
    formatDate: formatDate,
    formatOffset: formatOffset,
    chronoParts: chronoParts,
    formatChrono: formatChrono,
    tachymeterSpeed: tachymeterSpeed,
    slideRule: slideRule,
    solarCharge: solarCharge,
    sunBearing: sunBearing,
    siderealHours: siderealHours,
    formatSidereal: formatSidereal,
    weekdaysShort: weekdaysShort
  };
});
