import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const ROOT = path.resolve(DIR, '..', '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');

test('manifest is local, installable and lists existing icons', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.short_name, 'SHHH');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.id, './');
  assert.ok(manifest.icons.length >= 4);
  for (const icon of manifest.icons) {
    assert.ok(!/^https?:/.test(icon.src), `remote icon: ${icon.src}`);
    assert.ok(fs.existsSync(path.join(DIR, icon.src)), `missing icon: ${icon.src}`);
  }
  assert.ok(fs.existsSync(path.join(DIR, 'icons', 'og-image.png')));
  assert.ok(fs.existsSync(path.join(DIR, 'icons', 'apple-touch-icon.png')));
  assert.ok(fs.existsSync(path.join(DIR, 'icon.svg')));
});

test('service worker is versioned, scoped and precaches only local assets that exist', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('sw.js');
  assert.equal(pkg.version, '0.2.0');
  assert.match(sw, /const __VERSIONED_APP_ID = "shhh-reader";/);
  assert.match(sw, new RegExp(`const __VERSIONED_APP_VERSION = "${pkg.version.replace(/\./g, '\\.')}";`));
  assert.match(sw, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--\$\{__VERSIONED_APP_VERSION\}--\$\{__VERSIONED_BUILD_ID\}`;/);
  assert.match(sw, /__BUILD_ID__/);
  assert.match(sw, /\/\/ versioning:cleanup/);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES\.some/);
  assert.match(sw, /shhh-preview-v2/);
  assert.doesNotMatch(sw, /https?:\/\//);

  const assetsMatch = sw.match(/var ASSETS = \[([\s\S]*?)\];/);
  assert.ok(assetsMatch, 'ASSETS list missing');
  const urls = [...assetsMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const required of ['./index.html', './js/app.js', './vendor/pdfjs/pdf.worker.min.js', './vendor/epub/epub.min.js', '../_shared/shell.js']) {
    assert.ok(urls.includes(required), `precache misses ${required}`);
  }
  for (const url of urls) {
    const full = path.resolve(DIR, url === './' ? '.' : url);
    assert.ok(fs.existsSync(full), `precache entry missing: ${url}`);
  }
});

test('index uses Project Shell, local assets, one h1 and registers the worker', () => {
  const html = read('index.html');
  assert.match(html, /data-project-shell/);
  assert.match(html, /data-id="shhh-reader"/);
  assert.match(html, /data-title="SHHH"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="it,en"/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /href="\.\.\/_shared\/tokens\.css"/);
  assert.match(html, /src="\.\.\/_shared\/shell\.js"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, 'page has a single h1');
  assert.equal((html.match(/<main\b/g) || []).length, 1);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.doesNotMatch(html, /top_buttons\.js/);
  assert.doesNotMatch(html, /https?:\/\/[^"']*\.(?:js|css|woff2?)(?:\?|")/);
  assert.doesNotMatch(html, /fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|marked\.min/i);
  assert.doesNotMatch(html, /adsbygoogle|fundingchoices|consent|admob/i);

  for (const m of html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)) {
    const raw = m[1];
    if (/^(?:https?:|mailto:|data:|about:|\/\/)/i.test(raw)) continue;
    if (raw.includes('${')) continue;
    const clean = raw.split('?')[0].split('#')[0];
    assert.ok(fs.existsSync(path.resolve(DIR, clean)), `local reference missing: ${raw}`);
  }
});

test('old CDN, ads, duplicates and native wrappers are gone', () => {
  for (const gone of [
    'styles.css', 'app.js', 'sw-preview.js', 'landing-old.html',
    'public/styles.css', 'public/app.js', 'public/sw.js', 'public/manifest.webmanifest',
    'public/privacy.html', 'bubblewrap.json', 'capacitor.config.json', 'build-twa.sh',
    'DEPLOY-CHECKLIST.md', 'STORE-LISTING.md', 'tools/generate-icons.mjs'
  ]) {
    assert.equal(fs.existsSync(path.join(DIR, gone)), false, `${gone} should be removed`);
  }
  const app = read('js/app.js');
  const css = read('css/app.css');
  assert.doesNotMatch(app, /https?:\/\/(?:cdn|unpkg|fonts)/);
  assert.doesNotMatch(app, /adsbygoogle|fundingchoices|consent/i);
  assert.doesNotMatch(css, /https?:\/\//);
  for (const dir of ['public', 'vendor']) {
    for (const name of fs.readdirSync(path.join(DIR, dir))) {
      if (name.startsWith('.')) continue;
      if (dir === 'public') {
        assert.ok(/\.html$/.test(name), `public should only keep redirect stubs, found ${name}`);
      }
    }
  }
  for (const license of ['vendor/pdfjs/LICENSE.txt', 'vendor/epub/JSZip-LICENSE.txt', 'vendor/epub/EPUBJS-LICENSE.txt']) {
    assert.ok(fs.existsSync(path.join(DIR, license)), `missing license ${license}`);
  }
});

test('redirect stubs keep old URLs alive with lightweight pages', () => {
  for (const [file, target] of [['landing.html', './index.html'], ['legacy-shhh-reader.html', './index.html'], ['public/index.html', '../index.html'], ['public/app.html', '../index.html']]) {
    const html = read(file);
    assert.match(html, new RegExp(`http-equiv="refresh" content="0; url=${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
    assert.match(html, new RegExp(`location\\.replace\\('${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'\\)`));
    assert.match(html, /rel="canonical"/);
    assert.doesNotMatch(html, /adsbygoogle|consent/i);
    assert.ok(html.length < 4000, `${file} should stay a light redirect`);
  }
  const legacy = read('legacy-shhh-reader.html');
  assert.match(legacy, /\.\/legacy-shhh-reader\.webmanifest/);
  assert.match(legacy, /\.\/legacy-shhh-reader-sw\.js/);
  assert.match(legacy, /\.\/index\.html/);
  assert.ok(read('legacy-shhh-reader-sw.js').length < 500);
});

test('versioning metadata, docs and catalog agree', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.versioning.id, 'shhh-reader');
  assert.equal(pkg.version, '0.2.0');
  const readme = read('README.md');
  assert.match(readme, /<!-- versioning:start -->/);
  assert.match(readme, /\*\*Versione:\*\* `0\.2\.0`/);
  const changelog = read('CHANGELOG.md');
  assert.match(changelog, /## \[0\.2\.0\] - 2026-12-29/);
  assert.match(changelog, /## \[0\.1\.0\] - 2026-12-03/);
  const catalog = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'catalog-data.js'), 'utf8');
  assert.match(catalog, /'shhh-reader', 'SHHH — Leggi in silenzio'/);
  assert.match(catalog, /Quiet Glass|Liquid Glass/);
});
