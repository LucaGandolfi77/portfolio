import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const read = (rel) => readFileSync(resolve(ROOT, rel), 'utf8');

test('index.html follows portfolio and accessibility conventions', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="en"/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1\.0, viewport-fit=cover">/);
  assert.ok(!/user-scalable=no|maximum-scale=1/i.test(html), 'zoom must not be blocked');
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/gba-emulator\/">/);
  assert.match(html, /<meta name="description" content="[^"]{60,}">/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<title>GBA Arcade<\/title>/);
  assert.match(html, /<link rel="icon" href="\.\/icons\/icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.ok(!/top_buttons\.js/.test(html), 'legacy top buttons script is gone');
  assert.ok(!/fonts\.googleapis|fonts\.gstatic/i.test(html), 'no remote font dependency');
  assert.match(html, /navigator\.serviceWorker\.register\('\.\/sw\.js'/);
  assert.match(html, /<div class="ambient"/);
  assert.match(html, /class="hero glass"/);
});

test('manifest uses local liquid-glass icons and complete PWA metadata', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'GBA Arcade — Liquid Glass');
  assert.equal(manifest.lang, 'en');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.background_color, '#060818');
  assert.equal(manifest.theme_color, '#060818');
  assert.ok(manifest.description.length >= 60);
  assert.ok(Array.isArray(manifest.categories) && manifest.categories.includes('games'));

  const purposes = new Set();
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('./icons/'), `${icon.src} must be a project-local icon`);
    assert.ok(existsSync(resolve(ROOT, icon.src)), `missing icon ${icon.src}`);
    purposes.add(icon.purpose || 'any');
    if (icon.type === 'image/svg+xml') assert.match(read(icon.src), /<svg\b/);
  }
  assert.ok(purposes.has('any'));
  assert.ok(purposes.has('maskable'));
  for (const file of ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png']) {
    assert.ok(existsSync(resolve(ROOT, file)), `missing ${file}`);
  }
});

test('service worker is versioned, scoped and precaches the real app shell', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'gba-emulator');
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "gba-emulator";/);
  assert.match(sw, new RegExp(`const __VERSIONED_APP_VERSION = "${version.version.replace(/\./g, '\\.')}";`));
  assert.match(sw, /const __VERSIONED_BUILD_ID = "__BUILD_ID__";/);
  assert.ok(sw.includes('__VERSIONED_CACHE_NAME'));
  assert.ok(!sw.includes('${__BUILD_ID__}'), 'cache name uses the versioned build id');
  assert.equal((sw.match(/addEventListener\(\s*['"]activate['"]/g) || []).length, 1, 'one scoped activate handler');
  assert.ok(sw.includes('__VERSIONED_LEGACY_PREFIXES.some'), 'cleanup is scoped to this app only');
  assert.ok(!/top_buttons\.js/.test(sw), 'stale legacy precache entry removed');
  assert.ok(!/https?:\/\//i.test(sw), 'service worker only precaches local assets');
  assert.match(sw, /url\.origin !== self\.location\.origin/, 'CDN requests are left to the network');

  const block = sw.slice(sw.indexOf('const ASSETS = ['), sw.indexOf('];', sw.indexOf('const ASSETS = [')));
  const assets = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const needed of [
    './index.html', './manifest.webmanifest', './css/app.css', './js/glass.js', './js/app.js',
    './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
    './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
  ]) {
    assert.ok(assets.includes(needed), `SW precaches ${needed}`);
  }
  for (const entry of assets) {
    if (entry === './') continue;
    assert.ok(existsSync(resolve(ROOT, entry)), `SW asset missing: ${entry}`);
  }
});

test('liquid glass stylesheet has blur, borders, fallback, reduced motion and touch targets', () => {
  const css = read('css/app.css');
  assert.match(css, /--glass-bg:/);
  assert.match(css, /--glass-border:/);
  assert.match(css, /backdrop-filter:\s*blur\(/);
  assert.match(css, /-webkit-backdrop-filter:\s*blur\(/);
  assert.match(css, /@supports not \(\(backdrop-filter:/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /html\[data-theme="opal"\]/);
  assert.match(css, /\.hero\.glass|\.glass\.hero/);
  assert.match(css, /min-height:\s*44px/);
});
