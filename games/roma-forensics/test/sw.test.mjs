import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { CASES } from '../js/cases/index.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), has = (f) => fs.existsSync(path.join(root, f)), ls = (d, e) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(e)).map((f) => `./${d}/${f}`);
test('everything needed offline is precached', () => { const rush = fs.readdirSync(path.join(root, 'art/rush')).filter((d) => !d.startsWith('.')).flatMap((d) => ls(`art/rush/${d}`, '.webp')), need = ['./index.html', './styles.css', ...ls('js', '.js'), ...ls('js/cases', '.js'), ...ls('models', '.glb'), ...ls('models', '.webp'), ...ls('art', '.webp'), ...ls('art/portraits', '.webp'), ...ls('art/posters', '.webp'), ...rush]; assert.deepEqual(need.filter((f) => !sw.includes(`'${f}'`)), []); });
test('every precached path exists', () => { const l = [...sw.matchAll(/'(\.\.?\/[^']+\.[a-z]+)'/g)].map((m) => m[1]); assert.ok(l.length > 80); assert.deepEqual(l.filter((f) => !has(f)), []); });
test('every imported module is precached', () => { const seen = new Set(), walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) walk(path.posix.join(path.posix.dirname(f), m[1])); }; walk('js/main.js'); assert.deepEqual([...seen].filter((f) => !sw.includes(`'${f.startsWith('..') ? f : './' + f}'`)), []); });
test('art referred to by the cases exists, also for the version without WebGL', () => {
  const map = JSON.parse(fs.readFileSync(path.join(root, 'art/stills/map.json'))), miss = [];
  for (const c of CASES) {
    const m = map.sets[c.set], want = [`art/posters/${c.id}.webp`, ...[...Object.keys(c.people), ...(c.extras || [])].map((p) => `art/portraits/${p}.webp`)];
    for (let i = 1; i <= m.shots; i++) for (const k of ['scena', 'servizio']) want.push(`art/stills/${c.set}_${i}_${k}.webp`);
    for (const f of c.finds) { if (f.prop) want.push(`art/props/${f.prop}.webp`, `art/props/${f.prop}_b.webp`); if (![].concat(f.shot).some((s) => m.poi[f.poi || f.id]?.[s - 1])) miss.push(`${c.id}/${f.id} has no hotspot in the photographs`); }
    miss.push(...want.filter((f) => !has(f)));
  }
  assert.deepEqual(miss, []);
});
test('pinch zoom is never blocked', () => assert.doesNotMatch(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), /user-scalable|maximum-scale/));
