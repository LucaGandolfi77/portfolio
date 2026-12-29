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
const fractal = read('js/fractal.js');
const camera = read('js/camera.js');
const storage = read('js/storage.js');
const i18n = read('js/i18n.js');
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
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/sierpinski\/index\.html">/);
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-id="sierpinski-explorer"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /data-languages="en,it"/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|top_buttons\.js|cdn\.jsdelivr|unpkg\.com/i);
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
  assert.match(html, /id="cv"[^>]*tabindex="0"/);
  assert.match(html, /id="cv"[^>]*aria-label=/);
});

test('index.html: unique ids, labels and JS references exist', () => {
  const all = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(all).size, all.length, 'duplicate ids');

  const refs = new Set();
  for (const source of [ui, main]) {
    for (const match of source.matchAll(/\$\(['"]([\w-]+)['"]\)/g)) refs.add(match[1]);
    for (const match of source.matchAll(/getElementById\(['"]([\w-]+)['"]\)/g)) refs.add(match[1]);
  }
  const dynamic = new Set(['pv-' + 'k']);
  const missing = [...refs].filter((id) => !ids.has(id) && !dynamic.has(id)).sort();
  assert.deepEqual(missing, [], `ids used by JS but missing in HTML: ${missing.join(', ')}`);
  for (const match of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const id of match[1].split(/\s+/)) assert.ok(ids.has(id), `ARIA reference to missing id: ${id}`);
  }
  for (const match of html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)) {
    assert.ok(ids.has(match[1]), `label for missing id: ${match[1]}`);
  }
  for (const id of ['glowRange', 'symRange', 'qualitySel', 'blendSel', 'bgSel']) {
    assert.match(html, new RegExp(`<label[^>]*\\bfor="${id}"`), `missing label for ${id}`);
  }
  assert.match(ui, /label for="\$\{id\}"/, 'dynamic parameter labels must be associated');
  for (const id of ['sheet', 'sheetHandle', 'sheetBody', 'cv', 'hud', 'howBtn', 'langBtn',
    'formTabs', 'presetChips', 'favChips', 'paramsBox', 'palRow', 'glowRange', 'glowVal',
    'symRange', 'symVal', 'qualitySel', 'blendSel', 'bgSel', 'spinBtn', 'revealBtn',
    'randomBtn', 'saveBtn', 'favBtn', 'resetCamBtn', 'pngBtn', 'svgBtn', 'copyBtn',
    'pauseBtn', 'resetSettingsBtn', 'toast', 'modal', 'modalTitle', 'modalBody', 'modalActions']) {
    assert.ok(ids.has(id), `missing id: ${id}`);
  }
  assert.match(html, /role="tablist"/);
  assert.equal((html.match(/role="tab"/g) || []).length, 4);
  assert.equal((html.match(/role="tabpanel"/g) || []).length, 4);
  assert.match(html, /id="sheetHandle"[^>]*aria-expanded="true"/);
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
  assert.match(manifest.name, /Fractal|Sierpinski/i);
  for (const icon of manifest.icons) {
    assert.ok(existsSync(localAsset(icon.src)), `missing icon: ${icon.src}`);
  }

  const version = JSON.parse(read('version.json'));
  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "sierpinski-explorer"/);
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
  for (const source of [main, ui, render]) {
    for (const match of source.matchAll(/class="([^"]+)"/g)) {
      const clean = match[1].replace(/\$\{[^}]*\}/g, ' ').replace(/'[^']*'/g, ' ');
      for (const token of clean.split(/\s+/)) if (/^[A-Za-z][\w-]*$/.test(token)) classes.add(token);
    }
    for (const match of source.matchAll(/className\s*=\s*['"]([^'"]+)['"]/g)) {
      for (const token of match[1].split(/\s+/)) if (token) classes.add(token);
    }
    for (const match of source.matchAll(/classList\.(?:add|remove|toggle)\(\s*['"]([^'"]+)['"]/g)) {
      classes.add(match[1]);
    }
  }
  const explicit = ['ftab', 'active', 'chip', 'pal', 'tgl', 'led', 'on', 'btn', 'primary', 'ghost',
    'hidden', 'show', 'dragging', 'fo-modal-open', 'sw', 'pv', 'hint', 'prow', 'grip', 'glass'];
  explicit.forEach((cls) => classes.add(cls));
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
  assert.match(ownCss, /#02030a/, 'canvas stage stays dark');
  assert.doesNotMatch(ownCss, /https?:\/\//);
  assert.doesNotMatch(ownCss, /@import|fonts\.googleapis/i);
});

test('i18n: EN/IT strings aligned and all used keys exist', () => {
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  assert.deepEqual(en, it, 'EN/IT keys not aligned');
  assert.ok(en.length >= 65, `dictionary too small: ${en.length}`);
  for (const key of en) {
    assert.ok(typeof STR.en[key] === 'string' && STR.en[key].trim().length > 0, `empty EN ${key}`);
    assert.ok(typeof STR.it[key] === 'string' && STR.it[key].trim().length > 0, `empty IT ${key}`);
  }
  assert.doesNotMatch(STR.it.pinch + STR.it.howText, /pizza/i, 'Italian pinch typo');
  const used = new Set(htmlKeys);
  for (const source of [main, ui, render, i18n]) {
    for (const match of source.matchAll(/\bt\(\s*'([A-Za-z][\w-]*)'/g)) used.add(match[1]);
  }
  for (const key of [
    'noRepeat', 'orbitTrap', 'pauseChaos', 'resumeChaos', 'favEmpty',
    'resetTitle', 'resetConfirm', 'resetDone', 'favoriteAdded', 'favoriteRemoved',
    'presetSaved', 'exportEmpty', 'svgTooLarge', 'copyFail', 'auto',
    'quality', 'high', 'medium', 'low'
  ]) {
    if (Object.prototype.hasOwnProperty.call(STR.en, key)) used.add(key);
  }
  for (const key of used) {
    assert.ok(Object.prototype.hasOwnProperty.call(STR.en, key), `missing EN key: ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(STR.it, key), `missing IT key: ${key}`);
  }
});

test('performance, accessibility and improved behaviour are wired', () => {
  assert.match(render, /Path2D/);
  assert.match(render, /paletteCache/);
  assert.match(render, /glowBudget/);
  assert.match(render, /cacheMatches/);
  assert.match(render, /ensureCache/);
  assert.match(render, /ensureChaos/);
  assert.match(render, /ensureBackground/);
  assert.match(render, /GLOW_SCALE/);
  assert.match(render, /drawCount/);
  assert.match(render, /transient/);
  assert.match(render, /shadowBlur/);
  assert.match(render, /Chaos/);

  assert.match(main, /function requestFrame/);
  assert.match(main, /needsDraw/);
  assert.match(main, /visibilitychange/);
  assert.match(main, /chaosBatch/);
  assert.match(main, /QUALITY_CAPS/);
  assert.match(main, /chaosPaused/);
  assert.match(main, /__fractalDebug/);
  assert.match(main, /history\.replaceState/);
  assert.match(main, /fallbackCopy/);
  assert.match(main, /resetSettings/);
  assert.doesNotMatch(main, /setInterval\(/, 'no polling interval');
  assert.equal((main.match(/requestAnimationFrame\(frame\)/g) || []).length, 1, 'single on-demand rAF entry');
  assert.match(main, /renderer\.setQuality/);
  assert.match(main, /cv\.addEventListener\('keydown'/);
  assert.match(main, /ArrowLeft/);
  assert.match(main, /toggleSpin/);
  assert.match(main, /isChaos = \(\) => form\.id === 'chaos' \|\| form\.id === 'sierpinski'/);

  assert.match(camera, /cancelAnim/);
  assert.match(camera, /return false/);
  assert.match(fractal, /export function chaosBatch/);
  assert.match(fractal, /export function maxDepthFor/);
  assert.match(storage, /sanitizeSettings/);
  assert.match(storage, /QUALITIES/);
  assert.match(storage, /pf\.fractal\.save\.v2/);
  assert.match(i18n, /pf\.lang/);
  assert.match(i18n, /data-i18n-aria/);

  assert.match(ui, /focusable/);
  assert.match(ui, /Escape/);
  assert.match(ui, /event\.key !== 'Tab'/);
  assert.match(ui, /aria-selected/);
  assert.match(ui, /setPauseState/);
  assert.match(ui, /QUALITIES|qualitySel/);
  assert.match(ui, /\.stab-row/);
});

test('purely local runtime: no CDN references anywhere', () => {
  for (const source of [html, ownCss, main, ui, render, storage]) {
    assert.doesNotMatch(source, /cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare|fonts\.googleapis/i);
  }
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
});
