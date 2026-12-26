// Everything the player does stays here, in this browser. One key, namespaced
// because the origin is shared by the whole portfolio.
const KEY = 'wikipedia-game:v2';
const OLD = 'wiki_game_records_v1'; // 0.1.0 records: read, never changed
const LANGS = ['it', 'en'];

const fresh = () => ({
  v: 2,
  settings: { lang: null, theme: 'auto', glass: 'full', motion: 'auto', timer: false, live: true, tilt: false, sound: true },
  records: {},   // "duel", "duel+timer"...: { score, max, date }
  found: {},     // article id: day discovered
  recent: [],    // ids shown lately, so questions do not repeat too soon
  daily: {},     // day: { score, max, results }
  seen: {}       // short tutorials already shown
});
function merge(base, extra) {
  for (const k in base) {
    const b = base[k], e = extra?.[k];
    if (e === undefined || e === null) continue;
    if (b && typeof b === 'object' && !Array.isArray(b)) base[k] = typeof e === 'object' && !Array.isArray(e) ? (Object.keys(b).length ? merge({ ...b }, e) : e) : b;
    else if (Array.isArray(b)) base[k] = Array.isArray(e) ? e : b;
    else base[k] = b === null || typeof e === typeof b ? e : b;
  }
  return base;
}
export function load(storage = globalThis.localStorage) {
  let raw = null;
  try { raw = JSON.parse(storage.getItem(KEY)); } catch { /* unreadable: start fresh */ }
  const s = merge(fresh(), raw || {});
  if (!LANGS.includes(s.settings.lang)) {
    let site = null;
    try { site = storage.getItem('site_lang') || storage.getItem('lang'); } catch { /* private mode */ }
    s.settings.lang = LANGS.includes(site) ? site : (globalThis.navigator?.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en';
  }
  return s;
}
export function save(state, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
/** Best scores of version 0.1.0, shown apart: that scale is not comparable. */
export function oldRecords(storage = globalThis.localStorage) {
  try {
    const all = JSON.parse(storage.getItem(OLD)) || {};
    return Object.entries(all).flatMap(([mode, p]) => Object.entries(p || {}).map(([preset, r]) => ({ mode, preset, score: Number(r?.score) || 0, date: r?.date || null }))).filter((r) => r.score > 0);
  } catch { return []; }
}
export function record(state, key, score, max, day) {
  const prev = state.records[key];
  const best = !prev || score > prev.score;
  if (best) state.records[key] = { score, max, date: day };
  return best && score > 0;
}
export function discover(state, ids, day) {
  const added = ids.filter((id) => !state.found[id]);
  for (const id of added) state.found[id] = day;
  state.recent = [...ids, ...state.recent.filter((id) => !ids.includes(id))].slice(0, 70);
  return added;
}
