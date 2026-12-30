/* Language, backup, storage, and a plain word on what the app cannot do. */
import { fill, ask, btn, chips, h, sheet, toast, shareOrSave } from './ui.js';
import { t, lang, date } from './i18n.js';
import { S, emit, load, today, wipe, kv } from './state.js';
import * as db from './data/store.js';
import { exportAll, importAll, readBackup } from './data/backup.js';
import { addSamples } from './samples.js';
import { reason } from './view-wardrobe.js';
import { queue } from './importer.js';

const unkey = (k) => k.split('/');
export async function settings() {
  const st = h('div'), msg = h('p', { class: 'hint', role: 'status' }), file = h('input', { type: 'file', class: 'sr', tabindex: '-1', id: 'fBackup', accept: '.zip,application/zip', 'aria-hidden': 'true', onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); } }), out = h('div', { class: 'row' });
  const space = async () => { const s = await db.space(); fill(st, h('p', {}, t('storageUse', { a: (s.usage / 1e6).toFixed(s.usage > 1e7 ? 0 : 1) }), ' · ', t(s.kept ? 'kept' : 'notKept')), s.kept ? '' : btn('btn small', null, t('askKeep'), async () => { if (!(await db.keep())) msg2.textContent = t('notGranted'); else space(); }), msg2); }, msg2 = h('p', { class: 'hint', role: 'status' });
  const make = async (e) => { const b = e.currentTarget; b.disabled = true; try { const z = await exportAll(db, (k) => db.pic(...unkey(k)), (p) => { msg.textContent = t('exporting', { p: Math.round(p * 100) }); }); msg.textContent = t('backupReady', { mb: (z.size / 1e6).toFixed(1) }); fill(out, btn('btn main', 'share', t('saveFile'), () => { shareOrSave(z, `gruccia-${today()}.zip`); S.backupAt = Date.now(); kv('backupAt', S.backupAt); emit('queue'); }, { id: 'saveBackup' })); } catch (x) { console.warn(x); msg.textContent = reason(x.message); } b.disabled = false; };
  const restore = async (f) => { try { msg.textContent = t('importing', { p: 0 }); const b = await readBackup(f), r = await importAll(b, db, db.putPic, (p) => { msg.textContent = t('importing', { p: Math.round(p * 100) }); }); await load(); emit('items'); emit('looks'); emit('plan'); emit('avatar'); emit('worn'); msg.textContent = t('restored', { n: r.items, m: r.looks }) + (r.bad ? `. ${t('restoredBad', { n: r.bad })}` : ''); space(); } catch (x) { console.warn(x); msg.textContent = x?.name === 'QuotaExceededError' ? t('e.full') : reason(x.message); } };
  const s = sheet(t('settings'), h('div', { class: 'form' }, h('h3', {}, t('language')), chips(t('language'), [['it', 'Italiano'], ['en', 'English']], lang(), (v) => { s.close(); emit(`lang:${v}`); }, { none: false }), h('h3', {}, t('backup')), h('p', {}, t('backupSub')), h('p', { class: 'hint' }, S.backupAt ? t('lastBackup', { d: date(new Date(S.backupAt).toLocaleDateString('sv')) }) : t('noBackup')), h('div', { class: 'row' }, btn('btn', null, t('exportB'), make, { id: 'export', disabled: S.broken }), btn('btn', null, t('importB'), () => file.click(), { disabled: S.broken }), file), msg, out, h('h3', {}, t('storage')), st, h('h3', {}, t('about')), h('p', {}, t('privacy')), h('p', {}, t('honest')), !S.items.some((i) => i.sample) && btn('btn', null, t('addSamples'), () => addSamples().then(() => s.close())), h('div', { class: 'row' }, h('a', { class: 'btn', href: '../../projects.html' }, t('portfolio')), btn('btn danger', 'trash', t('wipe'), async () => { if (await ask(t('wipeQ'), t('wipe'))) { queue.pause(); await queue.loop; await queue.dropAll(); await wipe(); emit('worn'); s.close(); toast(t('wiped')); } }))), { cls: 'side' }); space();
}
