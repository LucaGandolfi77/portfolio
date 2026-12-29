/** Weight, triangles, and a complete offline list. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, statSync, existsSync } from 'node:fs';
import { wanted, listed } from '../scripts/files.mjs'; import { MISSIONS } from '../src/data/missions.js'; import { CARS, ROLES } from '../src/data/things.js'; import { LIGHTS } from '../src/data/lights.js';
const root = new URL('..', import.meta.url), size = (f) => statSync(new URL(f, root)).size, glb = (f) => { const b = readFileSync(new URL(f, root)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); }, tris = (j) => j.meshes.reduce((n, m) => n + m.primitives.reduce((k, p) => k + j.accessors[p.indices].count / 3, 0), 0);
test('the service worker knows every file (node scripts/files.mjs)', () => assert.deepEqual(listed(), wanted()));
test('nothing comes from elsewhere, and the page can be zoomed', () => { const h = readFileSync(new URL('index.html', root), 'utf8'); assert.ok(!/(src|href)="(https?:)?\/\//.test(h)); assert.ok(!/user-scalable|maximum-scale/.test(h)); });
test('the whole game weighs less than 9 MB', () => { const n = listed().filter((f) => f !== './').reduce((q, f) => q + size(f), 0); assert.ok(n < 9e6, String(n)); });
test('every chapter has its baked light', () => { for (const m of MISSIONS) { assert.ok(LIGHTS[m.light], m.id); for (const f of [`${m.map}_${m.light}`, `${m.map}_ao`]) assert.ok(existsSync(new URL(`assets/light/${f}.webp`, root)), f); } });
test('every vehicle and person has a body and a lighter one for far away', () => { for (const n of [...Object.keys(CARS), ...Object.keys(ROLES).map((r) => `p_${r}`)]) { const a = tris(glb(`assets/models/${n}.glb`)), b = tris(glb(`assets/models/l_${n}.glb`)); assert.ok(a > 800 && a < 26_000, `${n} ${a}`); assert.ok(b < a * .4, `${n} ${b} of ${a}`); } });
test('the hands and the rifle stay light', () => assert.ok(tris(glb('assets/models/mani.glb')) < 20_000));
