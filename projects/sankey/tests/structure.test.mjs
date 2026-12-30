import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { STR } from '../js/config.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(join(APP, file), 'utf8');

const html = read('index.html');
const main = read('js/main.js');
const ui = read('js/ui.js');
const render = read('js/render.js');
const exp = read('js/export.js');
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

test('index.html: structure, meta and accessibility basics', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/i);
  assert.match(html, /<meta name="theme-color" content="#070a1f">/);
  assert.match(html, /<meta name="color-scheme" content="dark light">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/sankey\/index\.html">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<noscript>/);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="sankey-generator"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="en,it"/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|top_buttons\.js|cdn\.jsdelivr/i);
  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="button"|type="submit"/, `button without type: ${raw.trim()}`);
  }
  for (const [raw] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(raw, /\brel="[^"]*noopener/, `target blank without noopener: ${raw}`);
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
});

test('index.html: unique ids, labels and JS references exist', () => {
  const all = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(all).size, all.length, 'duplicate ids');

  const refs = new Set();
  for (const source of [ui, main]) {
    for (const match of source.matchAll(/\$\(['"]([\w-]+)['"]\)/g)) refs.add(match[1]);
    for (const match of source.matchAll(/getElementById\(['"]([\w-]+)['"]\)/g)) refs.add(match[1]);
  }
  const missing = [...refs].filter((id) => !ids.has(id)).sort();
  assert.deepEqual(missing, [], `ids used by JS but missing in HTML: ${missing.join(', ')}`);
  for (const match of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const id of match[1].split(/\s+/)) assert.ok(ids.has(id), `ARIA reference to missing id: ${id}`);
  }
  for (const match of html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)) {
    assert.ok(ids.has(match[1]), `label for missing id: ${match[1]}`);
  }
  for (const id of ['preset', 'nodeWidth', 'nodePadding', 'heightV', 'alignR', 'scheme']) {
    assert.match(html, new RegExp(`<label[^>]*\\bfor="${id}"`), `missing label for ${id}`);
  }
  for (const id of ['dataInput', 'nodeColor', 'linkColor', 'showValues', 'showLinkValues', 'focusToggle']) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
});

test('local assets, manifest and versioned offline shell', () => {
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === 'script' ? map.src : map.href;
    if (!ref) continue;
    if (tag === 'link' && map.rel && !/stylesheet|manifest|icon|apple-touch-icon|canonical/.test(map.rel)) continue;
    if (tag === 'link' && map.rel === 'canonical') continue;
    assert.doesNotMatch(ref, /^https?:\/\//i, `remote asset not allowed: ${ref}`);
    const file = localAsset(ref);
    assert.ok(file, `invalid asset reference: ${ref}`);
    assert.ok(existsSync(file) && statSync(file).isFile(), `missing asset: ${ref}`);
  }
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#070a1f');
  assert.equal(manifest.background_color, '#070a1f');
  assert.match(manifest.name, /Sankey/i);
  for (const icon of manifest.icons) {
    assert.ok(existsSync(localAsset(icon.src)), `missing icon: ${icon.src}`);
  }

  const version = JSON.parse(read('version.json'));
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "sankey-generator"/);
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
  for (const source of [main, ui, render, exp]) {
    for (const match of source.matchAll(/\battr\(\s*['"]class['"]\s*,\s*['"]([^'"]+)['"]/g)) {
      for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
    }
    for (const match of source.matchAll(/className\s*=\s*['"]([^'"]+)['"]/g)) {
      for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
    }
    for (const match of source.matchAll(/classList\.(?:add|remove|toggle)\(\s*['"]([^'"]+)['"]/g)) {
      classes.add(match[1]);
    }
    for (const match of source.matchAll(/class="([^"]+)"/g)) {
      for (const token of match[1].split(/\s+/)) if (/^[A-Za-z][\w-]*$/.test(token)) classes.add(token);
    }
  }
  const missing = [];
  for (const cls of classes) {
    const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`\\.${escaped}(?![\\w-])`).test(css)) missing.push(cls);
  }
  assert.deepEqual(missing.sort(), [], `classes missing from CSS: ${missing.join(', ')}`);

  assert.match(ownCss, /min-height:\s*100dvh/);
  assert.match(ownCss, /--pf-safe-bottom/);
  assert.match(ownCss, /min-height:\s*44px/);
  assert.match(ownCss, /min-height:\s*46px/);
  assert.match(ownCss, /font-size:\s*16px/);
  assert.match(ownCss, /backdrop-filter:\s*blur/);
  assert.match(ownCss, /prefers-reduced-motion/);
  assert.match(ownCss, /prefers-color-scheme|data-theme="light"/);
  assert.doesNotMatch(ownCss, /https?:\/\//);
  assert.doesNotMatch(ownCss, /@import|fonts\.googleapis/i);
});

test('i18n: EN/IT strings aligned and all used keys exist', () => {
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  assert.deepEqual(en, it, 'EN/IT keys not aligned');
  assert.ok(en.length >= 60, `dictionary too small: ${en.length}`);
  for (const key of en) {
    assert.ok(typeof STR.en[key] === 'string' && STR.en[key].trim().length > 0, `empty EN ${key}`);
    assert.ok(typeof STR.it[key] === 'string' && STR.it[key].trim().length > 0, `empty IT ${key}`);
  }
  const used = new Set(htmlKeys);
  for (const source of [main, ui, render]) {
    for (const match of source.matchAll(/\bt\(\s*'([A-Za-z][\w-]*)'/g)) used.add(match[1]);
  }
  for (const key of [
    'alignJustify', 'alignLeft', 'alignRight', 'alignCenter',
    'paletteCategory', 'paletteAurora', 'paletteOcean', 'paletteCandy', 'paletteForest',
    'nodeOne', 'nodeMany', 'flowOne', 'flowMany',
    'errParts', 'errValue', 'errSelf', 'errLib',
    'focusCleared', 'focusIsolated', 'toastPalette',
    'exportGroup', 'exportPngAria', 'exportJpgAria', 'exportSvgAria', 'dataInputAria'
  ]) used.add(key);
  for (const key of used) {
    assert.ok(Object.prototype.hasOwnProperty.call(STR.en, key), `missing EN key: ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(STR.it, key), `missing IT key: ${key}`);
  }
});

test('accessibility and improved behaviour are wired', () => {
  for (const id of [
    'renderBtn', 'dlPng', 'dlJpg', 'dlSvg', 'dataInput', 'preset', 'scheme',
    'nodeWidth', 'nodePadding', 'heightV', 'alignR', 'nodeColor', 'linkColor',
    'autoColor', 'showValues', 'showLinkValues', 'focusToggle', 'resetBtn',
    'errBox', 'dataStats', 'stNodes', 'stLinks', 'stTotal', 'sankeySVG',
    'scroll', 'emptyMsg', 'tip', 'toast', 'modal', 'modalTitle', 'modalBody',
    'modalActions', 'announce', 'colorRow'
  ]) {
    assert.ok(ids.has(id), `missing id: ${id}`);
  }
  assert.match(html, /<svg id="sankeySVG" role="group"/);
  assert.match(html, /id="announce"[^>]*aria-live="polite"/);
  assert.match(html, /id="modal"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(html, /class="pf-sr-only"/);

  assert.match(ui, /focusable/);
  assert.match(ui, /Escape/);
  assert.match(ui, /event\.key !== 'Tab'/);
  assert.match(ui, /lastFocus\.focus\(\)/);

  assert.match(render, /tabindex/);
  assert.match(render, /aria-pressed/);
  assert.match(render, /keydown/);
  assert.match(render, /event\.key === 'Escape'/);
  assert.match(render, /pointerenter/);
  assert.match(render, /classed\('dim'/);

  assert.match(main, /ResizeObserver/);
  assert.match(main, /visibilitychange/);
  assert.match(main, /sk-paused/);
  assert.match(main, /sankey:langchange/);
  assert.match(main, /resetStore\(\)/);
  assert.match(storage, /pf\.sankey\.save\.v1/);
  assert.match(main, /sankey\.png/);
  assert.match(main, /sankey\.jpg/);
  assert.match(main, /sankey\.svg/);
  assert.doesNotMatch(main, /\.\.\/sankey/);
  assert.match(exp, /buildSvgClone/);
  assert.match(exp, /XMLSerializer/);
  assert.match(exp, /canvas\.toBlob/);
});

test('purely local runtime: no CDN references anywhere', () => {
  for (const source of [html, ownCss, main, ui, render, exp, storage]) {
    assert.doesNotMatch(source, /cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare|fonts\.googleapis/i);
  }
  assert.ok(existsSync(join(APP, 'js/vendor/d3.min.js')));
  assert.ok(existsSync(join(APP, 'js/vendor/d3-sankey.min.js')));
  assert.match(read('js/vendor/d3.min.js'), /d3js\.org/);
  assert.match(read('js/vendor/d3-sankey.min.js'), /d3-sankey/);
});
