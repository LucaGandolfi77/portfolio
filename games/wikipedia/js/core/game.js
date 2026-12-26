// Question building and scoring. Pure functions: no DOM, no network, no clock.
import { rank, hash } from './rng.js';

export const TIME = { duel: 12000, clues: 60000, route: 120000 };

// ---------- duel: which article is read more? ----------
// Difficulty is the ratio between the two read counts; near-ties never appear.
export const DUEL_STEPS = [[8, 60], [6, 40], [4.5, 20], [3.5, 10], [2.8, 7], [2.2, 5], [1.9, 4], [1.6, 3], [1.45, 2.4], [1.3, 2]];
export const MIN_RATIO = 1.3;

export function ratioOf(a, b) { return Math.max(a, b) / Math.max(1, Math.min(a, b)); }

/** views: id => number (or null when unknown: never used). ok: extra pair test. */
export function buildDuels(pool, views, seed, steps = DUEL_STEPS, { avoid = new Set(), ok = () => true } = {}) {
  const usable = pool.filter((a) => views(a.id) > 0);
  const order = rank(usable, seed + ':duel');
  const fresh = [...order.filter((a) => !avoid.has(a.id)), ...order.filter((a) => avoid.has(a.id))];
  const used = new Set(), out = [];
  for (const [lo, hi] of steps) {
    let found = null;
    for (let widen = 1; !found && widen < 6; widen += 1) {
      for (const a of fresh) {
        if (used.has(a.id)) continue;
        const b = fresh.find((x) => {
          if (x.id === a.id || used.has(x.id)) return false;
          const r = ratioOf(views(a.id), views(x.id));
          return r >= Math.max(MIN_RATIO, lo / widen) && r <= hi * widen && ok(a, x);
        });
        if (b) { found = [a, b]; break; }
      }
    }
    if (!found) break;
    const [a, b] = hash(seed + found[0].id + found[1].id) & 1 ? found : [found[1], found[0]];
    used.add(a.id); used.add(b.id);
    out.push({ a, b, winner: views(a.id) > views(b.id) ? 'a' : 'b', ratio: ratioOf(views(a.id), views(b.id)) });
  }
  return out;
}
export function duelScore(right, timeRatio = 0) { return right ? 100 + Math.round(50 * clamp(timeRatio)) : 0; }

// ---------- clues: name the article ----------
export const CLUE_POINTS = [100, 80, 60, 40, 20];
export const OPTIONS = 6;

/** Options share the category; the most related articles (links) come first. */
export function buildOptions(article, pool, seed, related = () => 0) {
  const same = rank(pool.filter((x) => x.id !== article.id && x.cat === article.cat), seed + article.id);
  same.sort((x, y) => related(article.id, y.id) - related(article.id, x.id));
  const picks = same.slice(0, OPTIONS - 1);
  if (picks.length < OPTIONS - 1) picks.push(...rank(pool.filter((x) => x.cat !== article.cat), seed).slice(0, OPTIONS - 1 - picks.length));
  return rank([article, ...picks], seed + ':order:' + article.id);
}
/** One article per category, never the same category twice in a row of five. */
export function buildClues(pool, seed, count = 5, { avoid = new Set(), related } = {}) {
  const order = rank(pool, seed + ':clues');
  const fresh = [...order.filter((a) => !avoid.has(a.id)), ...order.filter((a) => avoid.has(a.id))];
  const cats = new Set(), out = [];
  for (const a of fresh) {
    if (out.length === count) break;
    if (cats.has(a.cat)) continue;
    cats.add(a.cat);
    out.push({ article: a, options: buildOptions(a, pool, seed, related) });
  }
  return out;
}
/** used = clues opened beyond the first plus wrong answers. */
export function clueScore(used, timeRatio = 0) { return (CLUE_POINTS[used] || 0) + (used < CLUE_POINTS.length ? Math.round(20 * clamp(timeRatio)) : 0); }

// ---------- route: from one article to another through links ----------
export const MAX_LINKS = 8;

/** At most 8 links per article. Rarely linked targets first, so nothing is unreachable. */
export function buildGraph(ids, linksOf) {
  const known = new Set(ids), inbound = new Map(ids.map((id) => [id, 0]));
  for (const id of ids) for (const t of linksOf(id)) if (known.has(t)) inbound.set(t, inbound.get(t) + 1);
  const graph = new Map();
  for (const id of ids) {
    const list = [...new Set(linksOf(id))].filter((t) => known.has(t) && t !== id);
    list.sort((x, y) => inbound.get(x) - inbound.get(y) || (x < y ? -1 : 1));
    graph.set(id, list.slice(0, MAX_LINKS));
  }
  return largestLoop(graph);
}
/** Keep only the articles that can all reach one another: no dead ends, no traps. */
function largestLoop(graph) {
  const left = new Set(graph.keys());
  let best = new Set();
  while (left.size > best.size) {
    const id = left.values().next().value, there = distances(graph, id), back = distancesTo(graph, id);
    const both = new Set([...there.keys()].filter((x) => back.has(x)));
    for (const x of both) left.delete(x);
    if (both.size > best.size) best = both;
  }
  return new Map([...best].map((id) => [id, graph.get(id).filter((t) => best.has(t))]));
}
export function distances(graph, from) {
  const d = new Map([[from, 0]]), q = [from];
  for (let i = 0; i < q.length; i++) for (const n of graph.get(q[i]) || []) if (!d.has(n)) { d.set(n, d.get(q[i]) + 1); q.push(n); }
  return d;
}
export function shortestPath(graph, from, to) {
  const prev = new Map([[from, null]]), q = [from];
  for (let i = 0; i < q.length; i++) {
    if (q[i] === to) break;
    for (const n of graph.get(q[i]) || []) if (!prev.has(n)) { prev.set(n, q[i]); q.push(n); }
  }
  if (!prev.has(to)) return null;
  const path = [];
  for (let c = to; c !== null; c = prev.get(c)) path.unshift(c);
  return path;
}
/** Start/target pairs whose shortest route is exactly `par` links. */
export function buildRoute(graph, par, seed, avoid = new Set()) {
  const ids = [...graph.keys()].map((id) => ({ id }));
  const starts = rank(ids.filter((x) => (graph.get(x.id) || []).length >= 3), seed + ':from');
  for (const s of [...starts.filter((x) => !avoid.has(x.id)), ...starts]) {
    const d = distances(graph, s.id);
    const goal = rank(ids.filter((x) => x.id !== s.id && d.get(x.id) === par), seed + ':to')[0];
    if (goal) return { from: s.id, to: goal.id, par };
  }
  return null;
}
const reverseCache = new WeakMap();
export function distancesTo(graph, to) {
  let rev = reverseCache.get(graph);
  if (!rev) {
    rev = { g: new Map([...graph.keys()].map((k) => [k, []])), d: new Map() };
    for (const [k, l] of graph) for (const t of l) rev.g.get(t).push(k);
    reverseCache.set(graph, rev);
  }
  if (!rev.d.has(to)) rev.d.set(to, distances(rev.g, to));
  return rev.d.get(to);
}
export function routeScore(moves, par, hints = 0, timeRatio = 0) {
  if (!moves) return 0;
  const base = Math.round(100 * par / Math.max(par, moves)) - 15 * hints;
  return Math.max(10, base) + Math.round(20 * clamp(timeRatio));
}

// ---------- the daily tour ----------
export const EPOCH = '2026-12-25';
/** The player's own calendar day: it changes at local midnight. */
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function dayNumber(key) { return Math.round((Date.parse(key + 'T00:00:00Z') - Date.parse(EPOCH + 'T00:00:00Z')) / 864e5) + 1; }

/**
 * Same questions for everyone, in both languages: only pairs with the same
 * winner in both, and a route on links present in both. Bundled data only.
 */
export function buildDaily(key, { core, atlas, views, graph, related }) {
  const seed = 'daily:' + key;
  const duels = buildDuels(atlas, views.it, seed, [[4, 20], [2.4, 6], [1.8, 4], [1.5, 3]], {
    ok: (a, b) => ratioOf(views.en(a.id), views.en(b.id)) >= MIN_RATIO && (views.it(a.id) > views.it(b.id)) === (views.en(a.id) > views.en(b.id))
  });
  const taken = new Set(duels.flatMap((d) => [d.a.id, d.b.id]));
  const clues = buildClues(core.filter((a) => !taken.has(a.id)), seed, 2, { related });
  const route = buildRoute(graph, 3, seed);
  return { key, number: dayNumber(key), duels, clues, route };
}
/** Result to share: shapes and digits only, no titles, so nothing is spoiled. */
export function shareText({ name, number, duels, clues, route, score, url, words }) {
  const sq = duels.map((r) => (r ? '🟢' : '⚪️')).join('');
  const cl = clues.map((n) => (n ? '🔎' + n : '⚪️')).join(' ');
  return `${name} #${number}\n${words.duel} ${sq}\n${words.clues} ${cl}\n${words.route} ${route ? `🔗${route.moves}/${route.par}` : '⚪️'}\n${score} ${words.points}${url ? '\n' + url : ''}`;
}
function clamp(x) { return Math.max(0, Math.min(1, x || 0)); }
