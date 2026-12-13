import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAll, TOTAL_BYTES, check } from '../scripts/check-models.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');

test('models are within budget and carry every node the game looks for', () => {
  let total = 0;
  for (const r of checkAll()) { assert.deepEqual(r.errs, [], r.name); total += r.size; }
  assert.ok(total <= TOTAL_BYTES, 'total ' + total);
  assert.ok(check('bird.glb').tris < 3200 && check('props.glb').tris < 6500);
});

test('every file the service worker precaches exists', () => {
  const sw = read('sw.js'), list = sw.slice(sw.indexOf('const ASSETS = ['), sw.indexOf('];', sw.indexOf('const ASSETS = [')));
  const files = [...list.matchAll(/"(\.[^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length > 20);
  for (const f of files) { if (f === './') continue; assert.ok(existsSync(resolve(ROOT, f)), 'missing ' + f); }
});

test('every JS module under js/ is precached, so the game starts offline', () => {
  const sw = read('sw.js');
  const listJs = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? listJs(dir + '/' + f.name) : f.name.endsWith('.js') ? ['./' + dir + '/' + f.name] : []));
  const mods = listJs('js'); assert.ok(mods.length >= 14);
  for (const f of mods) assert.ok(sw.includes(`"${f}"`), 'not precached: ' + f);
});

test('the page is accessible and installable: zoom allowed, lang, canonical, manifest icons exist, no CDN for the engine', () => {
  const html = read('index.html');
  assert.ok(!/user-scalable\s*=\s*no|maximum-scale/i.test(html), 'zoom must not be blocked');
  assert.ok(/<html lang="it">/.test(html)); assert.ok(/rel="canonical"/.test(html)); assert.ok(/serviceWorker/.test(html));
  assert.ok(!/mobile-web-app-capable[^>]*>\s*<meta name="mobile-web-app-capable/.test(html), 'no duplicate meta');
  assert.ok(!/cdn\.jsdelivr\.net\/npm\/three/.test(html + read('js/three.js')), 'three.js is vendored');
  assert.ok(!/importmap/.test(html));
  const man = JSON.parse(read('manifest.json'));
  for (const i of man.icons) assert.ok(existsSync(join(ROOT, i.src)), i.src);
  assert.ok(man.icons.some((i) => i.purpose === 'maskable') && man.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
  const vendored = resolve(ROOT, '../../games/_vendor/three.module.js'); assert.ok(existsSync(vendored), 'shared three.js present');
});

test('service worker keeps the repo versioning block and only deletes its own caches', () => {
  const sw = read('sw.js');
  assert.ok(/__BUILD_ID__/.test(sw) && /versioning:start/.test(sw) && /versioning:cleanup/.test(sw));
  assert.ok(/__VERSIONED_APP_ID = "vola"/.test(sw));
  const ver = JSON.parse(read('version.json')); assert.ok(sw.includes(`__VERSIONED_APP_VERSION = "${ver.version}"`), 'sw version matches version.json');
});

test('the style sheet respects reduced motion and safe areas', () => {
  const css = read('style.css');
  assert.ok(/prefers-reduced-motion/.test(css)); assert.ok(/safe-area-inset-top/.test(css) && /safe-area-inset-bottom/.test(css));
  assert.ok(/:focus-visible/.test(css));
});
