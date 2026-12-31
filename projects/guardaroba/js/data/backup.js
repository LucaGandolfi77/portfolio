/* One .zip with everything: data.json + pictures. Importing adds to what is there; equal ids are replaced. */
import { readZip, writeZip, crc32 } from './zip.js';
export const FORMAT = 1;
const SETS = ['items', 'looks', 'plan', 'diary'], EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }, TYPE = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' };

/** db: {all, get, put} as in store.js; `pic(key)` returns a Blob or null. */
export async function exportAll(db, pic, onStep = () => {}) {
  const data = { app: 'guardaroba', format: FORMAT, made: new Date().toISOString() }; for (const s of SETS) data[s] = await db.all(s); data.avatar = (await db.get('kv', 'avatar')) || null;
  const keys = [...data.items.flatMap((i) => ['cut', 'thumb', 'photo', 'mask'].map((k) => `${i.id}/${k}`)), ...data.looks.map((l) => `${l.id}/thumb`)];
  async function* files() { yield { name: 'data.json', blob: new Blob([JSON.stringify(data)], { type: 'application/json' }) }; for (const k of keys) { const b = await pic(k); if (b) yield { name: `pics/${k}.${EXT[b.type] || 'bin'}`, blob: b }; } }
  return writeZip(files(), (n) => onStep(Math.min(1, n / (keys.length + 1))));
}

const okId = (s) => typeof s === 'string' && /^[\w-]{1,80}$/.test(s), okDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
/** Checks a file before anything is written. Throws `not-a-backup`, `backup-newer` or `backup-damaged`. */
export async function readBackup(file) {
  const Z = await readZip(file), j = Z.get('data.json'); if (!j) throw new Error('not-a-backup'); let d; try { d = JSON.parse(await j.blob.text()); } catch { throw new Error('backup-damaged'); }
  if (d.app !== 'guardaroba' || !Array.isArray(d.items)) throw new Error('not-a-backup'); if (d.format > FORMAT) throw new Error('backup-newer');
  d.items = d.items.filter((i) => okId(i?.id) && Z.size && [...['png', 'webp', 'jpg']].some((e) => Z.has(`pics/${i.id}/cut.${e}`))); d.looks = (d.looks || []).filter((l) => okId(l?.id) && Array.isArray(l.worn)); d.plan = (d.plan || []).filter((p) => okDay(p?.date)); d.diary = (d.diary || []).filter((p) => okDay(p?.date) && Array.isArray(p.items));
  return { data: d, pics: Z };
}
/** Pictures first, then the records that need them: an interrupted import never leaves a garment without its picture. */
export async function importAll({ data, pics }, db, putPic, onStep = () => {}) {
  let n = 0, bad = 0; for (const [name, { blob, crc }] of pics) {
    n++; const m = /^pics\/([\w-]{1,80})\/(cut|thumb|photo|mask)\.(png|webp|jpg)$/.exec(name); if (!m) continue; const b = new Uint8Array(await blob.arrayBuffer());
    if (crc32(b) !== crc) { bad++; if (m[2] === 'cut') data.items = data.items.filter((i) => i.id !== m[1]); continue; } await putPic(m[1], m[2], new Blob([b], { type: TYPE[m[3]] })); onStep(n / pics.size);
  }
  for (const s of SETS) for (const r of data[s]) await db.put(s, r); if (data.avatar) await db.put('kv', data.avatar, 'avatar'); return { items: data.items.length, looks: data.looks.length, bad };
}
