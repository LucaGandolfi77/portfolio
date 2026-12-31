import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);
const LumiI18n = require('../js/i18n.js');

const read = (file) => readFileSync(join(APP, file), 'utf8');

test('i18n: dizionari EN/IT allineati, completi e non vuoti', () => {
  const en = LumiI18n.keys().en;
  const it = LumiI18n.keys().it;
  assert.deepEqual(en, it);
  assert.ok(en.length >= 160, `troppe poche chiavi: ${en.length}`);
  for (const key of en) {
    const a = String(LumiI18n.dict.en[key]);
    const b = String(LumiI18n.dict.it[key]);
    assert.ok(a.trim().length > 0, `EN vuoto: ${key}`);
    assert.ok(b.trim().length > 0, `IT vuoto: ${key}`);
    const pa = [...a.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    const pb = [...b.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    assert.deepEqual(pa, pb, `placeholder diversi per ${key}`);
  }
});

test('i18n: traduzione, interpolazione, fallback e normalizzazione lingua', () => {
  assert.equal(LumiI18n.setLang('en'), 'en');
  assert.equal(LumiI18n.t('title'), 'I Due Lumi');
  assert.match(LumiI18n.t('subtitle'), /garden of glass/i);
  assert.match(LumiI18n.t('battleAttack', { n: 7 }), /7/);
  assert.match(LumiI18n.t('memoryFoundLabel', { n: 4 }), /4/);
  assert.equal(LumiI18n.t('chiave_inesistente'), 'chiave_inesistente');
  assert.equal(LumiI18n.setLang('IT'), 'it');
  assert.match(LumiI18n.t('subtitle'), /giardino di vetro/i);
  assert.equal(LumiI18n.norm('en-US'), 'en');
  assert.equal(LumiI18n.norm('fr'), 'it');
  assert.equal(LumiI18n.norm(''), 'it');
  LumiI18n.setLang('en');
});

test('i18n: tutte le chiavi usate in HTML e JS esistono in entrambe le lingue', () => {
  const en = new Set(LumiI18n.keys().en);
  const it = new Set(LumiI18n.keys().it);
  const used = new Map();
  const add = (key, where) => {
    if (!used.has(key)) used.set(key, where);
  };
  const html = read('index.html');
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) add(m[1], 'index.html');
  for (const file of readdirSync(join(APP, 'js'))) {
    if (!file.endsWith('.js')) continue;
    const source = read(`js/${file}`);
    for (const m of source.matchAll(/\bt\(\s*['"]([A-Za-z][\w-]*)['"]/g)) add(m[1], `js/${file}`);
    for (const m of source.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) add(m[1], `js/${file}`);
  }
  for (const id of ['hub', 'meadow', 'forest', 'coast', 'wind', 'crisis', 'finale']) add(`zone_${id}`, 'world');
  for (const id of ['ombra', 'lucciola', 'custode', 'foca', 'vento', 'ramenta', 'specchio']) add(`enemy_${id}`, 'battle');
  for (const id of ['nonna', 'bambina', 'custode', 'custodeeco', 'signora', 'focascena', 'contadina', 'falco']) add(`npc_${id}`, 'dialogue');
  for (const id of ['luminoso', 'miele', 'runa', 'oscurum']) {
    add(`item_${id}`, 'items');
    add(`item_${id}_desc`, 'items');
  }
  const missing = [];
  for (const [key, where] of used) {
    if (!en.has(key)) missing.push(`EN ${key} (${where})`);
    if (!it.has(key)) missing.push(`IT ${key} (${where})`);
  }
  assert.deepEqual(missing, []);
  assert.ok(used.size >= 105, `chiavi controllate: ${used.size}`);
});

test('i18n: applyStatic aggiorna testi, attributi e titolo su un DOM finto', () => {
  const nodes = {
    text: [{ dataset: { i18n: 'pause' }, textContent: '' }],
    aria: [{ dataset: { i18nAria: 'inventory' }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }],
    title: [{ dataset: { i18nTitle: 'close' }, title: '' }],
    placeholder: []
  };
  const fakeDoc = {
    documentElement: { lang: 'en' },
    title: 'old',
    querySelectorAll(sel) {
      if (sel === '[data-i18n]') return nodes.text;
      if (sel === '[data-i18n-aria]') return nodes.aria;
      if (sel === '[data-i18n-title]') return nodes.title;
      if (sel === '[data-i18n-placeholder]') return nodes.placeholder;
      return [];
    }
  };
  LumiI18n.setLang('it');
  LumiI18n.applyStatic(fakeDoc);
  assert.equal(nodes.text[0].textContent, 'Pausa');
  assert.equal(nodes.aria[0].attrs['aria-label'], 'Inventario');
  assert.equal(nodes.title[0].title, 'Chiudi');
  assert.equal(fakeDoc.documentElement.lang, 'it');
  assert.match(fakeDoc.title, /I Due Lumi/);
  LumiI18n.setLang('en');
});
