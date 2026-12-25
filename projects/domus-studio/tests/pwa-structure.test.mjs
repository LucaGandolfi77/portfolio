import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('manifest.webmanifest is valid, relative and installable', () => {
  const raw = fs.readFileSync(path.join(APP_DIR, 'manifest.webmanifest'), 'utf8');
  const m = JSON.parse(raw);
  assert.equal(m.id, './');
  assert.equal(m.scope, './');
  assert.ok(!m.start_url.startsWith('/'));
  assert.ok(Array.isArray(m.icons) && m.icons.length >= 3);
  for (const icon of m.icons) {
    const abs = path.resolve(APP_DIR, icon.src);
    assert.ok(fs.existsSync(abs), `Manifest icon missing: ${icon.src}`);
  }
});

test('sw.js uses isolated versioned cache and all precached CORE files exist', () => {
  const sw = fs.readFileSync(path.join(APP_DIR, 'sw.js'), 'utf8');
  assert.ok(sw.includes('// versioning:start'));
  assert.ok(sw.includes('__BUILD_ID__'));
  assert.ok(sw.includes('domus-studio'));
  assert.ok(sw.includes('startsWith'));

  const coreMatch = sw.match(/var CORE = \[([\s\S]*?)\];/);
  assert.ok(coreMatch, 'CORE precache array missing');
  const entries = [...coreMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(entries.length >= 20);
  for (const rel of entries) {
    if (rel === './') continue;
    const abs = path.resolve(APP_DIR, rel);
    assert.ok(fs.existsSync(abs), `SW precache target missing: ${rel}`);
  }
});

test('index.html has single h1, no inline handlers and relative asset paths', () => {
  const html = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');
  const h1Matches = html.match(/<h1\b/gi) || [];
  assert.equal(h1Matches.length, 1);
  assert.ok(html.includes('data-project-shell'));
  assert.ok(html.includes('manifest.webmanifest'));
  assert.ok(html.includes('serviceWorker'));
  assert.ok(!/\son(?:click|change|input|load)\s*=/i.test(html), 'No inline event handlers allowed');
});

test('all 18 Blender GLB models exist and have valid glTF binary headers', async () => {
  const { CATALOG_ITEMS } = await import('../src/core/catalog.js');
  const glbItems = CATALOG_ITEMS.filter((i) => i.meshType === 'glb_pet');
  assert.equal(glbItems.length, 18);
  for (const item of glbItems) {
    const abs = path.resolve(APP_DIR, item.glb);
    assert.ok(fs.existsSync(abs), `Missing Blender GLB: ${item.glb}`);
    const buf = fs.readFileSync(abs);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `Invalid GLB magic header in ${item.glb}`);
    assert.ok(buf.length > 20_000, `Unexpectedly tiny GLB ${item.glb}`);
  }
});
