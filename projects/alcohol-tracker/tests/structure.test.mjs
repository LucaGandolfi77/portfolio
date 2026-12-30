import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DRINKS, FOODS } from '../js/drinks.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');
const rootRead = (rel) => readFileSync(resolve(APP, '..', '..', rel), 'utf8');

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
  assert.ok(buffer.length > 100);
}

const html = read('index.html');
const app = read('js/app.js');
const css = read('css/app.css');
const sw = read('sw.js');
const manifest = JSON.parse(read('manifest.webmanifest'));

test('index.html: meta, Project Shell, accessibility and local assets', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="it" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i);
  assert.match(html, /<meta name="description" content="[^"]{80,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/alcohol-tracker\/">/);
  assert.match(html, /<meta property="og:image" content="[^"]+icons\/og-image\.png">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/base\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|top_buttons\.js/i);
  assert.doesNotMatch(html, /font-awesome/i);

  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-title="AlcoTracker"/);
  assert.match(html, /data-id="alcohol-tracker"/);
  assert.match(html, /data-languages="it,en"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /<script type="importmap">/);
  assert.match(html, /"three":\s*"\.\/vendor\/three\.module\.js"/);
  assert.match(html, /"three\/addons\/":\s*"\.\/vendor\/three-addons\/"/);
  assert.match(html, /<script type="module" src="\.\/js\/app\.js">/);

  const requiredIds = [
    'app', 'profileCard', 'profileBar', 'mainGrid', 'weight', 'height', 'age', 'metab', 'saveProfile',
    'tabDashboard', 'tabTimeline', 'dashboardView', 'timelineView', 'stageCanvas', 'stageLoading',
    'stageFallback', 'stageReset', 'liquidFill', 'bacNow', 'bacState', 'driveBox', 'driveTitle', 'driveTime',
    'mPeak', 'mSober', 'mGrams', 'mUA', 'mCount', 'chart', 'chartHover', 'chartTip', 'chartSummary',
    'when', 'whenNow', 'foodSel', 'addFood', 'drinkSearch', 'drinkCats', 'drinkGrid', 'items',
    'repeatBtn', 'clearAll', 'tlCanvas', 'tlWrap', 'tlDrop', 'favChips', 'tlDrinkChips', 'tlFoodChips',
    'tlQuickItem', 'tlQuickWhen', 'tlQuickAdd', 'tlAgenda', 'toast', 'toastMsg', 'toastBtn',
    'underage', 'underageEdit', 'infoModal', 'infoOk', 'settingsModal', 'limitSelect', 'qualitySelect',
    'motionCheck', 'exportBtn', 'importBtn', 'importInput', 'resetDataBtn', 'settingsDone',
    'customModal', 'customName', 'customVol', 'customAbv', 'customError', 'customSave',
    'confirmModal', 'confirmTitle', 'confirmText', 'confirmCancel', 'confirmOk'
  ];
  for (const id of requiredIds) assert.match(html, new RegExp(`id="${id}"`), `missing id: ${id}`);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="(?:button|submit)"/, `button without type: ${raw.trim()}`);
  }
  // Form controls must be labelled (label[for] or aria-label).
  for (const [, tag, raw] of html.matchAll(/<(input|select)\b([^>]*)>/g)) {
    const id = /\bid="([^"]+)"/.exec(raw);
    const hidden = /\btype="file"/.test(raw);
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
  for (const m of html.matchAll(/<use href="#([\w-]+)"/g)) {
    assert.ok(idSet.has(m[1]), `missing SVG symbol: ${m[1]}`);
  }
  const appIds = new Set();
  for (const m of app.matchAll(/\$\('([\w-]+)'\)/g)) appIds.add(m[1]);
  const missingAppIds = [...appIds].filter((id) => !idSet.has(id));
  assert.deepEqual(missingAppIds, [], `ids used by app.js but missing in HTML: ${missingAppIds.join(', ')}`);

  for (const [, tag, raw] of html.matchAll(/<(script|link|img)\b([^>]*)>/g)) {
    const attr = tag === 'img' ? /\bsrc="([^"]+)"/.exec(raw) : /\bsrc="([^"]+)"/.exec(raw) || /\bhref="([^"]+)"/.exec(raw);
    if (!attr) continue;
    if (tag === 'link' && /\brel="(?:canonical|alternate)"/.test(raw)) continue;
    const ref = attr[1];
    if (/^(?:https?:|#|data:)/.test(ref)) continue;
    const file = assetPath(ref);
    assert.ok(file && existsSync(file) && statSync(file).isFile(), `missing local asset: ${ref}`);
  }
  // Importmap targets exist.
  assert.ok(existsSync(resolve(APP, 'vendor/three.module.js')));
  assert.ok(existsSync(resolve(APP, 'vendor/three-addons/GLTFLoader.js')));
  assert.ok(existsSync(resolve(APP, 'vendor/three-addons/BufferGeometryUtils.js')));
  assert.ok(existsSync(resolve(APP, 'vendor/LICENSE-three.txt')));
});

test('manifest, PWA icons, Open Graph and Blender assets exist', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.lang, 'it');
  assert.match(manifest.name, /AlcoTracker 3D/);
  assert.match(manifest.description, /Widmark|tasso alcolemico/i);
  const sizes = new Set();
  for (const icon of manifest.icons) {
    const file = assetPath(icon.src);
    assert.ok(file && existsSync(file), `missing icon: ${icon.src}`);
    const { width, height } = pngSize(file);
    sizes.add(`${width}x${height}`);
    assert.equal(icon.sizes, `${width}x${height}`);
    assert.ok(icon.src.startsWith('icons/'), 'own project icons, not shared portfolio icons');
  }
  assert.ok(sizes.has('192x192'));
  assert.ok(sizes.has('512x512'));
  assert.equal(manifest.icons.filter((i) => i.purpose === 'maskable').length, 1);
  assert.deepEqual(pngSize(resolve(APP, 'icons/apple-touch-icon.png')), { width: 180, height: 180 });
  assert.deepEqual(pngSize(resolve(APP, 'icons/og-image.png')), { width: 1200, height: 630 });
  assert.match(read('icon.svg'), /<svg[\s>]/);

  webpInfo(resolve(APP, 'assets/hero.webp'));
  for (const name of ['beer', 'wine', 'sparkling', 'cocktail', 'spirits', 'shot', 'liqueur']) {
    webpInfo(resolve(APP, `assets/drinks/${name}.webp`));
  }
  for (const drink of DRINKS) {
    assert.ok(existsSync(resolve(APP, drink.img)), `missing drink image for ${drink.id}: ${drink.img}`);
  }
  assert.ok(DRINKS.length >= 15);
  assert.equal(new Set(DRINKS.map((d) => d.id)).size, DRINKS.length);
  assert.equal(FOODS.length, 4);
  assert.ok(existsSync(resolve(APP, 'tools/make_icons.py')));
  assert.match(read('tools/make_icons.py'), /make_icon\(/);
  assert.ok(existsSync(resolve(APP, 'blender/build_models.py')));
  assert.ok(existsSync(resolve(APP, 'blender/renders/bar.png')));
});

test('Blender GLB has the expected nodes, materials and sane size', () => {
  const file = resolve(APP, 'models/bar.glb');
  const size = statSync(file).size;
  assert.ok(size > 100_000 && size < 2_000_000, `GLB size ${size}`);
  const buf = readFileSync(file);
  assert.equal(buf.toString('utf8', 0, 4), 'glTF');
  assert.equal(buf.readUInt32LE(4), 2);
  assert.equal(buf.readUInt32LE(8), size);
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.toString('utf8', 16, 20), 'JSON');
  const glb = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const nodeNames = new Set(glb.nodes.map((n) => n.name));
  for (const required of [
    'AlcoRoot', 'Glass', 'Liquid', 'LiquidSurface', 'LimitRing', 'Ice_0', 'Ice_1', 'Ice_2',
    'Bottle', 'BottleLabel', 'BottleCap', 'Coaster', 'CoasterRing', 'Key', 'KeyLED', 'LimeRind', 'Jigger'
  ]) {
    assert.ok(nodeNames.has(required), `missing GLB node: ${required}`);
  }
  const materialNames = new Set((glb.materials || []).map((m) => m.name));
  for (const mat of ['GlassMat', 'LiquidMat', 'SurfaceMat', 'LimitRingMat', 'KeyLEDMat', 'IceMat']) {
    assert.ok(materialNames.has(mat), `missing GLB material: ${mat}`);
  }
  assert.ok((glb.meshes || []).length >= 20, 'GLB has enough modeled parts');
  assert.ok(!glb.images || glb.images.length === 0, 'no external textures required');
  const liquid = glb.nodes.find((n) => n.name === 'Liquid');
  const glass = glb.nodes.find((n) => n.name === 'Glass');
  assert.ok(liquid && liquid.translation, 'Liquid node has translation');
  assert.ok(glass && glass.translation, 'Glass node has translation');
  assert.ok(liquid.translation[1] > 0.1 && liquid.translation[1] < 0.2, 'liquid base near glass bottom');
  const text = read('blender/build_models.py');
  for (const name of ['Glass', 'Liquid', 'LiquidSurface', 'LimitRing', 'KeyLED', 'export_scene.gltf']) {
    assert.ok(text.includes(name), `blender script should build ${name}`);
  }
});

test('service worker: versioned cache, complete precache and scoped cleanup', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "alcohol-tracker"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /const BASE = new URL\('\.\/', self\.location\.href\)\.href/);
  assert.match(sw, /caches\.open\(CACHE\)/);
  assert.match(sw, /req\.mode === 'navigate'/);
  assert.match(sw, /caches\.match\(req\)/);
  assert.doesNotMatch(sw, /serviceWorker\.register\(\s*['"]\//);
  const staticMatch = /const STATIC = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(staticMatch, 'STATIC array present');
  const entries = [...staticMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 34, `precache entries ${entries.length}`);
  for (const entry of entries) {
    const target = resolve(APP, entry);
    assert.ok(existsSync(target) && statSync(target).isFile(), `precache target missing: ${entry}`);
  }
  for (const required of [
    './index.html', './css/app.css', './js/app.js', './js/model.js', './js/storage.js', './js/i18n.js',
    './js/drinks.js', './js/renderer3d.js', './js/chart.js', './js/timeline.js', './js/glass.js',
    './vendor/three.module.js', './vendor/three-addons/GLTFLoader.js', './vendor/three-addons/BufferGeometryUtils.js',
    './models/bar.glb', './assets/hero.webp', './assets/drinks/beer.webp', './assets/drinks/cocktail.webp',
    './icons/icon-192.png', './icons/icon-512.png', './icons/og-image.png', './manifest.webmanifest',
    '../_shared/tokens.css', '../_shared/base.css', '../_shared/shell.css', '../_shared/shell.js'
  ]) {
    assert.ok(entries.includes(required), `STATIC should include ${required}`);
  }
  assert.match(sw, /key\.startsWith\(`\$\{__VERSIONED_APP_ID\}--`\)/, 'cleanup scoped to own prefix');
  assert.doesNotMatch(sw, /caches\.keys\(\)[\s\S]{0,120}caches\.delete\(key\)\s*\)/);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES/);
});

test('CSS and JS follow local-only, responsive, reduced-motion and pf.* storage rules', () => {
  assert.doesNotMatch(css, /url\(\s*['"]?https?:/i);
  assert.doesNotMatch(css, /@import\s+url/i);
  assert.match(css, /backdrop-filter:\s*blur/);
  assert.match(css, /html\[data-theme="light"\]/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(pointer: coarse\)/);
  assert.match(css, /\.al-stage__canvas/);
  assert.doesNotMatch(css, /user-scalable\s*=\s*no/i);
  assert.match(app, /importmap|from '\.\/glass\.js'/);
  assert.match(app, /from '\.\/renderer3d\.js'/);
  assert.match(read('js/renderer3d.js'), /from 'three'/);
  assert.match(read('js/renderer3d.js'), /from 'three\/addons\/GLTFLoader\.js'/);
  // No legacy storage keys written directly except migration constants.
  assert.doesNotMatch(app, /localStorage\.setItem/);
  assert.match(read('js/storage.js'), /STATE_KEY = 'pf\.alcohol-tracker\.state'/);
  assert.doesNotMatch(html, /localStorage\.(?:setItem|getItem)\(['"](?!pf\.|site_lang|lang|__fake)/);
  // App uses textContent / DOM builders, not unescaped innerHTML.
  assert.doesNotMatch(app, /\.innerHTML\s*=/);
});

test('version, docs and project config are present', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'alcohol-tracker');
  assert.equal(version.type, 'project');
  assert.equal(version.status, 'alpha');
  assert.match(version.version, /^\d+\.\d+\.\d+$/);
  assert.match(read('README.md'), /<!-- versioning:start -->/);
  assert.match(read('README.md'), /blender/i);
  assert.match(read('README.md'), /Widmark/);
  assert.match(read('CHANGELOG.md'), /## \[/);
  assert.ok(rootRead('projects/_shared/shell.js').includes('data-project-shell'));
});
