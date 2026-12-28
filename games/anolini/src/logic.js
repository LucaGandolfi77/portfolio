/* Casa Anolini, rules without screen or browser: recipes, steps, saves. */
export const STEPS = ['knead', 'roll', 'fill', 'close', 'cook', 'serve'];
export const PIECES = 5;
export const PORTION = 9; /* on the plate */
export const SAVE_KEY = 'casa-anolini-v1';
export const RECIPES = {
  parma: { shape: 'anolino', cut: 'stamp', liquid: 'broth', dish: 'soup' },
  piacenza: { shape: 'mezzaluna', cut: 'stamp', liquid: 'broth', dish: 'soup' },
  erbetta: { shape: 'tortello', cut: 'wheel', liquid: 'water', dish: 'flat' }
};
export const CLOTHS = ['quadri', 'righe', 'pois'];
export const PLATES = ['filo', 'salvia', 'terra'];
export const POTS = ['rame', 'smalto', 'latte'];
export const COOKED = ['firm', 'right', 'soft'];
/* seconds after the pasta floats; there is no wrong answer after that */
export const SOFT_AFTER = [9, 26];

const pick = (list, v) => (list.includes(v) ? v : list[0]);
const unit = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const flags = (v, n = PIECES) => Array.from({ length: n }, (_, i) => Boolean(Array.isArray(v) && v[i]));

export function fresh(keep = {}) {
  return {
    v: 2, moves: [], step: 0, work: 0, filled: flags(), folded: false, cut: flags(), cooked: null, cheese: 0, served: false, eaten: flags(null, PORTION),
    recipe: pick(Object.keys(RECIPES), keep.recipe), cloth: pick(CLOTHS, keep.cloth), plate: pick(PLATES, keep.plate), pot: pick(POTS, keep.pot),
    sound: keep.sound !== false, lang: keep.lang === 'en' || keep.lang === 'it' ? keep.lang : null, big: Boolean(keep.big), calm: Boolean(keep.calm),
    open: keep.open === true, book: book(keep.book)
  };
}
function book(raw) {
  const out = {};
  for (const id of Object.keys(RECIPES)) {
    const b = raw && typeof raw === 'object' ? raw[id] : null; if (!b || !(b.times > 0)) continue;
    const l = b.last || {};
    out[id] = { times: Math.floor(b.times), last: { day: /^\d{4}-\d\d-\d\d$/.test(l.day) ? l.day : null, cloth: pick(CLOTHS, l.cloth), plate: pick(PLATES, l.plate), cooked: pick(COOKED, l.cooked) } };
  }
  return out;
}
/* reads any save, from 1.0 on; what it cannot read becomes a new evening */
export function normalise(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.step) || raw.step < 0 || raw.step >= STEPS.length) return fresh(raw && typeof raw === 'object' ? raw : {});
  const s = fresh(raw);
  s.step = raw.step;
  if (raw.v === 2) {
    s.work = unit(raw.work); s.filled = flags(raw.filled); s.folded = Boolean(raw.folded); s.cut = flags(raw.cut); s.cheese = unit(raw.cheese); s.served = Boolean(raw.served); if (s.step === 5 && s.served) s.eaten = flags(raw.eaten, PORTION);
    s.cooked = COOKED.includes(raw.cooked) ? raw.cooked : null;
  } else {
    /* 1.x counted six moves for each step */
    const n = Array.isArray(raw.moves) ? new Set(raw.moves).size : 0, some = Math.min(PIECES - 1, Math.floor(n * PIECES / 6));
    s.open = true;
    if (raw.step < 2) s.work = Math.min(0.95, n / 6);
    if (raw.step === 2) for (let i = 0; i < some; i++) s.filled[i] = true;
    if (raw.step === 3) { s.folded = raw.folded === undefined ? n > 0 : Boolean(raw.folded); if (s.folded) for (let i = 0; i < some; i++) s.cut[i] = true; }
  }
  if (s.step > 2) s.filled.fill(true);
  if (s.step > 3) { s.folded = true; s.cut.fill(true); }
  if (s.step === 3 && !s.folded) s.cut.fill(false);
  if (s.step === 5 && !s.cooked) s.cooked = 'right';
  /* closed in the moment between a finished step and the next one */
  while (advance(s));
  return s;
}
/* continuous work of the hands; true when the step is complete */
export function work(s, amount) { s.work = unit(s.work + Math.max(0, amount || 0)); return s.work >= 1; }
export function fill(s, i) { if (s.step !== 2 || !(i in s.filled) || s.filled[i]) return false; s.filled[i] = true; return true; }
export function cut(s, i) { if (s.step !== 3 || !s.folded || !(i in s.cut) || s.cut[i]) return false; s.cut[i] = true; return true; }
export function complete(s) {
  switch (STEPS[s.step]) {
    case 'knead': case 'roll': return s.work >= 1;
    case 'fill': return s.filled.every(Boolean);
    case 'close': return s.folded && s.cut.every(Boolean);
    case 'cook': return s.cooked !== null;
    default: return s.served;
  }
}
export function advance(s) { if (!complete(s) || s.step >= STEPS.length - 1) return false; s.step++; s.work = 0; return true; }
/* null: still sinking, the pan asks for another moment and nothing is lost */
export function drain(afloat, seconds) { return !afloat ? null : seconds < SOFT_AFTER[0] ? 'firm' : seconds < SOFT_AFTER[1] ? 'right' : 'soft'; }
export function serve(s, day) {
  if (s.step !== 5 || s.served) return false;
  s.served = true; const b = s.book[s.recipe] || { times: 0 };
  s.book[s.recipe] = { times: b.times + 1, last: { day, cloth: s.cloth, plate: s.plate, cooked: s.cooked } };
  return true;
}
/* one spoonful; true when there was something to take */
export function eat(s, i) { if (!s.served || !(i in s.eaten) || s.eaten[i]) return false; s.eaten[i] = true; return true; }
export const empty = (s) => s.served && s.eaten.every(Boolean);
/* how much of the evening is behind us, for the pencil line */
export function progress(s) {
  switch (STEPS[s.step]) {
    case 'knead': case 'roll': return s.work;
    case 'fill': return s.filled.filter(Boolean).length / PIECES;
    case 'close': return (s.folded ? 1 : 0) / 3 + s.cut.filter(Boolean).length / PIECES * 2 / 3;
    case 'cook': return s.cooked ? 1 : s.work;
    default: return s.served ? 1 : s.cheese;
  }
}
