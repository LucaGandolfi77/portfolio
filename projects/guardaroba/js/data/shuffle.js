/* Outfit suggestions: many random draws, scored for colour, season and variety; one of the best wins. */
import { fits, seasonOf } from './model.js';
import { harmony } from './colour.js';

const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
/** Which pieces to look for in a given season. */
function draw(by, season, rnd) {
  const cold = season === 'winter' ? 0.95 : season === 'autumn' ? 0.7 : season === 'spring' ? 0.35 : 0.03, out = [], some = (c, p) => { if (by[c]?.length && rnd() < p) out.push(pick(by[c], rnd)); };
  const two = by.top?.length && (by.bottom?.length || by.skirt?.length), one = by.dress?.length;
  if (one && (!two || rnd() < 0.25)) out.push(pick(by.dress, rnd));
  else { if (by.top?.length) out.push(pick(by.top, rnd)); const low = [...(by.bottom || []), ...(by.skirt || [])]; if (low.length) out.push(pick(low, rnd)); }
  some('shoes', 1); some('outer', cold); some('scarf', cold * 0.45); some('bag', 0.6); some('belt', out.some((i) => i.cat === 'bottom') ? 0.3 : 0); some('hat', 0.2); some('jewel', 0.35); some('glasses', season === 'summer' ? 0.5 : 0.2);
  return out;
}
const WEIGHT = ['dress', 'outer', 'top', 'bottom', 'skirt', 'shoes', 'scarf', 'bag', 'hat', 'belt'];
export function score(list, { recent = new Set(), last = new Map(), today = '' } = {}) {
  const c = list.filter((i) => i.colours?.length && WEIGHT.includes(i.cat)).sort((a, b) => WEIGHT.indexOf(a.cat) - WEIGHT.indexOf(b.cat)).map((i) => i.colours[0].hex); let s = harmony(c);
  for (const i of list) { if (recent.has(i.id)) s -= 0.05; const d = last.get(i.id); if (!d) s += 0.012; else if (today && d === today) s -= 0.04; }
  return s;
}
/** @returns list of items, or [] when there is nothing to combine. `seen` holds keys of outfits already offered. */
export function suggest(items, { season, occasion, today, last, recent, seen = new Set(), keep = [] } = {}, rnd = Math.random) {
  const S = season || (today ? seasonOf(today) : null), by = {}, held = new Set(keep.map((k) => k.cat));
  for (const i of items) if (fits(i, { season: S, occasion })) (by[i.cat] ||= []).push(i);
  for (const c of held) delete by[c]; if (held.has('dress')) for (const c of ['top', 'bottom', 'skirt', 'belt']) delete by[c]; else if (['top', 'bottom', 'skirt'].some((c) => held.has(c))) delete by.dress;
  if (held.has('bottom')) delete by.skirt; if (held.has('skirt')) delete by.bottom;
  const all = []; for (let n = 0; n < 90; n++) { const l = [...keep, ...draw(by, S, rnd)]; if (!l.length) return []; const key = l.map((i) => i.id).sort().join(); all.push({ l, key, s: score(l, { recent, last, today }) - (seen.has(key) ? 0.6 : 0) + rnd() * 0.05 }); }
  return all.sort((a, b) => b.s - a.s)[0].l;
}
export const keyOf = (list) => list.map((i) => i.id).sort().join();
