import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COATS, coatForHorse } from '../js/coats.js';
import { MATERIAL_KEYS, HORSE_PARTS, BET_ART, WEATHER_ART, STATE_ART, TURNTABLE_COUNT } from '../js/config.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel));
const text = (rel) => read(rel).toString('utf8');
const exists = (rel) => fs.existsSync(path.join(DIR, rel));

function glbJson(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF', 'GLB magic');
  assert.equal(buffer.readUInt32LE(4), 2, 'GLB version');
  const length = buffer.readUInt32LE(12);
  assert.equal(buffer.toString('ascii', 16, 20), 'JSON');
  return JSON.parse(buffer.subarray(20, 20 + length).toString('utf8'));
}

function pngSize(buffer) {
  assert.equal(buffer.subarray(1, 4).toString('ascii'), 'PNG');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function webpSize(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
  const kind = buffer.toString('ascii', 12, 16);
  if (kind === 'VP8X') return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
  if (kind === 'VP8 ') return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  return null;
}

test('versione e documentazione allineate alla 0.3.0', () => {
  const version = JSON.parse(text('version.json'));
  assert.equal(version.id, 'royal-derby-sim');
  assert.equal(version.version, '0.3.0');
  assert.match(version.name, /Liquid Glass Meeting/);
  assert.match(text('README.md'), /\*\*Versione:\*\* `0\.3\.0`/);
  assert.match(text('README.md'), /Liquid Glass Meeting/);
  assert.match(text('README.md'), /make_icons\.py/);
  assert.match(text('CHANGELOG.md'), /## \[0\.3\.0\]/);
  assert.match(text('CHANGELOG.md'), /Liquid Glass/);
});

test('GLB Blender valido, leggero e con gerarchia/materiali attesi', () => {
  const buffer = read('models/royal-horse.glb');
  assert.ok(buffer.length < 600 * 1024, `GLB too big: ${buffer.length}`);
  const json = glbJson(buffer);
  const nodes = json.nodes.map((n) => n.name);
  for (const name of ['Root', 'BodyPivot', 'Neck', 'Head', 'Tail', 'Jockey', ...HORSE_PARTS]) {
    if (HORSE_PARTS.includes(name) && name.endsWith('_Knee')) continue;
    assert.ok(nodes.includes(name), `missing node ${name}`);
  }
  for (const name of ['LegFL_Knee', 'LegFR_Knee', 'LegHL_Knee', 'LegHR_Knee']) {
    assert.ok(nodes.includes(name), `missing node ${name}`);
  }
  const materials = json.materials.map((m) => m.name);
  for (const name of [...MATERIAL_KEYS, 'Skin', 'Breeches', 'Boots', 'Goggle', 'Muzzle', 'Eye']) {
    assert.ok(materials.includes(name), `missing material ${name}`);
  }
  assert.ok(json.meshes.length >= 40, 'expected detailed multi-part horse');
  let tris = 0;
  for (const mesh of json.meshes) {
    for (const prim of mesh.primitives) {
      tris += prim.indices !== undefined
        ? json.accessors[prim.indices].count / 3
        : json.accessors[prim.attributes.POSITION].count / 3;
    }
  }
  assert.ok(tris > 8000 && tris < 30000, `triangle budget: ${tris}`);
  assert.ok((json.images || []).length === 0, 'no external textures in GLB');
});

test('ritratti WebP Blender e asset hero/derby presenti e leggeri', () => {
  for (const coat of COATS) {
    assert.ok(exists(coat.portrait), `missing ${coat.portrait}`);
    assert.match(coat.portrait, /\.webp$/);
    const bytes = read(coat.portrait);
    const size = webpSize(bytes);
    if (size) assert.deepEqual(size, { width: 512, height: 512 });
    assert.ok(bytes.length > 5 * 1024 && bytes.length < 160 * 1024, `${coat.portrait} size ${bytes.length}`);
  }
  assert.equal(new Set(COATS.map((c) => c.id)).size, 4);
  assert.equal(coatForHorse('h0').id, 'bay');
  assert.equal(coatForHorse('h1').id, 'chestnut');
  assert.equal(coatForHorse('h2').id, 'black');
  assert.equal(coatForHorse('h3').id, 'grey');
  assert.equal(coatForHorse('h4').id, 'bay');

  const hero = read('assets/derby/hero.webp');
  assert.deepEqual(webpSize(hero), { width: 1400, height: 780 });
  const og = read('assets/derby/og.webp');
  assert.deepEqual(webpSize(og), { width: 1200, height: 630 });
  assert.ok(read('icons/og-image.png').length > 20 * 1024);
  assert.ok(read('assets/derby/icon-source.png').length > 10 * 1024);

  for (const name of Object.values(STATE_ART)) {
    assert.ok(exists(name), `missing ${name}`);
  }
  for (const file of Object.values(BET_ART)) assert.ok(exists(file), `missing ${file}`);
  for (const file of Object.values(WEATHER_ART)) assert.ok(exists(file), `missing ${file}`);

  for (let i = 0; i < TURNTABLE_COUNT; i += 1) {
    const rel = `assets/derby/turntable/derby-${String(i).padStart(2, '0')}.webp`;
    assert.ok(exists(rel), `missing ${rel}`);
    const bytes = read(rel);
    const size = webpSize(bytes);
    if (size) assert.deepEqual(size, { width: 420, height: 320 });
    assert.ok(bytes.length > 3 * 1024 && bytes.length < 80 * 1024, `${rel} size ${bytes.length}`);
  }
});

test('font, Three.js r170 e addon sono locali', () => {
  for (const file of [
    'fonts/cormorant-garamond-latin.woff2',
    'fonts/OFL-Cormorant-Garamond.txt',
    'vendor/three/three.module.js',
    'vendor/three/LICENSE-three.txt',
    'vendor/three/addons/loaders/GLTFLoader.js',
    'vendor/three/addons/utils/BufferGeometryUtils.js',
    'vendor/three/addons/controls/OrbitControls.js',
    'vendor/three/addons/postprocessing/EffectComposer.js',
    'vendor/three/addons/postprocessing/RenderPass.js',
    'vendor/three/addons/postprocessing/UnrealBloomPass.js',
    'vendor/three/addons/postprocessing/OutputPass.js',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
    'icons/apple-touch-icon.png'
  ]) {
    assert.ok(exists(file), `missing ${file}`);
  }
  const three = text('vendor/three/three.module.js');
  assert.match(three, /const REVISION = '170'/);
  assert.ok(!exists('vendor/three.module.js'), 'old vendor should be removed');
  const css = text('css/app.css');
  assert.match(css, /@font-face/);
  assert.match(css, /cormorant-garamond-latin\.woff2/);
  assert.match(css, /\.glass\b/);
  assert.match(css, /\.glass-blur\b/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /fonts\.googleapis|fonts\.gstatic|unpkg\.com|cdn\.jsdelivr/);
});

test('icone PWA 192/512/maskable/apple hanno dimensioni corrette', () => {
  const expectations = {
    'icons/icon-192.png': [192, 192],
    'icons/icon-512.png': [512, 512],
    'icons/icon-maskable-512.png': [512, 512],
    'icons/apple-touch-icon.png': [180, 180],
    'icons/og-image.png': [1200, 630]
  };
  for (const [file, dims] of Object.entries(expectations)) {
    const size = pngSize(read(file));
    assert.deepEqual([size.width, size.height], dims, file);
    assert.ok(read(file).length > 10 * 1024, `${file} too small`);
  }
});

test('index usa la shell condivisa, niente CDN, un solo h1 e chiavi i18n valide', () => {
  const html = text('index.html');
  assert.match(html, /data-project-shell/);
  assert.match(html, /data-id="royal-derby-sim"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /\.\.\/_shared\/shell\.js/);
  assert.match(html, /"three":"\.\/vendor\/three\/three\.module\.js"/);
  assert.match(html, /"three\/addons\/":"\.\/vendor\/three\/addons\/"/);
  assert.doesNotMatch(html, /top_buttons\.js/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|unpkg\.com|cdn\.jsdelivr/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.equal((html.match(/<main\b/g) || []).length, 1);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'/);
  assert.match(html, /assets\/derby\/og\.webp/);
  assert.match(html, /assets\/derby\/turntable\/derby-00\.webp/);
  assert.match(html, /<dialog id="resultModal"/);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids in index.html');

  const i18n = text('js/i18n.js');
  const enBlock = i18n.slice(i18n.indexOf('const EN = {'), i18n.indexOf('const DICTS'));
  const keys = new Set([...enBlock.matchAll(/^\s*(?:'([^']+)'|([A-Za-z0-9_.-]+))\s*:/gm)].map((m) => m[1] || m[2]));
  const refs = [];
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) refs.push(m[1]);
  for (const key of refs) assert.ok(keys.has(key), `i18n key missing: ${key}`);
});

test('manifest e service worker coprono GLB, asset Blender, font e vendor', () => {
  const manifest = JSON.parse(text('manifest.webmanifest'));
  assert.match(manifest.name, /Liquid Glass Meeting/);
  assert.ok(manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    assert.ok(!/^https?:/.test(icon.src));
    assert.ok(exists(icon.src), `missing manifest icon ${icon.src}`);
  }
  const sw = text('sw.js');
  assert.match(sw, /const __VERSIONED_APP_VERSION = "0\.3\.0";/);
  assert.match(sw, /const __VERSIONED_APP_ID = "royal-derby-sim";/);
  assert.match(sw, /const __VERSIONED_LEGACY_PREFIXES = \["pf-royal-derby-shell-"\]/);
  for (const required of [
    './models/royal-horse.glb', './assets/derby/hero.webp', './assets/derby/og.webp',
    './assets/derby/state-idle.webp', './assets/derby/turntable/derby-00.webp',
    './assets/derby/bets/win.webp', './assets/derby/weather/sun.webp',
    './img/horses/portrait-bay.webp', './js/finish3d.js', './js/track.js',
    './js/config.js', './js/glass.js', './js/turntable.js',
    './vendor/three/three.module.js', './vendor/three/addons/loaders/GLTFLoader.js',
    './vendor/three/addons/utils/BufferGeometryUtils.js', './vendor/three/addons/controls/OrbitControls.js',
    './vendor/three/addons/postprocessing/UnrealBloomPass.js',
    '../_shared/shell.js', '../_shared/shell.css',
    './fonts/cormorant-garamond-latin.woff2'
  ]) {
    assert.ok(sw.includes(required), `SW missing ${required}`);
  }
  const literals = [...sw.matchAll(/'((?:\.\.?\/)[^']+)'/g)].map((m) => m[1]);
  for (const url of new Set(literals)) {
    const full = path.resolve(DIR, url === './' ? '.' : url);
    assert.ok(fs.existsSync(full), `SW asset missing: ${url}`);
  }
  assert.ok(!sw.includes('../../top_buttons.js'));
});

test('dizionari IT/EN hanno le stesse chiavi, senza duplicati', () => {
  const source = text('js/i18n.js');
  const itBlock = source.slice(source.indexOf('const IT = {'), source.indexOf('const EN = {'));
  const enBlock = source.slice(source.indexOf('const EN = {'), source.indexOf('const DICTS'));
  const list = (block) => [...block.matchAll(/^\s*(?:'([^']+)'|([A-Za-z0-9_.-]+))\s*:/gm)].map((m) => m[1] || m[2]);
  const itKeys = list(itBlock);
  const enKeys = list(enBlock);
  assert.ok(itKeys.length > 140, `only ${itKeys.length} keys`);
  assert.equal(new Set(itKeys).size, itKeys.length, 'duplicate IT keys');
  assert.equal(new Set(enKeys).size, enKeys.length, 'duplicate EN keys');
  assert.deepEqual([...itKeys].sort(), [...enKeys].sort());
  for (const key of ['hero.tagline', 'help.title', 'confirm.title', 'bet.forecastSecond', 'toast.exported', 'ui.dragOrbit', 'offlineNotice'].slice(0, 6)) {
    assert.ok(itKeys.includes(key), `missing i18n key ${key}`);
  }
});
