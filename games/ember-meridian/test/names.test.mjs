/** Everything the player can read must use this game's own names (ids are internal and stay). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as data from '../src/data.js';
import { GameEngine, SAVE_KEY } from '../src/engine.js';
import { MODS } from '../src/mods.js';
import { CHAPTERS, GUIDE, SPEAKERS } from '../src/story.js';
import { STRINGS } from '../src/i18n.js';

const BANNED = new RegExp([
  'dark ?orbit', 'streuner', 'lordakia', 'saimon', 'mordon', 'devolarium', 'sibelon', 'kristall[io]n', 'cubikon',
  'protegit', 'uridium', 'palladium', '\\bMMO[·/\\]]', '\\bEIC\\b', '\\bVRU\\b', 'mars mining', 'earth industries',
  'venus resources', '[LMU]CB-?\\d', 'SAB-?50', 'RSB-?75', '\\bLF-\\d', 'S?G3N', 'PLT-', 'HSTRM', 'HST-2', 'EMP-01', 'P\\.E\\.T',
  'galaxy gate', 'skylab', 'log-disk', 'booty', 'jump cpu', 'jamx', 'spaceball', 'jackpot (arena|battle)', 'blacklight',
  'mindfire', 'battleray', 'barracuda', 'goliath', 'vengeance', 'bigboy', 'hecate', 'spearhead', 'citadel', 'piranha',
  'liberator', '\\biris\\b', 'über', 'kronos', 'void archon', 'singularitas', 'smartbomb', 'hellstorm', '-=\\[',
].join('|'), 'i');
const noOldNames = (text, where) => {
  assert.doesNotMatch(text, BANNED, where);
  assert.doesNotMatch(text, /\bURI\b/, where);
};

const DISPLAY = /^(name|full|label|nameEn|nameIt|descEn|descIt|titleEn|titleIt|activeName|en|it)$/;
function shown(obj, path = '', out = []) {
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string' && DISPLAY.test(k)) out.push([`${path}.${k}`, v]);
    else shown(v, `${path}.${k}`, out);
  }
  return out;
}

test('data tables show only original names', () => {
  const list = shown({ ...data });
  assert.ok(list.length > 200);
  for (const [path, text] of list) noOldNames(text, path);
  for (const c of data.RIVAL_CALLSIGNS) noOldNames(c);
  const story = shown({ MODS, CHAPTERS, GUIDE, SPEAKERS });
  assert.ok(story.length > 150);
  for (const [path, text] of story) noOldNames(text, path);
});

test('both languages show only original names', () => {
  for (const dict of Object.values(STRINGS)) for (const [key, text] of Object.entries(dict)) noOldNames(text, key);
});

test('page and manifest show only original names', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const visible = `${html.replace(/<[^>]+>/g, ' ')} ${[...html.matchAll(/(?:alt|title|content)="([^"]*)"/g)].map((m) => m[1]).join(' ')}`;
  noOldNames(visible);
  noOldNames(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
});

test('messages in the engine and interface show only original names', () => {
  for (const f of ['engine', 'ui', 'panels', 'renderer', 'encounters', 'ai', 'campaign', 'mods']) {
    const src = readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8');
    src.split('\n').forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      const isMessage = /(toast|\.log|registerKill|fillText)\(|label = |<(p|strong|span|button|text|small)\b|title:|textContent/.test(line);
      if (!isMessage) return;
      const text = line.replace(/\$\{[^}]*\}/g, '').replace(/data-[\w-]+="[^"]*"/g, '').replace(/src="[^"]*"/g, '').replace(/t\('\w+'/g, '')
        .replace(/'[a-z_0-9]+'/g, '').replace(/\b\w+\.\w+/g, '').replace(/[\w-]*id="\w+"/g, '');
      noOldNames(text, `${f}.js:${i + 1} ${line.trim().slice(0, 140)}`);
    });
  }
});

test('names from an older save do not come back', () => {
  const e = new GameEngine();
  e.createPilot('Old', 'mmo');
  const save = JSON.parse(e.serialize());
  save.gateMaterializer.lastSpins = [{ kind: 'ammo', label: '+120 UCB-100' }];
  e.loadSerialized(JSON.stringify(save));
  assert.deepEqual(e.state.gateMaterializer.lastSpins, []);
  for (const p of e.state.pilots) noOldNames(p.callsign);
});

test('the old address forwards here and existing saves keep their key', () => {
  const old = readFileSync(new URL('../../darkorbit-reborn/index.html', import.meta.url), 'utf8');
  assert.match(old, /location\.replace\('\.\.\/ember-meridian\/index\.html'/);
  noOldNames(old.replace(/<script>[\s\S]*<\/script>/, ' ').replace(/<[^>]+>/g, ' '));
  assert.equal(SAVE_KEY, 'darkorbit_reborn_save_v1');
});
