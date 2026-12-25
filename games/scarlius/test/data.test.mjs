import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function boot(storage = {}) {
  const map = new Map(Object.entries(storage));
  const sandbox = {
    window: {},
    console,
    localStorage: {
      getItem: key => (map.has(key) ? map.get(key) : null),
      setItem: (key, value) => { map.set(key, String(value)); },
      removeItem: key => { map.delete(key); },
    },
    document: undefined,
  };
  vm.createContext(sandbox);
  vm.runInContext(read('js/data.js'), sandbox);
  return { SC: sandbox.window.SCARLIUS, map };
}

test('every dialogue node, character, item and UI string is bilingual', () => {
  const { SC } = boot();
  const nodes = SC.DATA.nodes;
  const ids = Object.keys(nodes);
  assert.ok(ids.length >= 48, `expected at least 48 nodes, got ${ids.length}`);
  for (const id of ids) {
    if (id === 'items') continue;
    const node = nodes[id];
    assert.ok(node.t && node.t.it && node.t.en, `${id}: t IT/EN`);
    assert.ok(node.who, `${id}: who`);
    for (const opt of node.opts || []) {
      assert.ok(opt.l.it && opt.l.en, `${id}: option IT/EN`);
      assert.ok(opt.go, `${id}: option go`);
    }
  }
  const chars = SC.DATA.chars;
  for (const key of Object.keys(chars)) {
    assert.ok(chars[key].name.it && chars[key].name.en, `${key}: name`);
    assert.ok(typeof chars[key].role.it === 'string' && typeof chars[key].role.en === 'string', `${key}: role`);
  }
  for (const key of ['glasses', 'key', 'inferno', 'kegs', 'duomo']) {
    const item = SC.DATA.items[key];
    assert.ok(item, `item ${key}`);
    assert.ok(item.name.it && item.name.en && item.desc.it && item.desc.en, `item ${key} IT/EN`);
  }
  for (const [key, value] of Object.entries(SC.DATA.ui)) {
    assert.ok(value && value.it && value.en, `ui.${key} IT/EN`);
  }
  for (const [key, value] of Object.entries(SC.DATA.toast)) {
    assert.ok(value && value.it && value.en, `toast.${key} IT/EN`);
  }
  for (const [key, value] of Object.entries(SC.DATA.lockHints)) {
    assert.ok(value && value.it && value.en, `lockHints.${key} IT/EN`);
  }
  for (const room of SC.DATA.rooms) {
    assert.ok(SC.DATA.roomMeta[room] && SC.DATA.roomMeta[room].it && SC.DATA.roomMeta[room].en, `roomMeta ${room}`);
    assert.ok(SC.DATA.roomArt[room], `roomArt ${room}`);
  }
});

test('L\'Enigma del Duomo has five bilingual riddles with valid answers', () => {
  const { SC } = boot();
  assert.equal(SC.RIDDLES.length, 5);
  const positions = new Set();
  for (const riddle of SC.RIDDLES) {
    assert.ok(riddle.q.it && riddle.q.en, 'q IT/EN');
    assert.ok(riddle.hint.it && riddle.hint.en, 'hint IT/EN');
    assert.ok(riddle.expl.it && riddle.expl.en, 'expl IT/EN');
    assert.equal(riddle.opts.length, 3);
    assert.equal(new Set(riddle.opts.map(o => o.it)).size, 3);
    assert.equal(new Set(riddle.opts.map(o => o.en)).size, 3);
    for (const opt of riddle.opts) assert.ok(opt.it && opt.en, 'option IT/EN');
    assert.ok(riddle.correct >= 0 && riddle.correct < 3, 'correct index');
    positions.add(riddle.correct);
    assert.ok(riddle.expl.it.length > 20 && riddle.expl.en.length > 20, 'explanation length');
  }
  assert.ok(positions.size >= 2, 'answers are spread across positions');
  const joined = SC.RIDDLES.map(r => [r.q.it, r.q.en, r.expl.it, r.expl.en, ...r.opts.flatMap(o => [o.it, o.en])].join(' ')).join(' ');
  assert.match(joined, /Fidenza/);
  assert.match(joined, /Via Francigena/);
  assert.match(joined, /Fibonacci|1, 1, 2, 3, 5/);
  assert.match(joined, /gallo|rooster/);
  assert.match(joined, /Scarlius Inferno/);
});

test('dialogue progression picks the right node for every quest state', () => {
  const { SC } = boot();
  const s = SC.S;
  assert.equal(SC.pickTalk('thomas'), 'thomas_a');
  s.glasses = 5;
  assert.equal(SC.pickTalk('thomas'), 'thomas_five');
  s.glassesGiven = true; s.hasKey = true;
  assert.equal(SC.pickTalk('thomas'), 'thomas_generic');
  assert.equal(SC.pickTalk('luca'), 'luca_intro');
  s.inferno = true;
  assert.equal(SC.pickTalk('luca'), 'luca_generic');
  assert.equal(SC.pickTalk('davide'), 'davide_cat');
  s.davideWake = true;
  assert.equal(SC.pickTalk('davide'), 'davide_challenge');
  s.kegs = true;
  assert.equal(SC.pickTalk('davide'), 'davide_generic');
  assert.equal(SC.pickTalk('ercole'), 'erco_kegs');
  s.djSync = true;
  assert.equal(SC.pickTalk('ercole'), 'ercole_ready');
  assert.equal(SC.pickTalk('deck'), 'djdeck_done');
  s.playaUnlocked = true;
  assert.equal(SC.pickTalk('ercole'), 'ercole_generic');
});

test('saves stay compatible and persist the riddle state and language', () => {
  const legacy = {
    version: 1,
    room: 'bancone',
    glasses: 3,
    hasKey: false,
    lang: 'en',
  };
  const first = boot({ scarlius_freebeer_v1: JSON.stringify(legacy) });
  assert.equal(first.SC.S.room, 'bancone');
  assert.equal(first.SC.S.glasses, 3);
  assert.equal(first.SC.lang, 'en');
  assert.equal(first.SC.S.riddles, 0);
  assert.equal(first.SC.S.riddlesDone, false);

  const saved = JSON.parse(first.map.get('scarlius_freebeer_v2') || '{}');
  assert.equal(saved.lang, 'en');
  assert.equal(saved.version, 2);
  assert.equal(saved.riddles, 0);

  // Simula il salvataggio dopo L'Enigma del Duomo.
  first.SC.S.riddles = 5;
  first.SC.S.riddlesDone = true;
  first.SC.S.save();
  const reload = boot({ scarlius_freebeer_v2: first.map.get('scarlius_freebeer_v2') });
  assert.equal(reload.SC.S.riddlesDone, true);
  assert.equal(reload.SC.S.riddles, 5);
  assert.equal(reload.SC.lang, 'en');
  assert.equal(reload.SC.txt(reload.SC.DATA.items.duomo.name), 'Duomo Badge');
  reload.SC.lang = 'it';
  assert.equal(reload.SC.txt(reload.SC.DATA.items.duomo.name), 'Targa del Duomo');

  reload.SC.S.reset();
  assert.equal(reload.SC.S.riddles, 0);
  assert.equal(reload.SC.S.riddlesDone, false);
  assert.equal(reload.SC.S.room, 'sala');
  assert.equal(reload.SC.lang, 'it', 'reset keeps the chosen language');
});

test('localization, a11y and PWA wiring are in place', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /user-scalable=no/);
  assert.doesNotMatch(html, /maximum-scale=1/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /id="scarlius-transcript"/);
  assert.match(html, /js\/riddles\.js/);
  assert.match(html, /prefers-contrast:\s*more/);
  assert.match(html, /prefers-reduced-motion:\s*reduce/);
  assert.ok(html.indexOf('js/data.js') < html.indexOf('js/riddles.js'));
  assert.ok(html.indexOf('js/riddles.js') < html.indexOf('js/rooms.js'));

  const data = read('js/data.js');
  assert.match(data, /riddles:\s*0/);
  assert.match(data, /riddlesDone:\s*false/);
  assert.match(data, /SC\.RIDDLES\s*=\s*\[/);
  assert.match(data, /SC\.updateDocument\s*=/);
  assert.match(data, /SC\.say\s*=/);

  const riddles = read('js/riddles.js');
  assert.match(riddles, /key:\s*'Riddles'/);
  assert.match(riddles, /SC\.RIDDLES/);
  assert.match(riddles, /SC\.emit\('inv'\)/);
  assert.match(riddles, /SC\.prefersReducedMotion/);
  assert.match(riddles, /SC\.prefersHighContrast/);
  assert.doesNotMatch(riddles, /[àèéìòù]/i, 'riddle scene copy lives in data.js IT/EN');

  const rooms = read('js/rooms.js');
  assert.match(rooms, /addDuomoPlaque/);
  assert.match(rooms, /invItems = function/);
  assert.match(rooms, /key: 'duomo'/);
  assert.match(rooms, /announceRoom/);
  assert.match(rooms, /SC\.updateDocument/);
  assert.match(rooms, /riddlesDone/);
  assert.match(rooms, /s\.startT = 0/);
  assert.match(rooms, /s\.events\.on\('pause'/);

  const main = read('js/main.js');
  assert.match(main, /SC\.Riddles/);
  assert.match(main, /SC\.updateDocument/);
  assert.match(read('js/dialogue.js'), /Options: /);

  const sw = read('sw.js');
  assert.match(sw, /__VERSIONED_APP_VERSION = "0\.3\.0"/);
  assert.match(sw, /\.\/js\/riddles\.js/);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.match(manifest.description, /Enigma del Duomo/);
});
