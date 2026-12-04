import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FISH, LEGENDS } from '../fish-rules.js';

const game = new URL('../', import.meta.url);
const exists = (rel) => fs.existsSync(fileURLToPath(new URL(rel, game)));
const size = (rel) => fs.statSync(fileURLToPath(new URL(rel, game))).size;

test('every fish has a Blender sprite', () => {
  for (const fish of FISH) {
    const rel = `assets/generated/fish/${fish.id}.webp`;
    assert.ok(exists(rel), `${fish.id}: missing ${rel}`);
    assert.ok(size(rel) > 1000, `${fish.id}: suspiciously small sprite`);
  }
  assert.equal(LEGENDS.length, 12);
});

test('every catalogue item has a Blender icon', () => {
  const items = [
    ...['bamboo', 'telescopic', 'carbon', 'pro', 'legend'].map((id) => `rod-${id}`),
    ...['none', 'rowboat', 'motor', 'sail'].map((id) => `boat-${id}`),
    ...['worm', 'corn', 'dough', 'glow', 'roe'].map((id) => `bait-${id}`),
    ...['chair', 'lamp', 'books', 'rug', 'stove', 'aquarium', 'cat'].map((id) => `furn-${id}`),
    ...['hat', 'gloves', 'binoculars', 'wetsuit', 'clover'].map((id) => `extra-${id}`),
    ...['purse', 'hook', 'map'].map((id) => `merchant-${id}`),
  ];
  assert.equal(items.length, 29);
  for (const id of items) {
    const rel = `assets/generated/items/${id}.webp`;
    assert.ok(exists(rel), `${id}: missing ${rel}`);
    assert.ok(size(rel) > 1000, `${id}: suspiciously small icon`);
  }
});

test('every location has shore and foreground layers', () => {
  for (const loc of ['river', 'lake', 'sea', 'ocean']) {
    for (const kind of ['shore', 'foreground']) {
      const rel = `assets/generated/scenes/${kind}-${loc}.webp`;
      assert.ok(exists(rel), `${loc}: missing ${rel}`);
      assert.ok(size(rel) > 10_000, `${loc}: suspiciously small ${kind}`);
    }
  }
  assert.ok(exists('assets/generated/scenes/cabin-interior.webp'));
});

test('PWA manifest points at generated PNG icons', () => {
  const manifest = JSON.parse(fs.readFileSync(fileURLToPath(new URL('manifest.json', game)), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
  assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192'));
  assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'));
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    assert.ok(exists(icon.src), `${icon.src}: icon file missing`);
  }
  assert.ok(exists('icons/icon-180.png'));
});

test('service worker asset list covers every generated image', () => {
  const source = fs.readFileSync(fileURLToPath(new URL('asset-list.js', game)), 'utf8');
  const list = JSON.parse(source.slice(source.indexOf('['), source.lastIndexOf(']') + 1));
  const listed = new Set(list);
  for (const folder of ['fish', 'items', 'scenes']) {
    const dir = fileURLToPath(new URL(`assets/generated/${folder}/`, game));
    for (const file of fs.readdirSync(dir)) {
      assert.ok(listed.has(`./assets/generated/${folder}/${file}`), `${folder}/${file} not precached`);
    }
  }
  for (const entry of list.filter((item) => item.startsWith('./assets/generated/'))) {
    assert.ok(exists(entry), `${entry} listed but missing`);
  }
});
