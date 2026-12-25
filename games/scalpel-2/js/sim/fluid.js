/* Shallow blood/saline field: sources, spreading, suction. Pure numbers. */
export const FN = 48, FH = 1.25; // cells per side, half size in field units
const CELL = 2 * FH / FN;

export class Fluid {
  /** rim: half axes of the open wound; what runs past it soaks into the drapes. */
  constructor([rx, ry] = [.8, .72]) {
    this.out = new Uint8Array(FN * FN); for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const x = (i + .5) * CELL - FH, y = (j + .5) * CELL - FH; this.out[j * FN + i] = (x / rx) ** 2 + (y / ry) ** 2 > 1 ? 1 : 0; }
    this.a = new Float32Array(FN * FN); this.b = new Float32Array(FN * FN); this.total = 0; this.clear = 0; }
  idx(x, y) {
    const i = Math.floor((x + FH) / CELL), j = Math.floor((y + FH) / CELL);
    return i < 1 || j < 1 || i > FN - 2 || j > FN - 2 ? -1 : j * FN + i;
  }
  at(x, y) { const k = this.idx(x, y); return k < 0 ? 0 : this.a[k]; }
  add(x, y, amount, r = .05) {
    const n = Math.ceil(r / CELL);
    let w = 0;
    for (let pass = 0; pass < 2; pass++) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const d = Math.hypot(i, j) * CELL / r;
      if (d > 1.01) continue;
      const k = this.idx(x + i * CELL, y + j * CELL);
      if (k < 0) continue;
      const q = 1.05 - d;
      if (pass) this.a[k] = Math.min(3, this.a[k] + amount * q / w); else w += q;
    }
  }
  /** Removes fluid around a point; returns how much. */
  suck(x, y, r, rate) {
    let got = 0; const n = Math.ceil(r / CELL);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const d = Math.hypot(i, j) * CELL / r; if (d > 1) continue;
      const k = this.idx(x + i * CELL, y + j * CELL); if (k < 0) continue;
      const q = Math.min(this.a[k], rate * (1.15 - d)); this.a[k] -= q; got += q;
    }
    return got;
  }
  step(dt, gx, gy) {
    const { a, b } = this; let t = 0; const k = Math.min(.2, dt * 5);
    for (let j = 1; j < FN - 1; j++) for (let i = 1; i < FN - 1; i++) {
      const c = j * FN + i, h = a[c];
      // blood creeps: it only spreads once it is deep enough to break its edge
      let q = 0;
      for (const o of [c - 1, c + 1, c - FN, c + FN]) {
        const g = a[o] - h, lim = .05;
        q += Math.abs(g) > lim || (h > .02 && a[o] > .02) ? g : 0;
      }
      let v = h + q * k;
      if (h > .02) v += ((a[c - 1] - a[c + 1]) * gx + (a[c - FN] - a[c + FN]) * gy) * k * .5;
      if (this.out[c]) v *= 1 - Math.min(.5, dt * 6);
      b[c] = v < .0006 ? 0 : v; t += b[c];
    }
    this.a = b; this.b = a; this.total = t * CELL * CELL;
  }
  wash(f) { for (let i = 0; i < this.a.length; i++) this.a[i] *= f; this.total *= f; }
}
