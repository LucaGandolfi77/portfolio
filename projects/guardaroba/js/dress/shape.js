/*
 * Reads a cut-out garment: contour, armpits, cuffs, shoulders, crotch, neckline.
 * Works on the alpha mask in texture pixels; every point can later be moved by hand.
 */
const lerp = (a, b, t) => a + (b - a) * t;
export const mixP = (p, q, t) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** First pixel (reading order) of the biggest connected part; a stray hanger hook must not be mistaken for the garment. */
function largest(mask, w, h) {
  const seen = new Uint8Array(mask.length), st = new Int32Array(mask.length); let best = -1, size = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || seen[i]) continue; let n = 0, top = 0; st[top++] = i; seen[i] = 1;
    while (top) { const p = st[--top], x = p % w; n++; if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; st[top++] = p - 1; } if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; st[top++] = p + 1; } if (p >= w && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; st[top++] = p - w; } if (p + w < mask.length && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; st[top++] = p + w; } }
    if (n > size) { size = n; best = i; }
  }
  return best;
}

/** Outer contour of the largest blob (Moore tracing), clockwise on screen, from its topmost pixel. */
export function contour(mask, w, h) {
  let s = largest(mask, w, h);
  if (s < 0) return [];
  const N = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
  const out = [], x0 = s % w, y0 = (s - x0) / w; let x = x0, y = y0, d = 7;
  for (let n = 0; n < w * h * 2; n++) {
    out.push({ x, y }); let k = 0; d = (d + 6) % 8;
    for (; k < 8; k++) { const [a, b] = N[(d + k) % 8]; if (at(x + a, y + b)) { d = (d + k) % 8; x += a; y += b; break; } }
    if (k === 8 || (x === x0 && y === y0)) break;
  }
  return out;
}

/** Point of the arc a→b (walking the contour) farthest inside the chord a-b. */
function deepest(C, i, j) {
  const n = C.length, a = C[i], b = C[j], L = dist(a, b) || 1; let best = -1, D = 0;
  for (let k = i; k !== j; k = (k + 1) % n) { const p = C[k], d = ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / L; if (d > D) { D = d; best = k; } }
  return { i: best, d: D };
}
const nearest = (C, p) => { let b = 0, d = Infinity; C.forEach((q, i) => { const v = dist(p, q); if (v < d) { d = v; b = i; } }); return b; };
const argmax = (C, f) => { let b = 0, v = -Infinity; C.forEach((p, i) => { const q = f(p); if (q > v) { v = q; b = i; } }); return b; };

export function bounds(C) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of C) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; }

/** Leftmost and rightmost mask pixel of a row, restricted to the run containing or nearest to cx. */
export function runAt(mask, w, h, y, cx) {
  y = Math.max(0, Math.min(h - 1, Math.round(y))); let best = null, bd = Infinity, x = 0;
  while (x < w) { if (!mask[y * w + x]) { x++; continue; } let e = x; while (e < w && mask[y * w + e]) e++; const d = cx < x ? x - cx : cx >= e ? cx - e + 1 : 0; if (d < bd || (d === bd && e - x > best[1] - best[0])) { bd = d; best = [x, e]; } x = e; }
  return best;
}

/** Top (shirt, dress, jacket): shoulders, armpits, cuffs, hem. Screen left first. */
export function readTop(mask, w, h) {
  const C = contour(mask, w, h), B = bounds(C), n = C.length; if (n < 20) return null;
  // hem corners: extreme along the diagonals, but only in the central part (sleeves may hang lower)
  const out = { box: B }, side = {}, cx0 = B.x0 + B.w / 2, scoreHem = (s) => argmax(C, (p) => (p.y > B.y0 + B.h * 0.55 && p.x >= hem0 && p.x <= hem1 ? p.y * 1.0 + s * p.x * 0.8 : -1e9));
  let mid = cx0, hem0 = B.x0, hem1 = B.x1; { const r = runAt(mask, w, h, B.y0 + B.h * 0.5, cx0); if (r) mid = (r[0] + r[1]) / 2; }
  { let y = B.y1; while (y > B.y0 && !mask[Math.round(y) * w + Math.round(mid)]) y--; const r = runAt(mask, w, h, y - (y - B.y0) * 0.05, mid); if (r) { const m = (r[1] - r[0]) * 0.05; hem0 = r[0] - m; hem1 = r[1] + m; } }
  for (const s of [-1, 1]) {
    // sleeve tip: farthest contour point from the chest centre on this side, above 80% of the height
    const heart = { x: mid, y: B.y0 + B.h * 0.12 }, tip = argmax(C, (p) => ((p.x - mid) * s > B.w * 0.1 && p.y < B.y0 + B.h * 0.9 ? Math.abs(p.x - mid) * 1.0 + 0.25 * dist(p, heart) : -1e9)), hem = scoreHem(s);
    const pit = s > 0 ? deepest(C, tip, hem) : deepest(C, hem, tip), P = pit.i >= 0 ? C[pit.i] : null, sleeve = P && pit.d > B.w * 0.035 && C[tip].y > B.y0 + B.h * 0.10 && Math.abs(P.x - mid) < Math.abs(C[tip].x - mid) - B.w * 0.03 && P.y < B.y0 + B.h * 0.6;
    side[s] = { tip, hem, pit: pit.i, P, sleeve };
  }
  const sleeves = side[-1].sleeve && side[1].sleeve; out.sleeves = sleeves;
  const pitY = sleeves ? (side[-1].P.y + side[1].P.y) / 2 : B.y0 + B.h * 0.3;
  if (sleeves) mid = (side[-1].P.x + side[1].P.x) / 2;
  out.mid = mid;
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', S = side[s], top = (x) => { for (let y = 0; y < h; y++) if (mask[y * w + Math.max(0, Math.min(w - 1, Math.round(x)))]) return { x, y }; return { x, y: B.y0 }; };
    out[`hem${k}`] = C[S.hem];
    if (sleeves) {
      const px = S.P.x, pit = S.P; out[`pit${k}`] = { x: pit.x, y: pit.y };
      // the shoulder point sits above the armpit, slightly towards the neck
      out[`sho${k}`] = top(px - s * Math.abs(px - mid) * 0.06);
      const J = mixP(out[`sho${k}`], out[`pit${k}`], 0.5), T = C[S.tip];
      // cuff: contour points at the far end of the sleeve, split across its axis
      const arm = [], i0 = nearest(C, out[`sho${k}`]), dir = s > 0 ? 1 : -1; for (let i = i0, c = 0; i !== S.pit && c < n; i = (i + dir + n) % n, c++) arm.push(C[i]);
      let ax = { x: T.x - J.x, y: T.y - J.y }; for (let r = 0; r < 3; r++) { const L = Math.hypot(ax.x, ax.y), u = { x: ax.x / L, y: ax.y / L }; let far = 0; for (const p of arm) far = Math.max(far, (p.x - J.x) * u.x + (p.y - J.y) * u.y); let sx = 0, sy = 0, c = 0; for (const p of arm) { const t = (p.x - J.x) * u.x + (p.y - J.y) * u.y; if (t > far * 0.86) { sx += p.x; sy += p.y; c++; } } ax = { x: sx / c - J.x, y: sy / c - J.y }; }
      const L = Math.hypot(ax.x, ax.y), u = { x: ax.x / L, y: ax.y / L }, v = { x: -u.y, y: u.x }; let a = null, b = null, av = 1e9, bv = -1e9;
      for (const p of arm) { const t = (p.x - J.x) * u.x + (p.y - J.y) * u.y, q = (p.x - J.x) * v.x + (p.y - J.y) * v.y; if (t < L * 0.8) continue; const f = 0.55 * t; if (q - f < av) { av = q - f; a = p; } if (q + f > bv) { bv = q + f; b = p; } }
      const [o1, i1] = s > 0 ? [a, b] : [b, a]; out[`cuo${k}`] = { ...o1 }; out[`cui${k}`] = { ...i1 };
    } else {
      // no sleeves: shoulder = highest point in the outer half of the garment's top edge
      let e = s < 0 ? B.x0 : B.x1; const r = runAt(mask, w, h, pitY, mid); if (r) e = s < 0 ? r[0] : r[1];
      const cand = C.filter((p) => (p.x - mid) * s > Math.abs(e - mid) * 0.22 && p.y < pitY), t = cand.length ? cand.reduce((a, p) => (p.y < a.y ? p : a)) : { x: mid + s * Math.abs(e - mid) * 0.6, y: B.y0 };
      const row = C.filter((p) => (p.x - mid) * s > 0 && p.y < t.y + B.h * 0.02), out2 = row.length ? row.reduce((a, p) => ((p.x - a.x) * s > 0 ? p : a)) : t;
      out[`sho${k}`] = { x: out2.x, y: out2.y };
      // the armhole ends where the side sticks out most beyond the straight line from shoulder to hip
      const y0 = out2.y, y1 = B.y0 + B.h * 0.62, side1 = (y) => { const q = runAt(mask, w, h, y, mid); return q ? (s < 0 ? q[0] : q[1] - 1) : e; }, x1 = side1(y1); let D = B.w * 0.02, P = { x: e, y: pitY }; for (let y = B.y0 + B.h * 0.12; y < B.y0 + B.h * 0.55; y += 2) { const x = side1(y), v = (x - lerp(out2.x, x1, (y - y0) / (y1 - y0))) * s; if (v > D) { D = v; P = { x, y }; } } out[`pit${k}`] = P;
    }
  }
  if (!sleeves) { const y = (out.pitL.y + out.pitR.y) / 2, r = runAt(mask, w, h, y, mid); if (Math.abs(out.pitL.y - out.pitR.y) > B.h * 0.12 && r) { out.pitL = { x: r[0], y }; out.pitR = { x: r[1] - 1, y }; } }
  return out;
}

/** Trousers and shorts: waist, crotch, hems. Skirts have no crotch. */
export function readBottom(mask, w, h, legs = true) {
  const C = contour(mask, w, h), B = bounds(C); if (C.length < 20) return null; const o = { box: B }, m = B.x0 + B.w / 2, d = (sx, sy) => C[argmax(C, (p) => sx * (p.x - m) * 0.9 + sy * p.y)];
  o.waL = d(-1, -2.2); o.waR = d(1, -2.2); o.mid = (o.waL.x + o.waR.x) / 2;
  const L = d(-1, 1.6), R = d(1, 1.6); o.heL = L; o.heR = R;
  const def = deepest(C, nearest(C, R), nearest(C, L)); o.legs = legs && def.i >= 0 && def.d > B.h * 0.12;
  if (o.legs) { o.cro = { ...C[def.i] }; const r1 = runAt(mask, w, h, L.y - B.h * 0.015, L.x + 2), r2 = runAt(mask, w, h, R.y - B.h * 0.015, R.x - 2); o.hiL = { x: r1[1], y: L.y }; o.hiR = { x: r2[0], y: R.y }; }
  return o;
}

/**
 * Front neckline: the curve y = top + depth·(1−|t|^p) that follows the strongest edges in the photo.
 * Returns {depth (texture px), p, sure}; the search is limited to what the category allows.
 */
export function readNeck(lum, mask, w, h, xl, xr, top, maxDepth) {
  const cx = (xl + xr) / 2, hw = (xr - xl) / 2; let dip = 0; while (dip < maxDepth * 1.5 && !mask[Math.min(h - 1, Math.round(top + dip)) * w + Math.round(cx)]) dip++;
  let best = { depth: dip, p: 2.2, sure: 0, v: 0 }, mean = 0, n = 0;
  const ink = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 3 || x >= w - 1 || y >= h - 3) return 0; const i = y * w + x; if (!mask[i] || !mask[i - 2 * w] || !mask[i - 3 * w]) return 0; return Math.abs(lum[i + 2 * w] - lum[i - 2 * w]) + 0.5 * Math.abs(lum[i + 1] - lum[i - 1]); };
  for (const p of [1.1, 1.6, 2.2, 3]) for (let d = Math.max(dip + hw * 0.22, hw * 0.3); d < maxDepth; d += 2) {
    let s = 0, c = 0; for (let t = -0.82; t <= 0.821; t += 0.06) { s += Math.min(60, ink(cx + t * hw, top + d * (1 - Math.abs(t) ** p))); c++; }
    s /= c; mean += s; n++; if (s > best.v) best = { depth: d, p, v: s, sure: 0 };
  }
  mean /= n || 1; best.sure = Math.max(0, Math.min(1, (best.v - mean * 1.5) / 12)); if (best.sure < 0.15) best = { ...best, depth: dip, p: 2.2 }; return best;
}
