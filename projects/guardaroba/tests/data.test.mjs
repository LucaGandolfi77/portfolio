import test from 'node:test'; import assert from 'node:assert/strict';
import { addDays, fits, forgotten, lastWorn, layers, level, monday, seasonOf, toggle } from '../js/data/model.js';
import { harmony, mainColours, nameOf, neutral } from '../js/data/colour.js';
import { keyOf, suggest } from '../js/data/shuffle.js';
import { crc32, readZip, writeZip } from '../js/data/zip.js';
import { exportAll, importAll, readBackup } from '../js/data/backup.js';
import { ImportQueue, dhash, near } from '../js/data/queue.js';
import { keys, setLang, tint } from '../js/i18n.js';

const W = (id, cat, o = {}) => ({ id, cat, ...o }), ids = (l) => l.map((w) => w.id).join(' ');
test('putting clothes on clears what cannot be worn together', () => {
  let w = toggle([], W('t', 'top')); w = toggle(w, W('j', 'bottom')); w = toggle(w, W('s', 'shoes')); assert.equal(ids(w), 't j s');
  assert.equal(ids(toggle(w, W('k', 'skirt'))), 't s k'); assert.equal(ids(toggle(w, W('d', 'dress'))), 's d'); assert.equal(ids(toggle(w, W('t2', 'top'))), 'j s t2'); assert.equal(ids(toggle(w, W('t', 'top'))), 'j s');
  const two = toggle(w, W('t2', 'top', { layer: true })); assert.equal(ids(two), 't j s t2'); assert.ok(!('layer' in two[3])); assert.equal(two.filter((x) => x.cat === 'top').length, 2); assert.equal(ids(toggle(two, W('s2', 'shoes'))), 't j t2 s2');
});
test('layer order: shoes, tucked top, trousers, belt, loose top, jacket, scarf, bag, hat', () => {
  assert.equal(ids(layers([W('hat', 'hat'), W('jacket', 'outer'), W('top', 'top'), W('trousers', 'bottom'), W('shoes', 'shoes'), W('scarf', 'scarf'), W('bag', 'bag'), W('belt', 'belt')])), 'shoes trousers belt top jacket scarf bag hat');
  assert.equal(ids(layers([W('top', 'top', { tuck: true }), W('trousers', 'bottom')])), 'top trousers'); assert.equal(ids(layers([W('boots', 'shoes', { over: true }), W('trousers', 'bottom')])), 'trousers boots'); assert.equal(ids(layers([W('jacket', 'outer'), W('scarf', 'scarf', { under: true })])), 'scarf jacket'); assert.equal(ids(layers([W('a', 'top'), W('b', 'top')])), 'a b'); assert.ok(level(W('g', 'glasses')) > level(W('b', 'bag')));
});
test('days, weeks and seasons survive month ends and clock changes', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(addDays('2026-03-28', 2), '2026-03-30'); assert.equal(monday('2026-12-30'), '2026-12-28'); assert.equal(monday('2027-01-03'), '2026-12-28'); assert.equal(monday('2026-12-28'), '2026-12-28'); assert.deepEqual(['2026-12-30', '2026-04-01', '2026-08-31', '2026-09-01'].map(seasonOf), ['winter', 'spring', 'summer', 'autumn']);
});
test('forgotten clothes: longest unworn first, new ones do not count', () => {
  const items = [{ id: 'a', added: '2026-01-01' }, { id: 'b', added: '2026-01-01' }, { id: 'c', added: '2026-12-20' }], diary = [{ date: '2026-12-01', items: ['a'] }, { date: '2026-10-01', items: ['a', 'b'] }]; assert.equal(lastWorn(diary).get('a'), '2026-12-01'); const f = forgotten(items, diary, '2026-12-30'); assert.deepEqual(f.map((x) => [x.item.id, x.days, x.ever]), [['b', 90, true]]);
});
test('filters let through clothes without a season', () => { assert.ok(fits({ cat: 'top' }, { season: 'winter' })); assert.ok(!fits({ cat: 'top', seasons: ['summer'] }, { season: 'winter' })); assert.ok(!fits({ cat: 'top', occasions: ['work'] }, { occasion: 'sport' })); });
test('colour names and harmony', () => {
  assert.deepEqual(['#111111', '#fafafa', '#808080', '#d9643f', '#1f3f7a', '#2f5a3a', '#e6d9bd', '#5a3520', '#1a2036'].map(nameOf).slice(0, 3), ['black', 'white', 'grey']); assert.equal(nameOf('#3b66a8'), 'blue'); assert.equal(nameOf('#2e7a3c'), 'green'); assert.equal(nameOf('#c22b2b'), 'red'); assert.ok(neutral('#fafafa')); assert.ok(!neutral('#d9643f'));
  assert.ok(harmony(['#ffffff', '#1f3f7a']) > harmony(['#d02020', '#c030c0'])); assert.ok(harmony(['#d9643f', '#f2f2f2', '#333333']) > harmony(['#d9643f', '#2e9a3c', '#c030c0']));
  const w = 40, d = new Uint8ClampedArray(w * w * 4); for (let i = 0; i < w * w; i++) d.set(i % w < 28 ? [200, 40, 40, 255] : i % w < 36 ? [240, 240, 240, 255] : [0, 255, 0, 0], i * 4); const c = mainColours({ w, h: w, d }); assert.deepEqual(c.map((x) => x.name), ['red', 'white']); assert.ok(Math.abs(c[0].share - 28 / 36) < 0.03);
});
const I = (id, cat, hex, o = {}) => ({ id, cat, colours: [{ hex }], ...o });
test('suggestions: complete, in season, keeping what was asked for', () => {
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), items = [I('t1', 'top', '#ffffff'), I('t2', 'top', '#c030c0', { seasons: ['summer'] }), I('j', 'bottom', '#1f3f7a'), I('k', 'skirt', '#2f5a3a'), I('d', 'dress', '#222222', { seasons: ['summer'] }), I('c', 'outer', '#444444'), I('s', 'shoes', '#eeeeee')];
  for (let n = 0; n < 40; n++) { const l = suggest(items, { season: 'winter' }, rnd), c = l.map((i) => i.cat); assert.ok(c.includes('top') && c.includes('shoes')); assert.equal(c.filter((x) => x === 'bottom' || x === 'skirt').length, 1); assert.ok(!l.some((i) => i.id === 't2' || i.id === 'd')); assert.equal(new Set(l.map((i) => i.id)).size, l.length); }
  for (let n = 0; n < 20; n++) { const l = suggest(items, { season: 'summer', keep: [items[4]] }, rnd); assert.ok(l.some((i) => i.id === 'd')); assert.ok(!l.some((i) => ['top', 'bottom', 'skirt'].includes(i.cat))); } assert.deepEqual(suggest([], {}), []);
  const seen = new Set(), keysSeen = []; for (let n = 0; n < 4; n++) { const l = suggest(items.slice(0, 4), { season: 'summer', seen }, rnd); seen.add(keyOf(l)); keysSeen.push(keyOf(l)); } assert.equal(new Set(keysSeen).size, 4);
});

async function* gen(l) { yield* l; }
test('zip round trip, with a standard checksum', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926); const z = await writeZip(gen([{ name: 'à.txt', blob: new Blob(['ciao']) }, { name: 'b/c.bin', blob: new Blob([new Uint8Array(70000).fill(7)]) }])), m = await readZip(z); assert.deepEqual([...m.keys()], ['à.txt', 'b/c.bin']); assert.equal(await m.get('à.txt').blob.text(), 'ciao'); assert.equal(m.get('b/c.bin').blob.size, 70000); await assert.rejects(readZip(new Blob(['no'])), /not-a-backup/); await assert.rejects(readZip(z.slice(0, z.size - 30)), /not-a-backup/);
});
const fakeDb = () => { const D = { items: new Map(), looks: new Map(), plan: new Map(), diary: new Map(), kv: new Map() }; return { D, all: async (s) => [...D[s].values()], get: async (s, k) => D[s].get(k), put: async (s, v, k) => { D[s].set(k ?? v.id ?? v.date, v); } }; };
test('backup: everything comes back; a damaged picture is left out with its garment', async () => {
  const a = fakeDb(), pics = new Map([['i1/cut', new Blob(['cut1'], { type: 'image/webp' })], ['i1/photo', new Blob(['ph'], { type: 'image/jpeg' })], ['i2/cut', new Blob(['cut2'], { type: 'image/png' })], ['l1/thumb', new Blob(['th'], { type: 'image/webp' })]]); await a.put('items', { id: 'i1', cat: 'top', adj: { dx: 2 } }); await a.put('items', { id: 'i2', cat: 'bottom' }); await a.put('looks', { id: 'l1', worn: [{ id: 'i1', cat: 'top' }] }); await a.put('plan', { date: '2026-12-30', look: 'l1' }); await a.put('diary', { date: '2026-12-29', items: ['i1'] }); await a.put('kv', { body: 'noor' }, 'avatar');
  const z = await exportAll(a, async (k) => pics.get(k) || null), b = fakeDb(), got = new Map(), r = await importAll(await readBackup(z), b, async (id, k, x) => got.set(`${id}/${k}`, x)); assert.deepEqual(r, { items: 2, looks: 1, bad: 0 }); for (const s of ['items', 'looks', 'plan', 'diary', 'kv']) assert.deepEqual([...b.D[s]], [...a.D[s]]); assert.equal(await got.get('i2/cut').text(), 'cut2'); assert.equal(got.get('i1/photo').type, 'image/jpeg');
  const bytes = new Uint8Array(await z.arrayBuffer()), at = Buffer.from(bytes).indexOf('cut2'); bytes[at] = 1; const c = fakeDb(), r2 = await importAll(await readBackup(new Blob([bytes])), c, async () => {}); assert.equal(r2.bad, 1); assert.deepEqual([...c.D.items.keys()], ['i1']);
  await assert.rejects(readBackup(await writeZip(gen([{ name: 'data.json', blob: new Blob(['{"app":"altro","items":[]}']) }]))), /not-a-backup/); await assert.rejects(readBackup(await writeZip(gen([{ name: 'data.json', blob: new Blob(['{"app":"guardaroba","format":99,"items":[]}']) }]))), /backup-newer/);
});

function rig({ failCut = () => null, items = [] } = {}) {
  let n = 0; const saved = new Map(), log = [], io = { id: () => `q${++n}`, known: async () => items, save: async (r) => { saved.set(r.id, { ...r }); delete r.photo; }, remove: async (id) => { saved.delete(id); }, intake: async (f) => { if (f.bad) throw new Error(f.bad); return { photo: 'P', hash: f.hash ?? f.name, look: null }; }, cut: async (r) => { log.push(r.name); const e = failCut(r); if (e) throw e; items.push({ hash: r.hash }); } };
  return { io, saved, log, items, q: new ImportQueue(io) };
}
const F = (name, o = {}) => ({ name, ...o });
test('queue: reads everything first, skips twins, survives bad files', async () => {
  const { q, log, saved } = rig({ items: [{ hash: 'old' }] }); await q.add([F('a'), F('b', { bad: 'heic' }), F('c', { hash: 'a' }), F('d', { hash: 'old' }), F('e')]); assert.deepEqual(log, ['a', 'e']); assert.deepEqual(q.recs.map((r) => r.state), ['done', 'error', 'twin', 'twin', 'done']); assert.equal(q.recs[1].error, 'heic'); assert.equal(saved.size, 2);
  await q.retry(q.recs[2].id, true); assert.equal(q.recs[2].state, 'done'); await q.retry(q.recs[1].id); assert.equal(q.recs[1].error, 'gone'); await q.drop(q.recs[1].id); assert.equal(q.stats.error, 0);
});
test('queue: pause, resume, and picking up after a restart', async () => {
  const r = rig(), { q } = r; q.onChange = () => { if (r.log.length === 2 && !q.paused && !q.once) { q.once = true; q.pause(); } }; await q.add(['a', 'b', 'c', 'd'].map((x) => F(x))); assert.deepEqual(r.log, ['a', 'b']); assert.equal(q.stats.left, 2); assert.equal(r.saved.size, 2);
  const q2 = new ImportQueue(r.io); const lost = q2.restore([...r.saved.values(), { id: 'x', state: 'waiting', order: 9 }]); assert.equal(lost.length, 1); assert.equal(q2.stats.left, 2); await q2.resume(); assert.deepEqual(r.log, ['a', 'b', 'c', 'd']); assert.equal(r.saved.size, 0);
});
test('queue: stops when space runs out, tries once more when the worker dies', async () => {
  let full = true; const a = rig({ failCut: () => { if (full) { full = false; return Object.assign(new Error('q'), { name: 'QuotaExceededError' }); } return null; } }); await a.q.add([F('a'), F('b')]); assert.ok(a.q.paused && a.q.full); assert.equal(a.q.stats.left, 2); await a.q.resume(); assert.equal(a.q.stats.done, 2);
  let k = 0; const b = rig({ failCut: () => (k++ ? null : new Error('worker crashed')) }); await b.q.add([F('a')]); assert.equal(b.q.stats.done, 1); const c = rig({ failCut: () => new Error('nothing-found') }); await c.q.add([F('a')]); assert.equal(c.q.recs[0].error, 'nothing-found');
});
test('near-duplicates need the same picture and the same colours', () => { const g = Array.from({ length: 72 }, (_, i) => (i * 37) % 255), h = dhash(g); assert.equal(h.length, 16); assert.ok(near(`${h}-808080`, `${h}-818181`)); assert.ok(!near(`${h}-808080`, `${h}-a08080`)); assert.ok(!near(`${h}-808080`, `${dhash(g.map((v) => 255 - v))}-808080`)); });
test('Italian colours agree with the garment', () => { setLang('it'); assert.deepEqual([tint('top', 'white'), tint('shoes', 'white'), tint('bottom', 'white'), tint('bottom', 'grey'), tint('shoes', 'black'), tint('hat', 'red'), tint('glasses', 'brown'), tint('bag', 'teal'), tint('bottom', 'blue')], ['bianca', 'bianche', 'bianchi', 'grigi', 'nere', 'rosso', 'marroni', 'verde petrolio', 'blu']); setLang('en'); assert.equal(tint('top', 'white'), 'white'); });
test('every text exists in both languages with the same placeholders', () => { const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join(); for (const [k, v] of keys()) { assert.equal(v.length, 2, k); assert.ok(v[0] && v[1], k); assert.equal(ph(v[0]), ph(v[1]), k); } });
