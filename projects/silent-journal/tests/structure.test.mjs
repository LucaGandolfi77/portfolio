import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/silent-journal\/">/);
  assert.match(html, /<title>Silent Journal 3D — Private Encrypted Journal<\/title>/);
  assert.match(html, /<meta property="og:image" content="[^"]+projects\/silent-journal\/icons\/og-image\.png">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="icon" href="\.\/icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/tokens\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/base\.css">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/_shared\/shell\.css">/);
  assert.match(html, /<link rel="stylesheet" href="css\/app\.css">/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|top_buttons\.js|\.\.\/\.\.\/assets\/icon/i);
  assert.doesNotMatch(html, /<script[^>]+src="[^"]*https?:/i);
  assert.match(html, /<header\s+data-project-shell/);
  assert.match(html, /data-title="Silent Journal 3D"/);
  assert.match(html, /data-id="silent-journal"/);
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
    'app', 'lockBtn', 'lockBtnIcon', 'lockBtnLabel', 'tutorialBtn', 'stageWrap', 'journalCanvas',
    'stageLoading', 'stageFallback', 'fallbackPreview', 'visual2d', 'stageBadge', 'zoomIn', 'zoomOut',
    'resetView', 'stageHint', 'stageState', 'stageStateText', 'stageEntries', 'vaultTitle',
    'vaultStatusPill', 'vaultDesc', 'authPanel', 'authForm', 'confirmGroup', 'confirmLabel', 'confirmPass',
    'passLabel', 'passInput', 'togglePass', 'togglePassIcon', 'authError', 'authSubmit', 'authSubmitIcon',
    'authSubmitLabel', 'authHint', 'unlockedPanel', 'newEntryBtn', 'lockNowBtn', 'statEntries',
    'statCipher', 'statKdf', 'statStorage', 'tabWrite', 'tabArchive', 'tabSecurity', 'panel-write',
    'panel-archive', 'panel-security', 'writeLocked', 'writeUnlockBtn', 'editorWrap', 'editingBanner',
    'editingText', 'cancelEditBtn', 'entryTitle', 'entryText', 'charCount', 'saveBtn', 'saveLabel',
    'clearEditorBtn', 'clearLabel', 'saveStatus', 'archiveCount', 'archiveLocked', 'archiveUnlockBtn',
    'archiveTools', 'searchInput', 'archiveList', 'archiveEmpty', 'archiveNoResults', 'securityState',
    'securityEntries', 'securityLockBtn', 'securityUnlockBtn', 'securityUnlockLabel', 'showPrivacyBtn',
    'toast', 'toastMsg', 'modal', 'modalClose', 'modalTitle', 'modalBody', 'modalActions',
    'privacyGate', 'privacyGateTitle', 'privacyOkBtn'
  ];
  for (const id of requiredIds) assert.match(html, new RegExp(`id="${id}"`), `missing id: ${id}`);

  for (const [, raw] of html.matchAll(/<button\b([^>]*)>/g)) {
    assert.match(raw, /\btype="(?:button|submit)"/, `button without type: ${raw.trim()}`);
  }
  for (const [, tag, raw] of html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
    const id = /\bid="([^"]+)"/.exec(raw);
    const hidden = /\btype="hidden"/.test(raw);
    if (hidden) continue;
    const labelled = (id && html.includes(`for="${id[1]}"`)) || /aria-label=/.test(raw);
    assert.ok(labelled, `unlabelled ${tag}: ${raw.trim()}`);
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
  for (const m of html.matchAll(/<use[^>]*id="[\w-]+"[^>]*href="#([\w-]+)"/g)) {
    assert.ok(idSet.has(m[1]), `missing SVG symbol: ${m[1]}`);
  }
  const appIds = new Set();
  for (const source of [uiSource, mainSource]) {
    for (const m of source.matchAll(/\$\('([\w-]+)'\)/g)) appIds.add(m[1]);
  }
  const missingAppIds = [...appIds].filter((id) => !idSet.has(id));
  assert.deepEqual(missingAppIds, [], `ids used by app but missing in HTML: ${missingAppIds.join(', ')}`);

  for (const icon of ['logo', 'lock', 'unlock', 'eye', 'eye-off', 'plus', 'edit', 'trash', 'search', 'save', 'close', 'check', 'shield', 'key', 'feather', 'book', 'clock', 'info', 'alert', 'reset', 'zoom-in', 'zoom-out', 'cube']) {
    assert.ok(idSet.has(`i-${icon}`), `missing icon symbol: i-${icon}`);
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
  assert.equal(existsSync(resolve(APP, 'app.js')), false, 'old root app.js removed');
  assert.equal(existsSync(resolve(APP, 'styles.css')), false, 'old root styles.css removed');
});

test('manifest, PWA icons, Open Graph, hero and Blender renders exist', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.lang, 'en');
  assert.match(manifest.name, /Silent Journal 3D/);
  assert.match(manifest.description, /encrypted|AES/i);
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
  assert.deepEqual(pngSize(resolve(APP, 'icons/icon-192.png')), { width: 192, height: 192 });
  assert.deepEqual(pngSize(resolve(APP, 'icons/icon-512.png')), { width: 512, height: 512 });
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
  for (const token of ['JournalRoot', 'VaultRig', 'Lock_Shackle', 'Lock_Core', 'LockRing_0', 'EntryGroup', 'EntryCrystal_', 'EntryHalo_', 'Book_PagesLeft', 'Book_PagesRight', 'Quill_Feather', 'Ink_Bottle', 'export_scene.gltf', 'def build_model', 'def render_hero_and_icon']) {
    assert.ok(script.includes(token), `blender script missing ${token}`);
  }
});

test('Blender GLB has the desk, open journal, vault lock, six crystals, quill and ink', () => {
  const file = resolve(APP, 'models/journal.glb');
  const size = statSync(file).size;
  assert.ok(size > 180_000 && size < 900_000, `GLB size ${size}`);
  const buf = readFileSync(file);
  assert.equal(buf.toString('utf8', 0, 4), 'glTF');
  assert.equal(buf.readUInt32LE(4), 2);
  assert.equal(buf.readUInt32LE(8), size);
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.toString('utf8', 16, 20), 'JSON');
  const glb = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const nodeNames = new Set(glb.nodes.map((n) => n.name));
  const requiredNodes = [
    'JournalRoot', 'Desk', 'Desk_Base', 'Desk_Deck', 'Desk_Underside', 'Desk_Rim', 'Desk_InnerGlow', 'OrbitTrack',
    'Book', 'Book_CoverLeft', 'Book_CoverRight', 'Book_Spine', 'Book_PagesLeft', 'Book_PagesRight',
    'Book_Gutter', 'Book_Ribbon', 'Book_Clasp',
    'VaultRig', 'Lock_Body', 'Lock_Glass', 'Lock_Shackle', 'Lock_Keyhole', 'Lock_KeyholeRing', 'Lock_KeyholeSlot',
    'Lock_Core', 'CoreHalo_0', 'CoreHalo_1', 'LockRing_0', 'LockRing_1', 'LockRing_2',
    'EntryGroup', 'Quill', 'Quill_Shaft', 'Quill_Tip', 'Quill_Feather', 'Quill_FeatherInner', 'Quill_Rachis',
    'Ink', 'Ink_Bottle', 'Ink_Cap', 'Ink_Liquid', 'Ink_Halo'
  ];
  for (const name of requiredNodes) assert.ok(nodeNames.has(name), `missing GLB node: ${name}`);
  for (let i = 0; i < 6; i += 1) {
    assert.ok(nodeNames.has(`EntryCrystal_${i}`), `missing EntryCrystal_${i}`);
    assert.ok(nodeNames.has(`EntryHalo_${i}`), `missing EntryHalo_${i}`);
  }
  for (let i = 0; i < 8; i += 1) assert.ok(nodeNames.has(`Spark_${i}`), `missing Spark_${i}`);
  for (let i = 0; i < 4; i += 1) {
    assert.ok(nodeNames.has(`Book_LineL_${i}`), `missing Book_LineL_${i}`);
    assert.ok(nodeNames.has(`Book_LineR_${i}`), `missing Book_LineR_${i}`);
  }
  for (let i = 0; i < 6; i += 1) assert.ok(nodeNames.has(`Desk_Tick_${i}`), `missing Desk_Tick_${i}`);
  assert.equal(glb.nodes.length, 77);
  assert.ok((glb.meshes || []).length >= 65, 'vault has all modeled parts');
  assert.ok(!glb.images || glb.images.length === 0, 'no external textures required');
  assert.ok(!glb.animations || glb.animations.length === 0, 'static model animated in code');
  const materialNames = new Set((glb.materials || []).map((m) => m.name));
  for (const required of [
    'DeskBaseMat', 'DeskDeckMat', 'DeskUndersideMat', 'GlowLavMat', 'GlowRoseMat', 'GlowCyanMat',
    'RingMat', 'RingAltMat', 'BookCoverMat', 'BookSpineMat', 'BookPagesMat', 'BookInkMat', 'RibbonMat',
    'LockBodyMat', 'LockGlassMat', 'ShackleMat', 'KeyholeMat', 'CoreMat', 'CrystalMat', 'CrystalAltMat',
    'CrystalHaloMat', 'FeatherMat', 'QuillGoldMat', 'InkBottleMat', 'InkLiquidMat', 'SparkMat'
  ]) {
    assert.ok(materialNames.has(required), `missing GLB material: ${required}`);
  }
  assert.equal(materialNames.size, 26);
  const root = glb.nodes.find((n) => n.name === 'JournalRoot');
  assert.ok(root && Array.isArray(root.children) && root.children.length === 14, 'JournalRoot groups desk, book, vault, entries, quill, ink and sparks');
  const vault = glb.nodes.find((n) => n.name === 'VaultRig');
  assert.ok(vault && vault.children.length === 13, 'VaultRig groups body, glass, shackle, keyhole, core, halos and rings');
  const entries = glb.nodes.find((n) => n.name === 'EntryGroup');
  assert.ok(entries && entries.children.length === 12, 'EntryGroup holds six crystals and six halos');
  const book = glb.nodes.find((n) => n.name === 'Book');
  assert.ok(book && book.children.length === 16, 'Book holds covers, pages, spine, lines, ribbon and clasp');
});

test('service worker: versioned cache, complete precache and scoped cleanup', () => {
  assert.match(sw, /__VERSIONED_APP_ID = "silent-journal"/);
  assert.match(sw, /__VERSIONED_APP_VERSION = "0\.2\.0"/);
  assert.match(sw, /__VERSIONED_CACHE_NAME/);
  assert.match(sw, /\/\/ versioning:cleanup/);
  assert.match(sw, /const BASE = new URL\('\.\/', self\.location\.href\)\.href/);
  assert.match(sw, /caches\.open\(CACHE\)/);
  assert.match(sw, /req\.mode === 'navigate'/);
  assert.match(sw, /caches\.match\(req\)/);
  assert.doesNotMatch(sw, /serviceWorker\.register\(\s*['"]\//);
  assert.match(sw, /__VERSIONED_LEGACY_NAMES = \[\]/);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES = \["silent-journal-"\]/);
  const staticMatch = /const STATIC = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(staticMatch, 'STATIC array present');
  const entries = [...staticMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 30, `precache entries ${entries.length}`);
  for (const entry of entries) {
    const target = resolve(APP, entry);
    assert.ok(existsSync(target) && statSync(target).isFile(), `precache target missing: ${entry}`);
  }
  for (const required of [
    './index.html', './css/app.css', './js/main.js', './js/ui.js', './js/renderer3d.js', './js/visual2d.js',
    './js/crypto.js', './js/store.js', './js/model.js', './js/i18n.js', './js/config.js', './js/icons.js',
    './js/glass.js', './vendor/three.module.js', './vendor/three-addons/GLTFLoader.js',
    './models/journal.glb', './assets/hero.webp', './manifest.webmanifest', './icon.svg',
    './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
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
  for (const file of ['js/main.js', 'js/ui.js', 'js/renderer3d.js', 'js/visual2d.js', 'js/model.js', 'js/crypto.js', 'js/store.js', 'js/config.js', 'js/i18n.js', 'js/glass.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|https?:\/\/(?!www\.w3\.org)/, `${file} references external resource`);
  }
  assert.match(read('js/renderer3d.js'), /export class JournalScene/);
  assert.match(read('js/renderer3d.js'), /export function webglAvailable/);
  assert.match(read('js/visual2d.js'), /export class JournalVisual2D/);
  assert.match(read('js/crypto.js'), /export class SilentCrypto/);
  assert.match(read('js/crypto.js'), /export const Crypto = new SilentCrypto\(\)/);
  assert.match(read('js/crypto.js'), /100000|CRYPTO\.ITERATIONS/);
  assert.match(read('js/store.js'), /export class JournalStore/);
  assert.match(read('js/glass.js'), /export function initGlass/);
  assert.match(mainSource, /window\.__SILENT__/);
  assert.match(mainSource, /prefers-reduced-motion/);
  assert.match(mainSource, /sj_privacy_ok|PRIVACY_KEY/);
  assert.match(uiSource, /trapFocus\(/);
  assert.match(uiSource, /openPrivacyGate/);
  assert.match(uiSource, /openReader/);
  assert.match(uiSource, /openDeleteConfirm/);
  assert.match(read('js/icons.js'), /export function iconSvg/);
  for (const file of ['model.test.mjs', 'crypto.test.mjs', 'i18n.test.mjs', 'structure.test.mjs']) {
    assert.ok(existsSync(resolve(APP, 'tests', file)), `missing test: ${file}`);
  }
});
