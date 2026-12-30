/* Arena Royale 2 — settings, profile, missions/secrets persistence and validation */

import { BOT_COUNT, DIFFICULTY_IDS, SKINS, difficultyDef } from './config.js';
import { createMissionsState, sanitizeMissionsState, applyMissionEvent, applyDailyEvent, normalizeDaily, levelForXp } from './missions.js';
import { sanitizeSecrets, sanitizeSkins } from './secrets.js';

const PROFILE_KEY = 'ar2.profile.v2';
const STATS_KEY = 'ar2.stats.v1';
const SOUND_KEY = 'ar2.sound.v1';
const LANG_KEY = 'ar2.lang.v1';

function read(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch (e) { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
}
const num = (v, d, min = 0, max = 1e12) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

export function todayKey(now = Date.now()) {
  const d = new Date(now);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function emptyDifficultyStats() {
  const out = {};
  for (const id of DIFFICULTY_IDS) out[id] = { matches: 0, wins: 0, kills: 0, bestPlace: 99, maxStreak: 0 };
  return out;
}

export function makeProfile() {
  return {
    v: 2,
    xp: 0,
    difficulty: 'normal',
    skin: 'standard',
    aimAssist: true,
    missions: createMissionsState(),
    activeMission: 'first-blood',
    secrets: [],
    skins: ['standard'],
    daily: { date: '', missionId: '', count: 0, done: false },
    stats: {
      matches: 0, wins: 0, kills: 0,
      bestPlace: 99, maxStreak: 0,
      byDifficulty: emptyDifficultyStats()
    }
  };
}

function sanitizeProfile(raw) {
  const clean = makeProfile();
  if (!raw || typeof raw !== 'object') return clean;
  clean.xp = Math.floor(num(raw.xp, 0, 0, 1e9));
  clean.difficulty = DIFFICULTY_IDS.includes(raw.difficulty) ? raw.difficulty : 'normal';
  clean.aimAssist = typeof raw.aimAssist === 'boolean' ? raw.aimAssist : true;
  clean.missions = sanitizeMissionsState(raw.missions);
  clean.activeMission = typeof raw.activeMission === 'string' ? raw.activeMission : 'first-blood';
  clean.secrets = sanitizeSecrets(raw.secrets);
  clean.skins = sanitizeSkins(raw.skins);
  clean.skin = clean.skins.includes(raw.skin) ? raw.skin : 'standard';
  clean.daily = normalizeDaily(raw.daily, raw.daily && raw.daily.date ? raw.daily.date : '');
  if (raw.stats && typeof raw.stats === 'object') {
    clean.stats.matches = Math.floor(num(raw.stats.matches, 0));
    clean.stats.wins = Math.floor(num(raw.stats.wins, 0));
    clean.stats.kills = Math.floor(num(raw.stats.kills, 0));
    clean.stats.bestPlace = num(raw.stats.bestPlace, 99, 1, 99);
    clean.stats.maxStreak = Math.floor(num(raw.stats.maxStreak, 0));
    if (raw.stats.byDifficulty && typeof raw.stats.byDifficulty === 'object') {
      for (const id of DIFFICULTY_IDS) {
        const s = raw.stats.byDifficulty[id];
        if (!s || typeof s !== 'object') continue;
        clean.stats.byDifficulty[id] = {
          matches: Math.floor(num(s.matches, 0)),
          wins: Math.floor(num(s.wins, 0)),
          kills: Math.floor(num(s.kills, 0)),
          bestPlace: num(s.bestPlace, 99, 1, 99),
          maxStreak: Math.floor(num(s.maxStreak, 0))
        };
      }
    }
  }
  return clean;
}

function loadProfile() {
  const stored = read(PROFILE_KEY, null);
  if (stored) return sanitizeProfile(stored);
  const legacy = read(STATS_KEY, null);
  const profile = makeProfile();
  if (legacy && typeof legacy === 'object') {
    profile.stats.matches = Math.floor(num(legacy.matches, 0));
    profile.stats.wins = Math.floor(num(legacy.wins, 0));
    profile.stats.kills = Math.floor(num(legacy.kills, 0));
    profile.stats.bestPlace = num(legacy.bestPlace, BOT_COUNT + 1, 1, 99);
    profile.stats.maxStreak = Math.floor(num(legacy.maxStreak, 0));
  }
  return profile;
}

export let profile = loadProfile();
export const stats = profile.stats;
export function getProfile() { return profile; }

export function saveProfile() {
  profile.stats = stats;
  write(PROFILE_KEY, profile);
  write(STATS_KEY, {
    matches: stats.matches, wins: stats.wins, kills: stats.kills,
    bestPlace: stats.bestPlace, maxStreak: stats.maxStreak
  });
  return true;
}
export function saveStats() { return saveProfile(); }

export function setDifficulty(id) {
  profile.difficulty = DIFFICULTY_IDS.includes(id) ? id : 'normal';
  saveProfile();
  return profile.difficulty;
}
export function getDifficulty() { return profile.difficulty; }
export function difficultyConfig() { return difficultyDef(profile.difficulty); }

export function setSkin(id) {
  if (SKINS[id] && profile.skins.includes(id)) {
    profile.skin = id;
    saveProfile();
    return true;
  }
  return false;
}
export function getSkin() { return profile.skin; }
export function unlockSkin(id) {
  if (!SKINS[id] || profile.skins.includes(id)) return false;
  profile.skins.push(id);
  saveProfile();
  return true;
}
export function setAimAssist(value) { profile.aimAssist = !!value; saveProfile(); }
export function getAimAssist() { return profile.aimAssist; }

export function setActiveMission(id) {
  if (typeof id === 'string' && id) {
    profile.activeMission = id;
    saveProfile();
  }
  return profile.activeMission;
}

export function addXp(amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  const before = levelForXp(profile.xp);
  profile.xp += gain;
  const after = levelForXp(profile.xp);
  saveProfile();
  return { gained: gain, levelBefore: before, levelAfter: after, leveled: after > before };
}

export function recordMissionCompletion(mission, difficultyId = profile.difficulty) {
  const result = addXp(Math.round((mission.xp || 0) * (difficultyDef(difficultyId).xpMul || 1)));
  if (mission.skin) unlockSkin(mission.skin);
  return result;
}

export function applyEventToProfile(event) {
  const completed = applyMissionEvent(profile.missions, event);
  const date = todayKey();
  const dailyResult = applyDailyEvent(profile.daily, date, event);
  profile.daily = dailyResult.daily;
  saveProfile();
  return { completed, dailyCompleted: dailyResult.completed, dailyTemplate: dailyResult.template };
}

export function getDaily(date = todayKey()) {
  return normalizeDaily(profile.daily, date);
}
export function saveDaily(daily) {
  profile.daily = daily;
  saveProfile();
}
export function setSecrets(list) {
  profile.secrets = sanitizeSecrets(list);
  saveProfile();
}
export function setSkins(list) {
  profile.skins = sanitizeSkins(list);
  if (!profile.skins.includes(profile.skin)) profile.skin = 'standard';
  saveProfile();
}

export function recordMatch({ place, kills, won, difficulty = profile.difficulty, xp = 0 }) {
  const safePlace = Math.max(1, Math.round(Number(place) || 1));
  const safeKills = Math.max(0, Math.floor(Number(kills) || 0));
  stats.matches++;
  stats.kills += safeKills;
  if (won) stats.wins++;
  if (safePlace < stats.bestPlace) stats.bestPlace = safePlace;
  const by = stats.byDifficulty && stats.byDifficulty[difficulty];
  if (by) {
    by.matches++;
    by.kills += safeKills;
    if (won) by.wins++;
    if (safePlace < by.bestPlace) by.bestPlace = safePlace;
  }
  let xpResult = null;
  if (xp > 0) xpResult = addXp(xp);
  saveProfile();
  return xpResult;
}

/* ---------------- settings (legacy keys kept compatible) ---------------- */

let soundOn = read(SOUND_KEY, true);
if (typeof soundOn !== 'boolean') soundOn = true;
let lang = read(LANG_KEY, null);
if (lang !== 'en' && lang !== 'it') {
  try { lang = (localStorage.getItem('site_lang') || 'it').slice(0, 2) === 'en' ? 'en' : 'it'; }
  catch (e) { lang = 'it'; }
}

export function getSound() { return soundOn; }
export function setSound(value) { soundOn = !!value; write(SOUND_KEY, soundOn); }
export function getLang() { return lang; }
export function setLang(value) {
  lang = value === 'en' ? 'en' : 'it';
  write(LANG_KEY, lang);
  try { localStorage.setItem('site_lang', lang); } catch (e) { /* ignore */ }
}
