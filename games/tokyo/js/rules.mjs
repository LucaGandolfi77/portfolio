/* Tokyo — combination rules, as in the original single-file game. */

export const WORDS = Object.freeze({ tokyo: 'TOKYO', trokyo: 'TROKYO', lasen: 'LASEN' });

export function rollDie(rng = Math.random) {
  return Math.floor(rng() * 6) + 1;
}

/**
 * Result for a pair of dice (order does not matter).
 * kind: 'pair' | 'tokyo' | 'trokyo' | 'lasen' | 'plain'
 */
export function describeRoll(a, b) {
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (a === b) return { kind: 'pair', text: `Coppia di ${a}!`, word: false };
  if (hi === 2 && lo === 1) return { kind: 'tokyo', text: WORDS.tokyo, word: true };
  if (hi === 3 && lo === 1) return { kind: 'trokyo', text: WORDS.trokyo, word: true };
  if (hi === 4 && lo === 2) return { kind: 'lasen', text: WORDS.lasen, word: true };
  return { kind: 'plain', text: `${hi}${lo}`, word: false };
}
