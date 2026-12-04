/* Spatial hash for enemies. Cells wrap on a 64×64 torus, so a query window
   (always far smaller than 64 cells) never visits the same bucket twice. */
const SIDE = 64, MASK = SIDE - 1;

export function createGrid(capacity, cell = 2) {
  const head = new Int32Array(SIDE * SIDE).fill(-1);
  const next = new Int32Array(capacity);
  const inv = 1 / cell;
  return {
    clear() { head.fill(-1); },
    insert(i, x, y) {
      const b = (Math.floor(x * inv) & MASK) | ((Math.floor(y * inv) & MASK) << 6);
      next[i] = head[b];
      head[b] = i;
    },
    /* fills `out` with candidate indices near (x, y) within r; returns the count */
    query(x, y, r, out) {
      const x0 = Math.floor((x - r) * inv), x1 = Math.floor((x + r) * inv);
      const y0 = Math.floor((y - r) * inv), y1 = Math.floor((y + r) * inv);
      let n = 0;
      for (let cy = y0; cy <= y1; cy++) {
        const row = (cy & MASK) << 6;
        for (let cx = x0; cx <= x1; cx++) {
          for (let i = head[(cx & MASK) | row]; i !== -1; i = next[i]) {
            if (n < out.length) out[n++] = i;
          }
        }
      }
      return n;
    },
  };
}
