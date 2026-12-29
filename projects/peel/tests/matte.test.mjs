import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyAlphaToRgba,
  boxMean,
  brushDab,
  clamp,
  coverage,
  decontaminateRgba,
  fitLongEdge,
  guidedFilter,
  lumaGuide,
  matteToAlpha,
  outlineRadius,
  resizeAlphaBilinear,
  resizeRgbaBox,
  rgbaToNchw,
  smoothstep,
  stickerOutline,
  targetDimensions
} from '../js/matte.js';

test('targetDimensions keeps both edges multiples of 32 with shortest edge 512', () => {
  for (const [w, h] of [[800, 800], [4032, 3024], [3024, 4032], [1200, 900], [512, 3000]]) {
    const dims = targetDimensions(w, h, 512, 32);
    assert.equal(dims.width % 32, 0, `${w}x${h} width`);
    assert.equal(dims.height % 32, 0, `${w}x${h} height`);
    const short = Math.min(dims.width, dims.height);
    assert.ok(short >= 480 && short <= 544, `${w}x${h} shortest ${short}`);
    assert.equal(dims.width >= dims.height, w >= h);
  }
  assert.deepEqual(targetDimensions(800, 800), { width: 512, height: 512 });
  assert.throws(() => targetDimensions(0, 100));
});

test('fitLongEdge caps the long side without changing the aspect ratio', () => {
  assert.deepEqual(fitLongEdge(800, 600, 4000), { width: 800, height: 600, scale: 1 });
  const small = fitLongEdge(4032, 3024, 3072);
  assert.equal(small.width, 3072);
  assert.equal(small.height, 2304);
  assert.equal(small.scale, 3072 / 4032);
});

test('resizeRgbaBox averages source blocks and preserves alpha', () => {
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255, 0, 255, 0, 0,
    0, 0, 255, 0, 255, 255, 0, 255
  ]);
  const out = resizeRgbaBox(rgba, 2, 2, 1, 1);
  assert.deepEqual(Array.from(out), [128, 128, 64, 128]);
  const same = resizeRgbaBox(rgba, 2, 2, 2, 2);
  assert.notEqual(same, rgba);
  assert.deepEqual(Array.from(same), Array.from(rgba));
  assert.throws(() => resizeRgbaBox(rgba, 0, 2, 1, 1));
});

test('rgbaToNchw normalizes RGB planes into [-1, 1]', () => {
  const rgba = new Uint8ClampedArray([255, 128, 0, 255, 0, 0, 255, 255]);
  const nchw = rgbaToNchw(rgba, 2, 1);
  assert.equal(nchw.length, 6);
  assert.equal(nchw[0], 1); // R of pixel 0
  assert.equal(nchw[1], -1); // R of pixel 1
  assert.ok(Math.abs(nchw[2] - ((128 / 255 - 0.5) / 0.5)) < 1e-4); // G of pixel 0
  assert.equal(nchw[3], -1); // G of pixel 1
  assert.equal(nchw[4], -1); // B of pixel 0
  assert.equal(nchw[5], 1); // B of pixel 1
});

test('matteToAlpha cleans tails and maps the middle smoothly', () => {
  const alpha = matteToAlpha(new Float32Array([0, 0.02, 0.5, 0.98, 1]));
  assert.equal(alpha[0], 0);
  assert.equal(alpha[1], 0);
  assert.ok(alpha[2] > 120 && alpha[2] < 135);
  assert.equal(alpha[3], 255);
  assert.equal(alpha[4], 255);
  const custom = matteToAlpha(new Float32Array([0.25, 0.75]), { lo: 0.25, hi: 0.75 });
  assert.deepEqual(Array.from(custom), [0, 255]);
});

test('resizeAlphaBilinear keeps constants and interpolates ramps', () => {
  const constant = resizeAlphaBilinear(new Uint8Array([100, 100, 100, 100]), 2, 2, 5, 3);
  assert.equal(constant.length, 15);
  assert.ok(Array.from(constant).every((v) => Math.abs(v - 100) <= 1));
  const ramp = resizeAlphaBilinear(new Uint8Array([0, 255]), 2, 1, 4, 1);
  assert.ok(ramp[0] < 40);
  assert.ok(ramp[3] > 215);
  assert.ok(ramp[1] < ramp[2]);
  assert.throws(() => resizeAlphaBilinear(new Uint8Array(4), 2, 2, 0, 2));
});

test('boxMean keeps borders sane', () => {
  const src = new Float32Array([1, 1, 1, 1, 1, 1, 1, 1, 1]);
  const { mean } = boxMean(src, 3, 3, 1);
  assert.ok(Array.from(mean).every((v) => Math.abs(v - 1) < 1e-6));
  const impulse = new Float32Array(25);
  impulse[12] = 1;
  const out = boxMean(impulse, 5, 5, 1).mean;
  assert.ok(Math.abs(out[12] - 1 / 9) < 1e-6);
  assert.equal(out[0], 0);
});

test('guidedFilter preserves flat mattes and snaps soft ramps to guide edges', () => {
  const width = 32;
  const height = 8;
  const n = width * height;
  const guide = new Float32Array(n);
  const p = new Float32Array(n);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      guide[i] = x < 16 ? 0.1 : 0.9;
      // A deliberately soft 10-pixel ramp around the symptom edge at x=16.
      p[i] = clamp((x - 11) / 10);
    }
  }
  const flat = guidedFilter(guide, new Float32Array(n).fill(0.42), width, height, { radius: 4, eps: 0.001, subsample: 2, strength: 1 });
  for (const value of flat) assert.ok(Math.abs(value - 0.42) < 1e-4);

  const refined = guidedFilter(guide, p, width, height, { radius: 4, eps: 0.001, subsample: 2, strength: 1 });
  const at = (x) => refined[4 * width + x];
  const before = Math.abs(p[4 * width + 14] - p[4 * width + 18]);
  const after = Math.abs(at(14) - at(18));
  assert.ok(after > before, `expected a steeper edge, before ${before}, after ${after}`);
  assert.ok(at(12) < p[12] + 0.05, 'pixels left of the edge lean to background');
  assert.ok(at(20) > p[20] - 0.05, 'pixels right of the edge lean to foreground');
});

test('decontaminateRgba removes old background colour from semi-transparent pixels', () => {
  const width = 5;
  const height = 1;
  const alpha = new Uint8ClampedArray([255, 128, 128, 128, 0]);
  // Pixel 0 is bright green foreground; pixels 1..3 are old red background fringing.
  const rgba = new Uint8ClampedArray([
    0, 220, 40, 255,
    220, 30, 30, 128,
    220, 30, 30, 128,
    220, 30, 30, 128,
    10, 10, 10, 0
  ]);
  decontaminateRgba(rgba, alpha, width, height, { opaque: 240, reach: 6 });
  assert.deepEqual(Array.from(rgba.slice(0, 4)), [0, 220, 40, 255]);
  assert.equal(rgba[4 * 4 + 3], 0);
  assert.deepEqual(Array.from(rgba.slice(16, 20)), [10, 10, 10, 0]);
  // Every semi-transparent pixel should now be much greener (toward foreground).
  for (const x of [1, 2, 3]) {
    assert.ok(rgba[x * 4 + 1] > rgba[x * 4], `pixel ${x} green ${rgba[x * 4 + 1]} vs red ${rgba[x * 4]}`);
  }
});

test('lumaGuide and smoothstep behave as expected', () => {
  const guide = lumaGuide(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255]), 3);
  assert.ok(Math.abs(guide[0] - 1) < 1e-5);
  assert.equal(guide[1], 0);
  assert.ok(guide[2] > 0 && guide[2] < 1);
  assert.equal(smoothstep(0, 1, 0.5), 0.5);
  assert.equal(clamp(-3), 0);
  assert.equal(clamp(4), 1);
});

test('stickerOutline dilates around the silhouette and fades at the rim', () => {
  const width = 31;
  const height = 31;
  const alpha = new Uint8ClampedArray(width * height);
  for (let y = 13; y <= 17; y++) for (let x = 13; x <= 17; x++) alpha[y * width + x] = 255;
  const outline = stickerOutline(alpha, width, height, 4);
  const at = (x, y) => outline[y * width + x];
  assert.equal(at(15, 15), 255);
  assert.ok(at(11, 15) > 150, 'outline survives 4 px left of the block');
  assert.equal(at(6, 15), 0);
  assert.ok(outlineRadius(800, 800) >= 12);
  let filled = 0;
  for (const v of outline) if (v > 30) filled++;
  assert.ok(filled > 25);
});

test('applyAlphaToRgba, coverage and brushDab', () => {
  const rgb = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255]);
  const alpha = new Uint8ClampedArray([255, 0]);
  const out = applyAlphaToRgba(rgb, alpha);
  assert.deepEqual(Array.from(out), [10, 20, 30, 255, 40, 50, 60, 0]);
  assert.equal(coverage(new Uint8ClampedArray([0, 25, 25, 10])), 0.5);

  const mask = new Uint8ClampedArray(25).fill(255);
  brushDab(mask, 5, 5, 2.5, 2.5, 2, 'erase');
  assert.equal(mask[12], 0);
  assert.equal(mask[0], 255);
  brushDab(mask, 5, 5, 2.5, 2.5, 2, 'restore');
  assert.equal(mask[12], 255);
});
