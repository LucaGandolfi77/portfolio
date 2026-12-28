import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const read = (rel) => readFileSync(resolve(ROOT, rel), 'utf8');

test('index.html follows portfolio accessibility and PWA conventions', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="en"/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.ok(!/user-scalable=no|maximum-scale=1/i.test(html), 'zoom must not be blocked');
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/audio-neural-analysis\/">/);
  assert.match(html, /<meta name="description" content="[^"]{60,}">/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, 'exactly one h1');
  assert.match(html, /<h1>Audio Neural<\/h1>/);
  assert.match(html, /<link rel="icon" href="\.\/icons\/icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.ok(!/top_buttons\.js/.test(html), 'legacy top buttons removed');
  assert.ok(!/fonts\.googleapis|fonts\.gstatic/i.test(html), 'no remote fonts');
  const withoutCanonical = html.replace(/<link rel="canonical"[^>]*>/i, '');
  assert.ok(!/https?:\/\//i.test(withoutCanonical), 'no remote runtime assets in HTML');
  assert.match(html, /navigator\.serviceWorker\.register\('\.\/sw\.js'/);
  assert.ok(!/<button(?![^>]*\btype=)/i.test(html), 'every button declares a type');
  for (const img of html.match(/<img\b[^>]*>/g) || []) {
    assert.match(img, /\balt="/, 'every image has alt text');
  }
  for (const id of ['scene3d', 'spectrum', 'network-canvas', 'feature-bars', 'fileAudio', 'info-modal', 'view-welcome', 'view-app']) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
});

test('manifest declares local Blender icons and PWA metadata', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.background_color, '#05071a');
  assert.ok(manifest.description.length >= 60);
  assert.ok(manifest.categories.includes('music'));
  const purposes = new Set();
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('./icons/'), `${icon.src} must be local`);
    assert.ok(existsSync(resolve(ROOT, icon.src)), `missing icon ${icon.src}`);
    purposes.add(icon.purpose || 'any');
  }
  assert.ok(purposes.has('any'));
  assert.ok(purposes.has('maskable'));
});

test('service worker is versioned and precaches the shell, worker, GLB, Three.js and genre art', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'audio-neural-analysis');
  assert.equal(version.version, '0.2.0');
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "audio-neural-analysis";/);
  assert.match(sw, /const __VERSIONED_APP_VERSION = "0\.2\.0";/);
  assert.match(sw, /const __VERSIONED_BUILD_ID = "__BUILD_ID__";/);
  assert.ok(sw.includes('__VERSIONED_CACHE_NAME'));
  assert.ok(!sw.includes('${__BUILD_ID__}'), 'no undefined build id');
  assert.equal((sw.match(/addEventListener\(\s*['"]activate['"]/g) || []).length, 1);
  assert.ok(sw.includes('__VERSIONED_LEGACY_PREFIXES.some'));
  assert.ok(!/https?:\/\//i.test(sw), 'service worker only precaches local assets');

  const block = sw.slice(sw.indexOf('const ASSETS = ['), sw.indexOf('];', sw.indexOf('const ASSETS = [')));
  const assets = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const needed of [
    './index.html', './styles.css', './manifest.webmanifest',
    './js/config.js', './js/i18n.js', './js/features.js', './js/neural.js', './js/neural.worker.js',
    './js/audio.js', './js/visualizer.js', './js/scene3d.js', './js/main.js',
    './models/neural-core.glb',
    './examples/genre-rock.png', './examples/genre-classical.png',
    './examples/genre-jazz.png', './examples/genre-electronic.png',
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

test('stylesheet implements the liquid glass system with fallbacks', () => {
  const css = read('styles.css');
  assert.match(css, /\.glass\s*\{/);
  assert.match(css, /--glass-bg:/);
  assert.match(css, /--glass-strong:/);
  assert.match(css, /backdrop-filter:\s*blur\(/);
  assert.match(css, /-webkit-backdrop-filter:\s*blur\(/);
  assert.match(css, /@supports not \(\(backdrop-filter:/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /min-height:\s*44px/);
  for (const file of ['js/audio.js', 'js/features.js', 'js/neural.js', 'js/neural.worker.js', 'js/scene3d.js', 'js/visualizer.js', 'js/main.js']) {
    assert.ok(!/https?:\/\/(?:cdn|unpkg|cdnjs|fonts\.)/i.test(read(file)), `${file} has no CDN dependencies`);
  }
  const main = read('js/main.js');
  assert.match(main, /__audioNeural/);
  assert.match(main, /neural\.worker\.js/);
  const audio = read('js/audio.js');
  assert.match(audio, /DEMO_SYNTH/);
});
