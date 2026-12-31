/* Genetic Art — pure genome model: random, crossover, mutation, features, fitness, names, URL/file codec */
import { MAX_SEG, GENES, G_RANGE, TYPE_IDS, TYPE_STRINGS } from './config.js';
import { clamp, lerp, wrap, mulberry32, hashStr, gauss } from './rng.js';

export { clamp, lerp, wrap };

/* ------------------------------------------------------------------ rows */

export function rowArray(g, i) {
  const r = new Array(GENES);
  for (let k = 0; k < GENES; k++) r[k] = g[i * GENES + k];
  return r;
}

export function setRow(g, i, row) {
  for (let k = 0; k < GENES; k++) g[i * GENES + k] = row[k];
}

export function rowEmpty(g, i) {
  const t = g[i * GENES];
  return t === -1 || !Number.isFinite(t) || t < 0;
}

export function activeIndices(g) {
  const out = [];
  for (let i = 0; i < MAX_SEG; i++) if (!rowEmpty(g, i)) out.push(i);
  return out;
}

export function firstEmpty(g) {
  for (let i = 1; i < MAX_SEG; i++) if (rowEmpty(g, i)) return i;
  return -1;
}

export function randType(rnd = Math.random) {
  const r = rnd();
  return r < 0.3 ? 0 : (r < 0.55 ? 1 : (r < 0.8 ? 2 : (3 + Math.floor(rnd() * 3))));
}

export function newRow(t, p, rnd = Math.random) {
  const r = [t, p, 0, 0.4, 0.5, 0, 160, 0.8, 0.7, 0.4, 0, 0.85];
  for (let k = 2; k < GENES; k++) r[k] = G_RANGE[k][0] + rnd() * (G_RANGE[k][1] - G_RANGE[k][0]);
  if (p >= 0) r[3] = G_RANGE[3][0] + rnd() * (G_RANGE[3][1] - G_RANGE[3][0]) * 0.7;
  return r;
}

export function randomGenome(rnd = Math.random) {
  const g = new Float32Array(MAX_SEG * GENES).fill(-1);
  setRow(g, 0, newRow(0, -1, rnd));
  g[3] = 0.25 + rnd() * 0.5;
  const n = 4 + Math.floor(rnd() * 9);
  for (let k = 0; k < n; k++) {
    const active = activeIndices(g);
    const slot = firstEmpty(g);
    if (slot < 0) break;
    const parent = active.length ? active[Math.floor(rnd() * active.length)] : -1;
    setRow(g, slot, newRow(randType(rnd), parent, rnd));
  }
  return g;
}

/* ------------------------------------------------------------------ validation */

export function hasActiveRows(raw) {
  if (!raw || typeof raw.length !== 'number') return false;
  for (let i = 0; i < MAX_SEG; i++) {
    const t = raw[i * GENES];
    if (typeof t === 'number' && Number.isFinite(t) && t >= 0) return true;
  }
  return false;
}

/**
 * Makes any genome structurally valid: rows 0..23 in order, finite types 0..5,
 * parents strictly earlier than children (or -1 for roots), genes in range,
 * and at least one active root row.
 */
export function repairGenome(raw, rnd = Math.random) {
  const out = new Float32Array(MAX_SEG * GENES).fill(-1);
  if (!raw || typeof raw.length !== 'number') {
    setRow(out, 0, newRow(0, -1, rnd));
    return out;
  }
  for (let i = 0; i < MAX_SEG; i++) {
    const tRaw = raw[i * GENES];
    if (typeof tRaw !== 'number' || !Number.isFinite(tRaw) || tRaw < 0) continue;
    const t = clamp(Math.round(tRaw), 0, 5);
    let pRaw = raw[i * GENES + 1];
    let p = (typeof pRaw === 'number' && Number.isFinite(pRaw)) ? Math.round(pRaw) : -1;
    if (i === 0 || p < 0 || p >= i || rowEmpty(out, p)) p = -1;
    const row = [t, p];
    for (let k = 2; k < GENES; k++) {
      let v = raw[i * GENES + k];
      if (typeof v !== 'number' || !Number.isFinite(v)) v = (G_RANGE[k][0] + G_RANGE[k][1]) / 2;
      if (k === 6) v = wrap(v, 0, 360);
      else v = clamp(v, G_RANGE[k][0], G_RANGE[k][1]);
      row.push(v);
    }
    setRow(out, i, row);
  }
  if (rowEmpty(out, 0)) setRow(out, 0, newRow(0, -1, rnd));
  return out;
}

/* ------------------------------------------------------------------ crossover */

/** Uniform per-row crossover with parent index repair. */
export function crossover(a, b, rnd = Math.random) {
  const c = new Float32Array(MAX_SEG * GENES).fill(-1);
  const active = [];
  for (let i = 0; i < MAX_SEG; i++) {
    const ea = !rowEmpty(a, i);
    const eb = !rowEmpty(b, i);
    if (ea && eb) setRow(c, i, rowArray(rnd() < 0.5 ? a : b, i));
    else if (ea && rnd() < 0.75) setRow(c, i, rowArray(a, i));
    else if (eb && rnd() < 0.75) setRow(c, i, rowArray(b, i));
    if (!rowEmpty(c, i)) active.push(i);
  }
  if (!active.length) return randomGenome(rnd);
  if (rowEmpty(c, 0)) {
    setRow(c, 0, newRow(0, -1, rnd));
    active.unshift(0);
  }
  for (let i = 1; i < MAX_SEG; i++) {
    if (rowEmpty(c, i)) continue;
    const row = rowArray(c, i);
    let p = row[1];
    if (p >= i || (p >= 0 && rowEmpty(c, p))) {
      p = -1;
      for (let j = i - 1; j >= 0; j--) {
        if (!rowEmpty(c, j)) { p = j; break; }
      }
      row[1] = p;
      setRow(c, i, row);
    }
  }
  return repairGenome(c, rnd);
}

/* ------------------------------------------------------------------ mutation */

/** Parametric + structural mutation. Returns {g, mutated:[rowIdx], added:[...], removed:[...]}. */
export function mutate(g, mr = 0.35, rnd = Math.random) {
  const out = repairGenome(g, rnd).slice();
  const mutated = new Set();
  const rate = clamp(Number(mr) || 0, 0, 1);
  const rows = activeIndices(out);
  if (!rows.length) return { g: out, mutated: [], added: [], removed: [] };
  for (const i of rows) {
    if (i >= MAX_SEG || rowEmpty(out, i)) continue;
    const row = rowArray(out, i);
    /* structural: remove a non-root row and repair its children */
    if (rnd() < 0.10 && i > 0) {
      const p = row[1];
      for (let j = i + 1; j < MAX_SEG; j++) {
        if (!rowEmpty(out, j) && out[j * GENES + 1] === i) {
          out[j * GENES + 1] = (p < 0 || rowEmpty(out, p)) ? -1 : p;
        }
      }
      out[i * GENES] = -1;
      mutated.add(i);
      continue;
    }
    /* structural: add a row */
    if (rnd() < 0.12) {
      const s = firstEmpty(out);
      if (s >= 0) {
        const cands = [];
        for (let j = 0; j < s; j++) if (!rowEmpty(out, j)) cands.push(j);
        const par = cands.length ? cands[Math.floor(rnd() * cands.length)] : -1;
        setRow(out, s, newRow(randType(rnd), par, rnd));
        mutated.add(s);
      }
    }
    /* structural: change type */
    if (rnd() < 0.08) { row[0] = randType(rnd); mutated.add(i); }
    /* structural: re-parent */
    if (rnd() < 0.10 && i > 0) {
      const cands = [];
      for (let j = 0; j < i; j++) if (!rowEmpty(out, j)) cands.push(j);
      if (cands.length) { row[1] = cands[Math.floor(rnd() * cands.length)]; mutated.add(i); }
    }
    /* parametric: gaussian drift on genes 2..11 */
    for (let k = 2; k < GENES; k++) {
      if (rnd() < rate * 2.6) {
        let v = row[k] + gauss(rnd) * 0.11 * (G_RANGE[k][1] - G_RANGE[k][0]);
        if (k === 6) v = wrap(v, 0, 360);
        else v = clamp(v, G_RANGE[k][0], G_RANGE[k][1]);
        row[k] = v;
        mutated.add(i);
      }
    }
    setRow(out, i, row);
  }
  return { g: repairGenome(out, rnd), mutated: [...mutated].sort((a, b) => a - b), added: [], removed: [] };
}

/* ------------------------------------------------------------------ phenotype decode */

export function decodeGenome(g) {
  const segs = [];
  for (let i = 0; i < MAX_SEG; i++) {
    if (rowEmpty(g, i)) continue;
    const t = g[i * GENES], p = g[i * GENES + 1];
    segs.push({
      idx: i, t, p,
      a: g[i * GENES + 2], d: g[i * GENES + 3], s: g[i * GENES + 4], c: g[i * GENES + 5],
      h: g[i * GENES + 6], st: g[i * GENES + 7], l: g[i * GENES + 8],
      pu: g[i * GENES + 9], ph: g[i * GENES + 10], o: g[i * GENES + 11]
    });
  }
  return segs;
}

/* ------------------------------------------------------------------ fitness features */

export function featuresOf(g) {
  const segs = decodeGenome(g);
  const n = segs.length;
  if (!n) return [0, 0, 0, 0, 0, 0];
  const sizeOf = {};
  for (const s of segs) sizeOf[s.idx] = s.s;
  const pos = {};
  for (const s of segs) {
    if (s.p < 0 || !pos[s.p]) {
      pos[s.idx] = { x: Math.cos(s.a) * 0.5 * s.d, y: Math.sin(s.a) * 0.5 * s.d };
      continue;
    }
    const pp = pos[s.p];
    const ps = sizeOf[s.p] || 0.5;
    pos[s.idx] = { x: pp.x + Math.cos(s.a) * s.d * ps, y: pp.y + Math.sin(s.a) * s.d * ps };
  }
  let lx = 0, ly = 0, lc = 0, left = 0, right = 0;
  for (const s of segs) {
    const p = pos[s.idx];
    const w = s.s;
    lx += p.x * w; ly += p.y * w; lc += w;
    if (Math.sin(s.a) >= 0) right += w; else left += w;
  }
  const cx = lx / (lc || 1), cy = ly / (lc || 1);
  const bal = clamp(1 - Math.hypot(cx, cy) / 1.8, 0, 1);
  const sym = clamp(1 - Math.abs(left - right) / (left + right + 1e-6), 0, 1);

  let curv = 0;
  for (const s of segs) curv += Math.abs(s.c);
  curv /= n;
  const types = new Set(segs.map((s) => s.t));
  const mix = types.size >= 4 ? 1 : (types.size === 3 ? 0.7 : (types.size === 2 ? 0.4 : 0.15));
  let meanS = 0;
  for (const s of segs) meanS += s.s;
  meanS /= n;
  let varS = 0;
  for (const s of segs) varS += (s.s - meanS) ** 2;
  varS /= n;
  const irr = clamp(1 - Math.abs(Math.sqrt(varS) - 0.25) / 0.8, 0, 1);
  const org = clamp(0.45 * curv + 0.3 * mix + 0.25 * irr, 0, 1);

  const buckets = new Array(12).fill(0);
  for (const s of segs) buckets[Math.floor((((s.h % 360) + 360) % 360) / 30) % 12]++;
  const occupied = buckets.filter((b) => b > 0).length;
  let hl = 0;
  for (const s of segs) hl += s.l;
  hl /= n;
  const harm = clamp(0.7 * (1 - (occupied - 1) / 8) + 0.3 * hl, 0, 1);

  const tc = [0, 0, 0, 0, 0, 0];
  for (const s of segs) tc[clamp(Math.round(s.t), 0, 5)]++;
  let ent = 0;
  for (const c of tc) {
    if (!c) continue;
    const p = c / n;
    ent -= p * Math.log2(p);
  }
  const com = clamp(0.5 * ent / 2.585 + 0.5 * Math.min(1, n / 16), 0, 1);

  let pu = 0;
  for (const s of segs) pu += s.pu;
  pu /= n;
  const vib = clamp(0.5 * pu + 0.5 * hl, 0, 1);
  return [sym, bal, org, harm, com, vib].map((v) => clamp(Number.isFinite(v) ? v : 0, 0, 1));
}

export function fitnessOf(feats, taste) {
  const t = Array.isArray(taste) && taste.length === 6 ? taste : [1, 1, 1, 1, 1, 1];
  let num = 0, den = 0;
  for (let i = 0; i < 6; i++) {
    const w = Number(t[i]) || 0;
    num += w * (Number(feats[i]) || 0);
    den += w;
  }
  return clamp(den ? num / den : 0, 0, 1);
}

/** Online taste update: moves the 6 weights toward/away from the features of an individual. */
export function updateTasteWeights(taste, feats, fitness, dir) {
  const next = (Array.isArray(taste) ? taste : [1, 1, 1, 1, 1, 1]).slice();
  for (let i = 0; i < 6; i++) {
    const delta = (feats[i] - fitness) * 0.12 * dir;
    next[i] = clamp(next[i] + delta, 0.15, 3);
  }
  return next;
}

/* ------------------------------------------------------------------ names & hue */

const GENUS = {
  deep: ['Corallus', 'Lumenis', 'Abysso', 'Nebularis', 'Marinara'],
  branchy: ['Ramulus', 'Dendris', 'Caudalis', 'Arborea', 'Lorica'],
  busy: ['Fibrus', 'Serratus', 'Nodalis', 'Trames', 'Plexus'],
  plain: ['Orbis', 'Spira', 'Glacius', 'Pulmo', 'Vesperis']
};
const SPECIES = [[330, 20, 'Rubra'], [20, 50, 'Aurea'], [50, 85, 'Flava'], [85, 150, 'Viridis'], [150, 200, 'Cyanis'], [200, 250, 'Caerulea'], [250, 295, 'Purpura'], [295, 330, 'Rosea']];

export function nameOf(g) {
  const segs = decodeGenome(g);
  const n = segs.length;
  if (!n) return 'Abysso Incognita';
  const children = {};
  for (const s of segs) if (s.p >= 0) children[s.p] = (children[s.p] || 0) + 1;
  const maxCh = Math.max(0, ...Object.values(children));
  let pool = GENUS.plain;
  if (maxCh >= 3) pool = GENUS.branchy;
  else if (n >= 12) pool = GENUS.busy;
  else if (n >= 7) pool = GENUS.deep;
  let hueSum = 0, wsum = 0;
  for (const s of segs) {
    const rad = s.h * Math.PI / 180;
    hueSum += Math.cos(rad) * s.s;
    wsum += s.s;
  }
  const avgHue = wrap(Math.atan2(hueSum, wsum) * 180 / Math.PI, 0, 360);
  let sp = SPECIES[0][2];
  for (const b of SPECIES) if (avgHue >= b[0] && avgHue < b[1]) sp = b[2];
  if (avgHue < 20) sp = 'Rubra';
  const h = hashStr(Array.from(g).map((v) => (Number.isFinite(v) ? Math.round(v * 100) : -999)).join(','));
  const rnd = mulberry32(h);
  const genus = pool[Math.floor(rnd() * pool.length)];
  return `${genus} ${sp} f.${h % 97}`;
}

export function domHueOf(g) {
  const segs = decodeGenome(g);
  let sx = 0, sy = 0, sw = 0;
  for (const s of segs) {
    const rad = s.h * Math.PI / 180;
    sx += Math.cos(rad) * s.s;
    sy += Math.sin(rad) * s.s;
    sw += s.s;
  }
  return sw ? wrap(Math.atan2(sy, sx) * 180 / Math.PI, 0, 360) : 160;
}

/* ------------------------------------------------------------------ URL codec (base64url UTF-8 JSON) */

function bytesToB64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlToBytes(str) {
  const pad = str.length % 4 ? '='.repeat(4 - (str.length % 4)) : '';
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeGenome(g) {
  const segs = decodeGenome(g);
  const json = JSON.stringify(segs.map((s) => [
    s.idx, s.t, s.p, +s.a.toFixed(4), +s.d.toFixed(4), +s.s.toFixed(4), +s.c.toFixed(4),
    s.h, +s.st.toFixed(3), +s.l.toFixed(3), +s.pu.toFixed(3), +s.ph.toFixed(3), +s.o.toFixed(3)
  ]));
  return bytesToB64Url(new TextEncoder().encode(json));
}

export function tryDecodeGenome(str) {
  try {
    const clean = String(str || '').trim().replace(/^#/, '');
    if (!clean) return null;
    const json = new TextDecoder().decode(b64UrlToBytes(clean));
    const rows = JSON.parse(json);
    if (!Array.isArray(rows) || !rows.length) return null;
    const out = new Float32Array(MAX_SEG * GENES).fill(-1);
    for (const r of rows) {
      if (!Array.isArray(r) || r.length < GENES + 1) continue;
      const idx = Math.floor(r[0]);
      if (idx < 0 || idx >= MAX_SEG) continue;
      const row = [r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12]];
      for (let k = 0; k < GENES; k++) out[idx * GENES + k] = Number(row[k]);
    }
    if (!hasActiveRows(out)) return null;
    return repairGenome(out);
  } catch (e) {
    return null;
  }
}

export function decodeGenomeStr(str, fallback = true) {
  const g = tryDecodeGenome(str);
  return g || (fallback ? randomGenome() : null);
}

/* ------------------------------------------------------------------ file codec (v2) */

export function genomeFileObject(ind) {
  return {
    app: 'genetic-art',
    version: 2,
    name: ind.n,
    genome: Array.from(ind.g),
    parents: ind.p,
    gen: ind.gen,
    fitness: +Number(ind.f || 0).toFixed(4),
    features: ind.fe,
    domHue: ind.domHue,
    timestamp: Date.now()
  };
}

export function parseGenomeFile(data) {
  if (!data || typeof data !== 'object') return null;
  if (Array.isArray(data.genome) && data.genome.length === MAX_SEG * GENES && data.genome.every((v) => typeof v === 'number')) {
    if (!hasActiveRows(data.genome)) return null;
    return repairGenome(data.genome);
  }
  if (typeof data.genome === 'string') return tryDecodeGenome(data.genome);
  if (typeof data === 'string') return tryDecodeGenome(data);
  return null;
}

/* ------------------------------------------------------------------ mutated detection */

export function mutatedSegsOf(childG, parentGs) {
  const diffs = new Set();
  for (let i = 0; i < MAX_SEG; i++) {
    if (rowEmpty(childG, i)) continue;
    const row = rowArray(childG, i);
    let inherited = false;
    for (const pg of parentGs) {
      if (!pg || rowEmpty(pg, i)) continue;
      const pr = rowArray(pg, i);
      let d = 0;
      for (let k = 2; k < GENES; k++) {
        let v = row[k] - pr[k];
        if (k === 6) v = Math.min(Math.abs(v), 360 - Math.abs(v));
        d += Math.abs(v);
      }
      if (row[0] !== pr[0] || row[1] !== pr[1]) d += 1.5;
      if (d < 1.2) { inherited = true; break; }
    }
    if (!inherited) diffs.add(i);
  }
  return diffs;
}

export function cellMutated(row, i, k, parentGs) {
  for (const pg of parentGs) {
    if (!pg || rowEmpty(pg, i)) continue;
    const pr = rowArray(pg, i);
    if (k === 0 || k === 1) { if (pr[k] === row[k]) return false; continue; }
    let d = Math.abs(row[k] - pr[k]);
    if (k === 6) d = Math.min(d, 360 - d);
    const rng = G_RANGE[k];
    const thr = (k === 6 ? 20 : 0.22 * (rng[1] - rng[0]));
    if (d < thr) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ drawing seeds -> genome */

const DRAW_TYPE = { orb: 0, stem: 1, ribbon: 2, ring: 3, crystal: 4, blob: 5, amoeba: 5 };

/**
 * Converts hand-drawn strokes (canvas coordinates) into a valid genome.
 * The shape closest to the canvas centre becomes the root.
 */
export function strokesToGenome(strokes, width = 520, height = 360, rnd = Math.random) {
  const g = new Float32Array(MAX_SEG * GENES).fill(-1);
  if (!Array.isArray(strokes) || !strokes.length) return g;
  const segs = strokes.slice(0, MAX_SEG).map((s) => ({
    x: Number(s.x) || 0, y: Number(s.y) || 0,
    x2: Number.isFinite(Number(s.x2)) ? Number(s.x2) : Number(s.x),
    y2: Number.isFinite(Number(s.y2)) ? Number(s.y2) : Number(s.y),
    size: clamp(Number(s.size) || 9, 2, 40),
    hue: Number.isFinite(Number(s.hue)) ? Number(s.hue) : 160,
    type: DRAW_TYPE[s.type] !== undefined ? DRAW_TYPE[s.type] : 0
  }));
  const cx = width / 2, cy = height / 2;
  segs.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
  const norm = Math.max(width, height) / 2;
  segs.forEach((s, si) => {
    const dx = s.x - cx, dy = s.y - cy;
    const a = Math.atan2(dy, dx);
    const d = clamp(Math.hypot(dx, dy) / norm, 0.08, 0.95);
    const len = Math.hypot(s.x2 - s.x, s.y2 - s.y);
    const orbLike = s.type === 0 || s.type === 3 || s.type === 5;
    const size = orbLike ? clamp(0.2 + s.size * 0.045, 0.2, 1.05) : clamp(0.18 + Math.min(s.size, len) * 0.02, 0.15, 1.6);
    const c = clamp((((s.y2 - s.y) * 0.3) - ((s.x2 - s.x) * 0.1)) / Math.max(1, len), -1, 1);
    const p = si === 0 ? -1 : 0;
    const row = [s.type, p, a, d, size, c, s.hue, 0.85, 0.75, 0.4 + rnd() * 0.3, rnd() * Math.PI * 2, 0.9];
    setRow(g, si, row);
  });
  return repairGenome(g, rnd);
}

export function typeLabel(t, lang = 'en') {
  const id = TYPE_IDS[clamp(Math.round(t), 0, 5)] || TYPE_IDS[0];
  return TYPE_STRINGS[lang]?.[id] || TYPE_IDS[clamp(Math.round(t), 0, 5)];
}
