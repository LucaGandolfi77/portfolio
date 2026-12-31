/**
 * storage.js — Royal Derby profile v2 (`pf.derby.save.v2`), sanitization and
 * automatic migration from the legacy `royalderby_v1` object.
 */

import { LS_KEY, LEGACY_KEY, DEFAULT_WALLET, DEFAULT_SOUND, SILKS, MAX_NAME_LENGTH } from './config.js';

const HORSE_IDS = ['h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7'];
const HEX = /^#[0-9a-f]{6}$/i;

const num = (value, fallback = 0, min = 0, max = 1e12) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function defaultProfile() {
  return {
    v: 2,
    wallet: DEFAULT_WALLET,
    names: {},
    colors: {},
    jockeys: {},
    career: {},
    standings: {},
    sound: DEFAULT_SOUND
  };
}

function sanitizeName(value) {
  return typeof value === 'string' ? value.trim().slice(0, MAX_NAME_LENGTH) : '';
}

function sanitizeStringMap(raw, max = 40) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const id of HORSE_IDS) {
    if (typeof raw[id] === 'string' && raw[id].trim()) out[id] = raw[id].trim().slice(0, max);
  }
  return out;
}

export function sanitizeProfile(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== 'object') return base;
  base.wallet = Math.round(num(raw.wallet, base.wallet, 0, 1e9));
  base.names = {};
  if (raw.names && typeof raw.names === 'object') {
    for (const id of HORSE_IDS) {
      const name = sanitizeName(raw.names[id]);
      if (name) base.names[id] = name;
    }
  }
  base.colors = {};
  if (raw.colors && typeof raw.colors === 'object') {
    for (const id of HORSE_IDS) {
      const color = String(raw.colors[id] || '').trim();
      if (HEX.test(color)) base.colors[id] = color;
    }
  }
  base.jockeys = sanitizeStringMap(raw.jockeys, 40);
  base.career = {};
  if (raw.career && typeof raw.career === 'object') {
    for (const id of HORSE_IDS) {
      const row = raw.career[id];
      if (!row || typeof row !== 'object') continue;
      base.career[id] = {
        races: Math.round(num(row.races, 0, 0, 99999)),
        wins: Math.round(num(row.wins, 0, 0, 99999)),
        places: Math.round(num(row.places, 0, 0, 99999)),
        best: row.best === null || row.best === undefined ? null : num(row.best, null, 0, 9999),
        earned: Math.round(num(row.earned, 0, 0, 1e9))
      };
    }
  }
  base.standings = {};
  if (raw.standings && typeof raw.standings === 'object') {
    for (const id of HORSE_IDS) {
      const row = raw.standings[id];
      if (!row || typeof row !== 'object') continue;
      base.standings[id] = {
        id,
        name: sanitizeName(row.name) || id,
        points: Math.round(num(row.points, 0, 0, 1e9)),
        wins: Math.round(num(row.wins, 0, 0, 99999)),
        podiums: Math.round(num(row.podiums, 0, 0, 99999)),
        races: Math.round(num(row.races, 0, 0, 99999)),
        earnings: Math.round(num(row.earnings, 0, 0, 1e9))
      };
    }
  }
  base.sound = typeof raw.sound === 'boolean' ? raw.sound : base.sound;
  return base;
}

export function hasProgress(profile) {
  if (!profile) return false;
  return profile.wallet !== DEFAULT_WALLET
    || Object.keys(profile.career).length > 0
    || Object.keys(profile.standings).length > 0
    || Object.keys(profile.names).length > 0
    || Object.keys(profile.colors).length > 0;
}

function readLegacy() {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (e) {
    return null;
  }
}

export function migrateLegacy() {
  const legacy = readLegacy();
  if (!legacy) return null;
  return sanitizeProfile(legacy);
}

export function loadSave() {
  let stored = null;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) stored = JSON.parse(raw);
  } catch (e) {
    stored = null;
  }
  if (stored && typeof stored === 'object') {
    return { data: sanitizeProfile(stored), migrated: false };
  }
  const migrated = migrateLegacy();
  if (migrated) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(migrated));
      localStorage.removeItem(LEGACY_KEY);
    } catch (e) { /* keep working in memory */ }
    return { data: migrated, migrated: true };
  }
  return { data: defaultProfile(), migrated: false };
}

export function loadProfile() {
  return loadSave().data;
}

export function saveProfile(patch) {
  const current = loadProfile();
  const next = sanitizeProfile({ ...current, ...patch });
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(next));
  } catch (e) {
    // Quota exceeded: drop the largest non-essential maps and retry once.
    try {
      const slim = { ...next, career: {}, standings: {} };
      localStorage.setItem(LS_KEY, JSON.stringify(slim));
    } catch (e2) { /* ignore: the in-memory profile still works */ }
  }
  return next;
}

export function careerOf(profile, id) {
  if (!profile.career[id]) {
    profile.career[id] = { races: 0, wins: 0, places: 0, best: null, earned: 0 };
  }
  return profile.career[id];
}

export { HORSE_IDS, SILKS };
