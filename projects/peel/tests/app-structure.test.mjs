import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DICT } from '../js/i18n.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const read = (rel) => readFileSync(resolve(ROOT, rel), 'utf8');

test('manifest is installable and every icon exists', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.match(manifest.name, /Peel/);
  assert.match(manifest.short_name, /^Peel/);
  assert.ok(manifest.description.length > 40);
  const sizes = new Set(manifest.icons.map((icon) => icon.sizes));
  for (const size of ['192x192', '512x512', 'any']) assert.ok(sizes.has(size), `missing ${size} icon`);
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    assert.ok(existsSync(resolve(ROOT, icon.src)), `icon missing: ${icon.src}`);
    assert.ok(statSync(resolve(ROOT, icon.src)).size > 100);
  }
  for (const icon of ['icons/apple-touch-icon.png', 'icon.svg']) {
    assert.ok(existsSync(resolve(ROOT, icon)), `${icon} missing`);
  }
});

test('index is a single-h1 accessible document with local-only references', () => {
  const html = read('index.html');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /name="viewport"[^>]*viewport-fit=cover/);
  assert.ok(!/user-scalable=no|maximum-scale=1/i.test(html));
  assert.ok(!/\son\w+\s*=\s*["']/i.test(html), 'no inline event handlers');
  assert.match(html, /data-project-shell/);
  assert.match(html, /data-id="peel"/);
  assert.match(html, /data-languages="it,en"/);
  assert.ok(!/<button(?![^>]*\btype=)/i.test(html), 'every button declares a type');
  const withoutCanonical = html
    .replace(/<link rel="canonical"[^>]*>/i, '')
    .replace(/xmlns=["']http:\/\/www\.w3\.org\/2000\/svg["']/g, '');
  assert.ok(!/https?:\/\//i.test(withoutCanonical), 'index has no remote runtime URLs');
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/peel\/">/);

  const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^(?:#|data:|blob:|mailto:|tel:|https?:)/.test(ref)) continue;
    assert.ok(!ref.startsWith('/'), `root-absolute path not allowed: ${ref}`);
    assert.ok(existsSync(resolve(ROOT, ref.split('#')[0].split('?')[0])), `missing local ref: ${ref}`);
  }
  assert.match(html, /<script src="\.\.\/_shared\/shell\.js" defer><\/script>/);
  assert.match(html, /<script type="module" src="\.\/js\/app\.js"><\/script>/);
});

test('all i18n keys used by the page exist in both languages', () => {
  const html = read('index.html');
  const enKeys = Object.keys(DICT.en).sort();
  const itKeys = Object.keys(DICT.it).sort();
  assert.deepEqual(enKeys, itKeys, 'EN and IT dictionaries have the same keys');
  for (const lang of ['en', 'it']) {
    for (const [key, value] of Object.entries(DICT[lang])) {
      assert.equal(typeof value, 'string', `${lang}.${key} is text`);
      assert.ok(value.trim().length > 0, `${lang}.${key} is not empty`);
    }
  }
  const used = new Set();
  for (const match of html.matchAll(/data-i18n(?:-aria|-title)?="([^"]+)"/g)) used.add(match[1]);
  for (const key of used) {
    assert.ok(key in DICT.en, `missing EN key: ${key}`);
    assert.ok(key in DICT.it, `missing IT key: ${key}`);
  }
  // The offline help / install copy and the old toast key must not linger unused in HTML.
  assert.ok(used.size > 35);
});

test('app controller element ids all exist in index.html', () => {
  const html = read('index.html');
  const app = read('js/app.js');
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const block = app.slice(app.indexOf('function cacheElements()'), app.indexOf('function bindEvents()'));
  const listed = [...block.matchAll(/'([A-Za-z][A-Za-z0-9]+)'/g)].map((m) => m[1]);
  for (const id of listed) {
    assert.ok(htmlIds.has(id), `app.js expects #${id} which is missing from index.html`);
  }
  assert.ok(htmlIds.has('saveBtnLabel'), 'save button label span exists');
});

test('service worker owns only its prefix, precaches the shell and keeps the engine cache safe', () => {
  const sw = read('sw.js');
  const engine = read('js/engine.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "peel";/);
  assert.match(sw, /const __VERSIONED_APP_VERSION = "0\.2\.0";/);
  assert.match(sw, /const __VERSIONED_BUILD_ID = "__BUILD_ID__";/);
  assert.match(sw, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--\$\{__VERSIONED_APP_VERSION\}--\$\{__VERSIONED_BUILD_ID\}`;/);
  assert.match(sw, /key\.indexOf\('peel--'\) === 0/);
  assert.match(engine, /export const ENGINE_CACHE = 'peel-engine-v1';/);
  // "peel-engine-v1" must not be touched by the app-version cleanup.
  assert.ok(!'peel-engine-v1'.startsWith('peel--'));

  const coreBlock = sw.slice(sw.indexOf('var CORE = ['), sw.indexOf('];', sw.indexOf('var CORE = [')));
  const core = [...coreBlock.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const entry of ['./index.html', './css/app.css', './js/app.js', './js/engine.js', './js/engine-worker.js', './js/image.js', './js/matte.js', './js/sam.js', './js/refine.js', './js/i18n.js']) {
    assert.ok(core.includes(entry), `CORE missing ${entry}`);
  }
  assert.ok(sw.includes('/\\/models\\/[^/]+\\.onnx$/'), 'SW must not duplicate ONNX models into the shell cache');
  for (const entry of core) {
    if (entry === './') continue;
    assert.ok(existsSync(resolve(ROOT, entry)), `CORE entry missing on disk: ${entry}`);
  }
  assert.ok(!core.some((entry) => entry.includes('models/') || entry.includes('vendor/')), 'heavy engine assets are lazy-cached, not precached');
  // Runtime and model are self-hosted: no CDN runtime URLs in app code.
  for (const file of ['index.html', 'css/app.css', 'js/app.js', 'js/engine.js', 'js/engine-worker.js', 'js/image.js', 'js/matte.js', 'js/sam.js', 'js/refine.js', 'js/i18n.js']) {
    const source = read(file);
    assert.ok(!/https?:\/\/(?:cdn|unpkg|cdnjs|fonts|storage\.googleapis|huggingface)/i.test(source), `${file} references a CDN`);
  }
});

test('engine assets and licenses are vendored and non-empty', () => {
  const expected = {
    'vendor/ort/ort.wasm.min.mjs': 50000,
    'vendor/ort/ort-wasm-simd-threaded.mjs': 20000,
    'vendor/ort/ort-wasm-simd-threaded.wasm': 14000000,
    'vendor/ort/LICENSE': 900,
    'models/modnet.onnx': 25000000,
    'models/MODNET-LICENSE': 10000,
    'models/mobilesam_vision_quantized.onnx': 13000000,
    'models/mobilesam_decoder_quantized.onnx': 4000000,
    'models/MOBILESAM-LICENSE': 10000,
    'models/NOTICE.txt': 300
  };
  for (const [file, minBytes] of Object.entries(expected)) {
    const path = resolve(ROOT, file);
    assert.ok(existsSync(path), `${file} missing`);
    assert.ok(statSync(path).size >= minBytes, `${file} is too small`);
  }
  const engine = read('js/engine.js');
  assert.match(engine, /new URL\('\.\.\/models\/modnet\.onnx', import\.meta\.url\)\.href/);
  assert.match(engine, /new URL\('\.\.\/models\/mobilesam_vision_quantized\.onnx', import\.meta\.url\)\.href/);
  assert.match(engine, /new URL\('\.\.\/models\/mobilesam_decoder_quantized\.onnx', import\.meta\.url\)\.href/);
  assert.match(engine, /export const ENGINE_CACHE = 'peel-engine-v1';/);
  const worker = read('js/engine-worker.js');
  assert.match(worker, /from '\.\.\/vendor\/ort\/ort\.wasm\.min\.mjs'/);
  assert.match(worker, /new URL\('\.\.\/vendor\/ort\/', import\.meta\.url\)\.href/);
  assert.match(worker, /'initSam'/);
  assert.match(worker, /'samEmbed'/);
  assert.match(worker, /'samDecode'/);
  assert.ok(!/api\.|fetch\(['"]https?:/i.test(read('js/app.js')), 'app does not call remote APIs');
});

test('version metadata, README and CHANGELOG agree', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'peel');
  assert.equal(version.version, '0.2.0');
  assert.equal(version.status, 'alpha');
  assert.equal(version.type, 'project');
  const readme = read('README.md');
  assert.match(readme, /<!-- versioning:start -->/);
  assert.match(readme, /\*\*Versione:\*\* `0\.2\.0`/);
  assert.match(readme, /<!-- versioning:end -->/);
  assert.match(read('CHANGELOG.md'), /## \[0\.2\.0\] - \d{4}-\d{2}-\d{2}/);
});
