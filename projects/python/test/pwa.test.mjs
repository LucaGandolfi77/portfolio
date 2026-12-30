import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const ROOT = path.resolve(DIR, '..', '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');

test('manifest lists local icons that exist', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.short_name, 'Python Lab');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.length >= 4);
  for (const icon of manifest.icons) {
    assert.ok(!/^https?:/.test(icon.src), `remote icon: ${icon.src}`);
    assert.ok(fs.existsSync(path.join(DIR, icon.src)), `missing icon: ${icon.src}`);
  }
});

test('service worker is versioned, cleans old caches and caches the runtime', () => {
  const sw = read('sw.js');
  const version = JSON.parse(read('version.json')).version;
  assert.match(sw, /const __VERSIONED_APP_ID = "python";/);
  assert.match(sw, new RegExp(`const __VERSIONED_APP_VERSION = "${version.replace(/\./g, '\\.')}";`));
  assert.match(sw, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--\$\{__VERSIONED_APP_VERSION\}--\$\{__VERSIONED_BUILD_ID\}`;/);
  assert.match(sw, /\/\/ versioning:cleanup/);
  assert.match(sw, /RUNTIME_HOST = 'cdn\.jsdelivr\.net'/);
  assert.match(sw, /RUNTIME_CACHE/);

  const coreMatch = sw.match(/var CORE = \[([\s\S]*?)\];/);
  assert.ok(coreMatch, 'CORE list missing');
  const urls = [...coreMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(urls.includes('./index.html'));
  assert.ok(urls.includes('./js/worker.js'));
  assert.ok(urls.includes('../_shared/shell.js'));
  for (const url of urls) {
    const full = path.resolve(DIR, url === './' ? '.' : url);
    assert.ok(fs.existsSync(full), `CORE entry missing: ${url}`);
  }
});

test('index uses the shared shell, local assets and a single shell h1', () => {
  const html = read('index.html');
  assert.match(html, /data-project-shell/);
  assert.match(html, /data-id="python"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="it,en"/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /href="\.\.\/_shared\/tokens\.css"/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.doesNotMatch(html, /top_buttons\.js/);
  assert.doesNotMatch(html, /https?:\/\/fonts\./);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, 'page has a single visible h1');
  assert.equal((html.match(/<main\b/g) || []).length, 1);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.ok(fs.existsSync(path.join(DIR, 'icons', 'apple-touch-icon.png')));
});

test('version files and documentation agree', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'python');
  assert.equal(version.version, '0.1.0');
  assert.match(read('README.md'), /<!-- versioning:start -->/);
  assert.match(read('CHANGELOG.md'), /## \[0\.1\.0\]/);
});

test('old pages/main/python.html forwards to the new project', () => {
  const old = fs.readFileSync(path.join(ROOT, 'pages', 'main', 'python.html'), 'utf8');
  assert.match(old, /http-equiv="refresh" content="0; url=\.\.\/\.\.\/projects\/python\/"/);
  assert.match(old, /rel="canonical" href="\.\.\/\.\.\/projects\/python\/"/);
  assert.match(old, /noindex/);
});

test('catalog points at the new project id and keeps the legacy alias', () => {
  const projects = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'projects-data.js'), 'utf8');
  assert.match(projects, /"id": "python"/);
  assert.match(projects, /"href": "projects\/python\/index\.html"/);
  const desktop = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'desktop-os.js'), 'utf8');
  assert.match(desktop, /projects\/python\/index\.html/);
  const overrides = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'item-overrides.json'), 'utf8'));
  assert.equal(overrides.aliases['python-wrapper'], 'python');
  assert.equal(overrides.canonicalIds['projects/python'], 'python');
});
