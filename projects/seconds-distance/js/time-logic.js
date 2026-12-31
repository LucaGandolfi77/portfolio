/* Seconds Distance — pure time, preset, unit and persistence logic (no DOM) */

export const APP_ID = 'seconds-distance';
export const STATE_KEY = 'pf.seconds-distance.state';

export const DAY = 86400;
export const WEEK = 7 * DAY;
export const MONTH = 2629746; // 30.436875 average Gregorian months in seconds
export const YEAR = 31556952; // 365.2425 average Gregorian years in seconds
export const DAY_MS = DAY * 1000;
export const YEAR_MS = YEAR * 1000;
export const DEFAULT_END_OFFSET_MS = 3 * DAY_MS;

export const UNITS = Object.freeze({
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: DAY,
  weeks: WEEK
});
export const UNIT_KEYS = Object.freeze(Object.keys(UNITS));

export const START_PRESETS = Object.freeze(['-1h', '-1d', '-1w', '-1y', '-10y']);
export const END_PRESETS = Object.freeze(['10', '60', '3600', '86400', '604800', 'ny']);

export const PLANETS = Object.freeze([
  { id: 'mercury', days: 87.969, color: '#c7c2b4' },
  { id: 'venus', days: 224.701, color: '#f0cf9a' },
  { id: 'earth', days: 365.256, color: '#62f5b5' },
  { id: 'mars', days: 686.980, color: '#ff8c8c' },
  { id: 'jupiter', days: 4332.59, color: '#f0b06a' },
  { id: 'saturn', days: 10759.22, color: '#f1e0a6' },
  { id: 'uranus', days: 30688.5, color: '#8fe3f0' },
  { id: 'neptune', days: 60182, color: '#7f96ff' },
  { id: 'pluto', days: 90560, color: '#cdbbe8' }
]);

export const FUN_IDS = Object.freeze(['sunrises', 'moons', 'heartbeats', 'breaths', 'light']);

export const BREAKDOWN_COLORS = Object.freeze({
  y: '#ffd166',
  mo: '#ff9f68',
  d: '#62f5b5',
  h: '#6ee7ff',
  m: '#8ea6ff',
  s: '#ff8fc4'
});

function toDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function isValidMs(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  return Number.isFinite(new Date(value).getTime());
}

export function floorMinute(value) {
  const date = toDate(value);
  if (!date) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), 0, 0);
}

export function formatInput(value) {
  const date = toDate(value);
  if (!date) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function parseInput(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, second, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  if (date.getHours() !== hour || date.getMinutes() !== minute || date.getSeconds() !== second) return null;
  return date;
}

export function applyStartPreset(nowInput, key) {
  const now = toDate(nowInput);
  if (!now) return null;
  const date = new Date(now.getTime());
  switch (key) {
    case '-1h':
      date.setTime(now.getTime() - 3600 * 1000);
      break;
    case '-1d':
      date.setDate(date.getDate() - 1);
      break;
    case '-1w':
      date.setDate(date.getDate() - 7);
      break;
    case '-1y':
      date.setFullYear(date.getFullYear() - 1);
      break;
    case '-10y':
      date.setFullYear(date.getFullYear() - 10);
      break;
    default:
      return null;
  }
  return floorMinute(date);
}

export function nextNewYear(baseInput) {
  const base = toDate(baseInput);
  if (!base) return null;
  return new Date(base.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
}

export function applyEndPreset(baseInput, key) {
  const base = toDate(baseInput);
  if (!base) return null;
  if (key === 'ny') return nextNewYear(base);
  if (!/^\d+$/.test(String(key))) return null;
  const seconds = Number(key);
  if (!Number.isFinite(seconds)) return null;
  return new Date(base.getTime() + seconds * 1000);
}

export function diffSeconds(startInput, endInput) {
  const start = toDate(startInput);
  const end = toDate(endInput);
  if (!start || !end) return null;
  return (end.getTime() - start.getTime()) / 1000;
}

export function unitValue(absSeconds, unit) {
  const factor = UNITS[unit] || 1;
  const abs = Number.isFinite(absSeconds) ? Math.max(0, absSeconds) : 0;
  if (unit === 'seconds') return Math.floor(abs);
  return abs / factor;
}

export function decimalsFor(value) {
  const abs = Math.abs(value);
  if (!Number.isFinite(abs) || abs === 0) return 0;
  if (abs >= 1000) return 0;
  if (abs >= 100) return 1;
  if (abs >= 1) return 2;
  if (abs >= 0.01) return 3;
  if (abs >= 0.0001) return 4;
  return 6;
}

const formatterCache = new Map();

export function formatNumber(value, locale = 'en-US', maxDecimals) {
  if (!Number.isFinite(value)) return '\u2014';
  const decimals = maxDecimals == null ? decimalsFor(value) : Math.max(0, Math.min(12, maxDecimals));
  const cacheKey = `${locale}|${decimals}`;
  try {
    let formatter = formatterCache.get(cacheKey);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, {
        useGrouping: true,
        maximumFractionDigits: decimals,
        minimumFractionDigits: 0
      });
      formatterCache.set(cacheKey, formatter);
    }
    return formatter.format(value);
  } catch (err) {
    return String(value);
  }
}

export function formatAdaptive(value, locale = 'en-US') {
  return formatNumber(value, locale, decimalsFor(value));
}

export function isSingular(value) {
  if (!Number.isFinite(value)) return false;
  const decimals = decimalsFor(value);
  const factor = 10 ** decimals;
  return Math.round(Math.abs(value) * factor) / factor === 1;
}

export function splitTime(absSeconds) {
  let sec = Math.floor(Math.max(0, Number(absSeconds) || 0));
  const y = Math.floor(sec / YEAR);
  sec -= y * YEAR;
  const mo = Math.floor(sec / MONTH);
  sec -= mo * MONTH;
  const d = Math.floor(sec / DAY);
  sec -= d * DAY;
  const h = Math.floor(sec / 3600);
  sec -= h * 3600;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return { y, mo, d, h, m, s };
}

export function breakdownRows(absSeconds) {
  const parts = splitTime(absSeconds);
  return ['y', 'mo', 'd', 'h', 'm', 's'].map((id) => ({
    id,
    value: parts[id],
    color: BREAKDOWN_COLORS[id]
  }));
}

export function planetYears(absSeconds) {
  const abs = Number.isFinite(absSeconds) ? Math.max(0, absSeconds) : 0;
  return PLANETS.map((planet) => ({
    id: planet.id,
    days: planet.days,
    color: planet.color,
    value: abs / (planet.days * DAY)
  }));
}

export function funRows(absSeconds) {
  const abs = Number.isFinite(absSeconds) ? Math.max(0, absSeconds) : 0;
  return [
    { id: 'sunrises', value: abs / DAY, unit: '' },
    { id: 'moons', value: abs / (29.5306 * DAY), unit: '' },
    { id: 'heartbeats', value: abs * 1.2, unit: '' },
    { id: 'breaths', value: abs / 5, unit: '' },
    { id: 'light', value: abs * 299792.458, unit: 'km' }
  ];
}

export function defaultState(nowInput) {
  const now = toDate(nowInput) || new Date();
  const end = floorMinute(now.getTime() + DEFAULT_END_OFFSET_MS);
  return {
    unit: 'seconds',
    mode: 'live',
    startMs: null,
    endMs: end ? end.getTime() : null
  };
}

export function parseStoredState(raw, nowInput) {
  const now = nowInput == null ? Date.now() : new Date(nowInput).getTime();
  const fallback = defaultState(Number.isFinite(now) ? now : Date.now());
  if (raw == null || raw === '') return fallback;
  let data = raw;
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fallback;
  const unit = Object.prototype.hasOwnProperty.call(UNITS, data.unit) ? data.unit : 'seconds';
  const mode = data.mode === 'range' ? 'range' : 'live';
  if (mode === 'live') {
    return {
      unit,
      mode,
      startMs: null,
      endMs: isValidMs(data.endMs) ? data.endMs : fallback.endMs
    };
  }
  return {
    unit,
    mode,
    startMs: isValidMs(data.startMs) ? data.startMs : null,
    endMs: isValidMs(data.endMs) ? data.endMs : null
  };
}

export function serializeState(state) {
  const source = state && typeof state === 'object' ? state : {};
  const unit = Object.prototype.hasOwnProperty.call(UNITS, source.unit) ? source.unit : 'seconds';
  const mode = source.mode === 'range' ? 'range' : 'live';
  return {
    app: APP_ID,
    version: 1,
    unit,
    mode,
    startMs: mode === 'range' && isValidMs(source.startMs) ? source.startMs : null,
    endMs: isValidMs(source.endMs) ? source.endMs : null
  };
}
