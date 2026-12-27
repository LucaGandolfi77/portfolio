// Measures the opponents against each other: node tools/ladder.mjs [games per pair] [ms] [variant] [i j]
import { newGame, play, legalMoves } from '../js/core/rules.js';
import { chooseMove, PERSONAS } from '../js/core/ai.js';
const [n = 20, ms = 60, variant = 'classic', i] = process.argv.slice(2); let seed = 77 + (+i || 0);
const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
export function match(a, b, variant, ms) {
  let s = newGame({ variant }); const names = [0, a, b];
  while (!s.over) s = play(s, s.moves.length < 1 ? legalMoves(s)[(rnd() * 7) | 0] : chooseMove(s, names[s.turn], { rnd, ms }).move);
  return s;
}
for (let k = i ? +i : 0; k < (i ? +i + 1 : PERSONAS.length - 1); k++) {
  const a = PERSONAS[k].id, b = PERSONAS[k + 1].id; let w = 0, d = 0, len = 0;
  for (let g = 0; g < n; g++) { const f = g % 2, s = f ? match(b, a, variant, +ms) : match(a, b, variant, +ms); len += s.moves.length; if (!s.winner) d++; else if ((s.winner === 1) === !f) w++; }
  console.log(`${variant}: ${b} against ${a}: ${n - w - d} won, ${d} drawn, ${w} lost; ${(len / n).toFixed(0)} pieces on average`);
}
