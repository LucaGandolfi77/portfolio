// Virtual file system on top of IndexedDB. Keeps all metadata in memory (it is
// small) and writes through to IndexedDB. Every write that touches metadata and
// contents together happens in ONE transaction, so an interrupted import or a
// full disk can never leave a file entry without its bytes.

import { tx, reqP, getAll, get as dbGet, put as dbPut } from './db.js';
import { uniqueName, validateName, kindOf, isTextKind, mimeFor } from './names.js';

export const ROOT = 'root';
const nodes = new Map();
const kids = new Map(); // parent id -> Set(child id)
const listeners = new Set();

const err = (code, extra) => Object.assign(new Error(code), { code, ...extra });

export function newId() {
  const r = crypto.getRandomValues(new Uint32Array(2));
  return Date.now().toString(36) + r[0].toString(36) + r[1].toString(36).slice(0, 4);
}

function index(n) {
  nodes.set(n.id, n);
  if (!kids.has(n.parent)) kids.set(n.parent, new Set());
  kids.get(n.parent).add(n.id);
}
function unindex(n) {
  nodes.delete(n.id);
  kids.get(n.parent)?.delete(n.id);
}
function reindex(n, oldParent) {
  if (oldParent !== n.parent) {
    kids.get(oldParent)?.delete(n.id);
    if (!kids.has(n.parent)) kids.set(n.parent, new Set());
    kids.get(n.parent).add(n.id);
  }
  nodes.set(n.id, n);
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(what) { for (const fn of listeners) { try { fn(what); } catch (e) { console.warn(e); } } }

export async function init() {
  nodes.clear();
  kids.clear();
  const all = await getAll('nodes');
  for (const n of all) index(n);
  // Repair: an entry whose parent vanished goes back to Home instead of disappearing.
  for (const n of all) {
    if (n.parent !== ROOT && !nodes.has(n.parent)) {
      const old = n.parent;
      n.parent = ROOT;
      reindex(n, old);
      await dbPut('nodes', n);
    }
  }
  return nodes.size;
}

export function get(id) { return id === ROOT ? null : nodes.get(id) || null; }
export function allNodes() { return [...nodes.values()]; }

export function children(parent = ROOT, { trashed = false } = {}) {
  const set = kids.get(parent);
  if (!set) return [];
  const out = [];
  for (const id of set) {
    const n = nodes.get(id);
    if (n && (trashed || !n.trashedAt)) out.push(n);
  }
  return out;
}

/** Ancestors from Home down to the node (node included). */
export function pathOf(id) {
  const out = [];
  let n = get(id);
  let guard = 0;
  while (n && guard++ < 512) { out.unshift(n); n = get(n.parent); }
  return out;
}
export function pathString(id) { return pathOf(id).map((n) => n.name).join('/'); }

/** True if the node or one of its ancestors is in the trash. */
export function inTrash(id) {
  let n = get(id);
  let guard = 0;
  while (n && guard++ < 512) { if (n.trashedAt) return true; n = get(n.parent); }
  return false;
}

function takenNames(parent, exceptId) {
  const s = new Set();
  for (const c of children(parent)) if (c.id !== exceptId) s.add(c.name.toLowerCase());
  return s;
}

export function nameTaken(parent, name, exceptId) {
  return takenNames(parent, exceptId).has(name.toLowerCase());
}

function descendants(id) {
  const out = [];
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop();
    for (const c of kids.get(cur) || []) { out.push(nodes.get(c)); stack.push(c); }
  }
  return out.filter(Boolean);
}

export function isAncestor(maybeAncestor, id) {
  let n = get(id);
  let guard = 0;
  while (n && guard++ < 512) { if (n.parent === maybeAncestor) return true; n = get(n.parent); }
  return false;
}

function assertParent(parent) {
  if (parent !== ROOT) {
    const p = get(parent);
    if (!p || p.kind !== 'dir') throw err('no-parent');
  }
}

export async function createFolder(parent, name, { unique = false, mtime } = {}) {
  const bad = validateName(name);
  if (bad) throw err(bad);
  assertParent(parent);
  let finalName = name;
  if (nameTaken(parent, name)) {
    if (!unique) throw err('exists', { name });
    finalName = uniqueName(name, takenNames(parent));
  }
  const now = Date.now();
  const n = { id: newId(), parent, name: finalName, kind: 'dir', size: 0, mtime: mtime || now, ctime: now, fav: false, trashedAt: null };
  await tx('nodes', 'readwrite', (s) => { s.nodes.put(n); });
  index(n);
  emit({ type: 'create', ids: [n.id] });
  return n;
}

/** Finds a child folder by name or creates it (used by folder imports). */
export async function ensureFolder(parent, name) {
  const hit = children(parent).find((c) => c.kind === 'dir' && c.name.toLowerCase() === name.toLowerCase());
  return hit || createFolder(parent, name, { unique: true });
}

/**
 * Stores a file. Collision policy: 'unique' (keep both, default), 'replace'
 * (overwrite contents of the existing file), 'fail'.
 */
/**
 * Reads a Blob's bytes into memory. A File picked from disk (or OPFS) would
 * otherwise be stored by Chromium as a link to the original, which breaks once
 * the original moves or is deleted.
 */
export async function ownBytes(blob) {
  try { return await blob.arrayBuffer(); } catch (e) { throw err('read', { cause: e && e.name }); }
}

/**
 * Stores a node and its bytes in one transaction. The bytes go in as an
 * in-memory Blob (a real copy, with no size cap); browsers that refuse Blobs in
 * IndexedDB, such as WebKit private sessions, get the plain ArrayBuffer.
 */
async function putContent(node, bytes) {
  const write = (value) => tx(['nodes', 'blobs'], 'readwrite', (s) => { s.blobs.put(value, node.id); s.nodes.put(node); });
  try {
    await write(new Blob([bytes], { type: node.type || '' }));
  } catch (e) {
    if (e && e.code === 'quota') throw e;
    await write(bytes);
  }
}

export async function writeFile(parent, name, blob, { mtime, onCollision = 'unique', type, silent = false } = {}) {
  const bad = validateName(name);
  if (bad) throw err(bad);
  assertParent(parent);
  const bytes = await ownBytes(blob);
  const now = Date.now();
  const existing = children(parent).find((c) => c.name.toLowerCase() === name.toLowerCase());
  let n;
  if (existing && onCollision === 'replace' && existing.kind === 'file') {
    n = { ...existing, size: blob.size, mtime: mtime || now, type: type || blob.type || existing.type };
  } else {
    if (existing && onCollision === 'fail') throw err('exists', { name });
    const finalName = existing ? uniqueName(name, takenNames(parent)) : name;
    n = { id: newId(), parent, name: finalName, kind: 'file', size: blob.size, type: type || blob.type || mimeFor(finalName),
      mtime: mtime || now, ctime: now, fav: false, trashedAt: null };
  }
  await putContent(n, bytes);
  if (existing && n.id === existing.id) reindex(n, existing.parent); else index(n);
  if (!silent) emit({ type: 'create', ids: [n.id] });
  return n;
}

export async function saveContent(id, blob) {
  const n = get(id);
  if (!n || n.kind !== 'file') throw err('missing');
  const bytes = await ownBytes(blob);
  const upd = { ...n, size: blob.size, mtime: Date.now() };
  await putContent(upd, bytes);
  reindex(upd, n.parent);
  emit({ type: 'update', ids: [id] });
  return upd;
}

export async function readBlob(id) {
  const b = await dbGet('blobs', id);
  if (!b) throw err('no-content');
  if (b instanceof Blob) return b;
  return new Blob([b], { type: get(id)?.type || '' });
}

export async function rename(id, newName) {
  const n = get(id);
  if (!n) throw err('missing');
  const name = String(newName).trim();
  const bad = validateName(name);
  if (bad) throw err(bad);
  if (name === n.name) return n;
  if (nameTaken(n.parent, name, id)) throw err('exists', { name });
  const upd = { ...n, name, mtime: Date.now() };
  if (n.kind === 'file' && kindOf(name) !== kindOf(n.name)) upd.type = mimeFor(name);
  await tx('nodes', 'readwrite', (s) => { s.nodes.put(upd); });
  reindex(upd, n.parent);
  emit({ type: 'update', ids: [id] });
  return upd;
}

/** Moves nodes; name clashes in the destination keep both. */
export async function move(ids, dest) {
  assertParent(dest);
  const ups = [];
  const taken = takenNames(dest);
  for (const id of ids) {
    const n = get(id);
    if (!n) continue;
    if (id === dest || isAncestor(id, dest)) throw err('into-self');
    if (n.parent === dest) continue;
    const name = uniqueName(n.name, taken);
    taken.add(name.toLowerCase());
    ups.push({ ...n, parent: dest, name });
  }
  if (!ups.length) return [];
  await tx('nodes', 'readwrite', (s) => { for (const u of ups) s.nodes.put(u); });
  for (const u of ups) reindex(u, nodes.get(u.id).parent);
  emit({ type: 'move', ids: ups.map((u) => u.id) });
  return ups;
}

/** Deep copy. Contents are copied one file per transaction to keep memory low. */
export async function copy(ids, dest, { onProgress } = {}) {
  assertParent(dest);
  const created = [];
  const taken = takenNames(dest);
  for (const id of ids) {
    const src = get(id);
    if (!src) continue;
    if (src.kind === 'dir' && (id === dest || isAncestor(id, dest))) throw err('into-self');
    const name = uniqueName(src.name, taken);
    taken.add(name.toLowerCase());
    const top = await copyNode(src, dest, name, onProgress);
    created.push(top);
  }
  emit({ type: 'create', ids: created.map((n) => n.id) });
  return created;
}

async function copyNode(src, parent, name, onProgress) {
  const now = Date.now();
  if (src.kind === 'file') {
    const bytes = await ownBytes(await readBlob(src.id));
    const n = { ...src, id: newId(), parent, name, ctime: now, fav: false, trashedAt: null };
    await putContent(n, bytes);
    index(n);
    onProgress?.(n);
    return n;
  }
  const n = { ...src, id: newId(), parent, name, ctime: now, fav: false, trashedAt: null };
  await tx('nodes', 'readwrite', (s) => { s.nodes.put(n); });
  index(n);
  for (const c of children(src.id)) await copyNode(c, n.id, c.name, onProgress);
  return n;
}

export async function duplicate(id) {
  const n = get(id);
  if (!n) throw err('missing');
  const [copyNode0] = await copy([id], n.parent);
  return copyNode0;
}

export async function trash(ids) {
  const now = Date.now();
  const ups = ids.map(get).filter((n) => n && !n.trashedAt).map((n) => ({ ...n, trashedAt: now }));
  if (!ups.length) return [];
  await tx('nodes', 'readwrite', (s) => { for (const u of ups) s.nodes.put(u); });
  for (const u of ups) reindex(u, u.parent);
  emit({ type: 'trash', ids: ups.map((u) => u.id) });
  return ups;
}

/** Items shown in the Trash: trashed nodes whose ancestors are not trashed. */
export function trashed() {
  const out = [];
  for (const n of nodes.values()) {
    if (!n.trashedAt) continue;
    let p = get(n.parent), hidden = false, guard = 0;
    while (p && guard++ < 512) { if (p.trashedAt) { hidden = true; break; } p = get(p.parent); }
    if (!hidden) out.push(n);
  }
  return out;
}

export async function restore(ids) {
  const ups = [];
  for (const id of ids) {
    const n = get(id);
    if (!n || !n.trashedAt) continue;
    let parent = n.parent;
    if (parent !== ROOT && (!get(parent) || inTrash(parent))) parent = ROOT;
    const taken = takenNames(parent);
    for (const u of ups) if (u.parent === parent) taken.add(u.name.toLowerCase());
    const name = uniqueName(n.name, taken);
    ups.push({ ...n, parent, name, trashedAt: null });
  }
  if (!ups.length) return [];
  await tx('nodes', 'readwrite', (s) => { for (const u of ups) s.nodes.put(u); });
  for (const u of ups) reindex(u, nodes.get(u.id).parent);
  emit({ type: 'restore', ids: ups.map((u) => u.id) });
  return ups;
}

/** Permanently deletes nodes and their subtree (contents included). */
export async function purge(ids) {
  const all = [];
  for (const id of ids) { const n = get(id); if (n) all.push(n, ...descendants(id)); }
  if (!all.length) return 0;
  await tx(['nodes', 'blobs'], 'readwrite', (s) => {
    for (const n of all) { s.nodes.delete(n.id); if (n.kind === 'file') s.blobs.delete(n.id); }
  });
  for (const n of all) unindex(n);
  emit({ type: 'purge', ids: all.map((n) => n.id) });
  return all.length;
}

export async function emptyTrash() { return purge(trashed().map((n) => n.id)); }

export async function setFav(ids, fav) {
  const ups = ids.map(get).filter(Boolean).map((n) => ({ ...n, fav: !!fav }));
  await tx('nodes', 'readwrite', (s) => { for (const u of ups) s.nodes.put(u); });
  for (const u of ups) reindex(u, u.parent);
  emit({ type: 'update', ids: ups.map((u) => u.id) });
}

export function favourites() {
  return [...nodes.values()].filter((n) => n.fav && !inTrash(n.id));
}

export function usage() {
  let bytes = 0, files = 0, folders = 0, trashBytes = 0;
  for (const n of nodes.values()) {
    if (n.kind === 'dir') { folders++; continue; }
    files++;
    bytes += n.size || 0;
    if (inTrash(n.id)) trashBytes += n.size || 0;
  }
  return { bytes, files, folders, trashBytes };
}

export function folderSize(id) {
  let bytes = 0, count = 0;
  for (const d of descendants(id)) { if (d.trashedAt) continue; if (d.kind === 'file') { bytes += d.size || 0; } count++; }
  return { bytes, count };
}

/** Flattens a selection into files with relative paths (for zip export). */
export function flatten(ids) {
  const out = [];
  const walk = (n, prefix) => {
    const p = prefix ? `${prefix}/${n.name}` : n.name;
    if (n.kind === 'file') out.push({ path: p, node: n });
    else {
      const ch = children(n.id);
      if (!ch.length) out.push({ path: p, node: n, dir: true });
      for (const c of ch) walk(c, p);
    }
  };
  for (const id of ids) { const n = get(id); if (n) walk(n, ''); }
  return out;
}

/* ---------------- search ---------------- */

const CONTENT_LIMIT = 2 * 1024 * 1024;
/**
 * Searches names (instant) and, if `content`, text contents. Calls onHit for
 * each match: { node, where: 'name'|'content', snippet }. Abort via signal.
 */
export async function search(query, { content = true, signal, onHit, limit = 300 } = {}) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits = [];
  const seen = new Set();
  for (const n of nodes.values()) {
    if (hits.length >= limit) break;
    if (inTrash(n.id)) continue;
    if (n.name.toLowerCase().includes(q)) {
      const h = { node: n, where: 'name' };
      hits.push(h); seen.add(n.id); onHit?.(h);
    }
  }
  if (!content) return hits;
  for (const n of nodes.values()) {
    if (signal?.aborted || hits.length >= limit) break;
    if (n.kind !== 'file' || seen.has(n.id) || inTrash(n.id)) continue;
    if (!isTextKind(kindOf(n.name)) || n.size > CONTENT_LIMIT) continue;
    let text;
    try { text = await (await readBlob(n.id)).text(); } catch { continue; }
    if (signal?.aborted) break;
    const i = text.toLowerCase().indexOf(q);
    if (i >= 0) {
      const start = Math.max(0, i - 40);
      // Collapse whitespace piece by piece so the match offset stays exact.
      const ws = (x) => x.replace(/\s+/g, ' ');
      const pre = (start ? '…' : '') + ws(text.slice(start, i));
      const mid = ws(text.slice(i, i + q.length));
      const snippet = pre + mid + ws(text.slice(i + q.length, i + q.length + 60));
      const h = { node: n, where: 'content', snippet, at: pre.length, len: mid.length };
      hits.push(h); onHit?.(h);
    }
  }
  return hits;
}

/* ---------------- meta: recents, misc ---------------- */

export async function metaGet(key, fallback = null) {
  try { const v = await dbGet('meta', key); return v === undefined ? fallback : v; } catch { return fallback; }
}
export async function metaSet(key, value) { return dbPut('meta', value, key); }

export async function touchRecent(id) {
  const list = (await metaGet('recents', [])).filter((r) => r.id !== id);
  list.unshift({ id, at: Date.now() });
  await metaSet('recents', list.slice(0, 40));
}
export async function recents() {
  const list = await metaGet('recents', []);
  return list.map((r) => ({ node: get(r.id), at: r.at })).filter((r) => r.node && r.node.kind === 'file' && !inTrash(r.node.id));
}
