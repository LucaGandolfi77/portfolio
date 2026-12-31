/* What the app knows right now, and the one place where it is changed and saved. */
import * as db from './data/store.js';
import { day } from './data/model.js';
import { DEFAULT } from './avatar.js';
import { t, tint } from './i18n.js';

export const S = { items: [], looks: [], plan: [], diary: [], worn: [], avatar: { ...DEFAULT }, prefs: { season: null, occasion: null }, broken: false, view: 'dress' };
const subs = new Set();
export const on = (f) => { subs.add(f); return () => subs.delete(f); };
export const emit = (what) => { for (const f of subs) f(what); };

export async function load() {
  try {
    await db.open(); const [items, looks, plan, diary, avatar, worn, prefs] = await Promise.all([db.all('items'), db.all('looks'), db.all('plan'), db.all('diary'), db.get('kv', 'avatar'), db.get('kv', 'worn'), db.get('kv', 'prefs')]);
    Object.assign(S, { items, looks, plan, diary }); if (avatar) S.avatar = { ...DEFAULT, ...avatar }; if (prefs) S.prefs = { ...S.prefs, ...prefs }; const ids = new Set(items.map((i) => i.id)); S.worn = (worn || []).filter((w) => ids.has(w.id));
  } catch (e) { console.warn('[guardaroba] storage', e); S.broken = true; }
  S.items.sort((a, b) => b.at - a.at); S.looks.sort((a, b) => b.at - a.at);
}
export const item = (id) => S.items.find((i) => i.id === id);
export const look = (id) => S.looks.find((l) => l.id === id);
export const title = (i) => i.name || (i.sample ? t(`x.${i.sample}`) : `${t(`1.${i.cat}`)}${i.colours?.[0] ? ` ${tint(i.cat, i.colours[0].name)}` : ''}`);
export const lookTitle = (l) => l.name || t('lookN', { n: l.n || 1 });
export const unsure = (i) => !i.sample && !i.ok && (i.cutSure < 0.5 || i.catSure < 0.73);
export const today = () => day();
/** Saves without ever stopping the app: with private browsing the session simply is not kept. */
export const kv = (k, v) => (S.broken ? Promise.resolve() : db.put('kv', v, k).catch((e) => console.warn(e)));

export async function saveItem(i, pics) { if (!S.broken) await db.saveItem(i, pics); const n = S.items.findIndex((x) => x.id === i.id); if (n < 0) S.items.unshift(i); else S.items[n] = i; emit('items'); return i; }
const mem = new Map(); // pictures when nothing can be stored
export async function savePics(i, pics) { if (S.broken) for (const [k, b] of Object.entries(pics)) mem.set(`${i.id}/${k}`, b); return saveItem(i, pics); }
export const pic = (id, k) => (S.broken ? Promise.resolve(mem.get(`${id}/${k}`) || null) : db.pic(id, k));
export async function removeItems(ids) { if (!S.broken) await db.removeItems(ids); const gone = new Set(ids); S.items = S.items.filter((i) => !gone.has(i.id)); S.worn = S.worn.filter((w) => !gone.has(w.id)); if (!S.broken) [S.looks, S.plan] = await Promise.all([db.all('looks'), db.all('plan')]); else S.looks = S.looks.map((l) => ({ ...l, worn: l.worn.filter((w) => !gone.has(w.id)) })).filter((l) => l.worn.length); S.looks.sort((a, b) => b.at - a.at); kv('worn', S.worn); emit('items'); emit('looks'); }
export async function saveLook(l, thumb) { if (!S.broken) await db.saveLook(l, thumb); else if (thumb) mem.set(`${l.id}/thumb`, thumb); const n = S.looks.findIndex((x) => x.id === l.id); if (n < 0) S.looks.unshift(l); else S.looks[n] = l; emit('looks'); }
export async function removeLook(id) { if (!S.broken) await db.removeLook(id); S.looks = S.looks.filter((l) => l.id !== id); S.plan = S.plan.filter((p) => p.look !== id); emit('looks'); }
export async function setPlan(date, lookId) { S.plan = S.plan.filter((p) => p.date !== date); if (lookId) { const p = { date, look: lookId }; S.plan.push(p); if (!S.broken) await db.put('plan', p); } else if (!S.broken) await db.del('plan', date); emit('plan'); }
/** The diary keeps garments, not looks: deleting a look does not change what was worn. */
export async function setWorn(date, l, yes = true) { S.diary = S.diary.filter((d) => d.date !== date); if (yes) { const e = { date, look: l.id, items: l.worn.map((w) => w.id) }; S.diary.push(e); if (!S.broken) await db.put('diary', e); } else if (!S.broken) await db.del('diary', date); emit('diary'); }
export const setAvatar = (a) => { S.avatar = a; kv('avatar', a); };
export const setPrefs = (p) => { Object.assign(S.prefs, p); kv('prefs', S.prefs); };
export async function wipe() { if (!S.broken) await db.clear('items', 'pics', 'looks', 'plan', 'diary', 'queue'); Object.assign(S, { items: [], looks: [], plan: [], diary: [], worn: [] }); kv('worn', []); emit('items'); emit('looks'); emit('plan'); }
