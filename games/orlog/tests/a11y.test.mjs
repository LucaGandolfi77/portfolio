import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('viewport is zoomable and overlays are labelled dialogs', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /user-scalable=no/);
  assert.doesNotMatch(html, /maximum-scale=1/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /id="tutorialOverlay" role="dialog" aria-modal="true" aria-labelledby="tutorialTitle"/);
  assert.match(html, /id="loreOverlay" role="dialog" aria-modal="true" aria-labelledby="loreTitle"/);
  assert.match(html, /id="talentOverlay" role="dialog" aria-modal="true" aria-labelledby="talentTitle"/);
  assert.match(html, /id="tutorialTitle"/);
  assert.match(html, /id="loreTitle"/);
  assert.match(html, /id="talentTitle"/);
  assert.match(html, /id="resLog" role="log" aria-live="polite"/);
  assert.match(html, /id="bossDialogue" role="status" aria-live="polite"/);
  assert.match(html, /id="toast" role="status" aria-live="polite"/);
  assert.match(html, /id="tutorialClose" aria-label="Close"/);
});

test('styles add focus rings, high contrast, reduced motion and 44px targets', () => {
  const css = read('css/app.css');
  assert.match(css, /--safe-t:\s*env\(safe-area-inset-top/);
  assert.match(css, /--safe-b:\s*env\(safe-area-inset-bottom/);
  assert.match(css, /button:focus-visible,\s*summary:focus-visible,\s*\[tabindex\]:focus-visible/);
  assert.match(css, /@media \(prefers-contrast: more\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.icon-btn\s*\{[^}]*min-width:\s*44px/s);
  assert.match(css, /\.dice\s*\{[^}]*min-width:\s*44px/s);
  assert.match(css, /\.lang-btn\s*\{[^}]*min-height:\s*44px/s);
  assert.match(css, /\.favor-btn,\s*\.mode-card,\s*\.rules summary\s*\{[^}]*min-height:\s*44px/s);
});

test('focus management, aria labels and boss art aliases are wired in JS', () => {
  const ui = read('js/ui.js');
  assert.match(ui, /export function showOverlay/);
  assert.match(ui, /overlayReturnFocus/);
  assert.match(ui, /first\.focus\(\)|focus\(\{ preventScroll: true \}\)/);
  assert.match(ui, /role="button" tabindex="0"/);
  assert.match(ui, /bossArtId\(boss\.id\)/);
  assert.match(ui, /bossName\(boss\)/);
  const main = read('js/main.js');
  assert.match(main, /function bossName\(boss\)/);
  assert.match(main, /bossArtId\(bossId\)/);
  assert.match(main, /state\.enemyName = bossName\(foe\)/);
  assert.match(main, /aria-label/);
  assert.match(main, /\['tutorialOverlay', 'loreOverlay', 'talentOverlay'\]/);
  assert.doesNotMatch(main, /findBoss\(bossId\)\.name/);
  const scene = read('js/scene.js');
  assert.match(scene, /import \{ bossArtId \} from '\.\/config\.js'/);
  assert.match(scene, /const artId = bossArtId\(id\)/);
});
