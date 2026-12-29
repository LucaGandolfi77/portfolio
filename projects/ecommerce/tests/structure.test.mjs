import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { STR, ITEMS, CATEGORIES, CHESTS, UPGRADES, RARITIES, TOTAL_ITEMS } from '../js/catalog.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(join(APP, file), 'utf8');

const html = read('index.html');
const main = read('js/main.js');
const ui = read('js/ui.js');
const catalog = read('js/catalog.js');
const economy = read('js/economy.js');
const storage = read('js/storage.js');
const ownCss = read('css/app.css');
const css = [
  ownCss,
  read('../_shared/tokens.css'),
  read('../_shared/base.css'),
  read('../_shared/shell.css')
].join('\n');

function attrs(source) {
  const out = {};
  for (const match of source.matchAll(/([A-Za-z_:][\w:.-]*)="([^"]*)"/g)) out[match[1]] = match[2];
  return out;
}

function localAsset(ref) {
  if (!ref || /^(?:[a-z]+:|\/\/|#)/i.test(ref)) return null;
  const clean = ref.split('?')[0].split('#')[0];
  return clean ? resolve(APP, clean) : null;
}

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
const htmlKeys = [...html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)].map((match) => match[1]);

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

test('index.html: structure, meta and accessibility basics', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab" data-mode="matcha">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/i);
  assert.match(html, /<meta name="theme-color" content="#070a1f">/);
  assert.match(html, /<meta name="color-scheme" content="dark light">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/ecommerce\/index\.html">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="e-commerce-platform"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="en,it"/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|top_buttons\.js|cdn\.jsdelivr|unpkg\.com/i);
  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="button"|type="submit"/, `button without type: ${raw.trim()}`);
  }
  for (const [, raw] of ui.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /type="button"|\$\{/, `generated button without type: ${raw.slice(0, 60)}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'inline handlers are not allowed');
  const inline = [];
  for (const [, raw, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc=/.test(raw)) continue;
    inline.push({ raw, code });
  }
  assert.equal(inline.length, 1, 'only the service worker registration may be inline');
  assert.match(inline[0].raw, /type="module"/);
  assert.match(inline[0].code, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /<noscript>/);
});

test('index.html: unique ids, labels and JS references exist', () => {
  const all = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(all).size, all.length, 'duplicate ids');
  const refs = new Set();
  for (const source of [ui, main]) {
    for (const match of source.matchAll(/\$\(['"]([\w-]+)['"]\)/g)) refs.add(match[1]);
    for (const match of source.matchAll(/getElementById\(['"]([\w-]+)['"]\)/g)) refs.add(match[1]);
  }
  const dynamic = new Set(['offerClock', 'turntable', 'turntableImg']);
  const missing = [...refs].filter((id) => !ids.has(id) && !dynamic.has(id)).sort();
  assert.deepEqual(missing, [], `ids used by JS but missing in HTML: ${missing.join(', ')}`);
  for (const match of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const id of match[1].split(/\s+/)) assert.ok(ids.has(id), `ARIA reference to missing id: ${id}`);
  }
  for (const id of ['coinsVal', 'leavesVal', 'incomeVal', 'collectionVal', 'tapBtn', 'tapFloat',
    'dailyBtn', 'dailyInfo', 'ordersBtn', 'ordersCount', 'orderTimer', 'resetBtn', 'nav', 'view',
    'gacha', 'gachaTitle', 'gachaStage', 'gachaResults', 'gachaActions', 'gachaSkip', 'toast',
    'modal', 'modalTitle', 'modalBody', 'modalActions', 'pageTitle']) {
    assert.ok(ids.has(id), `missing id: ${id}`);
  }
  assert.match(html, /id="tapBtn"[^>]*aria-label="Prepare Matcha"/);
  assert.match(html, /id="view"[^>]*role="tabpanel"/);
  assert.match(html, /id="nav"[^>]*role="tablist"/);
  assert.match(html, /id="gacha"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(ui, /aria-selected=/);
});

test('local assets, manifest, Blender outputs and versioned offline shell', () => {
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === 'script' ? map.src : map.href;
    if (!ref) continue;
    if (tag === 'link' && map.rel && !/stylesheet|manifest|icon|apple-touch-icon|canonical/.test(map.rel)) continue;
    if (tag === 'link' && map.rel === 'canonical') continue;
    assert.doesNotMatch(ref, /^https?:\/\//i, `remote asset not allowed: ${ref}`);
    const file = localAsset(ref);
    assert.ok(file && existsSync(file) && statSync(file).isFile(), `missing asset: ${ref}`);
  }
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#070a1f');
  assert.equal(manifest.background_color, '#070a1f');
  assert.match(manifest.name, /Matcha Gacha/i);
  for (const icon of manifest.icons) assert.ok(existsSync(localAsset(icon.src)), `missing icon: ${icon.src}`);
  assert.ok(existsSync(join(APP, 'icon.svg')));

  const blender = JSON.parse(read('assets/blender/manifest.json'));
  assert.ok(blender.blender && blender.hero && blender.og);
  assert.equal(blender.chests.length, 10);
  assert.equal(blender.items.length, 10);
  assert.equal(blender.turntable.length, 12);
  for (const entry of [...blender.chests, ...blender.items]) {
    assert.ok(existsSync(join(APP, entry.file)), entry.file);
  }
  blender.turntable.forEach(file => assert.ok(existsSync(join(APP, file)), file));
  assert.ok(existsSync(join(APP, 'blender/build_matcha_shop.py')));
  assert.ok(existsSync(join(APP, 'models3d/matcha-chest.glb')));
  assert.ok(existsSync(join(APP, 'tools/make_icons.py')));
  assert.match(read('blender/build_matcha_shop.py'), /--quick/);

  const version = JSON.parse(read('version.json'));
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "e-commerce-platform"/);
  assert.match(sw, new RegExp(`const __VERSIONED_APP_VERSION = "${version.version.replace(/\./g, '\\.')}"`));
  assert.match(sw, /__BUILD_ID__/);
  const list = sw.match(/const ASSETS = \[([\s\S]*?)\];/);
  assert.ok(list, 'SW ASSETS list missing');
  const listed = new Set([...list[1].matchAll(/'([^']+)'/g)].map((match) => posix.normalize(match[1])));
  const expected = new Set();
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === 'script' ? map.src : map.href;
    if (!ref) continue;
    if (tag === 'link' && map.rel && !/stylesheet|manifest|icon|apple-touch-icon/.test(map.rel)) continue;
    expected.add(posix.normalize(ref));
  }
  const modules = ['js/main.js'];
  const seen = new Set();
  while (modules.length) {
    const rel = modules.pop();
    if (seen.has(rel)) continue;
    seen.add(rel);
    expected.add(rel);
    for (const match of read(rel).matchAll(/from\s+'(\.[^']+)'/g)) {
      modules.push(posix.normalize(posix.join(posix.dirname(rel), match[1])));
    }
  }
  const runtimeBlender = walk(join(APP, 'assets/blender'))
    .map(file => relative(APP, file).split('\\').join('/'))
    .filter(file => !file.endsWith('manifest.json'));
  runtimeBlender.forEach(file => expected.add(file));
  for (const asset of expected) {
    assert.ok(listed.has(asset), `asset missing from SW ASSETS: ${asset}`);
    const file = localAsset(asset);
    assert.ok(file && existsSync(file), `asset referenced but missing: ${asset}`);
  }
  assert.match(sw, /caches\.match\('\.\/index\.html'\)/);
  assert.match(sw, /cache\.addAll\(ASSETS\)/);
});

test('CSS covers HTML/JS classes and liquid glass requirements', () => {
  const classes = new Set();
  for (const match of html.matchAll(/class="([^"]+)"/g)) {
    for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
  }
  for (const source of [ui, main]) {
    for (const match of source.matchAll(/class="([^"]+)"/g)) {
      const clean = match[1].replace(/\$\{[^}]*\}/g, ' ').replace(/'[^']*'/g, ' ');
      for (const token of clean.split(/\s+/)) if (/^[A-Za-z][\w-]*$/.test(token) && !token.endsWith('-')) classes.add(token);
    }
    for (const match of source.matchAll(/classList\.(?:add|remove|toggle)\(\s*['"]([^'"]+)['"]/g)) classes.add(match[1]);
  }
  [
    'mg-btn--gold', 'mg-btn--ghost', 'mg-btn--disabled', 'mg-item', 'mg-item__art', 'mg-item__emoji',
    'mg-item__buy', 'mg-item__media', 'mg-item__tags', 'mg-item__check', 'mg-item__body', 'mg-item__name',
    'mg-item__income', 'mg-offer', 'mg-offer__media', 'mg-offer__body', 'mg-offer__price', 'mg-offer__timer',
    'mg-tag', 'mg-tag--offer', 'mg-tag--chest', 'mg-chest', 'mg-chest__stage', 'mg-chest__img', 'mg-chest__tier',
    'mg-chest__body', 'mg-chest__actions', 'mg-chip--chaos', 'is-active', 'is-owned', 'is-chestonly',
    'is-locked', 'is-done', 'is-max', 'is-missing', 'is-new', 'show', 'rarity-common', 'rarity-rare',
    'rarity-epic', 'rarity-legendary', 'rarity-mythic', 'rarity-chaos', 'rarity-bamboo', 'rarity-ceramic',
    'rarity-jade', 'rarity-golden', 'mg-pulls--many', 'mg-pull', 'mg-pull__media', 'mg-gacha__halo',
    'mg-gacha__chest', 'mg-gacha__caption', 'mg-gacha__chestname', 'mg-gacha__taptext', 'mg-gacha__new',
    'mg-gacha__dup', 'mg-welcome', 'mg-welcome__reward', 'mg-chaos-lock', 'mg-chaos-banner',
    'mg-chaos-banner__copy', 'mg-chaos-banner__actions', 'mg-chaos-banner__pity', 'mg-slot', 'mg-slot__media',
    'mg-slot__body', 'mg-milestone', 'mg-milestone__icon', 'mg-upgrade', 'mg-upgrade__icon',
    'mg-upgrade__body', 'mg-upgrade__top', 'mg-level', 'mg-progress-card', 'mg-progress', 'mg-bar',
    'mg-bar--normal', 'mg-bar--chaos', 'mg-turntable-wrap', 'mg-turntable', 'mg-turntable__hint',
    'mg-modal-open'
  ].forEach(cls => classes.add(cls));
  const missing = [];
  for (const cls of classes) {
    const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`\\.${escaped}(?![\\w-])`).test(css)) missing.push(cls);
  }
  assert.deepEqual(missing.sort(), [], `classes missing from CSS: ${missing.join(', ')}`);

  assert.match(ownCss, /min-height:\s*100dvh/);
  assert.match(ownCss, /--pf-safe-bottom/);
  assert.match(ownCss, /min-height:\s*44px/);
  assert.match(ownCss, /font-size:\s*16px/);
  assert.match(ownCss, /backdrop-filter:\s*blur/);
  assert.match(ownCss, /prefers-reduced-motion/);
  assert.match(ownCss, /data-theme="light"/);
  assert.match(ownCss, /data-mode="chaos"/);
  assert.doesNotMatch(ownCss, /https?:\/\//);
  assert.doesNotMatch(ownCss, /@import|fonts\.googleapis/i);
});

test('i18n: EN/IT strings aligned and all used keys exist', () => {
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  assert.deepEqual(en, it, 'EN/IT keys not aligned');
  assert.ok(en.length >= 80, `dictionary too small: ${en.length}`);
  for (const key of en) {
    assert.ok(typeof STR.en[key] === 'string' && STR.en[key].trim().length > 0, `empty EN ${key}`);
    assert.ok(typeof STR.it[key] === 'string' && STR.it[key].trim().length > 0, `empty IT ${key}`);
  }
  const used = new Set(htmlKeys);
  for (const source of [ui, main]) {
    for (const match of source.matchAll(/\bt\(\s*'([A-Za-z][\w-]*)'/g)) used.add(match[1]);
  }
  ['navShop', 'navChests', 'navCollection', 'navUpgrades', 'navChaos'].forEach(k => used.add(k));
  for (const key of used) {
    assert.ok(Object.prototype.hasOwnProperty.call(STR.en, key), `missing EN key: ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(STR.it, key), `missing IT key: ${key}`);
  }
  assert.ok(CATEGORIES.every(c => c.name.en && c.name.it));
  assert.ok(CHESTS.every(c => c.name.en && c.name.it && c.desc.en && c.desc.it));
  assert.ok(UPGRADES.every(u => u.name.en && u.name.it && u.desc.en && u.desc.it));
  assert.ok(RARITIES.every(r => r.name.en && r.name.it));
});

test('game systems and pure logic are wired', () => {
  assert.equal(TOTAL_ITEMS, 204);
  assert.equal(ITEMS.length, 204);
  assert.equal(CATEGORIES.length, 17);
  assert.match(catalog, /export const STR/);
  assert.match(economy, /export function rollChest/);
  assert.match(economy, /export function openChest/);
  assert.match(economy, /export function sanitizeState/);
  assert.match(economy, /export function claimOffline/);
  assert.match(economy, /export function syncOrders/);
  assert.match(economy, /export function dailyOffers/);
  assert.match(economy, /export function chaosUnlocked/);
  assert.match(economy, /export function fmt/);
  assert.match(storage, /pf\.matcha\.save\.v1/);
  assert.match(main, /setInterval\(tick, 250\)/);
  assert.match(main, /visibilitychange/);
  assert.match(main, /startGacha/);
  assert.match(main, /revealGacha/);
  assert.match(main, /updateMode/);
  assert.match(main, /__matchaDebug/);
  assert.match(main, /prefersReducedMotion/);
  assert.match(ui, /focusable/);
  assert.match(ui, /event\.key !== 'Tab'/);
  assert.match(ui, /gachaStageHTML/);
  assert.match(ui, /gachaResultsHTML/);
  assert.match(ui, /data-action="open-chest"/);
  assert.match(ui, /turntable/);
  assert.match(main, /switch|setView/);
  assert.match(main, /claimDaily/);
  assert.match(main, /claimOrder/);
});

test('purely local runtime: no CDN references anywhere', () => {
  for (const source of [html, ownCss, main, ui, economy, storage]) {
    assert.doesNotMatch(source, /cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare|fonts\.googleapis/i);
  }
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
});
