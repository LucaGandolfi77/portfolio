/* Letters to the Tinkers. You pick a friend, a thing to tell them and a tone; the letter is put together for you, and a few real minutes
   later their reply turns up in the mailbox. At most three letters travel at once; nobody is ever upset if you do not write. Pure. */
import { writers } from './mail.js';
import { NPCS } from './dialogue.js';

export const TOPICS = ['flower', 'dream', 'rain', 'song'], TONES = ['warm', 'silly', 'shy'];
export const MAX_OUT = 3, MAX_INBOX = 30, REPLY_MS = 6 * 60 * 1000, REPLY_SPREAD_MS = 6 * 60 * 1000, WORDS_AT = 3, PS_COUNT = 5;
export const emptyLetters = () => ({ out: [], inbox: [], total: 0 });
const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0), ids = Object.keys(NPCS);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const okPiece = (o, key) => o && typeof o === 'object' && ids.includes(o[key]) && TOPICS.includes(o.topic) && TONES.includes(o.tone);
/** The letters from storage, repaired: known friends, topics and tones, sane times, no more than the limits. */
export function cleanLetters(l) {
  const out = [], seen = new Set(); for (const o of Array.isArray(l && l.out) ? l.out : []) if (okPiece(o, 'to') && !seen.has(o.to) && out.length < MAX_OUT) { seen.add(o.to); out.push({ to: o.to, topic: o.topic, tone: o.tone, sent: num(o.sent), due: num(o.due) }); }
  const inbox = (Array.isArray(l && l.inbox) ? l.inbox : []).filter((o) => okPiece(o, 'from')).map((o) => ({ from: o.from, topic: o.topic, tone: o.tone, at: num(o.at), read: !!o.read })).slice(-MAX_INBOX);
  return { out, inbox, total: Math.min(9999, Math.floor(num(l && l.total))) };
}
export const psIndex = (friend) => hash(friend) % PS_COUNT;
export const pendingTo = (l, id) => cleanLetters(l).out.some((o) => o.to === id);
/** Who you may write to right now: friends with a heart who have no letter on the way, and room for another letter. */
export function recipients(l, snap) { const c = cleanLetters(l); return c.out.length >= MAX_OUT ? [] : writers(snap).filter((id) => !c.out.some((o) => o.to === id)); }
export function send(l, snap, to, topic, tone, now = Date.now()) {
  const c = cleanLetters(l); if (!recipients(c, snap).includes(to) || !TOPICS.includes(topic) || !TONES.includes(tone)) return { letters: c, ok: false };
  c.out.push({ to, topic, tone, sent: now, due: now + REPLY_MS + (hash(to + topic) % REPLY_SPREAD_MS) }); return { letters: c, ok: true };
}
/** Replies that are due move to the inbox. { letters, fresh: [from ids] }. */
export function collect(l, now = Date.now()) {
  const c = cleanLetters(l), due = c.out.filter((o) => o.due <= now); if (!due.length) return { letters: c, fresh: [] };
  c.out = c.out.filter((o) => o.due > now); for (const o of due) c.inbox.push({ from: o.to, topic: o.topic, tone: o.tone, at: o.due, read: false }); c.inbox = c.inbox.slice(-MAX_INBOX);
  return { letters: c, fresh: due.map((o) => o.to) };
}
export const unreadReplies = (l) => cleanLetters(l).inbox.filter((r) => !r.read).length;
export function markRepliesRead(l) { const c = cleanLetters(l), n = c.inbox.filter((r) => !r.read).length; c.inbox = c.inbox.map((r) => ({ ...r, read: true })); c.total += n; return c; }
export const keyFor = { greet: (tone) => 'letter.greet.' + tone, topic: (t) => 'letter.topic.' + t, close: (tone) => 'letter.close.' + tone, reply: (topic, tone) => `letter.reply.${topic}.${tone}`, ps: (friend) => 'letter.ps.' + psIndex(friend) };
