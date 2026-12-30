#!/usr/bin/env node
/**
 * Genetic Art — link checker.
 * Verifies every internal asset/link (HTML, CSS, JS, vendor Three.js addons,
 * manifest, service worker precache, README, legacy stub, portfolio catalog)
 * and, unless --offline is passed, probes README external links as warnings.
 *
 * Usage:
 *   node projects/genetic-art/tools/check-links.mjs
 *   node projects/genetic-art/tools/check-links.mjs --offline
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

/* ------------------------------------------------------------------ local */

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
if (importMap) {
  const imports = JSON.parse(importMap[1]).imports || {};
  check(imports.three === './vendor/three/three.module.js', 'importmap three must point to local vendor');
  check(imports['three/addons/'] === './vendor/three/addons/', 'importmap addons must point to local vendor');
} else errors.push('importmap missing');

const css = read('css/app.css');
for (const m of css.matchAll(/url\((['"]?)([^)]+)\)/g)) {
  const ref = m[2].trim();
  if (ref.startsWith('var(') || ref.startsWith('data:')) continue;
  const clean = ref.replace(/^['"]|['"]$/g, '').split('?')[0].split('#')[0];
  if (/^(?:https?:)?\/\//.test(clean)) { check(false, `CSS remote url: ${ref}`); continue; }
  check(exists(resolve(APP, 'css', clean)), `css/app.css: missing ${ref}`);
}

// Vendor Three.js and addon relative imports.
const vendorDir = join(APP, 'vendor/three');
check(exists(join(vendorDir, 'three.module.js')), 'vendor three.module.js missing');
const walk = (dir) => fsWalk(dir);
function fsWalk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...fsWalk(p)); else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}
for (const file of walk(vendorDir)) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
    const ref = m[1];
    if (ref === 'three') continue;
    check(ref.startsWith('.') && exists(resolve(dirname(file), ref)), `${file.replace(APP + '/', '')}: unresolved import ${ref}`);
  }
}

const manifest = JSON.parse(read('manifest.webmanifest'));
check(exists(resolve(APP, manifest.start_url)), `manifest start_url missing: ${manifest.start_url}`);
for (const icon of manifest.icons) check(exists(resolve(APP, icon.src)), `manifest icon missing: ${icon.src}`);
const og = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] || '';
check(og.endsWith('/projects/genetic-art/assets/genetic/og.webp'), 'og:image should point to assets/genetic/og.webp');
check(exists(join(APP, 'assets/genetic/og.webp')), 'assets/genetic/og.webp missing');

// Service worker precache.
const sw = read('sw.js');
for (const m of sw.matchAll(/'(\.\/[^']+)'/g)) {
  const ref = m[1];
  if (ref === './' || ref.includes('${') || ref.startsWith('./assets/genetic/turntable/') || ref.startsWith('./assets/genetic/types/')) continue;
  check(exists(resolve(APP, ref)), `sw.js: missing precache ${ref}`);
}
for (let i = 0; i < 24; i++) check(exists(join(APP, `assets/genetic/turntable/helix-${String(i).padStart(2, '0')}.webp`)), `missing turntable frame ${i}`);
for (const id of ['orb', 'stem', 'ribbon', 'ring', 'crystal', 'amoeba']) check(exists(join(APP, `assets/genetic/types/${id}.webp`)), `missing type token ${id}`);
for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) check(sw.includes(`./js/${file}`), `sw.js: js/${file} not precached`);
check(exists(join(APP, 'models3d/helix-core.glb')), 'models3d/helix-core.glb missing');
check(exists(join(APP, 'blender/build_helix_core.py')), 'Blender script missing');
check(exists(join(APP, 'assets/genetic/icon-source.png')), 'icon-source.png missing');

// README + CHANGELOG.
const readme = read('README.md');
for (const m of readme.matchAll(/\]\(([^)]+)\)/g)) {
  const link = m[1];
  if (/^(?:https?:|#)/.test(link)) continue;
  check(exists(resolve(APP, link.split('#')[0])), `README link missing: ${link}`);
}
check(exists(join(APP, 'CHANGELOG.md')), 'CHANGELOG.md missing');

// Shell links, legacy stub, catalog.
const shellBack = /data-back="([^"]+)"/.exec(html)?.[1] || '';
const shellHome = /data-home="([^"]+)"/.exec(html)?.[1] || '';
check(exists(resolve(APP, shellBack)), `shell back link missing: ${shellBack}`);
check(exists(resolve(APP, shellHome)), `shell home link missing: ${shellHome}`);
const legacy = read('legacy-genetic-art.html');
check(legacy.includes('./legacy-genetic-art.webmanifest') && legacy.includes('./legacy-genetic-art-sw.js') && legacy.includes('./index.html'), 'legacy stub must reference manifest, sw and ./index.html');
const projectsData = readFileSync(join(ROOT, 'assets/js/projects-data.js'), 'utf8');
const entryRe = /"id": "genetic-art"[\s\S]{0,900}?"href": "([^"]+)"/;
const catalogHref = entryRe.exec(projectsData)?.[1];
check(catalogHref === 'projects/genetic-art/index.html', `projects-data.js href should be index.html (got ${catalogHref})`);
check(exists(join(APP, 'index.html')), 'index.html missing');

/* ------------------------------------------------------------------ external (README links, warnings only) */

if (!OFFLINE) {
  const links = [...new Set([...readme.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]))];
  for (const link of links) {
    try {
      const res = await fetch(link, { redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'genetic-art-link-check/0.2' } });
      if (res.status >= 400) warnings.push(`README link ${link} -> HTTP ${res.status}`);
      else notes.push(`readme ok: ${link} (${res.status})`);
    } catch (error) {
      warnings.push(`README link ${link} unreachable: ${error?.message || error}`);
    }
  }
}

console.log(`Genetic Art link check — local ${APP}`);
console.log(`  internal checks: ${errors.length ? '' : 'ok'}`);
for (const n of notes) console.log(`  ✓ ${n}`);
for (const w of warnings) console.log(`  ! ${w}`);
if (errors.length) {
  console.error('\nErrors:');
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('\nAll links OK' + (warnings.length ? ` (${warnings.length} warnings)` : ''));
