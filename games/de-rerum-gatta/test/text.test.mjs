import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const data = read('js/data.js');
const main = read('js/main.js');
const minigames = read('js/minigames.js');
const index = read('index.html');

test('known editorial slips and fabricated quotes are gone', () => {
  assert.doesNotMatch(data, /Catturale/);
  assert.doesNotMatch(data, /La luce è il primo amore del mondo/);
  assert.doesNotMatch(data, /Il tempo è ciò che impedisce/);
  assert.doesNotMatch(data, /12 costellazioni/);
  assert.doesNotMatch(main, /12 costellazioni/);
  assert.doesNotMatch(data, /La musica è l'armonia dei cieli/);
});

test('the verified replacements and citation labels are present', () => {
  assert.match(data, /La luce è sufficiente a se stessa/);
  assert.match(data, /La distinzione tra passato, presente e futuro/);
  assert.match(data, /lettera alla famiglia Besso/);
  assert.match(data, /La matematica pura è religione/);
  assert.match(data, /Nota sulle citazioni/);
  assert.match(data, /Parafrasi dichiarate/);
  assert.match(main, /parafrasi dichiarata/);
});

test('dialogue beats are used by the story flow', () => {
  assert.match(main, /function showFlowerStory/);
  assert.match(main, /f\.beats/);
  assert.match(main, /showPortrait/);
  assert.match(main, /story-step/);
});

test('the finale P.S. resolves the letters consistently', () => {
  assert.match(data, /postscript:/);
  assert.match(data, /Le lettere sono sue/);
  assert.match(data, /tenuto la busta aperta/);
  assert.doesNotMatch(data, /eri tu a scrivere queste lettere/);
});

test('accessibility and viewport regressions are guarded', () => {
  assert.doesNotMatch(index, /user-scalable=no/);
  assert.doesNotMatch(index, /maximum-scale=1/);
  assert.match(index, /aria-live="polite"/);
  assert.match(index, /id="story-step"/);
  assert.match(main, /aria-disabled/);
  assert.match(main, /faqReturn/);
});

test('the Fibonacci hint and pendulum tuning are corrected', () => {
  assert.match(minigames, /seq\[idx - 1\] \+ ' = ' \+ seq\[idx - 3\]/);
  assert.match(minigames, /omega \*= 0\.9995/);
  assert.match(minigames, /const zone = 0\.14/);
  assert.doesNotMatch(minigames, /omega \*= 0\.997/);
});

test('the 3D layer is progressive and optional', () => {
  assert.match(index, /id="menu-stage"/);
  assert.match(index, /id="garden-stage"/);
  assert.match(index, /id="portrait-stage"/);
  assert.match(index, /js\/3d\/index\.js/);
  assert.match(index, /src="monetization\.js"/);
  assert.doesNotMatch(index, /\.\.\/_kit\//);
  assert.match(main, /window\.Dererum/);
  assert.match(main, /pickFlower/);
  assert.match(main, /readingMode/);
  for (const file of ['js/3d/index.js', 'js/3d/garden.js', 'js/3d/portrait.js', 'js/3d/assets.js', 'vendor/three.js']) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), file);
  }
  for (const file of ['gatta.glb', 'garden.glb', 'flowers.glb', 'props.glb']) {
    assert.ok(fs.existsSync(path.join(ROOT, 'models', file)), file);
  }
});

test('the service worker and the Capacitor copy stay in sync', () => {
  const sw = read('sw.js');
  const wwwIndex = read('www/index.html');
  const wwwSw = read('www/sw.js');
  assert.match(sw, /__VERSIONED_APP_VERSION = "0\.3\.0"/);
  assert.match(sw, /models\/garden\.glb/);
  assert.match(sw, /vendor\/three\.js/);
  assert.match(sw, /js\/data-en\.js/);
  assert.match(sw, /js\/i18n\.js/);
  assert.match(wwwIndex, /js\/3d\/index\.js/);
  assert.match(wwwIndex, /src="monetization\.js"/);
  assert.match(wwwIndex, /js\/data-en\.js/);
  assert.doesNotMatch(wwwIndex, /\.\.\/_kit\//);
  assert.match(wwwSw, /__VERSIONED_APP_VERSION = "0\.3\.0"/);
});
