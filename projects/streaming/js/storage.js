/* Streaming — versioned profile (v3), favorites, history, queue, positions, recent searches and quota-safe cache */
import { CACHE_TTL, MAX_CACHE_ENTRIES, MAX_CACHE_CHARS, SORTS, SPEEDS, CATEGORY_BY_ID } from './config.js';

export const KEY = 'pf.streaming.save.v3';
export const LEGACY_V2_KEY = 'pf.streaming.save.v2';
export const LEGACY_KEY = 'pf.streaming.save.v1';
const SORT_IDS = new Set(SORTS.map((s) => s.id));
const memoryCache = new Map();

const str = (value, max = 300) => (value == null ? '' : String(value)).slice(0, max);
const num = (value, fallback = 0, min = 0, max = 1e12) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function defaults() {
  return {
    v: 3,
    settings: { sort: 'week desc', publicDomain: false, volume: 0.8, speed: 1, lastCategory: 'popular', autoplay: true },
    favorites: [],
    history: [],
    queue: [],
    positions: {},
    recent: [],
    cache: {}
  };
}

export function sanitizeItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = str(raw.id, 120).trim();
  if (!id) return null;
  const source = ['archive', 'youtube', 'direct'].includes(raw.source) ? raw.source : 'archive';
  const item = {
    id,
    title: str(raw.title || id, 240),
    description: str(raw.description, 400),
    creator: str(raw.creator, 120),
    year: str(raw.year, 8),
    downloads: Math.floor(num(raw.downloads, 0)),
    publicDomain: !!raw.publicDomain,
    license: str(raw.license, 200),
    source,
    thumb: str(raw.thumb, 400),
    url: str(raw.url, 600),
    duration: str(raw.duration, 16)
  };
  if (Array.isArray(raw.subjects)) item.subjects = raw.subjects.slice(0, 4).map((s) => str(s, 60));
  if (raw.t != null) item.t = Math.floor(num(raw.t, 0));
  if (Array.isArray(raw.sources)) {
    item.sources = raw.sources.slice(0, 4).map((s) => ({
      name: str(s?.name, 240), url: str(s?.url, 600), size: Math.floor(num(s?.size, 0)),
      format: str(s?.format, 80), duration: str(s?.duration, 16)
    })).filter((s) => s.name && s.url);
  }
  return item;
}

function sanitizeList(raw, max) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const entry of raw) {
    const item = sanitizeItem(entry);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

function sanitizePositions(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const entries = [];
  for (const [id, value] of Object.entries(raw)) {
    const seconds = typeof value === 'object' && value ? Number(value.seconds) : Number(value);
    if (!Number.isFinite(seconds) || seconds <= 0) continue;
    entries.push([str(id, 120), Math.round(seconds * 10) / 10]);
  }
  entries.sort((a, b) => b[1] - a[1]);
  for (const [id, seconds] of entries.slice(0, 80)) out[id] = seconds;
  return out;
}

function sanitizeRecent(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (const value of raw) {
    const term = str(value, 120).trim();
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(term);
    if (out.length >= 6) break;
  }
  return out;
}

function sanitizeCache(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, entry] of Object.entries(raw)) {
    if (!entry || typeof entry !== 'object' || !entry.data || !Array.isArray(entry.data.items)) continue;
    out[str(key, 400)] = {
      at: num(entry.at, 0),
      data: { items: entry.data.items.map(sanitizeItem).filter(Boolean).slice(0, 48), total: Math.floor(num(entry.data.total, 0)) }
    };
  }
  return out;
}

function sanitizeSettings(raw, base) {
  const out = { ...base };
  if (!raw || typeof raw !== 'object') return out;
  if (SORT_IDS.has(raw.sort)) out.sort = raw.sort;
  if (typeof raw.publicDomain === 'boolean') out.publicDomain = raw.publicDomain;
  out.volume = Math.min(1, Math.max(0, num(raw.volume, base.volume)));
  out.speed = SPEEDS.includes(Number(raw.speed)) ? Number(raw.speed) : base.speed;
  if (raw.lastCategory === '' || CATEGORY_BY_ID[raw.lastCategory]) out.lastCategory = raw.lastCategory;
  if (typeof raw.autoplay === 'boolean') out.autoplay = raw.autoplay;
  return out;
}

function fromLegacy(legacy) {
  const base = defaults();
  if (!legacy || typeof legacy !== 'object') return base;
  base.settings = sanitizeSettings(legacy.settings, base.settings);
  base.favorites = sanitizeList(legacy.favorites, 60);
  base.history = sanitizeList(legacy.history, 60);
  base.queue = sanitizeList(legacy.queue, 30);
  base.positions = sanitizePositions(legacy.positions);
  base.recent = sanitizeRecent(legacy.recent);
  base.cache = sanitizeCache(legacy.cache);
  return base;
}

export function sanitizeProfile(raw) {
  const base = defaults();
  if (!raw || typeof raw !== 'object') return base;
  base.settings = sanitizeSettings(raw.settings, base.settings);
  base.favorites = sanitizeList(raw.favorites, 60);
  base.history = sanitizeList(raw.history, 60);
  base.queue = sanitizeList(raw.queue, 30);
  base.positions = sanitizePositions(raw.positions);
  base.recent = sanitizeRecent(raw.recent);
  base.cache = sanitizeCache(raw.cache);
  return base;
}

function readRaw(storage, key) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (e) { return null; }
}

export function migrateProfile(rawV1, rawV2, rawV3) {
  if (rawV3) return sanitizeProfile(rawV3);
  if (rawV2) return fromLegacy(rawV2);
  if (rawV1) return fromLegacy(rawV1);
  return defaults();
}

function read() {
  let storage = null;
  try { storage = typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { storage = null; }
  if (!storage) return defaults();
  const v3 = readRaw(storage, KEY);
  const v2 = readRaw(storage, LEGACY_V2_KEY);
  const v1 = readRaw(storage, LEGACY_KEY);
  return migrateProfile(v1, v2, v3);
}

export let profile = read();

export function pruneCache(now = Date.now(), ttl = CACHE_TTL) {
  const cache = profile.cache;
  let removed = 0;
  for (const [key, entry] of Object.entries(cache)) {
    if (!entry || now - entry.at > ttl) { delete cache[key]; removed++; }
  }
  const entries = Object.entries(cache).sort((a, b) => b[1].at - a[1].at);
  let kept = 0;
  let size = 0;
  for (const [key, entry] of entries) {
    const bytes = JSON.stringify(entry).length + key.length;
    if (kept >= MAX_CACHE_ENTRIES || size + bytes > MAX_CACHE_CHARS) {
      delete cache[key];
      removed++;
      continue;
    }
    kept++;
    size += bytes;
  }
  return removed;
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
    return true;
  } catch (e) {
    // Quota exceeded: drop the search cache and retry.
    if (Object.keys(profile.cache).length) {
      profile.cache = {};
      try {
        localStorage.setItem(KEY, JSON.stringify(profile));
        return true;
      } catch (e2) { /* still failing: fall back to memory cache */ }
    }
    return false;
  }
}

export function getSettings() { return profile.settings; }

export function setSettings(patch) {
  profile.settings = sanitizeSettings({ ...profile.settings, ...patch }, profile.settings);
  save();
  return profile.settings;
}

export function isFavorite(id) { return profile.favorites.some((x) => x.id === id); }

export function toggleFavorite(item) {
  const clean = sanitizeItem(item);
  if (!clean) return false;
  const index = profile.favorites.findIndex((x) => x.id === clean.id);
  if (index >= 0) {
    profile.favorites.splice(index, 1);
    save();
    return false;
  }
  profile.favorites.unshift({ ...clean, t: Date.now() });
  profile.favorites = profile.favorites.slice(0, 60);
  save();
  return true;
}

export function addHistory(item) {
  const clean = sanitizeItem(item);
  if (!clean) return;
  profile.history = profile.history.filter((x) => x.id !== clean.id);
  profile.history.unshift({ ...clean, t: Date.now() });
  profile.history = profile.history.slice(0, 60);
  save();
}

export function clearHistory() { profile.history = []; save(); }
export function clearFavorites() { profile.favorites = []; save(); }

export function queueAdd(item) {
  const clean = sanitizeItem(item);
  if (!clean) return false;
  if (profile.queue.some((x) => x.id === clean.id)) return false;
  profile.queue.push(clean);
  profile.queue = profile.queue.slice(0, 30);
  save();
  return true;
}

export function queueRemove(id) {
  profile.queue = profile.queue.filter((x) => x.id !== id);
  save();
}

export function queueClear() { profile.queue = []; save(); }

export function setPosition(id, seconds) {
  const key = str(id, 120);
  const value = Math.round(num(seconds, 0) * 10) / 10;
  if (!key || value <= 0) return;
  profile.positions[key] = value;
  const entries = Object.entries(profile.positions).sort((a, b) => b[1] - a[1]);
  profile.positions = Object.fromEntries(entries.slice(0, 80));
  save();
}

export function getPosition(id) { return profile.positions[id] || 0; }

export function addRecent(term) {
  const value = str(term, 120).trim();
  if (!value) return false;
  const key = value.toLowerCase();
  profile.recent = [value, ...profile.recent.filter((x) => x.toLowerCase() !== key)].slice(0, 6);
  save();
  return true;
}

export function clearRecent() {
  profile.recent = [];
  save();
}

export function cachePut(key, data, now = Date.now()) {
  if (!key || !data || !Array.isArray(data.items)) return false;
  pruneCache(now);
  const entry = {
    at: now,
    data: { items: data.items.map(sanitizeItem).filter(Boolean).slice(0, 48), total: Math.floor(num(data.total, 0)) }
  };
  profile.cache[key] = entry;
  pruneCache(now);
  const ok = save();
  if (!ok) {
    delete profile.cache[key];
    memoryCache.set(key, entry);
    if (memoryCache.size > MAX_CACHE_ENTRIES) {
      const oldest = memoryCache.keys().next().value;
      memoryCache.delete(oldest);
    }
  }
  return ok;
}

export function cacheGet(key, ttl = CACHE_TTL, now = Date.now()) {
  let hit = profile.cache[key];
  if (!hit) hit = memoryCache.get(key);
  if (!hit) return null;
  if (now - hit.at > ttl) {
    if (profile.cache[key]) delete profile.cache[key];
    if (memoryCache.get(key) === hit) memoryCache.delete(key);
    return null;
  }
  return hit.data;
}

export function clearCache() {
  profile.cache = {};
  memoryCache.clear();
  save();
}
