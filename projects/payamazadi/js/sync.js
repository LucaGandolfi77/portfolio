/* Payamazadi — pure helpers for store-and-forward sync and message merging */

import { HISTORY_LIMIT, SYNC_LIMIT } from './config.js';

export function mergeMessageLists(local, remote, limit = HISTORY_LIMIT) {
  const byId = new Map();
  for (const item of Array.isArray(local) ? local : []) {
    if (item && item.id) byId.set(item.id, item);
  }
  for (const item of Array.isArray(remote) ? remote : []) {
    if (!item || !item.id) continue;
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
    } else if (existing.status === 'queued' && item.status === 'delivered') {
      byId.set(item.id, { ...existing, ...item, status: 'delivered' });
    }
  }
  const list = [...byId.values()].sort((a, b) => {
    const dt = (Number(a.ts) || 0) - (Number(b.ts) || 0);
    return dt !== 0 ? dt : String(a.id).localeCompare(String(b.id));
  });
  return list.length > limit ? list.slice(list.length - limit) : list;
}

/* IDs that the local store has and the remote peer is missing. */
export function computeMissingIds(localIds, remoteIds, limit = SYNC_LIMIT) {
  const remote = new Set(Array.isArray(remoteIds) ? remoteIds : []);
  const out = [];
  for (const id of Array.isArray(localIds) ? localIds : []) {
    if (typeof id === 'string' && !remote.has(id)) out.push(id);
  }
  return out.length > limit ? out.slice(out.length - limit) : out;
}

export function pickMessagesById(messages, ids) {
  const wanted = new Set(Array.isArray(ids) ? ids : []);
  return (Array.isArray(messages) ? messages : []).filter(message => wanted.has(message.id));
}

export function countUnread(messages, ownId, lastReadTs = 0) {
  let count = 0;
  for (const message of Array.isArray(messages) ? messages : []) {
    if (message.from !== ownId && (Number(message.ts) || 0) > lastReadTs && !message.read) count += 1;
  }
  return count;
}

export function sortMessages(messages) {
  return [...(Array.isArray(messages) ? messages : [])].sort((a, b) => {
    const dt = (Number(a.ts) || 0) - (Number(b.ts) || 0);
    return dt !== 0 ? dt : String(a.id).localeCompare(String(b.id));
  });
}
