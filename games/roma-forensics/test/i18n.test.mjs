import test from 'node:test'; import assert from 'node:assert/strict'; import { T, HOW, SHOTS, COACH } from '../js/strings.js'; import { NOTES } from '../js/notes.js'; import { CASES } from '../js/cases/index.js';
const pairs = (x, w, out = []) => { if (Array.isArray(x)) x.forEach((v, i) => pairs(v, `${w}[${i}]`, out)); else if (x && typeof x === 'object') { if ('it' in x || 'en' in x) out.push([x, w]); for (const [k, v] of Object.entries(x)) if (k !== 'it' && k !== 'en') pairs(v, `${w}.${k}`, out); } return out; };
const same = (a, b, w) => { assert.equal(typeof b, typeof a, w); if (a && typeof a === 'object') { assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), w); for (const k of Object.keys(a)) same(a[k], b[k], `${w}.${k}`); } else if (typeof a === 'string') assert.equal(!!a.trim(), !!b.trim(), `${w}: empty in one language`); };
test('every text exists in Italian and English', () => {
  for (const [k, v] of Object.entries(T)) { assert.ok(Array.isArray(v) && v.length === 2, `T.${k} needs two texts`); same(v[0], v[1], `T.${k}`); }
  const p = pairs(CASES, 'CASES'); assert.ok(p.length > 600); for (const [q, w] of p) same(q.it, q.en, w);
  for (const [k, v] of Object.entries(HOW)) { assert.equal(v.length, 2, k); same(v[0], v[1], `HOW.${k}`); }
  for (const [k, l] of Object.entries(SHOTS)) l.forEach((v, i) => { assert.equal(v.length, 2); same(v[0], v[1], `SHOTS.${k}.${i}`); });
  for (const [n, x] of Object.entries({ COACH, NOTES })) for (const [q, w] of pairs(x, n)) same(q.it, q.en, w);
});
test('no franchise, real studio, person or film slipped in', () => { const all = JSON.stringify([T, HOW, SHOTS, COACH, CASES]); for (const bad of [/\bCSI\b/, /Fellini/, /Sergio Leone/, /Mastroianni/, /Ben[- ]Hur/, /Dolce Vita/i, /Loren\b/, /Morricone/]) assert.doesNotMatch(all, bad); });
test('English lines are not left in Italian', () => { for (const [q, w] of pairs(CASES, 'CASES')) if (typeof q.en === 'string' && q.en.length > 40) assert.notEqual(q.en, q.it, w); });
