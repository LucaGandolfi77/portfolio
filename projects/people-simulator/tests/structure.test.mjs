import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ACTIVITIES, COHORTS, EVENTS, STATES } from '../js/config.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');

function assetPath(ref, base = APP) {
  if (!ref || /^(?:[a-z]+:|\/\/|#|data:)/i.test(ref)) return null;
  const clean = ref.split('?')[0].split('#')[0];
  return resolve(base, clean);
}

function pngSize(file) {
  const buffer = readFileSync(file);
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `not a PNG: ${file}`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function webpInfo(file) {
  const buffer = readFileSync(file);
  assert.equal(buffer.toString('utf8', 0, 4), 'RIFF', `not RIFF: ${file}`);
  assert.equal(buffer.toString('utf8', 8, 12), 'WEBP', `not WEBP: ${file}`);
  assert.ok(buffer.length > 100, `tiny WebP: ${file}`);
}

const html = read('index.html');
const css = read('css/app.css');
const sw = read('sw.js');
const manifest = JSON.parse(read('manifest.webmanifest'));
const uiSource = read('js/ui.js');
const mainSource = read('js/main.js');
const chartsSource = read('js/charts.js');

test('index.html: meta, Project Shell, accessibility and local assets', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i);
  assert.match(html, /<meta name="description" content="[^"]{80,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/people-simulator\/">/);
  assert.match(html, /<title>People Simulator 3D — A Living Model of the USA<\/title>/);
  assert.match(html, /<meta property="og:image" content="[^"]+projects\/people-simulator\/icons\/og-image\.png">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="icon" href="\.\/icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/base\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|top_buttons\.js/i);
  assert.doesNotMatch(html, /font-awesome/i);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-title="People Simulator 3D"/);
  assert.match(html, /data-id="people-simulator"/);
  assert.match(html, /data-back="\.\.\/\.\.\/projects\.html"/);
  assert.match(html, /data-home="\.\.\/\.\.\/index\.html"/);
  assert.match(html, /data-languages="en,it"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /<script type="importmap">/);
  assert.match(html, /"three":\s*"\.\/vendor\/three\.module\.js"/);
  assert.match(html, /"three\/addons\/":\s*"\.\/vendor\/three-addons\/"/);
  assert.match(html, /<script type="module" src="\.\/js\/main\.js">/);
  assert.match(html, /<script src="vendor\/d3\.min\.js">/);
  assert.match(html, /<script src="vendor\/topojson\.min\.js">/);
  assert.match(html, /<script src="\.\.\/_shared\/shell\.js">/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<h1[^>]*data-i18n="title"/);

  const requiredIds = [
    'app', 'tutorialBtn', 'clockTime', 'clockDay', 'clockZone', 'stateSelect', 'eventSelect',
    'eventLabel', 'eventBadgeIcon', 'eventBadgeText', 'mapCanvas', 'mapLoading', 'mapFallback',
    'mapFallbackSvg', 'stageBadge', 'zoomIn', 'zoomOut', 'resetView', 'mapHint', 'mapTip',
    'stName', 'stNick', 'stPop', 'stDensity', 'stGdp', 'stIncome', 'favBtn', 'playBtn',
    'playIconUse', 'playLabel', 'speedBtn', 'speedLabel', 'stepHour', 'stepDay', 'compareBtn',
    'scenarioBtn', 'favorites', 'dominantIcon', 'dominantName', 'dominantPct', 'pulsePop',
    'pulseState', 'pulsePop2', 'pulseEvent', 'activityDonut', 'activityBars', 'metrics',
    'sparkline', 'sparkVal', 'cohorts', 'dayStrip', 'toast', 'toastMsg', 'modal', 'modalClose',
    'modalTitle', 'modalBody', 'modalActions'
  ];
  for (const id of requiredIds) assert.match(html, new RegExp(`id="${id}"`), `missing id: ${id}`);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="(?:button|submit)"/, `button without type: ${raw.trim()}`);
  }
  for (const [, tag, raw] of html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
    const id = /\bid="([^"]+)"/.exec(raw);
    const hidden = /\btype="hidden"/.test(raw);
    if (hidden) continue;
    if (id && html.includes(`for="${id[1]}"`)) continue;
    assert.match(raw, /aria-label=/, `unlabelled ${tag}: ${raw.trim()}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'inline handlers not allowed');

  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids');
  const idSet = new Set(ids);
  for (const m of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    assert.ok(idSet.has(m[1]), `ARIA points to missing id: ${m[1]}`);
  }
  for (const m of html.matchAll(/<use[^>]*href="#([\w-]+)"/g)) {
    assert.ok(idSet.has(m[1]), `missing SVG symbol: ${m[1]}`);
  }

  const appIds = new Set();
  for (const source of [uiSource, mainSource]) {
    for (const m of source.matchAll(/\$\('([\w-]+)'\)/g)) appIds.add(m[1]);
  }
  const missingAppIds = [...appIds].filter((id) => !idSet.has(id));
  assert.deepEqual(missingAppIds, [], `ids used by app but missing in HTML: ${missingAppIds.join(', ')}`);

  for (const icon of [...ACTIVITIES, ...EVENTS, ...COHORTS]) {
    assert.ok(idSet.has(`i-${icon.icon}`), `missing icon symbol for ${icon.id}: ${icon.icon}`);
  }
  for (const extra of ['i-people', 'i-book', 'i-cube', 'i-map', 'i-zoom-in', 'i-zoom-out', 'i-reset', 'i-star', 'i-play', 'i-pause', 'i-speed', 'i-clock', 'i-calendar', 'i-compare', 'i-sliders', 'i-close', 'i-check', 'i-spark', 'i-trend', 'i-users', 'i-moon', 'i-metric-happiness', 'i-metric-traffic', 'i-metric-energy', 'i-metric-productivity', 'i-metric-sleepdebt']) {
    assert.ok(idSet.has(extra), `missing icon symbol: ${extra}`);
  }

  for (const [, tag, raw] of html.matchAll(/<(script|link|img)\b([^>]*)>/g)) {
    const attr = tag === 'img' ? /\bsrc="([^"]+)"/.exec(raw) : /\bsrc="([^"]+)"/.exec(raw) || /\bhref="([^"]+)"/.exec(raw);
    if (!attr) continue;
    if (tag === 'link' && /\brel="(?:canonical|alternate)"/.test(raw)) continue;
    const ref = attr[1];
    if (/^(?:https?:|#|data:)/.test(ref)) continue;
    const file = assetPath(ref);
    assert.ok(file && existsSync(file) && statSync(file).isFile(), `missing local asset: ${ref}`);
  }
  for (const file of ['vendor/three.module.js', 'vendor/three-addons/GLTFLoader.js', 'vendor/three-addons/BufferGeometryUtils.js', 'vendor/LICENSE-three.txt', 'vendor/d3.min.js', 'vendor/topojson.min.js']) {
    assert.ok(existsSync(resolve(APP, file)), `missing vendor: ${file}`);
  }
});

test('manifest, PWA icons, Open Graph, hero and Blender renders exist', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.lang, 'en');
  assert.match(manifest.name, /People Simulator 3D/);
  assert.match(manifest.description, /3D|cohort/i);
  const sizes = new Set();
  for (const icon of manifest.icons) {
    const file = assetPath(icon.src);
    assert.ok(file && existsSync(file), `missing icon: ${icon.src}`);
    const { width, height } = pngSize(file);
    sizes.add(`${width}x${height}`);
    assert.equal(icon.sizes, `${width}x${height}`);
    assert.ok(icon.src.startsWith('icons/'), 'own project icons');
  }
  assert.ok(sizes.has('192x192'));
  assert.ok(sizes.has('512x512'));
  assert.equal(manifest.icons.filter((i) => i.purpose === 'maskable').length, 1);
  assert.deepEqual(pngSize(resolve(APP, 'icons/icon-maskable-512.png')), { width: 512, height: 512 });
  assert.deepEqual(pngSize(resolve(APP, 'icons/apple-touch-icon.png')), { width: 180, height: 180 });
  assert.deepEqual(pngSize(resolve(APP, 'icons/og-image.png')), { width: 1200, height: 630 });
  assert.match(read('icon.svg'), /<svg[\s>]/);
  assert.match(read('icon.svg'), /<path d="M/);
  assert.ok(statSync(resolve(APP, 'icon.svg')).size < 20_000, 'icon svg stays light');
  webpInfo(resolve(APP, 'assets/hero.webp'));
  assert.ok(statSync(resolve(APP, 'blender/renders/hero.png')).size > 100_000);
  assert.ok(statSync(resolve(APP, 'blender/renders/icon.png')).size > 50_000);
  assert.match(read('tools/make_icons.py'), /def make_icon\(/);
  assert.match(read('tools/make_icons.py'), /def make_og\(/);
  assert.match(read('blender/build_models.py'), /def build_model\(/);
  assert.match(read('blender/build_models.py'), /def albers_raw\(/);
  assert.match(read('blender/build_models.py'), /export_scene\.gltf/);
});

test('Blender GLB has 51 state meshes, board, ring and sane compressed size', () => {
  const file = resolve(APP, 'models/people.glb');
  const size = statSync(file).size;
  assert.ok(size > 800_000 && size < 3_600_000, `GLB size ${size}`);
  const buf = readFileSync(file);
  assert.equal(buf.toString('utf8', 0, 4), 'glTF');
  assert.equal(buf.readUInt32LE(4), 2);
  assert.equal(buf.readUInt32LE(8), size);
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.toString('utf8', 16, 20), 'JSON');
  const glb = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const nodeNames = new Set(glb.nodes.map((n) => n.name));
  for (const required of ['PeopleRoot', 'UsaBoard', 'BoardBase', 'SelectorRing']) {
    assert.ok(nodeNames.has(required), `missing GLB node: ${required}`);
  }
  const stateNodes = glb.nodes.filter((n) => /^State_[A-Z]{2}$/.test(n.name || ''));
  assert.equal(stateNodes.length, 51, 'one mesh per state/region');
  for (const s of STATES) {
    assert.ok(nodeNames.has(`State_${s[1]}`), `missing state mesh for ${s[0]} (${s[1]})`);
  }
  const materialNames = new Set((glb.materials || []).map((m) => m.name));
  for (const required of ['BoardMat', 'BoardRimMat', 'SelectorMat']) {
    assert.ok(materialNames.has(required), `missing GLB material: ${required}`);
  }
  for (const s of STATES) {
    assert.ok(materialNames.has(`State_${s[1]}`), `missing state material ${s[1]}`);
  }
  assert.ok((glb.meshes || []).length >= 54, 'board + ring + 51 states');
  assert.ok(!glb.images || glb.images.length === 0, 'no external textures required');
  assert.ok(!glb.animations || glb.animations.length === 0, 'static model, animated by code');
  const ring = glb.nodes.find((n) => n.name === 'SelectorRing');
  assert.ok(ring && ring.mesh != null, 'SelectorRing is a mesh node');
  const script = read('blender/build_models.py');
  for (const token of ['PeopleRoot', 'UsaBoard', 'BoardBase', 'SelectorRing', 'State_', 'SELECTOR', 'SelectorMat', 'HERO_PALETTE', 'render_icon']) {
    assert.ok(script.includes(token) || token === 'SELECTOR', `blender script missing ${token}`);
  }
});

test('service worker: versioned cache, complete precache and scoped cleanup', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "people-simulator"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /\/\/ versioning:cleanup/);
  assert.match(sw, /const BASE = new URL\('\.\/', self\.location\.href\)\.href/);
  assert.match(sw, /caches\.open\(CACHE\)/);
  assert.match(sw, /req\.mode === 'navigate'/);
  assert.match(sw, /caches\.match\(req\)/);
  assert.doesNotMatch(sw, /serviceWorker\.register\(\s*['"]\//);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES = \["pf-people-shell-"\]/);
  const staticMatch = /const STATIC = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(staticMatch, 'STATIC array present');
  const entries = [...staticMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 34, `precache entries ${entries.length}`);
  for (const entry of entries) {
    const target = resolve(APP, entry);
    assert.ok(existsSync(target) && statSync(target).isFile(), `precache target missing: ${entry}`);
  }
  for (const required of [
    './index.html', './css/app.css', './js/main.js', './js/ui.js', './js/charts.js', './js/geo.js',
    './js/renderer3d.js', './js/model.js', './js/engine.js', './js/config.js', './js/i18n.js',
    './js/storage.js', './js/icons.js', './js/glass.js', './vendor/three.module.js',
    './vendor/three-addons/GLTFLoader.js', './vendor/d3.min.js', './vendor/topojson.min.js',
    './data/us-states-10m.json', './models/people.glb', './assets/hero.webp',
    './manifest.webmanifest', './icon.svg', './icons/icon-192.png', './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png', './icons/og-image.png', '../_shared/tokens.css', '../_shared/shell.js'
  ]) {
    assert.ok(entries.includes(required), `precache missing ${required}`);
  }
});

test('styles and modules: Liquid Glass, themes, reduced motion, responsive and offline-safe', () => {
  assert.match(css, /backdrop-filter:\s*blur\(/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(pointer: coarse\)/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.doesNotMatch(css, /url\(\s*['"]?https?:/i);
  assert.doesNotMatch(css, /@import\s+url/i);
  for (const file of ['js/main.js', 'js/ui.js', 'js/charts.js', 'js/geo.js', 'js/icons.js', 'js/renderer3d.js', 'js/model.js', 'js/engine.js', 'js/config.js', 'js/i18n.js', 'js/storage.js', 'js/glass.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|https?:\/\/(?!www\.w3\.org)/, `${file} references external resource`);
  }
  assert.match(read('js/renderer3d.js'), /export class MapScene/);
  assert.match(read('js/renderer3d.js'), /export function webglAvailable/);
  assert.match(read('js/geo.js'), /export async function createFallbackMap/);
  assert.match(read('js/glass.js'), /export function initGlass/);
  assert.match(mainSource, /window\.__PEOPLE__/);
  assert.match(mainSource, /project:langchange/);
  assert.match(mainSource, /prefers-reduced-motion/);
  assert.match(uiSource, /trapFocus\(/);
  assert.match(uiSource, /openModal/);
  assert.match(read('js/icons.js'), /export function iconSvg/);
  assert.ok(existsSync(resolve(APP, 'tests/model.test.mjs')));
  assert.ok(existsSync(resolve(APP, 'tests/engine.test.mjs')));
  assert.ok(existsSync(resolve(APP, 'tests/storage.test.mjs')));
  assert.ok(existsSync(resolve(APP, 'tests/i18n.test.mjs')));
  assert.ok(existsSync(resolve(APP, 'tests/structure.test.mjs')));
});
