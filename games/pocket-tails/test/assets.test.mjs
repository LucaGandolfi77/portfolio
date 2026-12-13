import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const assets = [...sw.matchAll(/'(\.{1,2}\/[^']*|\.\/)'/g)].map((m) => m[1]);

test('every precached file exists', () => {
  for (const a of assets) assert.ok(a === './' || existsSync(resolve(root, a)), 'missing ' + a);
});
test('every js module of the game is precached', () => {
  for (const f of readdirSync(join(root, 'js'))) assert.ok(assets.includes('./js/' + f), f + ' is not in sw.js');
});
test('every static import resolves and is precached', () => {
  for (const f of readdirSync(join(root, 'js'))) {
    const src = readFileSync(join(root, 'js', f), 'utf8');
    for (const m of src.matchAll(/from '(\.[^']+)'/g)) {
      const target = resolve(root, 'js', m[1]); assert.ok(existsSync(target), `${f} imports missing ${m[1]}`);
      const rel = (m[1].startsWith('./') ? './js/' + m[1].slice(2) : m[1].replace('../../', '../')); assert.ok(assets.includes(rel), `${f}: ${m[1]} (${rel}) is not precached`);
    }
  }
});
test('every model file is precached when present', () => {
  const dir = join(root, 'models'); if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) if (f.endsWith('.glb')) assert.ok(assets.includes('./models/' + f), f + ' is not in sw.js');
});
test('sw has the versioning block and a scoped cache prefix', () => {
  assert.match(sw, /__BUILD_ID__/); assert.match(sw, /versioning:start/); assert.match(sw, /PREFIX = 'pocket-tails-'/);
});
test('manifest is a portrait standalone PWA with apple touch icon', () => {
  const m = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone'); assert.equal(m.orientation, 'portrait');
  for (const i of m.icons) assert.ok(existsSync(join(root, i.src)));
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /viewport-fit=cover/); assert.doesNotMatch(html, /user-scalable\s*=\s*no/); assert.match(html, /apple-mobile-web-app-capable/); assert.match(html, /apple-touch-icon/);
});
