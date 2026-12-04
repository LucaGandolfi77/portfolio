import test from 'node:test';
import assert from 'node:assert/strict';

import {
  rgbToHsv, rgbToHex, classifySeason, averageColor, smileScore, smileLabel, PALETTES, SKIN_POINTS, HAIR_POINTS
} from '../js/scan.js';

test('HSV and hex helpers', () => {
  assert.deepEqual(rgbToHsv(255, 0, 0).map((v) => Math.round(v * 1000) / 1000), [0, 1, 1]);
  assert.deepEqual(rgbToHsv(255, 255, 255).map((v) => Math.round(v * 1000) / 1000), [0, 0, 1]);
  assert.equal(rgbToHex({ r: 62, g: 230, b: 255 }), '#3ee6ff');
  assert.equal(rgbToHex({ r: 300, g: -20, b: 12 }), '#ff000c');
});

test('season classifier: warm skin + dark hair = autumn', () => {
  const result = classifySeason({ r: 220, g: 170, b: 120 }, { r: 60, g: 40, b: 30 });
  assert.equal(result.warm, true);
  assert.equal(result.highContrast, true);
  assert.equal(result.season, 'autumn');
  assert.equal(result.palette.name, 'Autumn');
});

test('season classifier: cool skin + dark hair = winter', () => {
  const result = classifySeason({ r: 220, g: 190, b: 200 }, { r: 20, g: 15, b: 10 });
  assert.equal(result.warm, false);
  assert.equal(result.season, 'winter');
  assert.equal(result.palette.name, 'Winter');
});

test('season classifier: warm low-contrast = spring; cool low-contrast = summer', () => {
  const spring = classifySeason({ r: 240, g: 200, b: 160 }, { r: 230, g: 190, b: 100 });
  assert.equal(spring.season, 'spring');
  const summer = classifySeason({ r: 200, g: 180, b: 190 }, { r: 230, g: 225, b: 220 });
  assert.equal(summer.season, 'summer');
});

test('every palette has six readable swatches', () => {
  for (const palette of Object.values(PALETTES)) {
    assert.equal(palette.colors.length, 6);
    assert.ok(palette.desc.length > 20);
    palette.colors.forEach((color) => assert.match(color, /^#[0-9a-f]{6}$/i));
  }
  assert.equal(SKIN_POINTS.length, 6);
  assert.equal(HAIR_POINTS.length, 6);
});

test('averageColor samples a small square around each point', () => {
  const width = 4, height = 4;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = 255;
    data[i * 4 + 1] = 128;
    data[i * 4 + 2] = 0;
    data[i * 4 + 3] = 255;
  }
  const color = averageColor(data, width, height, [{ x: 0.5, y: 0.5 }], 1);
  assert.equal(color.r, 255);
  assert.equal(color.g, 128);
  assert.equal(color.b, 0);
  assert.equal(color.count, 9);
  const empty = averageColor(data, width, height, [], 1);
  assert.equal(empty.count, 0);
});

test('smile score and labels stay in range', () => {
  assert.deepEqual(smileScore(null), { score: 0, label: 'No face' });
  assert.deepEqual(smileScore({ smile: 0.82 }), { score: 82, label: 'Radiant' });
  assert.deepEqual(smileScore({ smile: 9 }), { score: 100, label: 'Radiant' });
  assert.deepEqual(smileScore({ smile: -1 }), { score: 0, label: 'Subtle' });
  assert.equal(smileLabel(19), 'Subtle');
  assert.equal(smileLabel(44), 'Warm');
  assert.equal(smileLabel(69), 'Bright');
  assert.equal(smileLabel(70), 'Radiant');
});
