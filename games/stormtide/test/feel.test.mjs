import test from 'node:test';
import assert from 'node:assert/strict';
import { createGovernor } from '../src/render/quality.js';
import { TUNE_IDS } from '../src/audio/sound.js';
import { ISLANDS } from '../src/data/islands.js';
import { migrate } from '../src/meta/save.js';

const feed = (g, fps, seconds) => { let last = null; for (let i = 0; i < fps * seconds; i++) last = g.sample(1 / fps) || last; return last; };

test('quality steps down when slow and back up when fast again', () => {
  const g = createGovernor(1.5);
  assert.equal(feed(g, 60, 6), null);
  assert.ok(feed(g, 25, 20));
  assert.equal(g.level, 4);
  feed(g, 60, 60);
  assert.equal(g.level, 0);
  assert.equal(g.sample(0.5), null);
});

test('every island has its own tune', () => {
  for (const id of Object.keys(ISLANDS)) assert.ok(TUNE_IDS.includes(id), id);
});

test('settings survive and damaged ones fall back', () => {
  const s = migrate({ settings: { music: false, sfx: 'no' } });
  assert.deepEqual(s.settings, { sfx: true, music: false, numbers: true, shake: true });
});
