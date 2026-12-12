/* A small repertoire of meows. Each one is plain data (a pitch contour, a vowel sweep, a little vibrato) that sound.js turns into
   sound; pickMeow() never returns the same kind twice in a row and nudges pitch and length so no two meows are identical. */
export const MEOWS = {
  mew:     { dur: 0.5,  base: 700, pitch: [[0, 0.86], [0.3, 1.32], [1, 0.8]],                         vowel: [[0, 1100], [0.3, 2300], [1, 1200]], vib: [7, 0.025], vol: 0.42 },
  miao:    { dur: 0.85, base: 640, pitch: [[0, 0.8], [0.18, 1.1], [0.5, 1.3], [1, 0.7]],               vowel: [[0, 900], [0.2, 2400], [0.55, 1500], [1, 900]], vib: [6, 0.03], vol: 0.4 },
  chirp:   { dur: 0.22, base: 900, pitch: [[0, 0.9], [1, 1.5]],                                         vowel: [[0, 1500], [1, 2800]], vib: [0, 0], vol: 0.36 },
  trill:   { dur: 0.42, base: 780, pitch: [[0, 0.95], [0.5, 1.25], [1, 1.1]],                           vowel: [[0, 1300], [1, 2200]], vib: [24, 0.07], vol: 0.36 },
  squeak:  { dur: 0.16, base: 1250, pitch: [[0, 1], [0.5, 1.25], [1, 0.9]],                             vowel: [[0, 2400], [1, 2600]], vib: [0, 0], vol: 0.3 },
  whine:   { dur: 0.95, base: 560, pitch: [[0, 0.9], [0.4, 1.05], [0.8, 1.2], [1, 0.9]],               vowel: [[0, 1000], [0.5, 1900], [1, 1100]], vib: [5, 0.04], vol: 0.36 },
  grumble: { dur: 0.6,  base: 430, pitch: [[0, 1], [0.3, 1.15], [1, 0.75]],                             vowel: [[0, 800], [0.35, 1400], [1, 700]], vib: [14, 0.045], vol: 0.44 },
  double:  { dur: 0.26, base: 800, pitch: [[0, 0.9], [0.4, 1.3], [1, 0.9]],                             vowel: [[0, 1200], [0.4, 2400], [1, 1300]], vib: [0, 0], vol: 0.38, again: { gap: 0.16, pitch: 1.12 } },
};
export const MEOW_KINDS = Object.keys(MEOWS);

/** Picks the next meow: a kind different from `last`, with a random nudge of pitch (±8%) and length (±12%). */
export function pickMeow(last = null, rnd = Math.random) {
  const pool = MEOW_KINDS.filter((k) => k !== last), kind = pool[Math.floor(rnd() * pool.length) % pool.length];
  return { kind, pitch: 0.92 + rnd() * 0.16, len: 0.88 + rnd() * 0.24, spec: MEOWS[kind] };
}
