/** The saved game: options, one run, what has been seen. Versioned; a broken or foreign file never stops the game. */
import { RECRUITS } from '../data/enemies.js';
import { PLACES } from '../data/places.js';
import { ALBUM } from '../data/album.js';
import { WEAPONS, SPELLS, BODY, UP_COST, UNLOCK, DIFF } from '../data/arms.js';
export const VERSION = 1, KEY = 'rasputin.save';
export const OPT = { lang: null, music: .7, sound: .8, quality: 'auto', shake: 1, calm: false, lefty: false, assist: 1, hints: true };
export const fresh = () => ({ v: VERSION, opt: { ...OPT }, run: null, ends: [], best: {}, album: [], met: [] });
export const newRun = (diff = 'normale') => ({ diff, place: 0, zone: 0, arms: ['olga', 'samovar'], spells: ['brace', 'sguardo', 'cuore'], up: {}, gold: 0, refusals: 0, refusalsLeft: null, cap: null, deaths: 0, choice: {}, stage: 'intro', learned: false, t: 0 });
const num = (v, d, a = 0, b = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export function maxUp(id) { return BODY[id] ? BODY[id].cost.length : 3; }
export function clean(o) {
  const s = fresh(); if (!o || typeof o !== 'object' || !(o.v <= VERSION)) return s; for (const k of Object.keys(OPT)) if (typeof o.opt?.[k] === typeof OPT[k] || (k === 'lang' && ['it', 'en'].includes(o.opt?.lang))) s.opt[k] = o.opt[k]; for (const k of ['music', 'sound', 'shake', 'assist']) s.opt[k] = num(s.opt[k], OPT[k], 0, 1); if (!['auto', 'bassa', 'media', 'alta'].includes(s.opt.quality)) s.opt.quality = 'auto';
  if (Array.isArray(o.ends)) s.ends = o.ends.filter((e) => typeof e === 'string').slice(0, 9); if (Array.isArray(o.album)) s.album = ALBUM.map((c) => c.id).filter((c) => o.album.includes(c)); if (o.best && typeof o.best === 'object') for (const [k, v] of Object.entries(o.best)) if (DIFF[k]) s.best[k] = num(v, 0);
  const r = o.run; if (r && typeof r === 'object' && DIFF[r.diff]) {
    const n = newRun(r.diff); n.place = Math.floor(num(r.place, 0, 0, PLACES.length - 1)); n.zone = Math.floor(num(r.zone, 0, 0, PLACES[n.place].zones.length - 1)); const has = (id) => UNLOCK[id] < n.place + (r.stage === 'hub' ? 1 : 0); const pick = (l, all, d) => { const q = Array.isArray(l) ? [...new Set(l.filter((x) => all[x] && has(x)))] : []; for (const x of d) if (q.length < d.length && !q.includes(x)) q.push(x); return q.slice(0, d.length); }; n.arms = pick(r.arms, WEAPONS, n.arms); n.spells = pick(r.spells, SPELLS, n.spells);
    for (const [k, v] of Object.entries(r.up || {})) if (WEAPONS[k] || SPELLS[k] || BODY[k]) n.up[k] = Math.floor(num(v, 0, 0, maxUp(k))); n.gold = Math.floor(num(r.gold, 0, 0, 99999)); n.refusals = Math.floor(num(r.refusals, 0, 0, 999)); n.refusalsLeft = r.refusalsLeft == null ? null : Math.floor(num(r.refusalsLeft, 0, 0, DIFF[n.diff].refusals + 1)); n.cap = r.cap == null ? null : num(r.cap, 100, 30, 200); n.deaths = Math.floor(num(r.deaths, 0)); n.t = num(r.t, 0); for (const [k, v] of Object.entries(r.choice || {})) if (typeof v === 'string') n.choice[k] = v.slice(0, 20); n.stage = ['intro', 'start', 'fight', 'after', 'hub', 'end'].includes(r.stage) ? r.stage : 'start'; const last = n.place === PLACES.length - 1; if (n.stage === 'hub' && last) n.stage = 'after'; if (n.stage === 'end' && !last) n.stage = 'start'; n.learned = !!r.learned; s.run = n;
  } if (Array.isArray(o.met)) s.met = RECRUITS.filter((k) => o.met.includes(k)); return s;
}
export function load(store = globalThis.localStorage) { try { return clean(JSON.parse(store.getItem(KEY))); } catch { return fresh(); } }
export function save(s, store = globalThis.localStorage) { try { store.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
export const unlocked = (r, id) => UNLOCK[id] < r.place + (r.stage === 'hub' ? 1 : 0);
export const price = (r, id) => { const l = r.up[id] || 0, c = (BODY[id]?.cost || UP_COST)[l]; return l >= maxUp(id) ? null : c; };
export function buy(r, id) { const c = price(r, id); if (c == null || r.gold < c) return false; r.gold -= c; r.up[id] = (r.up[id] || 0) + 1; return true; }
/** equip: replaces the slot that has been held longest */
export function equip(r, id) { const l = WEAPONS[id] ? r.arms : r.spells; if (l.includes(id) || !unlocked(r, id)) return false; l.shift(); l.push(id); return true; }
