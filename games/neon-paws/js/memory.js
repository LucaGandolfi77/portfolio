/* Pairs of the Muses: a memory game with eight emblems from old stories. No timer and no lives, only a count of turns to beat if you
   like. Pure: the deck, the flipping rules and the saved bests. The screen is memoryui.js. */
export const SYMBOLS = ['owl', 'lyre', 'laurel', 'horse', 'thread', 'wings', 'apple', 'star'];
export const SIZES = [6, 8], DEFAULT_SIZE = 6, WORDS_AT = 3;
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** The symbols of a game: the first `pairs` of a seeded shuffle of the eight, so each game has different faces. */
export function pickSymbols(pairs, seed = 1) { const r = rng(seed), list = [...SYMBOLS]; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list.slice(0, pairs); }
export function createGame(pairs = DEFAULT_SIZE, seed = 1) {
  const n = SIZES.includes(pairs) ? pairs : DEFAULT_SIZE, r = rng(seed * 7919 + 13), deck = pickSymbols(n, seed).flatMap((s) => [s, s]);
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return { pairs: n, deck, up: [], matched: [], turns: 0, pending: false, done: false };
}
/** Flipping a card. Returns { game, event: 'none' | 'first' | 'match' | 'miss' | 'done', symbol }. A miss leaves both cards up until resolve(). Never mutates. */
export function flip(g, i) {
  if (g.done || g.pending || !(i >= 0 && i < g.deck.length) || g.up.includes(i) || g.matched.includes(i)) return { game: g, event: 'none', symbol: null };
  const up = [...g.up, i]; if (up.length === 1) return { game: { ...g, up }, event: 'first', symbol: g.deck[i] };
  const [a, b] = up, turns = g.turns + 1;
  if (g.deck[a] === g.deck[b]) { const matched = [...g.matched, a, b], done = matched.length === g.deck.length; return { game: { ...g, up: [], matched, turns, done }, event: done ? 'done' : 'match', symbol: g.deck[a] }; }
  return { game: { ...g, up, turns, pending: true }, event: 'miss', symbol: null };
}
/** After a miss, turns the two cards back over. */
export const resolve = (g) => (g.pending ? { ...g, up: [], pending: false } : g);
export const cleanMemory = (m) => { const best = {}; for (const n of SIZES) { const v = m && m.best && m.best[n]; if (Number.isInteger(v) && v >= n && v < 1000) best[n] = v; } return { best, wins: Math.min(9999, Math.max(0, Math.floor(Number.isFinite(m && m.wins) ? m.wins : 0))), size: SIZES.includes(m && m.size) ? m.size : DEFAULT_SIZE }; };
/** Recording a win: { memory, record (a new best?) }. The fewest possible turns is the number of pairs. */
export function recordWin(m, game) { const c = cleanMemory(m), old = c.best[game.pairs], record = !old || game.turns < old; return { memory: { ...c, wins: c.wins + 1, best: record ? { ...c.best, [game.pairs]: game.turns } : c.best }, record }; }
