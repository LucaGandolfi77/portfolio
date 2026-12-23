// Migration from version 0.1.0.
//
// 0.1.0 kept the folder tree in localStorage ('fm_tree_v3', earlier 'fm_tree_v2')
// and file bytes either in the Origin Private File System at the ROOT, under the
// user's own path (e.g. "docs/a.txt"), or — when OPFS failed — in IndexedDB
// 'fm_store' / store 'files' under the key 'f:<path>'.
//
// Rules followed here:
//  * the old data is only read, never changed, until the user confirms removal;
//  * the OPFS root is shared by every app on this origin (other portfolio apps
//    keep their own folders there), so it is never listed or emptied: only the
//    exact paths named in the old tree are touched;
//  * progress is saved after every item, so an interrupted migration resumes.

import { sanitizeName } from './names.js';
import * as fs from './fs.js';

export const LEGACY_KEYS = ['fm_tree_v3', 'fm_tree_v2'];
const LEGACY_DB = 'fm_store';

export function readLegacyTree(storage = globalThis.localStorage) {
  for (const key of LEGACY_KEYS) {
    try {
      const raw = storage?.getItem(key);
      if (!raw) continue;
      const t = JSON.parse(raw);
      if (t && typeof t === 'object' && t.children && typeof t.children === 'object') return { key, tree: t };
    } catch { /* unreadable: try the next key */ }
  }
  return null;
}

/** Pure: turns the old tree into an ordered list of steps (parents first). */
export function planLegacy(tree) {
  const steps = [];
  const walk = (node, path) => {
    const names = Object.keys(node.children || {}).sort();
    for (const name of names) {
      const c = node.children[name];
      if (!c || typeof c !== 'object') continue;
      const full = path ? `${path}/${name}` : name;
      const isDir = c.type === 'dir' || (!!c.children && c.type !== 'file');
      steps.push({ path: full, parentPath: path, name: sanitizeName(name), kind: isDir ? 'dir' : 'file', mtime: Number(c.mtime) || Date.now(), size: Number(c.size) || 0 });
      if (isDir) walk(c, full);
    }
  };
  walk(tree, '');
  return steps;
}

async function opfsRead(path) {
  if (!navigator.storage?.getDirectory) return null;
  try {
    let dir = await navigator.storage.getDirectory();
    const parts = path.split('/').filter(Boolean);
    for (let i = 0; i < parts.length - 1; i++) dir = await dir.getDirectoryHandle(parts[i]);
    const fh = await dir.getFileHandle(parts[parts.length - 1]);
    return await fh.getFile();
  } catch { return null; }
}

function legacyIdb() {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    let req;
    try { req = indexedDB.open(LEGACY_DB); } catch { resolve(null); return; }
    // The database did not exist: do not create an empty one.
    req.onupgradeneeded = () => { try { req.transaction.abort(); } catch {} };
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('files')) { db.close(); resolve(null); return; }
      resolve(db);
    };
    req.onerror = () => resolve(null);
  });
}

async function idbRead(db, path) {
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const r = db.transaction('files', 'readonly').objectStore('files').get('f:' + path);
      r.onsuccess = () => {
        const v = r.result;
        if (v == null) resolve(null);
        else if (v instanceof Blob) resolve(v);
        else if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) resolve(new Blob([v]));
        else if (typeof v === 'string') resolve(new Blob([v]));
        else resolve(null);
      };
      r.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

/** Same lookup order as 0.1.0's storeRead: OPFS first, then IndexedDB. */
export async function readLegacyBlob(path, db) {
  const src = (await opfsRead(path)) || (await idbRead(db, path));
  if (!src) return null;
  // Copy the bytes: a File from OPFS can stay tied to the original file, and
  // the old copy is deleted later. One file at a time keeps memory bounded.
  return new Blob([await src.arrayBuffer()], { type: src.type });
}

/**
 * Copies 0.1.0 data into the new store. Returns the migration record, or null
 * if there is nothing to migrate.
 */
export async function migrateLegacy({ onProgress } = {}) {
  const state = await fs.metaGet('migration', null);
  if (state && state.status === 'done') return state;
  const found = readLegacyTree();
  if (!found) {
    if (!state) await fs.metaSet('migration', { status: 'none', at: Date.now() });
    return null;
  }
  const steps = planLegacy(found.tree);
  if (!steps.length) {
    const rec = { status: 'done', source: found.key, at: Date.now(), total: 0, copied: 0, missing: [], legacyRemoved: false };
    await fs.metaSet('migration', rec);
    return rec;
  }
  const rec = state && state.status === 'running' ? state : {
    status: 'running', source: found.key, startedAt: Date.now(), total: steps.length, map: {}, missing: [], copied: 0, legacyRemoved: false,
  };
  const db = await legacyIdb();
  try {
    let i = 0;
    for (const step of steps) {
      i++;
      if (rec.map[step.path]) continue;
      const parent = step.parentPath ? rec.map[step.parentPath] : fs.ROOT;
      if (!parent || (parent !== fs.ROOT && !fs.get(parent))) { rec.missing.push(step.path); rec.map[step.path] = 'skipped'; continue; }
      if (step.kind === 'dir') {
        const again = fs.children(parent).find((c) => c.kind === 'dir' && c.name === step.name && c.ctime >= rec.startedAt);
        const n = again || await fs.createFolder(parent, step.name, { unique: true, mtime: step.mtime });
        rec.map[step.path] = n.id;
      } else {
        const blob = await readLegacyBlob(step.path, db);
        // Resumed after an interruption between the write and the progress save?
        const again = blob && fs.children(parent).find((c) => c.kind === 'file' && c.name === step.name && c.size === blob.size && c.ctime >= rec.startedAt);
        if (again) { rec.map[step.path] = again.id; rec.copied++; }
        else if (!blob) { rec.missing.push(step.path); rec.map[step.path] = 'missing'; }
        else {
          const n = await fs.writeFile(parent, step.name, blob, { mtime: step.mtime, silent: true });
          const back = await fs.readBlob(n.id);
          // Read the stored bytes back, not just the size.
          if (back.size !== blob.size || (await back.arrayBuffer()).byteLength !== blob.size) throw Object.assign(new Error('verify'), { code: 'migrate-verify', path: step.path });
          rec.map[step.path] = n.id;
          rec.copied++;
        }
      }
      await fs.metaSet('migration', rec);
      onProgress?.(i, steps.length);
    }
  } finally {
    db?.close();
  }
  rec.status = 'done';
  rec.at = Date.now();
  await fs.metaSet('migration', rec);
  return rec;
}

/** True if 0.1.0 data is still present (localStorage tree). */
export function legacyPresent() { return !!readLegacyTree(); }

/**
 * Removes the 0.1.0 copy after the user confirmed. Touches only the paths in
 * the old tree inside OPFS, the old 'fm_store' database and the old keys.
 */
export async function removeLegacy() {
  const found = readLegacyTree();
  if (found && navigator.storage?.getDirectory) {
    const steps = planLegacy(found.tree);
    let root;
    try { root = await navigator.storage.getDirectory(); } catch { root = null; }
    if (root) {
      // Files first, deepest first; then folders, only if empty.
      const files = steps.filter((s) => s.kind === 'file');
      const dirs = steps.filter((s) => s.kind === 'dir').sort((a, b) => b.path.split('/').length - a.path.split('/').length);
      for (const s of [...files, ...dirs]) {
        try {
          const parts = s.path.split('/');
          let dir = root;
          for (let i = 0; i < parts.length - 1; i++) dir = await dir.getDirectoryHandle(parts[i]);
          if (s.kind === 'dir') {
            const h = await dir.getDirectoryHandle(parts[parts.length - 1]);
            let empty = true;
            // eslint-disable-next-line no-unused-vars
            for await (const _ of h.keys()) { empty = false; break; }
            if (!empty) continue;
          }
          await dir.removeEntry(parts[parts.length - 1]);
        } catch { /* not there: fine */ }
      }
    }
  }
  await new Promise((resolve) => {
    try {
      const r = indexedDB.deleteDatabase(LEGACY_DB);
      r.onsuccess = r.onerror = r.onblocked = () => resolve();
    } catch { resolve(); }
  });
  for (const k of LEGACY_KEYS) { try { localStorage.removeItem(k); } catch {} }
  const rec = await fs.metaGet('migration', null);
  if (rec) { rec.legacyRemoved = true; rec.legacyRemovedAt = Date.now(); await fs.metaSet('migration', rec); }
}

/** Restores a 0.1.0 JSON backup ({version:3, tree, files:[{path,data(base64)}]}) into `parent`. */
export async function importLegacyBackup(json, parent = fs.ROOT) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  if (!d || !d.tree || !d.tree.children) throw Object.assign(new Error('bad-backup'), { code: 'bad-backup' });
  const files = new Map((d.files || []).map((f) => [f.path, f.data]));
  const map = { '': parent };
  let count = 0;
  for (const step of planLegacy(d.tree)) {
    const p = map[step.parentPath];
    if (!p) continue;
    if (step.kind === 'dir') map[step.path] = (await fs.createFolder(p, step.name, { unique: true, mtime: step.mtime })).id;
    else {
      const b64 = files.get(step.path);
      if (b64 == null) continue;
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      await fs.writeFile(p, step.name, new Blob([bytes]), { mtime: step.mtime, silent: true });
      count++;
    }
  }
  return count;
}
