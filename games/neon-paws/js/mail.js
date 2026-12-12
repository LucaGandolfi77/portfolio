/* Postcards from the Tinkers. Pure: when a card arrives and who it is from. No streaks, no deadlines: every friend with at least one heart
   sends one card, a new one comes about every twenty minutes of real time, and they wait in the mailbox for as long as you like. */
import { NPCS } from './dialogue.js';
import { heartsOf } from './purr.js';

export const GAP_MS = 20 * 60 * 1000, MAX_CATCHUP = 3;
export const CARD_IDS = Object.keys(NPCS);
export const cardKey = (id) => 'mail.' + id;
export const emptyBox = () => ({ last: 0, got: [], read: [] });

/** A box from storage, repaired: known ids only, no repeats, read ⊆ got. */
export function cleanBox(b) {
  const ok = (a) => [...new Set(Array.isArray(a) ? a : [])].filter((id) => CARD_IDS.includes(id));
  const got = ok(b && b.got), read = ok(b && b.read).filter((id) => got.includes(id));
  return { last: b && Number.isFinite(b.last) && b.last > 0 ? b.last : 0, got, read };
}
/** Friends who could write, the closest first (ties by id, so it is the same every time). */
export function writers(snap) {
  const fr = (snap && snap.friends) || {};
  return CARD_IDS.filter((id) => heartsOf(fr[id]) >= 1).sort((a, b) => (fr[b] || 0) - (fr[a] || 0) || (a < b ? -1 : 1));
}
/** Brings new cards in, if it is time. Returns { box, fresh: [ids] }; never mutates. */
export function deliver(box, snap, now = Date.now()) {
  const cur = cleanBox(box), pool = writers(snap).filter((id) => !cur.got.includes(id));
  const n = cur.last === 0 ? 1 : Math.min(MAX_CATCHUP, Math.floor((now - cur.last) / GAP_MS));
  const fresh = pool.slice(0, Math.max(0, n));
  if (!fresh.length) return { box: cur, fresh: [] };
  return { box: { last: now, got: [...cur.got, ...fresh], read: cur.read }, fresh };
}
export const unread = (box) => { const b = cleanBox(box); return b.got.filter((id) => !b.read.includes(id)); };
export const markAllRead = (box) => { const b = cleanBox(box); return { ...b, read: [...b.got] }; };
