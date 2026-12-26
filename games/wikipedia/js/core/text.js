// Text rules: hide the title inside its own clue, split extracts into clues,
// and keep sensitive subjects out of live content.

export const HIDDEN = '•••';
const STOP = new Set(('the of and a an in on at to for from by with de la le lo il gli i un una uno del della dei degli delle di da dal dalla al alla ' +
  'e ed o or su per con che non nel nella du des van von il un’ l d s all dell nell sull n no').split(' '));

export function fold(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’ʻ`´]/g, "'").toLowerCase();
}
const WORD = /[\p{L}\p{N}\p{M}]+/gu;

/** Words that would give the title away. Numbers count too ("Apollo 11"). */
export function titleWords(...names) {
  const out = new Set();
  for (const name of names) {
    const plain = String(name || '').replace(/\([^)]*\)/g, ' ');
    const words = [...fold(plain).matchAll(WORD)].map((m) => m[0]);
    for (const w of words) if (!STOP.has(w) && (w.length >= 3 || words.length === 1)) out.add(w);
  }
  return [...out];
}
/** Same word, or an inflection of it: Venezia/veneziano, whale/whales. */
export function sameRoot(word, title) {
  if (word === title) return true;
  const n = Math.min(word.length, title.length);
  if (title.length < 4 || n < 4) return false;
  const root = Math.max(4, Math.ceil(title.length * 0.7));
  return word.length >= root && word.slice(0, root) === title.slice(0, root) && word.length - title.length <= 6;
}
export function mask(text, ...names) {
  const words = titleWords(...names);
  return text.replace(WORD, (w) => (words.some((t) => sameRoot(fold(w), t)) ? HIDDEN : w))
    .replace(new RegExp(`${HIDDEN}(?:[\\s'’-]+(?:(?:di|del|della|de|of|the|la|il)\\s+)?${HIDDEN})+`, 'g'), HIDDEN);
}
export function leaks(text, ...names) {
  const words = titleWords(...names);
  return [...fold(text).matchAll(WORD)].map((m) => m[0]).filter((w) => words.some((t) => sameRoot(w, t)));
}

/** Drop pronunciations and other brackets, then split into sentences. */
export function sentences(extract, lang = 'en') {
  let t = extract;
  for (let i = 0; i < 3; i++) t = t.replace(/\s*[([][^()[\]]*[)\]]/g, '');
  t = t.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').replace(/,\s*,/g, ',').trim();
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(t)].map((s) => s.segment.trim()).filter(Boolean);
  }
  return t.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý«“])/);
}

/** Three clues from a live extract, hardest first; null if the text is unfit. */
export function liveClues(extract, lang, ...names) {
  if (sensitive(extract)) return null;
  const all = sentences(extract, lang);
  const ok = (s) => s.length >= 45 && s.length <= 260;
  const masked = (s) => mask(s, ...names);
  const useful = (s) => (s.match(new RegExp(HIDDEN, 'g')) || []).length <= 3;
  const rest = all.slice(1).filter(ok).map(masked).filter(useful);
  const first = all[0] ? masked(all[0].length > 260 ? all[0].slice(0, all[0].lastIndexOf(' ', 250)) + '…' : all[0]) : '';
  if (rest.length < 2 || first.length < 30) return null;
  return [rest[rest.length - 1], rest[0], first];
}

const BAD = /\b(porn|sex(ual|ually)?\b|erotic|rape|stupr|sessual|suicid|genocid|holocaust|olocausto|massacr|strage|stragi|terroris|murder|assassin|omicid|serial killer|paedophil|pedofil|lynch|linciag|tortur|nazi|shot dead|killed|uccis|vittime|casualties|death toll|mort[ie] (almeno|oltre)|disaster of 202|202[4-9])/i;
/** True when a live text touches violent, adult or very recent matters. */
export function sensitive(text) { return BAD.test(text); }
