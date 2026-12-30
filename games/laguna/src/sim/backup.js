/**
 * A copy of the game as a file, and back. Nothing in a file is trusted: a fresh state is filled only with
 * known names and plain numbers, then played for a moment, and only then replaces the current game.
 */
import { Sim, VERSION, BELL, NODES } from './sim.js';
import { KEY, SPARE, migrate, check } from './save.js';
import * as W from './world.js';
import { MATERIALS, OBJECTS } from '../data/items.js';
import { SPECIES, PLANTS } from '../data/species.js';
import { FOLK, SIX, LINES } from '../data/people.js';
import { QUESTS, OPTIONS } from '../data/quests.js';
import { STEPS } from '../data/story.js';
import { FEASTS, NOTES, POINTS } from '../data/feasts.js';
import { EVENTS } from '../data/events.js';
import { WORKS } from '../data/works.js';

export const BEFORE = 'laguna.save.v1.before', MAX = 400000;
const NODE = new Set(NODES.map((n) => n.id)), WEATHER = ['sereno', 'velato', 'pioggia', 'nebbia', 'vento', 'temporale', 'neve'];
const num = (v, a, b, d = a) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), int = (v, a, b, d = a) => Math.round(num(v, a, b, d));
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {}), arr = (a, n = 200) => (Array.isArray(a) ? a.slice(0, n) : []);
/** Keeps only the entries whose key passes, each value put through f. */
const only = (o, ok, f) => { const out = {}; for (const [k, v] of Object.entries(obj(o))) if (ok(k)) { const q = f(v, k); if (q !== undefined) out[k] = q; } return out; };
const names = (a, ok) => [...new Set(arr(a).filter((k) => typeof k === 'string' && ok(k)))], word = (k) => /^[a-z]\w{0,30}$/i.test(k) && !(k in Object.prototype);
const count = (v) => int(v, 0, 9999), folk = (k) => FOLK.includes(k);

/** A work is chosen, drying or done, never two of these. */
function works(w) {
  const ok = (k) => has(WORKS, k), done = only(w.done, ok, (v) => int(v, 1, 99999)), one = (k) => (ok(k) && !done[k] ? k : null), night = one(w.night), on = night ? null : one(w.on);
  const given = only(w.given, (k) => ok(k) && !done[k], (g, k) => only(g, (m) => has(WORKS[k].cost, m), (n, m) => int(n, 0, WORKS[k].cost[m]))); if (on) given[on] ||= {};
  return { on, night, given, done, said: names(w.said, (k) => !!done[k]) };
}
export function clean(d) {
  const p = obj(d.player), day = int(d.day, 1, 99999), jr = (k) => has(SPECIES, k) || has(PLANTS, k);
  const s = {
    v: VERSION, seed: int(d.seed, 0, 4294967295), rng: int(d.rng, 0, 4294967295), day, phase: int(d.phase, 0, 3), t: num(d.t, 0, BELL - 1), level: int(d.level, 0, 2, 1), wheel: !!d.wheel, season: int(d.season, 0, 3), weather: WEATHER.includes(d.weather) ? d.weather : 'sereno',
    player: { x: num(p.x, -W.HALF + 1, W.HALF - 1, W.PLACES.molo[0]), z: num(p.z, -W.HALF + 1, W.HALF - 1, W.PLACES.molo[1]), dir: num(p.dir, -10, 10, 0), in: !!p.in },
    inv: only(d.inv, (k) => has(MATERIALS, k), count), knots: count(d.knots), known: names(d.known, (k) => has(OBJECTS, k)), store: only(d.store, (k) => has(OBJECTS, k), count), nid: 1, taken: only(d.taken, (k) => NODE.has(k), (v) => (v === 2 ? 2 : 1)),
    placed: arr(d.placed, 600).filter((o) => o && has(OBJECTS, o.k)).map((o, i) => ({ id: i + 1, k: o.k, x: num(o.x, -W.HALF, W.HALF, 0), z: num(o.z, -W.HALF, W.HALF, 0), r: num(o.r, -10, 10, 0), in: !!o.in })),
    journal: only(d.journal, jr, (j) => ({ n: count(obj(j).n), strokes: int(obj(j).strokes, 1, 3), day: int(obj(j).day, 1, 99999), phase: int(obj(j).phase, 0, 3), level: int(obj(j).level, 0, 2), season: int(obj(j).season, 0, 3) })),
    step: int(d.step, 0, STEPS.length - 1), flags: only(d.flags, word, (v, k) => (k === 'campana' ? (['piazza', 'faro', 'borgo'].includes(v) ? v : undefined) : k === 'fineDay' ? int(v, 1, 99999) : v ? 1 : undefined)),
    arcs: only(d.arcs, (k) => SIX.includes(k), (v) => int(v, 0, 2)), bottles: names(d.bottles, (k) => k === 'relitto' || SIX.includes(k)), aff: only(d.aff, folk, count), talked: only(d.talked, folk, () => 1),
    seen: only(d.seen, folk, (a, k) => arr(a).filter((i) => Number.isInteger(i) && i >= 0 && i < LINES[k].length)),
    wishes: arr(d.wishes, 4).filter((w) => w && SIX.includes(w.who)).map((w) => ({ who: w.who, level: int(w.level, 0, 2), met: !!w.met, ...(w.past ? { past: true } : {}) })), met: names(d.met, folk),
    errands: arr(d.errands, 3).filter((e) => e && SIX.includes(e.who) && (e.kind === 'draw' ? has(SPECIES, e.x) : e.kind === 'bring' && has(MATERIALS, e.x))).map((e) => ({ who: e.who, kind: e.kind, x: e.x, n: int(e.n, 1, 9), ...(e.told ? { told: 1 } : {}) })),
    log: only(d.log, word, count), docks: ['paese', ...names(d.docks, (k) => k !== 'paese' && W.DOCKS.some((q) => q.id === k))], auto: !!d.auto, held: !!d.held, stats: { gathered: 0, built: 0, drawn: 0, turns: 0, time: 0, ...only(d.stats, word, (v) => num(v, 0, 1e9)) },
    q: only(d.q, (k) => has(QUESTS, k), (q, id) => {
      const st = QUESTS[id].stages, end = int(obj(q).end, 0, 99999), at = end ? st.length : int(obj(q).st, 0, st.length - 1), g = st[at];
      return { st: at, done: g ? names(q.done, (k) => (g.list || g.who || []).includes(k)) : [], ...(end ? { end } : {}), ...(obj(q).told ? { told: int(q.told, 0, 99999) } : {}) };
    }),
    feasts: only(d.feasts, (k) => has(FEASTS, k), (f) => ({ n: count(obj(f).n), day: int(obj(f).day, 0, 99999), done: names(obj(f).done, (k) => has(POINTS, k)), end: int(obj(f).end, 0, 99999) })),
    ev: has(EVENTS, obj(d.ev).id) ? { id: d.ev.id, on: d.ev.on ? 1 : 0, done: names(d.ev.done, (k) => EVENTS[d.ev.id].list.includes(k)) } : null, evs: only(d.evs, (k) => has(EVENTS, k), (e) => ({ n: count(obj(e).n), done: count(obj(e).done) })), ...(Array.isArray(d.deck) ? { deck: names(d.deck, (k) => has(EVENTS, k)) } : {}),
    notes: [...new Set(arr(d.notes).filter((i) => Number.isInteger(i) && i >= 0 && i < NOTES.length))], tide: has(POINTS, d.tide) && /^(cassa|foglio|lucciola)\d$/.test(d.tide) ? d.tide : null,
    bond: only(d.bond, folk, (b) => ({ n: int(obj(b).n, 0, 2), gift: int(obj(b).gift, 0, 99999), v: count(obj(b).v) })), heart: names(d.heart, folk).slice(0, 2), visit: folk(obj(d.visit).who) ? { who: d.visit.who, day: int(d.visit.day, 0, 99999), ...(d.visit.met ? { met: 1 } : {}) } : null, works: works(obj(d.works))
  };
  s.nid = s.placed.length + 1; s.track = has(s.q, d.track) && !s.q[d.track].end ? d.track : null;
  s.pact = Array.isArray(d.pact) && d.pact.length === 4 ? d.pact.map((n) => int(n, 0, 2)) : null; if (s.step >= STEPS.indexOf('festa') && !s.pact) s.pact = [2, 0, 1, 1];
  if (s.step >= STEPS.indexOf('bottiglie')) while (s.wishes.length < 4) s.wishes.push({ who: SIX.find((w) => !s.wishes.some((q) => q.who === w)), level: 1, met: false });
  for (const k of ['arcDay', 'rung']) if (d[k]) s[k] = int(d[k], 0, 99999);
  if (!s.player.in && !W.passable(W.cellOf(s.player.x, s.player.z), s.level)) { const c = W.nearestOpen(s.player.x, s.player.z, s.level); s.player.x = W.cellX(c); s.player.z = W.cellZ(c); }
  return s;
}
export const pack = (save, now = Date.now()) => JSON.stringify({ game: 'mezzacqua', v: VERSION, at: now, save });
/** Reads a file: { save, at } or { error: 'bad' | 'newer' }. Never touches the storage. */
export function open(text) {
  try {
    if (typeof text !== 'string' || text.length > MAX) return { error: 'bad' };
    const f = JSON.parse(text); if (obj(f).game !== 'mezzacqua') return { error: 'bad' };
    if (num(f.v, 0, 1e6, 0) > VERSION || num(obj(f.save).v, 0, 1e6, 0) > VERSION) return { error: 'newer' };
    if (!check(f.save)) return { error: 'bad' };
    const save = clean(migrate(f.save)), sim = new Sim(save.seed, JSON.parse(JSON.stringify(save)));
    for (let i = 0; i < 40; i++) { sim.tick(0.1); sim.focus(); } sim.wait();
    return { save, at: num(f.at, 0, 8e15, 0) };
  } catch { return { error: 'bad' }; }
}
/** Puts a game in place of the current one, which stays aside. All or nothing. */
export function swap(storage, save) {
  const old = storage.getItem(KEY), spare = storage.getItem(SPARE), aside = storage.getItem(BEFORE), put = (k, v) => (v === null ? storage.removeItem(k) : storage.setItem(k, v));
  try { put(SPARE, null); put(BEFORE, old); put(KEY, JSON.stringify(save)); return true; } catch { try { put(KEY, old); put(BEFORE, aside); put(SPARE, spare); } catch { /* what was there is still there */ } return false; }
}
/** The game that was set aside, if it can still be read. */
export function aside(storage) { try { const d = JSON.parse(storage.getItem(BEFORE)); return check(d) ? migrate(d) : null; } catch { return null; } }
