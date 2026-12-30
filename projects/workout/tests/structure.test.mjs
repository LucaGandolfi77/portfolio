import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel));
const text = (rel) => read(rel).toString('utf8');
const exists = (rel) => fs.existsSync(path.join(DIR, rel));

function pngSize(buffer) {
  assert.equal(buffer.subarray(1, 4).toString('ascii'), 'PNG');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function glbJson(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF', 'GLB magic');
  assert.equal(buffer.readUInt32LE(4), 2, 'GLB version');
  const length = buffer.readUInt32LE(12);
  assert.equal(buffer.toString('ascii', 16, 20), 'JSON');
  return JSON.parse(buffer.subarray(20, 20 + length).toString('utf8'));
}

test('versione, README e CHANGELOG allineati alla 0.2.0', () => {
  const version = JSON.parse(text('version.json'));
  assert.equal(version.id, 'bodyweight-timer');
  assert.equal(version.version, '0.2.0');
  assert.match(version.name, /Pulse/);
  assert.match(version.name, /Liquid Glass/);
  const readme = text('README.md');
  assert.match(readme, /\*\*Versione:\*\* `0\.2\.0`/);
  assert.match(readme, /Pulse — Liquid Glass Training Club/);
  assert.match(readme, /Blender/);
  assert.match(readme, /Pulse Core/);
  assert.match(readme, /Gym visual/);
  assert.match(readme, /fetch_exercises\.py/);
  assert.match(readme, /make_icons\.py/);
  assert.match(text('CHANGELOG.md'), /## \[0\.2\.0\]/);
  assert.match(text('CHANGELOG.md'), /Liquid Glass/);
  assert.match(text('CHANGELOG.md'), /Gym visual/);
});

test('GLB Blender Pulse Core valido e leggero', () => {
  const buffer = read('models/pulse-core.glb');
  assert.ok(buffer.length < 2 * 1024 * 1024, `GLB too big: ${buffer.length}`);
  const json = glbJson(buffer);
  assert.ok(json.meshes.length >= 15, `meshes: ${json.meshes.length}`);
  const nodes = json.nodes.map((n) => n.name);
  for (const name of ['PulseCore', 'SpinRoot', 'BellGlass', 'Handle']) {
    assert.ok(nodes.includes(name), `missing node ${name}`);
  }
  const mats = json.materials.map((m) => m.name);
  for (const name of ['GlassBody', 'Chrome', 'AccentA', 'AccentB', 'AccentC', 'CoreGlow']) {
    assert.ok(mats.includes(name), `missing material ${name}`);
  }
  let tris = 0;
  for (const mesh of json.meshes) {
    for (const prim of mesh.primitives) {
      tris += prim.indices !== undefined
        ? json.accessors[prim.indices].count / 3
        : json.accessors[prim.attributes.POSITION].count / 3;
    }
  }
  assert.ok(tris > 5000 && tris < 80000, `triangle budget: ${tris}`);
});

test('asset Blender workout presenti e leggeri', () => {
  const expectations = {
    'assets/workout/hero.webp': 'RIFF',
    'assets/workout/og.webp': 'RIFF',
    'assets/workout/state-ready.webp': 'RIFF',
    'assets/workout/state-work.webp': 'RIFF',
    'assets/workout/state-rest.webp': 'RIFF',
    'assets/workout/state-complete.webp': 'RIFF'
  };
  for (const [file, sig] of Object.entries(expectations)) {
    const bytes = read(file);
    assert.equal(bytes.toString('ascii', 0, 4), sig, file);
    assert.ok(bytes.length > 5 * 1024, `${file} too small`);
  }
  for (let i = 0; i < 24; i += 1) {
    const file = `assets/workout/turntable/pulse-${String(i).padStart(2, '0')}.webp`;
    assert.ok(exists(file), `missing ${file}`);
    assert.equal(read(file).toString('ascii', 0, 4), 'RIFF');
    assert.ok(read(file).length > 2 * 1024, `${file} too small`);
  }
  for (const kind of ['all', 'chest', 'legs', 'core', 'back', 'cardio']) {
    const file = `assets/workout/icons/${kind}.webp`;
    assert.ok(exists(file), `missing ${file}`);
    assert.equal(read(file).toString('ascii', 0, 4), 'RIFF');
  }
  assert.ok(read('assets/workout/icon-source.png').length > 10 * 1024);
});

test('icone PWA, font locali e icone manifest', () => {
  const dims = {
    'icons/icon-192.png': [192, 192],
    'icons/icon-512.png': [512, 512],
    'icons/icon-maskable-512.png': [512, 512],
    'icons/apple-touch-icon.png': [180, 180],
    'icons/og-image.png': [1200, 630]
  };
  for (const [file, expected] of Object.entries(dims)) {
    const size = pngSize(read(file));
    assert.deepEqual([size.width, size.height], expected, file);
    assert.ok(read(file).length > 10 * 1024, `${file} too small`);
  }
  for (const file of [
    'fonts/space-grotesk-latin.woff2', 'fonts/inter-latin.woff2',
    'fonts/OFL-Space-Grotesk.txt', 'fonts/OFL-Inter.txt'
  ]) {
    assert.ok(exists(file), `missing ${file}`);
    assert.ok(read(file).length > 200, `${file} too small`);
  }
  const manifest = JSON.parse(text('manifest.webmanifest'));
  assert.match(manifest.name, /Pulse — Liquid Glass Training Club/);
  assert.equal(manifest.start_url, './index.html');
  for (const icon of manifest.icons) {
    assert.ok(!/^https?:/.test(icon.src));
    assert.ok(exists(icon.src), `missing manifest icon ${icon.src}`);
  }
});

test('index: Project Shell, canonical, un solo h1, nessuna CDN, attribuzione media', () => {
  const html = text('index.html');
  assert.match(html, /data-project-shell/);
  assert.match(html, /data-id="bodyweight-timer"/);
  assert.match(html, /data-heading="div"/);
  assert.match(html, /rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/workout\/"/);
  assert.match(html, /assets\/workout\/og\.webp/);
  assert.match(html, /\.\.\/_shared\/shell\.js/);
  assert.match(html, /serviceWorker\.register\('\.\/sw\.js'/);
  assert.doesNotMatch(html, /top_buttons\.js|fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com/);
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.equal((html.match(/<main\b/g) || []).length, 1);
  assert.match(html, /© Gym visual — gymvisual\.com/);
  assert.match(html, /hasaneyldrm\/exercises-dataset/);
  assert.match(html, /data-i18n="app\.title"/);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids in index.html');

  const source = text('js/i18n.js');
  const enBlock = source.slice(source.indexOf('const EN = {'), source.indexOf('const DICTS'));
  const keys = new Set([...enBlock.matchAll(/^\s*(?:'([^']+)'|([A-Za-z0-9_.-]+))\s*:/gm)].map((m) => m[1] || m[2]));
  const refs = [];
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) refs.push(m[1]);
  for (const key of refs) assert.ok(keys.has(key), `missing i18n key: ${key}`);
});

test('dizionari IT/EN completi, ordinati e senza duplicati', () => {
  const source = text('js/i18n.js');
  const itBlock = source.slice(source.indexOf('const IT = {'), source.indexOf('const EN = {'));
  const enBlock = source.slice(source.indexOf('const EN = {'), source.indexOf('const DICTS'));
  const list = (block) => [...block.matchAll(/^\s*(?:'([^']+)'|([A-Za-z0-9_.-]+))\s*:/gm)].map((m) => m[1] || m[2]);
  const itKeys = list(itBlock);
  const enKeys = list(enBlock);
  assert.ok(itKeys.length > 100, `keys: ${itKeys.length}`);
  assert.equal(new Set(itKeys).size, itKeys.length, 'duplicate IT keys');
  assert.equal(new Set(enKeys).size, enKeys.length, 'duplicate EN keys');
  assert.deepEqual([...itKeys].sort(), [...enKeys].sort());
  for (const key of ['hero.lead', 'library.title', 'exercise.steps', 'timer.phase.work', 'help.mediaText', 'complete.title']) {
    assert.ok(itKeys.includes(key), `missing ${key}`);
  }
});

test('CSS Liquid Glass locale, senza CDN e con font locali', () => {
  const css = text('css/app.css');
  assert.match(css, /@font-face/);
  assert.match(css, /space-grotesk-latin\.woff2/);
  assert.match(css, /inter-latin\.woff2/);
  assert.match(css, /\.glass\b/);
  assert.match(css, /\.glass-blur\b/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /fonts\.googleapis|fonts\.gstatic|unpkg\.com|cdn\.jsdelivr/);
  for (const m of css.matchAll(/url\((['"]?)([^)]+)\)/g)) {
    const ref = m[2].trim().replace(/^['"]|['"]$/g, '').split('?')[0].split('#')[0];
    if (ref.startsWith('data:') || ref.startsWith('var(')) continue;
    assert.ok(!/^https?:/.test(ref), `remote css url: ${ref}`);
    assert.ok(exists(path.join('css', ref)), `missing css asset: ${ref}`);
  }
});

test('service worker 0.2.0 precache completo di moduli, asset Blender ed esercizi', () => {
  const sw = text('sw.js');
  assert.match(sw, /const __VERSIONED_APP_ID = "bodyweight-timer";/);
  assert.match(sw, /const __VERSIONED_APP_VERSION = "0\.2\.0";/);
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES = \["bodyweight-timer-"\]/);
  const literals = [...sw.matchAll(/'(\.\.?\/[^']+)'/g)].map((m) => m[1]);
  for (const url of new Set(literals)) {
    if (url === './') continue;
    const full = path.resolve(DIR, url);
    assert.ok(fs.existsSync(full), `SW asset missing: ${url}`);
  }
  for (const required of [
    './models/pulse-core.glb', './assets/workout/hero.webp', './assets/workout/og.webp',
    './assets/workout/turntable/pulse-00.webp', './assets/workout/turntable/pulse-23.webp',
    './assets/workout/icons/chest.webp', './assets/exercises/exercises.json',
    './fonts/space-grotesk-latin.woff2', './fonts/inter-latin.woff2',
    './js/config.js', './js/i18n.js', './js/storage.js', './js/audio.js', './js/timer.js',
    './js/exercises.js', './js/exercises-data.js', './js/glass.js', './js/turntable.js',
    './js/ui.js', './js/confetti.js', './js/main.js',
    '../_shared/tokens.css', '../_shared/shell.js', '../_shared/shell.css'
  ]) {
    assert.ok(sw.includes(required), `SW missing ${required}`);
  }
  const payload = JSON.parse(text('assets/exercises/exercises.json'));
  for (const ex of payload.exercises) {
    assert.ok(sw.includes(`./${ex.gif}`), `SW missing gif ${ex.gif}`);
    assert.ok(sw.includes(`./${ex.thumb}`), `SW missing thumb ${ex.thumb}`);
  }
});

test('pipeline e strumenti documentati presenti', () => {
  assert.match(text('blender/build_pulse_core.py'), /Pulse — Liquid Glass Training Club/);
  assert.match(text('blender/build_pulse_core.py'), /pulse-core\.glb/);
  assert.match(text('tools/fetch_exercises.py'), /7455efae41b330c265e7cd4b78dfa848e7ce5ebd/);
  assert.match(text('tools/fetch_exercises.py'), /Gym visual/);
  assert.match(text('tools/make_icons.py'), /Pulse/);
  assert.match(text('tools/check-links.mjs'), /Pulse|workout/i);
  assert.match(text('README.md'), /Gym visual/);
  assert.match(text('README.md'), /https:\/\/gymvisual\.com\/content\/3-terms-and-conditions-of-use/);
});
