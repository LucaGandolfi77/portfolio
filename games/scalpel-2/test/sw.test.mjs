/* The service worker installs everything or nothing: its list must match the shipped files. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shipped } from '../scripts/sw-list.mjs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
test('offline list matches the shipped files', () => {
  const list = [...read('sw.js').match(/\/\/ list:start([\s\S]*?)\/\/ list:end/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual([...list].sort(), [...shipped()].sort(), 'run: node scripts/sw-list.mjs');
});
test('page zoom is not blocked, and nothing is loaded from other sites', () => {
  const html = read('index.html'); assert.doesNotMatch(html, /user-scalable|maximum-scale/); assert.doesNotMatch(html, /https?:\/\//);
});
