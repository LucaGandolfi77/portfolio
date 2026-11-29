/* ============================================================
   Dietro il Banco — evenings and the saved career (pure)
   ============================================================ */
import { LEVEL, LEVELS, RECIPE, CUSTOMERS } from './data.js';
import { evening as score } from './judge.js';

export const SAVE_KEY = 'dietro-il-banco-v1';
export const DEFAULTS = { unlocked: 1, best: {}, tips: 0, served: 0 };

function shuffle(list, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** The orders of an evening: every recipe of the level once, then repeats. */
export function newEvening(levelId, rnd = Math.random) {
  const lv = LEVEL[levelId];
  const ids = [];
  while (ids.length < lv.orders) ids.push(...shuffle(lv.recipes, rnd));
  const people = shuffle(CUSTOMERS, rnd);
  return { level: lv.id, orders: ids.slice(0, lv.orders).map((id, i) => ({ recipe: id, customer: people[i % people.length] })), i: 0, results: [] };
}

export const current = (ev) => ev.orders[ev.i] || null;
export const recipeOf = (ev) => RECIPE[current(ev)?.recipe];

export function record(ev, result) {
  ev.results.push(result);
  ev.i++;
  return ev.i >= ev.orders.length;
}

/** Closes the evening into the save: unlocks the next one when passed. */
export function close(save, ev) {
  const lv = LEVEL[ev.level];
  const out = score(ev.results, lv.orders);
  save.best[lv.id] = Math.max(save.best[lv.id] || 0, out.stars);
  save.tips = Math.round((save.tips + out.tips) * 10) / 10;
  save.served += ev.results.length;
  if (out.passed && lv.id < LEVELS.length) save.unlocked = Math.max(save.unlocked, lv.id + 1);
  return out;
}

export const recipeName = (id, lang) => RECIPE[id][lang];

export const totalStars = (save) => Object.values(save.best).reduce((s, v) => s + v, 0);
