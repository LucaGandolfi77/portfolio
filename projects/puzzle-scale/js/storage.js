/* Scale Puzzle — persistent profile, XP, daily records and achievements */
import { MODE_IDS, MAX_LEVEL, RANKS, DIFFICULTY } from './config.js';
import {
  SAVE_KEY, LEGACY_KEY, defaultProfile, normalizeProfile, loadProfile,
  saveProfile, sanitizeSettings
} from './save.js';
import { dateKey } from './rng.js';

function activeStorage() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
}

function readInitial() {
  const storage = activeStorage();
  const profile = loadProfile(storage);
  if (storage) {
    try {
      const hadCurrent = !!storage.getItem(SAVE_KEY);
      if (!hadCurrent && storage.getItem(LEGACY_KEY)) {
        saveProfile(profile, storage);
        storage.removeItem(LEGACY_KEY);
      }
    } catch (e) {}
  }
  return profile;
}

export let profile = readInitial();

export function save() {
  return saveProfile(profile, activeStorage());
}

export function reloadProfile() {
  profile = readInitial();
  return profile;
}

export function setSettings(patch) {
  const merged = { ...profile.settings };
  if (patch && typeof patch === 'object') {
    if (MODE_IDS.includes(patch.mode)) merged.mode = patch.mode;
    if (Object.prototype.hasOwnProperty.call(DIFFICULTY, patch.difficulty)) merged.difficulty = patch.difficulty;
    for (const key of ['sound', 'effects', 'contrast']) {
      if (patch[key] !== undefined) merged[key] = !!patch[key];
    }
    if (patch.volume !== undefined) {
      const vol = Number(patch.volume);
      if (Number.isFinite(vol)) merged.volume = Math.max(0, Math.min(1, vol));
    }
  }
  profile.settings = sanitizeSettings(merged);
  save();
  return profile.settings;
}

export function unlock(level) {
  const target = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  if (target > profile.unlocked.length + 1) return;
  while (profile.unlocked.length < target) profile.unlocked.push(profile.unlocked.length + 1);
  save();
}

export function setStars(level, stars) {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  const st = Math.max(1, Math.min(3, Math.floor(Number(stars) || 1)));
  if ((profile.stars[lv] || 0) < st) {
    profile.stars[lv] = st;
    if (lv < MAX_LEVEL) unlock(lv + 1);
    save();
    return true;
  }
  return false;
}

export function setBest(mode, score) {
  if (!MODE_IDS.includes(mode)) return false;
  const value = Math.max(0, Math.floor(Number(score) || 0));
  const prev = profile.best[mode] || 0;
  if (value > prev) {
    profile.best[mode] = value;
    if (!profile.modeStats[mode]) profile.modeStats[mode] = { played: 0, wins: 0, best: 0, score: 0 };
    profile.modeStats[mode].best = value;
    save();
    return true;
  }
  return false;
}

export function addStats(patch) {
  Object.entries(patch || {}).forEach(([key, value]) => {
    if (!(key in profile.stats)) return;
    const add = Number(value);
    if (Number.isFinite(add) && add > 0) profile.stats[key] += Math.floor(add);
  });
  save();
}

export function recordMode(mode, patch = {}) {
  if (!MODE_IDS.includes(mode)) return;
  if (!profile.modeStats[mode]) profile.modeStats[mode] = { played: 0, wins: 0, best: 0, score: 0 };
  const entry = profile.modeStats[mode];
  for (const key of ['played', 'wins', 'best', 'score']) {
    const value = Number(patch[key]);
    if (!Number.isFinite(value) || value <= 0) continue;
    if (key === 'best') entry.best = Math.max(entry.best, Math.floor(value));
    else entry[key] += Math.floor(value);
  }
  if (profile.modesPlayed.indexOf(mode) < 0) profile.modesPlayed.push(mode);
  save();
}

export function achievement(id) {
  if (!id || profile.achievements[id]) return false;
  profile.achievements[id] = Date.now();
  save();
  return true;
}

export function addXp(amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  if (!gain) return profile.xp;
  profile.xp = Math.min(1e9, profile.xp + gain);
  save();
  return profile.xp;
}

export function rankFor(xp = profile.xp) {
  const value = Math.max(0, Number(xp) || 0);
  let index = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (value >= RANKS[i].min) index = i;
  }
  const current = RANKS[index];
  const next = RANKS[index + 1] || null;
  return { index, key: current.key, min: current.min, next: next ? next.min : null, progress: next ? Math.min(1, (value - current.min) / (next.min - current.min)) : 1 };
}

export function getDaily(date = new Date()) {
  return profile.daily[dateKey(date)] || null;
}

export function setDaily(result, date = new Date()) {
  const key = dateKey(date);
  const prev = profile.daily[key] || null;
  const entry = {
    level: Math.max(1, Math.min(MAX_LEVEL, Math.floor(result.level || 1))),
    seed: Math.max(0, Math.floor(result.seed || 0)),
    stars: Math.max(1, Math.min(3, Math.floor(result.stars || 1))),
    score: Math.max(0, Math.floor(result.score || 0)),
    completedAt: Date.now()
  };
  const merged = prev ? {
    level: entry.level,
    seed: entry.seed,
    stars: Math.max(prev.stars, entry.stars),
    score: Math.max(prev.score, entry.score),
    completedAt: prev.completedAt
  } : entry;
  profile.daily[key] = merged;
  const keys = Object.keys(profile.daily).sort();
  if (keys.length > 60) delete profile.daily[keys[0]];
  // Daily streak: consecutive local dates.
  const previousDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12);
  const prevKey = dateKey(previousDate);
  if (profile.streak.lastDate !== key) {
    profile.streak.count = profile.streak.lastDate === prevKey ? profile.streak.count + 1 : 1;
    profile.streak.lastDate = key;
  }
  save();
  return { record: merged, isNewBest: !prev || entry.score > prev.score, firstToday: !prev };
}

export function resetAll() {
  profile = defaultProfile();
  save();
  return profile;
}

export { SAVE_KEY, LEGACY_KEY, normalizeProfile };
