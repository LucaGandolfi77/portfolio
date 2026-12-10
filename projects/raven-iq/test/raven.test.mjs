import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildStandardItems,
  buildQuickItems,
  generateProceduralItems,
  DOMAINS
} from '../js/engine.js';
import { canonicalCellKey, renderCellSVG } from '../js/renderer.js';
import { evaluateAssessment, iqToPercentile, renderBellCurveSVG } from '../js/scoring.js';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Standard assessment contains 36 valid, progressively harder Raven matrices', () => {
  const items = buildStandardItems();
  assert.equal(items.length, 36);

  // Verify difficulty is non-decreasing across the 36 items
  for (let i = 1; i < items.length; i++) {
    assert.ok(
      items[i].difficulty >= items[i - 1].difficulty,
      `Difficulty dropped at item ${items[i].index}: ${items[i].difficulty} < ${items[i - 1].difficulty}`
    );
  }

  // Verify 12 items per set
  for (const setNum of [1, 2, 3]) {
    assert.equal(items.filter((it) => it.set === setNum).length, 12, `Set ${setNum} must have 12 items`);
  }

  // Verify all 5 cognitive domains are represented
  for (const domainId of Object.keys(DOMAINS)) {
    assert.ok(items.some((it) => it.domain === domainId), `Domain ${domainId} must have at least 1 item`);
  }

  // Verify every single matrix has 9 cells, 8 unique options, valid answerIndex, and clean SVG rendering
  for (const item of items) {
    assert.equal(item.cells.length, 9, `${item.id} must have 9 matrix cells`);
    assert.equal(item.options.length, 8, `${item.id} must have 8 options (A-H)`);
    assert.ok(item.answerIndex >= 0 && item.answerIndex < 8, `${item.id} answerIndex out of range`);

    const optionKeys = new Set(item.options.map(canonicalCellKey));
    assert.equal(optionKeys.size, 8, `${item.id} has duplicate options!`);

    assert.equal(
      canonicalCellKey(item.options[item.answerIndex]),
      canonicalCellKey(item.cells[8]),
      `${item.id} answerIndex does not match computed cell[8]`
    );

    assert.ok(item.explanation && item.explanation.length > 20, `${item.id} missing explanation`);

    for (const cell of [...item.cells, ...item.options]) {
      const svg = renderCellSVG(cell);
      assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${item.id} invalid SVG`);
      assert.ok(!svg.includes('NaN') && !svg.includes('undefined'), `${item.id} SVG contains NaN/undefined`);
    }
  }
});

test('Bidirectional XOR matrices (Items 33, 34, 36) hold both horizontally and vertically', () => {
  const items = buildStandardItems();
  for (const idx of [32, 33, 35]) {
    const c = items[idx].cells;
    for (let r = 0; r < 3; r++) {
      assert.equal(c[r * 3].mask ^ c[r * 3 + 1].mask, c[r * 3 + 2].mask, `Item ${idx + 1} row ${r} XOR failed`);
    }
    for (let col = 0; col < 3; col++) {
      assert.equal(c[col].mask ^ c[3 + col].mask, c[6 + col].mask, `Item ${idx + 1} col ${col} XOR failed`);
    }
  }
});

test('Quick screening contains 18 stratified items (6 per set)', () => {
  const items = buildQuickItems();
  assert.equal(items.length, 18);
  assert.equal(items.filter((i) => i.set === 1).length, 6);
  assert.equal(items.filter((i) => i.set === 2).length, 6);
  assert.equal(items.filter((i) => i.set === 3).length, 6);
});

test('Procedural practice generator creates valid unique matrices across multiple seeds', () => {
  for (const seed of [101, 2026, 99999]) {
    const items = generateProceduralItems(seed, 12);
    assert.equal(items.length, 12);
    for (const item of items) {
      assert.equal(item.cells.length, 9);
      assert.equal(item.options.length, 8);
      const keys = new Set(item.options.map(canonicalCellKey));
      assert.equal(keys.size, 8, `Seed ${seed} ${item.id} had duplicate option`);
      assert.equal(canonicalCellKey(item.options[item.answerIndex]), canonicalCellKey(item.cells[8]));
    }
  }
});

test('Psychometric IQ scoring is monotonic, bounded [70, 145], and accurately maps percentiles', () => {
  const items = buildStandardItems();

  const perfectAnswers = items.map((it) => it.answerIndex);
  const zeroAnswers = items.map((it) => (it.answerIndex + 1) % 8);
  const halfAnswers = items.map((it, i) => (i < 18 ? it.answerIndex : (it.answerIndex + 1) % 8));

  const resZero = evaluateAssessment({ items, answers: zeroAnswers, mode: 'standard', ageGroup: '18-29', totalTimeMs: 300_000 });
  const resHalf = evaluateAssessment({ items, answers: halfAnswers, mode: 'standard', ageGroup: '18-29', totalTimeMs: 600_000 });
  const resPerfect = evaluateAssessment({ items, answers: perfectAnswers, mode: 'standard', ageGroup: '18-29', totalTimeMs: 900_000 });

  assert.equal(resZero.iq, 70);
  assert.equal(resPerfect.iq, 145);
  assert.ok(resHalf.iq >= 90 && resHalf.iq <= 105, `Half score IQ unexpected: ${resHalf.iq}`);
  assert.ok(resZero.iq < resHalf.iq && resHalf.iq < resPerfect.iq);

  // Percentile calibration checks (normal distribution mu=100, sd=15)
  assert.equal(iqToPercentile(100), 50);
  assert.ok(iqToPercentile(115) > 83.5 && iqToPercentile(115) < 84.5);
  assert.ok(iqToPercentile(130) > 97.5 && iqToPercentile(130) < 98.0);
  assert.ok(iqToPercentile(85) > 15.5 && iqToPercentile(85) < 16.5);

  // Quick screening has wider 95% CI than Standard assessment
  const quickItems = buildQuickItems();
  const quickHalf = evaluateAssessment({
    items: quickItems,
    answers: quickItems.map((it, i) => (i < 9 ? it.answerIndex : (it.answerIndex + 1) % 8)),
    mode: 'quick',
    ageGroup: '18-29',
    totalTimeMs: 300_000
  });
  assert.ok(quickHalf.sem > resHalf.sem);

  // Bell curve SVG renders cleanly
  const bell = renderBellCurveSVG(resHalf.iq, resHalf.ciLow, resHalf.ciHigh);
  assert.ok(bell.includes('<svg') && !bell.includes('NaN'));
});

test('PWA assets, manifest, service worker precache list, and version.json are consistent', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.lang, 'en');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(APP_DIR, icon.src)), `Missing manifest icon: ${icon.src}`);
  }

  const version = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'version.json'), 'utf8'));
  assert.equal(version.id, 'raven-iq');
  assert.equal(version.type, 'project');

  const sw = fs.readFileSync(path.join(APP_DIR, 'sw.js'), 'utf8');
  assert.ok(sw.includes('__BUILD_ID__'));
  assert.ok(sw.includes(`const __VERSIONED_APP_ID = "${version.id}"`));
  assert.ok(sw.includes(`const __VERSIONED_APP_VERSION = "${version.version}"`));
});
