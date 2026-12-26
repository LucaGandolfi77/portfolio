import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(resolve(root, 'sw.js'), 'utf8');
const assets = [...sw.slice(sw.indexOf('const ASSETS'), sw.indexOf('];', sw.indexOf('const ASSETS'))).matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('every cached asset exists on disk', () => { for (const a of assets) if (a !== './') assert.ok(existsSync(resolve(root, a)), a); });
test('every js module, model, texture and icon is in the offline cache (the game works offline end to end)', () => {
  for (const [dir, ext] of [['js', '.js'], ['models', '.glb'], ['icons', '.png'], ['textures', '.webp']]) for (const f of readdirSync(resolve(root, dir)).filter((x) => x.endsWith(ext))) assert.ok(assets.includes(`./${dir}/${f}`), `${dir}/${f} missing from sw.js ASSETS`);
});
test('every static import of the game modules resolves to a cached file', () => {
  for (const f of readdirSync(resolve(root, 'js')).filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(resolve(root, 'js', f), 'utf8');
    for (const m of src.matchAll(/from '(\.[^']+)'/g)) { const p = resolve(root, 'js', m[1]); const rel = './' + p.slice(root.length + 1); assert.ok(assets.includes(rel) || assets.includes(rel.replace(/^\.\/\.\.\//, '../')) || assets.includes('../' + p.slice(resolve(root, '..').length + 1)), `${f} imports ${m[1]} which is not cached`); }
  }
});
test('the manifest is installable and works in both orientations', () => {
  const m = JSON.parse(readFileSync(resolve(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.orientation, 'any'); assert.ok(m.start_url && m.scope && m.name);
  for (const i of m.icons) assert.ok(existsSync(resolve(root, i.src)), i.src);
  assert.ok(m.icons.some((i) => i.sizes === '512x512') && m.icons.some((i) => i.purpose === 'maskable'));
});
test('the "not affiliated" notice is on the title screen in both languages', async () => {
  const { STRINGS } = await import('../js/strings.js');
  assert.match(STRINGS.en.notice, /not affiliated/i); assert.match(STRINGS.it.notice, /non affiliato/i);
  assert.match(readFileSync(resolve(root, 'index.html'), 'utf8'), /data-i18n="notice"/);
});

test('the version in the address of models and pictures is the version of the game, and a new worker waits for the old page to close', () => {
  const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.equal(read('js/world.js').match(/export const ART = '([^']+)'/)[1], JSON.parse(read('version.json')).version);
  assert.doesNotMatch(read('sw.js'), /self\.skipWaiting\(/); assert.match(read('sw.js'), /ignoreSearch: true/);
});
