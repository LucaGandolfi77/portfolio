// Placement search shared by the automatic player and the puzzle solver.
import { ROT, cellColours } from './pieces.js';
import { CLEAR, LEAD } from './board.js';

// Every distinct result of dropping `piece`: { board, r, x, melt, chain, cells, panes }
export function outcomes(board, piece) {
  const col = cellColours(piece), out = [], seen = new Set(), { w } = board;
  for (let r = 0; r < 4; r++) {
    const R = ROT[piece.shape][r];
    for (let x = -R.x0; x + R.x1 < w; x++) {
      let y = -R.y0; if (!board.fits(R.cells, x, y)) continue;
      while (board.fits(R.cells, x, y + 1)) y++;
      const idx = R.cells.map(([cx, cy]) => (y + cy) * w + x + cx);
      for (const melt of [false, true]) {
        const b = board.clone(); idx.forEach((i, k) => { b.c[i] = col[k]; });
        if (melt && b.pour(idx).every((v, k) => v === idx[k])) continue;
        const res = b.resolve(), key = b.c.join('');
        if (seen.has(key) && !res.chain) continue;
        seen.add(key); out.push({ board: b, r, x, melt, ...res });
      }
    }
  }
  return out;
}

// How far each colour is from joining the two walls.
export function pathCost(b, k) {
  const { w, h, c } = b, D = new Float32Array(w * h).fill(1e9), open = [];
  const cost = (i) => { const v = c[i]; return v === k || v === CLEAR ? 0 : v === 0 ? (i + w < c.length && !c[i + w] ? 1.35 : 1) : v === LEAD ? 99 : 3.2; };
  for (let y = 0; y < h; y++) { D[y * w] = cost(y * w); open.push(y * w); }
  while (open.length) {
    let q = 0; for (let j = 1; j < open.length; j++) if (D[open[j]] < D[open[q]]) q = j;
    const i = open[q]; open[q] = open[open.length - 1]; open.pop();
    if (i % w === w - 1) return D[i];
    for (const j of b.near(i)) { const n = D[i] + cost(j); if (n < D[j] - 1e-6) { D[j] = n; open.push(j); } }
  }
  return 9;
}

export function evaluate(b, colours) {
  const p = []; for (let k = 1; k <= colours; k++) p.push(pathCost(b, k));
  p.sort((a, z) => a - z);
  let s = 0; p.forEach((v, i) => { s -= v * 4 / (i + 1); });
  for (let i = 0; i < b.c.length; i++) if (b.c[i] && b.c[i] !== LEAD) s -= 0.06 * (b.h - ((i / b.w) | 0)) ** 2;
  const { id, n } = b.bodies(), lo = new Int16Array(n).fill(99), hi = new Int16Array(n).fill(-1);
  id.forEach((v, i) => { if (v >= 0) { lo[v] = Math.min(lo[v], i % b.w); hi[v] = Math.max(hi[v], i % b.w); } });
  for (let v = 0; v < n; v++) s += (hi[v] - lo[v] + 1) ** 2 * 0.5 - 1.5;
  const t = b.topRow(); return s - (t < 4 ? (4 - t) * 25 : 0);
}
const value = (o, k) => o.cells * 2 + o.chain * o.chain * 8 + evaluate(o.board, k);

export function choose(board, piece, next, colours = 3, wide = 5) {
  const all = outcomes(board, piece); if (!all.length) return null;
  const top = all.map((o) => [value(o, colours), o]).sort((a, z) => z[0] - a[0]);
  if (!next) return top[0][1];
  let best = top[0][1], bv = -1e9;
  for (const [, o] of top.slice(0, wide)) {
    const o2 = outcomes(o.board, next); if (!o2.length) continue;
    const v = o.cells * 2 + o.chain ** 2 * 8 + Math.max(...o2.map((q) => value(q, colours)));
    if (v > bv) { bv = v; best = o; }
  }
  return best;
}
