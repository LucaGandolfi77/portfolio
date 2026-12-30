/* SHHH — local book library in IndexedDB. Files never leave the device. */
const DB_NAME = 'pf-shhh-library';
const DB_VERSION = 1;
const STORE = 'books';
export const MAX_BOOK_BYTES = 30 * 1024 * 1024;

function requestPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
  });
}
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}
function newId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
  return 'book-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
export function bookFormat(name, type) {
  const n = String(name || '').toLowerCase();
  if (n.endsWith('.pdf')) return 'pdf';
  if (n.endsWith('.epub')) return 'epub';
  if (n.endsWith('.md') || n.endsWith('.markdown')) return 'md';
  if (n.endsWith('.html') || n.endsWith('.htm')) return 'html';
  if (n.endsWith('.txt') || /^text\/plain/.test(String(type || ''))) return 'txt';
  return null;
}

export class LocalLibrary {
  constructor() {
    this.db = null;
    this.opening = null;
  }

  async open() {
    if (this.db) return this.db;
    if (this.opening) return this.opening;
    this.opening = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB unavailable')); return; }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => {
        this.db = req.result;
        this.db.onversionchange = () => { this.db.close(); this.db = null; };
        resolve(this.db);
      };
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    }).catch((err) => { this.opening = null; throw err; });
    return this.opening;
  }

  _meta(row) {
    const { blob, ...meta } = row;
    return meta;
  }

  async list() {
    const db = await this.open();
    const tx = db.transaction(STORE, 'readonly');
    const rows = await requestPromise(tx.objectStore(STORE).getAll());
    return rows.map((r) => this._meta(r)).sort((a, b) => (b.openedAt || b.addedAt || 0) - (a.openedAt || a.addedAt || 0));
  }

  async get(id) {
    const db = await this.open();
    const tx = db.transaction(STORE, 'readonly');
    return requestPromise(tx.objectStore(STORE).get(id));
  }

  async add(file) {
    const fmt = bookFormat(file.name, file.type);
    if (!fmt) {
      const err = new Error('unsupported-format');
      err.code = 'unsupported';
      throw err;
    }
    if (file.size > MAX_BOOK_BYTES) {
      const err = new Error('book-too-big');
      err.code = 'too-big';
      throw err;
    }
    const row = {
      id: newId(),
      name: file.name || ('libro.' + fmt),
      format: fmt,
      type: file.type || '',
      size: file.size || 0,
      blob: file,
      addedAt: Date.now(),
      openedAt: Date.now(),
      progress: 0,
      page: 1,
      total: 0,
      cfi: null
    };
    const db = await this.open();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(row);
    await transactionDone(tx);
    return this._meta(row);
  }

  async update(id, patch) {
    const existing = await this.get(id);
    if (!existing) return null;
    const next = { ...existing, ...patch };
    const db = await this.open();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(next);
    await transactionDone(tx);
    return this._meta(next);
  }

  async remove(id) {
    const db = await this.open();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    await transactionDone(tx);
  }

  async clear() {
    const db = await this.open();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    await transactionDone(tx);
  }
}
