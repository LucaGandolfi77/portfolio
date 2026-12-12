/* Small cosy extras that live beside the story. Pure (no DOM, no three): the cat's name, hats, nook furniture, photo frames, and Dot's diary. */
import { seenCount } from './dreams.js';
import { heartsOf } from './purr.js';

const ORDER = ['rooftop', 'alley', 'market', 'undercroft', 'tower'];
const reached = (snap, id) => { const c = snap.chapter; return ORDER.indexOf(c) >= ORDER.indexOf(id) || ['garden', 'cafe', 'bakery', 'library', 'canal'].includes(c) || !!(snap.flags && snap.flags.finished); };
const favours = (snap) => Object.values(snap.favours || {}).filter((v) => v === 'done').length;

export const NAME_MAX = 14;
export function sanitizeName(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>&"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim(); }

/** Hats: `need` is a pure test on a story snapshot. Worn on the head bone (see world.js setHat). */
export const HATS = {
  beanie: { color: '#ff7a9a', need: () => true },
  bow: { color: '#ff5d8f', need: (s) => favours(s) >= 1 },
  flower: { color: '#ffd45e', need: (s) => ['garden', 'cafe', 'bakery', 'library', 'canal'].includes(s.chapter) },
  wizard: { color: '#6b4fd6', need: (s) => seenCount(s.dreams || []) >= 3 },
  sprout: { color: '#7ed36b', need: (s) => (s.collars || []).length >= 3 },
  crown: { color: '#ffcc33', need: (s) => !!(s.flags && s.flags.finished) },
  laurel: { color: '#6fae5a', need: (s) => (s.riddles || 0) >= 12 },
  deerstalker: { color: '#a07c52', need: (s) => !!(s.case && s.case.solved) },
  nightcap: { color: '#8fa6ff', need: (s) => ['cafe', 'bakery', 'library', 'canal'].includes(s.chapter) || (s.dreams || []).includes('cafe') },
};
export const hatsOwned = (snap) => Object.keys(HATS).filter((h) => HATS[h].need(snap || {}));
export const cleanHat = (h, snap) => (h && HATS[h] && HATS[h].need(snap || {}) ? h : null);

/** Photo mode: frames and stickers. */
export const FRAMES = ['none', 'polaroid', 'hearts', 'stars', 'film'];
export const STICKERS = ['heart', 'star', 'paw', 'fish', 'moon'];

/** Nook furniture. `need` is a test on a story snapshot plus the device-level extras ({ stars, games }). */
export const FURNITURE = {
  cushion: { need: () => true },
  lamp: { need: (s) => (s.memories || []).length >= 1 },
  plant: { need: (s) => ['garden', 'cafe', 'bakery', 'library', 'canal'].includes(s.chapter) },
  rug: { need: (s) => favours(s) >= 1 },
  musicbox: { need: (s) => s.favours && s.favours.musicbox === 'done' },
  radio: { need: (s) => s.favours && s.favours.jukebox === 'done' },
  painting: { need: (s) => s.favours && s.favours.mural === 'done' },
  bookshelf: { need: (s) => seenCount(s.dreams || []) >= 3 },
  teapot: { need: (s) => (s.dreams || []).includes('cafe') || ['cafe', 'bakery', 'library', 'canal'].includes(s.chapter) },
  lights: { need: (s) => !!(s.flags && s.flags.finished) },
  jar: { need: (s, x) => ((x && x.games && x.games.fireflies) || 0) >= 1 },
  bowl: { need: (s, x) => ((x && x.games && x.games.fishing) || 0) >= 1 },
  piano: { need: (s, x) => ((x && x.games && x.games.piano) || 0) >= 1 },
  vase: { need: (s, x) => ((x && x.picks) || 0) >= 3 },
  yarn: { need: (s, x) => ((x && x.games && x.games.yarn) || 0) >= 1 },
};
export const SLOTS = 8;
export const furnitureOwned = (snap, extra) => Object.keys(FURNITURE).filter((f) => FURNITURE[f].need(snap || {}, extra || {}));
/** A tidy placement: only owned pieces, no repeats, at most SLOTS, slots 0..SLOTS-1 (null = empty). */
export function cleanNook(placed, snap, extra) {
  const own = new Set(furnitureOwned(snap, extra)), out = Array(SLOTS).fill(null), used = new Set();
  (Array.isArray(placed) ? placed : []).slice(0, SLOTS).forEach((f, i) => { if (typeof f === 'string' && own.has(f) && !used.has(f)) { out[i] = f; used.add(f); } });
  return out;
}
export function placeFurniture(placed, id, snap, extra) {
  const list = cleanNook(placed, snap, extra); if (!FURNITURE[id] || list.includes(id) || !furnitureOwned(snap, extra).includes(id)) return list;
  const i = list.indexOf(null); if (i < 0) return list; list[i] = id; return list;
}
export const removeFurniture = (placed, id, snap, extra) => cleanNook(placed, snap, extra).map((f) => (f === id ? null : f));
/** Visitors: Tinkers who are close friends come by, in the order they became friends, at most three. */
export function visitors(snap, max = 3) { return Object.entries((snap && snap.friends) || {}).filter(([, v]) => heartsOf(v) >= 3).sort((a, b) => b[1] - a[1]).slice(0, max).map(([k]) => k); }

/** Dot's diary: one page per dream you have had, and a page for each handful of confidences. */
export function diaryPages(snap) {
  const out = [], d = (snap && snap.dreams) || [], n = ((snap && snap.conf) || []).length;
  for (const id of ['rooftop', 'alley', 'market', 'undercroft', 'tower', 'garden', 'cafe', 'epilogue']) if (d.includes(id)) out.push('diary.' + id);
  for (const k of [1, 3, 6, 10]) if (n >= k) out.push('diary.conf' + k);
  return out;
}
export const DIARY_KEYS = ['rooftop', 'alley', 'market', 'undercroft', 'tower', 'garden', 'cafe', 'epilogue', 'conf1', 'conf3', 'conf6', 'conf10'].map((k) => 'diary.' + k);
