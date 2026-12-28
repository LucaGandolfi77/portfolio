import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  FAVORITES_KEY,
  RECENT_TEMPLATES_MAX,
  SETTINGS_KEY,
  loadFavorites,
  loadSettings,
  rememberColor,
  rememberTemplate,
  saveFavorites,
  saveSettings,
  toggleFavorite
} from '../js/storage.js';

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(String(key), String(value)); }
  removeItem(key) { this.map.delete(key); }
  clear() { this.map.clear(); }
}
globalThis.localStorage = new MemoryStorage();
beforeEach(() => localStorage.clear());

test('settings normalize defaults and invalid values', () => {
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS);
  saveSettings({
    tool: 'spray',
    color: '#ABC',
    size: 999,
    tolerance: -4,
    template: 'dog',
    category: 'Animals',
    photoMode: 'edges',
    recentColors: ['#fff', 'bad', '#e63946', '#fff'],
    recentTemplates: ['dog', 'cat', 'dog', '']
  });
  const loaded = loadSettings();
  assert.equal(loaded.tool, 'spray');
  assert.equal(loaded.color, '#aabbcc');
  assert.equal(loaded.size, 80);
  assert.equal(loaded.tolerance, 4);
  assert.equal(loaded.template, 'dog');
  assert.equal(loaded.category, 'Animals');
  assert.equal(loaded.photoMode, 'edges');
  assert.deepEqual(loaded.recentColors, ['#ffffff', '#e63946']);
  assert.deepEqual(loaded.recentTemplates, ['dog', 'cat']);

  saveSettings({ tool: 'nope', photoMode: 'nope', size: 'x', tolerance: 'y', recentColors: 'bad' });
  const fallback = loadSettings();
  assert.equal(fallback.tool, 'fill');
  assert.equal(fallback.photoMode, 'original');
  assert.equal(fallback.size, 28);
  assert.equal(fallback.tolerance, 32);
  assert.deepEqual(fallback.recentColors, []);
  assert.equal(JSON.parse(localStorage.getItem(SETTINGS_KEY)).tool, 'fill');
});

test('favorites, recent colours and recent templates', () => {
  assert.deepEqual(loadFavorites(), []);
  saveFavorites(['dog', 'cat', 'dog', 42, '']);
  assert.deepEqual(loadFavorites(), ['dog', 'cat']);
  assert.deepEqual(toggleFavorite('moon'), ['dog', 'cat', 'moon']);
  assert.deepEqual(toggleFavorite('cat'), ['dog', 'moon']);
  assert.deepEqual(JSON.parse(localStorage.getItem(FAVORITES_KEY)), ['dog', 'moon']);

  const settings = loadSettings();
  rememberColor(settings, '#00d4ff');
  rememberColor(settings, '#ffb703');
  rememberColor(settings, '#00d4ff');
  assert.equal(settings.color, '#00d4ff');
  assert.deepEqual(settings.recentColors, ['#00d4ff', '#ffb703']);

  for (let i = 0; i < 10; i++) rememberTemplate(settings, 't' + i);
  assert.equal(settings.recentTemplates.length, RECENT_TEMPLATES_MAX);
  assert.equal(settings.recentTemplates[0], 't9');
  assert.equal(settings.template, 't9');
});

test('broken storage payloads fall back safely', () => {
  localStorage.setItem(SETTINGS_KEY, '{broken');
  localStorage.setItem(FAVORITES_KEY, '{"not":"an array"}');
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS);
  assert.deepEqual(loadFavorites(), []);
});
