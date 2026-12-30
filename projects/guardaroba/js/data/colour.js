/* Main colours of a cut-out, their names, and how well a few garments go together. Pure functions. */
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export function toLab(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const hex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
export const unhex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Hue in degrees, chroma, lightness. */
export function lch(h) { const [L, a, b] = toLab(...unhex(h)); return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 }; }

export const NAMES = ['black', 'grey', 'white', 'beige', 'brown', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'navy', 'purple', 'pink'];
export function nameOf(h) {
  const { L, C, h: H } = lch(h);
  if (L < 20 && C < 12) return 'black';
  if (C < 8.5) return L > 82 ? 'white' : L < 24 ? 'black' : H > 45 && H < 110 && C > 5.5 && L > 60 ? 'beige' : 'grey';
  if (H > 35 && H < 105 && C < 30 && L > 60) return 'beige';
  if (H > 25 && H < 95 && L < 52 && C < 46) return 'brown';
  if (H < 8 || H >= 335) return L > 55 ? 'pink' : 'red';
  if (H < 45) return L > 68 ? 'pink' : 'red';
  if (H < 72) return L < 45 ? 'brown' : 'orange';
  if (H < 105) return 'yellow';
  if (H < 170) return 'green';
  if (H < 225) return 'teal';
  if (H < 300) return L < 30 ? 'navy' : 'blue';
  return 'purple';
}

/** Up to `n` main colours of the opaque pixels: small k-means in Lab, near-identical clusters merged. */
export function mainColours({ w, h, d }, n = 3) {
  const P = [], step = Math.max(1, Math.floor(Math.sqrt((w * h) / 9000)));
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const i = (y * w + x) * 4; if (d[i + 3] > 235) P.push({ c: [d[i], d[i + 1], d[i + 2]], l: toLab(d[i], d[i + 1], d[i + 2]) }); }
  if (P.length < 8) return [];
  const D = (a, b) => 0.55 * (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, K = [P[Math.floor(P.length / 2)].l]; // lightness counts less: folds are not colours
  while (K.length < 5) { let far = null, v = -1; for (let i = 0; i < P.length; i += 7) { const m = Math.min(...K.map((k) => D(k, P[i].l))); if (m > v) { v = m; far = P[i].l; } } K.push(far); }
  let G = []; for (let it = 0; it < 8; it++) { G = K.map(() => ({ n: 0, l: [0, 0, 0], c: [0, 0, 0] })); for (const p of P) { let b = 0, v = 1e9; K.forEach((k, i) => { const e = D(k, p.l); if (e < v) { v = e; b = i; } }); const g = G[b]; g.n++; for (let c = 0; c < 3; c++) { g.l[c] += p.l[c]; g.c[c] += p.c[c]; } } G.forEach((g, i) => { if (g.n) K[i] = g.l.map((v) => v / g.n); }); }
  let L = G.filter((g) => g.n).map((g) => ({ n: g.n, l: g.l.map((v) => v / g.n), c: g.c.map((v) => v / g.n) }));
  for (let again = true; again;) { again = false; outer: for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (D(L[i].l, L[j].l) < 260 || (Math.hypot(L[i].l[1] - L[j].l[1], L[i].l[2] - L[j].l[2]) < 9 && Math.abs(L[i].l[0] - L[j].l[0]) < 34)) { const a = L[i], b = L[j], t = a.n + b.n, mix = (k) => a[k].map((v, c) => (v * a.n + b[k][c] * b.n) / t); L[i] = { n: t, l: mix('l'), c: mix('c') }; L.splice(j, 1); again = true; break outer; } }
  return L.sort((a, b) => b.n - a.n).filter((g) => g.n / P.length > 0.08).slice(0, n).map((g) => { const x = hex(g.c); return { hex: x, share: +(g.n / P.length).toFixed(2), name: nameOf(x) }; });
}

const NEUTRAL = new Set(['black', 'grey', 'white', 'beige', 'navy', 'brown']);
export const neutral = (h) => NEUTRAL.has(nameOf(h)) || lch(h).C < 14;
/** 0..1: do these garments sit well together? `list` = main colour (hex) of each piece, big pieces first. */
export function harmony(list) {
  const loud = list.filter((h) => !neutral(h)).map(lch); let s = 0.8;
  if (loud.length) { let worst = 1; for (let i = 0; i < loud.length; i++) for (let j = i + 1; j < loud.length; j++) { let d = Math.abs(loud[i].h - loud[j].h); if (d > 180) d = 360 - d; const v = d < 28 ? 1 : d < 62 ? 0.75 : d > 145 ? 0.72 : 0.32; worst = Math.min(worst, 1 - (1 - v) * Math.min(1, (loud[i].C + loud[j].C) / 70)); } s = 0.35 + 0.65 * worst; if (loud.length > 2) s -= 0.18 * (loud.length - 2); if (loud.length === 1) s = 0.97; }
  if (list.length > 1) { const L = list.slice(0, 3).map((h) => lch(h).L), r = Math.max(...L) - Math.min(...L); s += r < 10 ? -0.10 : r > 28 ? 0.05 : 0; }
  const n = list.map(nameOf); if (n.includes('black') && n.includes('navy')) s -= 0.12; if (n.includes('black') && n.includes('brown')) s -= 0.08;
  return Math.max(0, Math.min(1, s));
}
