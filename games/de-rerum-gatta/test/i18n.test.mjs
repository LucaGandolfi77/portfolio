import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('the minigame registry includes the two new winter games', () => {
  const sandbox = {
    window: {},
    localStorage: { getItem: () => null, setItem: () => {} },
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(read('js/data.js'), sandbox);
  vm.runInContext(read('js/data-en.js'), sandbox);
  vm.runInContext(read('js/i18n.js'), sandbox);
  vm.runInContext(read('js/minigames.js'), sandbox);
  const ids = vm.runInContext('Minigames.ids', sandbox);
  const flowers = vm.runInContext('FLOWERS.map(f => f.minigame)', sandbox);
  assert.equal(ids.length, 20);
  assert.equal(new Set(ids).size, 20);
  assert.deepEqual([...ids].sort(), [...flowers].sort());
  assert.ok(ids.includes('incompletezza'));
  assert.ok(ids.includes('macchina'));
  assert.equal(typeof vm.runInContext('Minigames.run', sandbox), 'function');
});

test('i18n detects the site language and falls back to Italian', () => {
  const make = (saved) => {
    const map = new Map();
    if (saved) { map.set('lang', saved); map.set('site_lang', saved); }
    const box = {
      window: {},
      localStorage: {
        getItem: key => (map.has(key) ? map.get(key) : null),
        setItem: (key, value) => { map.set(key, String(value)); },
      },
    };
    vm.createContext(box);
    vm.runInContext(read('js/data.js') + '\n' + read('js/data-en.js') + '\n' + read('js/i18n.js'), box);
    return box;
  };
  assert.equal(vm.runInContext('I18n.detect()', make('en')), 'en');
  assert.equal(vm.runInContext('I18n.detect()', make('it')), 'it');
  assert.equal(vm.runInContext('I18n.detect()', make(null)), 'it');
  const box = make('en');
  assert.equal(vm.runInContext('I18n.setLang("en", { persist: true })', box), 'en');
  assert.equal(box.localStorage.getItem('site_lang'), 'en');
});

test('the page loads the overlay before i18n and marks every static heading', () => {
  const html = read('index.html');
  const order = ['js/data.js', 'js/data-en.js', 'js/i18n.js', 'js/audio.js', 'js/save.js', 'js/minigames.js', 'js/main.js'];
  const positions = order.map(file => html.indexOf(`src="${file}"`));
  for (let i = 0; i < positions.length; i++) {
    assert.ok(positions[i] >= 0, `${order[i]} missing`);
    if (i > 0) assert.ok(positions[i] > positions[i - 1], `${order[i]} out of order`);
  }
  assert.equal((html.match(/data-i18n-en=/g) || []).length >= 30, true, 'expected static translations');
  assert.ok(html.includes('data-i18n-en="The Garden of the Universe"'));
  assert.ok(html.includes('data-i18n-en="The Herbarium"'));
  assert.ok(html.includes('data-i18n-en="Frequently Asked Questions"'));
  assert.ok(html.includes('id="screen-quaderno"'));
  assert.ok(html.includes('id="btn-back-serra"'));
  assert.ok(html.includes('id="btn-back-faq"'));
  assert.ok(html.includes('data-i18n-en-content='));
});

test('overlays are accessible dialogs and controls carry labels', () => {
  const html = read('index.html');
  assert.match(html, /id="story-overlay" role="dialog" aria-modal="true" aria-labelledby="story-speaker" aria-describedby="story-text"/);
  assert.match(html, /id="concept-overlay" role="dialog" aria-modal="true" aria-labelledby="concept-title"/);
  assert.match(html, /id="cal-flower-panel" role="dialog" aria-modal="true" aria-labelledby="cal-flower-name"/);
  assert.match(html, /id="btn-home"[^>]*aria-label=/);
  assert.match(html, /id="sky-toggle"[^>]*aria-label=/);
  assert.doesNotMatch(html, /user-scalable=no/);
  assert.doesNotMatch(html, /maximum-scale=1/);
  const main = read('js/main.js');
  assert.ok(main.includes('lang-toggle'));
  assert.ok(main.includes('focusInto'));
  assert.ok(main.includes('restoreFocus'));
  assert.match(main, /ev\.key !== 'Escape'/);
});

test('styles keep touch targets, safe areas, reduced motion and high contrast', () => {
  const css = read('style.css');
  assert.match(css, /--safe-t:\s*env\(safe-area-inset-top/);
  assert.match(css, /--safe-b:\s*env\(safe-area-inset-bottom/);
  assert.match(css, /\.hdr \.back\s*\{[^}]*width:\s*44px[^}]*height:\s*44px/s);
  assert.match(css, /\.btn\.small\s*\{[^}]*min-height:\s*44px/s);
  assert.match(css, /\.mg-btn\s*\{[^}]*min-height:\s*44px/s);
  assert.match(css, /\.season-tab\s*\{[^}]*min-height:\s*56px/s);
  assert.match(css, /@media \(prefers-contrast: more\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.mg-tape\s*\{/);
  assert.match(css, /\.tape-cell\.read::after/);
  const html = read('index.html');
  assert.match(html, /viewport-fit=cover/);
});

test('main.js routes dynamic copy and compatibility through the i18n helpers', () => {
  const main = read('js/main.js');
  assert.ok(main.includes("const tr = (it, en) => I18n.L(it, en)"));
  assert.ok(main.includes('S.lang = I18n.setLang'));
  assert.ok(main.includes('I18n.setLang(S.lang, { persist: true })'));
  assert.ok(main.includes('window.Dererum'));
  assert.ok(main.includes('lang: I18n.lang'));
  const save = read('js/save.js');
  assert.ok(save.includes("lang: ''"));
  const minigames = read('js/minigames.js');
  assert.ok((minigames.match(/I18n\.L\(/g) || []).length >= 20);
});
