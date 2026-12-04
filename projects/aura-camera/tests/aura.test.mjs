import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { maskToAlpha, coverScale, auraColors, PALETTES, PALETTE_IDS } from '../js/mask.js';
import { cropFor, largestBoxes, mergeMask } from '../js/people.js';
import { STRINGS, pickLang } from '../js/i18n.js';

const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');

test('la maschera separa persona e sfondo e converge', () => {
  const out = new Uint8Array(2);
  let coverage = 0;
  for (let i = 0; i < 20; i++) coverage = maskToAlpha(new Float32Array([0.05, 0.95]), out);
  assert.equal(out[0], 0);
  assert.ok(out[1] >= 253);
  assert.ok(Math.abs(coverage - 0.5) < 0.01);
});

test('inquadratura cover senza deformazioni', () => {
  assert.deepEqual(coverScale(100, 100, 100, 100), [1, 1]);
  assert.deepEqual(coverScale(200, 100, 100, 100), [0.5, 1]);
  assert.deepEqual(coverScale(100, 200, 100, 100), [1, 0.5]);
  assert.deepEqual(coverScale(0, 0, 100, 100), [1, 1]);
});

test('i colori ciclano tra le palette', () => {
  assert.deepEqual(auraColors('cycle', 0), PALETTES.lagoon);
  assert.deepEqual(auraColors('sconosciuto', 3), PALETTES.lagoon);
  for (const id of PALETTE_IDS) for (const rgb of auraColors(id, 20.5)) {
    assert.ok(rgb.length === 3 && rgb.every((v) => v >= 0 && v <= 1));
  }
});

test('italiano e inglese hanno le stesse stringhe, palette comprese', () => {
  assert.deepEqual(Object.keys(STRINGS.it), Object.keys(STRINGS.en));
  for (const id of PALETTE_IDS) assert.ok(STRINGS.it[id]);
  assert.equal(pickLang('it-IT'), 'it');
  assert.equal(pickLang('fr'), 'en');
});

test('il service worker precarica file esistenti e lo stesso modello', () => {
  const sw = read('sw.js');
  const files = [...sw.matchAll(/^ {2}'(\.[^']*)',?$/gm)].map((m) => m[1]);
  assert.ok(files.length >= 19);
  for (const file of files) assert.ok(existsSync(new URL(file, root)), file);
  const models = (file) => read(file).match(/(object_detector|image_segmenter)\/[\w/]+\.tflite/g).sort();
  assert.equal(models('sw.js').length, 2);
  assert.deepEqual(models('sw.js'), models('js/segmenter.js'));
});

test('ritagli: allargati, quadrati e dentro il video', () => {
  const { clip, square } = cropFor({ originX: 0, originY: 10, width: 100, height: 200 }, 640, 480);
  assert.deepEqual(Object.values(clip).map(Math.round), [0, 0, 112, 234]);
  assert.equal(Math.round(square.side), 234);
  assert.equal(Math.round(square.x + square.side / 2), 56);
  const boxes = largestBoxes([1, 3, 2].map((n) => ({ boundingBox: { originX: 0, originY: 0, width: n, height: n } })), 2);
  assert.deepEqual(boxes.map((b) => b.width), [3, 2]);
});

test('le maschere di due persone si sommano senza uscire dai riquadri', () => {
  const full = new Float32Array(8 * 4);
  const ones = new Float32Array(4).fill(1);
  const crop = (x0) => ({ clip: { x0, y0: 0, x1: x0 + 2, y1: 4 }, square: { x: x0 - 1, y: 0, side: 4 } });
  mergeMask(full, 8, 4, ones, 2, 2, crop(0), 8, 4);
  mergeMask(full, 8, 4, ones, 2, 2, crop(5), 8, 4);
  assert.deepEqual([...full.slice(0, 8)], [1, 1, 0, 0, 0, 1, 1, 0]);
});

test('manifest installabile e video adatto a iOS', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) assert.ok(existsSync(new URL(icon.src, root)), icon.src);
  assert.match(read('index.html'), /<video[^>]*playsinline[^>]*muted/);
});
