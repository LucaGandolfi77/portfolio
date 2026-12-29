import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const read = (rel) => readFileSync(resolve(ROOT, rel), 'utf8');

test('index.html follows portfolio, accessibility and PWA conventions', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="it"/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.ok(!/user-scalable=no|maximum-scale=1/i.test(html), 'zoom must not be blocked');
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/tramonto\/">/);
  assert.match(html, /<meta name="description" content="[^"]{60,}">/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, 'exactly one h1');
  assert.match(html, /<link rel="icon" href="\.\/icons\/icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.ok(!/top_buttons\.js/.test(html), 'legacy top buttons removed');
  assert.ok(!/fonts\.googleapis|fonts\.gstatic|cdn\./i.test(html), 'no remote runtime assets in HTML');
  assert.match(html, /navigator\.serviceWorker\.register\('\.\/sw\.js'/, 'service worker registered');
  assert.match(html, /<section id="view-compass"/);
  assert.match(html, /<canvas id="scene3d"/);
  assert.match(html, /id="time-travel"/);
  assert.match(html, /id="time-reset"/);
  assert.ok(!/<button(?![^>]*\btype=)/i.test(html), 'every button declares a type');
});

test('manifest declares local icons and complete PWA metadata', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.lang, 'it');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.background_color, '#05071a');
  assert.ok(manifest.description.length >= 60);
  assert.ok(manifest.categories.includes('utilities'));
  const purposes = new Set();
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('./icons/'), `${icon.src} must be local`);
    assert.ok(existsSync(resolve(ROOT, icon.src)), `missing icon ${icon.src}`);
    purposes.add(icon.purpose || 'any');
  }
  assert.ok(purposes.has('any'));
  assert.ok(purposes.has('maskable'));
  for (const file of [
    'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
    'icons/icon-maskable.png', 'icons/apple-touch-icon.png'
  ]) {
    assert.ok(existsSync(resolve(ROOT, file)), `missing ${file}`);
  }
});

test('service worker precaches the shell, Blender GLB, Three.js and local icons', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'tramonto');
  assert.equal(version.version, '0.3.0');
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "tramonto";/);
  assert.match(sw, /const __VERSIONED_APP_VERSION = "0\.3\.0";/);
  assert.match(sw, /const __VERSIONED_BUILD_ID = "__BUILD_ID__";/);
  assert.ok(sw.includes('__VERSIONED_CACHE_NAME'));
  assert.ok(!sw.includes('${__BUILD_ID__}'), 'no undefined build id reference');
  assert.equal((sw.match(/addEventListener\(\s*['"]activate['"]/g) || []).length, 1);
  assert.ok(sw.includes('__VERSIONED_LEGACY_PREFIXES.some'));
  assert.ok(!/top_buttons\.js/.test(sw), 'legacy precache entry removed');
  assert.ok(!/i18n\/(en|it)\.json/.test(sw), 'unused site i18n files removed from precache');
  assert.ok(!/https?:\/\//i.test(sw), 'service worker only precaches local assets');

  const block = sw.slice(sw.indexOf('const ASSETS = ['), sw.indexOf('];', sw.indexOf('const ASSETS = [')));
  const assets = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const needed of [
    './index.html', './styles.css', './manifest.webmanifest',
    './js/config.js', './js/i18n.js', './js/sun.js', './js/compass.js', './js/camera.js',
    './js/tracker.js', './js/render.js', './js/scene3d.js', './js/main.js',
    './models/tramonto.glb',
    './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
    './icons/icon-maskable.png', './icons/apple-touch-icon.png',
    '../../games/_vendor/three.module.js',
    '../../games/_vendor/three-addons/GLTFLoader.js',
    '../../games/_vendor/three-addons/BufferGeometryUtils.js'
  ]) {
    assert.ok(assets.includes(needed), `SW precaches ${needed}`);
  }
  for (const entry of assets) {
    if (entry === './') continue;
    assert.ok(existsSync(resolve(ROOT, entry)), `SW asset missing: ${entry}`);
  }
});

test('styles implement liquid glass tokens and fallbacks', () => {
  const css = read('styles.css');
  assert.match(css, /--glass-bg:/);
  assert.match(css, /--glass-strong:/);
  assert.match(css, /backdrop-filter:\s*blur\(/);
  assert.match(css, /-webkit-backdrop-filter:\s*blur\(/);
  assert.match(css, /@supports not \(\(backdrop-filter:/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  for (const phase of ['day', 'golden', 'blue', 'night']) {
    assert.ok(css.includes(`data-phase="${phase}"`), `phase theme ${phase}`);
  }
  assert.match(css, /min-height:\s*44px/);
  const main = read('js/main.js');
  assert.match(main, /__tramonto/);
  const camera = read('js/camera.js');
  assert.match(camera, /pf\.tramonto\.obstacles/);
  assert.match(camera, /sunset_obstacles/);
});
