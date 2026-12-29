import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COATS, coatForHorse } from '../js/coats.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel));
const text = (rel) => read(rel).toString('utf8');

function glbJson(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF', 'GLB magic');
  assert.equal(buffer.readUInt32LE(4), 2, 'GLB version');
  const length = buffer.readUInt32LE(12);
  assert.equal(buffer.toString('ascii', 16, 20), 'JSON');
  return JSON.parse(buffer.subarray(20, 20 + length).toString('utf8'));
}

test('versione e documentazione allineate alla 0.2.0', () => {
  const version = JSON.parse(text('version.json'));
  assert.equal(version.id, 'royal-derby-sim');
  assert.equal(version.version, '0.2.0');
  assert.match(text('README.md'), /\*\*Versione:\*\* `0\.2\.0`/);
  assert.match(text('CHANGELOG.md'), /## \[0\.2\.0\]/);
});

test('GLB Blender valido, leggero e con gerarchia/materiali attesi', () => {
  const buffer = read('models/royal-horse.glb');
  assert.ok(buffer.length < 600 * 1024, `GLB too big: ${buffer.length}`);
  const json = glbJson(buffer);
  const nodes = json.nodes.map((n) => n.name);
  for (const name of ['Root', 'BodyPivot', 'Neck', 'Head', 'Tail', 'Jockey', 'LegFL', 'LegFL_Knee', 'LegHR', 'LegHR_Knee']) {
    assert.ok(nodes.includes(name), `missing node ${name}`);
  }
  const materials = json.materials.map((m) => m.name);
  for (const name of ['Coat', 'Mane', 'Silk', 'SilkTrim', 'Leather', 'Hoof']) {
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

test('quattro ritratti Blender PNG presenti e leggeri', () => {
  for (const coat of COATS) {
    assert.ok(fs.existsSync(path.join(DIR, coat.portrait)), `missing ${coat.portrait}`);
    const bytes = read(coat.portrait);
    assert.equal(bytes.subarray(1, 4).toString('ascii'), 'PNG');
    assert.ok(bytes.length > 20 * 1024 && bytes.length < 160 * 1024, `${coat.portrait} size ${bytes.length}`);
  }
  assert.equal(new Set(COATS.map((c) => c.id)).size, 4);
  assert.equal(coatForHorse('h0').id, 'bay');
  assert.equal(coatForHorse('h1').id, 'chestnut');
  assert.equal(coatForHorse('h2').id, 'black');
  assert.equal(coatForHorse('h3').id, 'grey');
  assert.equal(coatForHorse('h4').id, 'bay');
});

test('font, Three.js e GLTFLoader sono locali', () => {
  for (const file of [
    'fonts/cormorant-garamond-latin.woff2',
    'fonts/OFL-Cormorant-Garamond.txt',
    'vendor/three.module.js',
    'vendor/three-addons/GLTFLoader.js',
    'vendor/three-addons/BufferGeometryUtils.js',
    'vendor/LICENSE-three.txt',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
    'icons/apple-touch-icon.png'
  ]) {
    assert.ok(fs.existsSync(path.join(DIR, file)), `missing ${file}`);
  }
  const css = text('css/app.css');
  assert.match(css, /@font-face/);
  assert.match(css, /cormorant-garamond-latin\.woff2/);
  assert.match(css, /--tartan-pattern/);
  assert.doesNotMatch(css, /fonts\.googleapis|fonts\.gstatic/);
});

test('index usa la shell condivisa, niente CDN e un solo h1', () => {
  const html = text('index.html');
  assert.match(html, /data-project-shell/);
  assert.match(html, /data-id="royal-derby-sim"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /\.\.\/_shared\/shell\.js/);
  assert.match(html, /"three":"\.\/vendor\/three\.module\.js"/);
  assert.match(html, /"three\/addons\/":"\.\/vendor\/three-addons\/"/);
  assert.doesNotMatch(html, /top_buttons\.js/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|unpkg\.com/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.equal((html.match(/<main\b/g) || []).length, 1);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'/);
});

test('manifest e service worker coprono GLB, ritratti, font e vendor', () => {
  const manifest = JSON.parse(text('manifest.webmanifest'));
  assert.match(manifest.name, /Tartan Meeting/);
  assert.ok(manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    assert.ok(!/^https?:/.test(icon.src));
    assert.ok(fs.existsSync(path.join(DIR, icon.src)), `missing manifest icon ${icon.src}`);
  }
  const sw = text('sw.js');
  assert.match(sw, /const __VERSIONED_APP_VERSION = "0\.2\.0";/);
  assert.match(sw, /const __VERSIONED_APP_ID = "royal-derby-sim";/);
  const block = sw.match(/var ASSETS = \[([\s\S]*?)\];/);
  assert.ok(block, 'ASSETS list missing');
  const assets = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const required of [
    './models/royal-horse.glb',
    './js/coats.js',
    './js/finish3d.js',
    './img/horses/portrait-bay.png',
    './fonts/cormorant-garamond-latin.woff2',
    './vendor/three.module.js',
    './vendor/three-addons/GLTFLoader.js',
    './vendor/three-addons/BufferGeometryUtils.js',
    '../_shared/shell.js'
  ]) {
    assert.ok(assets.includes(required), `SW missing ${required}`);
  }
  assert.ok(!assets.includes('../../top_buttons.js'));
  for (const url of assets) {
    const full = path.resolve(DIR, url === './' ? '.' : url);
    assert.ok(fs.existsSync(full), `SW asset missing: ${url}`);
  }
});

test('dizionari IT/EN hanno le stesse chiavi', () => {
  const source = text('js/i18n.js');
  const itBlock = source.slice(source.indexOf('const IT = {'), source.indexOf('const EN = {'));
  const enBlock = source.slice(source.indexOf('const EN = {'), source.indexOf('const DICTS'));
  const keys = (block) => [...block.matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]).sort();
  const itKeys = keys(itBlock);
  const enKeys = keys(enBlock);
  assert.ok(itKeys.length > 80);
  assert.deepEqual(itKeys, enKeys);
  for (const key of ['coat.bay', 'coat.chestnut', 'coat.black', 'coat.grey', 'ui.angle.trackside', 'result.certificate', 'finish.kicker']) {
    assert.ok(itKeys.includes(key), `missing i18n key ${key}`);
  }
});
