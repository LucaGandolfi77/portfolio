/* Share your nook by link. Everything that makes your corner yours (the cat's name, coat and shape, the pieces of furniture, who visits,
   the fridge poem) is packed into the part of the web address after the "#", so there is no server and no account, and the link
   never leaves the browser unless you send it. A visitor's link is read with suspicion: only known furniture, known friends and known
   words are accepted, the name is cleaned, and the whole thing is size-limited. Pure: the screen is visitui.js. */
import { FURNITURE, SLOTS, sanitizeName } from './extras.js';
import { NPCS } from './dialogue.js';
import { normalizeLook } from './look.js';
import { WORDS, BREAK, MAX_WORDS, MAX_BREAKS } from './poetry.js';
import { HATS } from './extras.js';
import { cleanTheme } from './roomlook.js';

export const PREFIX = 'visit=', MAX_CODE = 1800, VERSION = 1;
const WORD_IDS = new Set(WORDS.map((w) => w.id));
const r2 = (v) => Math.round(v * 100) / 100;

/** base64url of UTF-8 text (btoa and atob exist in browsers and in Node 16+). */
export function pack(text) { const bin = Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(''); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function unpack(code) {
  const b64 = String(code).replace(/-/g, '+').replace(/_/g, '/'), bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
const cleanList = (list, ok, max) => { const out = []; for (const x of Array.isArray(list) ? list : []) if (typeof x === 'string' && ok(x) && !out.includes(x)) { out.push(x); if (out.length >= max) break; } return out; };
/** The fridge poem of a stranger: known words (all of them, whether or not you own them), the same limits as your own. */
export function cleanVisitorPoem(poem) {
  const out = []; let words = 0, breaks = 0;
  for (const id of Array.isArray(poem) ? poem : []) {
    if (id === BREAK) { if (!out.length || out[out.length - 1] === BREAK || breaks >= MAX_BREAKS) continue; out.push(BREAK); breaks++; }
    else if (typeof id === 'string' && WORD_IDS.has(id) && !out.includes(id)) { if (words >= MAX_WORDS) break; out.push(id); words++; }
  }
  while (out[out.length - 1] === BREAK) out.pop();
  return out;
}
/** What a visit needs, repaired: name, look, hat, nook (SLOTS entries, null = empty), visitors (friends, max three), poem. */
export function cleanVisit(v) {
  const o = v && typeof v === 'object' ? v : {};
  const slots = Array(SLOTS).fill(null); (Array.isArray(o.nook) ? o.nook : []).slice(0, SLOTS).forEach((f, i) => { if (typeof f === 'string' && FURNITURE[f] && !slots.includes(f)) slots[i] = f; });
  const look = normalizeLook(o.look);
  return { name: sanitizeName(o.name), look: { ...look, body: r2(look.body), fur: r2(look.fur) }, hat: typeof o.hat === 'string' && HATS[o.hat] ? o.hat : null, theme: cleanTheme(o.theme), nook: slots, visitors: cleanList(o.visitors, (id) => !!NPCS[id], 3), poem: cleanVisitorPoem(o.poem) };
}
/** The text after the "#": "visit=<code>". */
export function encodeVisit(visit) { return PREFIX + pack(JSON.stringify({ v: VERSION, ...cleanVisit(visit) })); }
/** A visit from a link's hash (with or without the leading "#"), or null when it is not one, is too big, or is broken. Never throws. */
export function decodeVisit(hash) {
  try {
    const h = String(hash || '').replace(/^#/, ''); if (!h.startsWith(PREFIX)) return null;
    const code = h.slice(PREFIX.length); if (!code || code.length > MAX_CODE || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
    const o = JSON.parse(unpack(code)); if (!o || typeof o !== 'object' || o.v !== VERSION) return null;
    return cleanVisit(o);
  } catch { return null; }
}
export const linkFor = (base, visit) => String(base).split('#')[0] + '#' + encodeVisit(visit);
/** A visit is worth showing if it is not an empty room: at least a piece of furniture or a poem. */
export const isWorth = (v) => !!v && (v.nook.some(Boolean) || v.poem.length > 0 || !!v.name);
