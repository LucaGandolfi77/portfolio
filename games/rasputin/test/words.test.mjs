/** Two languages, one story: nothing missing, nothing left untranslated, every ending within reach. */
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { TEXT } from '../src/data/text.js'; import { STORY, GUESTS, WHO, MINUTES, ENDINGS, AFTERMATH, friends } from '../src/data/story.js'; import { PLACES } from '../src/data/places.js'; import { RECRUITS } from '../src/data/enemies.js'; import { ALBUM, SIGN, found } from '../src/data/album.js'; import { fresh, clean } from '../src/app/run.js'; import { WEAPONS, SPELLS, BODY, DIFF } from '../src/data/arms.js';
const root = new URL('..', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
const pair = (l, at) => { assert.equal(typeof l[0], 'string', at); assert.ok(l[0].trim() && l[1].trim(), at); };
test('every word asked for exists in both languages', () => {
  for (const [k, l] of Object.entries(TEXT)) { assert.equal(l.length, 2, k); pair(l, k); const v = (s) => (s.match(/\{\w+\}/g) || []).sort().join(); assert.equal(v(l[0]), v(l[1]), k); }
  const src = ['src/main.js', 'src/ui/hud.js', 'src/app/tutor.js'].map(read).join('\n'); for (const m of src.matchAll(/\bt\('([\w.]+)'/g)) assert.ok(TEXT[m[1]], m[1]);
  for (const id of Object.keys(WEAPONS)) assert.ok(TEXT[`arm.${id}`] && TEXT[`armd.${id}`]); for (const id of Object.keys(SPELLS)) assert.ok(TEXT[`spell.${id}`] && TEXT[`spelld.${id}`]); for (const id of Object.keys(BODY)) assert.ok(TEXT[`body.${id}`] && TEXT[`bodyd.${id}`]); for (const id of Object.keys(DIFF)) assert.ok(TEXT[`diff.${id}`] && TEXT[`diffd.${id}`]); for (const k of RECRUITS) assert.ok(TEXT[`foe.${k}`], k); for (const p of PLACES) assert.ok(TEXT[`place.${p.id}`] && TEXT[`boss.${p.boss}`]);
});
const lines = Object.entries(STORY).flatMap(([k, l]) => l.flatMap((x, i) => (x.choice ? x.of.flatMap((o) => o[3].map((r) => [k, r])) : [[`${k} ${i}`, x]])));
test('every line has a known speaker with a face, and is truly translated', () => { for (const [k, l] of lines) { assert.ok(WHO[l[0]], `${k} ${l[0]}`); pair([l[1], l[2]], k); if (l[1].length > 12) assert.notEqual(l[1], l[2], k); assert.ok(l[1].length < 270 && l[2].length < 270, `${k}: too long for a phone`); } for (const w of Object.keys(WHO)) assert.ok(existsSync(new URL(`assets/faces/${w}.webp`, root)), w); for (const l of MINUTES) pair(l, 'minutes'); });
test('each place has its beginning, its meeting and its end', () => { PLACES.forEach((p, i) => { for (const k of [...(i ? ['start'] : []), 'boss', 'end']) assert.ok(STORY[`${p.id}.${k}`]?.length, `${p.id}.${k}`); }); });
test('for every way of living through the story there are lines, an ending and an epilogue', () => {
  const ch = Object.values(STORY).flat().filter((x) => x.choice), by = Object.fromEntries(ch.map((c) => [c.choice, c.of])); assert.deepEqual(Object.keys(by).sort(), ['campana', 'chiave', 'fine', 'fuochisti', 'lastre']); const seen = new Set();
  for (const a of by.chiave) for (const b of by.fuochisti) for (const c of by.campana) for (const d of [...by.lastre, []]) { const r = { choice: { chiave: a[0], fuochisti: b[0], campana: c[0], lastre: d[0] } }, open = by.fine.filter((o) => !o[4] || o[4](r)); assert.ok(open.length >= 2); assert.equal(open.some((o) => o[0] === 'no'), friends(r) >= 2); assert.equal(AFTERMATH.filter((l) => l[2](r)).length, d[0] ? 5 : 4); for (const o of open) { seen.add(o[0]); r.choice.fine = o[0]; assert.ok(STORY[`fine.${o[0]}`].filter((l) => !l[3] || l[3](r)).length > 2); const e = ENDINGS[o[0]]; pair(e.title, o[0]); e.text.forEach((t) => pair(t, o[0])); } }
  assert.equal(seen.size, Object.keys(ENDINGS).length); assert.equal(seen.size, 3);
});
test('the game says it is fiction, on the title and on the last page', () => { assert.match(TEXT.note[0], /invenzione/); assert.match(TEXT.note[1], /made up/); assert.equal((read('src/main.js').match(/t\('note'\)/g) || []).length, 2); });
const REAL = ['anastasia', 'teffi', 'achmatova', 'majakovskij', 'prokofev', 'malevic'];
test('real people only talk: never in a fight, and only during a talk they speak in', () => {
  assert.deepEqual([...new Set(Object.values(GUESTS))].sort(), [...REAL].sort()); for (const [k, w] of Object.entries(GUESTS)) assert.ok(STORY[k].some((l) => l[0] === w), k);
  const rules = [...readdirSync(new URL('src/sim', root)).map((f) => read(`src/sim/${f}`)), read('src/data/places.js')].join('\n'); for (const w of REAL) assert.ok(!rules.includes(w), w);
  for (const w of REAL) assert.ok(existsSync(new URL(`assets/models/c_${w}.glb`, root)), w);
});
test('no other member of the real court is in the story', () => { const all = [read('src/data/story.js'), read('src/data/text.js'), read('docs/DESIGN.md')].join('\n'); assert.ok(!/romanov|nicola ii|nicholas ii|alessandra|alexandra|aleksej|alexei|jusupov|yusupov|boney/i.test(all)); });
test('every true thing is told in both languages, has a source, and can be found', () => {
  const src = read('docs/FONTI.md'), keys = new Set(Object.keys(STORY)); assert.equal(new Set(ALBUM.map((c) => c.id)).size, ALBUM.length);
  for (const c of ALBUM) { for (const k of ['title', 'vero', 'gioco']) { pair(c[k], c.id); assert.notEqual(c[k][0], c[k][1], c.id); } assert.match(src, new RegExp(`\\n- \`${c.id}\`: https://`), c.id); assert.ok(c.at.length && c.at.every((k) => keys.has(k)), c.id); assert.ok(c.face ? existsSync(new URL(`assets/faces/${c.face}.webp`, root)) : SIGN[c.sign], c.id); }
  for (const e of ['no', 'si', 'trono']) assert.deepEqual(new Set([...keys].filter((k) => !k.startsWith('fine.')).concat(`fine.${e}`).flatMap(found)).size, ALBUM.length, e);
});
test('the album survives a save, old saves have an empty one, and nonsense is dropped', () => { const s = fresh(); s.album = ['teffi', 'nome']; assert.deepEqual(clean(JSON.parse(JSON.stringify(s))).album, ['nome', 'teffi']); const o = fresh(); delete o.album; assert.deepEqual(clean(o).album, []); assert.deepEqual(clean({ ...fresh(), album: ['boh', 7, null, 'uovo', 'uovo'] }).album, ['uovo']); });
