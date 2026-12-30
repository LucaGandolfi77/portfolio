import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { STITCHES, allStepNodes } from '../js/stitches.js';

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
const app = read('js/app.js');
const css = read('css/app.css');
const sw = read('sw.js');
const manifest = JSON.parse(read('manifest.webmanifest'));

test('index.html: meta, Project Shell, accessibility and local assets', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<html lang="en" data-skin="lab">/);
  assert.match(html, /name="viewport" content="[^"]*width=device-width[^"]*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i);
  assert.match(html, /<meta name="description" content="[^"]{80,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/croquet\/">/);
  assert.match(html, /<meta property="og:image" content="[^"]+projects\/croquet\/icons\/og-image\.png">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="icon" href="\.\/icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/base\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|top_buttons\.js/i);
  assert.doesNotMatch(html, /font-awesome/i);
  assert.doesNotMatch(html, /https?:\/\/(?!lucagandolfi77\.github\.io)[^"']+\.(?:css|js)["']/i);

  assert.equal((html.match(/<h1\b/gi) || []).length, 1);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-title="Crochet Studio 3D"/);
  assert.match(html, /data-id="crochet-simulator"/);
  assert.match(html, /data-back="\.\.\/\.\.\/projects\.html"/);
  assert.match(html, /data-home="\.\.\/\.\.\/index\.html"/);
  assert.match(html, /data-languages="en,it"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'\)/);
  assert.match(html, /<script type="importmap">/);
  assert.match(html, /"three":\s*"\.\/vendor\/three\.module\.js"/);
  assert.match(html, /"three\/addons\/":\s*"\.\/vendor\/three-addons\/"/);
  assert.match(html, /<script type="module" src="\.\/js\/app\.js">/);
  assert.doesNotMatch(html, /<\/script>\s*<script[^>]*src="\.\.\/_shared\/shell\.js"[\s\S]*?<\/script>\s*<\/body>[\s\S]*<script/);

  const requiredIds = [
    'app', 'soundBtn', 'soundIconUse', 'settingsBtn', 'tabLearn', 'tabPractice', 'masteryChip',
    'learnView', 'practiceView', 'stitchChips', 'learnStageWrap', 'learnCanvas', 'learnLoading',
    'learnFallback', 'learnPreview', 'learnResetView', 'progLabel', 'progFill', 'progPct', 'scrub',
    'btnPrev', 'btnPlay', 'playIconUse', 'btnReplay', 'btnNext', 'stepDots', 'stepList',
    'capStep', 'capStatus', 'capTitle', 'capDesc', 'capBadges', 'capTip', 'capMistake',
    'modePills', 'diffPills', 'scoreV', 'stitchV', 'accV', 'bestV', 'comboV', 'extraK', 'extraV',
    'practiceStage', 'practiceCanvas', 'practiceFallback', 'practiceFallbackCanvas', 'practiceLoading',
    'floatLayer', 'ovStart', 'btnStart', 'ovPause', 'btnResume', 'btnPauseReset', 'ovOver',
    'overTitle', 'overSub', 'newBest', 'overStats', 'btnAgain', 'btnUnravel', 'toast', 'toastMsg',
    'settingsModal', 'settingsTitle', 'soundCheck', 'settingsProgress', 'resetProgressBtn',
    'resetRecordsBtn', 'settingsDone', 'confirmModal', 'confirmTitle', 'confirmText',
    'confirmCancel', 'confirmOk'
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
  for (const m of html.matchAll(/href="#([\w-]+)"/g)) {
    if (m[1].startsWith('i-')) assert.ok(idSet.has(m[1]), `missing SVG symbol: ${m[1]}`);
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
  assert.ok(existsSync(resolve(APP, 'vendor/three.module.js')));
  assert.ok(existsSync(resolve(APP, 'vendor/three-addons/GLTFLoader.js')));
  assert.ok(existsSync(resolve(APP, 'vendor/three-addons/BufferGeometryUtils.js')));
  assert.ok(existsSync(resolve(APP, 'vendor/LICENSE-three.txt')));
});

test('manifest, PWA icons, Open Graph and Blender assets exist', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.lang, 'en');
  assert.match(manifest.name, /Crochet Studio 3D/);
  assert.match(manifest.description, /3D|stitch/i);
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
  for (const stitch of STITCHES) {
    const file = resolve(APP, stitch.preview);
    assert.ok(existsSync(file), `missing stitch preview: ${stitch.preview}`);
    webpInfo(file);
  }
  assert.ok(existsSync(resolve(APP, 'tools/make_icons.py')));
  assert.match(read('tools/make_icons.py'), /make_icon\(/);
  assert.ok(existsSync(resolve(APP, 'blender/build_models.py')));
  assert.ok(existsSync(resolve(APP, 'blender/renders/hero.png')));
  for (const stitch of STITCHES) {
    assert.ok(existsSync(resolve(APP, `blender/renders/stitches/${stitch.id}.png`)), `missing render for ${stitch.id}`);
  }
});

test('Blender GLB has the expected nodes, materials and sane size', () => {
  const file = resolve(APP, 'models/crochet.glb');
  const size = statSync(file).size;
  assert.ok(size > 500_000 && size < 2_500_000, `GLB size ${size}`);
  const buf = readFileSync(file);
  assert.equal(buf.toString('utf8', 0, 4), 'glTF');
  assert.equal(buf.readUInt32LE(4), 2);
  assert.equal(buf.readUInt32LE(8), size);
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.toString('utf8', 16, 20), 'JSON');
  const glb = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const nodeNames = new Set(glb.nodes.map((n) => n.name));
  for (const required of [
    'CrochetRoot', 'HookRig', 'Hook', 'HookHandle', 'YarnBall',
    'YarnBallWrap_0', 'YarnBallWrap_1', 'YarnBallWrap_2', 'TargetLoop', 'StitchTile',
    ...allStepNodes()
  ]) {
    assert.ok(nodeNames.has(required), `missing GLB node: ${required}`);
  }
  const materialNames = new Set((glb.materials || []).map((m) => m.name));
  for (const mat of ['HookWood', 'HookSteel', 'YarnBallMat', 'TileMat', 'LoopGlowMat', ...STITCHES.map((s) => `Yarn_${s.id}`)]) {
    assert.ok(materialNames.has(mat), `missing GLB material: ${mat}`);
  }
  assert.ok((glb.meshes || []).length >= 30, 'GLB has enough modeled parts');
  assert.ok(!glb.images || glb.images.length === 0, 'no external textures required');
  const ball = glb.nodes.find((n) => n.name === 'YarnBall');
  assert.ok(ball && Array.isArray(ball.translation), 'YarnBall has translation');
  assert.ok(ball.translation[1] > 0.3 && ball.translation[1] < 0.8, 'YarnBall sits above the table');
  const hookRig = glb.nodes.find((n) => n.name === 'HookRig');
  assert.ok(hookRig && Array.isArray(hookRig.children) && hookRig.children.length >= 2, 'HookRig has Hook and HookHandle children');
  const text = read('blender/build_models.py');
  for (const name of ['HookRig', 'YarnBall', 'TargetLoop', 'StitchTile', "_s{step_idx}", 'knot', 'export_scene.gltf']) {
    assert.ok(text.includes(name), `blender script should build ${name}`);
  }
});

test('service worker: versioned cache, complete precache and scoped cleanup', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "crochet-simulator"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /\/\/ versioning:cleanup/);
  assert.match(sw, /const BASE = new URL\('\.\/', self\.location\.href\)\.href/);
  assert.match(sw, /caches\.open\(CACHE\)/);
  assert.match(sw, /req\.mode === 'navigate'/);
  assert.match(sw, /caches\.match\(req\)/);
  assert.doesNotMatch(sw, /serviceWorker\.register\(\s*['"]\//);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES = \["crochet-simulator-", "croquet-pwa-"\]/);
  const staticMatch = /const STATIC = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(staticMatch, 'STATIC array present');
  const entries = [...staticMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 34, `precache entries ${entries.length}`);
  for (const entry of entries) {
    const target = resolve(APP, entry);
    assert.ok(existsSync(target) && statSync(target).isFile(), `precache target missing: ${entry}`);
  }
  for (const required of [
    './index.html', './css/app.css', './js/app.js', './js/stitches.js', './js/game.js', './js/storage.js',
    './js/i18n.js', './js/audio.js', './js/renderer3d.js', './js/fallback2d.js', './js/glass.js',
    './vendor/three.module.js', './vendor/three-addons/GLTFLoader.js', './vendor/three-addons/BufferGeometryUtils.js',
    './models/crochet.glb', './assets/hero.webp', './assets/stitches/knot.webp', './assets/stitches/magic.webp',
    './icons/icon-192.png', './icons/icon-512.png', './icons/og-image.png', './manifest.webmanifest', './icon.svg'
  ]) {
    assert.ok(entries.includes(required), `precache missing ${required}`);
  }
});

test('styles and scripts: liquid glass, reduced motion, responsive and offline-safe', () => {
  assert.match(css, /backdrop-filter:\s*blur\(/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(pointer: coarse\)/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.doesNotMatch(css, /url\(\s*['"]?https?:/i);
  assert.doesNotMatch(css, /@import\s+url/i);

  for (const file of ['js/app.js', 'js/game.js', 'js/storage.js', 'js/stitches.js', 'js/i18n.js', 'js/audio.js', 'js/renderer3d.js', 'js/fallback2d.js', 'js/glass.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|https?:\/\/(?!www\.w3\.org)/, `${file} references external resource`);
  }
  assert.match(read('js/fallback2d.js'), /export class Practice2D/);
  assert.match(read('js/renderer3d.js'), /export class LearnScene/);
  assert.match(read('js/renderer3d.js'), /export class PracticeScene/);
  assert.match(read('js/renderer3d.js'), /export function webglAvailable/);
  assert.match(read('js/audio.js'), /export const audio\s*=/);
  assert.match(read('js/glass.js'), /export function initGlass/);
  // PWA shell hooks.
  assert.match(html, /<script src="\.\.\/_shared\/shell\.js"><\/script>/);
  assert.match(app, /project:langchange/);
  assert.match(app, /window\.__CROQUET__/);
  assert.match(app, /prefers-reduced-motion/);
  assert.match(app, /data-close-modal/);
});
