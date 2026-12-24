/* Miraggio Hotel — codici stanza.
   0.2: "MH2." + base64url(JSON {n, d, i:[[id, c, r, dir], ...]})
   0.1: base64(JSON {n, d, f:[emoji, ...]}) — si aprono ancora: le emoji diventano mobili piazzati in automatico.
   Il risultato è solo dati validati: nome e descrizione sono testo semplice (mai HTML), id solo dal catalogo. */
import { FURNITURE, legacyFurnitureId } from '../content/items.js';
import { ROOMS, footprint } from '../content/rooms.js';
import { autoPlace } from './save.js';

const IDS = new Set(FURNITURE.map((f) => f.id));
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);
const MAX_ITEMS = 40;

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return (typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64'));
}
function b64decode(b64) {
  const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function encodeRoom(name, desc, items) {
  const data = { n: clean(name, 20), d: clean(desc, 50), i: items.filter((p) => IDS.has(p.id)).slice(0, MAX_ITEMS).map((p) => [p.id, p.c | 0, p.r | 0, p.dir ? 1 : 0]) };
  return 'MH2.' + b64encode(JSON.stringify(data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* Ritorna { name, desc, items, legacy } oppure null. */
export function decodeRoom(code) {
  if (typeof code !== 'string') return null;
  const raw = code.trim().replace(/\s+/g, '');
  if (!raw || raw.length > 6000) return null;
  let data;
  let legacy = false;
  try {
    if (raw.startsWith('MH2.')) {
      let b = raw.slice(4).replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      data = JSON.parse(b64decode(b));
    } else {
      data = JSON.parse(b64decode(raw));
      legacy = true;
    }
  } catch (e) { return null; }
  if (!data || typeof data !== 'object') return null;
  const size = ROOMS.camera.size;
  const items = [{ id: 'letto', c: 0, r: 0, dir: 0 }];
  if (legacy) {
    if (typeof data.n !== 'string' || !Array.isArray(data.f)) return null;
    for (const e of data.f.slice(0, MAX_ITEMS)) {
      const id = legacyFurnitureId(e);
      if (id && id !== 'letto') autoPlace(items, id, size);
    }
  } else {
    if (!Array.isArray(data.i)) return null;
    const busy = new Set(footprint(items[0]).map((t) => t.join(',')));
    for (const it of data.i.slice(0, MAX_ITEMS)) {
      if (!Array.isArray(it)) continue;
      const [id, c, r, dir] = it;
      if (!IDS.has(id) || id === 'letto') continue;
      const p = { id, c: c | 0, r: r | 0, dir: dir ? 1 : 0 };
      const tiles = footprint(p);
      if (!tiles.every(([x, y]) => x >= 0 && y >= 0 && x < size[0] && y < size[1] && !busy.has(x + ',' + y))) continue;
      tiles.forEach((t) => busy.add(t.join(',')));
      items.push(p);
    }
  }
  return { name: clean(data.n, 20) || 'Stanza senza nome', desc: clean(data.d, 50), items, legacy };
}
