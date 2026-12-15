import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MODELS, TURN_FRAMES, modelFrame } from '../js/models.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('every handset has one frame per turn step, all on disk', () => {
  assert.equal(TURN_FRAMES, 12);
  for (const model of MODELS) {
    for (let turn = 0; turn < TURN_FRAMES; turn += 1) {
      const path = modelFrame(model.id, turn);
      assert.ok(existsSync(join(root, path)), `missing frame ${path}`);
    }
  }
});

test('turn index wraps around in both directions', () => {
  assert.equal(modelFrame('brick', 12), modelFrame('brick', 0));
  assert.equal(modelFrame('brick', -1), modelFrame('brick', 11));
  assert.equal(modelFrame('keys', 3), 'models3d/frames/keys-03.png');
});

test('unknown model falls back to the first handset frames', () => {
  assert.equal(modelFrame('nope', 2), modelFrame(MODELS[0].id, 2));
});

test('service worker precaches every turntable frame for offline use', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  for (const model of MODELS) {
    for (let turn = 0; turn < TURN_FRAMES; turn += 1) {
      assert.ok(sw.includes(`'./${modelFrame(model.id, turn)}'`), `not precached: ${modelFrame(model.id, turn)}`);
    }
  }
});
