#!/usr/bin/env node
/**
 * Pulse — link checker.
 * Verifies internal assets/links (HTML, CSS, JS imports, manifest, service
 * worker precache, exercise media, README, catalog) and probes README external
 * links as warnings unless --offline is passed.
 *
 * Usage:
 *   node projects/workout/tools/check-links.mjs
 *   node projects/workout/tools/check-links.mjs --offline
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
const shellBack = /data-back="([^"]+)"/.exec(html)?.[1] || '';
const shellHome = /data-home="([^"]+)"/.exec(html)?.[1] || '';
check(exists(resolve(APP, shellBack)), `shell back link missing: ${shellBack}`);
check(exists(resolve(APP, shellHome)), `shell home link missing: ${shellHome}`);
const og = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] || '';
check(og.endsWith('/projects/workout/assets/workout/og.webp'), 'og:image should point to assets/workout/og.webp');
check(html.includes('© Gym visual — gymvisual.com'), 'index.html must keep the Gym visual attribution');
check(html.includes('hasaneyldrm/exercises-dataset'), 'index.html must link the exercise dataset');

/* ------------------------------------------------------------------ css */

const css = read('css/app.css');
for (const m of css.matchAll(/url\((['"]?)([^)]+)\)/g)) {
  const ref = m[2].trim();
  if (ref.startsWith('var(') || ref.startsWith('data:')) continue;
  const clean = ref.replace(/^['"]|['"]$/g, '').split('?')[0].split('#')[0];
  if (/^(?:https?:)?\/\//.test(clean)) { check(false, `CSS remote url: ${ref}`); continue; }
  check(exists(resolve(APP, 'css', clean)), `css/app.css: missing ${ref}`);
}

/* ------------------------------------------------------------------ js imports */

for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
  const src = read('js/' + file);
  for (const m of src.matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)) {
    const ref = m[1];
    if (!ref.startsWith('.')) { check(false, `js/${file}: remote/unexpected import ${ref}`); continue; }
    check(exists(resolve(APP, 'js', ref)), `js/${file}: unresolved import ${ref}`);
  }
}

/* ------------------------------------------------------------------ manifest + sw */

const manifest = JSON.parse(read('manifest.webmanifest'));
check(exists(resolve(APP, manifest.start_url)), `manifest start_url missing: ${manifest.start_url}`);
for (const icon of manifest.icons) check(exists(resolve(APP, icon.src)), `manifest icon missing: ${icon.src}`);

const sw = read('sw.js');
for (const m of sw.matchAll(/'(\.\.?\/[^']+)'/g)) {
  const ref = m[1];
  if (ref === './') continue;
  check(exists(resolve(APP, ref)), `sw.js: missing precache ${ref}`);
}
const payload = JSON.parse(read('assets/exercises/exercises.json'));
check(payload.exercises.length === 30, `expected 30 curated exercises, got ${payload.exercises.length}`);
for (const ex of payload.exercises) {
  check(exists(join(APP, ex.gif)), `missing exercise gif ${ex.gif}`);
  check(exists(join(APP, ex.thumb)), `missing exercise thumb ${ex.thumb}`);
  check(sw.includes(`./${ex.gif}`), `sw.js missing ${ex.gif}`);
  check(sw.includes(`./${ex.thumb}`), `sw.js missing ${ex.thumb}`);
  check(ex.attribution === '© Gym visual — https://gymvisual.com/', `bad attribution on ${ex.id}`);
}
for (let i = 0; i < 24; i += 1) {
  check(exists(join(APP, `assets/workout/turntable/pulse-${String(i).padStart(2, '0')}.webp`)), `missing turntable frame ${i}`);
}
for (const needed of [
  './models/pulse-core.glb', './assets/workout/hero.webp', './assets/workout/og.webp',
  './assets/workout/icons/all.webp', './assets/workout/icons/cardio.webp',
  './fonts/space-grotesk-latin.woff2', './fonts/inter-latin.woff2',
  './assets/exercises/exercises.json', './assets/exercises/NOTICE.md',
  './assets/exercises/LICENSE-dataset.txt', './assets/exercises/SOURCES.md',
  '../_shared/shell.js'
]) {
  check(sw.includes(needed), `sw.js missing required asset ${needed}`);
}
for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
  check(sw.includes(`./js/${file}`), `sw.js: js/${file} not precached`);
}
check(exists(join(APP, 'assets/exercises/NOTICE.md')), 'assets/exercises/NOTICE.md missing');
check(read('assets/exercises/NOTICE.md').includes('© Gym visual — https://gymvisual.com/'), 'NOTICE.md attribution missing');
check(exists(join(APP, 'blender/build_pulse_core.py')), 'Blender script missing');
check(exists(join(APP, 'tools/make_icons.py')), 'tools/make_icons.py missing');
check(exists(join(APP, 'tools/fetch_exercises.py')), 'tools/fetch_exercises.py missing');

/* ------------------------------------------------------------------ readme, changelog, catalog */

const readme = read('README.md');
for (const m of readme.matchAll(/\]\(([^)]+)\)/g)) {
  const link = m[1];
  if (/^(?:https?:|#)/.test(link)) continue;
  check(exists(resolve(APP, link.split('#')[0])), `README link missing: ${link}`);
}
check(readme.includes('© Gym visual — https://gymvisual.com/'), 'README attribution missing');
check(exists(join(APP, 'CHANGELOG.md')), 'CHANGELOG.md missing');

const projectsData = readFileSync(join(ROOT, 'assets/js/projects-data.js'), 'utf8');
const entryRe = /"id": "bodyweight-timer"[\s\S]{0,900}?"href": "([^"]+)"/;
const catalogHref = entryRe.exec(projectsData)?.[1];
check(catalogHref === 'projects/workout/index.html', `projects-data.js href should be index.html (got ${catalogHref})`);
const catalog = JSON.parse(readFileSync(join(ROOT, 'data/catalog.json'), 'utf8'));
const catalogItem = (catalog.items || []).find((item) => item.id === 'bodyweight-timer' || item.dir === 'projects/workout');
check(!!catalogItem, 'data/catalog.json missing bodyweight-timer entry');
if (catalogItem) {
  check(catalogItem.url === 'projects/workout/index.html', 'catalog url should be projects/workout/index.html');
  check(catalogItem.version === '0.2.0', `catalog version should be 0.2.0 (got ${catalogItem.version})`);
}

const version = JSON.parse(read('version.json')).version;
check(read('sw.js').includes(`const __VERSIONED_APP_VERSION = "${version}";`), 'sw.js version does not match version.json');
check(readme.includes(`**Versione:** \`${version}\``), 'README version does not match version.json');

/* ------------------------------------------------------------------ external (README links, warnings only) */

if (!OFFLINE) {
  const links = [...new Set([...readme.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]))];
  for (const link of links) {
    try {
      const res = await fetch(link, { redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'pulse-link-check/0.2' } });
      if (res.status >= 400) warnings.push(`README link ${link} -> HTTP ${res.status}`);
      else notes.push(`readme ok: ${link} (${res.status})`);
    } catch (error) {
      warnings.push(`README link ${link} unreachable: ${error?.message || error}`);
    }
  }
}

console.log(`Pulse link check — local ${APP}`);
console.log(`  internal checks: ${errors.length ? '' : 'ok'}`);
for (const n of notes) console.log(`  ✓ ${n}`);
for (const w of warnings) console.log(`  ! ${w}`);
if (errors.length) {
  console.error('\nErrors:');
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('\nAll links OK' + (warnings.length ? ` (${warnings.length} warnings)` : ''));
