/* Magnetic poetry for the nook's fridge. Pure: the words, which ones are unlocked, and how a poem is kept.
   A poem is a list of word ids, with '/' for a new line. Each dream and each cosy place brings a few new words. */
import { rng } from './minigames.js';

export const BREAK = '/', MAX_WORDS = 18, MAX_BREAKS = 3;
const w = (id, en, it, need = null) => ({ id, en, it, need });
export const WORDS = [
  // always on the fridge
  w('moon', 'moon', 'luna'), w('sleep', 'sleep', 'sonno'), w('soft', 'soft', 'morbido'), w('little', 'little', 'piccolo'), w('night', 'night', 'notte'), w('tea', 'tea', 'tè'),
  w('warm', 'warm', 'caldo'), w('home', 'home', 'casa'), w('rain', 'rain', 'pioggia'), w('quiet', 'quiet', 'quieto'), w('paw', 'paw', 'zampa'), w('dream', 'dream', 'sogno'),
  w('light', 'light', 'luce'), w('sky', 'sky', 'cielo'), w('cat', 'cat', 'gatto'), w('purr', 'purr', 'fusa'), w('and', 'and', 'e'), w('like', 'like', 'come'),
  w('in', 'in', 'in'), w('of', 'of', 'di'), w('with', 'with', 'con'), w('is', 'is', 'è'),
  // one handful per dream
  w('infinite', 'infinite', 'infinito', 'rooftop'), w('hedge', 'hedge', 'siepe', 'rooftop'), w('silence', 'silence', 'silenzio', 'rooftop'),
  w('rabbit', 'rabbit', 'coniglio', 'alley'), w('curious', 'curious', 'curioso', 'alley'), w('grin', 'grin', 'sorriso', 'alley'),
  w('boots', 'boots', 'stivali', 'market'), w('clever', 'clever', 'astuto', 'market'), w('midnight', 'midnight', 'mezzanotte', 'market'),
  w('dark', 'dark', 'oscuro', 'undercroft'), w('path', 'path', 'cammino', 'undercroft'), w('stars', 'stars', 'stelle', 'undercroft'),
  w('climb', 'climb', 'salire', 'tower'), w('deep', 'deep', 'profondo', 'tower'), w('out', 'out', 'fuori', 'tower'),
  w('mystery', 'mystery', 'mistero', 'garden'), w('sparks', 'sparks', 'scintille', 'garden'), w('wise', 'wise', 'saggio', 'garden'),
  w('nameless', 'nameless', 'senza nome', 'cafe'), w('nap', 'nap', 'pisolino', 'cafe'), w('window', 'window', 'finestra', 'cafe'),
  w('island', 'island', 'isola', 'epilogue'), w('music', 'music', 'musica', 'epilogue'), w('stuff', 'stuff', 'materia', 'epilogue'),
  // one pair per cosy place (the collar you earn there)
  w('flower', 'flower', 'fiore', 'collar:daisy'), w('garden', 'garden', 'giardino', 'collar:daisy'), w('milk', 'milk', 'latte', 'collar:moon'), w('hearth', 'hearth', 'focolare', 'collar:moon'),
  w('bread', 'bread', 'pane', 'collar:crust'), w('flour', 'flour', 'farina', 'collar:crust'), w('book', 'book', 'libro', 'collar:ink'), w('ink', 'ink', 'inchiostro', 'collar:ink'),
  // one pair per constellation seen through the telescope
  w('goddess', 'goddess', 'dea', 'star:bastet'), w('golden', 'golden', 'dorato', 'star:bastet'), w('bear', 'bear', 'orso', 'star:callisto'), w('shine', 'shine', 'brillare', 'star:callisto'),
  w('song', 'song', 'canto', 'star:lyra'), w('strings', 'strings', 'corde', 'star:lyra'), w('swan', 'swan', 'cigno', 'star:cygnus'), w('feather', 'feather', 'piuma', 'star:cygnus'),
  w('thread', 'thread', 'filo', 'star:thread'), w('maze', 'maze', 'labirinto', 'star:thread'), w('voyage', 'voyage', 'viaggio', 'star:argo'), w('sail', 'sail', 'vela', 'star:argo'),
  // after the first full piece in the music room
  w('applause', 'applause', 'applauso', 'concert'), w('melody', 'melody', 'melodia', 'concert'),
  // after solving the case of the yarn ball
  w('detective', 'detective', 'investigatore', 'case'), w('clue', 'clue', 'indizio', 'case'),
  // after five fortune cookies
  w('fortune', 'fortune', 'fortuna', 'cookies'), w('fate', 'fate', 'destino', 'cookies'),
  // after three of Dot's riddles
  w('riddle', 'riddle', 'enigma', 'riddles'), w('sphinx', 'sphinx', 'sfinge', 'riddles'),
  // after three flowers from the windowsill
  w('bloom', 'bloom', 'fioritura', 'sill'), w('petal', 'petal', 'petalo', 'sill'),
  // after reading three replies
  w('letter', 'letter', 'lettera', 'letters'), w('stamp', 'stamp', 'francobollo', 'letters'),
  // after six tea recipes
  w('cup', 'cup', 'tazza', 'tea'), w('steam', 'steam', 'vapore', 'tea'),
  // after meeting five famous cats
  w('legend', 'legend', 'leggenda', 'cats'), w('whisker', 'whisker', 'baffo', 'cats'),
  // after three games of Pairs
  w('owl', 'owl', 'gufo', 'memory'), w('lyre', 'lyre', 'lira', 'memory'),
  w('boat', 'boat', 'barchetta', 'collar:ripple'), w('water', 'water', 'acqua', 'collar:ripple'), w('duck', 'duck', 'anatra', 'collar:ripple'),
];
const BY_ID = new Map(WORDS.map((x) => [x.id, x]));
export const wordOf = (id) => BY_ID.get(id) || null;
const unlocked = (need, snap) => !need || (need.startsWith('collar:') ? ((snap && snap.collars) || []).includes(need.slice(7)) : need === 'concert' ? !!(snap && snap.concert) : need === 'memory' ? !!(snap && snap.memoryWins >= 3) : need === 'cats' ? !!(snap && snap.catsSeen) : need === 'tea' ? !!(snap && snap.tea >= 6) : need === 'letters' ? !!(snap && snap.letters >= 3) : need === 'sill' ? !!(snap && snap.picks >= 3) : need === 'riddles' ? !!(snap && snap.riddles >= 3) : need === 'cookies' ? !!(snap && snap.cookies >= 5) : need === 'case' ? !!(snap && snap.case && snap.case.solved) : need.startsWith('star:') ? ((snap && snap.sky) || []).includes(need.slice(5)) : ((snap && snap.dreams) || []).includes(need));
/** The ids on the fridge for this save, in the order above. */
export const wordsOwned = (snap) => WORDS.filter((x) => unlocked(x.need, snap)).map((x) => x.id);

/** Keeps only words you own (or line breaks), no leading or doubled breaks, within the limits. A break at the end is kept (you are about to write the next line). Always returns a new array. */
export function cleanPoem(poem, snap) {
  const own = new Set(wordsOwned(snap)), out = []; let words = 0, breaks = 0;
  for (const id of Array.isArray(poem) ? poem : []) {
    if (id === BREAK) { if (!out.length || out[out.length - 1] === BREAK || breaks >= MAX_BREAKS) continue; out.push(BREAK); breaks++; }
    else if (typeof id === 'string' && own.has(id) && !out.includes(id)) { if (words >= MAX_WORDS) break; out.push(id); words++; }
  }
  return out;
}
export const addWord = (poem, id, snap) => cleanPoem([...(poem || []), id], snap);
export const removeAt = (poem, i, snap) => cleanPoem((poem || []).filter((_, k) => k !== i), snap);
/** The poem as text: words with spaces, lines with new lines. */
export function poemText(poem, lang = 'en') {
  const lines = [[]]; for (const id of poem || []) { if (id === BREAK) lines.push([]); else { const x = wordOf(id); if (x) lines[lines.length - 1].push(x[lang === 'it' ? 'it' : 'en']); } }
  return lines.map((l) => l.join(' ')).join('\n').trim();
}
/** The loose magnets: every owned word that is not in the poem, in a seeded order with a little tilt each. Pip's paw is a new seed. */
export function scatter(snap, poem, seed = 1) {
  const used = new Set(poem || []), r = rng(seed), list = wordsOwned(snap).filter((id) => !used.has(id));
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list.map((id) => ({ id, rot: Math.round((r() * 12 - 6) * 10) / 10 }));
}
