// Says why a move is good or bad. Only facts the engine has proven are stated as facts;
// everything else is labelled as an estimate by the texts.
import { COLS, legalMoves, play, winningCells, isPlayable, heightOf, other, pieceCount, lineAt } from './rules.js';
import { WIN, isWin, isLoss } from './engine.js';

const playable = (cells, who) => winningCells(cells, who).filter(i => isPlayable(cells, i));
/** How many of the winner's own pieces are still to be played, this move included. */
export const movesToWin = (state, score) => Math.ceil((WIN - Math.abs(score) - pieceCount(state)) / 2);
/** Columns that would let the rival win on top of the piece just dropped. */
export function gifts(state) {
  const me = state.turn, rival = other(me);
  return legalMoves(state).filter(c => { const n = play(state, c); return !n.over && playable(n.cells, rival).includes((heightOf(n.cells, c)) * COLS + c); });
}
function rivalLine(state, cell) { const c = state.cells.slice(); c[cell] = other(state.turn); return lineAt(c, cell) || [cell]; }

/** analysis: result of engine.analyse(state). Returns { key, col, cells, n, cols }. */
export function explain(state, analysis, move = analysis.moves[0]?.move) {
  const me = state.turn, rival = other(me), entry = analysis.moves.find(m => m.move === move);
  if (!entry) return null;
  const next = play(state, move), out = { col: move, cells: [next.melted ? next.last - 0 : next.last], n: 0, cols: [] };
  const say = (key, more) => ({ ...out, key, ...more });
  if (next.winner) return say('win', { cells: next.line });
  const danger = playable(state.cells, rival);
  if (isLoss(entry.score)) return say('lost', { n: movesToWin(play(state, move), entry.score), cells: danger.length ? rivalLine(state, danger[0]) : out.cells });
  if (danger.length) return say(danger.some(i => i % COLS === move) ? 'block' : 'melt', { cells: rivalLine(state, danger[0]) });
  const now = playable(next.cells, me);
  if (now.length > 1 && isWin(entry.score)) return say('fork', { cells: next.melted ? now : [next.last, ...now], n: 2 });
  if (isWin(entry.score)) return say('forced', { n: movesToWin(state, entry.score) });
  const others = analysis.moves.filter(m => m.move !== move);
  if (others.length && others.every(m => isLoss(m.score))) return say('only');
  const bad = gifts(state).filter(c => c !== move);
  if (bad.length) return say('careful', { cols: bad });
  if (!next.melted) {
    const old = winningCells(state.cells, me), fresh = winningCells(next.cells, me).filter(i => !old.includes(i));
    if (fresh.length) return say(fresh.some(i => isPlayable(next.cells, i)) ? 'press' : 'threat', { cells: [next.last, ...fresh] });
  }
  return say(move >= 2 && move <= 4 ? 'centre' : 'quiet');
}

const grade = m => isWin(m.score) ? 2 : isLoss(m.score) ? 0 : m.exact ? 1 : null;   // null: not proven
/**
 * Looks for the turning point. `steps` = [{ state, move, analysis }], one per move played.
 * Returns { index, who, better, sure } or null. The claim is always "after this move the
 * other side can force a win"; `sure` is true when the better move is proven to hold.
 */
export function turningPoint(steps, loser) {
  for (let i = steps.length - 1; i >= 0; i--) {
    const { state, move, analysis } = steps[i];
    if (loser && state.turn !== loser) continue;
    const played = analysis.moves.find(m => m.move === move), best = analysis.moves.find(m => m.move !== move && !isLoss(m.score));
    if (!played || grade(played) !== 0 || !best) continue;
    return { index: i, who: state.turn, better: best.move, sure: grade(best) !== null };
  }
  return null;
}
