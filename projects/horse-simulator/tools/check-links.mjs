#!/usr/bin/env node
/**
 * The Royal Derby — link checker.
 * Verifies every internal asset/link (HTML, CSS, JS imports, vendor Three.js
 * addons, manifest, service worker precache, README, portfolio catalog) and,
 * unless --offline is passed, probes README external links as warnings.
 *
 * Usage:
 *   node projects/horse-simulator/tools/check-links.mjs
 *   node projects/horse-simulator/tools/check-links.mjs --offline
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const ROOT = resolve(APP, '../..');
const OFFLINE = process.argv.includes('--offline');
const errors = [];
const warnings = [];
const notes = [];
const read = (file) => readFileSync(join(APP, file), 'utf8');
const exists = (p) => existsSync(p) && statSync(p).isFile();
const check = (ok, msg, bucket = errors) => { if (!ok) bucket.push(msg); };

/* ------------------------------------------------------------------ html */

const html = read('index.html');
for (const m of html.matchAll(/<(?:link|script|img)\b([^>]*)>/g)) {
  const raw = m[1];
  const attr = /\b(?:href|src)="([^"]+)"/.exec(raw);
  if (!attr) continue;
  const ref = attr[1];
  if (/rel="(?:canonical|alternate)"/.test(raw)) continue;
  if (/^(?:https?:|data:|#)/.test(ref)) { check(false, `index.html: remote/inline asset not expected: ${ref}`); continue; }
  check(exists(resolve(APP, ref.split('?')[0].split('#')[0])), `index.html: missing ${ref}`);
}
const importMap = /<script type="importmap">\s*(\{[\s\S]*?\})\s*<\/script>/.exec(html);
let imports = {};
if (importMap) imports = JSON.parse(importMap[1]).imports || {};
else errors.push('importmap missing');
check(imports.three === './vendor/three/three.module.js', 'importmap three must point to local vendor');
check(imports['three/addons/'] === './vendor/three/addons/', 'importmap addons must point to local vendor');

const shellBack = /data-back="([^"]+)"/.exec(html)?.[1] || '';
const shellHome = /data-home="([^"]+)"/.exec(html)?.[1] || '';
check(exists(resolve(APP, shellBack)), `shell back link missing: ${shellBack}`);
check(exists(resolve(APP, shellHome)), `shell home link missing: ${shellHome}`);
const og = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] || '';
check(og.endsWith('/projects/horse-simulator/assets/derby/og.webp'), 'og:image should point to assets/derby/og.webp');

/* ------------------------------------------------------------------ css */

const css = read('css/app.css');
for (const m of css.matchAll(/url\((['"]?)([^)]+)\)/g)) {
  const ref = m[2].trim();
  if (ref.startsWith('var(') || ref.startsWith('data:')) continue;
  const clean = ref.replace(/^['"]|['"]$/g, '').split('?')[0].split('#')[0];
  if (/^(?:https?:)?\/\//.test(clean)) { check(false, `CSS remote url: ${ref}`); continue; }
  check(exists(resolve(APP, 'css', clean)), `css/app.css: missing ${ref}`);
}

/* ------------------------------------------------------------------ js + vendor imports */

function walkJs(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walkJs(p, out);
    else if (entry.name.endsWith('.js')) out.push(p);
  }
  return out;
}

function checkImports(file) {
  const src = readFileSync(file, 'utf8');
  const rel = file.replace(APP + '/', '');
  for (const m of src.matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)) {
    const ref = m[1];
    if (ref === 'three') {
      check(exists(join(APP, 'vendor/three/three.module.js')), `${rel}: vendor three missing`);
    } else if (ref.startsWith('three/addons/')) {
      const target = join(APP, 'vendor/three/addons', ref.slice('three/addons/'.length));
      check(exists(target), `${rel}: unresolved addon ${ref}`);
    } else if (ref.startsWith('.')) {
      check(exists(resolve(dirname(file), ref)), `${rel}: unresolved import ${ref}`);
    }
  }
}

for (const file of walkJs(join(APP, 'js'))) checkImports(file);
for (const file of walkJs(join(APP, 'vendor/three'))) checkImports(file);

/* ------------------------------------------------------------------ manifest + sw */

const manifest = JSON.parse(read('manifest.webmanifest'));
check(exists(resolve(APP, manifest.start_url)), `manifest start_url missing: ${manifest.start_url}`);
for (const icon of manifest.icons) check(exists(resolve(APP, icon.src)), `manifest icon missing: ${icon.src}`);

const sw = read('sw.js');
for (const m of sw.matchAll(/'(\.\/[^']+)'/g)) {
  const ref = m[1];
  if (ref === './') continue;
  check(exists(resolve(APP, ref)), `sw.js: missing precache ${ref}`);
}
for (let i = 0; i < 24; i += 1) {
  check(exists(join(APP, `assets/derby/turntable/derby-${String(i).padStart(2, '0')}.webp`)), `missing turntable frame ${i}`);
}
for (const id of ['sun', 'cloud', 'rain', 'wind']) check(exists(join(APP, `assets/derby/weather/${id}.webp`)), `missing weather token ${id}`);
for (const id of ['win', 'place', 'eachway', 'forecast']) check(exists(join(APP, `assets/derby/bets/${id}.webp`)), `missing bet token ${id}`);
for (const id of ['bay', 'chestnut', 'black', 'grey']) check(exists(join(APP, `img/horses/portrait-${id}.webp`)), `missing portrait ${id}`);
for (const id of ['idle', 'racing', 'photo', 'verdict']) check(exists(join(APP, `assets/derby/state-${id}.webp`)), `missing state still ${id}`);
for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
  check(sw.includes(`./js/${file}`), `sw.js: js/${file} not precached`);
}
for (const needed of [
  './models/royal-horse.glb', './assets/derby/hero.webp', './assets/derby/og.webp',
  './vendor/three/three.module.js', './vendor/three/addons/loaders/GLTFLoader.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js', './vendor/three/addons/controls/OrbitControls.js',
  './vendor/three/addons/postprocessing/UnrealBloomPass.js', './fonts/cormorant-garamond-latin.woff2'
]) {
  check(sw.includes(needed), `sw.js missing required asset ${needed}`);
}
check(exists(join(APP, 'models/royal-horse.glb')), 'models/royal-horse.glb missing');
check(exists(join(APP, 'blender/build_royal_horse.py')), 'Blender script missing');
check(exists(join(APP, 'tools/make_icons.py')), 'tools/make_icons.py missing');
check(exists(join(APP, 'assets/derby/icon-source.png')), 'assets/derby/icon-source.png missing');

/* ------------------------------------------------------------------ readme, changelog, catalog */

const readme = read('README.md');
for (const m of readme.matchAll(/\]\(([^)]+)\)/g)) {
  const link = m[1];
  if (/^(?:https?:|#)/.test(link)) continue;
  check(exists(resolve(APP, link.split('#')[0])), `README link missing: ${link}`);
}
check(exists(join(APP, 'CHANGELOG.md')), 'CHANGELOG.md missing');

const projectsData = readFileSync(join(ROOT, 'assets/js/projects-data.js'), 'utf8');
const entryRe = /"id": "royal-derby-sim"[\s\S]{0,900}?"href": "([^"]+)"/;
const catalogHref = entryRe.exec(projectsData)?.[1];
check(catalogHref === 'projects/horse-simulator/index.html', `projects-data.js href should be index.html (got ${catalogHref})`);
const catalog = JSON.parse(readFileSync(join(ROOT, 'data/catalog.json'), 'utf8'));
const catalogItem = (catalog.items || []).find((item) => item.id === 'royal-derby-sim' || item.dir === 'projects/horse-simulator');
check(!!catalogItem, 'data/catalog.json missing royal-derby-sim entry');
if (catalogItem) {
  check(catalogItem.url === 'projects/horse-simulator/index.html', 'catalog url should be projects/horse-simulator/index.html');
  check(catalogItem.version === '0.3.0', `catalog version should be 0.3.0 (got ${catalogItem.version})`);
}

const version = JSON.parse(read('version.json')).version;
check(read('sw.js').includes(`const __VERSIONED_APP_VERSION = "${version}";`), 'sw.js version does not match version.json');
check(readme.includes(`**Versione:** \`${version}\``), 'README version does not match version.json');

/* ------------------------------------------------------------------ external (README links, warnings only) */

if (!OFFLINE) {
  const links = [...new Set([...readme.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]))];
  for (const link of links) {
    try {
      const res = await fetch(link, { redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'royal-derby-link-check/0.3' } });
      if (res.status >= 400) warnings.push(`README link ${link} -> HTTP ${res.status}`);
      else notes.push(`readme ok: ${link} (${res.status})`);
    } catch (error) {
      warnings.push(`README link ${link} unreachable: ${error?.message || error}`);
    }
  }
}

console.log(`The Royal Derby link check — local ${APP}`);
console.log(`  internal checks: ${errors.length ? '' : 'ok'}`);
for (const n of notes) console.log(`  ✓ ${n}`);
for (const w of warnings) console.log(`  ! ${w}`);
if (errors.length) {
  console.error('\nErrors:');
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('\nAll links OK' + (warnings.length ? ` (${warnings.length} warnings)` : ''));
