import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const sw = readFileSync(root + 'sw.js', 'utf8');
const ASSETS = JSON.parse(sw.match(/const ASSETS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));

test('the offline cache lists only files that exist', () => {
  for (const a of ASSETS) {
    if (a === './') continue;
    const file = resolve(root, a);
    assert.ok(existsSync(file), a);
  }
});

test('every module, model, icon and helper the game loads is cached', () => {
  for (const f of readdirSync(root + 'js')) assert.ok(ASSETS.includes('./js/' + f), 'js/' + f);
  for (const f of readdirSync(root + 'models')) assert.ok(ASSETS.includes('./models/' + f), 'models/' + f);
  for (const f of readdirSync(root + 'icons')) assert.ok(ASSETS.includes('./icons/' + f), 'icons/' + f);
  for (const helper of ['../_kit/a11y.css', '../../assets/css/version-badges.css', '../../top_buttons.js', '../miraggio-pass/js/bridge.js']) assert.ok(ASSETS.includes(helper), helper);
});

test('offline budget: everything the service worker caches stays under 12 MB', () => {
  const bytes = ASSETS.filter((a) => a !== './').reduce((n, a) => n + statSync(resolve(root, a)).size, 0);
  assert.ok(bytes < 12 * 1024 * 1024, `${(bytes / 1048576).toFixed(2)} MB`);
});

test('one version everywhere: sw.js, version.json, README and CHANGELOG', () => {
  const v = JSON.parse(readFileSync(root + 'version.json', 'utf8')).version;
  assert.equal(sw.match(/__VERSIONED_APP_VERSION = "([^"]+)"/)[1], v);
  assert.equal(readFileSync(root + 'README.md', 'utf8').match(/\*\*Versione:\*\* `([^`]+)`/)[1], v);
  assert.equal(readFileSync(root + 'CHANGELOG.md', 'utf8').match(/^## \[(\d[^\]]*)\]/m)[1], v);
});

test('manifest: standalone, portrait-ready, start_url and icons', () => {
  const m = JSON.parse(readFileSync(root + 'manifest.webmanifest', 'utf8'));
  assert.ok(['fullscreen', 'standalone'].includes(m.display));
  assert.equal(m.scope, './');
  assert.ok(/^\.\/|^[a-z]/.test(m.start_url));
  assert.ok(/^#[0-9a-f]{6}$/i.test(m.theme_color) && /^#[0-9a-f]{6}$/i.test(m.background_color));
  assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'));
  for (const i of m.icons) assert.ok(existsSync(resolve(root, i.src)), i.src);
});

test('the page boots the module entry and the PWA manifest', () => {
  const html = readFileSync(root + 'index.html', 'utf8');
  assert.ok(html.includes('type="module" src="./js/main.js"'));
  assert.ok(html.includes('rel="manifest" href="./manifest.webmanifest"'));
  assert.ok(html.includes('id="play-btn"') && html.includes('id="hud"') && html.includes('id="result"'));
});
