/**
 * Collisioni in pianta, senza Three né DOM: il gioco e i test usano lo stesso
 * codice. Ogni solido è un cerchio o un rettangolo orientato, con una fascia
 * di altezza (y0..y1) che serve anche alla telecamera.
 */
export interface Solid {
  /** Prop da cui nasce, per i messaggi dei test e per la vista di controllo. */
  from: string;
  x: number;
  z: number;
  y0: number;
  y1: number;
  /** Raggio (cerchio) oppure mezze misure e angolo (rettangolo). */
  r?: number;
  hw?: number;
  hd?: number;
  rot?: number;
  /** Cosa ferma: corpi e telecamera (default), solo la telecamera. */
  only?: "camera";
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface Point {
  x: number;
  z: number;
}

/** Fascia occupata da un corpo in piedi. */
export const BODY_Y0 = 0.12;
export const BODY_Y1 = 1.72;

export const stopsBodies = (solid: Solid): boolean =>
  solid.only !== "camera" && solid.y0 < BODY_Y1 && solid.y1 > BODY_Y0;

/** Distanza con segno dal bordo del solido (negativa dentro) e direzione d'uscita. */
export function edge(solid: Solid, x: number, z: number): { d: number; nx: number; nz: number } {
  const dx = x - solid.x;
  const dz = z - solid.z;
  if (solid.r !== undefined) {
    const length = Math.hypot(dx, dz);
    return length > 1e-6
      ? { d: length - solid.r, nx: dx / length, nz: dz / length }
      : { d: -solid.r, nx: 1, nz: 0 };
  }
  const c = Math.cos(solid.rot ?? 0);
  const s = Math.sin(solid.rot ?? 0);
  // rotazione Y di Three: locale → mondo (x c + z s, -x s + z c)
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const ox = Math.abs(lx) - (solid.hw ?? 0);
  const oz = Math.abs(lz) - (solid.hd ?? 0);
  let nx = 0;
  let nz = 0;
  let d: number;
  if (ox > 0 && oz > 0) {
    d = Math.hypot(ox, oz);
    nx = (Math.sign(lx) * ox) / d;
    nz = (Math.sign(lz) * oz) / d;
  } else if (ox > oz) {
    d = ox;
    nx = Math.sign(lx) || 1;
  } else {
    d = oz;
    nz = Math.sign(lz) || 1;
  }
  return { d, nx: nx * c + nz * s, nz: -nx * s + nz * c };
}

/** Quanto un corpo di raggio r entra nei solidi (0 = libero) e in quale. */
export function penetration(solids: readonly Solid[], x: number, z: number, r: number): { depth: number; from: string } {
  let depth = 0;
  let from = "";
  for (const solid of solids) {
    if (!stopsBodies(solid)) continue;
    const inside = r - edge(solid, x, z).d;
    if (inside > depth) {
      depth = inside;
      from = solid.from;
    }
  }
  return { depth, from };
}

export function insideBounds(bounds: Bounds, x: number, z: number): boolean {
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
}

const STEP = 0.08;

/**
 * Sposta un corpo di (dx, dz) facendolo scivolare lungo i bordi. I passi lunghi
 * si spezzano, così neppure un salto di tempo enorme attraversa un muro; se lo
 * spazio è troppo stretto il corpo resta dov'era.
 */
export function slide(
  at: Point,
  dx: number,
  dz: number,
  r: number,
  solids: readonly Solid[],
  bounds: Bounds,
  others: readonly (Point & { r: number })[] = []
): Point {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STEP));
  let x = at.x;
  let z = at.z;
  const near = solids.filter(
    (solid) => stopsBodies(solid) && edge(solid, at.x, at.z).d < r + Math.hypot(dx, dz) + 0.5
  );
  for (let step = 0; step < steps; step += 1) {
    let nx = x + dx / steps;
    let nz = z + dz / steps;
    for (let pass = 0; pass < 6; pass += 1) {
      let moved = false;
      for (const solid of near) {
        const e = edge(solid, nx, nz);
        if (e.d < r) {
          nx += e.nx * (r - e.d + 1e-4);
          nz += e.nz * (r - e.d + 1e-4);
          moved = true;
        }
      }
      for (const other of others) {
        const ox = nx - other.x;
        const oz = nz - other.z;
        const d = Math.hypot(ox, oz);
        const need = r + other.r;
        if (d < need && d > 1e-6) {
          nx += (ox / d) * (need - d + 1e-4);
          nz += (oz / d) * (need - d + 1e-4);
          moved = true;
        }
      }
      nx = Math.max(bounds.minX, Math.min(bounds.maxX, nx));
      nz = Math.max(bounds.minZ, Math.min(bounds.maxZ, nz));
      if (!moved) break;
    }
    const free =
      penetration(near, nx, nz, r).depth < 0.004 &&
      others.every((other) => Math.hypot(nx - other.x, nz - other.z) > r + other.r - 0.004);
    if (!free) break;
    x = nx;
    z = nz;
  }
  return { x, z };
}

/** Frazione libera (0..1) del segmento a→b per una telecamera di raggio r. */
export function clearRay(
  solids: readonly Solid[],
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  r: number
): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const steps = Math.max(2, Math.ceil(length / 0.12));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const z = a.z + (b.z - a.z) * t;
    for (const solid of solids) {
      if (y < solid.y0 - r || y > solid.y1 + r) continue;
      if (edge(solid, x, z).d < r) return (i - 1) / steps;
    }
  }
  return 1;
}

/* ------------------------------------------------------------------ percorsi */

const CELL = 0.25;

/** Griglia dei punti in cui un corpo di raggio r sta in piedi. */
export class WalkGrid {
  readonly cols: number;
  readonly rows: number;
  readonly free: Uint8Array;

  constructor(
    readonly bounds: Bounds,
    solids: readonly Solid[],
    r: number,
    avoid: readonly (Point & { r: number })[] = []
  ) {
    this.cols = Math.floor((bounds.maxX - bounds.minX) / CELL) + 1;
    this.rows = Math.floor((bounds.maxZ - bounds.minZ) / CELL) + 1;
    this.free = new Uint8Array(this.cols * this.rows);
    for (let i = 0; i < this.free.length; i += 1) {
      const p = this.point(i);
      this.free[i] =
        penetration(solids, p.x, p.z, r).depth === 0 &&
        avoid.every((o) => Math.hypot(p.x - o.x, p.z - o.z) >= o.r + r)
          ? 1
          : 0;
    }
  }

  /** Copia con altri corpi da evitare: non ricalcola i solidi. */
  around(others: readonly (Point & { r: number })[], r: number): WalkGrid {
    const copy = Object.assign(Object.create(WalkGrid.prototype) as WalkGrid, this, { free: this.free.slice() });
    for (const other of others) {
      const reach = other.r + r;
      const { minX, minZ } = this.bounds;
      const c0 = Math.max(0, Math.floor((other.x - reach - minX) / CELL));
      const c1 = Math.min(this.cols - 1, Math.ceil((other.x + reach - minX) / CELL));
      const r0 = Math.max(0, Math.floor((other.z - reach - minZ) / CELL));
      const r1 = Math.min(this.rows - 1, Math.ceil((other.z + reach - minZ) / CELL));
      for (let row = r0; row <= r1; row += 1) {
        for (let col = c0; col <= c1; col += 1) {
          if (Math.hypot(minX + col * CELL - other.x, minZ + row * CELL - other.z) < reach) copy.free[row * this.cols + col] = 0;
        }
      }
    }
    return copy;
  }

  point(index: number): Point {
    return {
      x: this.bounds.minX + (index % this.cols) * CELL,
      z: this.bounds.minZ + Math.floor(index / this.cols) * CELL
    };
  }

  /** Cella libera più vicina a (x, z), -1 se non ce ne sono. */
  nearest(x: number, z: number): number {
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.free.length; i += 1) {
      if (!this.free[i]) continue;
      const p = this.point(i);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  neighbours(index: number): number[] {
    const col = index % this.cols;
    const row = Math.floor(index / this.cols);
    const ok = (c: number, r: number): boolean =>
      c >= 0 && r >= 0 && c < this.cols && r < this.rows && this.free[r * this.cols + c] === 1;
    const out: number[] = [];
    for (let dc = -1; dc <= 1; dc += 1) {
      for (let dr = -1; dr <= 1; dr += 1) {
        if (!dc && !dr) continue;
        // in diagonale solo se anche i due lati sono liberi: niente spigoli tagliati
        if (ok(col + dc, row + dr) && ok(col + dc, row) && ok(col, row + dr)) {
          out.push((row + dr) * this.cols + col + dc);
        }
      }
    }
    return out;
  }

  /** Tutte le celle raggiungibili da (x, z). */
  flood(x: number, z: number): Set<number> {
    const start = this.nearest(x, z);
    const seen = new Set<number>(start < 0 ? [] : [start]);
    const queue = [...seen];
    while (queue.length) {
      for (const next of this.neighbours(queue.pop() as number)) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return seen;
  }

  /** Percorso più breve (A*), punti da seguire in ordine; vuoto se non c'è. */
  path(from: Point, to: Point): Point[] {
    const start = this.nearest(from.x, from.z);
    const goal = this.nearest(to.x, to.z);
    if (start < 0 || goal < 0) return [];
    const end = this.point(goal);
    const cost = new Float64Array(this.free.length).fill(Number.POSITIVE_INFINITY);
    const back = new Int32Array(this.free.length).fill(-1);
    const heap: Array<[number, number]> = [[0, start]];
    cost[start] = 0;
    const push = (item: [number, number]): void => {
      let i = heap.push(item) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (heap[up][0] <= heap[i][0]) break;
        [heap[up], heap[i]] = [heap[i], heap[up]];
        i = up;
      }
    };
    const pop = (): [number, number] => {
      const top = heap[0];
      const last = heap.pop() as [number, number];
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          if (l >= heap.length) break;
          const k = l + 1 < heap.length && heap[l + 1][0] < heap[l][0] ? l + 1 : l;
          if (heap[k][0] >= heap[i][0]) break;
          [heap[k], heap[i]] = [heap[i], heap[k]];
          i = k;
        }
      }
      return top;
    };
    while (heap.length) {
      const [, here] = pop();
      if (here === goal) break;
      const p = this.point(here);
      for (const next of this.neighbours(here)) {
        const q = this.point(next);
        const g = cost[here] + Math.hypot(q.x - p.x, q.z - p.z);
        if (g < cost[next] - 1e-6) {
          cost[next] = g;
          back[next] = here;
          push([g + Math.hypot(end.x - q.x, end.z - q.z), next]);
        }
      }
    }
    if (goal !== start && back[goal] < 0) return [];
    const cells: Point[] = [];
    for (let i = goal; i >= 0; i = back[i]) cells.unshift(this.point(i));
    // si tengono solo i punti in cui serve svoltare
    const out: Point[] = [];
    let anchor = 0;
    while (anchor < cells.length - 1) {
      let far = cells.length - 1;
      while (far > anchor + 1 && !this.straight(cells[anchor], cells[far])) far -= 1;
      out.push(cells[far]);
      anchor = far;
    }
    return out;
  }

  private straight(a: Point, b: Point): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL * 0.4));
    for (let i = 0; i <= n; i += 1) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      const fx = (x - this.bounds.minX) / CELL;
      const fz = (z - this.bounds.minZ) / CELL;
      for (const c of [Math.floor(fx), Math.ceil(fx)]) {
        for (const r of [Math.floor(fz), Math.ceil(fz)]) {
          if (c >= this.cols || r >= this.rows || !this.free[r * this.cols + c]) return false;
        }
      }
    }
    return true;
  }
}
