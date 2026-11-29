/* ============================================================
   Dietro il Banco — how good the drink is (pure)
   ============================================================ */
import { TOOL_FOR, WORK } from './data.js';
import { total } from './bar.js';

export const STAR_AT = [40, 65, 85];
export const starsOf = (score) => STAR_AT.filter((s) => score >= s).length;

/**
 * notes: [{ key, bottle?, got?, want? }] keyed into strings.js (judge.*).
 * A perfect drink scores 100.
 */
export function judge(recipe, b, { waited = 0 } = {}) {
  let score = 100;
  const notes = [];
  const lose = (n, note) => { score -= n; notes.push(note); };
  if (b.glass !== recipe.glass) lose(15, { key: 'glass' });
  if (b.ice !== recipe.ice) lose(10, { key: recipe.ice ? 'noIce' : 'ice' });
  const tool = TOOL_FOR[recipe.method];
  if (b.tool !== tool) lose(20, { key: 'method' });
  else if (tool !== 'glass') {
    const [lo, hi] = WORK[recipe.method].band;
    if (b.worked < lo) lose(10, { key: recipe.method === 'shake' ? 'underShake' : 'underStir' });
    else if (b.worked > hi) lose(8, { key: 'watered' });
  }
  const poured = { ...b.inGlass };
  for (const [k, v] of Object.entries(b.inTool)) poured[k] = (poured[k] || 0) + v;
  const want = Object.fromEntries([...recipe.parts, ...recipe.top]);
  for (const [id, cl] of recipe.parts) {
    const got = poured[id] || 0;
    if (got < 0.3) { lose(20, { key: 'missing', bottle: id }); continue; }
    const err = Math.abs(got - cl) / cl;
    if (err > 0.12) lose(Math.min(18, Math.round(err * 40)), { key: got > cl ? 'tooMuch' : 'tooLittle', bottle: id, got, want: cl });
  }
  for (const [id, cl] of recipe.top) {
    const got = poured[id] || 0;
    if (got < 0.3) { lose(15, { key: 'missing', bottle: id }); continue; }
    if (got < cl * 0.6 || got > cl * 1.6) lose(6, { key: got > cl ? 'tooMuch' : 'tooLittle', bottle: id, got, want: cl });
    // fizz in a shaker goes flat and can blow the lid
    if (tool !== 'glass' && b.intoTool.includes(id)) lose(12, { key: recipe.method === 'shake' ? 'fizzShaken' : 'fizzStirred', bottle: id });
  }
  for (const [id, got] of Object.entries(poured)) if (!want[id] && got > 0.3) lose(15, { key: 'extra', bottle: id });
  if (recipe.garnish && b.garnish !== recipe.garnish) lose(5, { key: b.garnish ? 'wrongGarnish' : 'noGarnish' });
  if (!recipe.garnish && b.garnish) lose(3, { key: 'wrongGarnish' });
  if (!total(b.inGlass)) lose(100, { key: 'empty' });
  score = Math.max(0, Math.min(100, Math.round(score)));
  const stars = starsOf(score);
  // a quick, good drink earns a better tip
  const tip = stars ? Math.round((stars * 1.5 + (waited < 45 ? 1 : 0)) * 10) / 10 : 0;
  return { score, stars, notes, tip };
}

/** An evening is passed with enough drinks of at least one star. */
export function evening(results, orders) {
  const good = results.filter((r) => r.stars >= 1).length;
  const avg = results.reduce((s, r) => s + r.stars, 0) / Math.max(1, orders);
  const passed = good >= Math.ceil(orders * 0.6);
  const stars = !passed ? 0 : avg >= 2.6 ? 3 : avg >= 2 ? 2 : 1;
  return { good, passed, stars, tips: Math.round(results.reduce((s, r) => s + r.tip, 0) * 10) / 10 };
}
