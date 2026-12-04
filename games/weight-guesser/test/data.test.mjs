import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES, OBJECTS, MODES, ACHIEVEMENTS, STRINGS } from '../js/data.js';

const ROOT = new URL('..', import.meta.url).pathname;

test('il catalogo ha 29 oggetti con id unici', () => {
  assert.equal(OBJECTS.length, 29);
  const ids = new Set(OBJECTS.map((item) => item.id));
  assert.equal(ids.size, OBJECTS.length);
  const sprites = new Set(OBJECTS.map((item) => item.id));
  assert.equal(sprites.size, OBJECTS.length);
});

test('ogni oggetto è bilingue, coerente e dentro il proprio intervallo', () => {
  for (const object of OBJECTS) {
    assert.ok(object.name.it && object.name.en, object.id);
    assert.ok(object.clue.it.length > 20 && object.clue.en.length > 20, object.id);
    assert.ok(object.story.it.length > 20 && object.story.en.length > 20, object.id);
    assert.ok(object.material.it && object.material.en, object.id);
    assert.ok(object.era.it && object.era.en, object.id);
    assert.ok(CATEGORIES[object.category], `${object.id}: categoria ${object.category}`);
    assert.ok(object.weight > 0, object.id);
    assert.ok(object.range[0] > 0, object.id);
    assert.ok(object.range[1] > object.range[0], object.id);
    assert.ok(object.weight >= object.range[0], `${object.id}: peso sotto il range`);
    assert.ok(object.weight <= object.range[1], `${object.id}: peso sopra il range`);
    assert.match(object.accent, /^#[0-9a-f]{6}$/i);
  }
});

test('gli sprite dichiarati esistono davvero', () => {
  for (const object of OBJECTS) {
    const file = join(ROOT, 'art', 'sprites', `${object.id}.webp`);
    assert.ok(existsSync(file), `sprite mancante: ${file}`);
  }
});

test('le modalità hanno id, icone e testi bilingui', () => {
  const ids = new Set(MODES.map((mode) => mode.id));
  assert.equal(ids.size, MODES.length);
  assert.ok(MODES.length >= 6);
  for (const mode of MODES) {
    assert.ok(mode.title.it && mode.title.en, mode.id);
    assert.ok(mode.description.it && mode.description.en, mode.id);
    assert.ok(mode.tag.it && mode.tag.en, mode.id);
  }
});

test('le medaglie sono uniche e spiegate in due lingue', () => {
  const ids = new Set(ACHIEVEMENTS.map((item) => item.id));
  assert.equal(ids.size, ACHIEVEMENTS.length);
  assert.ok(ACHIEVEMENTS.length >= 8);
  for (const item of ACHIEVEMENTS) {
    assert.ok(item.title.it && item.title.en, item.id);
    assert.ok(item.desc.it && item.desc.en, item.id);
  }
});

test('italiano e inglese hanno le stesse chiavi', () => {
  const it = Object.keys(STRINGS.it).sort();
  const en = Object.keys(STRINGS.en).sort();
  assert.deepEqual(en, it);
  for (const key of it) {
    assert.ok(String(STRINGS.it[key]).trim().length > 0, key);
    assert.ok(String(STRINGS.en[key]).trim().length > 0, key);
  }
});

test('il manifest e il service worker sono coerenti', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.icons.length >= 10);
  for (const icon of manifest.icons) {
    assert.ok(existsSync(join(ROOT, icon.src)), `icona mancante: ${icon.src}`);
  }
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes('__BUILD_ID__'));
  assert.ok(sw.includes('weight-guesser'));
  assert.ok(sw.includes('1.0.0'));
});

test('il service worker elenca solo file esistenti', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const shell = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/);
  assert.ok(shell, 'APP_SHELL non trovato');
  const paths = [...shell[1].matchAll(/'\.\/([^']+)'/g)].map((match) => match[1]).filter(Boolean);
  assert.ok(paths.length > 40);
  for (const rel of paths) {
    assert.ok(existsSync(join(ROOT, rel)), `file in cache mancante: ${rel}`);
  }
});
