/*
 * Automatic garment cut-out: pure maths, no DOM, runs in the worker and in Node.
 * A colour model of the photo's border proposes the garment and the points to ask about;
 * MobileSAM answers with masks; every candidate is then scored on evidence we can measure.
 */

/** Longest edge of the analysis grid: the same grid as MobileSAM's 256 px masks. */
export const GRID = 256;

export function rgbaToLab(rgba, n) {
  const lin = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = lin[rgba[i * 4]], g = lin[rgba[i * 4 + 1]], b = lin[rgba[i * 4 + 2]];
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    out[i * 3] = 116 * y - 16; out[i * 3 + 1] = 500 * (x - y); out[i * 3 + 2] = 200 * (y - z);
  }
  return out;
}

/** Deterministic k-means over a list of Lab samples: [{c:[L,a,b], n, s}] with s the mean distance. */
export function clusters(samples, k, rounds = 8) {
  const n = samples.length / 3;
  if (!n) return [];
  const at = (i) => [samples[i * 3], samples[i * 3 + 1], samples[i * 3 + 2]];
  const dist = (i, c) => Math.hypot((samples[i * 3] - c[0]) * 0.8, samples[i * 3 + 1] - c[1], samples[i * 3 + 2] - c[2]);
  const centres = [at(n >> 1)];
  while (centres.length < k) {
    let best = -1, far = 3;
    for (let i = 0; i < n; i += 3) { let d = Infinity; for (const c of centres) d = Math.min(d, dist(i, c)); if (d > far) { far = d; best = i; } }
    if (best < 0) break;
    centres.push(at(best));
  }
  let info = [];
  for (let r = 0; r < rounds; r++) {
    const acc = centres.map(() => [0, 0, 0, 0, 0]);
    for (let i = 0; i < n; i++) {
      let b = 0, bd = Infinity;
      for (let j = 0; j < centres.length; j++) { const d = dist(i, centres[j]); if (d < bd) { bd = d; b = j; } }
      const a = acc[b]; a[0] += samples[i * 3]; a[1] += samples[i * 3 + 1]; a[2] += samples[i * 3 + 2]; a[3]++; a[4] += bd;
    }
    info = [];
    acc.forEach((a, j) => { if (a[3]) { centres[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; info.push({ c: centres[j], n: a[3], s: a[4] / a[3] }); } });
  }
  return info.sort((a, b) => b.n - a.n);
}

export function components(mask, w, h) {
  const label = new Int32Array(w * h), stack = new Int32Array(w * h), out = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || label[s]) continue;
    const id = out.length + 1; let top = 0, area = 0, sx = 0, sy = 0, border = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    stack[top++] = s; label[s] = id;
    while (top) {
      const p = stack[--top], x = p % w, y = (p - x) / w; area++; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border++;
      if (x > 0 && mask[p - 1] && !label[p - 1]) { label[p - 1] = id; stack[top++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && !label[p + 1]) { label[p + 1] = id; stack[top++] = p + 1; }
      if (y > 0 && mask[p - w] && !label[p - w]) { label[p - w] = id; stack[top++] = p - w; }
      if (y < h - 1 && mask[p + w] && !label[p + w]) { label[p + w] = id; stack[top++] = p + w; }
    }
    out.push({ id, area, cx: sx / area, cy: sy / area, border, x0, x1, y0, y1 });
  }
  return { label, list: out.sort((a, b) => b.area - a.area) };
}

/** Chamfer distance (pixels) from every mask pixel to the nearest pixel outside the mask. */
export function distanceInside(mask, w, h) {
  const d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!mask[i]) continue;
    d[i] = Math.min(x ? d[i - 1] + 1 : 1, y ? d[i - w] + 1 : 1, x && y ? d[i - w - 1] + 1.41 : 1, y && x < w - 1 ? d[i - w + 1] + 1.41 : 1);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; if (!mask[i]) continue;
    d[i] = Math.min(d[i], x < w - 1 ? d[i + 1] + 1 : 1, y < h - 1 ? d[i + w] + 1 : 1, x < w - 1 && y < h - 1 ? d[i + w + 1] + 1.41 : 1, x && y < h - 1 ? d[i + w - 1] + 1.41 : 1);
  }
  return d;
}

export function morph(mask, w, h, r, grow) {
  const inv = new Uint8Array(w * h);
  for (let i = 0; i < inv.length; i++) inv[i] = grow ? !mask[i] : mask[i];
  const d = distanceInside(inv, w, h), out = new Uint8Array(w * h);
  // Outside the photo counts as "not mask" for growing only: a garment cut by the frame must not shrink.
  for (let i = 0; i < out.length; i++) out[i] = grow ? (mask[i] || d[i] <= r ? 1 : 0) : (d[i] > r ? 1 : 0);
  return out;
}

function otsu(values, max, bins = 64) {
  const h = new Float64Array(bins);
  for (const v of values) h[Math.min(bins - 1, Math.floor((v / max) * bins))]++;
  let sum = 0, total = values.length, sb = 0, wb = 0, best = 0, at = 0;
  for (let i = 0; i < bins; i++) sum += i * h[i];
  for (let i = 0; i < bins; i++) {
    wb += h[i]; if (!wb || wb === total) continue;
    sb += i * h[i]; const mb = sb / wb, mf = (sum - sb) / (total - wb), v = wb * (total - wb) * (mb - mf) ** 2;
    if (v > best) { best = v; at = i; }
  }
  return ((at + 1) / bins) * max;
}

/** What differs from the colours found along the photo's border. `quality` 0..1 says how far to trust it. */
export function backgroundModel(lab, w, h) {
  const band = Math.max(3, Math.round(Math.min(w, h) * 0.05)), s = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < band || y < band || x >= w - band || y >= h - band) { const i = (y * w + x) * 3; s.push(lab[i], lab[i + 1], lab[i + 2]); }
  // A colour seen in under 3% of the border is more likely a sleeve touching the frame than the background.
  const all = clusters(s, 7), bg = all.filter((c) => c.n > (s.length / 3) * 0.03), n = w * h, D = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let d = Infinity;
    for (const c of bg) d = Math.min(d, Math.max(0, Math.hypot((lab[i * 3] - c.c[0]) * 0.8, lab[i * 3 + 1] - c.c[1], lab[i * 3 + 2] - c.c[2]) - c.s));
    D[i] = Math.min(d, 50);
  }
  const t = Math.max(4, Math.min(22, otsu(D, 50) * 0.8));
  let mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = D[i] > t ? 1 : 0;
  mask = morph(morph(mask, w, h, 1.5, true), w, h, 1.5, false);
  mask = morph(morph(mask, w, h, 1.5, false), w, h, 1.5, true);
  const { label, list } = components(mask, w, h), good = list.filter((c) => c.area > n * 0.004 && c.border < (w + h) * 0.25);
  const main = good[0], keep = new Set(), out = new Uint8Array(n);
  if (main) for (const c of good) if (c.area > main.area * 0.3) keep.add(c.id);
  let area = 0, inside = 0, outside = 0, stray = 0;
  for (let i = 0; i < n; i++) { if (keep.has(label[i])) { out[i] = 1; area++; inside += D[i]; } else { outside += D[i]; if (mask[i]) stray++; } }
  const gap = area ? inside / area - outside / Math.max(1, n - area) : 0;
  const quality = area ? Math.max(0, Math.min(1, (gap - 4) / 16)) * Math.max(0, 1 - (3 * stray) / Math.max(1, area)) : 0;
  return { mask: out, quality, area: area / n, parts: good.filter((c) => keep.has(c.id)), label };
}

/** Up to `count` well spread points deep inside the mask, in grid pixels. */
export function innerPoints(mask, w, h, count) {
  const d = distanceInside(mask, w, h), pts = [];
  while (pts.length < count) {
    let best = -1, score = 1.5;
    for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
      const i = y * w + x; if (!d[i]) continue;
      let far = Infinity; for (const p of pts) far = Math.min(far, Math.hypot(p.x - x, p.y - y));
      const v = pts.length ? Math.min(d[i], 14) * Math.min(1, far / 45) * (far > 18 ? 1 : 0) : d[i];
      if (v > score) { score = v; best = i; }
    }
    if (best < 0) break;
    pts.push({ x: best % w, y: Math.floor(best / w) });
  }
  return pts;
}

/** The questions worth asking MobileSAM about one photo. Each prompt is a list of {x,y,l}, l=0 meaning "not this". */
export function prompts(bg, w, h) {
  const out = [], c = { x: w / 2, y: h / 2, l: 1 }, m = 4;
  const corners = [{ x: m, y: m, l: 0 }, { x: w - m, y: m, l: 0 }, { x: m, y: h - m, l: 0 }, { x: w - m, y: h - m, l: 0 }].filter((p) => !bg.mask[Math.round(p.y) * w + Math.round(p.x)]);
  out.push({ kind: 'centre', points: [c] }, { kind: 'cross', points: [c, { x: w * 0.5, y: h * 0.36, l: 1 }, { x: w * 0.5, y: h * 0.64, l: 1 }, ...corners] });
  if (bg.parts.length) {
    const pts = innerPoints(bg.mask, w, h, 4).map((p) => ({ ...p, l: 1 }));
    if (pts.length) out.push({ kind: 'one', points: [pts[0]] }, { kind: 'many', points: pts }, { kind: 'many-', points: [...pts, ...corners] });
    if (bg.parts.length > 1) {
      out.push({ kind: 'parts', union: bg.parts.slice(0, 4).map((part) => {
        const one = new Uint8Array(w * h); for (let i = 0; i < one.length; i++) one[i] = bg.label[i] === part.id ? 1 : 0;
        return innerPoints(one, w, h, 2).map((p) => ({ ...p, l: 1 }));
      }).filter((p) => p.length) });
    }
  }
  return out;
}

export function edgeMap(lab, w, h) {
  const g = new Float32Array(w * h); let sum = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; let v = 0;
    for (let c = 0; c < 3; c++) v += Math.abs(lab[(i + 1) * 3 + c] - lab[(i - 1) * 3 + c]) + Math.abs(lab[(i + w) * 3 + c] - lab[(i - w) * 3 + c]);
    g[i] = v; sum += v;
  }
  return { g, mean: sum / (w * h) };
}

export function iou(a, b) { let i = 0, u = 0; for (let p = 0; p < a.length; p++) { if (a[p] && b[p]) i++; if (a[p] || b[p]) u++; } return u ? i / u : 0; }

/** Measurable evidence for one mask. */
export function evidence(mask, ctx) {
  const { w, h, edges, bg } = ctx, n = w * h; let area = 0, frame = 0, rim = 0, on = 0, cx = 0, cy = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!mask[i]) continue;
    area++; cx += x; cy += y;
    if (x < 2 || y < 2 || x > w - 3 || y > h - 3) { frame++; continue; }
    if (!mask[i - 1] || !mask[i + 1] || !mask[i - w] || !mask[i + w]) { rim++; on += Math.min(40, Math.max(edges.g[i], edges.g[i - 1], edges.g[i + 1], edges.g[i - w], edges.g[i + w])); }
  }
  if (!area) return { area: 0, frame: 1, contrast: 0, centre: 0, agree: 0 };
  const parts = components(mask, w, h).list, solid = parts.filter((c) => c.area > parts[0].area * 0.25).reduce((s, c) => s + c.area, 0) / area;
  return {
    area: area / n, frame: frame / (2 * (w + h)), contrast: rim ? Math.min(1, on / rim / 24) : 0, solid,
    centre: 1 - Math.min(1, Math.hypot(cx / area / w - 0.5, cy / area / h - 0.5) * 2.2), agree: iou(mask, bg.mask),
  };
}

export function rate(e, sam) {
  if (e.area < 0.004 || e.area > 0.93) return 0;
  const size = Math.min(1, e.area / 0.06), agree = e.agree * (0.25 + 0.75 * e.bgq);
  return (0.30 * sam + 0.28 * e.contrast + 0.16 * e.centre + 0.10 * e.solid + 0.30 * agree + 0.10 * size) * (1 - Math.min(0.8, e.frame * 2.5));
}

/** How sure we are, 0..1: the winner's evidence and how many independent questions gave the same answer. */
export function confidence(best, all) {
  const same = all.filter((c) => c.kind !== best.kind && iou(c.mask, best.mask) > 0.88), kinds = new Set(same.map((c) => c.kind)).size;
  const total = new Set(all.map((c) => c.kind)).size - 1;
  return Math.max(0, Math.min(1, 0.45 * (total ? kinds / total : 0) + 0.35 * best.e.contrast + 0.3 * best.e.agree * best.e.bgq + 0.15 * best.sam - 1.5 * best.e.frame - 0.05));
}

/** Fill pinholes left inside a garment, but leave real openings (a bag's handle, a glasses rim) alone. */
export function fillHoles(mask, w, h, maxShare = 0.004) {
  const inv = new Uint8Array(w * h); let area = 0;
  for (let i = 0; i < inv.length; i++) { inv[i] = mask[i] ? 0 : 1; area += mask[i]; }
  const { label, list } = components(inv, w, h), small = new Set(list.filter((c) => !c.border && c.area < area * maxShare + 3).map((c) => c.id)), out = Uint8Array.from(mask);
  for (let i = 0; i < out.length; i++) if (small.has(label[i])) out[i] = 1;
  return out;
}

const covers = (big, small) => { let n = 0, t = 0; for (let i = 0; i < small.length; i++) if (small[i]) { t++; n += big[i]; } return t ? n / t : 0; };

/** A tap often returns a pocket, a cuff or a hat band: move up to the whole thing when a clean larger mask contains it. */
export function wholeOf(first, all) {
  let best = first;
  for (let step = 0; step < 3; step++) {
    const up = all.filter((c) => c.kind !== 'colour' && c.e.area > best.e.area * 1.12 && c.e.area < 0.8 && c.e.frame <= best.e.frame + 0.02 && c.sam > 0.7 && c.e.contrast > best.e.contrast * 0.6 && c.e.solid > 0.9 && covers(c.mask, best.mask) > 0.93).sort((a, b) => b.score - a.score)[0];
    if (!up || up.score < best.score - 0.22) break; best = up;
  }
  return best;
}

/** Shoes and earrings come in twos: if the mask sits to one side, look for a look-alike across the middle. */
async function findTwin(best, lab, w, h, ask) {
  const parts = components(best.mask, w, h).list; if (!parts.length || parts.filter((c) => c.area > parts[0].area * 0.3).length > 1) return null;
  const a = parts[0], W = a.x1 - a.x0, H = a.y1 - a.y0; if (W > w * 0.55 && H > h * 0.55) return null;
  const mean = (m) => { let n = 0; const s = [0, 0, 0]; for (let i = 0; i < m.length; i++) if (m[i]) { n++; for (let c = 0; c < 3; c++) s[c] += lab[i * 3 + c]; } return s.map((v) => v / Math.max(1, n)); }, A = mean(best.mask), seed = innerPoints(best.mask, w, h, 1)[0]; if (!seed) return null;
  const spots = []; if (H > W * 0.9) for (const g of [1.15, 1.45, 1.9]) spots.push([seed.x + W * g, seed.y], [seed.x - W * g, seed.y]); if (W > H * 0.9) for (const g of [1.15, 1.5]) spots.push([seed.x, seed.y + H * g], [seed.x, seed.y - H * g]);
  let win = null;
  for (const [x, y] of spots) {
    if (x < 3 || y < 3 || x > w - 4 || y > h - 4 || best.mask[Math.round(y) * w + Math.round(x)]) continue;
    const r = await ask([{ x, y, l: 1 }, { ...seed, l: 0 }]);
    r.masks.forEach((l, k) => {
      const m = new Uint8Array(w * h); let area = 0, hit = 0; for (let i = 0; i < m.length; i++) if (l[i] > 0) { m[i] = 1; area++; hit += best.mask[i]; }
      const q = area / a.area; if (q < 0.6 || q > 1.65 || hit > area * 0.12) return; const c = components(m, w, h).list[0], shape = Math.abs(Math.log((c.x1 - c.x0 + 1) / (W + 1))) + Math.abs(Math.log((c.y1 - c.y0 + 1) / (H + 1))), B = mean(m), col = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
      if (shape > 0.55 || col > 14 || c.border > 12) return; const v = r.scores[k] - shape * 0.4 - col * 0.015; if (!win || v > win.v) win = { v, l };
    });
    if (win && win.v > 0.75) break;
  }
  if (!win || win.v < 0.45) return null; const u = new Float32Array(w * h); for (let i = 0; i < u.length; i++) u[i] = Math.max(best.logits[i], win.l[i]); return u;
}

/**
 * Whole automatic pass. `ask(points)` must resolve to {scores, masks} with masks as logits on the w×h grid.
 * Returns the best mask (logits), its confidence and the runners-up for the "try another" button.
 */
export async function autoCut(rgbaGrid, w, h, ask) {
  const lab = rgbaToLab(rgbaGrid, w * h), bg = backgroundModel(lab, w, h), edges = edgeMap(lab, w, h), ctx = { w, h, edges, bg }, all = [];
  const add = (kind, logits, sam) => {
    const mask = new Uint8Array(w * h); for (let i = 0; i < mask.length; i++) mask[i] = logits[i] > 0 ? 1 : 0;
    const e = evidence(mask, ctx); e.bgq = bg.quality; all.push({ kind, logits, mask, sam, e, score: rate(e, sam) });
  };
  for (const p of prompts(bg, w, h)) {
    if (p.union) {
      const got = []; for (const pts of p.union) { const r = await ask(pts); let b = 0; r.scores.forEach((s, i) => { if (s > r.scores[b]) b = i; }); got.push({ m: r.masks[b], s: r.scores[b] }); }
      const u = new Float32Array(w * h).fill(-20); for (const g of got) for (let i = 0; i < u.length; i++) u[i] = Math.max(u[i], g.m[i]);
      add('parts', u, got.reduce((s, g) => s + g.s, 0) / got.length);
    } else { const r = await ask(p.points); r.masks.forEach((m, i) => add(p.kind, m, r.scores[i])); }
  }
  if (bg.parts.length) { const l = new Float32Array(w * h); for (let i = 0; i < l.length; i++) l[i] = bg.mask[i] ? 6 : -6; add('colour', l, 0.8); }
  all.sort((a, b) => b.score - a.score);
  // the middle of the photo may fall between two legs or two shoes: a tiny result asks again, a little to each side
  if (all[0].e.area < 0.06) { for (const x of [0.36, 0.64]) { const r = await ask([{ x: w * x, y: h * 0.42, l: 1 }]); r.masks.forEach((m, i) => add('aside', m, r.scores[i])); } all.sort((a, b) => b.score - a.score); }
  let best = wholeOf(all[0], all);
  const twin = await findTwin(best, lab, w, h, ask);
  if (twin) { const before = best; add('pair', twin, best.sam); best = all.pop(); best.sure = confidence(before, all); all.unshift(best); }
  const others = [];
  for (const c of all) if (c !== best && c.score > 0 && others.length < 3 && iou(c.mask, best.mask) < 0.85 && others.every((o) => iou(o.mask, c.mask) < 0.85)) others.push(c);
  // when the background could not be read, every question started near the middle: their agreement proves little, so ask the person
  const blind = !all.some((c) => !['centre', 'cross', 'aside', 'pair'].includes(c.kind)), sure = best.sure ?? confidence(best, all);
  return { best, confidence: blind ? Math.min(0.45, sure) : sure, others, all, bg };
}
