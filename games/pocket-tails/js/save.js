/* Pocket Tails: persistence. localStorage first; a copy goes to IndexedDB too, because iOS can evict localStorage from sites that are
   not installed. On load the newer of the two wins. Everything is wrapped so a blocked or full storage never breaks the game. */
import { sanitize, newState } from './sim.js';

const KEY = 'pocket-tails:v1', DB = 'pocket-tails', STORE = 'kv';
let memory = null;               // last resort: the game still works for the session

function idb() {
  return new Promise((resolve) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}
async function idbGet() {
  const db = await idb(); if (!db) return null;
  return new Promise((resolve) => { try { const q = db.transaction(STORE).objectStore(STORE).get(KEY); q.onsuccess = () => resolve(q.result || null); q.onerror = () => resolve(null); } catch (e) { resolve(null); } });
}
async function idbPut(text) {
  const db = await idb(); if (!db) return false;
  return new Promise((resolve) => { try { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(text, KEY); tx.oncomplete = () => resolve(true); tx.onerror = () => resolve(false); } catch (e) { resolve(false); } });
}
function parse(text) { try { const o = JSON.parse(text); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }

export async function loadState(now = Date.now()) {
  let a = null, b = null;
  try { a = parse(localStorage.getItem(KEY)); } catch (e) { /* blocked */ }
  try { b = parse(await idbGet()); } catch (e) { /* blocked */ }
  const pick = a && b ? ((b.lastSeen || 0) > (a.lastSeen || 0) ? b : a) : (a || b);
  return { state: sanitize(pick, now), fresh: !pick };
}
let pending = null, lastText = '';
export function saveState(state) {
  state.lastSeen = Date.now();
  let text;
  try { text = JSON.stringify(state); } catch (e) { return false; }
  memory = text;
  if (text === lastText) return true;
  lastText = text;
  let ok = false;
  try { localStorage.setItem(KEY, text); ok = true; } catch (e) { /* full or private mode */ }
  idbPut(text);
  return ok;
}
/** Debounced save, flushed when the page is hidden (the only reliable moment on iOS). */
export function saveSoon(state, ms = 1500) { clearTimeout(pending); pending = setTimeout(() => saveState(state), ms); }
export function wipe() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } idbPut(''); memory = null; lastText = ''; return newState(); }
export const lastSaved = () => memory;
export async function persist() { try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { /* ignore */ } return false; }

/* ---- the photo diary: small JPEGs kept in the same IndexedDB store (never in localStorage, they are too big) ---- */
const PHOTO = 'photo:', MAX_PHOTOS = 24;
async function withStore(mode, fn) {
  const db = await idb(); if (!db) return null;
  return new Promise((resolve) => { try { const tx = db.transaction(STORE, mode), st = tx.objectStore(STORE); const r = fn(st); tx.oncomplete = () => resolve(r && 'result' in r ? r.result : true); tx.onerror = () => resolve(null); tx.onabort = () => resolve(null); } catch (e) { resolve(null); } });
}
export async function listPhotos() { const keys = (await withStore('readonly', (s) => s.getAllKeys())) || []; return keys.filter((k) => typeof k === 'string' && k.startsWith(PHOTO)).sort().reverse(); }
export async function getPhoto(key) { return (await withStore('readonly', (s) => s.get(key))) || null; }
export async function delPhoto(key) { return withStore('readwrite', (s) => s.delete(key)); }
export const PHOTO_LIMITS = { one: 1.5e6, total: 12e6 };      // characters of data URL: one photo, and the whole diary
export async function putPhoto(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/jpeg') || dataUrl.length > PHOTO_LIMITS.one) return false;
  const key = PHOTO + Date.now().toString().padStart(14, '0');
  try {
    await withStore('readwrite', (s) => s.put(dataUrl, key));
    const all = await listPhotos(); let total = 0;                                   // newest first: keep 24 photos and at most ~12 MB
    for (let i = 0; i < all.length; i++) {
      const url = i < MAX_PHOTOS ? await getPhoto(all[i]) : null; total += url ? url.length : 0;
      if (!url || (total > PHOTO_LIMITS.total && all[i] !== key)) await delPhoto(all[i]);
    }
  } catch (e) { console.warn('photo not saved', e); return false; }                 // storage full or private mode
  return key;
}
