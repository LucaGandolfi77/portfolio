import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SAM_MASK_SIZE,
  chooseSamCandidate,
  decodeSamMask,
  rgbaToSamNchw,
  samInputDimensions,
  samMaskCoverage,
  samPoint,
  sigmoid
} from '../js/sam.js';

function maskLogits(fill) {
  return new Float32Array(SAM_MASK_SIZE * SAM_MASK_SIZE).fill(fill);
}

test('samInputDimensions keeps the aspect ratio with longest edge 1024', () => {
  assert.deepEqual(samInputDimensions(614, 410), { width: 1024, height: 683 });
  assert.deepEqual(samInputDimensions(800, 800), { width: 1024, height: 1024 });
  assert.deepEqual(samInputDimensions(1600, 800), { width: 1024, height: 512 });
  assert.deepEqual(samInputDimensions(400, 800), { width: 512, height: 1024 });
  assert.throws(() => samInputDimensions(0, 100));
});

test('rgbaToSamNchw normalizes RGB, pads with zeros after normalization', () => {
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 255, 0, 255,
    0, 0, 255, 255,
    255, 255, 255, 255
  ]);
  const target = 4;
  const nchw = rgbaToSamNchw(rgba, 2, 2, target);
  const plane = target * target;
  assert.equal(nchw.length, plane * 3);
  // Pixel (0,0) = pure red at index 0
  assert.ok(Math.abs(nchw[0] - (1 - 0.485) / 0.229) < 1e-4);
  assert.ok(Math.abs(nchw[plane] - (0 - 0.456) / 0.224) < 1e-4);
  assert.ok(Math.abs(nchw[2 * plane] - (0 - 0.406) / 0.225) < 1e-4);
  // Pixel (1,1) = white at index 1*4+1 = 5
  assert.ok(Math.abs(nchw[5] - (1 - 0.485) / 0.229) < 1e-4);
  // Bottom-right pixel and padding stay zero
  assert.equal(nchw[3 * target + 3], 0);
  assert.equal(nchw[plane + 3 * target + 3], 0);
  assert.equal(nchw[2 * plane + 3 * target + 3], 0);
  assert.throws(() => rgbaToSamNchw(rgba, 2, 2, 1));
  assert.throws(() => rgbaToSamNchw(new Uint8ClampedArray(4), 2, 2, 4));
});

test('samPoint maps normalised taps into resized coordinates', () => {
  assert.deepEqual(samPoint(0.5, 0.25, 800, 600), { x: 400, y: 150 });
  const edge = samPoint(-1, 2, 800, 600);
  assert.ok(edge.x > 0 && edge.x < 800);
  assert.ok(edge.y > 0 && edge.y < 600);
});

test('sigmoid is stable and symmetric', () => {
  assert.equal(sigmoid(0), 0.5);
  assert.ok(Math.abs(sigmoid(30) - 1) < 1e-9);
  assert.ok(sigmoid(-30) > 0 && sigmoid(-30) < 1e-9);
  assert.ok(Math.abs(sigmoid(3) + sigmoid(-3) - 1) < 1e-9);
});

test('samMaskCoverage measures only the unpadded model region', () => {
  const logits = maskLogits(-5);
  // rw=1024, rh=512 -> valid region 256 x 128; mark 64 x 32 = 1/16
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) logits[y * SAM_MASK_SIZE + x] = 5;
  assert.ok(Math.abs(samMaskCoverage(logits, 1024, 512) - 1 / 16) < 1e-9);
  // Positive pixels in the padded area (y >= 128) must be ignored.
  for (let y = 200; y < 256; y++) for (let x = 0; x < 256; x++) logits[y * SAM_MASK_SIZE + x] = 5;
  assert.ok(Math.abs(samMaskCoverage(logits, 1024, 512) - 1 / 16) < 1e-9);
});

test('chooseSamCandidate prefers the best plausible object and rejects whole-image masks', () => {
  const whole = maskLogits(5); // coverage 1.0 -> rejected
  const small = maskLogits(-5);
  // rw=1024, rh=512 -> valid 256x128; mark 128x32 = 12.5%
  for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) small[y * SAM_MASK_SIZE + x] = 5;
  const frag = maskLogits(-5);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 64; x++) frag[y * SAM_MASK_SIZE + x] = 5; // 1.5%
  const choice = chooseSamCandidate([whole, small, frag], [0.99, 0.93, 0.8], 1024, 512);
  assert.equal(choice.index, 1);
  assert.ok(Math.abs(choice.coverage - 0.125) < 1e-9);
  assert.equal(choice.score, 0.93);

  const none = chooseSamCandidate([whole, maskLogits(-5), whole], [0.99, 0.5, 0.98], 1024, 512);
  assert.equal(none, null);
  assert.equal(chooseSamCandidate([small], [], 1024, 512), null);
});

test('decodeSamMask crops padding and upsamples probabilities to working size', () => {
  const zero = decodeSamMask(maskLogits(0), 1024, 1024, 8, 8);
  assert.equal(zero.length, 64);
  assert.ok(Array.from(zero).every((v) => Math.abs(v - 128) <= 1));

  const high = decodeSamMask(maskLogits(6), 1024, 1024, 4, 4);
  assert.ok(Array.from(high).every((v) => v > 250));
  const low = decodeSamMask(maskLogits(-6), 1024, 1024, 4, 4);
  assert.ok(Array.from(low).every((v) => v < 5));

  // Non-square input: rw=512 -> only the left half (128 columns) of the 256
  // mask is real. Fill that half positive and the padded half negative.
  const split = maskLogits(-10);
  for (let y = 0; y < SAM_MASK_SIZE; y++) for (let x = 0; x < 128; x++) split[y * SAM_MASK_SIZE + x] = 10;
  const alpha = decodeSamMask(split, 512, 1024, 12, 16);
  assert.ok(Array.from(alpha).every((v) => v > 250), 'padded half must not leak into the output');

  // A soft edge stays soft after upsampling.
  const edge = maskLogits(-10);
  for (let y = 0; y < SAM_MASK_SIZE; y++) for (let x = 100; x < 140; x++) edge[y * SAM_MASK_SIZE + x] = 10 - Math.abs(x - 120) * 0.5;
  const soft = decodeSamMask(edge, 1024, 1024, 256, 1);
  assert.ok(soft[0] < 10);
  assert.ok(soft[120] > 150);
});
