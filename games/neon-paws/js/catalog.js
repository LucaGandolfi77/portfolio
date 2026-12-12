/* The Cat-alogue: famous cats from myth and books, found as you play. Each one has a short note and where they come from (all old
   enough to be public domain). Pure: the list, what unlocks each one, and what you have found. The screen is catalogui.js. */
const has = (a, x) => Array.isArray(a) && a.includes(x);
export const CATS = [
  { id: 'bastet', year: -1000, need: () => true },
  { id: 'pangur', year: 850, need: (s) => (s.dreams || []).length >= 3 },
  { id: 'montaigne', year: 1580, need: (s) => (s.letters || 0) >= 1 },
  { id: 'puss', year: 1697, need: (s) => has(s.riddleList, 'boots') },
  { id: 'hodge', year: 1791, need: (s) => (s.cookies || 0) >= 3 },
  { id: 'murr', year: 1819, need: (s) => has(s.collars, 'ink') },
  { id: 'poe', year: 1843, need: (s) => has(s.dreams, 'alley') },
  { id: 'cheshire', year: 1865, need: (s) => has(s.riddleList, 'cheshire') },
  { id: 'dinah', year: 1865, need: (s) => (s.tea || 0) >= 1 },
  { id: 'tobermory', year: 1911, need: (s) => !!(s.case && s.case.solved) },
];
export const CAT_IDS = CATS.map((c) => c.id), WORDS_AT = 5;
export const keyOf = { name: (id) => `cat.${id}.name`, src: (id) => `cat.${id}.src`, text: (id) => `cat.${id}.text`, hint: (id) => `cat.${id}.hint` };
/** The cats you have met, in the order of the list. `snap` is the story snapshot plus the device extras. */
export const catsFound = (snap) => CATS.filter((c) => c.need(snap || {})).map((c) => c.id);
export const foundCount = (snap) => catsFound(snap).length;
export const yearText = (y, lang = 'en') => (y < 0 ? `${-y} ${lang === 'it' ? 'a.C.' : 'BC'}` : y < 1000 ? `${lang === 'it' ? 'IX sec.' : '9th c.'}` : `${y}`);
