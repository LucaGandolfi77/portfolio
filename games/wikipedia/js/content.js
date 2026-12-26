// Joins the atlas, the measurements and the hand-written texts.
import { ATLAS, BY_ID, CATEGORIES } from '../data/atlas.js';
import { HUBS } from '../data/hubs.js';
import { MEASURED, PERIOD } from '../data/measured.js';
import { TEXTS } from '../data/clues.js';
import { buildGraph } from './core/game.js';

export { ATLAS, BY_ID, CATEGORIES, PERIOD };
/** Atlas plus junctions: everything the Route mode can show. */
export const ANY = new Map([...ATLAS, ...HUBS].map((a) => [a.id, a]));
export const CORE = ATLAS.filter((a) => a.core);
export const EXTRA = ATLAS.filter((a) => !a.core);
const col = { it: 1, en: 2 };
export const views = {
  it: (id) => MEASURED[id]?.[1][1] ?? null,
  en: (id) => MEASURED[id]?.[2][1] ?? null
};
export function articleTitle(id, lang) { return MEASURED[id]?.[col[lang]][0] || ANY.get(id)[lang].article; }
export function linksOf(id, lang) { return (MEASURED[id]?.[col[lang]][2] || '').split(' ').filter(Boolean); }
const linkSets = {};
export function related(lang) {
  linkSets[lang] ||= new Map(ATLAS.map((a) => [a.id, new Set(linksOf(a.id, lang))]));
  return (a, b) => (linkSets[lang].get(a).has(b) ? 1 : 0) + (linkSets[lang].get(b).has(a) ? 1 : 0);
}
const graphs = {};
/** Route graph of one language, or 'both': links present in both editions. */
export function graph(which) {
  return graphs[which] ||= buildGraph([...ANY.keys()], which === 'both'
    ? (id) => { const en = new Set(linksOf(id, 'en')); return linksOf(id, 'it').filter((x) => en.has(x)); }
    : (id) => linksOf(id, which));
}
/** Hand-written clues, hardest first, ending with the one-line description. */
export function cluesOf(id, lang) { return [...TEXTS[id][lang].clues, BY_ID.get(id)[lang].line]; }
export function factOf(id, lang) { return TEXTS[id]?.[lang].fact || ''; }
export function names(id, lang) { return [BY_ID.get(id)[lang].label, articleTitle(id, lang)]; }
