/*
 * What might this be? Rules on the outline (sleeves, legs, handles, pairs), plus words in the file or folder name.
 * It is a guess and is shown as one: `sure` stays low whenever two answers are close.
 */
import { components } from './auto.js';
import { contour, readBottom, readTop, runAt } from '../dress/shape.js';
import { mainColours } from '../data/colour.js';

const WORDS = {
  shoes: 'scarp|shoe|sneaker|stival|boot|sandal|mocassin|loafer|tacch|heel|ciabatt|ballerin', bottom: 'pantalon|jeans|trouser|pants|leggings|shorts|bermuda|chino', skirt: 'gonn|skirt', dress: 'vestit[oi]\\b|abit[oi]\\b|dress|tuta', outer: 'giacc|cappott|giubb|piumin|blazer|coat|jacket|parka|trench|cardigan|gilet|impermeabil', top: 'magli|felp|camici|t-?shirt|tshirt|polo\\b|canott|top\\b|shirt|sweat|hoodie|blus|sweater|jumper|knit',
  bag: 'bors|zain|bag|pochette|tote|backpack', hat: 'cappell|berrett|hat\\b|beanie|\\bcap\\b', glasses: 'occhial|glasses', scarf: 'sciarp|foulard|scarf|scarv|scialle', jewel: 'collan|orecchin|bracc?ial|anell|gioiell|necklace|earring|ring\\b|bracelet|jewel', belt: 'cintur|belt',
};
/** Category named in a path such as "Scarpe/IMG_2041.jpg"; the file name counts more than the folder. */
export function fromName(path = '') { const parts = path.toLowerCase().split(/[\\/]/).reverse(); for (const p of parts) for (const [c, w] of Object.entries(WORDS)) if (new RegExp(w).test(p)) return c; return null; }

const softmax = (S) => { const e = Object.entries(S).map(([k, v]) => [k, Math.exp(v * 1.6)]), t = e.reduce((s, [, v]) => s + v, 0); return e.map(([k, v]) => [k, v / t]).sort((a, b) => b[1] - a[1]); };

/** Outline measurements, all relative to the garment's own size. */
export function features(mask, w, h) {
  const { list } = components(mask, w, h), big = list.filter((c) => c.area > list[0].area * 0.35), area = list.reduce((s, c) => s + c.area, 0), C = contour(mask, w, h); let x0 = w, y0 = h, x1 = 0, y1 = 0; for (const c of list) { x0 = Math.min(x0, c.x0); y0 = Math.min(y0, c.y0); x1 = Math.max(x1, c.x1); y1 = Math.max(y1, c.y1); }
  const W = x1 - x0 + 1, H = y1 - y0 + 1, inv = new Uint8Array(w * h); for (let i = 0; i < inv.length; i++) inv[i] = mask[i] ? 0 : 1; const holes = components(inv, w, h).list.filter((c) => !c.border && c.area > W * H * 0.01), mx = (x0 + x1) / 2;
  const wide = (t) => { const y = Math.min(h - 1, Math.round(y0 + H * t)); let a = w, b = -1; for (let x = 0; x < w; x++) if (mask[y * w + x]) { a = Math.min(a, x); b = x; } return b < a ? 0 : (b - a + 1) / W; };
  let hit = 0, tot = 0; for (let y = y0; y <= y1; y += 2) for (let x = x0; x < mx; x += 2) { const p = mask[y * w + x], q = mask[y * w + Math.min(w - 1, x1 - (x - x0))]; hit += p & q; tot += p | q; }
  // longest axis of a thin thing lying askew
  let sx = 0, sy = 0, n = 0; for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) if (mask[y * w + x]) { sx += x; sy += y; n++; } sx /= n; sy /= n; let xx = 0, yy = 0, xy = 0; for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) if (mask[y * w + x]) { xx += (x - sx) ** 2; yy += (y - sy) ** 2; xy += (x - sx) * (y - sy); } const T = xx + yy, D = Math.sqrt((xx - yy) ** 2 + 4 * xy * xy), slim = Math.sqrt((T + D) / Math.max(1, T - D));
  const top = readTop(mask, w, h), low = readBottom(mask, w, h, true), sleeves = !!top?.sleeves; let arm = 0, trunk = 0; if (sleeves) { const m = (a, b) => Math.hypot((top[`${a}L`].x + (top[`${b}L`]?.x || 0)) / 2 - (top.shoL.x + top.pitL.x) / 2, (top[`${a}L`].y + (top[`${b}L`]?.y || 0)) / 2 - (top.shoL.y + top.pitL.y) / 2), chest = top.pitR.x - top.pitL.x; arm = m('cuo', 'cui') / chest; trunk = ((top.hemL.y + top.hemR.y) / 2 - (top.shoL.y + top.shoR.y) / 2) / chest; }
  const legs = !!low?.legs && Math.abs(low.cro.x - (low.heL.x + low.heR.x) / 2) < W * 0.22; const twin = big.length === 2 && Math.max(big[0].area, big[1].area) < 1.7 * Math.min(big[0].area, big[1].area); const mid = runAt(mask, w, h, y0 + H * 0.5, mx);
  // sag of the top edge between its two highest ends (straps, neckline)
  const edge = (t) => { const x = Math.round(x0 + W * t); for (let y = y0; y <= y1; y++) if (mask[y * w + Math.max(0, Math.min(w - 1, x))]) return (y - y0) / H; return 1; }, dip = edge(0.5) - Math.min(edge(0.3), edge(0.36), edge(0.42), edge(0.58), edge(0.64), edge(0.7));
  return { ar: H / W, fill: area / (W * H), parts: big.length, twin, holes: holes.length, hole: holes.reduce((s, c) => s + c.area, 0) / (W * H), holeTop: holes.length ? (holes[0].y0 - y0) / H : 1, sym: tot ? hit / tot : 0, slim, sleeves, arm, trunk, legs, legLen: legs ? (Math.max(low.heL.y, low.heR.y) - low.cro.y) / Math.max(1, low.waR.x - low.waL.x) : 0, w05: wide(0.05), w15: wide(0.15), w30: wide(0.3), w50: wide(0.5), w70: wide(0.7), w95: wide(0.95), dip, solidMid: mid ? (mid[1] - mid[0]) / W : 0, n: C.length };
}

export function guess(tex, path = '') {
  const { w, h, d } = tex, mask = new Uint8Array(w * h); for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  const f = features(mask, w, h), colours = mainColours(tex), S = { top: 0, bottom: 0, skirt: 0, dress: 0, outer: 0, shoes: 0, bag: 0, hat: 0, glasses: 0, scarf: 0, jewel: 0, belt: 0 }, dark = colours[0] ? parseInt(colours[0].hex.slice(1, 3), 16) + parseInt(colours[0].hex.slice(3, 5), 16) + parseInt(colours[0].hex.slice(5), 16) < 300 : false;
  const thin = f.fill < 0.3 && !f.sleeves;
  if (f.sleeves && f.trunk > 0.75 && f.arm > 0.15) { S.top += 2.6; const long = f.trunk > (f.arm > 0.6 ? 1.7 : 1.9); if (long) { S.outer += 2.4; S.dress += 2.0; S.top -= 1; } else if (f.arm > 0.75) S.outer += dark ? 2 : 1.3; if (f.w95 > f.w50 * 1.25 && f.trunk > 1.4) S.dress += 1.2; }
  if (f.legs && f.ar > 0.7 && !f.twin) { S.bottom += f.sleeves ? 1.6 : 3.4; if (f.ar > 1.6) S.bottom += 0.6; }
  if (f.twin) S.shoes += f.fill > 0.4 ? 3.6 : 1.5; if (f.twin && f.fill < 0.4) S.jewel += 1.5;
  if (f.slim > 6) S.belt += 3.4; else if (f.slim > 2.9) S.scarf += 2.8; if (f.slim > 6 && f.fill > 0.7) S.scarf += 1;
  const lenses = f.holes === 2 && f.hole > 0.2 && f.ar < 0.62; if (lenses) S.glasses += 3.6;
  else if (thin && f.slim < 3) S.jewel += f.fill < 0.14 ? 3.4 : 1.6;
  if (!f.sleeves && !f.legs && !f.twin && f.slim < 2.9 && !thin) {
    if (f.holes && f.holeTop < 0.25 && f.hole > 0.02 && f.ar < 1.8) S.bag += 3.2;
    if (f.ar < 0.62 && f.fill < 0.72) S.glasses += f.ar < 0.5 ? 2.2 : 1.6;
    if (f.w30 - f.w05 < 0.09 && f.w95 > f.w30 * 1.4 && f.ar > 1.25) S.dress += 3; // a straight bodice over a flared skirt
    else if (f.dip > 0.05 && f.ar > 1) { const flare = f.w95 / Math.max(0.05, f.w30); S.top += f.ar < 1.55 ? 2.4 : 1.2; S.dress += f.ar > 1.45 ? 2.6 : 0.8; if (flare > 1.5) S.dress += 0.8; }
    else if (Math.max(f.w95, f.w70) > f.w05 * 1.18 && f.w70 > f.w15 && f.w30 < 0.9 && f.w05 > 0.3 && f.hole < 0.03 && f.ar > 0.6 && f.ar < 1.9) S.skirt += (f.sym > 0.6 ? 2.6 : 0.6) + (f.w05 > 0.35 ? 0.6 : 0);
    if (f.w05 < 0.8 && f.w30 > 0.9 && f.w50 > 0.9 && f.fill > 0.7 && f.ar < 1.4) S.hat += 2.4; else if (f.ar < 1.05 && f.w05 < 0.62 && f.fill > 0.5 && Math.max(f.w70, f.w95) > 0.9 && f.sym > 0.8) S.hat += 2.4;
    if (f.ar > 0.55 && f.ar < 1.25 && f.w05 > 0.6 && f.w95 > 0.6 && f.fill > 0.72) S.bag += 1.9;
    if (f.sym < 0.62 && f.ar < 1.15 && f.fill > 0.42) S.shoes += 2.9; if (f.sym > 0.8 && f.ar > 0.9 && f.ar < 1.6 && f.solidMid > 0.8 && f.w05 < 0.75) S.shoes += 0.9;
  }
  const word = fromName(path); if (word) S[word] += 3.2;
  const P = softmax(S), cat = P[0][0], sure = Math.max(0, Math.min(1, word === cat ? Math.max(0.85, P[0][1]) : P[0][1] * 0.95));
  return { cat, sure: +sure.toFixed(2), also: P.slice(1, 4).map(([k]) => k), seasons: seasonGuess(cat, f, path), colours, f };
}

export function seasonGuess(cat, f, path = '') {
  const p = path.toLowerCase(); if (/lana|wool|cappott|piumin|coat|inverno|winter|maglion|sweater|stival|boot/.test(p)) return ['autumn', 'winter']; if (/estat|summer|sandal|lino|linen|costume|shorts/.test(p)) return ['summer'];
  if (cat === 'scarf') return ['autumn', 'winter']; if (cat === 'outer') return f.trunk > 1.75 ? ['autumn', 'winter'] : ['spring', 'autumn', 'winter'];
  if (cat === 'bottom' && f.legLen > 0 && f.legLen < 1.1) return ['summer']; if (cat === 'top') return f.sleeves && f.arm > 0.75 ? ['spring', 'autumn', 'winter'] : ['spring', 'summer']; if (cat === 'dress' && !f.sleeves) return ['spring', 'summer']; return [];
}
