/* The vocabulary of the app: categories, slots, layers, seasons. Pure data and small rules, shared by the UI and the tests. */

export const CATS = ['top', 'bottom', 'skirt', 'dress', 'outer', 'shoes', 'bag', 'hat', 'glasses', 'scarf', 'jewel', 'belt'];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const OCCASIONS = ['everyday', 'work', 'evening', 'sport', 'home'];
/** How many pieces of one kind can be worn together. */
export const ROOM = { top: 2, jewel: 3 };

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));

/** What has to come off when a piece of this kind goes on. */
const CLEARS = { dress: ['top', 'bottom', 'skirt', 'belt'], bottom: ['skirt', 'dress'], skirt: ['bottom', 'dress'], top: ['dress'] };

/** `worn` is a list of {id, cat, ...options}, first = closest to the skin. Tapping a worn piece takes it off. */
export function toggle(worn, piece) {
  if (worn.some((w) => w.id === piece.id)) return worn.filter((w) => w.id !== piece.id);
  const off = new Set(CLEARS[piece.cat] || []); let next = worn.filter((w) => !off.has(w.cat)); const same = next.filter((w) => w.cat === piece.cat), room = ROOM[piece.cat] || 1;
  // a full slot swaps its newest piece; a second top is only added on request, with `layer`
  if (piece.cat === 'top' && same.length && !piece.layer) next = next.filter((w) => w.cat !== 'top'); else if (same.length >= room) next = next.filter((w) => w !== same[same.length - 1]);
  const { layer, ...rest } = piece; return [...next, rest];
}

const LEVEL = { shoes: 10, dress: 22, bottom: 24, skirt: 24, belt: 28, top: 30, jewel: 34, outer: 40, scarf: 44, bag: 50, glasses: 62, hat: 64 };
export const HAIR_LEVEL = 60;
/** Drawing height of one worn piece. Options: tuck (top inside trousers), over (boots over trousers, belt over the top, scarf under the coat = false). */
export function level(w) {
  if (w.cat === 'top' && w.tuck) return 20;
  if (w.cat === 'shoes' && w.over) return 26;
  if (w.cat === 'belt' && w.over) return 33;
  if (w.cat === 'scarf' && w.under) return 36;
  return LEVEL[w.cat] ?? 45;
}
/** Bottom to top, stable: two pieces at the same height keep the order in which they were put on. */
export function layers(worn) { return worn.map((w, i) => ({ w, i, z: level(w) })).sort((a, b) => a.z - b.z || a.i - b.i).map(({ w }) => w); }

export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return day(new Date(y, m - 1, d + n, 12)); };
/** Monday of the week that contains `s`. */
export const monday = (s) => { const [y, m, d] = s.split('-').map(Number), w = new Date(y, m - 1, d, 12).getDay(); return addDays(s, -((w + 6) % 7)); };
export const seasonOf = (s) => { const m = +s.split('-')[1]; return m < 3 || m === 12 ? 'winter' : m < 6 ? 'spring' : m < 9 ? 'summer' : 'autumn'; };

/** Last day each item was worn, from the diary {date, items[]}. */
export function lastWorn(diary) { const m = new Map(); for (const e of diary) for (const id of e.items) if (!m.has(id) || m.get(id) < e.date) m.set(id, e.date); return m; }
const gap = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
/** Items not worn for `days`, longest first. A new item starts counting from the day it was added. */
export function forgotten(items, diary, today, days = 45) {
  const m = lastWorn(diary); return items.map((i) => ({ item: i, days: gap(m.get(i.id) || i.added, today), ever: m.has(i.id) })).filter((x) => x.days >= days).sort((a, b) => b.days - a.days);
}
export const fits = (item, { season, occasion, cat } = {}) => (!cat || item.cat === cat) && (!season || !item.seasons?.length || item.seasons.includes(season)) && (!occasion || !item.occasions?.length || item.occasions.includes(occasion));
