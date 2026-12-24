/**
 * Houses. Plan, height, neighbours and street fronts come from the map data;
 * everything you see on the wall (colour, windows, shutters, doors, shops) is a
 * plausible invention in the local manner, always the same for the same house.
 */
import { rng, hex, mixc, Buf, Face, triangulate, clip, WALL as W } from './build.js';

const PLASTER = [0xe2c480, 0xdcb76c, 0xe6d2a2, 0xd3a663, 0xcf9157, 0xc98050, 0xd8a98c, 0xe3cfa8, 0xcdbf8c, 0xd9c7a4, 0xc4b79c, 0xb9674a, 0xe8dcc0, 0xd6ae74, 0xc88f60].map(hex).map((c) => mixc(c, [206, 196, 176], 0.3));
const MODERN = [0xe6dfcf, 0xdccaa4, 0xd9b98a, 0xcfc8b8, 0xe2d6b8, 0xc9a07a, 0xb98566, 0xd8d3c6, 0xc7b28e].map(hex).map((c) => mixc(c, [206, 200, 188], 0.25));
const SHUT = [0xc6c8c0, 0xb8bdb4, 0x35503f, 0x2c4435, 0x5b4030, 0x6d4c36, 0x74857a, 0x8a9086, 0x4a5a50].map(hex);
const STONE = [0xb9b1a0, 0xa9a394, 0xc6bda8, 0x9d988c].map(hex), BRICK = [0xb37a5e, 0xa66d52, 0xbb8767].map(hex), WOOD = [0x5a3c28, 0x6b4a30, 0x3e3026, 0x2f4a3c, 0x774f30].map(hex), IRON = hex(0x24272a), COPPER = hex(0x6b4632), WHITE = hex(0xe9e6dc);
const TENT = [0x8d2f2c, 0x2f5a47, 0xd8c9a4, 0xb0552f, 0x37506b, 0xc9a24a].map(hex);
const pick = (r, a) => a[Math.floor(r() * a.length)];
const MAXD = 0.42;

/** Everything decided once per house. b is a row of town.json. */
export function plan(b) {
  const [seed, hd, roof, kind, , zone, pd, ed, cov, lm] = b, r = rng(seed + 7), p = pd.map((v) => v / 10), n = p.length / 2, h = hd / 10, edges = [];
  let area = 0, main = null;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], L = Math.hypot(bx - ax, bz - az), t = ed[i] & 3, e = { ax, az, bx, bz, L, t, shop: ed[i] >> 2, cov: cov[i] / 10 }; edges.push(e); area += ax * bz - bx * az; if (!main || (t === 1 ? L : L * 0.35) > main.w) main = { e, w: t === 1 ? L : L * 0.35 }; }
  area = Math.abs(area) / 2; const old = zone === 0, flat = kind === 2 || (!old && area > 700 && r() < 0.7) || (!old && h > 17), brick = kind === 3 || (old ? r() < 0.13 : r() < 0.1);
  const base = old ? 3.7 + r() * 0.7 : h > 9 ? 3.1 : 2.95, fl = Math.max(1, Math.round((h - (h < 4.6 ? 0 : base)) / (old ? 3.35 : 3.05)) + (h < 4.6 ? 0 : 1)), ground = fl === 1 ? h : base;
  return { seed: seed & 255, r, p, n, h, edges, area, main: main.e, kind, zone, old, flat, brick, lm, fl, ground, step: fl > 1 ? (h - ground) / (fl - 1) : 0, roof: roof || 0x9a5a40,
    col: brick ? pick(r, BRICK) : pick(r, old ? PLASTER : MODERN), low: r(), wall: brick ? W.brick : r() < (old ? 0.4 : 0.12) ? W.plasterOld : W.plaster, shut: pick(r, SHUT), shutKind: old ? 0 : r() < 0.55 ? 0 : 1, stone: pick(r, STONE), wood: pick(r, WOOD), frame: r() < 0.62, course: r() < 0.6, bay: (old ? 2.7 : 3.1) + r() * 0.8, ww: 0.96 + r() * 0.2, balc: r(), rust: r() < 0.22, tent: pick(r, TENT) };
}

function openings(B, f, e, y0, y1, holes, col, lay, sh) { // wall band with rectangular holes, sorted along s
  let s = 0; const lo = Math.min(...holes.map((h) => h.y0)), hi = Math.max(...holes.map((h) => h.y1)), S = (y) => sh[0] + (sh[1] - sh[0]) * (y - y0) / (y1 - y0);
  f.rect(0, e.L, y0, lo, 0, col, lay, { sh: [sh[0], S(lo)] }); f.rect(0, e.L, hi, y1, 0, col, lay, { sh: [S(hi), sh[1]] });
  for (const h of holes) { const o = { sh: [S(lo), S(hi)] }; f.rect(s, h.s0, lo, hi, 0, col, lay, o); if (h.y0 > lo) f.rect(h.s0, h.s1, lo, h.y0, 0, col, lay, o); if (h.y1 < hi) f.rect(h.s0, h.s1, h.y1, hi, 0, col, lay, o); s = h.s1; }
  f.rect(s, e.L, lo, hi, 0, col, lay, { sh: [S(lo), S(hi)] });
}
function reveal(f, h, d, c, lay) { f.side(h.s0, h.y0, h.y1, 0, -d, 1, c, lay, 0.62); f.side(h.s1, h.y0, h.y1, 0, -d, -1, c, lay, 0.62); f.shelf(h.s0, h.s1, h.y1, 0, -d, -1, c, lay, 0.45); f.shelf(h.s0, h.s1, h.y0, 0, -d, 1, c, lay, 0.8); }

function windowAt(B, f, k, h, r, lod, floor) {
  const w = h.s1 - h.s0, lit = Math.floor(1 + r() * 254), glowing = r() < 0.34 ? lit : 0, st = r();
  if (lod === 0) {
    reveal(f, h, 0.17, mixc(k.col, WHITE, 0.25), W.plaster);
    f.rect(h.s0, h.s1, h.y0, h.y1, -0.17, k.old ? [214, 206, 190] : WHITE, W.window, { fit: true, glow: glowing, sh: [0.72, 0.55] });
    f.box(h.s0 - 0.12, h.s1 + 0.12, h.y0 - 0.08, h.y0, 0, 0.13, k.stone, W.trim);
    if (k.frame && !k.brick) { const c = mixc(k.stone, WHITE, 0.35), t = 0.13; f.box(h.s0 - t, h.s0, h.y0, h.y1, 0, 0.035, c, W.trim); f.box(h.s1, h.s1 + t, h.y0, h.y1, 0, 0.035, c, W.trim); f.box(h.s0 - t - 0.03, h.s1 + t + 0.03, h.y1, h.y1 + 0.17, 0, 0.06, c, W.trim); }
  } else f.rect(h.s0, h.s1, h.y0, h.y1, 0.015, k.old ? [214, 206, 190] : WHITE, W.window, { fit: true, glow: glowing, sh: [0.6, 0.5] });
  if (k.shutKind === 0) { // louvred shutters: open on the wall, closed, or one of each
    const g = lod === 0 ? 0.05 : 0.03, leaf = (a, b, d0) => { if (lod === 0) { f.box(a, b, h.y0 + 0.01, h.y1, d0, d0 + 0.045, k.shut, W.louvre, { sh: [0.95, 0.9] }); for (const [p, q] of [[a, a + 0.07], [b - 0.07, b]]) f.rect(p, q, h.y0 + 0.01, h.y1, d0 + 0.05, k.shut, W.dark); for (const y of [h.y0 + 0.01, (h.y0 + h.y1) / 2 - 0.05, h.y1 - 0.09]) f.rect(a, b, y, y + 0.08, d0 + 0.052, k.shut, W.dark); } else f.rect(a, b, h.y0, h.y1, g, k.shut, W.louvre, { sh: [0.95, 0.9] }); };
    const o = k.frame && !k.brick ? 0.04 : 0.012;
    if (st < 0.6) { leaf(h.s0 - w / 2 - 0.03, h.s0 - 0.03, o); leaf(h.s1 + 0.03, h.s1 + w / 2 + 0.03, o); }
    else if (st < 0.88) { leaf(h.s0 + 0.01, h.s0 + w / 2, lod === 0 ? -0.07 : 0.02); leaf(h.s0 + w / 2 + 0.005, h.s1 - 0.01, lod === 0 ? -0.07 : 0.02); }
    else { leaf(h.s0 - w / 2 - 0.03, h.s0 - 0.03, o); leaf(h.s0 + w / 2, h.s1 - 0.01, lod === 0 ? -0.07 : 0.02); }
  } else { const t = st < 0.3 ? 0 : st < 0.75 ? 0.3 : 1; if (t) f.rect(h.s0, h.s1, h.y1 - (h.y1 - h.y0) * t, h.y1, lod === 0 ? -0.1 : 0.025, k.shut, W.roller, { sh: [0.85, 0.6] }); } // roller blinds
  if (lod === 0 && floor > 0 && r() < 0.13) { // flower box
    f.box(h.s0 + 0.05, h.s1 - 0.05, h.y0, h.y0 + 0.16, 0.02, 0.2, [150, 82, 54], W.trim); f.box(h.s0 + 0.02, h.s1 - 0.02, h.y0 + 0.14, h.y0 + 0.36, 0, 0.27, [92, 116, 58], W.hedge);
  }
}
function balcony(f, s0, s1, y, lod) {
  f.box(s0, s1, y - 0.14, y, 0, 0.95, [182, 174, 158], W.trim); const t = y + 1.0;
  f.box(s0, s1, t - 0.04, t, 0.9, 0.94, IRON, W.dark); if (lod) { f.rect(s0, s1, y, t, 0.92, IRON, W.dark, { sh: [0.6, 0.6] }); return; }
  for (let s = s0 + 0.03; s < s1; s += 0.13) f.box(s, s + 0.016, y, t, 0.91, 0.926, IRON, W.dark);
  for (const [s, dir] of [[s0, -1], [s1 - 0.016, 1]]) for (let d = 0.08; d < 0.9; d += 0.13) { f.box(s, s + 0.016, y, t - 0.03, d, d + 0.016, IRON, W.dark); void dir; }
  f.box(s0, s0 + 0.03, t - 0.04, t, 0, 0.94, IRON, W.dark); f.box(s1 - 0.03, s1, t - 0.04, t, 0, 0.94, IRON, W.dark);
}
function door(f, k, s, w, h, r, lod, arched) {
  const d = 0.26, c = mixc(k.stone, WHITE, 0.2), t = 0.2;
  f.rect(s, s + w, 0, h, lod ? 0.012 : -d, k.wood, W.planks, { sh: [0.6, 0.72] });
  if (!lod) { f.side(s, 0, h, 0, -d, 1, c, W.trim, 0.6); f.side(s + w, 0, h, 0, -d, -1, c, W.trim, 0.6); f.shelf(s, s + w, h, 0, -d, -1, c, W.trim, 0.4);
    for (let i = 0; i < 2; i++) for (const [y0, y1] of [[0.25, h * 0.36], [h * 0.4, h * 0.72], [h * 0.76, h - 0.15]]) f.box(s + 0.1 + i * w / 2, s + (i + 1) * w / 2 - 0.1, y0, y1, -d, -d + 0.03, mixc(k.wood, [0, 0, 0], 0.12), W.planks); }
  f.box(s - t, s, 0, h, 0, 0.05, c, W.trim); f.box(s + w, s + w + t, 0, h, 0, 0.05, c, W.trim); f.box(s - t - 0.04, s + w + t + 0.04, h, h + 0.24, 0, 0.08, c, W.trim);
  if (arched) f.box(s + w / 2 - 0.13, s + w / 2 + 0.13, h - 0.02, h + 0.34, 0, 0.12, c, W.trim);
}
function shopFront(f, k, s, w, h, r, lod, food, signs) {
  const d = 0.35, shut = !food && r() < 0.16;
  f.rect(s, s + w, 0.02, h, lod ? 0.01 : -d, shut ? [150, 150, 144] : k.wood, shut ? W.roller : W.shop, { fit: !shut, glow: shut ? 0 : 200 + r() * 50, sh: [0.75, 0.6] });
  if (!lod) { f.side(s, 0, h, 0, -d, 1, k.stone, W.trim, 0.6); f.side(s + w, 0, h, 0, -d, -1, k.stone, W.trim, 0.6); f.shelf(s, s + w, h, 0, -d, -1, k.stone, W.trim, 0.4); }
  f.box(s - 0.16, s, 0, h + 0.1, 0, 0.06, k.stone, W.trim); f.box(s + w, s + w + 0.16, 0, h + 0.1, 0, 0.06, k.stone, W.trim);
  if (r() < (food ? 0.75 : 0.45)) { // awning
    const y = h + 0.16, o = 1.25, b = f.b, c = k.tent, len = Math.hypot(o, 0.62), ny = o / len, no = 0.62 / len; let i;
    for (const g of [1, -1]) { i = b.n; for (const [q, dd, yy, v] of [[s - 0.1, 0.03, y, 0], [s + w + 0.1, 0.03, y, 0], [s + w + 0.1, o, y - 0.62, 0.87], [s - 0.1, o, y - 0.62, 0.87]]) { const [x, z] = f.p(q, dd); b.v(x, yy, z, f.nx * no * g, ny * g, f.nz * no * g, q / 1.6, v, c, g > 0 ? 1 : 0.6, W.fabric.i, k.seed); } b.q(i, i + 1, i + 2, i + 3); }
    f.rect(s - 0.1, s + w + 0.1, y - 0.86, y - 0.62, o, c, W.fabric, { sh: [0.95, 1] });
  } else if (signs) { const y = h + 0.14, sw = Math.min(w, 3), a = s + (w - sw) / 2; f.box(a, a + sw, y, y + 0.46, 0.02, 0.08, food ? [58, 40, 32] : [44, 52, 46], W.dark); const [x0, z0] = f.p(a + 0.06, 0.085), [x1, z1] = f.p(a + sw - 0.06, 0.085); const [xo, zo] = f.p(a + 0.06, 1.085), flip = (x1 - x0) * (zo - z0) - (z1 - z0) * (xo - x0) < 0; signs.push([...(flip ? [x1, z1, x0, z0] : [x0, z0, x1, z1]), y + 0.03, y + 0.43, food ? 2 : 1, k.seed]); }
}

function front(B, k, e, lod, signs) {
  const f = new Face(B, e.ax, e.az, e.bx, e.bz), r = rng(k.seed * 131 + Math.round(e.L * 10)), street = e.t === 1, y0b = e.t === 2 ? e.cov : 0; f.seed = k.seed; f.off = (k.seed * 7) % 13;
  const plaster = k.col, lay = k.wall;
  if (e.t === 2) { if (k.h - y0b > 0.3) f.rect(0, e.L, y0b, k.h, 0, mixc(plaster, [150, 140, 126], 0.3), lay, { sh: [0.75, 0.85] }); return; }
  const blind = e.L < 2.2 || (!street && e.L < 16 && r() < 0.25), lo = lod > 0 || !street ? 1 : 0;
  if (k.kind === 2) { // sheds, garages, halls
    const c = k.h < 4 ? plaster : mixc(plaster, [200, 196, 186], 0.5); f.rect(0, e.L, 0, k.h, 0, c, k.h > 5 && k.low < 0.5 ? W.flat : lay, { sh: [0.72, 0.95] });
    if (blind) return; const n = Math.floor(e.L / 6); for (let i = 0; i < n; i++) { const s = e.L * (i + 0.5) / n; if (r() < 0.35) f.rect(s - 1.5, s + 1.5, 0.02, Math.min(3.2, k.h - 0.5), 0.02, [138, 142, 140], W.roller, { sh: [0.7, 0.8] }); else if (k.h > 4.5) f.rect(s - 1.6, s + 1.6, k.h - 2, k.h - 1, 0.02, [150, 152, 150], W.window, { fit: true, sh: [0.6, 0.6] }); } f.rect(0, e.L, k.h - 0.25, k.h + 0.12, 0.03, [150, 146, 138], W.trim); return;
  }
  if (blind || k.kind === 3) { f.rect(0, e.L, 0, 1.2, 0, plaster, lay, { sh: [0.6, 0.92] }); f.rect(0, e.L, 1.2, k.h, 0, plaster, lay, { sh: [0.92, 0.95] }); if (k.kind === 3 && e.L > 7) for (let i = 0, n = Math.floor(e.L / 5); i < n; i++) f.rect(e.L * (i + 0.5) / n - 0.5, e.L * (i + 0.5) / n + 0.5, k.h * 0.45, k.h * 0.8, 0.02, [90, 86, 80], W.window, { fit: true, sh: [0.5, 0.5] }); return; }
  /* bays */
  const n = Math.max(1, Math.floor((e.L - 0.5) / k.bay)), bw = e.L / n, X = (i) => (i + 0.5) * bw;
  const mainDoor = street && e === k.main ? (n > 2 ? 1 + Math.floor(r() * (n - 2)) : Math.floor(r() * n)) : -1, plinth = 0.55 + k.low * 0.5, lowCol = k.rust ? mixc(k.stone, plaster, 0.25) : plaster;
  // ground floor
  const g = [], G = k.ground, shopH = Math.min(G - 0.75, 2.9), garage = !k.old && street && n > 1 ? Math.floor(r() * n) : -1;
  for (let i = 0; i < n; i++) {
    if (i === mainDoor) { const w = k.old ? 1.35 + (k.low > 0.6 ? 0.6 : 0) : 1.1, h = Math.min(G - 0.5, k.old ? 2.7 + (k.low > 0.6 ? 0.35 : 0) : 2.25); g.push({ s0: X(i) - w / 2, s1: X(i) + w / 2, y0: 0, y1: h, t: 'door' }); }
    else if (e.shop && bw > 2.1) { const w = Math.min(bw - 0.7, 3.1); g.push({ s0: X(i) - w / 2, s1: X(i) + w / 2, y0: 0, y1: shopH, t: 'shop' }); }
    else if (i === garage && mainDoor >= 0) g.push({ s0: X(i) - 1.15, s1: X(i) + 1.15, y0: 0, y1: 2.25, t: 'garage' });
    else if (r() < (street ? 0.85 : 0.55)) { const w = k.ww * 0.95, y0 = k.old ? 1.45 : 1.0; g.push({ s0: X(i) - w / 2, s1: X(i) + w / 2, y0, y1: Math.min(G - 0.45, y0 + (k.old ? 1.45 : 1.4)), t: 'win' }); }
  }
  if (!lo && g.length) openings(B, f, e, 0, G, g, lowCol, k.rust ? W.ashlar : lay, [0.62, 1]); else { f.rect(0, e.L, 0, 1.3, 0, lowCol, lay, { sh: [0.6, 0.93] }); f.rect(0, e.L, 1.3, G, 0, lowCol, lay, { sh: [0.93, 1] }); }
  { let s = 0; const c = mixc(k.stone, [120, 112, 100], 0.35); for (const h of [...g.filter((q) => q.y0 < plinth), { s0: e.L, s1: e.L }]) { const a = s, b = h.s0 - (h.t ? 0.2 : 0); if (b > a) { if (lo) f.rect(a, b, 0, plinth, 0.02, c, W.trim, { sh: [0.55, 0.9] }); else { f.rect(a, b, 0, plinth, 0.045, c, W.trim, { sh: [0.55, 0.92] }); f.shelf(a, b, plinth, 0, 0.045, 1, c, W.trim); } } s = h.s1 + 0.2; } }
  for (const h of g) {
    if (h.t === 'door') door(f, k, h.s0, h.s1 - h.s0, h.y1, r, lo, k.low > 0.6);
    else if (h.t === 'shop') shopFront(f, k, h.s0, h.s1 - h.s0, h.y1, r, lo, e.shop === 2, lod === 0 ? signs : null);
    else if (h.t === 'garage') { f.rect(h.s0, h.s1, 0.01, h.y1, lo ? 0.015 : -0.14, mixc(k.shut, [140, 140, 130], 0.4), W.roller, { sh: [0.65, 0.7] }); if (!lo) reveal(f, h, 0.14, lowCol, W.plaster); }
    else { const keep = k.shutKind; if (k.old && street) k.shutKind = r() < 0.5 ? 2 : keep; windowAt(B, f, k, h, r, lo, 0); if (k.shutKind === 2 && !lo) { for (let s = h.s0 + 0.06; s < h.s1; s += 0.125) f.box(s, s + 0.018, h.y0, h.y1, 0.0, 0.018, IRON, W.dark); for (const y of [0.25, 0.75]) f.box(h.s0, h.s1, h.y0 + (h.y1 - h.y0) * y, h.y0 + (h.y1 - h.y0) * y + 0.03, 0, 0.024, IRON, W.dark); } k.shutKind = keep; }
  }
  if (k.course && k.fl > 1 && !lo) f.box(0, e.L, G - 0.1, G + 0.08, 0, 0.07, mixc(k.stone, WHITE, 0.25), W.trim);
  // upper floors
  for (let q = 1; q < k.fl; q++) {
    const y0 = G + (q - 1) * k.step, y1 = y0 + k.step, top = q === k.fl - 1, small = top && k.old && k.fl > 3 && k.low > 0.35, wh = small ? 0.85 : Math.min(k.step - 1.25, q === 1 && k.old ? 1.85 : 1.6), sill = small ? k.step * 0.42 : Math.max(0.85, (k.step - wh) * 0.52), hs = [];
    for (let i = 0; i < n; i++) if (r() < (street ? 0.965 : 0.7)) { const w = small ? 0.8 : k.ww; hs.push({ s0: X(i) - w / 2, s1: X(i) + w / 2, y0: y0 + sill, y1: y0 + sill + wh, bal: false }); }
    if (q === 1 && k.balc < (k.old ? 0.2 : 0.4) && street && hs.length > 1) { const h = hs[Math.floor(hs.length / 2)]; h.y0 = y0 + 0.12; h.bal = true; }
    const sh = [1, top ? 0.78 : 1]; if (!lo && hs.length) openings(B, f, e, y0, y1, hs, plaster, lay, sh); else f.rect(0, e.L, y0, y1, 0, plaster, lay, { sh });
    for (const h of hs) { windowAt(B, f, k, h, r, lo, small ? 0 : q); if (h.bal) balcony(f, h.s0 - (k.old ? 0.45 : 1), h.s1 + (k.old ? 0.45 : 1), h.y0, lo); }
  }
  if (street && !lo) { // eaves cornice, rain pipe
    f.box(0, e.L, k.h - 0.34, k.h - 0.18, 0, 0.1, mixc(plaster, WHITE, 0.35), W.trim, { sh: [0.7, 0.7] }); f.box(0, e.L, k.h - 0.18, k.h, 0, 0.22, mixc(plaster, WHITE, 0.3), W.trim, { sh: [0.6, 0.6] });
    if (e.L > 4) { const s = r() < 0.5 ? 0.12 : e.L - 0.22; f.box(s, s + 0.1, 0.25, k.h - 0.1, 0.03, 0.13, COPPER, W.dark, { sh: [0.8, 0.8] }); }
  }
}

/* ------------------------------------------------------------ roofs */
function offsetPoly(k) { // push out only the edges that have eaves
  const E = k.edges, n = E.length, o = [];
  for (let i = 0; i < n; i++) {
    const a = E[(i + n - 1) % n], b = E[i], da = a.t === 2 ? 0 : MAXD, db = b.t === 2 ? 0 : MAXD, ua = [(a.bx - a.ax) / a.L, (a.bz - a.az) / a.L], ub = [(b.bx - b.ax) / b.L, (b.bz - b.az) / b.L], na = [ua[1], -ua[0]], nb = [ub[1], -ub[0]], cr = ua[0] * ub[1] - ua[1] * ub[0];
    if (Math.abs(cr) < 0.2) { const d = (da + db) / 2; o.push(b.ax + nb[0] * d, b.az + nb[1] * d); continue; }
    const px = a.ax + na[0] * da, pz = a.az + na[1] * da, qx = b.ax + nb[0] * db, qz = b.az + nb[1] * db, t = ((qx - px) * ub[1] - (qz - pz) * ub[0]) / cr; o.push(px + ua[0] * t, pz + ua[1] * t);
  }
  return o;
}
function roof(B, k, lod) {
  const c = hex(k.roof), h = k.h;
  if (k.flat) {
    const p = k.p, tr = triangulate(p), i = B.n, g = mixc(c, [128, 124, 116], 0.5); for (let j = 0; j < p.length; j += 2) B.v(p[j], h - 0.05, p[j + 1], 0, 1, 0, p[j] / 3, p[j + 1] / 3, g, 1, (k.kind === 2 && k.area > 250 ? W.sheet : W.flat).i, k.seed); for (let j = 0; j < tr.length; j += 3) B.t(i + tr[j], i + tr[j + 2], i + tr[j + 1]);
    return;
  }
  const e = k.main, u = [(e.bx - e.ax) / e.L, (e.bz - e.az) / e.L], v = [-u[1], u[0]]; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < k.p.length; i += 2) { const a = k.p[i] * u[0] + k.p[i + 1] * u[1], b = k.p[i] * v[0] + k.p[i + 1] * v[1]; u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b); }
  // slopes as planes: height = h + m·(distance from that side); the roof is the lowest of them
  const wide = v1 - v0, m = Math.min(0.34, 3.4 / (wide / 2)), party = k.edges.filter((q) => q.t === 2).length, hip = !(k.old && party > 0), P = [{ a: v[0] * m, b: v[1] * m, c: -v0 * m }, { a: -v[0] * m, b: -v[1] * m, c: v1 * m }]; if (hip) P.push({ a: u[0] * m, b: u[1] * m, c: -u0 * m }, { a: -u[0] * m, b: -u[1] * m, c: u1 * m });
  const H = (x, z) => h + Math.min(...P.map((q) => q.a * x + q.b * z + q.c)), out = lod > 1 ? k.p : offsetPoly(k), light = mixc(c, [176, 104, 72], 0.35);
  P.forEach((q, i) => {
    let p = out; P.forEach((o, j) => { if (i !== j && p.length >= 6) p = clip(p, o.a - q.a, o.b - q.b, o.c - q.c); }); if (p.length < 6) return;
    const l = Math.hypot(q.a, q.b), dx = q.a / l, dz = q.b / l, N = [-q.a, 1, -q.b], nl = Math.hypot(...N), s = B.n, tr = triangulate(p), k2 = Math.sqrt(1 + l * l) / 1.6;
    for (let j = 0; j < p.length; j += 2) { const x = p[j], z = p[j + 1], y = h + q.a * x + q.b * z + q.c + 0.06; B.v(x, y, z, N[0] / nl, N[1] / nl, N[2] / nl, (x * -dz + z * dx) / 1.6, (x * dx + z * dz) * k2, light, 1, W.coppi.i, k.seed); }
    for (let j = 0; j < tr.length; j += 3) B.t(s + tr[j], s + tr[j + 2], s + tr[j + 1]);
  });
  // gables and eaves
  k.edges.forEach((e, i) => {
    const f = new Face(B, e.ax, e.az, e.bx, e.bz), cuts = [0, e.L]; f.seed = k.seed; const at = (s) => [e.ax + f.ux * s, e.az + f.uz * s];
    for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { const d = (x, z) => (P[a].a - P[b].a) * x + (P[a].b - P[b].b) * z + P[a].c - P[b].c, d0 = d(...at(0)), d1 = d(...at(e.L)); if ((d0 > 0) !== (d1 > 0)) cuts.push(e.L * d0 / (d0 - d1)); } cuts.sort((a, b) => a - b);
    for (let c = 0; c + 1 < cuts.length; c++) { const a = cuts[c], b = cuts[c + 1], ya = H(...at(a)) + 0.03, yb = H(...at(b)) + 0.03; if (b - a > 0.05 && Math.max(ya, yb) > h + 0.08) f.poly([[a, h - 0.01], [b, h - 0.01], [b, yb], [a, ya]], 0, e.t === 2 ? mixc(k.col, [150, 140, 126], 0.3) : k.col, k.wall, 0.8); }
    if (lod > 1 || e.t === 2) return; const j = (i + 1) % k.edges.length, ox = out[i * 2], oz = out[i * 2 + 1], qx = out[j * 2], qz = out[j * 2 + 1], g = new Face(B, ox, oz, qx, qz), ya = H(ox, oz) + 0.06, yb = H(qx, qz) + 0.06; if (!(g.L > 0.2)) return;
    g.poly([[0, ya - 0.13], [g.L, yb - 0.13], [g.L, yb], [0, ya]], 0.0, COPPER, W.dark, 0.8); if (lod === 0) { const s = B.n; for (const [x, z, y] of [[e.ax, e.az, H(e.ax, e.az) - 0.03], [e.bx, e.bz, H(e.bx, e.bz) - 0.03], [qx, qz, yb - 0.13], [ox, oz, ya - 0.13]]) B.v(x, y, z, 0, -1, 0, x, z, [128, 96, 70], 0.5, W.planks.i, k.seed); B.q(s, s + 3, s + 2, s + 1); B.q(s, s + 1, s + 2, s + 3); }
  });
  if (lod < 2) { const r = rng(k.seed * 77 + 5), n = k.area > 60 ? 1 + Math.floor(r() * 2.4) : 0; for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * (0.2 + r() * 0.6), b = v0 + wide * (0.32 + r() * 0.36), x = u[0] * a + v[0] * b, z = u[1] * a + v[1] * b; if (!inPoly(k.p, x, z)) continue; const y = H(x, z), w = 0.28, C = k.brick || r() < 0.4 ? BRICK[1] : k.col; box(B, x, z, u, w, 0.36, y - 0.3, y + 0.95, C, k.brick ? W.brick : W.plaster); box(B, x, z, u, w + 0.09, 0.45, y + 0.95, y + 1.05, light, W.trim); box(B, x, z, u, w * 0.55, 0.2, y + 1.05, y + 1.28, light, W.trim); } }
}
const inPoly = (p, x, z) => { let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
/** Upright box centred on x,z, turned to direction u, half sizes a (along u) and b. */
export function box(B, x, z, u, a, b, y0, y1, c, lay, sh = [0.9, 1]) {
  const v = [-u[1], u[0]], P = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [x + u[0] * s + v[0] * t, z + u[1] * s + v[1] * t]);
  for (let i = 0; i < 4; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4]; new Face(B, ax, az, bx, bz).rect(0, i % 2 ? 2 * b : 2 * a, y0, y1, 0, c, lay, { sh }); }
  const s = B.n; for (const [px, pz] of P) B.v(px, y1, pz, 0, 1, 0, px / lay.m, pz / lay.m, c, sh[1], lay.i); B.q(s, s + 3, s + 2, s + 1);
}

/** lod 0: relief you can ride past; 1: flat windows and shutters; 2: skyline. */
export function house(B, row, lod, signs) {
  if (row[9] && ['duomo', 'porta', 'teatro', 'comunale', 'stazione'].includes(row[9])) return;
  const k = plan(row);
  if (lod < 2) for (const e of k.edges) front(B, k, e, lod, signs);
  else for (const e of k.edges) { const y0 = e.t === 2 ? e.cov : 0; if (k.h - y0 < 0.3) continue; const f = new Face(B, e.ax, e.az, e.bx, e.bz); f.seed = k.seed; f.rect(0, e.L, y0, k.h, 0, k.col, W.plaster, { sh: [0.75, 0.95] }); if (e.t !== 2 && e.L > 4 && k.kind !== 2) for (let q = 0; q < k.fl; q++) { const y = q ? k.ground + (q - 1) * k.step + 0.9 : 1.2, n = Math.floor(e.L / k.bay); for (let i = 0; i < n; i++) f.rect((i + 0.5) * e.L / n - 0.5, (i + 0.5) * e.L / n + 0.5, y, y + 1.5, 0.03, k.shutKind ? [120, 118, 112] : k.shut, W.dark, { sh: [0.7, 0.7] }); } }
  roof(B, k, lod);
}
export { Buf };
