// The piece set: two-, three- and five-cell glass shapes. There is no four-cell
// piece on purpose. Cells are [x, y] in a small square box, y pointing down.
// Rotation turns the box, so four turns always bring a piece back to its place.
// `half` marks the cells that take the second colour of a two-coloured piece.
const SHAPES = {
  duo:    { n: 2, cells: [[0, 1], [1, 1]], half: [1] },
  rod:    { n: 3, cells: [[0, 1], [1, 1], [2, 1]], half: [2] },
  elbow:  { n: 2, cells: [[0, 0], [0, 1], [1, 1]], half: [0] },
  arch:   { n: 3, cells: [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]], half: [2, 4] },
  stairs: { n: 3, cells: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], half: [3, 4] },
  flag:   { n: 3, cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], half: [1, 3] },
  corner: { n: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], half: [3, 4] },
};
export const SHAPE_IDS = Object.keys(SHAPES);
export const SMALL_IDS = ['duo', 'rod', 'elbow'];

// ROT[shape][r] = { cells, x0, x1, y0, y1 }; cell order is kept across turns.
export const ROT = {};
for (const id of SHAPE_IDS) {
  let { n, cells } = SHAPES[id];
  ROT[id] = [];
  for (let r = 0; r < 4; r++) {
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
    ROT[id].push({ cells, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    cells = cells.map(([x, y]) => [n - 1 - y, x]);
  }
}

// When a turn does not fit, these shifts are tried in order: one step aside
// (first the way the piece turns), one up, two aside.
export const nudges = (dir) => [[0, 0], [dir, 0], [-dir, 0], [0, -1], [dir, -1], [-dir, -1], [2 * dir, 0], [-2 * dir, 0]];

export function cellColours(piece) {
  const half = SHAPES[piece.shape].half;
  return SHAPES[piece.shape].cells.map((_, i) => (piece.b && half.includes(i) ? piece.b : piece.a));
}
