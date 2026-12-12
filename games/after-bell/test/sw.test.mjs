import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const walk = (d, ext) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(ext)).map((f) => `./${d}/${f}`);
test('every script, model and portrait is precached for offline play', () => {
  const need = [...walk('js', '.js'), ...walk('js/data', '.js'), ...walk('models', '.glb'), ...walk('art/portraits', '.png')].filter((f) => !f.endsWith('devtools.js'));
  const missing = need.filter((f) => !sw.includes(`'${f}'`));
  assert.deepEqual(missing, []);
});
test('every precached path exists', () => {
  const listed = [...sw.matchAll(/'(\.\/[^']+)'/g)].map((m) => m[1]).filter((f) => /\.(js|glb|png|css|html|webmanifest)$/.test(f));
  assert.deepEqual(listed.filter((f) => !fs.existsSync(path.join(root, f))), []);
});
