/* What ships: both languages complete, built data and offline lists up to date, a small first download. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from '../scripts/build-data.mjs';
import { lists, render, bytes } from '../scripts/update-sw.mjs';
import { rawText } from './load.mjs';
const file = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('English and Italian say the same things in the same places', () => {
  const flat = (o, p = '', out = new Map()) => { for (const [k, v] of Object.entries(o)) typeof v === 'object' && v ? flat(v, `${p}${k}.`, out) : out.set(p + k, v); return out; };
  const en = flat(rawText('en')), it = flat(rawText('it')), bad = [];
  for (const k of new Set([...en.keys(), ...it.keys()])) {
    const a = en.get(k), b = it.get(k);
    if (typeof a !== 'string' || typeof b !== 'string' || !a.trim() || !b.trim()) { bad.push(`${k}: missing`); continue; }
    const holes = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
    if (holes(a) !== holes(b)) bad.push(`${k}: placeholders`); if (a.split('|').length !== b.split('|').length) bad.push(`${k}: variants`);
    if (a === b && /\s\S+\s/.test(a) && a.length > 24) bad.push(`${k}: not translated`);
    if (/\p{L}'\p{L}/u.test(a + b)) bad.push(`${k}: straight apostrophe`);
  }
  assert.deepEqual(bad, []); assert.ok(en.size > 500);
});
test('every text the code asks for exists', () => {
  const src = fs.readdirSync(new URL('../src', import.meta.url), { recursive: true }).filter(f => f.endsWith('.js')).map(f => (f.endsWith('senet-ui.js') ? file(`src/${f}`).replaceAll("t('", "t('senet.") : file(`src/${f}`))).join('\n'), T = rawText('en'), ui = T.ui || T, bad = [];
  for (const [, k] of src.matchAll(/\bt\('([\w.]+)'/g)) if (k.split('.').reduce((o, q) => o?.[q], ui) === undefined && ui[k] === undefined) bad.push(k);
  for (const [, k] of src.matchAll(/\b(?:sel|sl|ck)\('([\w.]+)'/g)) if (k !== 'lang' && !k.startsWith('set.') && ui.set?.[k] === undefined) bad.push(`set.${k}`); else if (k === 'lang' && !ui.lang) bad.push(k);
  assert.deepEqual(bad, []);
});
test('built data is up to date', async () => { for (const [f, body] of Object.entries(await build())) assert.equal(file(f), body, f); });
test('the offline lists are up to date and the first download is small', () => {
  const L = lists(), sw = file('sw.js'); assert.equal(render(sw, L), sw);
  assert.ok(bytes(L.now) < 3.6 * 1048576, `${bytes(L.now)}`); assert.ok(bytes([...L.now, ...L.later]) < 6 * 1048576); assert.ok(L.later.length > 15);
});
test('page zoom is never blocked', () => assert.doesNotMatch(file('index.html'), /user-scalable|maximum-scale/));
