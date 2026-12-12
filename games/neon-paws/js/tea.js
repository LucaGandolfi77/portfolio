/* The tea ritual: dry the flowers you have picked on the windowsill and brew them, alone or two together. Sixteen recipes to find
   (plain tea, five single herbs, ten pairs). Nothing is used up and nothing can go wrong. Pure: which herbs you may use, which recipe
   a choice makes, what is found. The screen is teaui.js. */
import { KINDS, cleanSill } from './sill.js';

export const MAX_HERBS = 2, STEEP_SECONDS = 20, WORDS_AT = 6;
/** The recipe key: herbs in the order of KINDS, no repeats, at most two ('' = plain tea). */
export const recipeKey = (herbs) => KINDS.filter((k) => (Array.isArray(herbs) ? herbs : []).includes(k)).slice(0, MAX_HERBS).join('+');
const keys = ['']; for (const a of KINDS) keys.push(a); for (let i = 0; i < KINDS.length; i++) for (let j = i + 1; j < KINDS.length; j++) keys.push(KINDS[i] + '+' + KINDS[j]);
export const RECIPES = keys, TOTAL = keys.length;
/** The herbs you may use: the kinds you have picked at least once. */
export const herbsOwned = (sill) => KINDS.filter((k) => cleanSill(sill).picked[k] > 0);
export const emptyTea = () => ({ found: [], sips: 0 });
export function cleanTea(t) { const found = [...new Set(Array.isArray(t && t.found) ? t.found : [])].filter((k) => typeof k === 'string' && RECIPES.includes(k)); return { found, sips: Math.min(99999, Math.max(0, Math.floor(Number.isFinite(t && t.sips) ? t.sips : 0))) }; }
/** Toggling a herb in your choice: add (up to two) or remove. Unknown or not-owned herbs are ignored. */
export function toggleHerb(chosen, herb, sill) {
  const cur = (Array.isArray(chosen) ? chosen : []).filter((k) => KINDS.includes(k)); if (!herbsOwned(sill).includes(herb)) return cur;
  if (cur.includes(herb)) return cur.filter((k) => k !== herb); return cur.length >= MAX_HERBS ? [...cur.slice(1), herb] : [...cur, herb];
}
/** Brewing: { tea (new state), key, fresh }. Herbs you do not own are left out. Never mutates. */
export function brew(tea, herbs, sill) {
  const own = herbsOwned(sill), key = recipeKey((Array.isArray(herbs) ? herbs : []).filter((h) => own.includes(h))), cur = cleanTea(tea), fresh = !cur.found.includes(key);
  return { tea: { found: fresh ? [...cur.found, key] : cur.found, sips: cur.sips + 1 }, key, fresh };
}
export const foundCount = (tea) => cleanTea(tea).found.length;
export const partsOf = (key) => (key ? key.split('+') : []);
export const keys_ = { adj: (k) => 'tea.adj.' + k, note: (k) => 'tea.note.' + k, mood: (k) => 'tea.mood.' + k };
