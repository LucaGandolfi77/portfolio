/* AlcoTracker — local state, legacy migration and backup validation */

import { grams, toMs, normalizeLimit, BETA, PROFILE_BOUNDS, MAX_ITEMS } from './model.js';
import { DRINKS, FOODS, foodForFactor } from './drinks.js';

export const APP_ID = 'alcohol-tracker';
export const STATE_KEY = 'pf.alcohol-tracker.state';
export const LEGACY_V2_KEY = 'alcotracker_v2';
export const LEGACY_V1_KEY = 'alcotracker_v1';
export const LEGACY_KEYS = Object.freeze([LEGACY_V2_KEY, LEGACY_V1_KEY]);
export const QUALITIES = Object.freeze(['high', 'balanced', 'low']);
export const MAX_CUSTOM_DRINKS = 30;
export const MAX_FAVS = 40;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function isObj(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parseJson(raw) {
  if (isObj(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return isObj(parsed) ? parsed : null;
  } catch (err) {
    return null;
  }
}

export function sanitizeText(value, max = 80) {
  return Array.from(String(value == null ? '' : value)
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim())
    .slice(0, max)
    .join('');
}

export function sanitizeEmoji(value, fallback = '🍺') {
  const text = Array.from(String(value == null ? '' : value).replace(/[<>]/g, '').trim());
  if (!text.length || text.length > 4) return fallback;
  return text.join('');
}

export function defaultPrefs() {
  return { limit: 0.5, quality: 'high', reducedMotion: false };
}

export function normalizePrefs(raw) {
  const src = isObj(raw) ? raw : {};
  return {
    limit: normalizeLimit(src.limit),
    quality: QUALITIES.includes(src.quality) ? src.quality : 'high',
    reducedMotion: src.reducedMotion === undefined ? false : Boolean(src.reducedMotion)
  };
}

export function normalizeProfileState(raw) {
  const src = isObj(raw) ? raw : {};
  const pick = (value, [min, max], integer = false) => {
    if (value === '' || value == null) return '';
    const num = Number(value);
    if (!Number.isFinite(num) || num < min || num > max) return '';
    return integer ? Math.trunc(num) : num;
  };
  return {
    sex: src.sex === 'female' ? 'female' : 'male',
    weight: pick(src.weight, PROFILE_BOUNDS.weight),
    height: pick(src.height, PROFILE_BOUNDS.height),
    age: pick(src.age, PROFILE_BOUNDS.age, true),
    metab: Object.prototype.hasOwnProperty.call(BETA, src.metab) ? src.metab : 'medium'
  };
}

export function hasCompleteProfile(profile) {
  const p = normalizeProfileState(profile);
  return p.weight !== '' && p.height !== '' && p.age !== '';
}

export function normalizeItem(raw, index = 0, customDrinks = []) {
  if (!isObj(raw)) return null;
  const ms = toMs(raw.t);
  if (!Number.isFinite(ms)) return null;
  const t = new Date(ms).toISOString();
  const baseId = sanitizeText(raw.id, 64).replace(/\s+/g, '_');
  if (raw.food) {
    const f = Number(raw.foodFactor);
    const factor = Number.isFinite(f) ? clamp(f, 0.6, 1) : 0.8;
    return {
      id: baseId || `food_${ms}_${index}`,
      food: true,
      foodFactor: factor,
      em: '🍽️',
      grams: 0,
      t
    };
  }
  const vol = Number(raw.vol);
  const abv = Number(raw.abv);
  let volume = Number.isFinite(vol) && vol > 0 && vol <= 5000 ? vol : null;
  let alcohol = Number.isFinite(abv) && abv >= 0 && abv <= 100 ? abv : null;
  let g = 0;
  if (volume != null && alcohol != null) {
    g = grams(volume, alcohol);
  } else {
    const legacyGrams = Number(raw.grams);
    if (Number.isFinite(legacyGrams) && legacyGrams > 0) {
      // Recover volume/ABV defaults for very old rows that only stored grams.
      volume = 330;
      alcohol = Math.round((legacyGrams / (330 * 0.789)) * 10000) / 100;
      g = legacyGrams;
    }
  }
  if (!(g > 0) || volume == null || alcohol == null) return null;
  const customId = typeof raw.customId === 'string' ? raw.customId : '';
  const drinkId = DRINKS.some((d) => d.id === raw.drinkId)
    ? raw.drinkId
    : customId && customDrinks.some((d) => d.id === customId)
      ? customId
      : (typeof raw.drinkId === 'string' && raw.drinkId.startsWith('custom:') ? sanitizeText(raw.drinkId, 64) : '');
  const fallback = DRINKS.find((d) => d.id === drinkId) || customDrinks.find((d) => d.id === drinkId);
  return {
    id: baseId || `drink_${ms}_${index}`,
    food: false,
    drinkId: drinkId || undefined,
    customId: customId || undefined,
    em: sanitizeEmoji(raw.em, fallback ? fallback.em : '🍺'),
    nm: sanitizeText(raw.nm, 80) || (fallback && fallback.nm) || sanitizeText(fallback && fallback.key, 80) || 'Drink',
    vol: volume,
    abv: alcohol,
    grams: g,
    t
  };
}

export function normalizeCustomDrinks(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < raw.length && out.length < MAX_CUSTOM_DRINKS; i += 1) {
    const entry = raw[i];
    if (!isObj(entry)) continue;
    const nm = sanitizeText(entry.nm, 60);
    const vol = Number(entry.vol);
    const abv = Number(entry.abv);
    if (!nm || !Number.isFinite(vol) || vol <= 0 || vol > 5000 || !Number.isFinite(abv) || abv < 0 || abv > 100) continue;
    let id = sanitizeText(entry.id, 48).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) id = `custom_${i + 1}`;
    if (!id.startsWith('custom_')) id = `custom_${id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      nm,
      em: sanitizeEmoji(entry.em, '🍹'),
      vol,
      abv,
      grams: grams(vol, abv),
      custom: true,
      img: 'assets/drinks/spirits.webp'
    });
  }
  return out;
}

export function normalizeItems(raw, customDrinks = []) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < raw.length; i += 1) {
    const item = normalizeItem(raw[i], i, customDrinks);
    if (!item) continue;
    let id = item.id;
    let suffix = 1;
    while (seen.has(id)) {
      suffix += 1;
      id = `${item.id}_${suffix}`;
    }
    item.id = id;
    seen.add(id);
    out.push(item);
  }
  out.sort((a, b) => toMs(a.t) - toMs(b.t) || a.id.localeCompare(b.id));
  return out.length > MAX_ITEMS ? out.slice(out.length - MAX_ITEMS) : out;
}

export function normalizeFavs(raw, customDrinks = []) {
  if (!Array.isArray(raw)) return [];
  const valid = new Set();
  for (const d of DRINKS) valid.add(`drink:${d.id}`);
  for (const d of customDrinks) valid.add(`custom:${d.id}`);
  for (const f of FOODS) valid.add(`food:${f.factor}`);
  const out = [];
  for (const entry of raw) {
    let key = String(entry == null ? '' : entry);
    // Legacy favourites stored array indices (drink:0, food:1).
    const legacyDrink = /^drink:(\d+)$/.exec(key);
    const legacyFood = /^food:(\d+)$/.exec(key);
    if (legacyDrink) key = DRINKS[Number(legacyDrink[1])] ? `drink:${DRINKS[Number(legacyDrink[1])].id}` : '';
    else if (legacyFood) key = FOODS[Number(legacyFood[1])] ? `food:${FOODS[Number(legacyFood[1])].factor}` : '';
    if (!key || !valid.has(key) || out.includes(key)) continue;
    out.push(key);
    if (out.length >= MAX_FAVS) break;
  }
  return out;
}

export function normalizeState(raw) {
  const src = isObj(raw) ? raw : {};
  const profileSource = isObj(src.profile) ? src.profile : src;
  const customDrinks = normalizeCustomDrinks(src.customDrinks);
  return {
    version: 2,
    profile: normalizeProfileState(profileSource),
    items: normalizeItems(src.items, customDrinks),
    favs: normalizeFavs(src.favs, customDrinks),
    customDrinks,
    prefs: normalizePrefs(src.prefs)
  };
}

export function defaultState() {
  return {
    version: 2,
    profile: { sex: 'male', weight: '', height: '', age: '', metab: 'medium' },
    items: [],
    favs: [],
    customDrinks: [],
    prefs: defaultPrefs()
  };
}

function legacyState(raw) {
  const src = isObj(raw) ? raw : {};
  return normalizeState({
    profile: {
      sex: src.sex,
      weight: src.weight,
      height: src.height,
      age: src.age,
      metab: src.metab
    },
    items: src.items,
    favs: src.favs,
    customDrinks: [],
    prefs: src.prefs
  });
}

export function parseStoredState(rawState, rawLegacyV2, rawLegacyV1) {
  const current = parseJson(rawState);
  if (current) return { state: normalizeState(current), migratedFrom: null };
  const v2 = parseJson(rawLegacyV2);
  if (v2) return { state: legacyState(v2), migratedFrom: LEGACY_V2_KEY };
  const v1 = parseJson(rawLegacyV1);
  if (v1) return { state: legacyState(v1), migratedFrom: LEGACY_V1_KEY };
  return { state: defaultState(), migratedFrom: null };
}

function safeGet(storage, key) {
  try {
    return storage ? storage.getItem(key) : null;
  } catch (err) {
    return null;
  }
}

export function loadState(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  return parseStoredState(
    safeGet(store, STATE_KEY),
    safeGet(store, LEGACY_V2_KEY),
    safeGet(store, LEGACY_V1_KEY)
  );
}

export function saveState(state, storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const normalized = normalizeState(state);
  try {
    if (!store) return false;
    store.setItem(STATE_KEY, JSON.stringify(normalized));
    return true;
  } catch (err) {
    return false;
  }
}

export function serializeBackup(state, now = new Date()) {
  return JSON.stringify({
    app: APP_ID,
    format: 1,
    exportedAt: new Date(now).toISOString(),
    state: normalizeState(state)
  }, null, 2);
}

export function parseBackup(input) {
  let data = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch (err) {
      return null;
    }
  }
  if (!isObj(data)) return null;
  if (data.app === APP_ID && isObj(data.state)) return normalizeState(data.state);
  if (isObj(data.profile) && Array.isArray(data.items)) return normalizeState(data);
  return null;
}

export function foodLabelKey(factor) {
  return foodForFactor(factor).key;
}
