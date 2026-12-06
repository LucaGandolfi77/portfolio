/* Procedural sneaker geometry from data/silhouettes.json. Pure maths, plain arrays out, so it runs in Node too.
 * Axes: x along the shoe (heel -0.5 → toe +0.5), y up, z lateral (+) / medial (−). Ground at y = 0.
 * The upper is a loft around the footprint outline: θ goes round the outline (0 = heel, π = toe),
 * v goes from the sole (0) up to the top edge (1), insetting towards an inner spine as it rises. */

export const TOP_V = 0.86;   // the side walls stop here; a top cap (opening / tongue / vamp) closes the shape

export function curve(points, u) {
  if (u <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [u1, v1] = points[i];
    if (u <= u1) {
      const [u0, v0] = points[i - 1];
      const t = (u - u0) / (u1 - u0);
      const s = (1 - Math.cos(Math.PI * t)) / 2;
      return v0 + (v1 - v0) * s;
    }
  }
  return points[points.length - 1][1];
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function soleProfile(sil, u) {
  const s = sil.sole;
  const lugs = s.lugs ? 0.012 : 0;
  const bottom = lugs + s.spring * smooth(0.68, 1, u) ** 2 + 0.012 * smooth(0.08, 0, u);
  const thick = s.heel + (s.toe - s.heel) * smooth(0.22, 0.85, u);
  const outTop = bottom + s.outsole;
  return { bottom, outTop, top: bottom + thick, lugs };
}

/** u along the length from θ (0 heel … π toe … 2π heel). */
export const uOf = (th) => (1 - Math.cos(th)) / 2;
export const thetaOf = (u) => Math.acos(1 - 2 * Math.min(1, Math.max(0, u)));

/** A point on the upper at (θ, v), pushed out by `off` (for overlays). */
export function upperPoint(sil, th, v, off = 0) {
  const u = uOf(th);
  const side = Math.sign(Math.sin(th)) || 1;
  const w = curve(sil.W, u) * Math.abs(Math.sin(th)) ** 0.38 + off;
  const xo = (u - 0.5) * (1 + off * 1.6);
  const xi = (u - 0.5) * 0.8;
  const phi = (v * Math.PI) / 2;
  const hs = Math.cos(phi) ** 0.55;
  const vs = Math.sin(phi) ** 0.8;
  const base = soleProfile(sil, u).top - 0.012;
  const h = curve(sil.H, u) + off;
  return [xi + (xo - xi) * hs, base + h * vs, side * w * hs];
}

/** Grid surface over θ ∈ [t0, t1], v ∈ [v0, v1]. */
export function upperPatch(sil, t0, t1, v0, v1, { off = 0, nt = 48, nv = 10 } = {}) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) {
    const v = v0 + ((v1 - v0) * j) / nv;
    for (let i = 0; i <= nt; i++) {
      const th = t0 + ((t1 - t0) * i) / nt;
      pos.push(...upperPoint(sil, th, v, off));
      uv.push(th / (Math.PI * 2), v);
    }
  }
  const row = nt + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nt; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  return { pos, uv, idx };
}

/** The cap that closes the top between the left and right walls for u ∈ [u0, u1]. crown > 0 bulges, < 0 dips. */
export function topCap(sil, u0, u1, crown, { nu = 14, nw = 6, off = 0 } = {}) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nu; j++) {
    const u = u0 + ((u1 - u0) * j) / nu;
    const th = thetaOf(u);
    const L = upperPoint(sil, th, TOP_V, off);
    const R = upperPoint(sil, Math.PI * 2 - th, TOP_V, off);
    const fade = Math.sin(Math.PI * ((j / nu) * 0.9 + 0.05));
    for (let i = 0; i <= nw; i++) {
      const t = i / nw;
      const k = 1 - (2 * t - 1) ** 2;
      pos.push(L[0] + (R[0] - L[0]) * t, L[1] + (R[1] - L[1]) * t + crown * k * fade, L[2] + (R[2] - L[2]) * t);
      uv.push(u, t);
    }
  }
  const row = nw + 1;
  for (let j = 0; j < nu; j++) for (let i = 0; i < nw; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, d, b, a, c, d);
  }
  return { pos, uv, idx };
}

/** A sole slab (midsole or outsole) between two height functions, with caps. */
export function soleSlab(sil, lower, upper, { flare = 0, n = 64, rows = 4, bevel = 0.006 } = {}) {
  const pos = [], uv = [], idx = [];
  const ring = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2;
    const u = uOf(th);
    const side = Math.sign(Math.sin(th)) || 1;
    const w = (curve(sil.W, u) + flare) * Math.abs(Math.sin(th)) ** 0.38;
    ring.push({ x: (u - 0.5) * (1 + flare * 1.4), z: side * w, u, th });
  }
  // walls
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const inset = bevel * (1 - Math.sin(Math.PI * t) ** 0.5);
    for (const p of ring) {
      const y0 = lower(p.u), y1 = upper(p.u);
      const len = Math.hypot(p.x, p.z) || 1;
      pos.push(p.x - (p.x / len) * inset, y0 + (y1 - y0) * t, p.z - (p.z / len) * inset);
      uv.push(p.th / (Math.PI * 2), t);
    }
  }
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n;
    idx.push(a, b, d, a, d, c);
  }
  // caps as ladders between the lateral (i) and medial (n - i) sides
  const capRow = (rowStart, up) => {
    for (let i = 0; i < n / 2; i++) {
      const a = rowStart + i, b = rowStart + i + 1, c = rowStart + ((n - i) % n), d = rowStart + (n - i - 1);
      if (up) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  };
  capRow(0, false);
  capRow(rows * n, true);
  return { pos, uv, idx };
}

/** Points along the lace line on each side, for eyelets and laces. */
export function lacePoints(sil) {
  const [u0, u1, count] = sil.laces;
  const out = [];
  for (let i = 0; i < count; i++) {
    const u = u0 + ((u1 - u0) * i) / Math.max(1, count - 1);
    const th = thetaOf(u);
    out.push({ u, L: upperPoint(sil, th, TOP_V - 0.03, 0.004), R: upperPoint(sil, Math.PI * 2 - th, TOP_V - 0.03, 0.004) });
  }
  return out;
}

/** Overlay panels as θ / v ranges. */
export function panelRanges(sil, name) {
  const T2 = Math.PI * 2;
  const th = thetaOf;
  switch (name) {
    case 'toe': return [[th(0.8), T2 - th(0.8), 0, TOP_V]];
    case 'heel': return [[-th(0.2), th(0.2), 0, 0.7]];
    case 'mudguard': return [[0, T2, 0, 0.17]];
    case 'eyestay': return [[th(sil.laces[0] - 0.03), th(sil.laces[1] + 0.03), 0.7, TOP_V], [T2 - th(sil.laces[1] + 0.03), T2 - th(sil.laces[0] - 0.03), 0.7, TOP_V]];
    case 'quarter': return [[th(0.3), th(0.62), 0.2, 0.6], [T2 - th(0.62), T2 - th(0.3), 0.2, 0.6]];
    case 'ankle': return [[-th(0.33), th(0.33), 0.5, TOP_V]];
    case 'toecap': return [[th(0.86), T2 - th(0.86), 0, 0.42]];
    case 'foxing': return [[0, T2, 0.05, 0.1]];
    default: return [];
  }
}

export function triangleCount(parts) {
  return parts.reduce((s, p) => s + p.idx.length / 3, 0);
}
