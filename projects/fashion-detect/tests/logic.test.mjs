import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeLabels, displayLabel, normalizeResults, buildRequestLabels, parseAnalysis, confidenceTier
} from '../js/labels.js';
import { rgbToHex, hexToRgb, quantizePalette, colorName } from '../js/palette.js';
import {
  STR, DEFAULT_LABELS, LABEL_PRESETS, PRODUCTS, GARMENT_NAMES, STATE_ART, DETAIL_ART, TURNTABLE_COUNT, MODEL_ID
} from '../js/config.js';

test('config: dictionaries, presets, labels and local artwork are coherent', () => {
  assert.deepEqual(Object.keys(STR.en).sort(), Object.keys(STR.it).sort());
  assert.ok(Object.keys(STR.en).length >= 80);
  for (const key of Object.keys(STR.en)) {
    assert.ok(STR.en[key].trim().length > 0, `empty en.${key}`);
    assert.ok(STR.it[key].trim().length > 0, `empty it.${key}`);
  }
  assert.equal(MODEL_ID, 'Xenova/clip-vit-base-patch32');
  assert.equal(TURNTABLE_COUNT, 36);
  assert.deepEqual(Object.keys(STATE_ART), ['idle', 'scanning', 'analyzing', 'result', 'error']);
  assert.deepEqual(Object.keys(DETAIL_ART), ['form', 'swatches', 'focus']);
  assert.equal(LABEL_PRESETS.length, 5);
  assert.deepEqual(normalizeLabels(LABEL_PRESETS[0].labels), normalizeLabels(DEFAULT_LABELS));
  for (const label of DEFAULT_LABELS) {
    assert.ok(GARMENT_NAMES.en[label] && GARMENT_NAMES.it[label], `label ${label} localized`);
    assert.equal(displayLabel(label, 'en'), GARMENT_NAMES.en[label]);
    assert.equal(displayLabel(label, 'it'), GARMENT_NAMES.it[label]);
  }
  for (const preset of LABEL_PRESETS) {
    for (const label of preset.labels) {
      assert.ok(GARMENT_NAMES.en[label] && GARMENT_NAMES.it[label], `preset label ${label} localized`);
    }
  }
  assert.equal(PRODUCTS.length, 6);
  for (const p of PRODUCTS) {
    assert.ok(p.id && p.label && p.en && p.it && p.img.startsWith('assets/fashion/products/'), `product ${p.id}`);
  }
  assert.equal(new Set(PRODUCTS.map((p) => p.label)).size, PRODUCTS.length);
});

test('normalizeLabels splits, lowercases, dedupes and caps labels', () => {
  assert.deepEqual(normalizeLabels('Dress, SHIRT ; dress\n  jacket '), ['dress', 'shirt', 'jacket']);
  assert.deepEqual(normalizeLabels(['Dress', 'shirt, T-Shirt', 'dress']), ['dress', 'shirt', 't-shirt']);
  assert.deepEqual(normalizeLabels('  , ,  '), []);
  assert.deepEqual(normalizeLabels(null), []);
  const many = Array.from({ length: 40 }, (_, i) => `item ${i}`).join(',');
  assert.equal(normalizeLabels(many).length, 24);
  assert.equal(normalizeLabels('a'.repeat(80))[0].length, 48);
  assert.deepEqual(normalizeLabels('"red dress"'), ['red dress']);
});

test('displayLabel localizes known garments and capitalizes custom labels', () => {
  assert.equal(displayLabel('dress', 'en'), 'Dress');
  assert.equal(displayLabel('dress', 'it'), 'Vestito');
  assert.equal(displayLabel('T-SHIRT', 'it'), 'T-shirt');
  assert.equal(displayLabel('cargo pants', 'en'), 'Cargo pants');
  assert.equal(displayLabel('', 'it'), '');
});

test('normalizeResults accepts rows, label/score pairs and wrapper objects', () => {
  assert.deepEqual(normalizeResults([{ label: 'B', score: 0.2 }, { label: 'A', score: 0.5 }]), [
    { label: 'a', score: 0.5 }, { label: 'b', score: 0.2 }
  ]);
  assert.deepEqual(normalizeResults({ labels: ['cat', 'dog'], scores: [0.7, 0.3] }), [
    { label: 'cat', score: 0.7 }, { label: 'dog', score: 0.3 }
  ]);
  assert.deepEqual(normalizeResults({ output: [{ label: 'x', score: 2 }, { label: 'y', score: -1 }] }), [
    { label: 'x', score: 1 }, { label: 'y', score: 0 }
  ]);
  assert.deepEqual(normalizeResults(null), []);
  assert.deepEqual(normalizeResults([{ label: '', score: 0.5 }, { label: 'ok', score: 'bad' }]), []);
});

test('buildRequestLabels merges custom labels with product labels without duplicates', () => {
  const built = buildRequestLabels(['dress', 'Dress', 'jacket'], PRODUCTS);
  assert.deepEqual(built.userLabels, ['dress', 'jacket']);
  assert.equal(built.productLabels.length, 6);
  assert.equal(new Set(built.labels).size, built.labels.length);
  assert.equal(built.labels[0], 'dress');
  const built2 = buildRequestLabels(['red evening dress'], PRODUCTS);
  assert.equal(built2.productLabels.includes('red evening dress'), false);
  assert.equal(built2.labels.filter((l) => l === 'red evening dress').length, 1);
});

test('parseAnalysis ranks user labels, confidence and products', () => {
  const rows = [
    { label: 'dress', score: 0.62 },
    { label: 'red evening dress', score: 0.5 },
    { label: 'jacket', score: 0.2 },
    { label: 'white casual sneakers', score: 0.1 },
    { label: 'shirt', score: 0.05 }
  ];
  const parsed = parseAnalysis(rows, { userLabels: ['dress', 'jacket', 'shirt'], products: PRODUCTS, topK: 5 });
  assert.equal(parsed.top.label, 'dress');
  assert.equal(parsed.top.pct, 62);
  assert.equal(parsed.labels.length, 3);
  assert.ok(parsed.labels.every((row) => !row.label.includes('red evening') && !row.label.includes('sneakers')));
  assert.ok(Math.abs(parsed.margin - 0.42) < 1e-9);
  assert.equal(parsed.confidence, 'high');
  assert.equal(parsed.products[0].product.id, 'p-dress');
  assert.equal(parsed.products[0].pct, 50);
  assert.equal(parsed.products[1].product.id, 'p-sneakers');
  assert.equal(parsed.products[1].pct, 10);
});

test('parseAnalysis handles ambiguous and empty results', () => {
  const low = parseAnalysis([
    { label: 'sneakers', score: 0.34 }, { label: 'boots', score: 0.31 }
  ], { userLabels: ['sneakers', 'boots'] });
  assert.equal(low.confidence, 'low');
  assert.equal(low.margin.toFixed(2), '0.03');
  const medium = parseAnalysis([
    { label: 'dress', score: 0.36 }, { label: 'skirt', score: 0.24 }
  ], { userLabels: ['dress', 'skirt'] });
  assert.equal(medium.confidence, 'medium');
  const empty = parseAnalysis([{ label: 'red evening dress', score: 0.4 }], { userLabels: ['dress'] });
  assert.equal(empty.top, null);
  assert.equal(empty.labels.length, 0);
  assert.equal(empty.confidence, 'low');
  assert.equal(empty.products[0].product.id, 'p-dress');
  assert.equal(confidenceTier(0.5, 0.2), 'high');
  assert.equal(confidenceTier(0.28, 0.05), 'medium');
  assert.equal(confidenceTier(0.6, 0.01), 'low');
  assert.equal(confidenceTier(0, 0), 'low');
});

test('palette: hex helpers and weighted colour names', () => {
  assert.equal(rgbToHex(255, 0, 0), '#ff0000');
  assert.equal(rgbToHex(10.4, 20.6, 300), '#0a15ff');
  assert.deepEqual(hexToRgb('#1b2a6b'), { r: 27, g: 42, b: 107 });
  assert.equal(hexToRgb('oops'), null);
  assert.equal(colorName('#ff0000', 'en'), 'Red');
  assert.equal(colorName('#ff0000', 'it'), 'Rosso');
  assert.equal(colorName('#1b2a6b', 'en'), 'Navy');
  assert.equal(colorName('#ffffff', 'it'), 'Bianco');
  assert.equal(colorName('bad', 'en'), '');
});

test('quantizePalette ignores transparency, merges near colours and keeps dominant order', () => {
  const red = [255, 0, 0, 255];
  const red2 = [250, 4, 4, 255];
  const blue = [0, 0, 255, 255];
  const clear = [0, 255, 0, 0];
  const pixels = [];
  for (let i = 0; i < 20; i++) pixels.push(...red);
  for (let i = 0; i < 10; i++) pixels.push(...red2);
  for (let i = 0; i < 6; i++) pixels.push(...blue);
  for (let i = 0; i < 30; i++) pixels.push(...clear);
  const palette = quantizePalette(pixels, { step: 1, count: 4, mergeDistance: 60 });
  assert.equal(palette.length, 2);
  assert.equal(palette[0], '#fd0101');
  assert.equal(palette[1], '#0000ff');
  assert.deepEqual(quantizePalette([], { step: 1 }), []);
  assert.deepEqual(quantizePalette([0, 0, 0, 0, 255, 255, 255, 0], { step: 1 }), []);
  const limited = quantizePalette(pixels, { step: 1, count: 1, mergeDistance: 1 });
  assert.equal(limited.length, 1);
});
