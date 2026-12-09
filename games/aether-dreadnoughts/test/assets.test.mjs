import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { check } from '../scripts/budgets.mjs';

const dir = new URL('../', import.meta.url);
const read = f => fs.readFileSync(new URL(f, dir), 'utf8');

test('glb models are within budget and carry the hardpoint nodes', () => {
  const { problems } = check(new URL('assets/models/', dir));
  assert.deepEqual(problems, []);
});

test('service worker precaches only files that exist, with a versioned scoped cache', () => {
  const sw = read('sw.js');
  assert.match(sw, /__BUILD_ID__/); assert.match(sw, /__VERSIONED_APP_ID = "aether-dreadnoughts"/);
  const list = [...sw.matchAll(/'(\.\/[^']*)'/g)].map(m => m[1]).filter(p => p !== './');
  assert.ok(list.length > 30);
  for (const p of list) assert.ok(fs.existsSync(new URL(p, dir)), `missing ${p}`);
  assert.ok(list.some(p => p.endsWith('.glb')) && list.includes('./vendor/three.js'));
  assert.ok(!/https?:\/\//.test(sw.replace(/\/\/.*$/gm, '')), 'no external hosts');
});

test('every src module is listed in the service worker', () => {
  const sw = read('sw.js');
  const walk = d => fs.readdirSync(new URL(d, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}${e.name}/`) : e.name.endsWith('.js') ? [`./${d}${e.name}`] : []);
  for (const f of walk('src/')) assert.ok(sw.includes(`'${f}'`), `${f} not precached`);
});

test('html is mobile-friendly and uses relative paths', () => {
  const html = read('index.html');
  assert.ok(!/user-scalable\s*=\s*no/.test(html));
  assert.ok(!/(src|href)="\//.test(html));
  const m = JSON.parse(read('manifest.webmanifest')); assert.equal(m.start_url, './index.html'); assert.equal(m.scope, './');
});
