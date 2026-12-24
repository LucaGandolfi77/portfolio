import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { documentElement: { lang: 'en' }, addEventListener() {}, querySelectorAll: () => [] };
const { DICT } = await import('../js/strings.js');
const src = readFileSync(new URL('../js/tutorial.js', import.meta.url), 'utf8');
const PAGES = JSON.parse(src.match(/export const PAGES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));

test('every tutorial page has an icon, a title and lines in every language', () => {
  for (const lang of Object.keys(DICT)) {
    const tut = DICT[lang].tut; assert.ok(tut, lang + ': no tut');
    for (const k of ['title', 'open', 'page', 'done']) assert.ok(tut[k], `${lang}: tut.${k}`);
    assert.deepEqual(Object.keys(tut.p), PAGES, `${lang}: pages differ from PAGES`);
    for (const id of PAGES) {
      const p = tut.p[id], lines = Object.keys(p).filter((k) => /^l\d$/.test(k));
      assert.ok(p.i && p.t, `${lang}/${id}: icon or title`); assert.ok(lines.length >= 2, `${lang}/${id}: too few lines`);
      for (const l of lines) assert.ok(p[l].trim().length > 10, `${lang}/${id}.${l}`);
      assert.deepEqual(lines, Object.keys(DICT.en.tut.p[id]).filter((k) => /^l\d$/.test(k)), `${lang}/${id}: line keys differ from English`);
    }
  }
});
test('the tutorial covers the goal, the deadlines and the real controls', () => {
  const en = JSON.stringify(DICT.en.tut), it = JSON.stringify(DICT.it.tut);
  for (const s of ['deadline', 'WASD', 'Shift', 'SNEAK', 'Esc', 'D F J K', 'autosaves', 'Pep Talk', 'HAIL MARY', 'Options']) assert.ok(en.includes(s), 'en: ' + s);
  for (const s of ['scadenza', 'WASD', 'Shift', 'FURTIVO', 'Esc', 'D F J K', 'salva da solo', 'Incoraggia', 'HAIL MARY', 'Opzioni']) assert.ok(it.includes(s), 'it: ' + s);
});
test('the tutorial is offered on the title screen, in the options and once on a new game', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), ui = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /onclick: onHelp/); assert.match(main, /onHelp: /);
  assert.match(main, /howToPlay\(rerender\)/, 'options button');
  assert.match(main, /if \(!settings\.tutorialSeen\) await howToPlay\(\)/, 'first new game');
  assert.match(src, /'Escape'/, 'Esc skips'); assert.match(src, /aria-modal/);
});
