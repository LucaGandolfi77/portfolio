import test from 'node:test';
import assert from 'node:assert/strict';
import { STR, TEAM, LAB_NOTES } from '../js/strings.js';
import { EPILOGUES } from '../js/cases/epilogue.js';
import { CASES } from '../js/cases/index.js';

// Every Italian string has an English twin with the same shape, and nothing is left empty.
function same(a, b, where) {
  if (typeof a === 'string') { assert.equal(typeof b, 'string', `${where}: missing in English`); assert.ok(a.trim() && b.trim(), `${where}: empty`); return; }
  if (Array.isArray(a)) { assert.ok(Array.isArray(b) && a.length === b.length, `${where}: list length`); a.forEach((x, i) => same(x, b[i], `${where}[${i}]`)); return; }
  if (a && typeof a === 'object') { assert.deepEqual(Object.keys(b || {}).sort(), Object.keys(a).sort(), `${where}: keys`); for (const k of Object.keys(a)) same(a[k], b[k], `${where}.${k}`); return; }
  assert.equal(typeof b, typeof a, where);
}
// Any {it, en} pair found anywhere in a structure must have both texts.
function pairs(x, where, out = []) {
  if (Array.isArray(x)) x.forEach((v, i) => pairs(v, `${where}[${i}]`, out));
  else if (x && typeof x === 'object') {
    if ('it' in x || 'en' in x) out.push([x, where]);
    for (const [k, v] of Object.entries(x)) if (k !== 'it' && k !== 'en') pairs(v, `${where}.${k}`, out);
  }
  return out;
}
const bothTexts = ([p, where]) => { assert.ok(typeof p.it === 'string' && p.it.trim(), `${where}.it`); assert.ok(typeof p.en === 'string' && p.en.trim(), `${where}.en`); };

test('interface strings exist in both languages with the same keys', () => same(STR.it, STR.en, 'STR'));
test('lab realism notes exist in both languages', () => same(LAB_NOTES.it, LAB_NOTES.en, 'LAB_NOTES'));
test('team roles and epilogues have both languages', () => { pairs({ ...TEAM, narr: undefined }, 'TEAM').forEach(bothTexts); pairs(EPILOGUES, 'EPILOGUES').forEach(bothTexts); });
test('every case text has both languages', () => { for (const c of CASES) { const p = pairs(c, c.id); assert.ok(p.length > 50, `${c.id}: too few texts`); p.forEach(bothTexts); } });
test('no franchise names or real brands slipped back in', () => {
  const all = JSON.stringify([STR, TEAM, LAB_NOTES, EPILOGUES, CASES]);
  for (const bad of [/\bCSI\b/, /Caino/, /Horatio/, /Instagram/, /\bATM\b/, /Negroni/, /Bar Basso/, /San Siro/, /Madonnina/]) assert.doesNotMatch(all, bad);
});
