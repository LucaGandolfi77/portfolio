/* Scale Puzzle — versioned profile schema, validation and migration (pure) */
import { MODE_IDS, MAX_LEVEL, DIFFICULTY } from './config.js';

export const SAVE_KEY = 'pf.puzzle-scale.save.v2';
export const LEGACY_KEY = 'pf.puzzle-scale.save.v1';
export const VERSION = 2;
const DIFF_IDS = Object.keys(DIFFICULTY);

function clampInt(value, min, max, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function clampNum(value, min, max, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export function defaultSettings() {
  return { mode: 'classic', difficulty: 'normal', sound: true, volume: 0.7, effects: true, contrast: false };
}

export function defaultProfile() {
  return {
    version: VERSION,
    settings: defaultSettings(),
    best: {},
    stars: {},
    unlocked: [1],
    stats: { score: 0, played: 0, wins: 0, moves: 0, hits: 0, misses: 0, hints: 0 },
    modeStats: {},
    modesPlayed: [],
    achievements: {},
    lastLevel: 1,
    xp: 0,
    daily: {},
    streak: { count: 0, lastDate: '' }
  };
}

export function sanitizeSettings(raw) {
  const d = defaultSettings();
  if (!isPlainObject(raw)) return d;
  return {
    mode: MODE_IDS.includes(raw.mode) ? raw.mode : d.mode,
    difficulty: DIFF_IDS.includes(raw.difficulty) ? raw.difficulty : d.difficulty,
    sound: raw.sound === undefined ? d.sound : !!raw.sound,
    volume: clampNum(raw.volume, 0, 1, d.volume),
    effects: raw.effects === undefined ? d.effects : !!raw.effects,
    contrast: raw.contrast === undefined ? d.contrast : !!raw.contrast
  };
}

function sanitizeStats(raw) {
  const d = defaultProfile().stats;
  const out = { ...d };
  if (!isPlainObject(raw)) return out;
  for (const key of Object.keys(d)) out[key] = clampInt(raw[key], 0, 1e9, 0);
  return out;
}

export function normalizeProfile(raw) {
  const d = defaultProfile();
  if (!isPlainObject(raw)) return d;
  const rawVersion = Number(raw.version);
  if (Number.isFinite(rawVersion) && rawVersion > VERSION) return d;

  const profile = defaultProfile();
  profile.settings = sanitizeSettings(raw.settings);

  if (isPlainObject(raw.best)) {
    for (const id of MODE_IDS) {
      if (raw.best[id] !== undefined) profile.best[id] = clampInt(raw.best[id], 0, 1e9, 0);
    }
  }

  if (isPlainObject(raw.stars)) {
    for (const [key, value] of Object.entries(raw.stars)) {
      const level = Number(key);
      if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) continue;
      const stars = clampInt(value, 1, 3, 0);
      if (stars >= 1) profile.stars[String(level)] = Math.max(profile.stars[String(level)] || 0, stars);
    }
  }

  const unlockedSet = new Set([1]);
  if (Array.isArray(raw.unlocked)) {
    for (const value of raw.unlocked.slice(0, MAX_LEVEL * 2)) {
      const level = Number(value);
      if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) continue;
      unlockedSet.add(level);
    }
  }
  for (const key of Object.keys(profile.stars)) {
    const next = Math.min(MAX_LEVEL, Number(key) + 1);
    unlockedSet.add(next);
  }
  const maxUnlocked = Math.max(...unlockedSet);
  profile.unlocked = Array.from({ length: maxUnlocked }, (_, i) => i + 1);
  if (profile.unlocked.length > MAX_LEVEL) profile.unlocked.length = MAX_LEVEL;

  profile.stats = sanitizeStats(raw.stats);

  if (isPlainObject(raw.modeStats)) {
    for (const id of MODE_IDS) {
      const entry = raw.modeStats[id];
      if (!isPlainObject(entry)) continue;
      profile.modeStats[id] = {
        played: clampInt(entry.played, 0, 1e9, 0),
        wins: clampInt(entry.wins, 0, 1e9, 0),
        best: clampInt(entry.best, 0, 1e9, 0),
        score: clampInt(entry.score, 0, 1e9, 0)
      };
    }
  }

  if (Array.isArray(raw.modesPlayed)) {
    profile.modesPlayed = MODE_IDS.filter((id, index) => raw.modesPlayed.indexOf(id) >= 0 && index >= 0);
  } else if (isPlainObject(raw.modeStats)) {
    profile.modesPlayed = MODE_IDS.filter(id => profile.modeStats[id] && profile.modeStats[id].played > 0);
  }

  if (isPlainObject(raw.achievements)) {
    for (const [id, value] of Object.entries(raw.achievements).slice(0, 64)) {
      if (!/^[a-z0-9-]{1,40}$/.test(id)) continue;
      profile.achievements[id] = Number.isFinite(Number(value)) ? clampInt(value, 0, 9999999999999, Date.now()) : true;
    }
  }

  profile.lastLevel = clampInt(raw.lastLevel, 1, MAX_LEVEL, 1);
  profile.xp = clampInt(raw.xp, 0, 1e9, 0);

  if (isPlainObject(raw.daily)) {
    const keys = Object.keys(raw.daily).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(-60);
    for (const key of keys) {
      const entry = raw.daily[key];
      if (!isPlainObject(entry)) continue;
      profile.daily[key] = {
        level: clampInt(entry.level, 1, MAX_LEVEL, 1),
        seed: clampInt(entry.seed, 0, 99999999, 0),
        stars: clampInt(entry.stars, 1, 3, 1),
        score: clampInt(entry.score, 0, 1e9, 0),
        completedAt: clampInt(entry.completedAt, 0, 9999999999999, Date.now())
      };
    }
  }

  if (isPlainObject(raw.streak)) {
    profile.streak = {
      count: clampInt(raw.streak.count, 0, 9999, 0),
      lastDate: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.streak.lastDate || '')) ? raw.streak.lastDate : ''
    };
  }

  return profile;
}

export function serializeProfile(profile) {
  try {
    return JSON.stringify(normalizeProfile(profile));
  } catch (e) {
    return JSON.stringify(defaultProfile());
  }
}

export function parseProfile(text) {
  if (!text || typeof text !== 'string') return null;
  try {
    const parsed = JSON.parse(text);
    if (!isPlainObject(parsed)) return null;
    return normalizeProfile(parsed);
  } catch (e) {
    return null;
  }
}

export function loadProfile(storage) {
  if (!storage) return defaultProfile();
  let current = null;
  try { current = storage.getItem(SAVE_KEY); } catch (e) { current = null; }
  if (current) {
    const parsed = parseProfile(current);
    if (parsed) return parsed;
  }
  let legacy = null;
  try { legacy = storage.getItem(LEGACY_KEY); } catch (e) { legacy = null; }
  if (legacy) {
    const parsed = parseProfile(legacy);
    if (parsed) return parsed;
  }
  return defaultProfile();
}

export function saveProfile(profile, storage) {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, serializeProfile(profile));
    return true;
  } catch (e) {
    return false;
  }
}
