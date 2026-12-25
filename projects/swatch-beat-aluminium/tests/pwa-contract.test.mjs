import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(rel) {
  return fs.readFileSync(path.join(projectDir, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(projectDir, rel));
}

function pngSize(rel) {
  const buf = fs.readFileSync(path.join(projectDir, rel));
  assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${rel} is a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('manifest is complete, Italian and points to existing icons', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'it');
  assert.equal(manifest.theme_color, '#0d1013');
  assert.equal(manifest.background_color, '#090b0e');
  assert.match(manifest.name, /Beat Aluminium/);
  assert.equal(manifest.short_name, 'Beat Watch');
  assert.ok(manifest.short_name.length <= 12);
  assert.ok(manifest.description.length > 40);

  const icons = manifest.icons || [];
  const bySrc = new Map(icons.map((icon) => [icon.src, icon]));
  assert.deepEqual(bySrc.get('./icons/icon-192.png'), {
    src: './icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'
  });
  assert.ok(icons.some((i) => i.src === './icons/icon-512.png' && i.purpose === 'any'));
  assert.ok(icons.some((i) => i.src === './icons/icon-maskable-512.png' && i.purpose === 'maskable' && i.sizes === '512x512'));
  assert.ok(!icons.some((i) => i.src === './icons/icon-512.png' && i.purpose === 'maskable'));
  assert.ok(icons.some((i) => i.src === './icons/apple-touch-icon.png' && i.sizes === '180x180'));
  assert.ok(icons.some((i) => i.src === './icon.svg' && i.type === 'image/svg+xml'));

  for (const icon of icons) {
    assert.ok(exists(icon.src.replace(/^\.\//, '')), `missing icon file ${icon.src}`);
  }
  assert.deepEqual(pngSize('icons/icon-192.png'), { width: 192, height: 192 });
  assert.deepEqual(pngSize('icons/icon-512.png'), { width: 512, height: 512 });
  assert.deepEqual(pngSize('icons/icon-maskable-512.png'), { width: 512, height: 512 });
  assert.deepEqual(pngSize('icons/apple-touch-icon.png'), { width: 180, height: 180 });
  assert.deepEqual(pngSize('icons/og-image.png'), { width: 1200, height: 630 });
  assert.match(read('icon.svg'), /^<svg\b[\s\S]*<\/svg>\s*$/);
});

test('index.html is a valid Italian PWA page with no external assets', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="it">/);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<meta name="description" content="[^"]{40,}">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/swatch-beat-aluminium\/">/);
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/icons\/apple-touch-icon\.png">/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /navigator\.serviceWorker\.register\('\.\/sw\.js'/);
  assert.match(html, /<meta property="og:title" content="[^"]*Beat Aluminium[^"]*">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/swatch-beat-aluminium\/">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/lucagandolfi77\.github\.io\/portfolio\/projects\/swatch-beat-aluminium\/icons\/og-image\.png">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  assert.ok(exists('icons/og-image.png'));

  // Only canonical and Open Graph/Twitter URL metadata may contain absolute URLs.
  const withoutMetadata = html
    .replace(/<link rel="canonical"[^>]*>/, '')
    .replace(/<meta\s+(?:property|name)="(?:og:url|og:image|twitter:image)"[^>]*>/g, '');
  assert.doesNotMatch(withoutMetadata, /https?:\/\/(?!www\.w3\.org)/);
  assert.doesNotMatch(withoutMetadata, /<script[^>]+\bsrc="https?:/);
  assert.doesNotMatch(withoutMetadata, /<link[^>]+\bhref="https?:/);

  // No inline event handlers.
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);

  // Every relative href/src target exists on disk.
  for (const match of html.matchAll(/\b(?:href|src)\s*=\s*"([^"]+)"/g)) {
    const target = match[1];
    if (/^(https?:|mailto:|tel:|#|data:|javascript:)/.test(target)) continue;
    const clean = target.split('#')[0].split('?')[0];
    if (!clean) continue;
    const resolved = path.resolve(projectDir, clean);
    assert.ok(fs.existsSync(resolved), `broken reference in index.html: ${target}`);
  }

  // Duplicate ids break DOM lookups.
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids in index.html');
});

test('service worker uses the repository versioning contract and precaches the shell', () => {
  const sw = read('sw.js');
  const version = JSON.parse(read('version.json'));

  assert.ok(sw.startsWith('// versioning:start'));
  assert.match(sw, /const __VERSIONED_APP_ID = "swatch-beat-aluminium";/);
  assert.match(sw, new RegExp(`const __VERSIONED_APP_VERSION = "${version.version.replace(/\./g, '\\.')}";`));
  assert.match(sw, /const __VERSIONED_BUILD_ID = "__BUILD_ID__";/);
  assert.match(sw, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--\$\{__VERSIONED_APP_VERSION\}--\$\{__VERSIONED_BUILD_ID\}`;/);
  assert.match(sw, /const __VERSIONED_LEGACY_PREFIXES = \["swatch-beat-"\]/);
  assert.match(sw, /const CACHE = __VERSIONED_CACHE_NAME;/);
  assert.ok(sw.includes('// versioning:cleanup'));
  assert.match(sw, /__VERSIONED_LEGACY_PREFIXES\.some\(\(prefix\) => name\.startsWith\(prefix\)\)/);
  assert.match(sw, /self\.addEventListener\('install'/);
  assert.match(sw, /self\.addEventListener\('fetch'/);

  const coreMatch = /const CORE = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(coreMatch, 'CORE asset list present');
  const core = [...coreMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const required of [
    './', './index.html', './manifest.webmanifest', './icon.svg',
    './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png', './css/style.css', './js/beat-core.js', './js/app.js',
    './models3d/beat-aluminium.glb', './models3d/beat-ufo.glb'
  ]) {
    assert.ok(core.includes(required), `service worker does not precache ${required}`);
  }
  for (let i = 0; i < 24; i += 1) {
    const frame = `./models3d/frames/beat-${String(i).padStart(2, '0')}.png`;
    assert.ok(core.includes(frame), `service worker does not precache ${frame}`);
  }
  for (let i = 0; i < 16; i += 1) {
    const frame = `./models3d/frames/ufo-${String(i).padStart(2, '0')}.png`;
    assert.ok(core.includes(frame), `service worker does not precache ${frame}`);
  }
  for (const url of core) {
    if (url === './') continue;
    assert.ok(!/^https?:/.test(url), `remote asset in precache: ${url}`);
    assert.ok(exists(url.replace(/^\.\//, '')), `precached file missing: ${url}`);
  }
});

test('version metadata agrees across version.json, README, CHANGELOG and SW', () => {
  const version = JSON.parse(read('version.json'));
  assert.equal(version.id, 'swatch-beat-aluminium');
  assert.equal(version.type, 'project');
  assert.equal(version.version, '2.0.0');
  assert.equal(version.status, 'stable');
  assert.equal(version.releaseDate, '2026-12-17');

  const readme = read('README.md');
  assert.match(readme, /<!-- versioning:start -->/);
  assert.match(readme, /\*\*Versione:\*\* `2\.0\.0`/);
  assert.match(readme, /\*\*Stato:\*\* Stable/);
  assert.match(readme, /\*\*Ultimo aggiornamento:\*\* 2026-12-17/);
  assert.match(readme, /Consulta \[CHANGELOG\.md\]\(\.\/CHANGELOG\.md\)/);
  assert.match(readme, /<!-- versioning:end -->/);

  const changelog = read('CHANGELOG.md');
  assert.match(changelog, /## \[2\.0\.0\] - 2026-12-17/);
  assert.match(changelog, /## \[1\.1\.0\] - 2026-12-17/);
  assert.match(changelog, /## \[1\.0\.0\] - 2026-12-16/);

  const sw = read('sw.js');
  assert.match(sw, /const __VERSIONED_APP_VERSION = "2\.0\.0";/);
});

test('scripts are classic UMD/IIFE and persist only under pf.* keys', () => {
  const core = read('js/beat-core.js');
  const app = read('js/app.js');
  assert.match(core, /module\.exports = factory\(\)/);
  assert.match(core, /root\.BeatCore = factory\(\)/);
  assert.doesNotMatch(app, /\bimport\s+[\w{*]/);
  assert.doesNotMatch(app, /\bexport\s+(default|const|function)/);

  for (const file of ['js/beat-core.js', 'js/app.js']) {
    const source = read(file);
    for (const match of source.matchAll(/(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*['"]([^'"]+)['"]/g)) {
      assert.ok(match[1].startsWith('pf.'), `${file} uses a non-prefixed storage key: ${match[1]}`);
    }
  }
  const keys = [...app.matchAll(/(?:STORAGE_KEY|ALARM_KEY_STORAGE|SNOOZE_STORAGE)\s*=\s*'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(keys, [
    'pf.swatchBeatAluminium.v1',
    'pf.swatchBeatAluminium.alarmKey',
    'pf.swatchBeatAluminium.snooze'
  ]);
  assert.ok(keys.every((key) => key.startsWith('pf.')));
});

test('interface exposes all watch modes and accessible controls', () => {
  const html = read('index.html');
  const app = read('js/app.js');
  for (const id of [
    'watch', 'lcd', 'lcdMain', 'lcdGame', 'lcdSub', 'annMode', 'btnMode', 'btnLight', 'btnStart', 'btnReset',
    'sheet', 'btnInstall', 'setHaptics', 'calcPad', 'studio', 'studioStage', 'studioFrame', 'btnStudioTop',
    'btnStudio', 'btnCloseStudio', 'btnStudioPrev', 'btnStudioNext', 'btnStudioSpin'
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
  }
  for (const action of ['mode', 'light', 'start', 'reset']) {
    assert.match(html, new RegExp(`data-action="${action}"`));
  }
  for (const calcKey of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '-', '*', '/', '=', '.', 'C']) {
    const attr = calcKey === 'C' ? 'C' : calcKey.replace(/[+*./-]/g, (ch) => ch);
    assert.match(html, new RegExp(`data-calc="${attr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`), `missing calc key ${calcKey}`);
  }
  for (const mode of ['beat', 'time', 'alarm', 'chrono', 'timer', 'world', 'date', 'metronome', 'calc', 'run']) {
    assert.match(app, new RegExp(`'${mode}'`), `mode ${mode} missing`);
  }
  assert.match(app, /window\.__BEAT_ALUMINIUM__/);
  assert.match(app, /function snoozeAlarm\(/);
  assert.match(app, /navigator\.vibrate\(pattern\)/);
  assert.match(app, /function flashDisplay\(/);
  assert.match(app, /KONAMI/);
  assert.match(app, /function updateRun\(/);
  assert.match(app, /function studioTap\(/);
  assert.ok(exists('tools/make-assets.mjs'));
  assert.ok(exists('e2e/smoke.mjs'));
  assert.ok(exists('blender/build_watch.py'));
  assert.ok(exists('models3d/beat-aluminium.glb'));
  assert.ok(exists('models3d/beat-ufo.glb'));
  assert.ok(exists('graphics/watch-hero.png'));
  const glb = fs.readFileSync(path.join(projectDir, 'models3d/beat-aluminium.glb'));
  assert.equal(glb.toString('ascii', 0, 4), 'glTF', 'beat-aluminium.glb is a binary glTF');
  const ufoGlb = fs.readFileSync(path.join(projectDir, 'models3d/beat-ufo.glb'));
  assert.equal(ufoGlb.toString('ascii', 0, 4), 'glTF', 'beat-ufo.glb is a binary glTF');
  const frames = fs.readdirSync(path.join(projectDir, 'models3d', 'frames')).filter((f) => f.endsWith('.png'));
  assert.equal(frames.filter((f) => /^beat-\d\d\.png$/.test(f)).length, 24);
  assert.equal(frames.filter((f) => /^ufo-\d\d\.png$/.test(f)).length, 16);
  assert.deepEqual(pngSize('models3d/frames/beat-00.png'), { width: 360, height: 360 });
  assert.deepEqual(pngSize('models3d/frames/ufo-00.png'), { width: 320, height: 320 });
  assert.deepEqual(pngSize('graphics/watch-hero.png'), { width: 800, height: 800 });
});
