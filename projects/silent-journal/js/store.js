/* Silent Journal 3D — IndexedDB wrapper (SilentJournal / entries, v1)
 * Fully compatible with Silent Journal 0.1: store keyPath "id" autoIncrement,
 * records shaped { id, encrypted, saved }.
 */
import { DB_NAME, DB_VERSION, STORE_NAME } from './config.js';

function fail(code, message) {
  const err = new Error(message || code);
  err.code = code;
  return err;
}

export function storageAvailable() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch (err) {
    return false;
  }
}

export class JournalStore {
  constructor() {
    this.db = null;
  }

  async open() {
    if (this.db) return this.db;
    if (!storageAvailable()) throw fail('idb_unavailable', 'IndexedDB is unavailable');
    const db = await new Promise((resolve, reject) => {
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); }
      catch (err) { reject(fail('idb_open', String(err))); return; }
      req.onerror = () => reject(fail('idb_open', req.error ? String(req.error) : 'open failed'));
      req.onblocked = () => reject(fail('idb_blocked', 'IndexedDB open blocked'));
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = (event) => {
        const database = event.target.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        }
      };
    });
    db.onversionchange = () => {
      try { db.close(); } catch (err) { /* ignore */ }
      this.db = null;
    };
    this.db = db;
    return db;
  }

  async run(mode, operation) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      let tx;
      try { tx = db.transaction(STORE_NAME, mode); }
      catch (err) { reject(fail('idb_tx', String(err))); return; }
      let request;
      try { request = operation(tx.objectStore(STORE_NAME)); }
      catch (err) {
        try { tx.abort(); } catch (e) { /* ignore */ }
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve(request ? request.result : undefined);
      tx.onerror = () => reject(fail('idb_tx', tx.error ? String(tx.error) : 'transaction failed'));
      tx.onabort = () => reject(fail('idb_abort', tx.error ? String(tx.error) : 'transaction aborted'));
    });
  }

  list() {
    return this.run('readonly', (store) => store.getAll());
  }

  add(entry) {
    return this.run('readwrite', (store) => store.add(entry));
  }

  put(entry) {
    return this.run('readwrite', (store) => store.put(entry));
  }

  remove(id) {
    return this.run('readwrite', (store) => store.delete(id));
  }

  close() {
    if (this.db) {
      try { this.db.close(); } catch (err) { /* ignore */ }
      this.db = null;
    }
  }
}
