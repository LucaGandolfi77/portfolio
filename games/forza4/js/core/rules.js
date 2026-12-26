// Pure rules. Cells are numbered from the bottom left: index = row * 7 + column.
// A move is a column, 0-6.
// Variants:
//   classic  four in a row on a 7 x 6 board, a full board is a draw.
//   thaw     when the last gap of the bottom row is filled (and nobody has won),
//            that row melts and everything comes down one step. Draw after THAW_CAP pieces.
export const COLS = 7, ROWS = 6, SIZE = 42, THAW_CAP = 84;
export const other = player => 3 - player;

export const LINES = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const er = r + dr * 3, ec = c + dc * 3;
    if (er < 0 || er >= ROWS || ec < 0 || ec >= COLS) continue;
    LINES.push([0, 1, 2, 3].map(i => (r + dr * i) * COLS + c + dc * i));
  }
}
export const LINES_AT = Array.from({ length: SIZE }, (_, i) => LINES.filter(l => l.includes(i)));
export const capOf = variant => variant === 'thaw' ? THAW_CAP : SIZE;

export function newGame({ variant = 'classic', first = 1 } = {}) {
  return { variant, first, turn: first, cells: new Uint8Array(SIZE), moves: [], winner: 0, line: null, over: false, last: -1, melted: null };
}

/** A game that starts from a given position (puzzles). `cells` is a 42 character string of 0, 1, 2. */
export function fromCells(cells, turn = 1) {
  const s = newGame({ first: 1 });
  s.cells = Uint8Array.from(cells, Number);
  s.turn = turn;
  s.base = s.cells.reduce((n, v) => n + (v ? 1 : 0), 0);
  s.first = s.base % 2 ? other(turn) : turn;
  return s;
}
export const pieceCount = state => (state.base || 0) + state.moves.length;

export function heightOf(cells, col) {
  let r = 0;
  while (r < ROWS && cells[r * COLS + col]) r++;
  return r;
}

export function legalMoves(state) {
  if (state.over) return [];
  const open = [];
  for (let c = 0; c < COLS; c++) if (!state.cells[(ROWS - 1) * COLS + c]) open.push(c);
  return open;
}

export function lineAt(cells, index) {
  const who = cells[index];
  if (!who) return null;
  const hit = LINES_AT[index].filter(l => l.every(i => cells[i] === who));
  return hit.length ? [...new Set(hit.flat())].sort((a, b) => a - b) : null;
}

/** Returns the next state, or null when the move is not allowed. */
export function play(state, col) {
  if (state.over || !Number.isInteger(col) || col < 0 || col >= COLS) return null;
  const row = heightOf(state.cells, col);
  if (row >= ROWS) return null;
  const cells = state.cells.slice(), index = row * COLS + col;
  cells[index] = state.turn;
  const line = lineAt(cells, index), moves = state.moves.concat(col);
  let melted = null;
  if (state.variant === 'thaw' && !line && row === 0 && cells.slice(0, COLS).every(Boolean)) {
    melted = [...cells.slice(0, COLS)];
    cells.copyWithin(0, COLS); cells.fill(0, SIZE - COLS);
  }
  const next = { ...state, cells, moves, line, melted, last: index, winner: line ? state.turn : 0, turn: other(state.turn) };
  next.over = !!line || pieceCount(next) >= capOf(state.variant);
  return next;
}

/** Rebuilds a game from its move list. Null if the list is not valid. */
export function replay(setup, moves) {
  let s = setup.cells ? fromCells(setup.cells, setup.turn) : newGame(setup);
  for (const m of moves) { s = play(s, m); if (!s) return null; }
  return s;
}

/** Empty cells that would complete a line for this player, reachable now or not. */
export function winningCells(cells, player) {
  const out = new Set();
  for (const l of LINES) {
    let n = 0, gap = -1;
    for (const i of l) { if (cells[i] === player) n++; else if (!cells[i]) gap = i; }
    if (n === 3 && gap >= 0) out.add(gap);
  }
  return [...out].sort((a, b) => a - b);
}
export const isPlayable = (cells, i) => !cells[i] && (i < COLS || !!cells[i - COLS]);
