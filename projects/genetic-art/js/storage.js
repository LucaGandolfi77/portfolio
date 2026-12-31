/* Genetic Art — versioned local profile (v2), legacy migration, sanitization and lineage cap */
import { LS_KEY, LEGACY_KEYS, MAX_SEG, MAX_LINEAGE, DEFAULT_SETTINGS, SPEEDS } from './config.js';
import { repairGenome, hasActiveRows, featuresOf, fitnessOf, nameOf, domHueOf } from './genome.js';
import { clamp } from './rng.js';

const num = (v, d = 0, min = 0, max = 1e12) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

export function defaultSettings() {
  return { ...DEFAULT_SETTINGS };
}

export function makeDefaultSave() {
  return {
    v: 2,
    lineage: { individuals: [], nextId: 1, gen: 0 },
    taste: [1, 1, 1, 1, 1, 1],
    favs: [],
    diorama: [],
    settings: defaultSettings()
  };
}

export function sanitizeTaste(raw) {
  const out = [1, 1, 1, 1, 1, 1];
  if (!Array.isArray(raw)) return out;
  for (let i = 0; i < 6; i++) out[i] = clamp(num(raw[i], 1, 0.15, 3), 0.15, 3);
  return out;
}

export function sanitizeSettings(raw) {
  const out = defaultSettings();
  if (!raw || typeof raw !== 'object') return out;
  out.mutRate = clamp(num(raw.mutRate, out.mutRate, 0.05, 0.8), 0.05, 0.8);
  out.pop = Math.round(clamp(num(raw.pop, out.pop, 4, 12), 4, 12));
  out.sound = typeof raw.sound === 'boolean' ? raw.sound : out.sound;
  const speed = Number(raw.speed);
  out.speed = SPEEDS.includes(speed) ? speed : SPEEDS.reduce((best, s) => (Math.abs(s - speed) < Math.abs(best - speed) ? s : best), out.speed);
  return out;
}

export function sanitizeIndividual(raw, fallbackId = 1) {
  if (!raw || typeof raw !== 'object') return null;
  const id = Math.floor(num(raw.id, fallbackId, 1, 1e9));
  if (!id) return null;
  const rawG = raw.g || raw.genome;
  if (!rawG || typeof rawG.length !== 'number' || !hasActiveRows(rawG)) return null;
  const g = repairGenome(rawG);
  const fe = featuresOf(g);
  const f = raw.f === undefined ? fitnessOf(fe, [1, 1, 1, 1, 1, 1]) : clamp(num(raw.f, 0, 0, 1), 0, 1);
  const parents = Array.isArray(raw.p) ? raw.p.filter((v) => Number.isFinite(Number(v))).map((v) => Math.floor(Number(v))).slice(0, 2) : [];
  const gen = Math.floor(num(raw.gen, 0, 0, 1e6));
  const domHue = raw.domHue === undefined ? domHueOf(g) : clamp(num(raw.domHue, 160, 0, 360), 0, 360);
  const ind = {
    id, g: Array.from(g), p: parents, n: typeof raw.n === 'string' && raw.n.trim() ? raw.n.slice(0, 60) : nameOf(g),
    gen, f, fe, domHue
  };
  if (raw.fx && Array.isArray(raw.fx.mutated)) {
    ind.fx = { mutated: raw.fx.mutated.filter((v) => Number.isInteger(v) && v >= 0 && v < MAX_SEG).slice(0, MAX_SEG) };
  }
  return ind;
}

export function sanitizeLineage(raw) {
  const out = { individuals: [], nextId: 1, gen: 0 };
  const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.individuals) ? raw.individuals : []);
  const seen = new Set();
  let maxId = 0;
  for (const entry of list) {
    const ind = sanitizeIndividual(entry, maxId + 1);
    if (!ind || seen.has(ind.id)) continue;
    seen.add(ind.id);
    maxId = Math.max(maxId, ind.id);
    out.individuals.push(ind);
  }
  out.individuals.sort((a, b) => a.id - b.id);
  out.nextId = Math.max(Math.floor(num(raw && raw.nextId, 1, 1)), maxId + 1);
  out.gen = Math.max(Math.floor(num(raw && raw.gen, 0)), ...out.individuals.map((i) => i.gen), 0);
  return out;
}

export function capLineage(individuals, favs, diorama, maxInd = MAX_LINEAGE) {
  if (individuals.length <= maxInd) return individuals.slice();
  const keep = new Set([...favs, ...diorama]);
  const byId = new Map(individuals.map((i) => [i.id, i]));
  const out = [];
  for (const id of keep) if (byId.has(id)) out.push(byId.get(id));
  const rest = individuals.filter((i) => !keep.has(i.id)).sort((a, b) => b.id - a.id);
  for (const ind of rest) {
    if (out.length >= maxInd) break;
    out.push(ind);
  }
  return out.sort((a, b) => a.id - b.id);
}

export function sanitizeSave(raw) {
  const base = makeDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  base.taste = sanitizeTaste(raw.taste);
  base.settings = sanitizeSettings(raw.settings);
  const lineage = sanitizeLineage(raw.lineage || raw);
  const ids = new Set(lineage.individuals.map((i) => i.id));
  let favs = [...new Set(Array.isArray(raw.favs) ? raw.favs.map(Number).filter((v) => ids.has(v)) : [])];
  let diorama = [...new Set(Array.isArray(raw.diorama) ? raw.diorama.map(Number).filter((v) => ids.has(v)) : [])].slice(0, 24);
  const individuals = capLineage(lineage.individuals, favs, diorama, MAX_LINEAGE);
  const kept = new Set(individuals.map((i) => i.id));
  favs = favs.filter((id) => kept.has(id));
  diorama = diorama.filter((id) => kept.has(id));
  const nextId = Math.max(lineage.nextId, ...individuals.map((i) => i.id + 1), 1);
  const gen = Math.max(lineage.gen, ...individuals.map((i) => i.gen), 0);
  return {
    v: 2,
    lineage: { individuals, nextId, gen },
    taste: base.taste,
    favs,
    diorama,
    settings: base.settings
  };
}

function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

export function migrateLegacy() {
  const lineage = readJSON(LEGACY_KEYS.lineage, null);
  const taste = readJSON(LEGACY_KEYS.taste, null);
  const favs = readJSON(LEGACY_KEYS.favs, null);
  const diorama = readJSON(LEGACY_KEYS.diorama, null);
  const settings = readJSON(LEGACY_KEYS.settings, null);
  const used = [lineage, taste, favs, diorama, settings].some((v) => v !== null);
  if (!used) return null;
  return sanitizeSave({
    lineage: lineage || { individuals: [], nextId: 1, gen: 0 },
    taste, favs, diorama, settings: settings || {}
  });
}

export function loadSave() {
  let stored = null;
  try { stored = readJSON(LS_KEY, null); } catch (e) { stored = null; }
  if (stored) return { data: sanitizeSave(stored), migrated: false };
  const legacy = migrateLegacy();
  if (legacy) {
    const ok = saveProfile(legacy);
    if (ok) {
      for (const key of Object.values(LEGACY_KEYS)) {
        try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
      }
    }
    return { data: legacy, migrated: true };
  }
  return { data: makeDefaultSave(), migrated: false };
}

export function saveProfile(data) {
  const clean = sanitizeSave(data);
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(clean));
    return true;
  } catch (e) {
    // Quota exceeded: trim the lineage to favorites + diorama + newest 60 and retry.
    try {
      for (const key of Object.values(LEGACY_KEYS)) {
        try { localStorage.removeItem(key); } catch (e2) { /* ignore */ }
      }
      const reduced = sanitizeSave(clean);
      reduced.lineage.individuals = capLineage(reduced.lineage.individuals, reduced.favs, reduced.diorama, 60);
      const kept = new Set(reduced.lineage.individuals.map((i) => i.id));
      reduced.favs = reduced.favs.filter((id) => kept.has(id));
      reduced.diorama = reduced.diorama.filter((id) => kept.has(id));
      localStorage.setItem(LS_KEY, JSON.stringify(reduced));
      return true;
    } catch (e3) {
      return false;
    }
  }
}
