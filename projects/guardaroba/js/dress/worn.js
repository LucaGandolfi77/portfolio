/*
 * Turns a flat cut-out into a worn layer: each part of the garment (torso, sleeves, legs) is a strip mesh
 * whose rungs are read on the photo and laid along the avatar's own landmarks.
 * Units: "picture centimetres" (x from the centre line, y up from the bottom edge); PX pixels per cm at scale 1.
 * It places and drapes; it does not measure: a flat photo says nothing reliable about size or fit.
 */
import { drawGrid, image } from './raster.js';
import { bounds, contour, mixP, readBottom, readNeck, readTop, runAt as runOf } from './shape.js';

export const VIEW = { w: 100, h: 200 }, PX = 7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const table = (T, y) => { if (y >= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y >= T[i][0]) { const [a, b] = [T[i - 1], T[i]]; return lerp(b[1], a[1], ss((y - b[0]) / (a[0] - b[0]))); } return T[T.length - 1][1]; };

/** Everything the draping needs to know about one avatar. L = landmarks, alpha = body image. */
export function makeBody(L, img) {
  const { w, h, d } = img, q = w / VIEW.w, on = (x, y) => { const X = Math.round((x + VIEW.w / 2) * q), Y = Math.round((VIEW.h - y) * q); return X >= 0 && Y >= 0 && X < w && Y < h && d[(Y * w + X) * 4 + 3] > 120; };
  const topAt = (x) => { for (let y = L.neckBase + 2; y > L.armpit - 10; y -= 0.15) if (on(x, y)) return y; return L.shoulder; };
  const leg = (y) => { // outer and inner edge of the leg on the +x side
    let c = L.legx; if (!on(c, y)) c = L.ank[0]; let o = c, i = c; while (o < 45 && on(o, y)) o += 0.2; while (i > 0 && on(i, y)) i -= 0.2; return [o, Math.max(0, i)]; };
  const out = (x, y, nx, ny) => { let d = 0; while (d < 16 && on(x + nx * d, y + ny * d)) d += 0.2; return d; };
  return { L, out, torso: (y) => table(L.w, y), topAt, leg, on };
}

/** Like shape.js' runAt, but a row that just misses the garment takes the nearest row that has it. */
const runAt = (m, w, h, y, cx) => { for (let k = 0; k < h; k++) { const r = (y - k >= 0 && runOf(m, w, h, y - k, cx)) || (k < 8 && y + k < h && runOf(m, w, h, y + k, cx)); if (r) return r; } return [cx, cx + 1]; };

const EASE = { top: 0.10, knit: 0.13, outer: 0.20, dress: 0.07, bottom: 0.05, skirt: 0.03 };
const topRow = (mask, w, h, x) => { x = clamp(Math.round(x), 0, w - 1); for (let y = 0; y < h; y++) if (mask[y * w + x]) return y; return h - 1; };

/** Reads the garment once; the result is stored with it and can be corrected by hand. tex = {w,h,d} RGBA cut-out. */
export function readGarment(tex, cat, sub = '') {
  const { w, h, d } = tex, mask = new Uint8Array(w * h); for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  if (cat === 'top' || cat === 'outer' || cat === 'dress') {
    const p = readTop(mask, w, h); if (!p) return null; const lum = new Float32Array(w * h); for (let i = 0; i < lum.length; i++) lum[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
    const span = p.shoR.x - p.shoL.x, peak = (s) => { let b = null; for (let x = span * 0.06; x < span * 0.42; x += 1) { const y = topRow(mask, w, h, p.mid + s * x); if (!b || y < b.y - 0.5) b = { x: p.mid + s * x, y }; } return b; };
    p.neL = peak(-1); p.neR = peak(1); const top = (p.neL.y + p.neR.y) / 2, n = readNeck(lum, mask, w, h, p.neL.x, p.neR.x, top, (p.neR.x - p.neL.x) * (cat === 'outer' ? 2.4 : 0.95));
    p.neck = { x: (p.neL.x + p.neR.x) / 2, y: top + n.depth }; p.neckP = n.p; p.neckSure = n.sure; return p;
  }
  if (cat === 'bottom' || cat === 'skirt') return readBottom(mask, w, h, cat === 'bottom');
  const b = { x0: w, y0: h, x1: 0, y1: 0 }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = y; }
  if (b.x1 <= b.x0) return null; const p = { box: { ...b, w: b.x1 - b.x0, h: b.y1 - b.y0 } }; if (cat === 'shoes') p.view = shoeView(tex, sub); return p;
}

const maskOf = (tex) => { if (!tex.mask) { const m = new Uint8Array(tex.w * tex.h); for (let i = 0; i < m.length; i++) m[i] = tex.d[i * 4 + 3] > 127 ? 1 : 0; tex.mask = m; } return tex.mask; };

/** Degrees the garment leans in its photo, from shoulders and hem. */
export function leaning(p, cat) {
  const a = (q, r) => Math.atan2(r.y - q.y, r.x - q.x), t = p.shoL ? 0.5 * a(p.shoL, p.shoR) + 0.5 * a(p.hemL, p.hemR) : p.waL ? 0.6 * a(p.waL, p.waR) + 0.4 * a(p.heL, p.heR) : 0; return (t * 180) / Math.PI;
}

/** Turn a cut-out by -deg around its centre, growing the picture as needed. */
export function turned(tex, deg) {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), w = Math.ceil(Math.abs(tex.w * c) + Math.abs(tex.h * s)), h = Math.ceil(Math.abs(tex.w * s) + Math.abs(tex.h * c)), P = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => ({ x, y, u: tex.w / 2 + (x - w / 2) * c - (y - h / 2) * s, v: tex.h / 2 + (x - w / 2) * s + (y - h / 2) * c, k: 1 }));
  return drawGrid(image(w, h), tex, P, 2, 2);
}

/** The opening of the collar becomes a hole, so neck and shirt show through it. */
function openNeck(tex, p) {
  const { w, h } = tex, d = new Uint8ClampedArray(tex.d), xl = p.neL.x, xr = p.neR.x, cx = (xl + xr) / 2, hw = (xr - xl) / 2, top = (p.neL.y + p.neR.y) / 2, depth = p.neck.y - top;
  if (depth > 1) for (let x = Math.max(0, Math.floor(xl)); x <= Math.min(w - 1, xr); x++) {
    const t = Math.abs((x - cx) / hw); if (t >= 1) continue; const slope = lerp(p.neL.y, p.neR.y, (x - xl) / (xr - xl)), y1 = slope + depth * (1 - t ** p.neckP);
    for (let y = 0; y < Math.min(h, y1 + 1); y++) d[(y * w + x) * 4 + 3] *= clamp(y - y1 + 0.5, 0, 1);
  }
  return { w, h, d };
}

/** Upper hull of the garment's top edge between two columns. */
function bridge(mask, w, h, xa, xb) { const H = []; for (let x = Math.round(xa); x <= xb; x += 2) { const q = { x, y: topRow(mask, w, h, x) }; while (H.length > 1) { const a = H[H.length - 2], b = H[H.length - 1]; if ((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x) <= 0) H.pop(); else break; } H.push(q); } return (x) => { let i = 1; while (i < H.length - 1 && H[i].x < x) i++; const a = H[i - 1], b = H[i] || a; return b.x === a.x ? a.y : lerp(a.y, b.y, clamp((x - a.x) / (b.x - a.x), 0, 1)); }; }

const round = (u, amount) => 1.03 - amount * Math.abs(u) ** 2.6 - 0.035 * u;
const arc = (C, a, b) => { // the shorter way along the contour
  const n = C.length, near = (p) => { let k = 0, v = 1e9; C.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.y - p.y); if (e < v) { v = e; k = i; } }); return k; }, i = near(a), j = near(b), f = (j - i + n) % n, r = f <= n - f ? f : f - n, out = [];
  for (let k = 0; k <= Math.abs(r); k++) out.push(C[(i + Math.sign(r) * k + n) % n]); return out; };
const resample = (A, n) => { const L = [0]; for (let i = 1; i < A.length; i++) L.push(L[i - 1] + Math.hypot(A[i].x - A[i - 1].x, A[i].y - A[i - 1].y)); const T = L[L.length - 1] || 1, out = []; let k = 0; for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * T; while (k < A.length - 2 && L[k + 1] < t) k++; const s = L[k + 1] - L[k] || 1; out.push(mixP(A[k], A[Math.min(A.length - 1, k + 1)], clamp((t - L[k]) / s, 0, 1))); } out.len = T; return out; };
const smooth = (a, r) => a.map((_, i) => { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const j = clamp(i + k, 0, a.length - 1); s += a[j]; c++; } return s / c; });

/**
 * @param tex cut-out {w,h,d}; p points from readGarment; body from makeBody; out {w,h,q}: pixels and pixels per cm.
 * adj (all relative, so they survive a change of avatar): dx, dy in cm; wide, long, sleeve as factors; rot in radians.
 */
export function wear(tex, cat, p, body, out, adj = {}, sub = '') {
  const dst = image(out.w, out.h), q = out.q, A = { dx: 0, dy: 0, wide: 1, long: 1, sleeve: 1, rot: 0, open: 0, ...adj };
  const X = (x) => (x + A.dx + VIEW.w / 2) * q, Y = (y) => (VIEW.h - y - A.dy) * q, V = (x, y, u, v, k) => ({ x: X(x), y: Y(y), u, v, k });
  if (!p) return dst;
  if (cat === 'top' || cat === 'outer' || cat === 'dress') wearTop(dst, tex, cat, p, body, V, A, sub);
  else if (cat === 'bottom' || cat === 'skirt') wearBottom(dst, tex, cat, p, body, V, A);
  else if (cat === 'shoes') wearShoes(dst, tex, p, body, V, A);
  else wearThing(dst, tex, cat, p, body, V, A, sub);
  return dst;
}

function wearTop(dst, tex0, cat, p, body, V, A, sub) {
  const { L } = body, mask = maskOf(tex0), tex = openNeck(tex0, p), { w, h } = tex, ease = EASE[sub === 'knit' ? 'knit' : cat] ?? 0.1, lift = cat === 'outer' ? 1.1 : 0.45;
  // width follows the body; length follows its height, because larger sizes grow wide much faster than long
  const flat = p.pitR.x - p.pitL.x, chest = body.torso(L.armpit - 2), sx = ((2 * chest * (1 + ease)) / flat) * A.wide, std = 0.3 * chest + 0.7 * 0.087 * L.h, sy = ((2 * std * (1 + ease)) / flat / 0.8) * A.long;
  const S = (s) => (s < 0 ? 'L' : 'R'), tipX = L.sh * (p.sleeves ? 0.93 : clamp((p.shoR.x - p.shoL.x) / flat / 0.92, 0.45, 1)) + (cat === 'outer' ? 1 : 0.2), tip = (s) => ({ x: s * tipX, y: body.topAt(Math.min(tipX, L.sh - 1.2)) + lift - 0.2 });
  const pitY = Math.min(L.armpit - 0.5, tip(1).y - ((p.pitL.y + p.pitR.y - p.shoL.y - p.shoR.y) / 2) * sy * 0.9), pitX = Math.max(chest + 0.5, (flat * sx) / 2);
  const hemS = (p.hemL.y + p.hemR.y) / 2, pitS = (p.pitL.y + p.pitR.y) / 2, hemY = Math.max(4, pitY - (hemS - pitS) * sy);
  // torso below the armpits: edges read on the photo, never narrower than the body
  const N = 40, src = [], half = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), y = lerp(pitS + 1, hemS + 1, t), r = runAt(mask, w, h, Math.min(y, h - 2), p.mid) || [p.pitL.x, p.pitR.x]; let a = r[0], b = r[1];
    const la = lerp(p.pitL.x, p.hemL.x, t), lb = lerp(p.pitR.x, p.hemR.x, t), slack = flat * 0.16; if (a < la - slack && t < 0.75) a = la; if (b > lb + slack && t < 0.75) b = lb; src.push([a, b, y]);
    const by = lerp(pitY, hemY, t), under = by < L.crotch ? Math.max(body.leg(by)[0], 0) : body.torso(by); half.push(Math.max((flat / 2) * sx + ((b - a - flat) / 2) * sy * 0.8 * (A.wide / A.long), under + (cat === 'outer' ? 1.4 : 0.55)));
  }
  // thin straps: the top edge is the line between them, and the hole stays a hole
  const line = p.sleeves ? null : bridge(mask, w, h, p.shoL.x, p.shoR.x), H = smooth(half, 3), topN = 12, sT = tip(-1), hemDip = 1.1, sheets = A.open > 0.02 ? [-1, 1] : [0], torso = image(dst.w, dst.h); // an open jacket is two halves
  for (const side of sheets) {
  // a wide neckline rests on the shoulders: inside it the cloth must not climb the neck
  const hole = p.neL ? clamp(Math.min(p.mid - p.neL.x, p.neR.x - p.mid) / Math.max(1, (p.shoR.x - p.shoL.x) / 2), 0, 0.8) * tipX : 0, brim = body.topAt(clamp(hole, Math.max(L.neck + 0.6, 1), L.sh - 1.2)) + lift;
  const cols = side ? 14 : 25, G = []; let rows = 0; const at = (c) => (side ? side * (c / (cols - 1)) : (c / (cols - 1)) * 2 - 1), move = (u, k) => (side ? side * (A.open * 0.42 * k + (1 - A.open * 0.42 * k) * Math.abs(u)) : u);
  for (let i = 0; i < topN; i++, rows++) for (let c = 0; c < cols; c++) { // shoulders: top edge -> armpit line
    const u = at(c), t = i / (topN - 1), s = (side || u) < 0 ? -1 : 1, a = Math.abs(u), U = move(u, 0.25 + 0.75 * t), sho = p[`sho${S(s)}`], pit = p[`pit${S(s)}`];
    const xt = lerp(p.mid, sho.x, a), xb = lerp(p.mid, pit.x, a), yt = line ? line(xt) : a > 0.985 ? sho.y : topRow(mask, w, h, xt), yb = lerp(p.pitL.y, p.pitR.y, clamp((xb - p.pitL.x) / flat, 0, 1)), tx = U * tipX, edge = Math.max(L.neck + 0.6, 1), ty = Math.min(body.topAt(clamp(Math.abs(tx), edge, L.sh - 1.2)) + lift, L.neckBase + 1.6, brim);
    const flatTop = lerp(ty, sT.y, a ** 6); G.push(V(lerp(tx, U * pitX, ss(t)), lerp(flatTop, pitY, t), lerp(xt, xb, t), lerp(yt - 1.5 * (1 - t), yb, t), lerp(1.03 - 0.03 * u, round(u, 0.30), t ** 3)));
  }
  for (let i = 1; i < N; i++, rows++) for (let c = 0; c < cols; c++) {
    const u = at(c), t = i / (N - 1), [a, b, y] = src[i], over = 1.012; G.push(V(move(u, 1 + 0.25 * t) * lerp(pitX, H[i], ss(t * 5)), lerp(pitY, hemY, t) - hemDip * (1 - u * u) * t, (a + b) / 2 + (u * (b - a) * over) / 2, y + (u * lerp(p.pitR.y - p.pitL.y, p.hemR.y - p.hemL.y, t)) / 2, round(u, 0.30)));
  }
  drawGrid(torso, tex, G, rows, cols);
  }
  if (p.sleeves) {
    const C = contour(mask, w, h), M = 34, K = 9, arm = [L.joint, L.elbow, L.wrist, L.hand].map(([x, y]) => ({ x, y })), seg = [0]; for (let i = 1; i < 4; i++) seg.push(seg[i - 1] + Math.hypot(arm[i].x - arm[i - 1].x, arm[i].y - arm[i - 1].y));
    const at = (l) => { let i = 0; while (i < 2 && l > seg[i + 1]) i++; const t = (l - seg[i]) / (seg[i + 1] - seg[i]), a = arm[i], b = arm[i + 1], n = Math.hypot(b.x - a.x, b.y - a.y); return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), nx: (a.y - b.y) / n, ny: (b.x - a.x) / n }; };
    for (const s of [-1, 1]) {
      const k = S(s), O = resample(arc(C, p[`sho${k}`], p[`cuo${k}`]), M), I = resample(arc(C, p[`pit${k}`], p[`cui${k}`]), M); let len = ((O.len * 0.62 + I.len * 0.38) * sy); if (len > seg[2] * 0.62 && len < seg[2] * 1.35) len = seg[2] * 1.03; len = clamp(len * A.sleeve, 3, seg[3] * 0.93);
      const pitP = { x: s * pitX, y: pitY }, tp = tip(s), g = [], hw = []; for (let i = 0; i < M; i++) { const l = (i / (M - 1)) * len, r = l < seg[1] ? lerp(L.armR, L.armR * 0.80, l / seg[1]) : lerp(L.armR * 0.80, L.wristR, (l - seg[1]) / (seg[2] - seg[1])); hw.push(Math.max(r + (cat === 'outer' ? 1.3 : 0.6), Math.min(r * 2.1, (Math.hypot(O[i].x - I[i].x, O[i].y - I[i].y) / 2) * sx * 0.88))); }
      const W = smooth(hw, 3);
      for (let i = 0; i < M; i++) {
        const t = i / (M - 1), c = at(t * len), o0 = at(0), f = 1 - ss(t / Math.min(1, 9 / len + 0.12)), cap = 0.9 * Math.sin(Math.PI * clamp((t * len) / 13, 0, 1)), wo = Math.max(W[i] + cap, body.out(c.x, c.y, c.nx, c.ny) + 0.45), oX = c.x + c.nx * wo, oY = c.y + c.ny * wo, iX = c.x - c.nx * W[i], iY = c.y - c.ny * W[i];
        const eo = { x: tp.x * s - (o0.x + o0.nx * W[0]), y: tp.y - (o0.y + o0.ny * W[0]) }, ei = { x: pitX - (o0.x - o0.nx * W[0]), y: pitY - (o0.y - o0.ny * W[0]) };
        for (let j = 0; j < K; j++) { const e = -0.02 + (j / (K - 1)) * 1.04, x = lerp(oX + eo.x * f, iX + ei.x * f, e), y = lerp(oY + eo.y * f, iY + ei.y * f, e), u = (e * 2 - 1) * -s; g.push(V(s * x, y, lerp(O[i].x, I[i].x, e), lerp(O[i].y, I[i].y, e), lerp(1.02, round(u, 0.30), 1 - f) * (e > 0.6 ? 1 - 0.08 * (e - 0.6) : 1))); }
      }
      drawGrid(dst, tex, g, M, K);
    }
  }
  for (let i = 0; i < dst.d.length; i += 4) { const a = torso.d[i + 3]; if (!a) continue; const f = a / 255, b = (dst.d[i + 3] / 255) * (1 - f), t = f + b; for (let c = 0; c < 3; c++) dst.d[i + c] = (torso.d[i + c] * f + dst.d[i + c] * b) / t; dst.d[i + 3] = t * 255; }
  if (p.sleeves && Math.hypot(A.dx || 0, A.dy || 0) < 1.5) coverShoulders(dst, body, V, A, pitY - 3, L.sh * 0.6);
}

/** Where the round of the shoulder still shows past the cloth, the cloth is continued over it (mirrored from its own edge). */
function coverShoulders(dst, body, V, A, low, from) {
  const { w, h, d } = dst, q = w / VIEW.w, { L } = body, cx = V(0, 0, 0, 0).x, y0 = Math.max(0, Math.floor((VIEW.h - L.shoulder - 6) * q)), y1 = Math.min(h - 1, Math.ceil((VIEW.h - low) * q));
  for (let y = y0; y <= y1; y++) for (const s of [-1, 1]) {
    let edge = -1; const cm = VIEW.h - y / q; for (let k = Math.round(from * q); k < (L.sh + 7) * q; k++) {
      const x = Math.round(cx + s * k), i = (y * w + x) * 4; if (x < 0 || x >= w) break; if (d[i + 3] > 200) { edge = k; continue; } if (edge < 0) continue;
      const X = s * k / q, on = body.on(X, cm) || body.on(X - s * 0.4, cm); if (!on) continue; const r = Math.max(0, edge - 3 - (k - edge)), j = (y * w + Math.round(cx + s * r)) * 4; if (d[j + 3] < 200) continue; const f = 0.97 - 0.1 * Math.min(1, (k - edge) / (2.5 * q));
      d[i] = d[j] * f; d[i + 1] = d[j + 1] * f; d[i + 2] = d[j + 2] * f; d[i + 3] = 255;
    }
  }
}

function wearBottom(dst, tex, cat, p, body, V, A) {
  const { L } = body, mask = maskOf(tex), { w, h } = tex, skirt = cat === 'skirt' || !p.legs, waistY = lerp(L.waist, L.hip, skirt ? 0.12 : 0.24), waS = (p.waL.y + p.waR.y) / 2, heS = (p.heL.y + p.heR.y) / 2;
  const ref = skirt ? p.waR.x - p.waL.x : (() => { const r = runAt(mask, w, h, lerp(waS, p.cro.y, 0.8), p.mid); return r[1] - r[0]; })(), bodyRef = skirt ? body.torso(waistY) + 0.3 : body.torso(L.hip), base = (2 * bodyRef * (1 + EASE[cat])) / ref, sx = base * A.wide, std = (2 * (0.3 * bodyRef + 0.7 * (skirt ? 0.079 : 0.095) * L.h) * (1 + EASE[cat])) / ref, sy = (std / 0.8) * A.long, N = 56;
  if (skirt) {
    const G = [], cols = 25, half = [], src = []; const hemY = Math.max(5, waistY - (heS - waS) * sy);
    for (let i = 0; i < N; i++) { const t = i / (N - 1), y = lerp(waS + 1, heS + 1, t), r = runAt(mask, w, h, Math.min(y, h - 2), p.mid) || [p.waL.x, p.waR.x], by = lerp(waistY, hemY, t); src.push([...r, y]); half.push(Math.max((ref / 2) * sx + ((r[1] - r[0] - ref) / 2) * std * A.wide, (by < L.crotch ? body.leg(by)[0] : body.torso(by)) + 0.5)); }
    const H = smooth(half, 3); for (let i = 0; i < N; i++) for (let c = 0; c < cols; c++) { const u = (c / (cols - 1)) * 2 - 1, t = i / (N - 1), [a, b, y] = src[i]; G.push(V(u * H[i], lerp(waistY, hemY, t) + 0.6 * u * u * (1 - t) - 1.6 * (1 - u * u) * t, (a + b) / 2 + (u * (b - a) * 1.012) / 2, y, round(u, 0.28))); }
    drawGrid(dst, tex, G, N, cols); return;
  }
  const croY = L.crotch - 1.2; let legLen = (heS - p.cro.y) * sy * 0.97; const full = croY - (L.ankle - 2.5); if (legLen > full * 0.80 && legLen < full * 1.3) legLen = full * A.long; const hemY = Math.max(5, croY - legLen), nh = 16, cols = 13;
  for (const s of [-1, 1]) {
    const src = [], tgt = [];
    for (let i = 0; i < N; i++) {
      if (i < nh) { const t = i / nh, y = lerp(waS + 1, p.cro.y, t), r = runAt(mask, w, h, y, p.mid), by = lerp(waistY, croY, t); src.push([s < 0 ? r[0] : r[1], p.mid + (p.cro.x - p.mid) * t, y]); tgt.push([Math.max((Math.abs((s < 0 ? r[0] : r[1]) - p.mid)) * sx, body.torso(Math.max(by, L.hip)) + 0.45), 0, by]); }
      else {
        const t = (i - nh) / (N - 1 - nh), y = lerp(p.cro.y + 1, heS + 1, t), c = s < 0 ? (lerp(p.waL.x, p.heL.x, t) + lerp(p.cro.x, p.hiL.x, t)) / 2 : (lerp(p.waR.x, p.heR.x, t) + lerp(p.cro.x, p.hiR.x, t)) / 2, r = runAt(mask, w, h, Math.min(y, h - 2), c); let o = s < 0 ? r[0] : r[1], n = s < 0 ? r[1] : r[0]; if (s < 0 ? n > p.cro.x + 2 : n < p.cro.x - 2) n = p.cro.x;
        const by = lerp(croY, hemY, t), [lo, li] = body.leg(Math.max(by, L.ankle)), m = (lo + li) / 2, hw = Math.max((lo - li) / 2 + 0.5, (Math.abs(o - n) / 2) * sx); src.push([o, n, y]); tgt.push([m + hw, Math.max(0.15, m - hw) * ss(t * 7), by]);
      }
    }
    const O = smooth(tgt.map((t) => t[0]), 3), G = [];
    for (let i = 0; i < N; i++) for (let c = 0; c < cols; c++) {
      const e = c / (cols - 1), hip = i < nh, [o, n, y] = src[i], [, ti, by] = tgt[i], x = lerp(O[i], ti, e), f = hip ? 0 : ss((i - nh) / 9), u = hip ? 1 - e : lerp(1 - e, 1 - 2 * e, f), t = Math.max(0, (i - nh) / (N - 1 - nh)), over = hip ? 0 : 0.015 * f;
      G.push(V(s * x, by + (hip ? 0.5 * (1 - e) ** 2 * (1 - i / nh) : 0) - 0.7 * Math.sin(Math.PI * e) * t, lerp(o, n, e + (e - 0.5) * 2 * over * (e === 1 || e === 0 ? 1 : 0)), y, round(u * s, 0.28)));
    }
    drawGrid(dst, tex, G, N, cols);
  }
}

function blobs(tex) { // the two shoes of a pair, left first; or one
  const { w, h } = tex, m = Uint8Array.from(maskOf(tex)), out = [];
  for (let n = 0; n < 4; n++) { const C = contour(m, w, h); if (C.length < 30) break; const b = bounds(C); if (b.w * b.h > w * h * 0.03) out.push(b); for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) m[y * w + x] = 0; }
  const big = out.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 2); if (big.length === 2 && big[1].w * big[1].h < big[0].w * big[0].h * 0.45) big.pop(); return big.sort((a, b) => a.x0 - b.x0);
}

/** How the shoes were photographed: from above (a pair, or one shoe) or from the side, and where the toes point. */
export function shoeView(tex, sub = '') {
  const { w, h } = tex, m = maskOf(tex); let B = blobs(tex); if (!B.length) return null; const b = B[0];
  if (B.length === 1 && sub !== 'side' && b.w > b.h * 0.7) { // two shoes touching look like one mirrored shape
    let hit = 0, all = 0; for (let y = b.y0; y <= b.y1; y += 2) for (let x = 0; x < b.w / 2; x += 2) { const p = m[y * w + b.x0 + x], q = m[y * w + b.x1 - x]; hit += p & q; all += p | q; }
    if (sub === 'top' || (hit / all > 0.86 && b.w < b.h * 1.3)) { const c = b.x0 + b.w / 2; B = [{ ...b, x1: c, w: b.w / 2 }, { ...b, x0: c, w: b.w / 2 }]; }
  }
  const side = sub === 'side' || (sub !== 'top' && B[0].w > B[0].h * (B.length === 1 ? 0.62 : 1.1)), tall = (x0, x1) => { let s = 0, n = 0; for (let x = Math.round(x0); x < x1; x += 2) { let y = b.y0; while (y < b.y1 && !m[y * w + x]) y++; s += b.y1 - y; n++; } return s / n; };
  return { boxes: B, side, left: side && tall(b.x0, b.x0 + b.w * 0.3) < tall(b.x1 - b.w * 0.3, b.x1) }; // left: toes point left
}
/** Height in cm above the floor line up to which side-view shoes cover the leg. */
export const shoeTop = (p, L, A = {}) => { const b = p.view.boxes[0]; return 6.2 + ((19.5 * (A.wide || 1) * L.h) / 170 / b.w) * b.h * (A.long || 1); };

function wearShoes(dst, tex, p, body, V, A) {
  const { L } = body, { boxes: B, side, left } = p.view || {}; if (!B) return; const one = B.length === 1;
  for (const s of [-1, 1]) {
    const b = one ? B[0] : B[s < 0 ? 0 : 1], G = [], n = 14, m = 10, ax = L.ank[0], fw = (L.toe[0] - L.heel[0]);
    if (side) { // seen from the side: toes outwards
      const len = 19.5 * A.wide * (L.h / 170), k = len / b.w, hgt = b.h * k * A.long, back = ax - 5.2 * (L.h / 170);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const e = j / (m - 1), t = i / (n - 1); G.push(V(s * (back + e * len), 6.2 + (1 - t) * hgt - 1.2 * e * t, lerp(b.x0, b.x1, left ? 1 - e : e), lerp(b.y0 - 1, b.y1 + 1, t), 1 - 0.1 * (1 - e))); }
    } else { // seen from above, toes up in the photo: turn them towards us
      const wd = 11.8 * A.wide * (L.h / 170), len = Math.min(16.5, (b.h / b.w) * 11 * 0.56) * A.long * (L.h / 170), top = L.ankle + 1.2;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const e = j / (m - 1), t = i / (n - 1), persp = 0.86 + 0.2 * t, cx = ax - 0.3 + fw * 0.42 * t; G.push(V(s * (cx + (e - 0.5) * wd * persp), top - len * t, lerp(b.x0 - 1, b.x1 + 1, s < 0 ? e : 1 - e), lerp(b.y1 + 1, b.y0 - 1, t), 1.02 - 0.12 * (1 - t))); }
    }
    drawGrid(dst, tex, G, n, m);
  }
}

/** Where rigid things sit: centre x, top or centre y, width in cm. */
export function seat(cat, sub, p, L) {
  const b = p.box, asp = b.w / b.h, head = 7.55, k = L.h / 170;
  if (cat === 'hat') return asp > 1.35 ? { x: 0, y: L.chin + 18.2, w: head * 4.1, base: 0.80 } : { x: 0, y: L.chin + 14.2, w: head * 2.36, base: 1 };
  if (cat === 'glasses') return { x: 0, y: L.chin + 10.9, w: head * 1.86, base: 0.5 };
  if (cat === 'jewel') return { x: 0, y: L.neckBase - 0.5, w: L.neck * 2.7, base: 0 };
  if (cat === 'bag') return { x: L.hand[0] + 1.5, y: L.hand[1] + 6, w: 25 * k * Math.min(1.1, Math.max(0.6, asp)), base: 0 };
  return { x: 0, y: L.chest, w: 14, base: 0.5 };
}

function wearThing(dst, tex, cat, p, body, V, A, sub) {
  const { L } = body, b = p.box, n = 24, G = [];
  if (cat === 'belt') {
    const y = lerp(L.waist, L.hip, 0.3), hw = body.torso(y) + 1, ht = 3.6 * A.long, C = 41; for (let i = 0; i < 4; i++) for (let j = 0; j < C; j++) { const u = (j / (C - 1)) * 2 - 1, v = i / 3, su = u >= -0.12 ? (u + 0.12) * 0.24 : 0.98 + u * 0.24; G.push(V(u * hw * A.wide, y + ht / 2 - ht * v + 0.7 * u * u, b.x0 + b.w * clamp(su, 0, 1), lerp(b.y0 - 1, b.y1 + 1, v), round(u, 0.3))); }
    // the jump between the two ends of the belt hides under the buckle
    const cut = Math.floor((C - 1) * 0.44); for (const [f, t] of [[0, cut], [cut + 1, C - 1]]) { const g = []; for (let i = 0; i < 4; i++) for (let j = f; j <= t; j++) g.push(G[i * C + j]); drawGrid(dst, tex, g, 4, t - f + 1); } return;
  }
  if (cat === 'scarf') {
    const tall = b.h > b.w, long = Math.max(b.w, b.h), ww = Math.min(b.w, b.h), W = 7.2 * A.wide, total = clamp((long / ww) * 15, 60, 190) * A.long, side = total / 2 - 14, nk = L.neck + 1.6;
    const path = [[-nk - 1.5, L.neckBase - side], [-nk - 1.2, L.chest], [-nk - 0.3, L.neckBase - 3], [-nk * 0.8, L.neckBase + 1.2], [0, L.neckBase - 2.6], [nk * 0.8, L.neckBase + 1.2], [nk + 0.3, L.neckBase - 3], [nk + 1.2, L.chest], [nk + 1.5, L.neckBase - side]].map(([x, y]) => ({ x, y })), P = resample(path, 90);
    for (let i = 0; i < 90; i++) { const a = P[Math.max(0, i - 2)], c = P[Math.min(89, i + 2)], l = Math.hypot(c.x - a.x, c.y - a.y), nx = -(c.y - a.y) / l, ny = (c.x - a.x) / l, t = i / 89, gather = lerp(1, 0.55, ss(1 - Math.abs(t - 0.5) * 3.2)); for (let j = 0; j < 9; j++) { const e = j / 8 - 0.5; G.push(V(P[i].x + nx * e * W * gather * 1.25, P[i].y + ny * e * W * gather * 1.25, tall ? b.x0 + b.w * (e + 0.5) : b.x0 + b.w * t, tall ? b.y0 + b.h * t : b.y0 + b.h * (e + 0.5), round(e * 2, 0.3))); } } drawGrid(dst, tex, G, 90, 9); return;
  }
  const S = seat(cat, sub, p, L), W = S.w * A.wide, H = (S.w * A.long * b.h) / b.w, cy = S.y + (S.base - 0.5) * H, co = Math.cos(A.rot), si = Math.sin(A.rot);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const e = j / (n - 1) - 0.5, t = i / (n - 1) - 0.5, x = e * W, y = -t * H; G.push(V(S.x + x * co - y * si, cy + x * si + y * co, lerp(b.x0 - 1, b.x1 + 1, e + 0.5), lerp(b.y0 - 1, b.y1 + 1, t + 0.5), 1)); }
  drawGrid(dst, tex, G, n, n);
}
