import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const ROOT = path.resolve(DIR, '..', '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');

function pngSize(file) {
  const buf = fs.readFileSync(file);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('manifest is local, installable and lists existing icons', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.short_name, 'Visual Novels');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.id, './');
  assert.ok(manifest.icons.length >= 4);
  for (const icon of manifest.icons) {
    assert.ok(!/^https?:/.test(icon.src), 'remote icon: ' + icon.src);
    assert.ok(fs.existsSync(path.join(DIR, icon.src)), 'missing icon: ' + icon.src);
  }
  assert.deepEqual(pngSize(path.join(DIR, 'icons', 'icon-192.png')), { width: 192, height: 192 });
  assert.deepEqual(pngSize(path.join(DIR, 'icons', 'icon-512.png')), { width: 512, height: 512 });
  assert.deepEqual(pngSize(path.join(DIR, 'icons', 'apple-touch-icon.png')), { width: 180, height: 180 });
  assert.deepEqual(pngSize(path.join(DIR, 'icons', 'og-image.png')), { width: 1200, height: 630 });
});

test('service worker is versioned, scoped and precaches the complete local app', () => {
  const version = JSON.parse(read('version.json'));
  const sw = read('sw.js');
  assert.equal(version.id, 'visual-novels');
  assert.equal(version.version, '0.2.0');
  assert.match(sw, /const __VERSIONED_APP_ID = "visual-novels";/);
  assert.match(sw, new RegExp(`const __VERSIONED_APP_VERSION = "${version.version.replace(/\./g, '\\.')}";`));
  assert.match(sw, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--\$\{__VERSIONED_APP_VERSION\}--\$\{__VERSIONED_BUILD_ID\}`;/);
  assert.match(sw, /__BUILD_ID__/);
  assert.match(sw, /\/\/ versioning:cleanup/);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES\.some/);
  assert.match(sw, /visual-novels-pwa-v1/);
  assert.doesNotMatch(sw, /https?:\/\//);

  const assetsMatch = sw.match(/var ASSETS = \[([\s\S]*?)\];/);
  assert.ok(assetsMatch, 'ASSETS list missing');
  const urls = [...assetsMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const required = [
    './index.html', './js/main.js', './js/engine.js', './js/stage.js',
    './js/stories/fidenza.js', './js/stories/karamazov.js',
    './models/sets/fidenza-round.glb', './models/sets/karamazov-snow.glb',
    './models/cast/matteo.glb', './models/cast/zosima.glb',
    './covers/fidenza.png', './fonts/inter-latin.woff2',
    '../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js',
    '../_vendor/three-addons/BufferGeometryUtils.js',
    '../../projects/_shared/shell.js'
  ];
  for (const item of required) assert.ok(urls.includes(item), 'precache missing ' + item);
  for (const url of urls) {
    const target = path.resolve(DIR, url === './' ? '.' : url);
    assert.ok(fs.existsSync(target), 'precache entry missing: ' + url);
  }
  // Every local model and cover must be precached for full offline play.
  for (const dir of ['models/sets', 'models/cast', 'covers']) {
    for (const file of fs.readdirSync(path.join(DIR, dir))) {
      if (!/\.(glb|png)$/.test(file)) continue;
      assert.ok(urls.some((u) => u.endsWith(`/${dir}/${file}`)), `asset not precached: ${dir}/${file}`);
    }
  }
});

test('index uses the shared shell, local assets, one h1 and registers the worker', () => {
  const html = read('index.html');
  assert.match(html, /data-project-shell/);
  assert.match(html, /data-title="Visual Novels"/);
  assert.match(html, /data-id="visual-novels"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="it,en"/);
  assert.match(html, /data-back="\.\.\/\.\.\/games\.html"/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /href="\.\.\/\.\.\/projects\/_shared\/tokens\.css"/);
  assert.match(html, /src="\.\.\/\.\.\/projects\/_shared\/shell\.js"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, 'page has a single h1');
  assert.equal((html.match(/<main\b/g) || []).length, 1);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.doesNotMatch(html, /top_buttons\.js/);
  assert.doesNotMatch(html, /fonts\.googleapis|cdnjs|cdn\.jsdelivr|unpkg\.com|placehold\.co/i);

  for (const m of html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)) {
    const raw = m[1];
    if (/^(?:https?:|mailto:|data:|about:|#|\/\/)/i.test(raw)) continue;
    if (raw.includes('${')) continue;
    const clean = raw.split('?')[0].split('#')[0];
    assert.ok(fs.existsSync(path.resolve(DIR, clean)), 'local reference missing: ' + raw);
  }
});

test('source files contain no CDN, ads or placeholder images', () => {
  const files = ['index.html', 'css/app.css', 'js/main.js', 'js/stage.js', 'js/audio.js', 'js/i18n.js', 'js/engine.js'];
  for (const file of files) {
    const content = read(file);
    assert.doesNotMatch(content, /https?:\/\/(?:fonts\.googleapis|fonts\.gstatic|cdnjs|cdn\.jsdelivr|unpkg|placehold)/i, file + ' has a remote dependency');
    assert.doesNotMatch(content, /adsbygoogle|googlesyndication|fundingchoices/i, file + ' has ads/consent');
  }
  const css = read('css/app.css');
  assert.doesNotMatch(css, /https?:\/\//, 'css must not load remote assets');
  assert.match(css, /@font-face/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /prefers-reduced-transparency/);
});

test('legacy visual novel URLs redirect to the new volumes', () => {
  const redirects = {
    'pages/main/fidenzaroundabout.html': '?story=fidenza',
    'pages/main/ai_tale.html': '?story=aitale',
    'pages/content/proust.html': '?story=proust',
    'pages/content/karamazov.html': '?story=karamazov',
    'pages/content/luca_life.html': '?story=luca',
    'pages/main/visualnovels.html': ''
  };
  for (const [rel, query] of Object.entries(redirects)) {
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const target = '../../games/visual-novels/' + query;
    assert.match(html, /noindex/, rel + ' noindex');
    assert.ok(html.includes(`url=${target}`), rel + ' meta refresh target');
    assert.ok(html.includes(`location.replace('${target}')`), rel + ' script redirect');
    assert.match(html, /rel="canonical"/, rel + ' canonical');
    assert.match(html, /<h1>/, rel + ' h1');
    assert.doesNotMatch(html, /cdnjs|fonts\.googleapis|placehold\.co|top_buttons|RenPy/i, rel + ' still has legacy code');
    assert.doesNotMatch(html, /onclick=/i, rel + ' has inline handlers');
  }
});

test('catalog, versioning metadata and docs agree', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.version, '0.2.0');
  assert.equal(version.status, 'beta');
  const readme = read('README.md');
  assert.match(readme, /<!-- versioning:start -->/);
  assert.match(readme, /\*\*Versione:\*\* `0\.2\.0`/);
  const changelog = read('CHANGELOG.md');
  assert.match(changelog, /## \[0\.2\.0\] - 2026-12-29/);
  assert.match(changelog, /## \[0\.1\.0\] - 2026-12-03/);
  const catalogData = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'catalog-data.js'), 'utf8');
  assert.match(catalogData, /\['visual-novels', 'Visual Novels — Teatro 3D'/);
  assert.match(catalogData, /Blender/);
  // The archive list must no longer contain visual-novels.
  const archiveMatch = catalogData.match(/const archive = \[([\s\S]*?)\];/);
  assert.ok(archiveMatch, 'archive list found');
  assert.doesNotMatch(archiveMatch[1], /'visual-novels'/, 'visual-novels is no longer archived');
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'catalog.json'), 'utf8'));
  const item = catalog.items.find((entry) => entry.id === 'visual-novels');
  assert.ok(item, 'visual-novels in generated catalog');
  assert.equal(item.version, '0.2.0');
  assert.equal(item.status, 'beta');
});
