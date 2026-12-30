import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  APP_ID,
  BOOT_DEVICES,
  DISPLAY_MODES,
  IMAGE_CACHE,
  MAX_CUSTOM_BYTES,
  NETWORK_RELAY_URL,
  PREFS_KEY,
  PROFILES,
  PROFILE_IDS,
  cacheKeyForUrl,
  clampMemory,
  defaultPrefs,
  formatBytes,
  getProfile,
  normalizePrefs,
  v86ImageKey,
  validateCustomSource,
  validateProfilesList
} from '../js/profiles.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');

function sha256File(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

test('registro profili: id, limiti RAM, dispositivi e integrità immagini', () => {
  assert.equal(APP_ID, 'web-linux');
  assert.equal(PREFS_KEY, 'pf.weblinux.prefs');
  assert.equal(IMAGE_CACHE, 'web-linux-images-v1');
  assert.equal(NETWORK_RELAY_URL, 'wss://relay.widgetry.org/');
  assert.deepEqual(PROFILE_IDS, ['dev', 'nano', 'kolibri', 'freedos', 'custom']);
  assert.deepEqual(validateProfilesList(), []);
  assert.deepEqual([...BOOT_DEVICES], ['cdrom', 'hda', 'fda', 'bzimage']);
  assert.deepEqual([...DISPLAY_MODES], ['serial', 'vga']);

  for (const profile of PROFILES) {
    assert.ok(profile.name);
    assert.ok(profile.descKey);
    assert.equal(profile.featureKeys.length, 4);
    assert.ok(profile.commands.length >= 5);
    assert.ok(profile.memory.min <= profile.memory.default && profile.memory.default <= profile.memory.max);
    assert.equal(profile.memory.default % profile.memory.step, 0);
    if (profile.id === 'custom') {
      assert.equal(profile.image, null);
      continue;
    }
    assert.equal(profile.image.kind, 'bundled');
    const file = resolve(APP, profile.image.file);
    assert.ok(existsSync(file), `immagine mancante: ${profile.image.file}`);
    assert.equal(statSync(file).size, profile.image.bytes, `dimensione errata: ${profile.image.file}`);
    assert.equal(sha256File(file), profile.image.sha256, `sha256 errato: ${profile.image.file}`);
  }

  assert.equal(getProfile('dev').name, 'Linux 6.8');
  assert.equal(getProfile('missing'), null);
  assert.equal(validateProfilesList([{ id: 'x', memory: { min: 10, default: 5, max: 20 }, bootDevice: 'cdrom', display: 'serial' }]).length, 1);
  assert.ok(validateProfilesList([{ id: 'a', memory: { min: 1, default: 1, max: 2 }, bootDevice: 'cdrom', display: 'serial' }, { id: 'a', bootDevice: 'cdrom', display: 'serial' }]).some((err) => err.includes('duplicate')));
});

test('clampMemory: snap allo step e limiti del profilo', () => {
  const dev = getProfile('dev');
  assert.equal(clampMemory(dev, 100), 128);
  assert.equal(clampMemory(dev, 300), 320);
  assert.equal(clampMemory(dev, 9999), 512);
  assert.equal(clampMemory(dev, 'bad'), 256);
  assert.equal(clampMemory(dev, 0), 128);
  const freedos = getProfile('freedos');
  assert.equal(clampMemory(freedos, 128), 64);
  assert.equal(clampMemory(freedos, 16), 32);
  assert.equal(clampMemory(null, 128), 128);
});

test('preferenze: default, normalizzazione e valori ostili', () => {
  assert.deepEqual(defaultPrefs(), {
    profileId: 'dev',
    ram: 256,
    network: false,
    custom: { device: 'cdrom', display: 'serial', cmdline: '' }
  });
  assert.deepEqual(normalizePrefs(null), defaultPrefs());
  assert.deepEqual(normalizePrefs('{bad json'), defaultPrefs());
  assert.deepEqual(normalizePrefs([]), defaultPrefs());

  const round = normalizePrefs(JSON.stringify({
    profileId: 'kolibri',
    ram: 500,
    network: 1,
    custom: { device: 'fda', display: 'vga', cmdline: 'x'.repeat(300) }
  }));
  assert.equal(round.profileId, 'kolibri');
  assert.equal(round.ram, 128);
  assert.equal(round.network, true);
  assert.equal(round.custom.device, 'fda');
  assert.equal(round.custom.display, 'vga');
  assert.equal(round.custom.cmdline.length, 200);

  const unknown = normalizePrefs({
    profileId: 'unknown',
    ram: 'bad',
    custom: { device: 'tape', display: 'telepathy', cmdline: 42 }
  });
  assert.equal(unknown.profileId, 'dev');
  assert.equal(unknown.ram, 256);
  assert.deepEqual(unknown.custom, { device: 'cdrom', display: 'serial', cmdline: '' });

  const custom = normalizePrefs({ profileId: 'custom', ram: 5000 });
  assert.equal(custom.profileId, 'custom');
  assert.equal(custom.ram, 1024);
});

test('v86ImageKey, cacheKey e validazione sorgente custom', () => {
  assert.equal(v86ImageKey('bzimage'), 'bzimage');
  assert.equal(v86ImageKey('fda'), 'fda');
  assert.equal(v86ImageKey('nope'), 'cdrom');
  assert.equal(cacheKeyForUrl('https://example.com/a.iso'), 'web-linux-images-v1:https://example.com/a.iso');

  assert.deepEqual(validateCustomSource({ url: '', file: null, device: 'cdrom', display: 'serial' }), ['customMissing']);
  assert.deepEqual(validateCustomSource({ url: 'https://x.test/a.iso', file: { size: 1000 }, device: 'cdrom', display: 'serial' }), ['customBoth']);
  assert.deepEqual(validateCustomSource({ url: 'ftp://x.test/a.iso', file: null, device: 'cdrom', display: 'serial' }), ['customUrl']);
  assert.deepEqual(validateCustomSource({ url: 'javascript:alert(1)', file: null, device: 'cdrom', display: 'serial' }), ['customUrl']);
  assert.deepEqual(validateCustomSource({ url: 'https://x.test/a.iso', file: null, device: 'cdrom', display: 'serial' }), []);
  assert.deepEqual(validateCustomSource({ url: '', file: { size: 1024 }, device: 'fda', display: 'vga' }), []);
  assert.deepEqual(validateCustomSource({ url: '/images/test.iso', file: null, device: 'hda', display: 'serial' }), []);
  assert.deepEqual(validateCustomSource({ url: './a.iso', file: null, device: 'nope', display: 'nope' }), ['customDevice', 'customDisplay']);
  assert.deepEqual(validateCustomSource({ url: '', file: { size: MAX_CUSTOM_BYTES + 1 }, device: 'cdrom', display: 'serial' }), ['customTooLarge']);
  assert.deepEqual(validateCustomSource({ url: '', file: { size: 10 }, device: 'cdrom', display: 'serial' }), ['customTooSmall']);
});

test('formatBytes: locale, unità e valori limite', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1 KB');
  assert.equal(formatBytes(1536, 'en-US'), '1.5 KB');
  assert.equal(formatBytes(1536, 'it-IT'), '1,5 KB');
  assert.equal(formatBytes(737280, 'en-US'), '720 KB');
  assert.equal(formatBytes(10068480, 'en-US'), '9.6 MB');
  assert.equal(formatBytes(10068480, 'it-IT'), '9,6 MB');
  assert.equal(formatBytes(1024 * 1024 * 1024, 'en-US'), '1 GB');
  assert.equal(formatBytes(-1), '\u2014');
  assert.equal(formatBytes('bad'), '\u2014');
});
