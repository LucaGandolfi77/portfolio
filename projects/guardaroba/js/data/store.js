/*
 * Everything the user owns lives in one IndexedDB database on the device.
 * Pictures are kept apart from the records, so that the wardrobe opens without reading a single photo.
 */
const NAME = 'guardaroba', VERSION = 1, STORES = { items: 'id', pics: null, looks: 'id', plan: 'date', diary: 'date', queue: 'id', kv: null };
let dbp = null;
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export function open(factory = indexedDB) {
  dbp ||= new Promise((ok, no) => {
    const r = factory.open(NAME, VERSION); r.onupgradeneeded = () => { for (const [s, k] of Object.entries(STORES)) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, k ? { keyPath: k } : undefined); };
    r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); dbp = null; }; db.onclose = () => { dbp = null; }; ok(db); }; r.onerror = () => { dbp = null; no(r.error); }; r.onblocked = () => no(new Error('blocked'));
  }); return dbp;
}
async function tx(names, mode, f) {
  const db = await open(), t = db.transaction(names, mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error || new Error('storage')); }); done.catch(() => {});
  const r = await f((n) => t.objectStore(n)); await done; return r;
}
export const all = (s) => tx([s], 'readonly', (o) => req(o(s).getAll()));
export const get = (s, k) => tx([s], 'readonly', (o) => req(o(s).get(k)));
export const put = (s, v, k) => tx([s], 'readwrite', (o) => req(k === undefined ? o(s).put(v) : o(s).put(v, k)));
export const del = (s, k) => tx([s], 'readwrite', (o) => req(o(s).delete(k)));
export const clear = (...s) => tx(s, 'readwrite', (o) => Promise.all(s.map((n) => req(o(n).clear()))));

/* Safari has had trouble with Blobs in IndexedDB: pictures are stored as bytes + type. */
const pack = async (b) => ({ type: b.type, bytes: await b.arrayBuffer() }), unpack = (r) => (r ? new Blob([r.bytes], { type: r.type }) : null);
export const PICS = ['cut', 'thumb', 'photo', 'mask'];
/** Record and pictures are written together or not at all. */
export async function saveItem(item, pics = {}) {
  const P = await Promise.all(Object.entries(pics).map(async ([k, b]) => [`${item.id}/${k}`, await pack(b)]));
  await tx(['items', 'pics'], 'readwrite', (o) => Promise.all([req(o('items').put(item)), ...P.map(([k, v]) => req(o('pics').put(v, k)))])); return item;
}
export const pic = async (id, k) => unpack(await get('pics', `${id}/${k}`));
export const putPic = async (id, k, b) => put('pics', await pack(b), `${id}/${k}`);
/** Deletes garments and takes them out of looks; looks that lose everything go too. */
export async function removeItems(ids) {
  const gone = new Set(ids);
  await tx(['items', 'pics', 'looks', 'plan'], 'readwrite', async (o) => {
    for (const id of gone) { o('items').delete(id); for (const k of PICS) o('pics').delete(`${id}/${k}`); }
    const lost = new Set(); for (const l of await req(o('looks').getAll())) { const left = l.worn.filter((w) => !gone.has(w.id)); if (left.length === l.worn.length) continue; if (left.length) o('looks').put({ ...l, worn: left, stale: true }); else { lost.add(l.id); o('looks').delete(l.id); o('pics').delete(`${l.id}/thumb`); } }
    if (lost.size) for (const p of await req(o('plan').getAll())) if (lost.has(p.look)) o('plan').delete(p.date);
  });
}
export async function removeLook(id) { await tx(['looks', 'pics', 'plan'], 'readwrite', async (o) => { o('looks').delete(id); o('pics').delete(`${id}/thumb`); for (const p of await req(o('plan').getAll())) if (p.look === id) o('plan').delete(p.date); }); }
export async function saveLook(look, thumb) { const t = thumb && (await pack(thumb)); await tx(['looks', 'pics'], 'readwrite', (o) => Promise.all([req(o('looks').put(look)), t && req(o('pics').put(t, `${look.id}/thumb`))])); }

export async function space() { try { const { usage = 0, quota = 0 } = await navigator.storage.estimate(); return { usage, quota, kept: await navigator.storage.persisted?.() }; } catch { return { usage: 0, quota: 0, kept: false }; } }
export async function keep() { try { return (await navigator.storage.persisted?.()) || (await navigator.storage.persist?.()) || false; } catch { return false; } }
