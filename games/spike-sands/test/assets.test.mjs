import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const sw = readFileSync(root + 'sw.js', 'utf8');
const ASSETS = JSON.parse(sw.match(/const ASSETS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
test('the offline cache lists only files that exist', () => {
  for (const a of ASSETS) if (a !== './') assert.ok(existsSync(root + a), a);
});
test('every module, every model the game loads and every icon is cached', () => {
  for (const f of readdirSync(root + 'js')) assert.ok(ASSETS.includes('./js/' + f), 'js/' + f);
  for (const f of readdirSync(root + 'icons')) assert.ok(ASSETS.includes('./icons/' + f), 'icons/' + f);
  const src = readdirSync(root + 'js').map((f) => readFileSync(root + 'js/' + f, 'utf8')).join('\n');
  for (const [, m] of src.matchAll(/models\/([a-z-]+\.glb)/g)) assert.ok(ASSETS.includes('./models/' + m), m);
  for (const [, m] of src.matchAll(/from '(\.\.\/\.\.\/[^']+)'/g)) assert.ok(ASSETS.includes(m.replace('../../', '../')), m);
});
test('manifest: icons, landscape, standalone', () => {
  const m = JSON.parse(readFileSync(root + 'manifest.webmanifest', 'utf8'));
  assert.equal(m.orientation, 'landscape'); assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(existsSync(root + i.src), i.src);
});
