import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { indexCatalog, validateCatalog, RARITY_ORDER, atLeast } from '../src/logic/catalog.js';
import { makeRng } from '../src/logic/rng.js';
import { openPack, openCrate, slotOdds, expectedPerPack, chanceAtLeastOne, normalise } from '../src/logic/drops.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const cat = indexCatalog(read('../data/sneakers.json'));
const sil = read('../data/silhouettes.json');

test('catalogue is valid, invented and big enough', () => {
  assert.deepEqual(validateCatalog(cat, sil), []);
  assert.ok(cat.sneakers.length >= 40);
  const banned = cat.sneakers.filter((s) => s.banned);
  assert.equal(banned.length, 1, 'exactly one league-fined shoe');
  assert.ok(banned[0].year >= 1980 && banned[0].year < 1990);
  for (const s of cat.sneakers.filter((x) => x.rarity === 'GRAIL')) assert.ok(s.diorama, `${s.sku} has a diorama`);
});

test('no real brand names in the playable catalogue', () => {
  const text = JSON.stringify(cat.sneakers) + JSON.stringify(cat.brands) + JSON.stringify(cat.collabs) + JSON.stringify(cat.designers);
  for (const word of ['Nike', 'Jordan', 'Adidas', 'Reebok', 'Puma', 'Vans', 'Converse', 'Asics', 'New Balance', 'Off-White', 'Yeezy', 'Supreme', 'Salomon', 'Swoosh', 'Jumpman', 'Bred']) {
    assert.ok(!new RegExp(`\\b${word}\\b`, 'i').test(text), `found ${word}`);
  }
});

test('analytic odds: every slot sums to one, slot 4 and 5 never give GR', () => {
  const odds = slotOdds(cat);
  assert.equal(odds.length, 5);
  for (const slot of odds) assert.ok(Math.abs(Object.values(slot).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.equal(odds[3].GR, 0);
  assert.equal(odds[4].GR, 0);
  const exp = expectedPerPack(cat);
  assert.ok(Math.abs(Object.values(exp).reduce((a, b) => a + b, 0) - 5) < 1e-9);
});

test('simulation matches the drop tables (200k packs)', () => {
  const rng = makeRng(424242);
  const N = 200_000;
  const counts = Array.from({ length: 5 }, () => Object.fromEntries(RARITY_ORDER.map((r) => [r, 0])));
  let gods = 0;
  let grailPacks = 0;
  let themed = 0;
  let baseSlots = 0;
  for (let i = 0; i < N; i++) {
    const res = openPack(cat, 'heritage', rng);
    if (res.god) gods++;
    let grail = false;
    res.cards.forEach((sku, slot) => {
      const s = cat.get(sku);
      counts[slot][s.rarity]++;
      if (s.rarity === 'GRAIL') grail = true;
      if (!res.god && slot < 3) { baseSlots++; if (s.theme === 'heritage') themed++; }
    });
    if (grail) grailPacks++;
  }
  const odds = slotOdds(cat);
  for (let slot = 0; slot < 5; slot++) {
    for (const r of RARITY_ORDER) {
      const p = odds[slot][r];
      const observed = counts[slot][r] / N;
      const sigma = Math.sqrt((p * (1 - p)) / N);
      assert.ok(Math.abs(observed - p) <= 5 * sigma + 1e-6, `slot ${slot + 1} ${r}: ${observed} vs ${p}`);
    }
  }
  const g = cat.dropTables.godPack.chance;
  assert.ok(Math.abs(gods / N - g) < 5 * Math.sqrt((g * (1 - g)) / N), `god pack rate ${gods / N}`);
  const pg = chanceAtLeastOne(cat, 'GRAIL');
  assert.ok(Math.abs(grailPacks / N - pg) < 5 * Math.sqrt((pg * (1 - pg)) / N), `grail pack rate ${grailPacks / N} vs ${pg}`);
  // Theme share: 85% of picks from the pack theme, plus the 1-in-4 chance that the global pool lands in-theme anyway.
  const share = cat.dropTables.themeShare;
  const expected = share + (1 - share) * 0.25;
  assert.ok(Math.abs(themed / baseSlots - expected) < 0.01, `theme share ${themed / baseSlots}`);
});

test('god packs are all Collab, Sample or Grail', () => {
  const rng = makeRng(7);
  let seen = 0;
  for (let i = 0; i < 20_000 && seen < 20; i++) {
    const res = openPack(cat, 'hype', rng);
    if (!res.god) continue;
    seen++;
    for (const sku of res.cards) assert.ok(['COLLAB', 'SAMPLE', 'GRAIL'].includes(cat.get(sku).rarity));
  }
  assert.ok(seen > 0);
});

test('the bent corner superstition changes nothing', () => {
  const a = openPack(cat, 'street', makeRng(99), { bentCorner: true });
  const b = openPack(cat, 'street', makeRng(99), { bentCorner: false });
  assert.deepEqual(a, b);
});

test('crates honour their guarantees and silica gel is about 1%', () => {
  const rng = makeRng(2026);
  const floors = { cardboard: ['QS'], acrylic: ['COLLAB'], flight: ['SAMPLE', 'FNF'], vault: ['GRAIL', 'FNF', 'SAMPLE'] };
  let silica = 0;
  let grails = 0;
  const N = 40_000;
  for (let i = 0; i < N; i++) {
    for (const id of Object.keys(floors)) {
      const res = openCrate(cat, id, rng);
      assert.equal(res.cards.length, 3);
      const last = cat.get(res.cards[2]).rarity;
      if (id === 'cardboard') assert.ok(atLeast(last, 'QS'));
      else if (id === 'acrylic') assert.ok(atLeast(last, 'COLLAB'));
      else assert.ok(floors[id].includes(last), `${id} gave ${last}`);
      if (id === 'cardboard' && res.silica) silica++;
      if (id === 'vault' && last === 'GRAIL') grails++;
      if (id !== 'cardboard') assert.equal(res.silica, false);
    }
  }
  assert.ok(Math.abs(silica / N - 0.01) < 0.003, `silica ${silica / N}`);
  assert.ok(Math.abs(grails / N - normalise(cat.crates[3].slots[2]).GRAIL) < 0.015, `vault grail ${grails / N}`);
});
