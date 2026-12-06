import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AutoQuality, initialTier, TIERS } from '../src/render/quality.js';
import { upperPoint, soleProfile, upperPatch, topCap, soleSlab, triangleCount, curve } from '../src/render/shoegeom.js';

const sil = JSON.parse(fs.readFileSync(new URL('../data/silhouettes.json', import.meta.url)));
const cat = JSON.parse(fs.readFileSync(new URL('../data/sneakers.json', import.meta.url)));

test('quality: starting tier from device hints', () => {
  assert.equal(initialTier({ cores: 4, memory: 2, mobile: true }), 'low');
  assert.equal(initialTier({ cores: 6, memory: 4, mobile: true }), 'med');
  assert.equal(initialTier({ cores: 12, memory: 8, width: 1600 }), 'high');
});

test('quality: slow frames step down quickly, fast frames step up slowly, hitches are ignored', () => {
  const q = new AutoQuality('high');
  let changed = null;
  for (let i = 0; i < 200 && !changed; i++) changed = q.sample(40);
  assert.equal(changed, 'med');
  for (let i = 0; i < 200 && q.tier === 'med'; i++) q.sample(40);
  assert.equal(q.tier, 'low');
  for (let i = 0; i < 100; i++) assert.equal(q.sample(40), null);            // already at the floor
  const up = new AutoQuality('low');
  for (let i = 0; i < 100; i++) assert.equal(up.sample(300), null);          // a hitch is not a measurement
  let n = 0;
  while (up.tier === 'low' && n++ < 2000) up.sample(8);
  assert.equal(up.tier, 'med');
  assert.ok(n > 300, 'steps up only after several seconds of headroom');
  const locked = new AutoQuality('med'); locked.locked = true;
  for (let i = 0; i < 300; i++) assert.equal(locked.sample(60), null);
  assert.ok(TIERS.low.dpr < TIERS.high.dpr);
});

test('shoe geometry: finite, grounded, within budget for every silhouette', () => {
  for (const [name, s] of Object.entries(sil.types)) {
    const parts = [
      upperPatch(s, 0, Math.PI * 2, 0, 0.86, { nt: 64, nv: 12 }),
      topCap(s, 0.03, 0.995, 0.01),
      soleSlab(s, (u) => soleProfile(s, u).outTop, (u) => soleProfile(s, u).top, { flare: s.sole.flare }),
      soleSlab(s, (u) => soleProfile(s, u).bottom, (u) => soleProfile(s, u).outTop, { flare: s.sole.flare, rows: 2 }),
    ];
    for (const p of parts) {
      assert.ok(p.pos.every(Number.isFinite), `${name}: NaN in geometry`);
      assert.ok(Math.max(...p.idx) < p.pos.length / 3, `${name}: index out of range`);
    }
    const lows = parts.flatMap((p) => p.pos.filter((_, i) => i % 3 === 1));
    assert.ok(Math.min(...lows) >= -0.001, `${name}: below the ground`);
    assert.ok(triangleCount(parts) < 6000, `${name}: ${triangleCount(parts)} triangles`);
    const heel = upperPoint(s, 0, 0), toe = upperPoint(s, Math.PI, 0);
    assert.ok(Math.abs(heel[0] + 0.5) < 0.01 && Math.abs(toe[0] - 0.5) < 0.01, `${name}: length is not 1`);
  }
  assert.equal(curve([[0, 1], [1, 3]], 0.5), 2);
});

test('every sneaker uses a silhouette that exists, and every silhouette is used', () => {
  const used = new Set(cat.sneakers.map((s) => s.silhouette));
  for (const u of used) assert.ok(sil.types[u], u);
  for (const k of Object.keys(sil.types)) assert.ok(used.has(k), `${k} unused`);
});

test('archive entries are text only, sourced, and tell the documented 1985 story', () => {
  const a = JSON.parse(fs.readFileSync(new URL('../data/archive.json', import.meta.url)));
  assert.ok(a.entries.length >= 8);
  for (const e of a.entries) {
    assert.ok(e.title && e.year && e.summary && e.text.length && e.sources.length, e.title);
    assert.ok(!/<img|http/i.test(JSON.stringify(e)), `${e.title}: no images or links in the archive`);
  }
  const e85 = a.entries.find((e) => e.year === '1985');
  assert.ok(e85.myth && e85.uncertain, 'the 1985 entry flags what is disputed');
});
