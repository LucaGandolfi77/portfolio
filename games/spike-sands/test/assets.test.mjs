import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const sw = readFileSync(root + 'sw.js', 'utf8');
const ASSETS = JSON.parse(sw.match(/const ASSETS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
test('the offline cache lists only files that exist', () => {
  for (const a of ASSETS) if (a !== './') assert.ok(existsSync(root + a), a);
});
test('every module, every model the game loads and every icon is cached', () => {
  for (const f of readdirSync(root + 'js')) assert.ok(ASSETS.includes('./js/' + f), 'js/' + f);
  for (const f of readdirSync(root + 'icons')) assert.ok(ASSETS.includes('./icons/' + f), 'icons/' + f);
  const src = readdirSync(root + 'js').map((f) => readFileSync(root + 'js/' + f, 'utf8')).join('\n');
  for (const [, m] of src.matchAll(/models\/([a-z-]+\.glb)/g)) assert.ok(ASSETS.includes('./models/' + m), m);
  for (const [, m] of src.matchAll(/from '(\.\.\/\.\.\/[^']+)'/g)) assert.ok(ASSETS.includes(m.replace('../../', '../')), m);
});
test('manifest: icons, landscape, standalone', () => {
  const m = JSON.parse(readFileSync(root + 'manifest.webmanifest', 'utf8'));
  assert.equal(m.orientation, 'landscape'); assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(existsSync(root + i.src), i.src);
});

import { statSync } from 'node:fs';
import { STRINGS } from '../js/strings.js';
test('offline budget: everything the service worker caches stays under 12 MB', () => {
  const bytes = ASSETS.filter((a) => a !== './').reduce((n, a) => n + statSync(root + a.replace(/^\.\.\//, '../')).size, 0);
  assert.ok(bytes < 12 * 1024 * 1024, `${(bytes / 1048576).toFixed(2)} MB`);
});
test('one version everywhere: sw.js, version.json, the README block and the top of the CHANGELOG', () => {
  const v = JSON.parse(readFileSync(root + 'version.json', 'utf8')).version;
  assert.equal(sw.match(/__VERSIONED_APP_VERSION = "([^"]+)"/)[1], v);
  assert.equal(readFileSync(root + 'README.md', 'utf8').match(/\*\*Versione:\*\* `([^`]+)`/)[1], v);
  assert.equal(readFileSync(root + 'CHANGELOG.md', 'utf8').match(/^## \[(\d[^\]]*)\]/m)[1], v);
});
test('every text key used by the page and by the code exists in English and Italian', () => {
  const html = readFileSync(root + 'index.html', 'utf8'), keys = new Set([...html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)].map((m) => m[1]));
  for (const f of readdirSync(root + 'js')) for (const [, k] of readFileSync(root + 'js/' + f, 'utf8').matchAll(/\bt\('([\w.]+)'(?!\s*\+)/g)) keys.add(k);
  for (const k of keys) for (const l of ['en', 'it']) assert.ok(k in STRINGS[l], `${l}: ${k}`);
});
test('the PWA is installable: standalone display, start_url and scope inside the folder, a theme colour', () => {
  const m = JSON.parse(readFileSync(root + 'manifest.webmanifest', 'utf8'));
  assert.ok(['fullscreen', 'standalone'].includes(m.display)); assert.equal(m.scope, './'); assert.ok(/^\.\/|^[a-z]/.test(m.start_url)); assert.ok(/^#[0-9a-f]{6}$/i.test(m.theme_color) && /^#[0-9a-f]{6}$/i.test(m.background_color));
  assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'));
});

import { KIT_OPTIONS, STOPS } from '../js/tour.js';
import { DEFS } from '../js/achievements.js';
import { STEPS } from '../js/tutorial.js';
import { LEVEL_IDS } from '../js/ai.js';
import { ACTIONS } from '../js/keymap.js';
test('the texts built from a list (beaches, levels, kits, trophies, tour stops, tutorial steps, keys) all exist in both languages', () => {
  const keys = [
    ...['day', 'sunset', 'night'].map((b) => 'beach.' + b), ...LEVEL_IDS.map((l) => 'level.' + l), ...['11', '21', '3'].map((l) => 'len.' + l), ...KIT_OPTIONS.map((k) => 'kit.' + k.id),
    ...DEFS.flatMap((d) => ['ach.' + d.id, 'ach.' + d.id + '.d']), ...STOPS.map((_, i) => 'tour.s' + (i + 1)), ...[...STEPS, 'done'].map((s) => 'tut.' + s),
    ...ACTIONS.map((a) => 'act.' + a), ...['whistle', 'crowd', 'block', 'whoosh'].map((c) => 'cap.' + c), ...['ace', 'in', 'out', 'net', 'antenna', 'doubleHit', 'fourTouches'].map((r) => 'point.' + r),
    ...['perfect', 'good', 'weak', 'miss'].map((b) => 'band.' + b),
  ];
  for (const k of keys) for (const l of ['en', 'it']) assert.ok(k in STRINGS[l], `${l}: ${k}`);
});
