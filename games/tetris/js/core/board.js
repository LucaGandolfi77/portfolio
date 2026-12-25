// Board rules, free of time and of drawing. The grid is a flat array of cell
// kinds, row 0 at the top. Everything here is deterministic.
export const EMPTY = 0;
export const CLEAR = 6; // clear glass: carries the light of every colour
export const FROST = 7; // frosted: no light; polished to clear glass by a pane lit next to it
export const SPLINTER = 3;
export const LEAD = 8;  // lead: fixed, never moves, never lights

export class Board {
  constructor(w, h, cells) {
    this.w = w; this.h = h;
    this.c = cells ? Uint8Array.from(cells) : new Uint8Array(w * h);
  }
  clone() { return new Board(this.w, this.h, this.c); }
  at(x, y) { return this.c[y * this.w + x]; }
  free(x, y) { return x >= 0 && x < this.w && y < this.h && (y < 0 || this.c[y * this.w + x] === EMPTY); }
  fits(cells, px, py) {
    for (const [x, y] of cells) if (!this.free(px + x, py + y)) return false;
    return true;
  }
  isEmpty() { return this.c.every((v) => v === EMPTY || v === LEAD); }
  count(kind) { let n = 0; for (const v of this.c) if (v === kind) n++; return n; }
  topRow() { for (let i = 0; i < this.c.length; i++) if (this.c[i] && this.c[i] !== LEAD) return (i / this.w) | 0; return this.h; }

  // Fused bodies: same colours touching. Clear glass welds to clear glass only.
  bodies() {
    const { w, h, c } = this; const id = new Int16Array(w * h).fill(-1); let n = 0; const st = [];
    for (let s = 0; s < c.length; s++) {
      if (!c[s] || c[s] === LEAD || id[s] >= 0) continue;
      id[s] = n; st.push(s);
      while (st.length) {
        const i = st.pop(), x = i % w, k = c[i];
        if (x > 0 && id[i - 1] < 0 && c[i - 1] === k) { id[i - 1] = n; st.push(i - 1); }
        if (x < w - 1 && id[i + 1] < 0 && c[i + 1] === k) { id[i + 1] = n; st.push(i + 1); }
        if (i >= w && id[i - w] < 0 && c[i - w] === k) { id[i - w] = n; st.push(i - w); }
        if (i < c.length - w && id[i + w] < 0 && c[i + w] === k) { id[i + w] = n; st.push(i + w); }
      }
      n++;
    }
    return { id, n };
  }

  // One row of gravity for every unsupported body. Returns the moved cells
  // [from, to], or null when all is at rest.
  fallStep() {
    const { w, c } = this; const { id, n } = this.bodies();
    const held = new Uint8Array(n); let again = true;
    while (again) {
      again = false;
      for (let i = 0; i < c.length; i++) {
        const b = id[i];
        if (b < 0 || held[b]) continue;
        const u = i + w;
        if (u >= c.length || c[u] === LEAD || (id[u] >= 0 && id[u] !== b && held[id[u]])) { held[b] = 1; again = true; }
      }
    }
    const moves = [];
    for (let i = c.length - 1; i >= 0; i--) {
      if (id[i] >= 0 && !held[id[i]]) { c[i + w] = c[i]; c[i] = EMPTY; moves.push([i, i + w]); }
    }
    return moves.length ? moves : null;
  }
  settle() { let n = 0; while (this.fallStep()) n++; return n; }

  // Molten glass: the given cells run straight down, each in its own column.
  // Returns where each one ends, in the same order as `cells`.
  pour(cells) {
    const { w, c } = this; const out = new Array(cells.length);
    const order = cells.map((_, k) => k).sort((a, b) => cells[b] - cells[a]);
    for (const k of order) {
      let i = cells[k]; const v = c[i]; c[i] = EMPTY;
      while (i + w < c.length && c[i + w] === EMPTY) i += w;
      c[i] = v; out[k] = i;
    }
    return out;
  }

  // Panes that carry light from the left wall to the right wall. Each one is
  // { colour, cells, dist } where dist is the path length from the left wall.
  bridges() {
    const out = [], seen = new Set(this.c);
    for (const k of [1, 2, 3, 4, 5]) if (seen.has(k)) out.push(...this.flood(k));
    if (!out.length && seen.has(CLEAR)) out.push(...this.flood(CLEAR));
    return out;
  }
  flood(k) {
    const { w, h, c } = this; const comp = new Int16Array(w * h).fill(-1); const found = [];
    const ok = (i) => c[i] === k || c[i] === CLEAR;
    for (let y0 = 0; y0 < h; y0++) {
      const s = y0 * w;
      if (!ok(s) || comp[s] >= 0) continue;
      const cells = [s]; comp[s] = y0; let right = false, own = false;
      for (let q = 0; q < cells.length; q++) {
        const i = cells[q], x = i % w;
        if (c[i] === k) own = true;
        if (x === w - 1) right = true;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
          if (j >= 0 && j < c.length && comp[j] < 0 && ok(j)) { comp[j] = y0; cells.push(j); }
        }
      }
      if (!right || !own) continue;
      // light enters from every cell of the pane that touches the left wall
      const dist = new Map(); let front = cells.filter((i) => i % w === 0); front.forEach((i) => dist.set(i, 0));
      for (let d = 1; front.length; d++) {
        const nf = [];
        for (const i of front) {
          const x = i % w;
          for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
            if (j >= 0 && comp[j] === y0 && !dist.has(j)) { dist.set(j, d); nf.push(j); }
          }
        }
        front = nf;
      }
      found.push({ colour: k, cells, dist: cells.map((i) => dist.get(i)) });
    }
    return found;
  }

  // Splinters: small bodies (up to three cells) that touch a lit pane. The light
  // takes them too. Returns [{ i, dist }].
  splinters(panes) {
    const { c } = this; const { id, n } = this.bodies();
    const size = new Int16Array(n), lit = new Map();
    for (const b of id) if (b >= 0) size[b]++;
    for (const p of panes) p.cells.forEach((i, k) => lit.set(i, Math.min(p.dist[k], lit.get(i) ?? 999)));
    const when = new Map();
    for (const [i, d] of lit) for (const j of this.near(i)) {
      if (lit.has(j) || id[j] < 0 || c[j] === FROST || size[id[j]] > SPLINTER) continue;
      when.set(id[j], Math.min(d + 1, when.get(id[j]) ?? 999));
    }
    const out = [];
    id.forEach((b, i) => { if (when.has(b) && !lit.has(i)) out.push({ i, dist: when.get(b) }); });
    return out;
  }
  near(i) {
    const { w, c } = this, x = i % w, out = [];
    if (x > 0) out.push(i - 1);
    if (x < w - 1) out.push(i + 1);
    if (i >= w) out.push(i - w);
    if (i + w < c.length) out.push(i + w);
    return out;
  }

  // Remove the given cells; frosted cells touching a lit pane become clear glass.
  shatter(panes, extra = []) {
    const { c } = this; const lit = new Set(panes.flatMap((p) => p.cells)), polished = new Set();
    for (const i of lit) for (const j of this.near(i)) if (c[j] === FROST) polished.add(j);
    const gone = [...lit, ...extra];
    for (const i of gone) c[i] = EMPTY;
    for (const i of polished) c[i] = CLEAR;
    return { gone, polished: [...polished] };
  }

  // Everything that follows a landing, without animation.
  resolve() {
    let chain = 0, cells = 0, panes = 0; this.settle();
    for (let p = this.bridges(); p.length; p = this.bridges()) {
      const ex = this.splinters(p).map((e) => e.i);
      chain++; panes += p.length; cells += this.shatter(p, ex).gone.length; this.settle();
    }
    return { chain, cells, panes };
  }
}
