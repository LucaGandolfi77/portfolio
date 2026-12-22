import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const walk = (d, ext) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(ext)).map((f) => `./${d}/${f}`);

test('every script, case, model, portrait and the key art are precached for offline play', () => {
  const need = [...walk('js', '.js'), ...walk('js/cases', '.js'), ...walk('models', '.glb'), ...walk('art/portraits', '.webp'), './art/title.webp', './styles.css', './index.html'];
  assert.deepEqual(need.filter((f) => !sw.includes(`'${f}'`)), []);
});
test('every precached path exists', () => {
  const listed = [...sw.matchAll(/'(\.\.?\/[^']+\.[a-z]+)'/g)].map((m) => m[1]);
  assert.ok(listed.length > 40);
  assert.deepEqual(listed.filter((f) => !fs.existsSync(path.join(root, f))), []);
});
test('the old 2D-era libraries are gone from the cache list', () => {
  assert.ok(!/gsap|pixi/.test(sw));
});
