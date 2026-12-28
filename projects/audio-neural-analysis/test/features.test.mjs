import test from 'node:test';
import assert from 'node:assert/strict';
import { extractFeatures, BANDS } from '../js/features.js';

function emptyDb(n = 256) {
  return new Float32Array(n).fill(-100);
}

function peakDb(indices, n = 256) {
  const db = emptyDb(n);
  for (const i of indices) db[i] = 0;
  return db;
}

test('feature extraction exposes 12 normalized features and band map', () => {
  assert.equal(BANDS.length, 5);
  assert.deepEqual(BANDS[0], [0, 0.04]);
  assert.deepEqual(BANDS[4], [0.8, 1.0]);
  const feats = extractFeatures(peakDb([0, 1, 2, 3]), null, new Float32Array(64));
  assert.equal(feats.length, 12);
  for (const v of feats) {
    assert.ok(Number.isFinite(v), 'feature is finite');
    assert.ok(v >= 0 && v <= 1.0000001, `feature out of range: ${v}`);
  }
});

test('bass peak fills the bass band and yields low centroid', () => {
  const feats = extractFeatures(peakDb([0, 1, 2, 3, 4]), null, new Float32Array(64));
  assert.ok(Math.abs(feats[0] - 1) < 0.02, `bass ${feats[0]}`);
  assert.ok(feats[4] < 0.01, `air ${feats[4]}`);
  assert.ok(feats[5] < 0.05, `centroid ${feats[5]}`);
  assert.ok(feats[10] < 0.01, `hilo ${feats[10]}`);
  assert.ok(feats[6] <= 0.03, `rolloff ${feats[6]}`);
});

test('high peak fills air band and yields high centroid', () => {
  const indices = [];
  for (let i = 204; i < 256; i += 1) indices.push(i);
  const feats = extractFeatures(peakDb(indices), null, new Float32Array(64));
  assert.ok(Math.abs(feats[4] - 1) < 0.02, `air ${feats[4]}`);
  assert.ok(feats[0] < 0.01);
  assert.ok(feats[5] > 0.85, `centroid ${feats[5]}`);
  assert.ok(feats[10] > 0.45, `hilo ${feats[10]}`);
  assert.ok(feats[6] > 0.78, `rolloff ${feats[6]}`);
});

test('zero-crossing and flux respond to signal changes', () => {
  const fast = new Float32Array(64);
  const slow = new Float32Array(64);
  for (let i = 0; i < 64; i += 1) {
    fast[i] = i % 2 ? 1 : -1;
    slow[i] = -1 + (i / 63) * 2;
  }
  const tdFast = extractFeatures(peakDb([10]), null, fast);
  const tdSlow = extractFeatures(peakDb([10]), null, slow);
  assert.ok(tdFast[8] > 0.9, `fast zcr ${tdFast[8]}`);
  assert.ok(tdSlow[8] < 0.1, `slow zcr ${tdSlow[8]}`);

  const bass = peakDb([0, 1, 2, 3, 4]);
  const high = peakDb([204, 205, 206, 220, 240]);
  const identical = extractFeatures(bass, bass.slice(), null);
  const changed = extractFeatures(high, bass, null);
  assert.ok(identical[7] < 1e-6, `identical flux ${identical[7]}`);
  assert.ok(changed[7] > 0.15, `flux ${changed[7]}`);
});

test('spectral flatness is higher for a flat spectrum than for a single peak', () => {
  const flatDb = new Float32Array(256).fill(-20);
  const single = peakDb([128]);
  const flat = extractFeatures(flatDb, null, null);
  const sparse = extractFeatures(single, null, null);
  assert.ok(flat[11] > 0.9, `flatness flat ${flat[11]}`);
  assert.ok(sparse[11] < 0.1, `flatness sparse ${sparse[11]}`);
  assert.ok(flat[11] > sparse[11]);
});
