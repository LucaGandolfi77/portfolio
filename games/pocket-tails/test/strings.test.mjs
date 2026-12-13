import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TABLE } from '../js/strings.js';
import { BREEDS, WEAR, DECOR, TOYS, FOODS, TRICKS, GAMES, SLOTS } from '../js/data.js';
import { ACHIEVEMENTS, DISHES, INGREDIENTS, BUFFS, TRAITS, EVENTS, HOLIDAYS, SEASON_STYLE, FRAMES } from '../js/life.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
test('every key has an English and an Italian text', () => {
  for (const [k, v] of Object.entries(TABLE)) { assert.equal(v.length, 2, k); assert.ok(v[0] && v[1], k); }
});
test('placeholders match between languages', () => {
  for (const [k, v] of Object.entries(TABLE)) { const a = (v[0].match(/\{\w+\}/g) || []).sort().join(), b = (v[1].match(/\{\w+\}/g) || []).sort().join(); assert.equal(a, b, k); }
});
test('game data has names for every breed, item, trick, game and slot', () => {
  const need = [];
  for (const sp of ['dog', 'cat']) for (const b of BREEDS[sp]) need.push('breed.' + b.id, 'breed.d.' + b.id);
  for (const id of [...Object.keys(WEAR), ...Object.keys(DECOR), ...Object.keys(TOYS)]) need.push('item.' + id);
  for (const id of Object.keys(FOODS)) need.push('food.' + id);
  for (const sp of ['dog', 'cat']) for (const t of TRICKS[sp]) need.push('trick.' + t.id, 'g.' + t.gesture);
  for (const g of Object.keys(GAMES)) need.push('game.' + g, 'game.how.' + g, 'game.for.' + GAMES[g].for);
  for (const s of SLOTS) need.push('slot.' + s);
  for (const a of ACHIEVEMENTS) need.push('ach.' + a.id, 'ach.d.' + a.id);
  for (const d of Object.keys(DISHES)) need.push('dish.' + d);
  for (const k of Object.keys(INGREDIENTS)) need.push('ing.' + k);
  for (const b of Object.keys(BUFFS)) need.push('buff.' + b, 'buff.d.' + b);
  for (const k of Object.keys(TRAITS)) need.push('trait.' + k, 'trait.d.' + k);
  for (const e of EVENTS) need.push('event.' + e.id, 'event.d.' + e.id, 'day.' + e.day);
  for (const hd of HOLIDAYS) need.push('event.' + hd.id, 'event.d.' + hd.id);
  for (const sn of Object.keys(SEASON_STYLE)) need.push('season.' + sn, 'season.d.' + sn);
  for (const f of FRAMES) need.push('frame.' + f);
  for (let i = 0; i < 8; i++) need.push('pattern.' + i);
  for (const k of need) assert.ok(TABLE[k], 'missing string ' + k);
});
test('every literal t("key") used in the code exists', () => {
  const keys = new Set();
  for (const f of readdirSync(join(root, 'js'))) { const src = readFileSync(join(root, 'js', f), 'utf8'); for (const m of src.matchAll(/\bt\('([a-z][\w.]*)'/g)) keys.add(m[1]); for (const m of src.matchAll(/'((?:hint|tool|toast|shelter|train|game|daily|welcome|set|weather|phase)\.[\w.]+)'/g)) keys.add(m[1]); }
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  for (const m of html.matchAll(/data-i18n(?:-aria|-ph)?="([\w.]+)"/g)) keys.add(m[1]);
  for (const k of keys) if (!k.endsWith('.')) assert.ok(TABLE[k] || ['game.' + k.split('.')[1]].some((x) => TABLE[x]), 'unknown string key ' + k);
});
