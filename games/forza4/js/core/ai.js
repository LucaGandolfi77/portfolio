// Six opponents. Strength comes from how far they look and what they fail to notice;
// character comes from which of the reasonable moves they like best.
import { COLS, LINES_AT, legalMoves, play, winningCells, isPlayable, heightOf, other } from './rules.js';
import { analyse, isWin, isLoss } from './engine.js';

export const PERSONAS = [
  // sees: chance of noticing a rival line of 3 (straight / diagonal), before every move
  { id: 'ghiro', depth: 1, noise: 60, sees: [.8, .3], own: .85, fear: 25, style: 'near', w: 26 },
  { id: 'marmotta', depth: 2, noise: 42, sees: [1, .8], own: 1, fear: 110, style: 'wall', w: 16 },
  { id: 'stambecco', depth: 4, noise: 26, sees: [1, 1], own: 1, style: 'climb', w: 12 },
  { id: 'volpe', depth: 9, noise: 10, sees: [1, 1], own: 1, style: 'trap', w: 4 },
  { id: 'gracchio', depth: 11, noise: 6, sees: [1, 1], own: 1, style: 'quiet', w: 8 },
  { id: 'gufo', depth: 84, noise: 0, sees: [1, 1], own: 1, style: 'none', w: 0 },
];
export const personaOf = id => PERSONAS.find(p => p.id === id) || PERSONAS[0];

function taste(style, s, next, col) {
  const me = s.turn, row = heightOf(s.cells, col), at = row * COLS + col;
  if (style === 'near') {                    // cuddles up to the last piece played
    const last = s.moves.at(-1); return last === undefined ? 0 : 3 - Math.abs(last - col);
  }
  if (style === 'wall') {                    // sits in the middle of the rival's lines, low down
    let v = 0;
    for (const l of LINES_AT[at]) { let o = 0, m = 0; for (const i of l) { if (s.cells[i] === other(me)) o++; else if (s.cells[i] === me) m++; } if (!m) v += o; }
    return v - row * .6;
  }
  if (style === 'climb') {                   // stacks high and lines up pieces
    let v = row * .8;
    for (const l of LINES_AT[at]) { let o = 0, m = 0; for (const i of l) { if (s.cells[i] === other(me)) o++; else if (s.cells[i] === me) m++; } if (!o) v += m * m * .7; }
    return v;
  }
  if (style === 'trap') {                    // leaves the rival few safe columns
    if (next.over) return 0;
    const mine = winningCells(next.cells, me), safe = legalMoves(next).filter(c => !mine.includes(heightOf(next.cells, c) * COLS + c + COLS));
    return (7 - safe.length) * 1.5 + mine.length;
  }
  if (style === 'quiet') {                   // waits at the edges, keeps threats for the end
    const waiting = winningCells(next.cells, me).filter(i => !isPlayable(next.cells, i)).length;
    return Math.abs(col - 3) * .5 + waiting * 2;
  }
  return 0;
}
const diagonal = (s, i, who) => !LINES_AT[i].some(l => { const d = Math.abs(l[1] - l[0]); return (d === 1 || d === 7) && l.every(k => k === i || s.cells[k] === who); });

/** Picks a move. `rnd` is injected so that tests can repeat a game. */
export function chooseMove(state, id, { rnd = Math.random, ms = 900 } = {}) {
  const p = personaOf(id), me = state.turn, legal = legalMoves(state);
  if (legal.length < 2) return { move: legal[0], score: 0 };
  // What this character actually sees on the board right now.
  const seen = (who, odds) => winningCells(state.cells, who).filter(i => isPlayable(state.cells, i) && rnd() < odds(i)).map(i => i % COLS);
  const mine = seen(me, () => p.own);
  if (mine.length) return { move: mine[0], score: 999 };
  const block = seen(other(me), i => p.sees[diagonal(state, i, other(me)) ? 1 : 0]);
  if (block.length && p.depth < 4) return { move: block[0], score: 0 };
  if (p.id === 'gufo' && state.variant === 'classic' && state.moves.length < 2 && !state.base) return { move: 3, score: 0 };
  const a = analyse(state, { depth: p.depth, ms });
  let best = null, top = -Infinity;
  for (const { move, score } of a.moves) {
    let v = score;
    if (p.fear && isLoss(v)) v = -p.fear;     // the first two do not fully grasp a danger they missed
    v += taste(p.style, state, play(state, move), move) * p.w * (isWin(score) || (isLoss(score) && !p.fear) ? 0 : 1);
    if (!isWin(score) && (p.fear || !isLoss(score))) v += (rnd() + rnd() - 1) * p.noise;
    if (v > top) { top = v; best = { move, score }; }
  }
  return best;
}
