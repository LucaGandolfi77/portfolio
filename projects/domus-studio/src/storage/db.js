/**
 * Domus Studio — Local-first IndexedDB persistence layer.
 * Stores projects metadata, full architectural documents, and blueprint blobs.
 * Falls back gracefully to localStorage/memory when IndexedDB is unavailable.
 */

const DB_NAME = 'domus-studio-db';
const DB_VERSION = 1;
const LS_LAST_KEY = 'pf.domus-studio.lastProjectId';
const LS_FALLBACK_PREFIX = 'pf.domus-studio.proj.';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('documents')) {
          db.createObjectStore('documents', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('blobs')) {
          db.createObjectStore('blobs', { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function reqValue(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function getLastProjectId() {
  try {
    return localStorage.getItem(LS_LAST_KEY);
  } catch {
    return null;
  }
}

export function setLastProjectId(id) {
  try {
    localStorage.setItem(LS_LAST_KEY, id);
  } catch {
    /* ignore */
  }
}

export async function saveProject(project, thumbnailDataUrl = null) {
  const db = await openDB();
  const totalSqm = (project.levels || []).reduce(
    (sum, lvl) => sum + (lvl.rooms || []).reduce((rs, r) => rs + (Number(r.areaSqm) || 0), 0),
    0
  );
  const metaRecord = {
    id: project.id,
    name: project.meta?.name || 'Casa',
    updatedAt: project.meta?.updatedAt || new Date().toISOString(),
    createdAt: project.meta?.createdAt || new Date().toISOString(),
    levelsCount: (project.levels || []).length,
    totalSqm: Number(totalSqm.toFixed(1)),
    itemsCount: (project.levels || []).reduce((s, l) => s + (l.items?.length || 0), 0),
    thumbnail: thumbnailDataUrl
  };

  setLastProjectId(project.id);

  if (!db) {
    try {
      localStorage.setItem(LS_FALLBACK_PREFIX + project.id, JSON.stringify(project));
    } catch {
      /* ignore quota */
    }
    return metaRecord;
  }

  const tx = db.transaction(['projects', 'documents'], 'readwrite');
  // Preserve existing thumbnail if none provided on autosave
  if (!thumbnailDataUrl) {
    try {
      const prev = await reqValue(tx.objectStore('projects').get(project.id));
      if (prev?.thumbnail) metaRecord.thumbnail = prev.thumbnail;
    } catch {
      /* ignore */
    }
  }
  tx.objectStore('projects').put(metaRecord);
  tx.objectStore('documents').put({ id: project.id, data: project });
  await txDone(tx);
  return metaRecord;
}

export async function loadProject(id) {
  const db = await openDB();
  if (!db) {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_PREFIX + id);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  const tx = db.transaction(['documents'], 'readonly');
  const rec = await reqValue(tx.objectStore('documents').get(id));
  return rec ? rec.data : null;
}

export async function listProjects() {
  const db = await openDB();
  if (!db) {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LS_FALLBACK_PREFIX)) {
          const p = JSON.parse(localStorage.getItem(k));
          out.push({
            id: p.id,
            name: p.meta?.name || 'Casa',
            updatedAt: p.meta?.updatedAt || '',
            levelsCount: p.levels?.length || 1,
            totalSqm: 0,
            itemsCount: 0,
            thumbnail: null
          });
        }
      }
    } catch {
      /* ignore */
    }
    return out.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  }
  const tx = db.transaction(['projects'], 'readonly');
  const all = await reqValue(tx.objectStore('projects').getAll());
  return (all || []).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function deleteProject(id) {
  const db = await openDB();
  if (!db) {
    try {
      localStorage.removeItem(LS_FALLBACK_PREFIX + id);
    } catch {
      /* ignore */
    }
    return;
  }
  const tx = db.transaction(['projects', 'documents'], 'readwrite');
  tx.objectStore('projects').delete(id);
  tx.objectStore('documents').delete(id);
  await txDone(tx);
}

export async function saveBlob(id, dataUrl) {
  const db = await openDB();
  if (!db) return;
  const tx = db.transaction(['blobs'], 'readwrite');
  tx.objectStore('blobs').put({ id, dataUrl, savedAt: Date.now() });
  await txDone(tx);
}

export async function loadBlob(id) {
  const db = await openDB();
  if (!db) return null;
  const tx = db.transaction(['blobs'], 'readonly');
  const rec = await reqValue(tx.objectStore('blobs').get(id));
  return rec ? rec.dataUrl : null;
}

export function exportProjectJSON(project) {
  const payload = JSON.stringify(project, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (project.meta?.name || 'domus-project')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'domus-project';
  a.href = url;
  a.download = `${safeName}.casa.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
