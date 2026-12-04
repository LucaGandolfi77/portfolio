import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import en from '../src/i18n/en.js';
import it from '../src/i18n/it.js';
import level from '../src/worlds/hangar.js';
import { MODES } from '../src/ui/modes.js';
import { pickQuality } from '../src/render/quality.js';

const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]).sort();

test('EN and IT have the same strings, and every mode is named', () => {
  assert.deepEqual(keys(it), keys(en));
  for (const mode of MODES) assert.ok(en.modes[mode.id]?.name, mode.id);
});

test('everything the service worker precaches exists', () => {
  const list = /const ASSETS = \[([\s\S]*?)\];/.exec(read('sw.js'))[1];
  for (const [, file] of list.matchAll(/'([^']+)'/g)) assert.ok(fs.existsSync(new URL(file, root)), file);
});

test('every source module is precached, so the game boots offline', () => {
  const sw = read('sw.js');
  for (const file of fs.readdirSync(new URL('src/', root), { recursive: true })) {
    if (file.endsWith('.js')) assert.ok(sw.includes(`./src/${file}`), file);
  }
});

test('world kits are left to be cached on demand', () => {
  assert.doesNotMatch(/const ASSETS = \[([\s\S]*?)\];/.exec(read('sw.js'))[1], /world_/);
});

test('manifest icons exist and the page allows zoom', () => {
  for (const icon of JSON.parse(read('manifest.webmanifest')).icons) assert.ok(fs.existsSync(new URL(icon.src, root)), icon.src);
  assert.doesNotMatch(read('index.html'), /user-scalable=no|maximum-scale/);
});

test('the hangar keeps its gates and spawn inside the walls', () => {
  const { width, depth, height } = level.size;
  for (const p of [level.spawn, level.crack, ...level.gates]) {
    assert.ok(Math.abs(p.x) < width / 2 && Math.abs(p.z) < depth / 2 && p.y < height);
  }
});

test('quality tiers follow the device', () => {
  assert.equal(pickQuality({ width: 390, height: 844, dpr: 3, coarse: true }).tier, 'medium');
  assert.equal(pickQuality({ width: 1440, height: 900, dpr: 2, coarse: false }).tier, 'high');
  assert.equal(pickQuality({ width: 360, height: 640, dpr: 2, coarse: true, cores: 2 }).tier, 'low');
});

test('every goal and licence the engine can name has a label', async () => {
  const { LICENCES } = await import('../src/missions/progress.js');
  for (const dict of [en, it]) {
    for (const { id } of LICENCES) assert.ok(dict.quest.licence[id], id);
    for (const id of ['reach', 'hold', 'land', 'gates', 'collect', 'follow', 'roll', 'flip', 'race', 'echo', 'score', 'frame', 'pickup', 'drop', 'canopy', 'ball', 'paradox']) assert.ok(dict.quest.goal[id], id);
  }
});

test('the release is versioned the same everywhere and its screenshots exist', () => {
  const { version } = JSON.parse(read('version.json'));
  assert.ok(read('sw.js').includes(`__VERSIONED_APP_VERSION = "${version}"`));
  assert.ok(read('CHANGELOG.md').includes(`## [${version}]`));
  for (const shot of JSON.parse(read('manifest.webmanifest')).screenshots) assert.ok(fs.existsSync(new URL(shot.src, root)), shot.src);
});
