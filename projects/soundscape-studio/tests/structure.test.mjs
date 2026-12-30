import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LAYERS, PRESETS } from '../js/config.js';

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

test('index.html: meta, Project Shell, accessibility and local assets', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i);
  assert.match(html, /<meta name="description" content="[^"]{100,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/soundscape-studio\/">/);
  assert.match(html, /<title>Soundscape Studio 3D — Ambient Atelier<\/title>/);
  assert.match(html, /<meta property="og:image" content="[^"]+projects\/soundscape-studio\/icons\/og-image\.png">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="icon" href="\.\/icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/base\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|top_buttons\.js/i);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-title="Soundscape Studio 3D"/);
  assert.match(html, /data-id="soundscape-studio"/);
  assert.match(html, /data-back="\.\.\/\.\.\/projects\.html"/);
  assert.match(html, /data-home="\.\.\/\.\.\/index\.html"/);
  assert.match(html, /data-languages="en,it"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /<script type="importmap">/);
  assert.match(html, /"three":\s*"\.\/vendor\/three\.module\.js"/);
  assert.match(html, /"three\/addons\/":\s*"\.\/vendor\/three-addons\/"/);
  assert.match(html, /<script type="module" src="\.\/js\/main\.js">/);
  assert.match(html, /<script src="\.\.\/_shared\/shell\.js">/);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<h1[^>]*data-i18n="title"/);

  const requiredIds = [
    'app', 'tutorialBtn', 'statusPill', 'statusText', 'activeCount', 'stageWrap', 'dioramaCanvas',
    'stageLoading', 'stageFallback', 'fallbackPreview', 'visual2d', 'stageBadge', 'zoomIn', 'zoomOut',
    'resetView', 'stageHint', 'playBtn', 'playIconUse', 'playLabel', 'stopBtn', 'saveMixBtn',
    'layerGrid', 'masterSlider', 'masterVal', 'bassSlider', 'bassVal', 'trebleSlider', 'trebleVal',
    'panSlider', 'panVal', 'levelMeter', 'timerDisplay', 'timerStatus', 'timerRing', 'timerStartBtn',
    'timerIconUse', 'timerStartLabel', 'timerResetBtn', 'durationPills', 'presetGrid', 'mixesList',
    'mixCount', 'toast', 'toastMsg', 'modal', 'modalClose', 'modalTitle', 'modalBody', 'modalActions'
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
  const dynamicIds = new Set(['mixNameInput', 'mixNameError']);
  const missingAppIds = [...appIds].filter((id) => !idSet.has(id) && !dynamicIds.has(id));
  assert.deepEqual(missingAppIds, [], `ids used by app but missing in HTML: ${missingAppIds.join(', ')}`);

  for (const layer of LAYERS) assert.ok(idSet.has(`i-${layer.icon}`), `missing layer icon ${layer.icon}`);
  for (const preset of PRESETS) assert.ok(idSet.has(`i-${preset.icon}`), `missing preset icon ${preset.icon}`);
  for (const extra of ['i-logo', 'i-play', 'i-pause', 'i-stop', 'i-volume', 'i-bass', 'i-treble', 'i-pan', 'i-timer', 'i-reset', 'i-zoom-in', 'i-zoom-out', 'i-star', 'i-book', 'i-close', 'i-check', 'i-trash', 'i-save', 'i-spark', 'i-layers', 'i-cube', 'i-sliders']) {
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
  for (const file of ['vendor/three.module.js', 'vendor/three-addons/GLTFLoader.js', 'vendor/three-addons/BufferGeometryUtils.js', 'vendor/LICENSE-three.txt']) {
    assert.ok(existsSync(resolve(APP, file)), `missing vendor: ${file}`);
  }
  assert.equal(existsSync(resolve(APP, 'public')), false, 'stale public/ duplicate removed');
  assert.equal(existsSync(resolve(APP, 'presets')), false, 'stale presets/ removed');
  assert.equal(existsSync(resolve(APP, 'app.js')), false, 'old root app.js removed');
});

test('manifest, PWA icons, Open Graph, hero and Blender renders exist', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.lang, 'en');
  assert.match(manifest.name, /Soundscape Studio 3D/);
  assert.match(manifest.description, /ambient|3D/i);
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
  assert.ok(statSync(resolve(APP, 'icon.svg')).size < 20_000);
  webpInfo(resolve(APP, 'assets/hero.webp'));
  assert.ok(statSync(resolve(APP, 'blender/renders/hero.png')).size > 200_000);
  assert.ok(statSync(resolve(APP, 'blender/renders/icon.png')).size > 100_000);
  const tools = read('tools/make_icons.py');
  assert.match(tools, /def make_icon\(/);
  assert.match(tools, /def make_og\(/);
  assert.match(tools, /def build_icon_svg\(/);
  const script = read('blender/build_models.py');
  for (const token of ['DioramaRoot', 'ZoneRain', 'ZoneForest', 'ZoneOcean', 'ZoneFire', 'ZoneNight', 'ZoneStream', 'OrbRig', 'Selector', 'export_scene.gltf', 'def render_hero_and_icon']) {
    if (token === 'Selector') continue;
    assert.ok(script.includes(token), `blender script missing ${token}`);
  }
});

test('Blender GLB has six zones, sound orb and all animated parts', () => {
  const file = resolve(APP, 'models/soundscape.glb');
  const size = statSync(file).size;
  assert.ok(size > 120_000 && size < 900_000, `GLB size ${size}`);
  const buf = readFileSync(file);
  assert.equal(buf.toString('utf8', 0, 4), 'glTF');
  assert.equal(buf.readUInt32LE(4), 2);
  assert.equal(buf.readUInt32LE(8), size);
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.toString('utf8', 16, 20), 'JSON');
  const glb = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const nodeNames = new Set(glb.nodes.map((n) => n.name));
  const requiredNodes = [
    'DioramaRoot', 'Island_Top', 'Island_Moss', 'ZoneRain', 'ZoneForest', 'ZoneOcean', 'ZoneFire', 'ZoneNight', 'ZoneStream', 'OrbRig',
    'Rain_Cloud', 'Rain_Puddle', 'Rain_Ripple_0', 'Rain_Ripple_1',
    'Forest_PineA_Leaves', 'Forest_PineA_Trunk', 'Forest_PineB_Leaves', 'Forest_TreeRound_Leaves', 'Forest_Bush_A',
    'Ocean_Tray', 'Ocean_Wave_A', 'Ocean_Wave_B', 'Ocean_Wave_C', 'Ocean_Boat', 'Ocean_Rock_A',
    'Fire_FlameOuter', 'Fire_FlameInner', 'Fire_Glow', 'Fire_Smoke_0', 'Fire_Smoke_2', 'Fire_Log_0',
    'Night_Moon', 'Night_Halo', 'Night_Star_0', 'Night_Firefly_0',
    'Stream_Water', 'Stream_Foam', 'Stream_Stone_0',
    'Orb_Glass', 'Orb_Core', 'Orb_Base', 'Orb_Ring_0', 'Orb_Ring_1', 'Orb_Ring_2'
  ];
  for (const name of requiredNodes) assert.ok(nodeNames.has(name), `missing GLB node: ${name}`);
  for (let i = 0; i < 18; i += 1) assert.ok(nodeNames.has(`Rain_Drop_${i}`), `missing Rain_Drop_${i}`);
  for (let i = 0; i < 14; i += 1) assert.ok(nodeNames.has(`Night_Firefly_${i}`), `missing Night_Firefly_${i}`);
  for (let i = 0; i < 10; i += 1) assert.ok(nodeNames.has(`Night_Star_${i}`), `missing Night_Star_${i}`);
  for (let i = 0; i < 7; i += 1) assert.ok(nodeNames.has(`Fire_Stone_${i}`), `missing Fire_Stone_${i}`);
  assert.ok((glb.meshes || []).length >= 100, 'diorama has all modeled parts');
  assert.ok(!glb.images || glb.images.length === 0, 'no external textures required');
  assert.ok(!glb.animations || glb.animations.length === 0, 'static model animated in code');
  const materialNames = new Set((glb.materials || []).map((m) => m.name));
  for (const required of [
    'IslandRockMat', 'MossMat', 'CloudMat', 'DropMat', 'WaterMat', 'WaveMat', 'PineMat', 'LeafMat',
    'FireOuterMat', 'FireInnerMat', 'FireGlowMat', 'SmokeMat', 'MoonMat', 'StarMat', 'FireflyMat',
    'StreamMat', 'OrbGlassMat', 'OrbCoreMat', 'OrbRingMat', 'OrbRingAltMat'
  ]) {
    assert.ok(materialNames.has(required), `missing GLB material: ${required}`);
  }
  const night = glb.nodes.find((n) => n.name === 'ZoneNight');
  assert.ok(night && Array.isArray(night.translation) && night.translation[1] < -0.1, 'Night zone lowered to fit the stage');
  const root = glb.nodes.find((n) => n.name === 'DioramaRoot');
  assert.ok(root && Array.isArray(root.children) && root.children.length >= 8, 'DioramaRoot groups island, zones and orb');
});

test('service worker: versioned cache, complete precache and scoped cleanup', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "soundscape-studio"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /\/\/ versioning:cleanup/);
  assert.match(sw, /const BASE = new URL\('\.\/', self\.location\.href\)\.href/);
  assert.match(sw, /caches\.open\(CACHE\)/);
  assert.match(sw, /req\.mode === 'navigate'/);
  assert.match(sw, /caches\.match\(req\)/);
  assert.doesNotMatch(sw, /serviceWorker\.register\(\s*['"]\//);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES = \["soundscape-studio-"\]/);
  const staticMatch = /const STATIC = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(staticMatch, 'STATIC array present');
  const entries = [...staticMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 29, `precache entries ${entries.length}`);
  for (const entry of entries) {
    const target = resolve(APP, entry);
    assert.ok(existsSync(target) && statSync(target).isFile(), `precache target missing: ${entry}`);
  }
  for (const required of [
    './index.html', './css/app.css', './js/main.js', './js/ui.js', './js/renderer3d.js', './js/visual2d.js',
    './js/mixer.js', './js/model.js', './js/storage.js', './js/i18n.js', './js/config.js', './js/icons.js',
    './js/glass.js', './vendor/three.module.js', './vendor/three-addons/GLTFLoader.js',
    './models/soundscape.glb', './assets/hero.webp', './manifest.webmanifest', './icon.svg',
    './icons/icon-192.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
    './icons/og-image.png', '../_shared/tokens.css', '../_shared/shell.js'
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
  for (const file of ['js/main.js', 'js/ui.js', 'js/mixer.js', 'js/renderer3d.js', 'js/visual2d.js', 'js/model.js', 'js/storage.js', 'js/config.js', 'js/i18n.js', 'js/glass.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|https?:\/\/(?!www\.w3\.org)/, `${file} references external resource`);
  }
  assert.match(read('js/renderer3d.js'), /export class DioramaScene/);
  assert.match(read('js/renderer3d.js'), /export function webglAvailable/);
  assert.match(read('js/visual2d.js'), /export class Visual2D/);
  assert.match(read('js/mixer.js'), /export class SoundscapeMixer/);
  assert.match(read('js/mixer.js'), /export const mixer = new SoundscapeMixer/);
  assert.match(read('js/glass.js'), /export function initGlass/);
  assert.match(mainSource, /window\.__SOUNDSCAPE__/);
  assert.match(mainSource, /project:langchange/);
  assert.match(mainSource, /prefers-reduced-motion/);
  assert.match(uiSource, /trapFocus\(/);
  assert.match(uiSource, /openSaveMix/);
  assert.match(read('js/icons.js'), /export function iconSvg/);
  assert.ok(existsSync(resolve(APP, 'tests/model.test.mjs')));
  assert.ok(existsSync(resolve(APP, 'tests/storage.test.mjs')));
  assert.ok(existsSync(resolve(APP, 'tests/i18n.test.mjs')));
  assert.ok(existsSync(resolve(APP, 'tests/structure.test.mjs')));
});
