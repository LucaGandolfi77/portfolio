// Search engine. Each column is a small integer per side (bit 0 = bottom row), so
// everything stays in fast 32-bit arithmetic: no BigInt, no allocation in the search.
import { COLS, ROWS, SIZE, legalMoves, pieceCount, capOf } from './rules.js';

export const WIN = 1000;              // a win on the n-th piece scores WIN - n
export const isWin = v => v > 500;
export const isLoss = v => v < -500;
const FULL = 63, INF = 9999, P = 3;   // P = padding columns on each side
const ORDER = [3, 2, 4, 1, 5, 0, 6];

const BITS = 20, TT = 1 << BITS;
const ttLo = new Int32Array(TT), ttHi = new Int32Array(TT), ttVal = new Int16Array(TT), ttInfo = new Int16Array(TT);
// ttInfo: (depth + 1) << 8 | flag << 4 | (best move + 1)

const side = [null, new Int32Array(COLS + 2 * P), new Int32Array(COLS + 2 * P)];
const h = new Int32Array(COLS);
const stack = Array.from({ length: 90 }, () => ({ me: new Int32Array(COLS), op: new Int32Array(COLS), mv: new Int32Array(COLS), sc: new Int32Array(COLS) }));
// count: pieces played so far. filled: pieces on the board now (fewer, after a thaw).
let count = 0, filled = 0, cap = SIZE, thaw = false, nodes = 0, nodeLimit = Infinity, deadline = Infinity, stop = false;

export function clearTable() { ttInfo.fill(0); }
export const nodeCount = () => nodes;

function load(state) {
  side[1].fill(0); side[2].fill(0); h.fill(0);
  filled = 0; count = pieceCount(state); cap = capOf(state.variant);
  if (thaw !== (state.variant === 'thaw')) { clearTable(); thaw = !thaw; }
  for (let i = 0; i < SIZE; i++) {
    const v = state.cells[i]; if (!v) continue;
    const c = i % COLS, r = (i / COLS) | 0;
    h[c] = r + 1; filled++; side[v][c + P] |= 1 << r;
  }
}

/** Bits, per column, of every empty cell that completes four for `a`. */
function wins(a, out) {
  for (let c = 0; c < COLS; c++) {
    const q = c + P, own = a[q];
    let w = (own << 1) & (own << 2) & (own << 3);
    let l1 = a[q - 1], l2 = a[q - 2], l3 = a[q - 3], r1 = a[q + 1], r2 = a[q + 2], r3 = a[q + 3];
    if (l1 | r1) {
      let l = l1 & l2, r = r1 & r2;
      w |= (l & l3) | (l & r1) | (l1 & r) | (r & r3);
      let L1 = l1 << 1, L2 = l2 << 2, R1 = r1 >> 1, R2 = r2 >> 2;
      l = L1 & L2; r = R1 & R2;
      w |= (l & (l3 << 3)) | (l & R1) | (L1 & r) | (r & (r3 >> 3));
      L1 = l1 >> 1; L2 = l2 >> 2; R1 = r1 << 1; R2 = r2 << 2;
      l = L1 & L2; r = R1 & R2;
      w |= (l & (l3 >> 3)) | (l & R1) | (L1 & r) | (r & (r3 << 3));
    }
    out[c] = w & FULL & ~((1 << h[c]) - 1);
  }
}
const pop = x => { let n = 0; while (x) { x &= x - 1; n++; } return n; };

const PLACE = [3, 4, 5, 7, 5, 4, 3, 4, 6, 8, 10, 8, 6, 4, 5, 8, 11, 13, 11, 8, 5, 5, 8, 11, 13, 11, 8, 5, 4, 6, 8, 10, 8, 6, 4, 3, 4, 5, 7, 5, 4, 3];
function evaluate(me, s) {
  // Threats waiting higher up decide most games. Who moves on an
  // even number of filled cells ends up on the odd rows (1st, 3rd, 5th); a thaw swaps the roles.
  const a = side[me], b = side[3 - me];
  let v = 0;
  const meOdd = !(filled & 1);
  for (let c = 0; c < COLS; c++) {
    const w = s.me[c], x = s.op[c];
    if (w) v += pop(w) * 14 + ((w & (meOdd ? 0b010100 : 0b101010)) ? 26 : 0);
    if (x) v -= pop(x) * 14 + ((x & (meOdd ? 0b101010 : 0b010100)) ? 26 : 0);
    let m = a[c + P], o = b[c + P];
    for (let r = 0; m | o; r++, m >>= 1, o >>= 1) { if (m & 1) v += PLACE[r * COLS + c]; else if (o & 1) v -= PLACE[r * COLS + c]; }
  }
  return v > 480 ? 480 : v < -480 ? -480 : v;
}

function search(me, depth, alpha, beta, ply) {
  if ((++nodes & 2047) === 0 && (nodes > nodeLimit || performance.now() > deadline)) stop = true;
  if (stop) return 0;
  const s = stack[ply], op = 3 - me, a = side[me], b = side[op];
  if (count >= cap) return 0;
  wins(a, s.me);
  for (let c = 0; c < COLS; c++) if (s.me[c] >> h[c] & 1) return WIN - count - 1;
  if (count === cap - 1) return 0;
  wins(b, s.op);
  // Filling the last bottom gap melts that row: it can also melt part of a rival's
  // line, so that move (`gap`) is never ruled out by the shortcuts below.
  let gap = -1;
  if (thaw) { let z = 0; for (let c = 0; c < COLS; c++) if (!h[c]) { z++; gap = c; } if (z !== 1) gap = -1; }
  let forced = -1;
  for (let c = 0; c < COLS; c++) if (s.op[c] >> h[c] & 1) {
    if (forced >= 0) { if (gap < 0) return -(WIN - count - 2); forced = 9; break; }
    forced = c;
  }
  if (depth <= 0) return evaluate(me, s);

  // The best that can still happen is winning with my next-but-one piece.
  const top = WIN - count - 3;
  if (beta > top) { beta = top; if (alpha >= beta) return beta; }

  const k0 = (a[P] | 1 << h[0]) | (a[P + 1] | 1 << h[1]) << 7 | (a[P + 2] | 1 << h[2]) << 14 | (a[P + 3] | 1 << h[3]) << 21;
  const k1 = (a[P + 4] | 1 << h[4]) | (a[P + 5] | 1 << h[5]) << 7 | (a[P + 6] | 1 << h[6]) << 14;
  let slot = Math.imul(k0 ^ Math.imul(k1, 0x9E3779B1), 0x85EBCA6B); slot = (slot ^ slot >>> 15) & (TT - 1);
  let hashMove = -1;
  const info = ttInfo[slot];
  if (info && ttLo[slot] === k0 && ttHi[slot] === k1) {
    hashMove = (info & 15) - 1;
    const v = ttVal[slot], f = info >> 4 & 15;
    if ((info >> 8) - 1 >= depth || v > 500 || v < -500) {
      if (f === 0) return v;
      if (f === 1 && v >= beta) return v;
      if (f === 2 && v <= alpha) return v;
    }
  }

  let n = 0;
  for (let k = 0; k < COLS; k++) {
    const c = ORDER[k];
    if (h[c] >= ROWS || (forced >= 0 && c !== forced && c !== gap)) continue;
    if (c !== gap && s.op[c] >> (h[c] + 1) & 1) continue;             // would hand over the cell above
    let sc = 20 - k;
    const bit = 1 << h[c]; a[c + P] |= bit; h[c]++;
    wins(a, stack[ply + 1].me); const w = stack[ply + 1].me;
    for (let i = 0; i < COLS; i++) if (w[i]) sc += pop(w[i]) * 30;
    a[c + P] &= ~bit; h[c]--;
    s.mv[n] = c; s.sc[n++] = c === hashMove ? 9999 : sc;
  }
  if (!n) return -(WIN - count - 2);                      // every move loses at once

  const alpha0 = alpha; let best = -INF, bestMove = -1;
  for (let i = 0; i < n; i++) {
    let j = i; for (let k = i + 1; k < n; k++) if (s.sc[k] > s.sc[j]) j = k;
    const m = s.mv[j]; s.mv[j] = s.mv[i]; s.sc[j] = s.sc[i];
    const v = i === 0 ? -step(me, m, depth, -beta, -alpha, ply) : probe(me, m, depth, alpha, beta, ply);
    if (stop) return 0;
    if (v > best) { best = v; bestMove = m; }
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  ttLo[slot] = k0; ttHi[slot] = k1; ttVal[slot] = best;
  ttInfo[slot] = (depth + 1) << 8 | (best >= beta ? 1 : best <= alpha0 ? 2 : 0) << 4 | (bestMove + 1);
  return best;
}
function probe(me, m, depth, alpha, beta, ply) {
  const v = -step(me, m, depth, -alpha - 1, -alpha, ply);
  return v > alpha && v < beta ? -step(me, m, depth, -beta, -alpha, ply) : v;
}
function step(me, c, depth, alpha, beta, ply) {
  const a = side[me], bit = 1 << h[c];
  a[c + P] |= bit; h[c]++; count++; filled++;
  let v;
  if (thaw && bit === 1 && h[0] && h[1] && h[2] && h[3] && h[4] && h[5] && h[6]) {
    const x = side[1], y = side[2]; let low = 0;
    for (let i = 0; i < COLS; i++) { low |= (x[i + P] & 1) << i; x[i + P] >>= 1; y[i + P] >>= 1; h[i]--; }
    filled -= COLS;
    v = search(3 - me, depth - 1, alpha, beta, ply + 1);
    filled += COLS;
    for (let i = 0; i < COLS; i++) { const b = low >> i & 1; x[i + P] = x[i + P] << 1 | b; y[i + P] = y[i + P] << 1 | (b ^ 1); h[i]++; }
  } else v = search(3 - me, depth - 1, alpha, beta, ply + 1);
  count--; filled--; h[c]--; a[c + P] &= ~bit;
  return v;
}

/**
 * Scores every legal move for the player to move, deepening until the limits are hit.
 * `exact` is true when the result is proven, not estimated.
 */
export function analyse(state, { depth = 84, ms = Infinity, maxNodes = Infinity } = {}) {
  const me = state.turn, left = capOf(state.variant) - pieceCount(state);
  load(state);
  nodes = 0; stop = false; nodeLimit = maxNodes; deadline = ms === Infinity ? Infinity : performance.now() + ms;
  let result = legalMoves(state).map(move => ({ move, score: 0, exact: false }));
  if (!result.length) return { moves: [], depth: 0, nodes: 0, exact: true };
  const now = new Int32Array(COLS); wins(side[me], now);
  const wonNow = m => now[m] >> h[m] & 1;
  let done = 0;
  for (let d = 1; d <= Math.min(depth, left); d++) {
    const next = [];
    for (const { move, score, exact } of result) {
      if (exact && (isWin(score) || isLoss(score))) { next.push({ move, score, exact }); continue; }
      const v = wonNow(move) ? WIN - count - 1 : -step(me, move, d, -INF, INF, 0);
      if (stop) break;
      next.push({ move, score: v, exact: d >= left || isWin(v) || isLoss(v) });
    }
    if (stop) break;
    result = next.sort((a, b) => b.score - a.score); done = d;
    if (result.every(r => r.exact)) break;
  }
  return { moves: result, depth: done, nodes, exact: result.every(r => r.exact) };
}
