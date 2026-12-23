// IndexedDB wrapper. One database, three stores:
//   nodes : file and folder metadata   { id, parent, name, kind, size, type, mtime, ctime, fav, trashedAt }
//   blobs : file contents, keyed by node id (a Blob)
//   meta  : small key/value records (recents, migration state, PDF page memory…)
// Contents are keyed by a stable id, never by path, so rename and move only
// touch metadata and cannot orphan or lose bytes.

export const DB_NAME = 'pf-file-manager';
const VERSION = 1;
let dbp = null;

export function openDb(name = DB_NAME) {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(Object.assign(new Error('no-idb'), { code: 'no-idb' })); return; }
    const req = indexedDB.open(name, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('nodes')) {
        const s = db.createObjectStore('nodes', { keyPath: 'id' });
        s.createIndex('parent', 'parent');
      }
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbp = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Object.assign(new Error('idb-blocked'), { code: 'idb-blocked' }));
  });
  return dbp;
}

function wrapErr(err) {
  if (!err) return Object.assign(new Error('idb-error'), { code: 'idb-error' });
  if (err.name === 'QuotaExceededError' || /quota/i.test(err.message || '')) {
    return Object.assign(new Error('quota'), { code: 'quota', cause: err });
  }
  return err;
}

/** Runs fn(stores) inside one transaction; resolves after commit with fn's result. */
export async function tx(storeNames, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let t;
    try { t = db.transaction(storeNames, mode); } catch (e) { reject(wrapErr(e)); return; }
    const stores = {};
    for (const n of [].concat(storeNames)) stores[n] = t.objectStore(n);
    let result;
    t.oncomplete = () => resolve(result);
    t.onabort = () => reject(wrapErr(t.error));
    // A failed request aborts the whole transaction (onabort above): never half-write.
    try {
      const r = fn(stores);
      if (r && typeof r.then === 'function') r.then((v) => { result = v; }, (e) => { try { t.abort(); } catch {} reject(wrapErr(e)); });
      else result = r;
    } catch (e) {
      try { t.abort(); } catch {}
      reject(wrapErr(e));
    }
  });
}

export function reqP(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAll(store) {
  return tx(store, 'readonly', (s) => reqP(s[store].getAll()));
}

export async function get(store, key) {
  return tx(store, 'readonly', (s) => reqP(s[store].get(key)));
}

export async function put(store, value, key) {
  return tx(store, 'readwrite', (s) => { key === undefined ? s[store].put(value) : s[store].put(value, key); });
}

export async function del(store, key) {
  return tx(store, 'readwrite', (s) => { s[store].delete(key); });
}

export function closeDb() {
  if (!dbp) return;
  dbp.then((db) => db.close()).catch(() => {});
  dbp = null;
}
