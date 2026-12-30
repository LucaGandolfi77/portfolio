/* Pinball Classic 3D — versioned local preferences and table records */

import { TABLES } from './tables.js';

export const PREFS_KEY = 'pf.pinball-classic.prefs';
export const PROFILE_KEY = 'pf.pinball-classic.profile';

export const QUALITIES = Object.freeze(['high', 'balanced', 'low']);
export const CAMERAS = Object.freeze(['classic', 'cabinet', 'close']);

export function defaultPrefs() {
  return {
    quality: 'high',
    camera: 'classic',
    sound: true,
    reducedMotion: false
  };
}

export function normalizePrefs(raw) {
  const fallback = defaultPrefs();
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch (err) { return fallback; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fallback;
  return {
    quality: QUALITIES.includes(data.quality) ? data.quality : fallback.quality,
    camera: CAMERAS.includes(data.camera) ? data.camera : fallback.camera,
    sound: data.sound === undefined ? fallback.sound : Boolean(data.sound),
    reducedMotion: data.reducedMotion === undefined ? fallback.reducedMotion : Boolean(data.reducedMotion)
  };
}

export function emptyTableProfile() {
  return { best: 0, plays: 0, top: [], missions: {} };
}

export function defaultProfile() {
  const tables = {};
  for (const table of TABLES) tables[table.id] = emptyTableProfile();
  return { version: 1, tables, circuitBest: 0, circuits: 0 };
}

export function normalizeProfile(raw) {
  const fallback = defaultProfile();
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch (err) { return fallback; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fallback;
  const profiles = data.tables && typeof data.tables === 'object' ? data.tables : {};
  const tables = {};
  for (const table of TABLES) {
    const source = profiles[table.id] && typeof profiles[table.id] === 'object' ? profiles[table.id] : {};
    const best = Number.isFinite(Number(source.best)) ? Math.max(0, Math.trunc(Number(source.best))) : 0;
    const plays = Number.isFinite(Number(source.plays)) ? Math.max(0, Math.trunc(Number(source.plays))) : 0;
    const top = Array.isArray(source.top)
      ? source.top.filter((v) => Number.isFinite(Number(v)) && Number(v) > 0).map((v) => Math.trunc(Number(v))).sort((a, b) => b - a).slice(0, 5)
      : [];
    const missions = {};
    if (source.missions && typeof source.missions === 'object') {
      for (const mission of table.missions) {
        if (source.missions[mission.id]) missions[mission.id] = true;
      }
    }
    tables[table.id] = { best, plays, top, missions };
  }
  return {
    version: 1,
    tables,
    circuitBest: Number.isFinite(Number(data.circuitBest)) ? Math.max(0, Math.trunc(Number(data.circuitBest))) : 0,
    circuits: Number.isFinite(Number(data.circuits)) ? Math.max(0, Math.trunc(Number(data.circuits))) : 0
  };
}

export function recordScore(profile, tableId, score, sessionMissions = []) {
  const next = normalizeProfile(profile);
  const table = TABLES.find((entry) => entry.id === tableId);
  if (!table || !next.tables[table.id]) return { profile: next, record: false, best: 0 };
  const entry = next.tables[table.id];
  const value = Math.max(0, Math.trunc(Number(score) || 0));
  entry.plays += 1;
  const isRecord = value > entry.best;
  if (isRecord) entry.best = value;
  entry.top = [...entry.top, value].filter((v) => v > 0).sort((a, b) => b - a).slice(0, 5);
  for (const mission of sessionMissions) {
    if (mission && mission.done) entry.missions[mission.id] = true;
  }
  return { profile: next, record: isRecord, best: entry.best, table: table.id };
}

export function recordCircuit(profile, total) {
  const next = normalizeProfile(profile);
  const value = Math.max(0, Math.trunc(Number(total) || 0));
  next.circuits += 1;
  next.circuitBest = Math.max(next.circuitBest, value);
  return next;
}

export function missionSummary(profile, tableId) {
  const table = TABLES.find((entry) => entry.id === tableId);
  if (!table) return { done: 0, total: 0 };
  const saved = profile && profile.tables && profile.tables[table.id] ? profile.tables[table.id].missions : {};
  return {
    done: table.missions.filter((mission) => saved && saved[mission.id]).length,
    total: table.missions.length
  };
}

function safeGet(key) {
  try { return localStorage.getItem(key); } catch (err) { return null; }
}

function safeSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch (err) { return false; }
}

export function loadPrefs() {
  return normalizePrefs(safeGet(PREFS_KEY));
}

export function savePrefs(prefs) {
  safeSet(PREFS_KEY, JSON.stringify(normalizePrefs(prefs)));
}

export function loadProfile() {
  return normalizeProfile(safeGet(PROFILE_KEY));
}

export function saveProfile(profile) {
  safeSet(PROFILE_KEY, JSON.stringify(normalizeProfile(profile)));
}
