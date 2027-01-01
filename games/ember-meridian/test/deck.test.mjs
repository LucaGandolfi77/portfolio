/** The command deck: every button leads somewhere, says why it cannot be pressed, and both languages are complete. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { GameEngine } from '../src/engine.js';
import { STRINGS, setLang } from '../src/i18n.js';
import { MAPS, STARMAP_LAYOUT } from '../src/data.js';
import { SECTIONS, deckView, isCommand, renderPanel, routeTo, runCommand } from '../src/panels.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const pilot = (patch = {}) => {
  const e = new GameEngine(() => 0.4);
  e.createPilot('Tester', 'mmo');
  Object.assign(e.state, patch);
  return e;
};
const rich = { level: 12, credits: 1e9, uridium: 1e9, logDisks: 99, palladium: 40, extraEnergy: 9 };
const views = () => Object.entries(SECTIONS).flatMap(([tab, list]) => (list.length ? list : [null]).map((id) => {
  const v = deckView();
  v.tab = tab;
  if (id) v.section[tab] = id;
  return [`${tab}/${id || ''}`, v];
}));
const buttons = (html) => [...html.matchAll(/<button[^>]*data-do="([^"]+)"[^>]*>/g)].map((m) => ({ command: m[1], off: m[0].includes(' disabled') }));

test('every panel draws in both languages, and every button has a command', () => {
  for (const lang of ['en', 'it']) {
    setLang(lang);
    for (const e of [pilot(), pilot(rich)]) {
      e.state.pet.owned = e.state.cbs.built = e.state.level > 1;
      for (const [name, view] of views()) {
        const html = renderPanel(e, view);
        assert.doesNotMatch(html, /undefined|NaN|\[object|\{\w+\}/, `${lang} ${name}`);
        for (const { command } of buttons(html)) assert.ok(command.startsWith('sys:') || isCommand(command.split(':')[0]), command);
      }
    }
  }
  setLang('en');
});

test('a button that can be pressed works; one that cannot says why', () => {
  for (const patch of [{}, rich]) {
    for (const [name, view] of views()) {
      for (const { command, off } of buttons(renderPanel(pilot(patch), view))) {
        if (command.startsWith('sys:')) continue;
        const e = pilot(patch);
        const { result } = runCommand(e, structuredClone(view), command);
        if (!off) assert.notEqual(result, false, `${name} ${command}`);
      }
    }
  }
  const view = { ...deckView(), section: { ...deckView().section, hangar: 'fleet' } };
  assert.match(renderPanel(pilot(), view), /Opens at level 2/);
  assert.match(renderPanel(pilot({ level: 2 }), view), /You need 13,000 more CR/);
});

test('a module waiting for a slot comes before the ship', () => {
  const e = pilot();
  const order = () => { const h = renderPanel(e, deckView()); return h.indexOf('module-panel') < h.indexOf('hangar-showcase'); };
  assert.equal(order(), false);
  e.state.mods.owned.prism = 1;
  assert.equal(order(), true);
  runCommand(e, deckView(), 'module:prism');
  assert.equal(order(), false);
});

test('picking a sector costs nothing; flying is free and jumping has its price', () => {
  const e = pilot();
  const view = { ...deckView(), tab: 'starmap' };
  const lum = e.state.uridium;
  runCommand(e, view, 'sector:1-2');
  assert.equal(e.state.mapId, '1-1');
  assert.equal(e.state.uridium, lum);
  assert.match(renderPanel(e, view), /data-do="fly:1-2"/);
  assert.equal(runCommand(e, view, 'fly:1-2').close, true);
  assert.equal(e.state.gpsDest, '1-2');
  assert.equal(runCommand(e, view, 'jump:1-2').close, true);
  assert.equal(e.state.mapId, '1-2');
  assert.equal(e.state.uridium, lum - 50);
});

test('the map offers a flight only where the navigator agrees, and reaches every sector', () => {
  for (const id of Object.keys(MAPS)) {
    if (MAPS[id].isGate || MAPS[id].isJackpot) continue;
    assert.ok(STARMAP_LAYOUT[id], `${id} is on the map`);
    for (const level of [1, 12]) {
      const e = pilot({ level });
      if (id !== '1-1') assert.equal(!!routeTo(e, id), e.setGpsDestination(id), `${id} at level ${level}`);
    }
  }
});

test('a command reports the engine’s own message, which the deck would cover', () => {
  const e = pilot({ palladium: 31, extraEnergy: 0 });
  assert.match(runCommand(e, deckView(), 'halcite').note, /\+2 Charge/);
  assert.equal(e.state.palladium, 1);
  assert.equal(runCommand(e, deckView(), 'section:fleet').note, '');
});

test('both languages have the same texts and placeholders, and none is left unused', () => {
  const { en, it } = STRINGS;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(it).sort());
  const slots = (x) => [...new Set(x.match(/\{\w+\}/g))].sort();
  for (const k of Object.keys(en)) assert.deepEqual(slots(it[k]), slots(en[k]), k);
  const code = readdirSync(new URL('../src/', import.meta.url)).filter((f) => !/^(i18n|texts)\.js$/.test(f)).map((f) => src(`src/${f}`)).join('') + src('index.html');
  const built = /^(act|bounty|live|phase|tab|sub|sec|tech|clan|gear)_/;
  for (const k of Object.keys(en)) if (!built.test(k)) assert.match(code, new RegExp(`['"\`]${k}['"\`]`), `${k} is never used`);
  for (const [, k] of (code + src('index.html')).matchAll(/(?:\bt|\btr)\('(\w+)'/g)) assert.ok(en[k], `${k} has no text`);
  for (const [, k] of src('index.html').matchAll(/data-i18n(?:-\w+)?="(\w+)"/g)) assert.ok(en[k], `${k} has no text`);
});

test('the engine writes its messages through the dictionary', () => {
  const engine = src('src/engine.js');
  for (const [line] of engine.matchAll(/this\.(toast|log)\((['`]).*/g)) assert.fail(`untranslated: ${line}`);
});

test('every module of the page is in the offline cache', () => {
  const sw = src('sw.js');
  for (const f of readdirSync(new URL('../src/', import.meta.url))) assert.ok(sw.includes(`'./src/${f}'`), f);
});
