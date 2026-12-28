import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GENRES, NIN, NH, NOUT, PROFILES,
  createModel, modelFromArrays, serializeModel, forward, classify,
  generateSamples, trainEpoch, evaluate
} from '../js/neural.js';
import { DEMO_SYNTH, makeDemoData } from '../js/audio.js';

const SEED = 20261228;
const DATA_SEED = (SEED ^ 0x9E3779B9) >>> 0;

function train(epochs = 250) {
  const model = createModel(SEED);
  const data = generateSamples(250, DATA_SEED);
  let loss = 0;
  for (let e = 0; e < epochs; e += 1) loss = trainEpoch(model, data, 0.05, 0.9);
  return { model, loss };
}

test('network dimensions and deterministic initialisation', () => {
  assert.deepEqual(GENRES, ['rock', 'classical', 'jazz', 'electronic']);
  assert.equal(NIN, 12);
  assert.equal(NH, 16);
  assert.equal(NOUT, 4);
  const a = createModel(42);
  const b = createModel(42);
  assert.deepEqual(Array.from(a.W1), Array.from(b.W1));
  assert.deepEqual(Array.from(a.W2), Array.from(b.W2));
  assert.equal(a.W1.length, NH * NIN);
  assert.equal(a.W2.length, NOUT * NH);
  const c = createModel(43);
  assert.notDeepEqual(Array.from(a.W1), Array.from(c.W1));
});

test('forward pass returns a valid probability distribution', () => {
  const model = createModel(SEED);
  const h = new Float32Array(NH);
  const o = new Float32Array(NOUT);
  const x = Float32Array.from(PROFILES.rock.m);
  forward(model, x, h, o);
  const sum = Array.from(o).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-6, `sum ${sum}`);
  for (const p of o) assert.ok(p >= 0 && p <= 1);
  for (const v of h) assert.ok(v >= -1 && v <= 1, 'tanh hidden bounded');
  const res = classify(model, x);
  assert.ok(GENRES.includes(res.genre));
  assert.ok(res.conf >= 0.25 && res.conf <= 1);
  assert.equal(res.h.length, NH);
  assert.equal(res.outs.length, NOUT);
});

test('training reaches high held-out accuracy on synthetic profiles', () => {
  const { model, loss } = train(250);
  assert.ok(Number.isFinite(loss) && loss < 0.25, `loss ${loss}`);
  const heldOut = generateSamples(150, 20260101);
  const acc = evaluate(model, heldOut);
  assert.ok(acc >= 0.97, `held-out accuracy ${acc}`);
  for (const genre of GENRES) {
    const res = classify(model, Float32Array.from(PROFILES[genre].m));
    assert.equal(res.genre, genre);
    assert.ok(res.conf > 0.8, `${genre} confidence ${res.conf}`);
  }
});

test('serialised weights reproduce identical predictions', () => {
  const { model } = train(40);
  const raw = serializeModel(model);
  const copy = modelFromArrays(raw);
  for (const genre of GENRES) {
    const x = Float32Array.from(PROFILES[genre].m);
    const a = classify(model, x);
    const b = classify(copy, x);
    assert.equal(a.genre, b.genre);
    assert.ok(Math.abs(a.conf - b.conf) < 1e-6);
  }
});

test('demo synth parameters and buffers are deterministic and bounded', () => {
  assert.deepEqual(Object.keys(DEMO_SYNTH), GENRES);
  for (const genre of GENRES) {
    const spec = DEMO_SYNTH[genre];
    assert.equal(spec.props.length, 5);
    assert.equal(spec.counts.length, 5);
    const a = makeDemoData(genre, 8000, 0.25);
    const b = makeDemoData(genre, 8000, 0.25);
    assert.equal(a.length, 2000);
    assert.deepEqual(Array.from(a), Array.from(b), `${genre} deterministic`);
    let peak = 0;
    let energy = 0;
    for (const v of a) {
      assert.ok(Number.isFinite(v));
      assert.ok(Math.abs(v) <= 0.93, `${genre} clipped`);
      peak = Math.max(peak, Math.abs(v));
      energy += v * v;
    }
    assert.ok(peak > 0.05, `${genre} audible peak`);
    assert.ok(energy > 0.05, `${genre} audible energy`);
  }
});
