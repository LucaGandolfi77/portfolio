import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADVANCED_KEY, DEFAULT_ADVANCED, addHistoryItem, exportHistory, importHistory,
  loadAdvancedSettings, loadHistory, saveAdvancedSettings, togglePinHistoryItem
} from '../js/storage.js';

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(String(k), String(v)); }
  removeItem(k) { this.map.delete(k); }
  clear() { this.map.clear(); }
}
globalThis.localStorage = new MemoryStorage();
beforeEach(() => localStorage.clear());

test('advanced settings normalize defaults and invalid values', () => {
  assert.deepEqual(loadAdvancedSettings(), DEFAULT_ADVANCED);
  saveAdvancedSettings({ preset: 'document', binarize: true, sharpen: true, invert: true, autoCrop: true, deskew: true, psm: '7', boxes: false, autoCapture: true });
  assert.deepEqual(loadAdvancedSettings(), {
    preset: 'document', binarize: true, sharpen: true, invert: true,
    autoCrop: true, deskew: true, psm: '7', boxes: false, autoCapture: true
  });
  saveAdvancedSettings({ preset: 'nope', psm: '99' });
  assert.equal(loadAdvancedSettings().preset, 'none');
  assert.equal(loadAdvancedSettings().psm, 'auto');
  assert.equal(JSON.parse(localStorage.getItem(ADVANCED_KEY)).boxes, true);
});

test('history pin, export and import merge without duplicates', () => {
  addHistoryItem({ text: 'Primo testo', language: 'ita', confidence: 90 });
  addHistoryItem({ text: 'Secondo testo', language: 'eng', confidence: 70 });
  const items = loadHistory();
  assert.equal(items.every((i) => i.pinned === false), true);
  const pinned = togglePinHistoryItem(items[1].id);
  assert.equal(pinned.find((i) => i.id === items[1].id).pinned, true);
  const backup = exportHistory();
  const parsed = JSON.parse(backup);
  assert.equal(parsed.items.length, 2);
  localStorage.clear();
  const restored = importHistory(backup);
  assert.equal(restored.ok, true);
  assert.equal(restored.items.length, 2);
  addHistoryItem({ text: 'Terzo testo', language: 'eng', confidence: 80 });
  const merged = importHistory(backup);
  assert.equal(merged.ok, true);
  assert.equal(loadHistory().length, 3);
  assert.equal(importHistory('{bad').ok, false);
  assert.equal(importHistory('{"foo":1}').ok, false);
});
