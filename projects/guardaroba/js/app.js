import { icon, h, icb, toast } from './ui.js';
import { LANGS, setLang, t } from './i18n.js';
import { S, emit, kv, load, on } from './state.js';
import * as db from './data/store.js';
import { leave, render as renderDress } from './view-dress.js';
import { dropZone, render as renderWardrobe } from './view-wardrobe.js';
import { edit, review } from './view-item.js';
import { renderLooks, renderWeek } from './view-looks.js';
import { settings } from './view-settings.js';
import { addSamples } from './samples.js';
import { restore } from './importer.js';

const VIEWS = { dress: renderDress, wardrobe: renderWardrobe, looks: renderLooks, week: renderWeek }, el = (v) => document.getElementById(`v-${v}`);
function go(v, push = true) {
  if (!VIEWS[v]) v = 'dress'; const same = S.view === v; if (S.view === 'dress' && !same) leave(); S.view = v; for (const k of Object.keys(VIEWS)) el(k).hidden = k !== v; if (!el(v).firstChild || v !== 'dress') VIEWS[v](el(v)); for (const b of document.querySelectorAll('#nav [data-v]')) { if (b.dataset.v === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); } document.title = `${t(v)} · ${t('app')}`; if (push && !same) history.pushState({ v }, '', `#${v}`);
}
function chrome() {
  document.querySelector('.skip').textContent = t('skip'); const nav = document.getElementById('nav'); nav.setAttribute('aria-label', t('nav'));
  nav.replaceChildren(h('p', { class: 'brand', 'aria-hidden': 'true' }, icon('looks'), h('span', {}, t('app'))), ...['dress', 'wardrobe', 'looks', 'week'].map((v) => h('button', { type: 'button', 'data-v': v, onclick: () => go(v) }, icon(v), h('span', {}, t(v)))), h('button', { type: 'button', class: 'gear', id: 'gear', 'aria-label': t('settings'), onclick: settings }, icon('gear'), h('span', {}, t('more'))));
}
function redraw() { chrome(); for (const v of Object.keys(VIEWS)) el(v).replaceChildren(); go(S.view, false); }

on((w) => {
  if (w.startsWith('go:')) go(w.slice(3)); else if (w.startsWith('edit:')) edit(w.slice(5)); else if (w === 'review') review(); else if (w === 'settings') settings();
  else if (w.startsWith('lang:')) { const l = w.slice(5); setLang(l); kv('lang', l); redraw(); }
});
addEventListener('popstate', () => go(location.hash.slice(1), false));

(async () => {
  await load(); let l = null, seen = false; if (!S.broken) try { [l, S.backupAt, seen] = await Promise.all([db.get('kv', 'lang'), db.get('kv', 'backupAt'), db.get('kv', 'seen')]); } catch { /* first run */ }
  setLang(LANGS.includes(l) ? l : /^it/i.test(navigator.language || '') ? 'it' : navigator.language ? 'en' : 'it'); chrome();
  // first visit: dress the avatar with sample clothes, so there is something to touch at once
  if (!seen && !S.items.length) { document.body.classList.add('first'); await addSamples().catch((e) => console.warn('[guardaroba]', e)); kv('seen', true); }
  go(location.hash.slice(1), false); document.body.dataset.ready = '1'; dropZone(); if (S.broken) toast(t('storageBroken')); restore();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('./sw.js').then((r) => { document.body.dataset.sw = '1'; const wait = () => r?.waiting && navigator.serviceWorker.controller && toast(t('updateReady'), [t('reload'), () => r.waiting.postMessage('go')]); wait(); r?.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', wait)); }).catch((e) => console.warn('[guardaroba] sw', e)); let once = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
  }
})();
export { emit, icb };
