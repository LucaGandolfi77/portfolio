/* Coloring Studio — local artwork autosave (IndexedDB, current canvas + photo source) */

const DB_NAME = 'coloring-studio-art';
const DB_VERSION = 1;
const STORE = 'art';
const KEY = 'current';

export function normalizeArtworkRecord(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.dataUrl !== 'string' || !raw.dataUrl.startsWith('data:image/')) return null;
  return {
    dataUrl: raw.dataUrl,
    isPhoto: Boolean(raw.isPhoto),
    template: typeof raw.template === 'string' ? raw.template : 'smiley',
    photoName: typeof raw.photoName === 'string' ? raw.photoName : '',
    photoMode: ['original', 'gray', 'edges'].includes(raw.photoMode) ? raw.photoMode : 'original',
    photoBlob: raw.photoBlob instanceof Blob ? raw.photoBlob : null,
    updated: Number.isFinite(Number(raw.updated)) ? Number(raw.updated) : Date.now()
  };
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB non disponibile'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB error'));
  });
}

function tx(mode, fn) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    let req;
    try { req = fn(store); } catch (error) { reject(error); return; }
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error || new Error('IndexedDB transaction error'));
    t.onabort = () => reject(t.error || new Error('IndexedDB transaction aborted'));
  }));
}

export function saveArtwork(record) {
  const clean = normalizeArtworkRecord(record);
  if (!clean) return Promise.reject(new Error('Artwork record non valido'));
  return tx('readwrite', store => store.put(clean, KEY));
}

export function loadArtwork() {
  return tx('readonly', store => store.get(KEY)).then(normalizeArtworkRecord).catch(() => null);
}

export function clearArtwork() {
  return tx('readwrite', store => store.delete(KEY)).catch(() => undefined);
}
