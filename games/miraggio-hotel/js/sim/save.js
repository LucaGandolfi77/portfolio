/* Miraggio Hotel — salvataggio e migrazione.
   Chiavi (tutte con prefisso miraggio_: il Miraggio Pass le ignora di proposito):
     miraggio_save_v1       salvataggio 0.1.0: NON viene mai modificato né cancellato (resta come backup)
     miraggio_save_v2       salvataggio 0.2.x
     miraggio_save_v2_prev  copia dell'ultimo salvataggio valido letto all'avvio (per recuperare da una scrittura rotta)
*/
import { freshState, normalize, SAVE_VERSION } from './state.js';
import { CHAPTERS } from '../content/chapters.js';
import { WISHES } from '../content/wishes.js';
import { GUEST_ORDER } from '../content/guests.js';
import { HAIRS, ACCS, FURNITURE, legacyFurnitureId } from '../content/items.js';
import { ROOMS, footprint } from '../content/rooms.js';

export const KEY_V1 = 'miraggio_save_v1';
export const KEY_V2 = 'miraggio_save_v2';
export const KEY_PREV = 'miraggio_save_v2_prev';

const HEX = /^#[0-9a-f]{6}$/i;
const cleanText = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);
const hex = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);

/* Cuori da punti di affinità 0.1.0 (campo friends[id].x). */
export function heartsFromV1(x) {
  const n = Number(x) || 0;
  return n >= 40 ? 5 : n >= 26 ? 4 : n >= 16 ? 3 : n >= 8 ? 2 : n >= 3 ? 1 : 0;
}

export function migrateV1(v1, now = Date.now()) {
  const s = freshState(now);
  const notes = { refund: 0, droppedRooms: [], furniture: 0 };
  if (!v1 || typeof v1 !== 'object') return normalize(s, now);
  s.nick = cleanText(v1.nick, 16);
  const o = v1.outfit || {};
  const hairIds = HAIRS.map((h) => h.id);
  const accIds = ACCS.map((a) => a.id);
  s.look = {
    skin: hex(o.skin, s.look.skin), hair: hex(o.hairColor, s.look.hair),
    hairStyle: hairIds.includes(o.hairStyle) ? o.hairStyle : 'short',
    top: hex(o.top, s.look.top), pants: hex(o.pants, s.look.pants),
    acc: accIds.includes(o.acc) ? o.acc : 'none'
  };
  s.coins = Math.max(0, Math.floor(Number(v1.coins) || 0));
  s.earned = Math.max(0, Math.floor(Number(v1.earned) || 0));
  const ownedStyles = Array.isArray(v1.ownedStyles) ? v1.ownedStyles : [];
  s.owned.hair = ['short', ...ownedStyles.filter((h) => hairIds.includes(h) && h !== 'short')];
  if (ownedStyles.includes('bald')) notes.refund += 12;
  const ownedAcc = Array.isArray(v1.ownedAcc) ? v1.ownedAcc : [];
  s.owned.acc = ['none', ...ownedAcc.filter((a) => accIds.includes(a) && a !== 'none')];
  if (!s.owned.hair.includes(s.look.hairStyle)) s.owned.hair.push(s.look.hairStyle);
  if (!s.owned.acc.includes(s.look.acc)) s.owned.acc.push(s.look.acc);

  // ospiti: affinità -> cuori
  const friends = v1.friends && typeof v1.friends === 'object' ? v1.friends : {};
  for (const id of GUEST_ORDER) {
    const f = friends[id];
    if (!f) continue;
    const h = f.trophy ? 5 : heartsFromV1(f.x);
    s.guests[id].hearts = h;
    s.guests[id].levelSeen = [2, 4, 5].filter((l) => l <= h);
  }

  // storia: stessi flag e scene della 0.1.0
  const st = v1.story && typeof v1.story === 'object' ? v1.story : {};
  s.story.chapter = Math.min(8, Math.max(1, Math.floor(Number(st.chapter) || 1)));
  for (const k of ['flags', 'counters', 'choices', 'seen', 'mem']) {
    if (st[k] && typeof st[k] === 'object' && !Array.isArray(st[k])) s.story[k] = JSON.parse(JSON.stringify(st[k]));
  }
  s.story.ending = ['stay', 'leave', 'open'].includes(st.ending) ? st.ending : null;
  if (s.story.ending) { s.story.flags.ending_seen = true; s.story.flags.key_tua = true; }
  // capitoli già chiusi: i desideri che ora li reggono contano come esauditi
  const passed = s.story.ending ? 9 : s.story.chapter;
  CHAPTERS.forEach((ch, i) => {
    if (i + 1 >= passed) return;
    s.story.flags[ch.reward.flag] = true;
    for (const g of ch.goals) if (g.kind === 'wish') completeWish(s, g.wish);
    if (ch.reward.unlock) s.story.flags['unlock_' + ch.reward.unlock] = true;
    if (ch.start && ch.start.unlock) s.story.flags['unlock_' + ch.start.unlock] = true;
  });
  if (s.story.chapter >= 4) s.story.flags.unlock_cucina = true;
  if (s.story.flags.c4_sergio) completeWish(s, 'sergio_cucina');
  if (s.story.flags.c6_pino) completeWish(s, 'pino_valigia');
  if (s.story.chapter > 1 || s.story.flags.c1_intro_done) s.story.seen.c1_intro = true;
  for (let c = 1; c <= s.story.chapter; c++) s.story.seen['c' + c + '_intro'] = true;

  // stanze
  const visited = Array.isArray(v1.visitedRooms) ? v1.visitedRooms : [];
  for (const r of visited) if (ROOMS[r]) s.visited[r] = 1;
  s.room = ROOMS[v1.room] && !ROOMS[v1.room].unlock ? v1.room : 'atrio';
  if (v1.room && !ROOMS[v1.room]) notes.droppedRooms.push(String(v1.room));

  // mobili: piazzati, liberi, in magazzino e nello slot builder -> posseduti; i piazzati tornano in camera
  const counts = { letto: 1 };
  const placedIds = [];
  const add = (e, place) => {
    const id = legacyFurnitureId(e);
    if (!id || id === 'letto') return;
    counts[id] = (counts[id] || 0) + 1;
    notes.furniture++;
    if (place) placedIds.push(id);
  };
  (Array.isArray(v1.placed) ? v1.placed : []).forEach((p) => add(p && p.e, true));
  (Array.isArray(v1.freePlaced) ? v1.freePlaced : []).forEach((p) => add(p && p.e, true));
  (Array.isArray(v1.shopItems) ? v1.shopItems : []).forEach((e) => add(e, false));
  ((v1.builder && Array.isArray(v1.builder.slots)) ? v1.builder.slots : []).forEach((p) => add(p && p.e, false));
  s.owned.furniture = counts;
  s.camera = [{ id: 'letto', c: 0, r: 0, dir: 0 }];
  for (const id of placedIds) autoPlace(s.camera, id);
  if (v1.builder && typeof v1.builder.name === 'string' && v1.builder.name.trim()) s.cameraName = cleanText(v1.builder.name, 20);

  s.settings.sound = v1.sound !== false;
  s.tutorial.done = !!(v1.tutorial && v1.tutorial.completed) || s.story.chapter > 1;
  if (Array.isArray(v1.log)) s.diary = v1.log.slice(0, 30).map((t) => ({ day: 0, text: cleanText(t, 200) })).filter((d) => d.text);
  s.coins += notes.refund;
  s.legacy = { from: '0.1.0', at: now, confirmed: false, notes };
  return normalize(s, now);
}

export function completeWish(s, id) {
  const w = WISHES.find((x) => x.id === id);
  if (!w) return;
  s.wishes[id] = { state: 'done', steps: w.steps.map(() => true), at: s.clock ? s.clock.day : 1 };
  if (w.change) s.changes[w.change] = true;
}

/* Mette un mobile nella prima casella libera della camera. */
export function autoPlace(camera, id, size = ROOMS.camera.size) {
  const def = FURNITURE.find((f) => f.id === id);
  if (!def) return false;
  const busy = new Set();
  for (const p of camera) for (const [c, r] of footprint(p)) busy.add(c + ',' + r);
  const door = ROOMS.camera.doors.map((d) => d.spawn.join(','));
  for (let r = 0; r < size[1]; r++) {
    for (let c = 0; c < size[0]; c++) {
      for (const dir of [0, 1]) {
        const cand = { id, c, r, dir };
        const tiles = footprint(cand);
        if (tiles.every(([x, y]) => x < size[0] && y < size[1] && !busy.has(x + ',' + y) && !door.includes(x + ',' + y))) {
          camera.push(cand);
          return true;
        }
      }
    }
  }
  return false;
}

function parse(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try { const o = JSON.parse(raw); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
}

/* Carica: v2 -> copia prev -> migrazione da v1 -> nuovo. Non scrive mai su miraggio_save_v1. */
export function loadGame(storage, now = Date.now()) {
  let source = 'new';
  let s = null;
  const v2 = parse(safeGet(storage, KEY_V2));
  if (v2 && v2.v === SAVE_VERSION) { s = normalize(v2, now); source = 'v2'; }
  if (!s) {
    const prev = parse(safeGet(storage, KEY_PREV));
    if (prev && prev.v === SAVE_VERSION) { s = normalize(prev, now); source = 'prev'; }
  }
  if (!s) {
    const v1 = parse(safeGet(storage, KEY_V1));
    if (v1) { s = migrateV1(v1, now); source = 'v1'; }
  }
  if (!s) s = freshState(now);
  if (source === 'v2' && s.legacy && !s.legacy.confirmed) s.legacy.confirmed = true; // secondo avvio riuscito
  if (source === 'v2') safeSet(storage, KEY_PREV, safeGet(storage, KEY_V2));
  return { state: s, source };
}

export function saveGame(storage, s, now = Date.now()) {
  s.lastPlayed = now;
  return safeSet(storage, KEY_V2, JSON.stringify(s));
}

function safeGet(st, k) { try { return st.getItem(k); } catch (e) { return null; } }
function safeSet(st, k, v) { try { st.setItem(k, v); return true; } catch (e) { return false; } }

