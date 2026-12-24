/* Versioned save. The save of the first Scalpel 2 is never overwritten: it is
   copied aside once, and the player is told. */
const KEY = 'scalpel2_save', OLD = 'scalpel2_save_v0', V = 2;
export const fresh = () => ({ v: V, set: { lang: null, level: 'mosso', offset: 'normal', left: false, pale: false, calmfx: false, haptics: true, sfx: .8, music: .6 }, done: {}, open: 1, scene: {}, taught: {}, choices: [], vary: {}, ended: false, watch: { day: '', best: 0, days: 0 }, legacy: false, ok: false });
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** Any JSON in, a complete save out. Pure, tested in Node. */
export function migrate(raw) {
  const f = fresh(); let d; try { d = JSON.parse(raw); } catch { return { save: f, old: !!raw }; }
  if (!d || typeof d !== 'object') return { save: f, old: false };
  if (d.v !== V) { // the first game: other operations, other scores. Keep only comfort settings.
    const s = obj(d.settings); if (typeof s.lang === 'string') f.set.lang = s.lang === 'en' ? 'en' : 'it'; if (s.reducedBlood || s.reduceBlood) f.set.pale = true; f.legacy = true; return { save: f, old: true };
  }
  const o = { ...f, ...d, set: { ...f.set, ...obj(d.set) }, watch: { ...f.watch, ...obj(d.watch) }, done: obj(d.done), scene: obj(d.scene), taught: obj(d.taught), vary: obj(d.vary), choices: Array.isArray(d.choices) ? d.choices.filter((c) => typeof c === 'string') : [] };
  o.open = Math.max(1, Math.min(9, Math.round(Number(o.open)) || 1)); if (!['calmo', 'mosso', 'burrasca'].includes(o.set.level)) o.set.level = 'mosso'; if (!['none', 'near', 'normal', 'far'].includes(o.set.offset)) o.set.offset = 'normal';
  for (const k of ['sfx', 'music']) o.set[k] = Math.min(1, Math.max(0, Number(o.set[k]) || 0));
  for (const [k, r] of Object.entries(o.done)) if (!r || typeof r.total !== 'number') delete o.done[k];
  return { save: o, old: false };
}
export function load() { const raw = get(KEY), { save, old } = migrate(raw); if (old && raw && !get(OLD)) put(OLD, raw); if (old) put(KEY, JSON.stringify(save)); return save; }
export const store = (s) => put(KEY, JSON.stringify(s));

/** Records a finished operation; keeps the best score but always the latest choices. */
export function record(s, id, r, level, last = 9, n = 1) {
  const p = s.done[id], best = !p || r.total >= p.total; const names = r.choices.map((c) => `${c.id}_${c.pick}`), own = new Set(r.choices.map((c) => c.id));
  s.done[id] = best ? { total: r.total, rank: r.rank, level, scar: r.scar, plays: (p?.plays || 0) + 1 } : { ...p, plays: p.plays + 1 };
  s.choices = s.choices.filter((c) => !own.has(c.split('_')[0])).concat(names); s.open = Math.max(s.open, Math.min(last, n + 1)); return best && !!p;
}
export const mean = (s) => { const v = Object.values(s.done); return v.length ? v.reduce((a, r) => a + r.total, 0) / v.length : 0; };
