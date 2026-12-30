#!/usr/bin/env node
/**
 * Streaming — link checker.
 *
 * Verifies every internal asset/link (HTML, CSS, JS, manifest, service worker,
 * README, portfolio catalog) and, unless --offline is passed, probes the live
 * Internet Archive and YouTube endpoints the app depends on.
 *
 * Usage:
 *   node projects/streaming/tools/check-links.mjs
 *   node projects/streaming/tools/check-links.mjs --offline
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
const check = (ok, message, bucket = errors) => { if (!ok) bucket.push(message); };

/* ------------------------------------------------------------------ locals */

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

const css = read('css/app.css');
for (const m of css.matchAll(/url\((['"]?)([^)]+)\)/g)) {
  const ref = m[2].trim();
  if (ref.startsWith('var(') || ref.startsWith('data:')) continue;
  const clean = ref.replace(/^['"]|['"]$/g, '').split('?')[0].split('#')[0];
  if (/^(?:https?:)?\/\//.test(clean)) { check(false, `CSS remote url: ${ref}`); continue; }
  check(exists(resolve(APP, 'css', clean)), `css/app.css: missing ${ref}`);
}

const manifest = JSON.parse(read('manifest.webmanifest'));
check(exists(resolve(APP, manifest.start_url)), `manifest start_url missing: ${manifest.start_url}`);
for (const icon of manifest.icons) check(exists(resolve(APP, icon.src)), `manifest icon missing: ${icon.src}`);
const og = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1] || '';
check(og.endsWith('/projects/streaming/assets/cinema/og.webp'), 'og:image should point to assets/cinema/og.webp');
check(exists(join(APP, 'assets/cinema/og.webp')), 'assets/cinema/og.webp missing');

// Service worker assets (literal + generated frame/category lists).
const sw = read('sw.js');
for (const m of sw.matchAll(/'(\.\/[^']+)'/g)) {
  const ref = m[1];
  if (ref === './' || ref.startsWith('./assets/cinema/turntable/') || ref.includes('${')) continue;
  check(exists(resolve(APP, ref)), `sw.js: missing precache ${ref}`);
}
for (let i = 0; i < 24; i++) {
  const f = `assets/cinema/turntable/cinema-${String(i).padStart(2, '0')}.webp`;
  check(exists(join(APP, f)), `missing turntable frame ${f}`);
}
for (const id of ['popular', 'documentary', 'prelinger', 'feature', 'cartoons', 'nasa', 'news', 'concerts', 'science', 'silent', 'italy']) {
  check(exists(join(APP, `assets/cinema/categories/${id}.webp`)), `missing category art ${id}`);
}
for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
  check(sw.includes(`./js/${file}`), `sw.js: js/${file} not precached`);
}
check(exists(join(APP, 'assets/cinema/icon-source.png')), 'icon-source.png missing');
check(exists(join(APP, 'models3d/cinema-prism.glb')), 'cinema-prism.glb missing');
check(exists(join(APP, 'blender/build_cinema_prism.py')), 'Blender script missing');

// README + CHANGELOG internal links.
const readme = read('README.md');
for (const m of readme.matchAll(/\]\(([^)]+)\)/g)) {
  const link = m[1];
  if (/^(?:https?:|#)/.test(link)) continue;
  check(exists(resolve(APP, link.split('#')[0])), `README link missing: ${link}`);
}
check(exists(join(APP, 'CHANGELOG.md')), 'CHANGELOG.md missing');

// Project shell back/home + catalog.
const shellBack = /data-back="([^"]+)"/.exec(html)?.[1] || '';
const shellHome = /data-home="([^"]+)"/.exec(html)?.[1] || '';
check(exists(resolve(APP, shellBack)), `shell back link missing: ${shellBack}`);
check(exists(resolve(APP, shellHome)), `shell home link missing: ${shellHome}`);
const catalogData = readFileSync(join(ROOT, 'assets/js/projects-data.js'), 'utf8');
check(catalogData.includes('"href": "projects/streaming/index.html"'), 'projects-data.js entry missing');
check(exists(join(APP, 'index.html')), 'index.html missing');

/* ------------------------------------------------------------------ external */

async function probeExternal() {
  const get = (url) => fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'streaming-link-check/0.2' } });

  // 1. Advanced search API (CORS + JSON + at least one public-domain prelinger movie).
  let sampleId = '';
  try {
    const url = 'https://archive.org/advancedsearch.php?q=collection%3Aprelinger+AND+mediatype%3Amovies&fl%5B%5D=identifier&sort%5B%5D=downloads+desc&rows=1&output=json';
    const res = await get(url);
    check(res.status === 200, `advancedsearch status ${res.status}`);
    check((res.headers.get('content-type') || '').includes('json'), 'advancedsearch not JSON');
    check(res.headers.get('access-control-allow-origin') === '*', 'advancedsearch missing CORS *');
    const data = await res.json();
    sampleId = data?.response?.docs?.[0]?.identifier || '';
    check(Number(data?.response?.numFound) > 0 && sampleId, 'advancedsearch returned no sample identifier');
    if (sampleId) notes.push(`external ok: Archive advancedsearch (sample: ${sampleId})`);
  } catch (error) {
    check(false, `advancedsearch: ${error?.message || error}`);
  }
  if (!sampleId) return 0;
  let okCount = 1;
  const id = encodeURIComponent(sampleId);

  // 2. Metadata API for the sampled item.
  try {
    const res = await get(`https://archive.org/metadata/${id}`);
    check(res.status === 200, `metadata status ${res.status}`);
    const data = await res.json();
    check(Array.isArray(data?.files) && data.files.length > 0, `metadata for ${sampleId} has no files`);
    if (Array.isArray(data?.files) && data.files.length) { notes.push(`external ok: Archive metadata (${data.files.length} files)`); okCount++; }
  } catch (error) {
    check(false, `metadata: ${error?.message || error}`);
  }

  // 3. Download endpoint (directory or redirect is fine).
  try {
    const res = await get(`https://archive.org/download/${id}/`);
    check([200, 301, 302].includes(res.status), `download endpoint status ${res.status}`);
    notes.push(`external ok: Archive download endpoint (${res.status})`);
    okCount++;
  } catch (error) {
    check(false, `download endpoint: ${error?.message || error}`);
  }

  // 4. Thumbnail service.
  try {
    const res = await get(`https://archive.org/services/img/${id}`);
    check([200, 301, 302].includes(res.status), `thumbnail status ${res.status}`);
    notes.push(`external ok: Archive thumbnail service (${res.status})`);
    okCount++;
  } catch (error) {
    check(false, `thumbnail: ${error?.message || error}`);
  }

  // 5. YouTube privacy-enhanced embed endpoint (HEAD/GET).
  try {
    const res = await get('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    check([200, 301, 302].includes(res.status), `youtube-nocookie status ${res.status}`);
    notes.push(`external ok: YouTube privacy-enhanced embed (${res.status})`);
    okCount++;
  } catch (error) {
    check(false, `youtube-nocookie: ${error?.message || error}`);
  }
  return okCount;
}

let externalChecked = 0;
const EXTERNAL_TOTAL = 5;
if (!OFFLINE) {
  externalChecked = await probeExternal();
  // README source links: report as warnings only (external documentation can rate-limit requests).
  const links = [...new Set([...readme.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]))];
  for (const link of links) {
    try {
      const res = await fetch(link, { redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'streaming-link-check/0.2' } });
      if (res.status >= 400) warnings.push(`README link ${link} -> HTTP ${res.status}`);
      else notes.push(`readme ok: ${link} (${res.status})`);
    } catch (error) {
      warnings.push(`README link ${link} unreachable: ${error?.message || error}`);
    }
  }
}

/* ------------------------------------------------------------------ report */

console.log(`Streaming link check — local ${APP}`);
console.log(`  internal checks: ${errors.length ? '' : 'ok'}`);
if (!OFFLINE) console.log(`  external endpoints checked: ${externalChecked}/${EXTERNAL_TOTAL}`);
for (const note of notes) console.log(`  ✓ ${note}`);
for (const warning of warnings) console.log(`  ! ${warning}`);
if (errors.length) {
  console.error('\nErrors:');
  for (const error of errors) console.error(`  ✗ ${error}`);
  process.exit(1);
}
console.log('\nAll links OK' + (warnings.length ? ` (${warnings.length} warnings)` : ''));
