import { test, eq, ok, summary } from '../../../games/_kit/test-harness.js';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const { MAX_SEG, GENES, G_RANGE, TYPE_IDS } = await import(join(ROOT, 'js/config.js'));
const { mulberry32 } = await import(join(ROOT, 'js/rng.js'));
const genome = await import(join(ROOT, 'js/genome.js'));
const exp = await import(join(ROOT, 'js/export.js'));

let passed = 0, total = 0;
const cases = [];
const run = (n, fn) => cases.push([n, fn]);

function assertValidGenome(g, label = '') {
  ok(g && g.length === MAX_SEG * GENES, `${label} genome length`);
  ok(!genome.rowEmpty(g, 0), `${label} root row active`);
  let prevActive = [];
  for (let i = 0; i < MAX_SEG; i++) {
    if (genome.rowEmpty(g, i)) continue;
    const row = genome.rowArray(g, i);
    ok(Number.isInteger(row[0]) && row[0] >= 0 && row[0] <= 5, `${label} row ${i} type ${row[0]}`);
    ok(Number.isInteger(row[1]) && row[1] < i, `${label} row ${i} parent ${row[1]} < ${i}`);
    if (row[1] >= 0) ok(prevActive.includes(row[1]), `${label} row ${i} parent active and earlier`);
    for (let k = 2; k < GENES; k++) {
      ok(Number.isFinite(row[k]), `${label} row ${i} gene ${k} finite`);
      if (k === 6) ok(row[k] >= 0 && row[k] <= 360, `${label} row ${i} hue in range`);
      else ok(row[k] >= G_RANGE[k][0] - 1e-4 && row[k] <= G_RANGE[k][1] + 1e-4, `${label} row ${i} gene ${k} in range (${row[k]})`);
    }
    prevActive.push(i);
  }
  return true;
}

/* ------------------------------------------------------------------ genome */

run('randomGenome produces valid genomes across 120 seeded runs', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const g = genome.randomGenome(mulberry32(seed * 7919));
    assertValidGenome(g, `seed ${seed}`);
    const active = genome.activeIndices(g).length;
    ok(active >= 5 && active <= 24, `active rows ${active}`);
  }
  eq(genome.activeIndices(genome.randomGenome(mulberry32(42))).length >= 5, true);
});

run('crossover repairs parents and keeps rows valid over 200 pairs', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rnd = mulberry32(seed * 31337);
    const a = genome.randomGenome(rnd);
    const b = genome.randomGenome(rnd);
    const c = genome.crossover(a, b, rnd);
    assertValidGenome(c, `cross ${seed}`);
  }
});

run('mutate stays valid over 200 iterations including structural changes', () => {
  let added = 0, removed = 0, changed = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const rnd = mulberry32(seed * 104729);
    const g = genome.randomGenome(rnd);
    const before = genome.activeIndices(g).length;
    const m = genome.mutate(g, 0.6, rnd);
    assertValidGenome(m.g, `mut ${seed}`);
    ok(Array.isArray(m.mutated));
    const after = genome.activeIndices(m.g).length;
    if (after > before) added++;
    if (after < before) removed++;
    if (genome.typeChanged || m.mutated.length) changed++;
  }
  ok(added > 0, 'some structural additions happened');
  ok(removed > 0, 'some structural removals happened');
  ok(changed > 0, 'parametric mutations happened');
});

run('mutation and crossover are deterministic with a seeded RNG', () => {
  const g = genome.randomGenome(mulberry32(5));
  const m1 = genome.mutate(g, 0.35, mulberry32(999));
  const m2 = genome.mutate(g, 0.35, mulberry32(999));
  eq(Array.from(m1.g).join(','), Array.from(m2.g).join(','));
  eq(m1.mutated.join(','), m2.mutated.join(','));
  const a = genome.randomGenome(mulberry32(7));
  const b = genome.randomGenome(mulberry32(8));
  const c1 = genome.crossover(a, b, mulberry32(11));
  const c2 = genome.crossover(a, b, mulberry32(11));
  eq(Array.from(c1).join(','), Array.from(c2).join(','));
});

run('repairGenome fixes malformed rows, parents, NaN and out-of-range values', () => {
  const raw = new Array(MAX_SEG * GENES).fill(-1);
  // row 0 has invalid type + NaN distance and an illegal parent
  raw.splice(0, GENES, ...[99, 5, 100, NaN, 999, -9, 9999, -3, 5, 7, -2, 4]);
  // row 2 points to a future parent
  raw.splice(2 * GENES, GENES, ...[3, 7, 1, 0.5, 0.5, 0, 180, 0.8, 0.7, 0.5, 1, 0.9]);
  // row 5 valid, child of row 0
  raw.splice(5 * GENES, GENES, ...[1, 0, 1, 0.5, 0.5, 0, 180, 0.8, 0.7, 0.5, 1, 0.9]);
  const fixed = genome.repairGenome(raw);
  assertValidGenome(fixed, 'repair');
  eq(fixed[0], 5);
  eq(fixed[G_RANGE[6][0] >= 0 ? 6 : 6] <= 360, true);
  eq(fixed[2 * GENES + 1], -1);
  eq(fixed[5 * GENES + 1], 0);
  const empty = genome.repairGenome(null);
  assertValidGenome(empty, 'empty');
  eq(genome.hasActiveRows([-1, 0, 0]), false);
});

run('features and fitness stay in [0,1] for 80 genomes and 3 tastes', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const g = genome.randomGenome(mulberry32(seed * 977));
    const fe = genome.featuresOf(g);
    eq(fe.length, 6);
    for (const v of fe) ok(Number.isFinite(v) && v >= 0 && v <= 1, `feature ${v}`);
    for (const taste of [[1, 1, 1, 1, 1, 1], [3, 0.15, 2, 0.5, 1, 0.2], [0.2, 3, 0.15, 1.5, 2, 0.3]]) {
      const f = genome.fitnessOf(fe, taste);
      ok(f >= 0 && f <= 1);
    }
  }
  const zero = genome.featuresOf(new Float32Array(MAX_SEG * GENES).fill(-1));
  eq(zero.every((v) => v === 0), true);
  eq(genome.fitnessOf([0, 0, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1]), 0);
});

run('taste weights move toward liked features and stay clamped', () => {
  const t0 = [1, 1, 1, 1, 1, 1];
  const feats = [1, 0, 1, 0, 1, 0];
  const up = genome.updateTasteWeights(t0, feats, 0.3, +1);
  ok(up[0] > 1);
  const down = genome.updateTasteWeights(t0, feats, 0.3, -1);
  ok(down[0] < 1);
  let extreme = [3, 3, 3, 3, 3, 3];
  for (let i = 0; i < 60; i++) extreme = genome.updateTasteWeights(extreme, [1, 1, 1, 1, 1, 1], 0, +1);
  ok(extreme.every((v) => v <= 3 && v >= 0.15));
});

run('Latin names and dominant hue are deterministic', () => {
  const g = genome.randomGenome(mulberry32(123));
  const n1 = genome.nameOf(g), n2 = genome.nameOf(g);
  eq(n1, n2);
  ok(/^[A-Z][a-z]+ [A-Z][a-z]+ f\.\d+$/.test(n1), `name pattern ${n1}`);
  const h1 = genome.domHueOf(g);
  eq(h1, genome.domHueOf(g));
  ok(h1 >= 0 && h1 < 360);
  const emptyName = genome.nameOf(new Float32Array(MAX_SEG * GENES).fill(-1));
  ok(emptyName.includes('Incognita'));
});

run('URL codec round-trips genes with tolerance and supports legacy base64url', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = genome.randomGenome(mulberry32(seed * 61));
    const code = genome.encodeGenome(g);
    ok(!/[+/=]/.test(code), 'base64url without padding');
    const back = genome.decodeGenomeStr(code, false);
    ok(back && back.length === g.length);
    const before = genome.decodeGenome(g);
    const after = genome.decodeGenome(back);
    eq(after.length, before.length);
    for (let i = 0; i < before.length; i++) {
      eq(after[i].idx, before[i].idx);
      eq(after[i].t, before[i].t);
      eq(after[i].p, before[i].p);
      for (const k of ['a', 'd', 's', 'c', 'h', 'st', 'l', 'pu', 'ph', 'o']) {
        ok(Math.abs(after[i][k] - before[i][k]) < 0.02, `gene ${k} preserved`);
      }
    }
    ok(/^[A-Z][a-z]+ [A-Z][a-z]+ f\.\d+$/.test(genome.nameOf(back)));
    eq(genome.nameOf(back).split(' ')[1], genome.nameOf(g).split(' ')[1]);
    ok(Math.abs(genome.domHueOf(back) - genome.domHueOf(g)) < 1);
    const f0 = genome.featuresOf(g), f1 = genome.featuresOf(back);
    for (let k = 0; k < 6; k++) ok(Math.abs(f0[k] - f1[k]) < 0.05, `feature ${k} stable`);
  }
  // Legacy encoder (old single-file app): btoa(unescape(encodeURIComponent(json))) base64url
  const g = genome.randomGenome(mulberry32(222));
  const segs = genome.decodeGenome(g);
  const json = JSON.stringify(segs.map((s) => [s.idx, s.t, s.p, +s.a.toFixed(4), +s.d.toFixed(4), +s.s.toFixed(4), +s.c.toFixed(4), s.h, +s.st.toFixed(3), +s.l.toFixed(3), +s.pu.toFixed(3), +s.ph.toFixed(3), +s.o.toFixed(3)]));
  const legacy = Buffer.from(json, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decoded = genome.tryDecodeGenome(legacy);
  ok(decoded);
  eq(genome.nameOf(decoded).split(' ')[1], genome.nameOf(g).split(' ')[1]);
  const lf0 = genome.featuresOf(g), lf1 = genome.featuresOf(decoded);
  for (let k = 0; k < 6; k++) ok(Math.abs(lf0[k] - lf1[k]) < 0.05, `legacy feature ${k} stable`);
  eq(genome.tryDecodeGenome('not valid ###'), null);
  eq(genome.decodeGenomeStr('bad', true).length, g.length);
});

run('genome file v2 export/parse validates input', () => {
  const g = genome.randomGenome(mulberry32(31));
  const fe = genome.featuresOf(g);
  const ind = { id: 1, g: Array.from(g), p: [], n: genome.nameOf(g), gen: 2, f: 0.42, fe, domHue: genome.domHueOf(g) };
  const file = genome.genomeFileObject(ind);
  eq(file.app, 'genetic-art');
  eq(file.version, 2);
  eq(file.genome.length, MAX_SEG * GENES);
  ok(file.timestamp > 0);
  const parsed = genome.parseGenomeFile(file);
  ok(parsed && parsed.length === MAX_SEG * GENES);
  eq(genome.nameOf(parsed), ind.n);
  ok(genome.parseGenomeFile({ genome: genome.encodeGenome(g) }));
  eq(genome.parseGenomeFile({ genome: new Array(MAX_SEG * GENES).fill(-1) }), null);
  eq(genome.parseGenomeFile({ genome: [1, 2, 3] }), null);
  eq(genome.parseGenomeFile(null), null);
  eq(genome.parseGenomeFile({ genome: 'broken' }), null);
});

run('mutatedSegsOf and cellMutated detect differences', () => {
  const a = genome.randomGenome(mulberry32(1));
  const b = genome.randomGenome(mulberry32(2));
  const diff = genome.mutatedSegsOf(a, [a]);
  eq(diff.size, 0, 'same genome has no mutated segments');
  const m = genome.mutate(a, 0.8, mulberry32(3));
  const diff2 = genome.mutatedSegsOf(m.g, [a, b]);
  ok(diff2.size > 0);
  const row = genome.rowArray(a, 0);
  eq(genome.cellMutated(row, 0, 0, [a]), false);
  eq(genome.cellMutated([5, -1, ...row.slice(2)], 0, 0, [a]), true);
});

run('strokesToGenome maps drawn strokes, root at centre, capped at 24', () => {
  const strokes = [
    { type: 'orb', x: 260, y: 180, size: 10, hue: 120 },
    { type: 'ring', x: 300, y: 180, x2: 270, y2: 190, size: 8, hue: 200 },
    { type: 'stem', x: 120, y: 100, x2: 140, y2: 200, size: 6, hue: 300 },
    { type: 'blob', x: 400, y: 200, size: 12, hue: 60 }
  ];
  const g = genome.strokesToGenome(strokes, 520, 360, mulberry32(4));
  assertValidGenome(g, 'strokes');
  eq(genome.activeIndices(g).length, 4);
  const segs = genome.decodeGenome(g);
  eq(segs[0].p, -1);
  eq(segs[0].t, 0, 'central orb becomes root');
  eq(segs[1].t, 3, 'ring second');
  eq(segs[2].t, 5, 'blob maps to amoeba');
  eq(segs[3].t, 1, 'stem furthest becomes last');
  ok(segs.every((s, i) => i === 0 || s.p === 0));
  eq(genome.strokesToGenome([], 520, 360).length, MAX_SEG * GENES);
  const many = Array.from({ length: 40 }, (_, i) => ({ type: 'orb', x: 10 + i * 10, y: 100, size: 8, hue: i * 9 }));
  const capped = genome.strokesToGenome(many, 520, 360, mulberry32(5));
  eq(genome.activeIndices(capped).length, 24);
  assertValidGenome(capped, 'capped');
});

/* ------------------------------------------------------------------ svg export */

run('svgFromGenome builds valid vector markup for every primitive type', () => {
  const g = genome.randomGenome(mulberry32(77));
  const svg = exp.svgFromGenome(g, { name: 'Test <Creature>', gen: 3, fit: 0.42 });
  ok(svg.startsWith('<svg '));
  ok(svg.endsWith('</svg>'));
  ok(svg.includes('width="800" height="800"'));
  ok(svg.includes('Test &lt;Creature&gt;'));
  ok(svg.includes('gen 3'));
  ok(svg.includes('opacity='));
  ok((svg.match(/<(ellipse|line|path|polygon)/g) || []).length >= 5);
  const small = exp.svgFromGenome(g, { size: 256 });
  ok(small.includes('width="256" height="256"'));
  const empty = exp.svgFromGenome(new Float32Array(MAX_SEG * GENES).fill(-1), { name: 'Empty' });
  ok(empty.includes('</svg>'));
  eq(TYPE_IDS.length, 6);
});
run('typeLabel is localized', () => {
  eq(genome.typeLabel(0, 'en'), 'Orb');
  eq(genome.typeLabel(0, 'it'), 'Cerchio');
  eq(genome.typeLabel(5, 'it'), 'Ameba');
  eq(genome.typeLabel(99, 'en'), 'Amoeba');
  eq(genome.typeLabel(-3, 'en'), 'Orb');
});

void pathToFileURL;

for (const [name, fn] of cases) {
  total++;
  if (await test(name, fn)) passed++;
}
summary(passed, total);
