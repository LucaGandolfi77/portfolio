/* Quick Senet against Behemoth: a short house variant of the ancient race game.
   30 squares, three pawns each, four throwing sticks. Pure logic, deterministic with a seeded rng.

   - Sticks: the number of pale faces up (1-4) moves that many; no pale face moves 5.
     Throws of 1, 4 and 5 earn another throw.
   - You cannot land on your own pawn. Landing on a lone enemy pawn swaps the two;
     two or more enemy pawns side by side guard each other.
   - Square 15 is the House of Rebirth (safe). Square 27 is the House of Water:
     a pawn that stops there is washed back to 15 (or the nearest free square before it).
   - A pawn on 26 or beyond leaves the board with any throw that carries it past 30.
   - First to bear off all three pawns wins. */

export const SQUARES = 30;
export const REBIRTH = 15;
export const WATER = 27;
export const PAWNS = 3;

export function createSenet(rng) {
  const board = Array(SQUARES + 1).fill(null);
  for (const i of [1, 3, 5]) board[i] = 'cat';
  for (const i of [2, 4, 6]) board[i] = 'you';
  return { board, off: { you: 0, cat: 0 }, turn: 'you', roll: null, sticks: [0, 0, 0, 0], winner: null, rng, log: [] };
}

export function throwSticks(s) {
  let pale = 0;
  for (let i = 0; i < 4; i++) { s.sticks[i] = s.rng.next() < 0.5 ? 1 : 0; pale += s.sticks[i]; }
  s.roll = pale === 0 ? 5 : pale;
  return s.roll;
}

const other = side => (side === 'you' ? 'cat' : 'you');
const guarded = (s, i, side) => s.board[i] === side && (s.board[i - 1] === side || s.board[i + 1] === side);

export function legalMoves(s, side = s.turn, roll = s.roll) {
  const out = [];
  if (!roll || s.winner) return out;
  for (let i = 1; i <= SQUARES; i++) {
    if (s.board[i] !== side) continue;
    const to = i + roll;
    if (to > SQUARES) { if (i >= 26) out.push(i); continue; }
    const there = s.board[to];
    if (there === side) continue;
    if (there === other(side) && (guarded(s, to, there) || to === REBIRTH)) continue;
    out.push(i);
  }
  return out;
}

export function applyMove(s, from) {
  const side = s.turn, roll = s.roll;
  if (!legalMoves(s).includes(from)) throw new Error(`illegal move from ${from}`);
  const to = from + roll;
  s.board[from] = null;
  if (to > SQUARES) {
    s.off[side]++;
    s.log.push(`${side} bears a pawn off`);
  } else {
    const there = s.board[to];
    if (there) { s.board[from] = there; s.log.push(`${side} swaps with ${there} on ${to}`); }
    s.board[to] = side;
    if (to === WATER) {
      s.board[to] = null;
      let back = REBIRTH;
      while (back > 0 && s.board[back]) back--;
      s.board[back > 0 ? back : 1] = side;
      s.log.push(`${side} falls in the House of Water`);
    }
  }
  if (s.off[side] >= PAWNS) { s.winner = side; s.roll = null; return; }
  endTurn(s, roll);
}

/* No legal move: the throw is lost. */
export function pass(s) { endTurn(s, s.roll); }

function endTurn(s, roll) {
  if (!(roll === 1 || roll === 4 || roll === 5)) s.turn = other(s.turn);
  s.roll = null;
}

/* Behemoth's play: bear off when he can, swap you back when he can, stay out of the water. */
export function aiMove(s) {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  let best = moves[0], bs = -Infinity;
  for (const from of moves) {
    const to = from + s.roll;
    let score = from * 0.1;
    if (to > SQUARES) score += 100;
    else {
      if (s.board[to] === other(s.turn)) score += 12 + to * 0.3;
      if (to === WATER) score -= 40;
      if (to === REBIRTH) score += 4;
      if (s.board[to + 1] === s.turn || s.board[to - 1] === s.turn) score += 3;
      score += s.roll;
    }
    if (score > bs) { bs = score; best = from; }
  }
  return best;
}

/* Plays a whole game with both sides on the AI (for tests and balance checks). */
export function autoplay(s, maxTurns = 2000) {
  for (let n = 0; n < maxTurns && !s.winner; n++) {
    throwSticks(s);
    const m = aiMove(s);
    if (m === null) pass(s); else applyMove(s, m);
  }
  return s.winner;
}
