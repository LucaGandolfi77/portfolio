// The piece set: two-, three- and five-cell glass shapes. There is no four-cell
// piece on purpose. Cells are [x, y] with y pointing down; `half` marks the cells
// that take the second colour when the piece is two-coloured.
const SHAPES = {
  duo:    { cells: [[0, 0], [1, 0]], half: [1] },
  rod:    { cells: [[0, 0], [1, 0], [2, 0]], half: [2] },
  elbow:  { cells: [[0, 0], [0, 1], [1, 1]], half: [0] },
  arch:   { cells: [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]], half: [2, 4] },
  stairs: { cells: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], half: [3, 4] },
  flag:   { cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], half: [1, 3] },
  corner: { cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], half: [3, 4] },
};
export const SHAPE_IDS = Object.keys(SHAPES);

function rotate(cells) { // clockwise, then back to a 0,0 origin
  const h = Math.max(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [h - y, x]);
}

// ROT[shape][r] = { cells, w, h }; cell order is kept, so `half` stays valid.
export const ROT = {};
for (const id of SHAPE_IDS) {
  let cells = SHAPES[id].cells;
  ROT[id] = [];
  for (let r = 0; r < 4; r++) {
    ROT[id].push({ cells, w: 1 + Math.max(...cells.map((c) => c[0])), h: 1 + Math.max(...cells.map((c) => c[1])) });
    cells = rotate(cells);
  }
}
export const halfOf = (id) => SHAPES[id].half;

// colours of each cell: a, and b on the `half` cells
export function cellColours(piece) {
  const half = SHAPES[piece.shape].half;
  return ROT[piece.shape][0].cells.map((_, i) => (piece.b && half.includes(i) ? piece.b : piece.a));
}
