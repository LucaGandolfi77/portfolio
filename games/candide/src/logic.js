/* The rules of the farm. Pure: takes a state, returns or changes a state, never touches the screen.
   Flowers call the bees (more fruit next door), bitter herbs guard (the beds next door neither dry nor weed),
   fruit feeds the table and the boat. Nothing here can be lost: a dry bed only waits. */
export const SAVE_VERSION = 1, KEY = 'candide.save';
export const PLANTS = {
  chou: 'v', tulipe: 'f', hyacinthe: 'f', rose: 'f', anemone: 'f', renoncule: 'f', auricule: 'f', giroflee_: 'f',
  absinthe: 'h', rue: 'h', sauge: 'h', chardon: 'h', romarin: 'h', ortie: 'h', melisse: 'h',
  oranger: 'p', citronnier: 'p', limettier: 'p', mais: 'p', ananas: 'p', figuier: 'p', grenadier: 'p', cedratier: 'p', pistachier: 'p'
};
/* The eight memories, in the order of the book. Each reading leaves its own seed; Surinam leaves none. */
export const MEM = [
  { id: 'vestfalia', ch: 1, seed: { pangloss: 'rose', martin: 'absinthe', candide: 'oranger' } },
  { id: 'olanda', ch: 3, seed: { pangloss: 'tulipe', martin: 'rue', candide: 'citronnier' } },
  { id: 'lisbona', ch: 5, seed: { pangloss: 'giroflee_', martin: 'ortie', candide: 'limettier' } },
  { id: 'paraguay', ch: 14, seed: { pangloss: 'renoncule', martin: 'chardon', candide: 'mais' } },
  { id: 'eldorado', ch: 17, seed: { pangloss: 'hyacinthe', martin: 'sauge', candide: 'ananas' } },
  { id: 'surinam', ch: 19, seed: null },
  { id: 'parigi', ch: 22, seed: { pangloss: 'auricule', martin: 'romarin', candide: 'figuier' } },
  { id: 'venezia', ch: 24, seed: { pangloss: 'anemone', martin: 'melisse', candide: 'grenadier' } }
];
export const LENSES = ['pangloss', 'martin', 'candide'];
/* What each dish asks: a plant, 'f' any flower, 'h' any herb, 'p' any fruit, 'p3' three different fruits, honey, bread. */
export const DISH = {
  pane: { need: {} }, zuppa: { need: { h: 2 }, model: 'soup' }, minestra: { need: { chou: 2 }, model: 'soup' }, insalata: { need: { f: 1, h: 1 }, model: 'bowl' },
  torta: { need: { p: 2 }, by: 'vestfalia', model: 'tart' }, polenta: { need: { mais: 3 }, model: 'polenta' }, sorbetto: { need: { citronnier: 1, limettier: 1 }, model: 'sorbet' },
  ananas: { need: { ananas: 2 }, model: 'tart' }, macedonia: { need: { p3: 3 }, model: 'bowl' }, tisana: { need: { h: 1, honey: 1 }, model: 'jug' }, pandolce: { need: { honey: 2, p: 1 }, by: 'surinam', model: 'bread' },
  mazzo: { need: { f: 3 }, model: 'vase' }, canditi: { need: { cedratier: 2, pistachier: 2, honey: 1 }, by: 'turco', model: 'candied' }
};
export const ORN = { vasi: 8, casetta: 14, panchina: 26, lanterne: 40, meridiana: 55, altalena: 75, fontana: 110 };
const PAY = { v: 1, f: 2, h: 2, p: 1 };
const BUYERS = 12;

export const rnd = (s) => { s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return s.rng / 4294967296; };
export function fresh(rng = 1759) {
  const s = { v: SAVE_VERSION, rng: rng >>> 0, day: 1, beds: [], seeds: ['chou'], store: {}, honey: 0, coins: 0, mem: {}, lastMem: 0, beats: [], beatDay: 0, dishes: [], orders: [], sold: 0, orn: [], quotes: [], cloth: null, gestures: {}, turco: 0, end: null, stats: { picked: 0, suppers: 0 } };
  for (let i = 0; i < 9; i++) s.beds.push({ plant: null, stage: 0, wet: false, weeds: false });
  Object.assign(s.beds[1], { weeds: true }); Object.assign(s.beds[3], { plant: 'chou', stage: 2, weeds: true }); Object.assign(s.beds[4], { plant: 'chou', stage: 3 }); Object.assign(s.beds[5], { plant: 'chou', stage: 2 }); Object.assign(s.beds[7], { weeds: true });
  return s;
}
export const near = (i) => { const x = i % 3, y = (i / 3) | 0, o = []; if (x) o.push(i - 1); if (x < 2) o.push(i + 1); if (y) o.push(i - 3); if (y < 2) o.push(i + 3); return o; };
export const kind = (p) => PLANTS[p];
const grown = (b, k) => b.plant && b.stage >= 2 && PLANTS[b.plant] === k;
/** A herb next door (or in the bed itself) keeps the soil cool and the weeds away. */
export const guarded = (s, i) => grown(s.beds[i], 'h') || near(i).some((j) => grown(s.beds[j], 'h'));
export const bees = (s, i) => near(i).filter((j) => grown(s.beds[j], 'f')).length;
export const yieldOf = (s, i) => { const b = s.beds[i]; if (!b.plant) return 0; return PLANTS[b.plant] === 'p' ? 1 + Math.min(3, bees(s, i)) : PLANTS[b.plant] === 'v' ? 2 : 1; };
/** What a hand would do here, if it came down now. */
export function verb(s, i) { const b = s.beds[i]; if (b.weeds) return 'weed'; if (!b.plant) return 'plant'; if (b.stage >= 3) return 'pick'; if (!b.wet && !guarded(s, i)) return 'water'; return null; }
export function weed(s, i) { if (!s.beds[i].weeds) return false; s.beds[i].weeds = false; return true; }
export function water(s, i) { const b = s.beds[i]; if (b.wet || b.weeds || !b.plant) return false; return (b.wet = true); }
export function plant(s, i, p) { const b = s.beds[i]; if (!s.seeds.includes(p) || b.weeds) return false; Object.assign(b, { plant: p, stage: 1, wet: false }); return true; }
export function dig(s, i) { const b = s.beds[i]; if (!b.plant) return false; Object.assign(b, { plant: null, stage: 0, wet: false }); return true; }
/** Puts a new plant in a chosen bed: what was ripe there is gathered first, and the weeds go. */
export function settle(s, i, p) { const b = s.beds[i]; if (!s.seeds.includes(p)) return false; b.weeds = false; if (b.stage >= 3) pick(s, i); dig(s, i); return plant(s, i, p); }
/** The bed that would miss least what it has: an empty one, then a cabbage, then a plant that has a twin. */
export function spare(s, p) { const n = (q) => s.beds.filter((b) => b.plant === q).length, cost = (b) => (!b.plant ? 0 : b.plant === 'chou' ? 1 : ['cedratier', 'pistachier'].includes(b.plant) ? 9 : n(b.plant) > 1 ? 2 : 3) + (b.plant === p ? 5 : 0); return s.beds.reduce((k, b, i) => (cost(b) < cost(s.beds[k]) ? i : k), 0); }
export function pick(s, i) { const b = s.beds[i]; if (!b.plant || b.stage < 3 || b.weeds) return 0; const n = yieldOf(s, i); s.store[b.plant] = (s.store[b.plant] || 0) + n; b.stage = 2; s.stats.picked += n; return n; }

/* ---------- who works at what ---------- */
export const done = (s, id) => !!s.mem[id];
export const works = (s) => ({ forno: done(s, 'vestfalia'), stoffa: done(s, 'olanda'), bucato: done(s, 'lisbona'), mercato: done(s, 'paraguay'), palets: done(s, 'eldorado'), miele: done(s, 'surinam'), martin: done(s, 'parigi'), nuovi: done(s, 'venezia') });
export const readings = (s) => { const n = { pangloss: 0, martin: 0, candide: 0 }; for (const m of MEM) { const r = s.mem[m.id]?.read; if (r) n[r]++; } return n; };
/** The next memory, once a night has passed since the last one. */
export function nextMem(s) { const m = MEM.find((x) => !s.mem[x.id]); return m && s.day > s.lastMem ? m.id : null; }
export function remember(s, id, { read = null, gesture = null, seen = [] } = {}) {
  const m = MEM.find((x) => x.id === id), first = !s.mem[id], e = s.mem[id] ||= { read: null, seeds: [], seen: [] }; let seed = null;
  if (first) { s.lastMem = s.day; e.read = m.seed ? read : null; if (gesture) s.gestures[id] = gesture; }
  for (const x of seen) if (!e.seen.includes(x)) e.seen.push(x);
  if (m.seed && read) { seed = m.seed[read]; if (!e.seeds.includes(read)) e.seeds.push(read); if (!s.seeds.includes(seed)) s.seeds.push(seed); }
  if (id === 'paraguay' && first) fillOrders(s); return seed;
}
export const note = (s, q) => { if (s.quotes.includes(q)) return false; s.quotes.push(q); return true; };

/* ---------- the table ---------- */
/* The old Turk's fruit is kept for the supper it was given for. */
const free = (s, p) => s.end || !['cedratier', 'pistachier'].includes(p);
const have = (s, k) => k === 'honey' ? s.honey : 'fhp'.includes(k) && k.length === 1 ? Object.keys(s.store).filter((p) => PLANTS[p] === k && free(s, p)).reduce((n, p) => n + s.store[p], 0) : k === 'p3' ? (Object.keys(s.store).filter((p) => PLANTS[p] === 'p' && s.store[p] > 0 && free(s, p)).length >= 3 ? 3 : 0) : s.store[k] || 0;
export const known = (s, d) => !DISH[d].by || (DISH[d].by === 'turco' ? s.turco >= 2 : done(s, DISH[d].by));
export const missing = (s, d) => Object.entries(DISH[d].need).filter(([k, n]) => have(s, k) < n).map(([k, n]) => [k, n - have(s, k)]);
export const canCook = (s, d) => known(s, d) && !missing(s, d).length;
function take(s, k, n) {
  if (k === 'honey') { s.honey -= n; return; }
  if (k === 'p3') { Object.keys(s.store).filter((p) => PLANTS[p] === 'p' && s.store[p] > 0 && free(s, p)).sort((a, b) => s.store[b] - s.store[a]).slice(0, 3).forEach((p) => s.store[p]--); return; }
  if (PLANTS[k]) { s.store[k] -= n; return; }
  while (n--) { const p = Object.keys(s.store).filter((q) => PLANTS[q] === k && s.store[q] > 0 && free(s, q)).sort((a, b) => s.store[b] - s.store[a])[0]; s.store[p]--; }
}
/** Cooks and returns whether the table had never seen the dish. */
export function cook(s, d) { if (!canCook(s, d)) return null; for (const [k, n] of Object.entries(DISH[d].need)) take(s, k, n); s.stats.suppers++; const first = !s.dishes.includes(d); if (first) s.dishes.push(d); return { first }; }

/* ---------- Cacambo's boat ---------- */
export function fillOrders(s) {
  if (!done(s, 'paraguay')) return; while (s.orders.length < 3) {
    const want = {}, pool = s.seeds.filter((p) => !['cedratier', 'pistachier'].includes(p) || s.end), n = 1 + (rnd(s) < .6 ? 1 : 0); for (let k = 0; k < n; k++) { const p = pool[Math.floor(rnd(s) * pool.length)]; want[p] = Math.min(4, (want[p] || 0) + 1 + Math.floor(rnd(s) * (PLANTS[p] === 'p' ? 3 : 2))); }
    s.orders.push({ who: Math.floor(rnd(s) * BUYERS), want, pay: 2 + Object.entries(want).reduce((a, [p, m]) => a + m * PAY[PLANTS[p]], 0) });
  }
}
export const canSell = (s, o) => Object.entries(o.want).every(([p, n]) => (s.store[p] || 0) >= n);
export function sell(s, k) { const o = s.orders[k]; if (!o || !canSell(s, o)) return 0; for (const [p, n] of Object.entries(o.want)) s.store[p] -= n; s.coins += o.pay; s.sold++; s.orders.splice(k, 1); return o.pay; }
export function decline(s, k) { if (!s.orders[k]) return false; s.orders.splice(k, 1); fillOrders(s); return true; }
/* Brother Giroflée's plane makes everything cheaper. */
export const price = (s, o) => Math.ceil(ORN[o] * (done(s, 'venezia') ? .6 : 1));
export function buy(s, o) { const c = price(s, o); if (s.orn.includes(o) || s.coins < c) return false; s.coins -= c; s.orn.push(o); return true; }

/* ---------- a night ---------- */
export function night(s) {
  const W = works(s), news = { grown: 0, weeds: 0, honey: 0, martin: 0 }, safe = s.beds.map((_, i) => guarded(s, i));
  s.beds.forEach((b, i) => { if (b.plant && !b.weeds && (b.wet || safe[i]) && b.stage < 3) { b.stage++; news.grown++; } b.wet = false; });
  s.beds.forEach((b, i) => { const r = rnd(s); if (!b.weeds && !safe[i] && r < .2 && s.beds.filter((x) => x.weeds).length < 3) { b.weeds = true; news.weeds++; } });
  if (W.martin) for (const b of s.beds) if (b.weeds && news.martin < 2) { b.weeds = false; news.martin++; }
  if (W.miele) { news.honey = 1 + Math.floor(s.beds.filter((b) => grown(b, 'f')).length / 2); s.honey += news.honey; }
  s.day++; fillOrders(s); return news;
}
export const season = (s) => Math.floor((s.day - 1) / 6) % 4;

/* ---------- small scenes between neighbours ---------- */
/* The first in `who` wears the bubble. after: what must have happened; season 0-3; kind: [which plants, how many beds]. */
export const BEATS = [
  { id: 'cipolle', who: ['pangloss', 'vieille'], after: 'olanda' },
  { id: 'torta', who: ['cunegonde', 'cacambo'], after: 'paraguay' },
  { id: 'occhiali', who: ['pangloss', 'martin'], after: 'parigi' },
  { id: 'scommessa', who: ['martin', 'pangloss', 'vieille'], after: 'fine', season: 0 },
  { id: 'ora', who: ['vieille', 'candide'], after: 'fine', season: 1 },
  { id: 'esuli', who: ['cacambo', 'candide', 'martin'], after: 'fine', season: 2 },
  { id: 'neve', who: ['cunegonde', 'candide', 'martin'], after: 'fine', season: 3 },
  { id: 'risposta', who: ['cunegonde', 'candide', 'pangloss'], after: 'lettera' },
  { id: 'pane', who: ['cunegonde', 'candide'], after: 'fine' },
  { id: 'porto', who: ['cacambo', 'candide'], after: 'fine' },
  { id: 'api', who: ['martin', 'cacambo'], after: 'fine', kind: ['f', 2] },
  { id: 'nome', who: ['paquette', 'vieille'], after: 'fine' },
  { id: 'erbe', who: ['vieille', 'martin'], after: 'fine', kind: ['h', 2] },
  { id: 'sgabello', who: ['giroflee', 'vieille'], after: 'fine' },
  { id: 'noccioli', who: ['pangloss', 'candide'], after: 'fine', kind: ['p', 3] }
];
const ripe = (s, b) => (b.after === 'fine' ? !!s.end : b.after === 'lettera' ? !!s.letter : done(s, b.after)) && (b.season === undefined || season(s) === b.season) && (!b.kind || s.beds.filter((x) => x.plant && PLANTS[x.plant] === b.kind[0]).length >= b.kind[1]);
/** The scene waiting this morning, if any: never two on one day, and while the book lasts never two in three days. No dice here. */
export function beatToday(s) { if (s.day < 2 || ['derviche', 'turco'].includes(finaleStep(s))) return null; if (s.beatDay && s.day - s.beatDay < (s.end ? 1 : 3)) return null; return BEATS.find((b) => !s.beats.includes(b.id) && ripe(s, b))?.id || null; }
export function beatSeen(s, id) { if (s.beats.includes(id)) return false; s.beats.push(id); s.beatDay = s.day; return true; }

/* ---------- the end of the book, and what comes after ---------- */
export const allSeen = (s) => MEM.every((m) => s.mem[m.id]);
/** 0 not yet, 1 the dervish, 2 the old Turk has given his two seeds, 3 the last supper has been held. */
export function finaleStep(s) { if (s.end) return 'after'; if (!allSeen(s)) return null; if (s.turco < 1) return s.day > s.lastMem ? 'derviche' : null; if (s.turco < 2) return 'turco'; return canCook(s, 'canditi') ? 'cena' : 'crescere'; }
export function turkGift(s) { s.turco = 2; for (const p of ['cedratier', 'pistachier']) if (!s.seeds.includes(p)) s.seeds.push(p); if (s.honey < 1) s.honey = 1; }
export function ending(s) { const n = readings(s), top = LENSES.reduce((a, b) => (n[b] > n[a] ? b : a), 'pangloss'); return n[top] >= 4 ? top : 'misto'; }
export function finish(s) { s.end = { kind: ending(s), day: s.day }; return s.end; }

/* ---------- saves ---------- */
const MIGRATE = {}; // from version n to n+1, when there will be one
export function load(text) {
  let s; try { s = JSON.parse(text); } catch { return null; } if (!s || typeof s !== 'object' || !(s.v >= 1) || s.v > SAVE_VERSION) return null;
  while (s.v < SAVE_VERSION) { s = MIGRATE[s.v](s); } const f = fresh(), o = { ...f, ...s }; o.beds = f.beds.map((_, i) => { const b = s.beds?.[i] || {}; return { plant: PLANTS[b.plant] ? b.plant : null, stage: PLANTS[b.plant] ? Math.max(1, Math.min(3, b.stage | 0)) : 0, wet: !!b.wet, weeds: !!b.weeds }; });
  o.seeds = [...new Set(['chou', ...(s.seeds || [])])].filter((p) => PLANTS[p]); o.orn = (s.orn || []).filter((x) => x in ORN); o.dishes = (s.dishes || []).filter((x) => x in DISH); o.beats = (Array.isArray(s.beats) ? s.beats : []).filter((x) => BEATS.some((b) => b.id === x)); o.orders = (s.orders || []).filter((x) => x.want && Object.keys(x.want).every((p) => PLANTS[p])); return o;
}
export const dump = (s) => JSON.stringify(s);
