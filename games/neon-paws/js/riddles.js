/* Dot's riddles: twelve old stories as three-choice questions. Nothing can be failed: a wrong answer just greys that choice out.
   Pure: the questions, which one comes next, and the repair of what you solved. The screen is riddleui.js. */
export const RIDDLES = [
  { id: 'sphinx', ok: 1 }, { id: 'nobody', ok: 0 }, { id: 'heel', ok: 2 }, { id: 'horse', ok: 1 }, { id: 'thread', ok: 0 }, { id: 'midas', ok: 2 },
  { id: 'pandora', ok: 1 }, { id: 'icarus', ok: 0 }, { id: 'penelope', ok: 2 }, { id: 'cheshire', ok: 1 }, { id: 'boots', ok: 0 }, { id: 'windmills', ok: 2 },
];
export const RIDDLE_IDS = RIDDLES.map((r) => r.id), CHOICES = 3, ALL_FOR_WREATH = RIDDLES.length, WORDS_AT = 3;
export const qKey = (id) => 'riddle.' + id, choiceKey = (id, i) => `riddle.${id}.${i}`, whyKey = (id) => `riddle.${id}.why`;
export const cleanSolved = (s) => [...new Set(Array.isArray(s) ? s : [])].filter((id) => RIDDLE_IDS.includes(id));
/** The next riddle: the first one you have not solved; once you have them all, any of them again (by `seed`). */
export function nextRiddle(solved, seed = 0) { const have = new Set(cleanSolved(solved)), left = RIDDLE_IDS.filter((id) => !have.has(id)); return left.length ? left[0] : RIDDLE_IDS[Math.abs(Math.floor(seed)) % RIDDLE_IDS.length]; }
export const isRight = (id, choice) => { const r = RIDDLES.find((x) => x.id === id); return !!r && choice === r.ok; };
/** Answering: { solved (new list), right, fresh }. A repeat of a solved riddle is right but not fresh. Never mutates. */
export function answer(solved, id, choice) {
  const cur = cleanSolved(solved), right = isRight(id, choice), fresh = right && !cur.includes(id);
  return { solved: fresh ? [...cur, id] : cur, right, fresh };
}
export const hasWreath = (solved) => cleanSolved(solved).length >= ALL_FOR_WREATH;
