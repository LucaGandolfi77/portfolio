import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WATCHES, WATCH_BY_ID, visibleWatches } from '../js/watches-data.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const ROOT = path.resolve(DIR, '..', '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel));
const text = (rel) => read(rel).toString('utf8');

function glbJson(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  const length = buffer.readUInt32LE(12);
  assert.equal(buffer.toString('ascii', 16, 20), 'JSON');
  return JSON.parse(buffer.subarray(20, 20 + length).toString('utf8'));
}

const BANNED = [
  'swatch', 'rolex', 'omega', 'seiko', 'patek', 'audemars', 'cartier', 'breitling', 'iwc', 'tag heuer',
  'longines', 'tudor', 'panerai', 'vacheron', 'zenith', 'citizen', 'casio', 'hamilton', 'tissot',
  'fossil', 'timex', 'bulova', 'jaeger', 'blancpain', 'girard-perregaux', 'ulysse', 'rado',
  'certina', 'bvlgari', 'chopard', 'hermes', 'montblanc', 'hublot', 'richard mille', 'piaget',
  'bovet', 'parmigiani', 'franck muller', 'corum', 'ebel', 'concord', 'eterna', 'invicta', 'movado'
];

test('collection has 10 visible watches plus one hidden secret', () => {
  assert.equal(WATCHES.length, 11);
  assert.equal(visibleWatches(false).length, 10);
  assert.equal(visibleWatches(true).length, 11);
  assert.equal(WATCH_BY_ID['notturno-00'].hidden, true);
  assert.equal(new Set(WATCHES.map((w) => w.id)).size, 11);
  assert.equal(new Set(WATCHES.map((w) => w.name)).size, 11);
  assert.equal(new Set(WATCHES.map((w) => w.number)).size, 11);
});

test('each watch has a valid Blender GLB with animated node contract', () => {
  let total = 0;
  for (const w of WATCHES) {
    const buffer = read(w.model);
    total += buffer.length;
    assert.ok(buffer.length > 60 * 1024, `${w.id} too small`);
    assert.ok(buffer.length < 650 * 1024, `${w.id} too big: ${buffer.length}`);
    const json = glbJson(buffer);
    const nodes = json.nodes.map((n) => n.name).filter(Boolean);
    const materials = json.materials.map((m) => m.name);
    assert.ok(nodes.includes('Root'), `${w.id}: Root`);
    for (const mat of w.type === 'digital' ? ['CaseMetal', 'Glass', 'LCD', 'Button'] : ['CaseMetal', 'Dial', 'Hands', 'Glass']) {
      assert.ok(materials.includes(mat), `${w.id}: material ${mat}`);
    }
    let tris = 0;
    for (const mesh of json.meshes) for (const prim of mesh.primitives) {
      tris += prim.indices !== undefined ? json.accessors[prim.indices].count / 3 : json.accessors[prim.attributes.POSITION].count / 3;
    }
    assert.ok(tris > (w.type === 'digital' ? 1200 : 3000) && tris < 60000, `${w.id}: tris ${tris}`);
    if (w.type === 'digital') {
      for (const n of ['BtnMode', 'BtnLight', 'BtnStart', 'BtnReset', 'LCDPanel', 'Crystal']) {
        assert.ok(nodes.includes(n), `${w.id}: missing ${n}`);
      }
      assert.ok(materials.includes('LCD'));
    } else {
      for (const n of ['HourHand', 'MinuteHand', 'Caseback', 'Crystal', 'Bezel']) {
        assert.ok(nodes.includes(n), `${w.id}: missing ${n}`);
      }
      assert.ok(nodes.includes('Balance'), `${w.id}: movement balance`);
    }
    if (w.type === 'chrono') for (const n of ['ChronoSecond', 'ChronoMinute', 'ChronoHour', 'PusherA', 'PusherB']) assert.ok(nodes.includes(n), `${w.id}: ${n}`);
    if (w.type === 'gmt' || w.type === 'pilot') assert.ok(nodes.includes('GMT'), `${w.id}: GMT hand`);
    if (w.type === 'skeleton') for (const n of ['Tourbillon', 'Balance']) assert.ok(nodes.includes(n), `${w.id}: ${n}`);
    if (w.type === 'moon' || w.type === 'perpetual' || w.type === 'astral') assert.ok(nodes.includes('MoonDisc'), `${w.id}: MoonDisc`);
    if (w.type === 'dive') assert.ok(materials.includes('Lume'));
  }
  assert.ok(total < 5 * 1024 * 1024, `GLB budget: ${total}`);
});

test('Blender cards exist, are PNG and stay light', () => {
  let total = 0;
  for (const w of WATCHES) {
    const bytes = read(w.card);
    total += bytes.length;
    assert.equal(bytes.subarray(1, 4).toString('ascii'), 'PNG', `${w.id} card`);
    assert.ok(bytes.length > 15 * 1024 && bytes.length < 240 * 1024, `${w.id} card size ${bytes.length}`);
  }
  assert.ok(total < 2.5 * 1024 * 1024, `cards budget ${total}`);
});

test('local fonts, icons, three and no CDN in the new app', () => {
  for (const file of [
    'fonts/cormorant-garamond-latin.woff2', 'fonts/inter-latin.woff2', 'fonts/OFL-Cormorant-Garamond.txt',
    'fonts/OFL-Inter.txt', 'vendor/three.module.js', 'vendor/three-addons/GLTFLoader.js',
    'vendor/three-addons/BufferGeometryUtils.js', 'vendor/LICENSE-three.txt', 'icons/icon-192.png',
    'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
  ]) assert.ok(fs.existsSync(path.join(DIR, file)), `missing ${file}`);
  const html = text('index.html');
  assert.match(html, /data-project-shell/);
  assert.match(html, /data-id="casa-meridiana"/);
  assert.match(html, /data-languages="it,en"/);
  assert.match(html, /\.\.\/_shared\/shell\.js/);
  assert.match(html, /"three":"\.\/vendor\/three\.module\.js"/);
  assert.doesNotMatch(html, /https?:\/\/(?:fonts\.|unpkg|cdnjs|cdn\.jsdelivr)/);
  assert.doesNotMatch(html, /top_buttons\.js/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const css = text('css/app.css');
  assert.doesNotMatch(css, /fonts\.googleapis|fonts\.gstatic/);
  assert.match(css, /@font-face/);
});

test('service worker precaches every model, card and asset', () => {
  const sw = text('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "casa-meridiana";/);
  assert.match(sw, /const __VERSIONED_APP_VERSION = "0\.1\.0";/);
  const block = sw.match(/var ASSETS = \[([\s\S]*?)\];/);
  assert.ok(block, 'ASSETS list');
  const assets = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const w of WATCHES) {
    assert.ok(assets.includes(w.model), `SW missing ${w.model}`);
    assert.ok(assets.includes(w.card), `SW missing ${w.card}`);
  }
  for (const req of ['./js/time-core.js', './js/chords.js', './js/viewer3d.js', './vendor/three.module.js', './fonts/inter-latin.woff2', '../_shared/shell.js']) {
    assert.ok(assets.includes(req), `SW missing ${req}`);
  }
  for (const url of assets) {
    if (url === './') continue;
    assert.ok(fs.existsSync(path.resolve(DIR, url)), `SW asset missing on disk: ${url}`);
  }
  const manifest = JSON.parse(text('manifest.webmanifest'));
  for (const icon of manifest.icons) {
    assert.ok(!/^https?:/.test(icon.src));
    assert.ok(fs.existsSync(path.join(DIR, icon.src)), `manifest icon missing: ${icon.src}`);
  }
});

test('IT/EN dictionaries have identical keys and all watch descriptions', () => {
  const src = text('js/i18n.js');
  const itBlock = src.slice(src.indexOf('const IT = {'), src.indexOf('const EN = {'));
  const enBlock = src.slice(src.indexOf('const EN = {'), src.indexOf('export const DICTS'));
  const keys = (b) => [...b.matchAll(/'([A-Za-z][\w.-]*)':/g)].map((m) => m[1]).sort();
  const itKeys = keys(itBlock);
  const enKeys = keys(enBlock);
  assert.ok(itKeys.length > 80);
  assert.deepEqual(itKeys, enKeys);
  for (const w of WATCHES) {
    assert.ok(itKeys.includes('watch.' + w.id + '.desc'), `missing desc ${w.id}`);
    for (const tag of w.tags) assert.ok(itKeys.includes('tag.' + tag), `missing tag ${tag}`);
  }
});

test('no real watch brand or model copying appears in the new project or catalogue text', () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (['models3d', 'renders', 'icons', 'fonts', 'vendor', 'tests'].includes(entry.name)) continue;
        walk(full);
      } else if (/\.(html|css|js|mjs|md|json|svg|py)$/.test(entry.name)) files.push(full);
    }
  };
  walk(DIR);
  files.push(path.join(ROOT, 'assets', 'js', 'projects-data.js'));
  files.push(path.join(ROOT, 'assets', 'js', 'catalog-data.js'));
  const hits = [];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const brand of BANNED) {
      const re = new RegExp('(^|[^a-z])' + brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)');
      if (re.test(content)) hits.push(`${path.relative(ROOT, file)}: ${brand}`);
    }
  }
  assert.deepEqual(hits, []);
});
