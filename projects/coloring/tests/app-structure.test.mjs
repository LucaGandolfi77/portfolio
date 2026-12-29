import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { dictKeys, initLang, t, templateName } from '../js/i18n.js';
import { BUILTIN_TEMPLATES, CATEGORY_ORDER } from '../js/templates-builtin.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(join(APP, file), 'utf8');

const html = read('index.html');
const app = read('js/app.js');
const css = [
  read('css/app.css'),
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

function pngSize(file) {
  const buffer = readFileSync(file);
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
const htmlKeys = [...html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)].map(
  (match) => match[1]
);

test('index.html: structure, meta and basic accessibility', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/i);
  assert.match(html, /<meta name="theme-color" content="#070a1f">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/coloring\/">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<noscript>/);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="coloring-studio"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="en,it"/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|top_buttons\.js/i);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="button"|type="submit"/, `button without type: ${raw.trim()}`);
  }
  for (const [raw] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(raw, /\brel="[^"]*noopener/, `target blank without noopener: ${raw}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'inline handlers are not allowed');
});

test('index.html: unique ids, controller references and ARIA targets', () => {
  const all = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(all).size, all.length, 'duplicate ids');

  const refs = new Set();
  for (const file of ['js/app.js', 'js/scene.js']) {
    const source = read(file);
    for (const match of source.matchAll(/\$\('#([\w-]+)'/g)) refs.add(match[1]);
    for (const match of source.matchAll(/getElementById\('([\w-]+)'\)/g)) refs.add(match[1]);
  }
  const missing = [...refs].filter((id) => !ids.has(id)).sort();
  assert.deepEqual(missing, [], `ids used by JS but missing in HTML: ${missing.join(', ')}`);

  for (const match of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    assert.ok(ids.has(match[1]), `ARIA reference to missing id: ${match[1]}`);
  }
});

test('local assets, manifest PWA and icons', () => {
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === 'script' ? map.src : map.href;
    if (!ref) continue;
    if (tag === 'link' && map.rel && !/stylesheet|manifest|icon|apple-touch-icon/.test(map.rel)) continue;
    const file = localAsset(ref);
    assert.ok(file, `remote asset not allowed: ${ref}`);
    assert.ok(existsSync(file) && statSync(file).isFile(), `missing asset: ${ref}`);
  }

  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#070a1f');
  assert.equal(manifest.background_color, '#070a1f');
  assert.match(manifest.description, /Coloring/i);

  const sizes = new Set();
  for (const icon of manifest.icons.filter((entry) => entry.type === 'image/png')) {
    const file = localAsset(icon.src);
    assert.ok(file && existsSync(file), `missing icon: ${icon.src}`);
    const { width, height } = pngSize(file);
    assert.equal(`${width}x${height}`, icon.sizes);
    sizes.add(icon.sizes);
  }
  assert.ok(sizes.has('192x192'));
  assert.ok(sizes.has('512x512'));
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable' && icon.sizes === '512x512'));
  assert.ok(manifest.icons.some((icon) => icon.type === 'image/svg+xml'));
  assert.match(read('icon.svg'), /viewBox="0 0 512 512"/);
  assert.ok(existsSync(join(APP, 'icons/og-image.png')));
});

test('service worker: versioned shell and complete module graph', () => {
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "coloring-studio"/);
  assert.match(sw, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--/);
  assert.match(sw, /var CACHE = __VERSIONED_CACHE_NAME/);
  assert.match(sw, /coloring-v2/);
  for (const event of ['install', 'activate', 'fetch']) {
    assert.match(sw, new RegExp(`addEventListener\\('${event}'`));
  }
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /cache\.addAll\(CORE\)/);
  assert.match(sw, /response\.status === 200/);

  const list = sw.match(/var CORE = \[([\s\S]*?)\];/);
  assert.ok(list, 'CORE list missing');
  const core = new Set([...list[1].matchAll(/'([^']+)'/g)].map((match) => posix.normalize(match[1])));
  const expected = new Set();
  for (const [, tag, raw] of html.matchAll(/<(script|link)\b([^>]*)>/g)) {
    const map = attrs(raw);
    const ref = tag === 'script' ? map.src : map.href;
    if (!ref) continue;
    if (tag === 'link' && map.rel && !/stylesheet|manifest|icon|apple-touch-icon/.test(map.rel)) continue;
    expected.add(posix.normalize(ref));
  }
  const modules = ['js/app.js'];
  const seen = new Set();
  while (modules.length) {
    const rel = modules.pop();
    if (seen.has(rel)) continue;
    seen.add(rel);
    expected.add(rel);
    for (const match of read(rel).matchAll(/from\s+'(\.\.?\/[^']+)'/g)) {
      modules.push(posix.normalize(posix.join(posix.dirname(rel), match[1])));
    }
  }
  for (const asset of expected) {
    assert.ok(core.has(asset), `asset missing from SW CORE: ${asset}`);
    const file = localAsset(asset);
    assert.ok(file && existsSync(file), `asset referenced but missing: ${asset}`);
  }
  for (const asset of [
    './templates.js',
    './assets/blender/state-idle.webp',
    './assets/blender/state-active.webp',
    './assets/blender/state-saved.webp',
    './assets/blender/state-error.webp'
  ]) {
    assert.ok(core.has(posix.normalize(asset)), `SW CORE missing ${asset}`);
  }
});

test('CSS covers all HTML/JS classes and mobile requirements', () => {
  const classes = new Set();
  for (const match of html.matchAll(/class="([^"]+)"/g)) {
    for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
  }
  for (const match of app.matchAll(/className\s*=\s*['"]([^'"]+)['"]/g)) {
    for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
  }
  for (const match of app.matchAll(/classList\.(?:add|remove|toggle)\(\s*['"]([^'"]+)['"]/g)) {
    classes.add(match[1]);
  }
  for (const match of app.matchAll(/class="([^"]+)"/g)) {
    for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
  }
  const missing = [];
  for (const cls of classes) {
    const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`\\.${escaped}(?![\\w-])`).test(css)) missing.push(cls);
  }
  assert.deepEqual(missing.sort(), [], `classes missing from CSS: ${missing.join(', ')}`);

  const own = read('css/app.css');
  assert.match(own, /min-height:\s*100dvh/);
  assert.match(own, /--pf-safe-bottom/);
  assert.match(own, /min-height:\s*44px/);
  assert.match(own, /font-size:\s*16px/);
  assert.doesNotMatch(own, /https?:\/\//);
  assert.doesNotMatch(own, /@import|fonts\.googleapis/i);
});

test('i18n: full EN/IT parity and all used keys', () => {
  const en = dictKeys('en');
  const it = dictKeys('it');
  assert.deepEqual(en.slice().sort(), it.slice().sort(), 'EN/IT keys are not aligned');
  assert.ok(en.length >= 80, `dictionary too small: ${en.length}`);
  for (const lang of ['en', 'it']) {
    initLang(lang);
    for (const key of en) assert.ok(String(t(key)).trim().length > 0, `empty translation ${lang}: ${key}`);
    assert.equal(typeof templateName('dog', 'Dog'), 'string');
  }
  initLang('it');
  assert.equal(templateName('dog', 'Dog'), 'Cane');
  initLang('en');
  assert.equal(templateName('dog', 'Dog'), 'Dog');

  const required = new Set(htmlKeys);
  for (const match of app.matchAll(/\bt\(\s*'([A-Za-z][\w-]*)'\s*[,)]/g)) required.add(match[1]);
  for (const key of [
    'sceneStateIdle', 'sceneStateActive', 'sceneStateSaved', 'sceneStateError',
    'favoriteAdd', 'favoriteRemove', 'photoSize', 'photoEmpty', 'photoType',
    'templateCount', 'templateCountOne', 'categoryAll', 'categoryBuildings'
  ]) required.add(key);
  for (const category of CATEGORY_ORDER) required.add('category' + category);
  for (const key of required) {
    assert.ok(en.includes(key), `missing EN key: ${key}`);
    assert.ok(it.includes(key), `missing IT key: ${key}`);
  }
});

test('templates: built-ins and library expose 72 drawable pages', () => {
  const ctx = { window: {} };
  // Evaluate the plain IIFE library without DOM.
  new Function('window', read('templates.js'))(ctx.window);
  const library = ctx.window.COLORING_LIBRARY;
  const total = Object.keys(BUILTIN_TEMPLATES).length + Object.keys(library).length;
  assert.equal(total, 72);
  for (const [key, template] of Object.entries(BUILTIN_TEMPLATES)) {
    assert.ok(template.name && template.icon && template.category, `incomplete builtin ${key}`);
    assert.equal(typeof template.draw, 'function');
  }
  for (const [key, template] of Object.entries(library)) {
    assert.ok(template.name && template.icon && template.category, `incomplete library template ${key}`);
    assert.ok(Array.isArray(template.paths) && template.paths.length > 0, `empty paths for ${key}`);
  }
});
