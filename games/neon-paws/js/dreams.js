/* Dreams: the little picture-book scenes Pip sees when it naps (the first nap in each chapter), a prologue and a goodnight.
   Every dream borrows an old story or poem (all in the public domain) and turns it into something a cat would dream.
   This file is pure data and timing, so it is unit-tested; the drawing is in dreamart.js and the screen in book.js.
   Text lives in strings.js: dream.<id>.title, .1 .2 .3 (the three beats), .quote (in the player's language) and .orig (the original words). */
import { NPCS } from './dialogue.js';

/** id, where it plays, and the book it comes from. A dream with no `work` (the prologue) is told in the game's own words. */
export const DREAMS = [
  { id: 'prologue', when: 'start', icon: 'paw' },
  { id: 'rooftop', when: 'nap', chapter: 'rooftop', work: { title: 'L’infinito', author: 'Giacomo Leopardi', year: 1819 } },
  { id: 'alley', when: 'nap', chapter: 'alley', work: { title: 'Alice’s Adventures in Wonderland', author: 'Lewis Carroll', year: 1865 } },
  { id: 'market', when: 'nap', chapter: 'market', work: { title: 'Le Chat botté', author: 'Charles Perrault', year: 1697 } },
  { id: 'undercroft', when: 'nap', chapter: 'undercroft', work: { title: 'Inferno I', author: 'Dante Alighieri', year: 1320 } },
  { id: 'tower', when: 'nap', chapter: 'tower', work: { title: 'Inferno XXXIV', author: 'Dante Alighieri', year: 1320 } },
  { id: 'garden', when: 'nap', chapter: 'garden', work: { title: 'Les Chats', author: 'Charles Baudelaire', year: 1857 } },
  { id: 'cafe', when: 'nap', chapter: 'cafe', work: { title: 'Wagahai wa neko de aru', author: 'Natsume Sōseki', year: 1905 } },
  { id: 'epilogue', when: 'end', work: { title: 'The Tempest', author: 'William Shakespeare', year: 1611 } },
];
export const DREAM_IDS = DREAMS.map((d) => d.id);
export const byId = (id) => DREAMS.find((d) => d.id === id) || null;
/** The dream a first nap in `chapter` brings, or null. */
export const dreamForNap = (chapter) => DREAMS.find((d) => d.when === 'nap' && d.chapter === chapter)?.id || null;
/** Dreams that count for the "library" goals: the seven nap dreams and the goodnight (the prologue is always there). */
export const COLLECTIBLE = DREAMS.filter((d) => d.when !== 'start').map((d) => d.id);
export const seenCount = (seen = []) => COLLECTIBLE.filter((id) => seen.includes(id)).length;

/** The line that credits a dream: "Giacomo Leopardi, L'infinito (1819)". */
export const credit = (id) => { const w = byId(id)?.work; return w ? `${w.author}, ${w.title} (${w.year})` : ''; };

/** Beats of a dream: three told beats, then (if it borrows a book) the quote card. Every beat has the string key of its text. */
export function beatsOf(id) {
  const d = byId(id); if (!d) return [];
  const told = [1, 2, 3].map((n) => ({ n, kind: 'told', key: `dream.${id}.${n}` }));
  return d.work ? [...told, { n: 4, kind: 'quote', key: `dream.${id}.quote`, orig: `dream.${id}.orig`, credit: credit(id) }] : told;
}

/* ---- timing: how long a beat stays before it moves on by itself (a tap or key moves it on sooner) */
export const TYPE_CPS = 46;                                                    // characters typed per second
export const readTime = (text = '', quote = false) => Math.min(11, (quote ? 4.5 : 2.2) + String(text).length * 0.055);
/** A beat sequencer with no DOM: tick(dt, text) advances typing and the hold timer; press() types the rest, then moves on; skip() ends. */
export function createSequence(beats, { instant = false } = {}) {
  const q = { i: 0, typed: 0, hold: 0, done: !beats.length, instant, passed: 0 };
  q.beat = () => beats[q.i] || null;
  q.start = (text) => { q.typed = instant ? text.length : 0; q.hold = 0; q.len = text.length; q.limit = readTime(text, q.beat()?.kind === 'quote'); };
  q.tick = (dt) => {
    if (q.done) return q;
    if (q.typed < q.len) { q.typed = Math.min(q.len, q.typed + dt * TYPE_CPS); return q; }
    q.hold += dt; return q;
  };
  q.typing = () => q.typed < q.len;
  q.ready = () => q.done || (!q.typing() && q.hold >= q.limit);
  q.next = () => { if (q.done) return false; q.i++; q.passed++; if (q.i >= beats.length) q.done = true; return !q.done; };
  q.press = () => { if (q.done) return 'done'; if (q.typing()) { q.typed = q.len; return 'typed'; } return q.next() ? 'next' : 'done'; };
  q.skip = () => { q.done = true; q.i = beats.length; return 'done'; };
  return q;
}

/* ---- friend confidences: when a Tinker's friendship reaches three hearts it shares one more thought, and it is a book it loves */
export const CONFIDENCE = Object.keys(NPCS);
export const confKey = (npc) => `conf.${npc}`;

/** Every string key the dreams and confidences use (for the parity tests). */
export function allBookKeys() {
  const keys = [];
  for (const d of DREAMS) { keys.push(`dream.${d.id}.title`); for (const b of beatsOf(d.id)) { keys.push(b.key); if (b.orig) keys.push(b.orig); } }
  for (const n of CONFIDENCE) keys.push(confKey(n));
  return keys;
}
