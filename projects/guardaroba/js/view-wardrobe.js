/* The wardrobe: clothes hang from brass rails, shoes and small things sit on shelves. Import starts here. */
import { fill, ask, btn, h, icb, icon, sheet, thumb, toast } from './ui.js';
import { t, tn } from './i18n.js';
import { S, emit, on, pic, removeItems, title, unsure } from './state.js';
import { CATS, fits } from './data/model.js';
import { DOWNLOAD, add, dropped, eta, isPhoto, modelsCached, progress, queue, toCheck } from './importer.js';
import { filters } from './view-dress.js';
import { addSamples } from './samples.js';

const HANG = new Set(['top', 'bottom', 'skirt', 'dress', 'outer', 'scarf', 'belt']); let root, rails, notes;
export function render(el) { root = el; notes = h('div', { class: 'notes' }); rails = h('div', { class: 'rails' }); fill(el, h('header', { class: 'top' }, h('h1', {}, t('wardrobe')), h('p', { class: 'n', id: 'count' }), btn('btn main', 'plus', t('addClothes'), addSheet, { id: 'add' })), filters(draw), notes, rails); draw(); notesDraw(); }
on((w) => { if (!root?.isConnected || root.hidden) return; if (w === 'items') draw(); if (w === 'items' || w === 'queue') notesDraw(); });

function draw() {
  const L = S.items.filter((i) => fits(i, S.prefs)), n = S.items.length; document.getElementById('count').textContent = tn('count', n); const at = new Map([...rails.querySelectorAll('.rack')].map((r) => [r.dataset.c, r.scrollLeft]));
  if (!n) return fill(rails, h('div', { class: 'empty' }, h('h2', {}, t('emptyTitle')), h('p', {}, t('emptySub')), btn('btn', null, t('addSamples'), () => addSamples().catch(() => toast(t('e.other'))))));
  fill(rails, ...CATS.map((c) => [c, L.filter((i) => i.cat === c)]).filter(([, l]) => l.length).map(([c, l]) => h('section', { class: `rack-box ${HANG.has(c) ? 'hang' : 'shelf'}`, 'aria-label': t(`c.${c}`) }, h('h2', {}, t(`c.${c}`), h('small', {}, String(l.length))), h('div', { class: 'rack', 'data-c': c }, l.map((i) => h('button', { type: 'button', class: 'piece', 'data-id': i.id, 'aria-label': `${title(i)}${i.sample ? `, ${t('sample')}` : ''}${unsure(i) ? `, ${t('notSure')}` : ''}`, onclick: () => emit(`edit:${i.id}`) }, HANG.has(c) && h('span', { class: 'hook', 'aria-hidden': 'true' }), thumb(`${i.id}/thumb`, () => pic(i.id, 'thumb')), i.sample && h('em', {}, t('sample')), unsure(i) && h('em', { class: 'q' }, '?')))))));
  for (const r of rails.querySelectorAll('.rack')) r.scrollLeft = at.get(r.dataset.c) || 0;
}

function notesDraw() {
  const q = queue.stats, out = [], bad = queue.recs.filter((r) => r.state === 'error' || r.state === 'twin'), check = toCheck().length;
  if (q.left || q.running) {
    const cutting = !q.waiting, a = cutting ? q.done + q.error + q.twin + 1 : q.total - q.waiting + 1, m = eta(), text = q.paused && !q.running ? (progress.resumed ? t('qResume', { n: q.left }) : t('qPaused', { n: q.left })) : progress.model >= 1 ? t('openingTool') : progress.model !== null ? t('loadingTool', { p: Math.round(progress.model * 100) }) : t(cutting ? 'qCut' : 'qRead', { a: Math.min(a, q.total), b: q.total }), p = progress.model ?? (cutting ? 0.1 + 0.9 * ((a - 1) / q.total) : 0.1 * ((a - 1) / q.total));
    out.push(h('div', { class: 'note busy', id: 'queue' }, h('div', {}, h('strong', { role: 'status' }, text), h('small', {}, [q.current && !q.paused ? q.current.split('/').pop() : '', cutting && m ? t('qLeft', { m }) : ''].filter(Boolean).join(' · ') || ' '), h('progress', { max: '1', value: String(p), 'aria-label': text }), h('small', {}, t('keepOpen'))), icb(q.paused ? 'play' : 'pause', t(q.paused ? 'resume' : 'pause'), () => { if (q.paused) { progress.resumed = 0; queue.resume(); } else queue.pause(); })));
  }
  if (bad.length) out.push(h('div', { class: 'note', id: 'problems' }, h('strong', {}, tn('problems', bad.length)), btn('btn small', null, t('check'), problems)));
  if (check && !q.running) out.push(h('div', { class: 'note', id: 'tocheck' }, h('div', {}, h('strong', {}, tn('toCheck', check)), h('small', {}, t('toCheckSub'))), btn('btn small main', null, t('check'), () => emit('review'))));
  const own = S.items.filter((i) => !i.sample).length, ex = S.items.length - own; if (ex && !q.running) out.push(h('div', { class: 'note quiet', id: 'samples' }, h('span', {}, t('samplesNote')), btn('btn small', null, t('removeSamples'), async () => { await removeItems(S.items.filter((i) => i.sample).map((i) => i.id)); emit('worn'); toast(t('samplesGone')); })));
  if (own >= 15 && !q.running && (!S.backupAt || Date.now() - S.backupAt > 30 * 864e5)) out.push(h('div', { class: 'note quiet' }, h('span', {}, t('backupNudge', { n: own })), btn('btn small', null, t('backup'), () => emit('settings')))); fill(notes, ...out);
}
function problems() {
  const list = h('ul', { class: 'bad' }), s = sheet(t('problems', { n: 0 }), list), draw2 = () => { const bad = queue.recs.filter((r) => r.state === 'error' || r.state === 'twin'); if (!bad.length) return s.close(); s.title(tn('problems', bad.length)); list.replaceChildren(...bad.map((r) => h('li', {}, h('strong', {}, r.name.split('/').pop()), h('p', {}, r.state === 'twin' ? t('twin') : reason(r.error)), h('div', {}, r.state === 'twin' ? btn('btn small', null, t('addAnyway'), () => { queue.retry(r.id, true); draw2(); }) : r.kept && btn('btn small', null, t('retry'), () => { queue.retry(r.id); draw2(); }), btn('btn small', null, t('skipIt'), () => queue.drop(r.id).then(draw2)))))); }; draw2();
}
export const reason = (e) => { const k = `e.${e}`, s = t(k); return s === k ? t('e.other') : s; };

export function addSheet() {
  const inp = (p) => h('input', { type: 'file', class: 'sr', tabindex: '-1', 'aria-hidden': 'true', ...p, onchange: (e) => { const f = [...e.target.files]; s.close(); take(f); } }), many = inp({ id: 'fPhotos', multiple: true, accept: 'image/jpeg,image/png,image/webp,image/*' }), cam = inp({ id: 'fCamera', accept: 'image/*', capture: 'environment' }), dir = inp({ id: 'fFolder', multiple: true }); const folders = 'webkitdirectory' in dir; if (folders) dir.webkitdirectory = true;
  const way = (ic, a, b, i) => h('button', { type: 'button', class: 'way', onclick: () => i.click() }, icon(ic), h('span', {}, h('strong', {}, a), h('small', {}, b))), more = h('p', { class: 'hint' }), coarse = matchMedia('(pointer: coarse)').matches;
  const s = sheet(t('addClothes'), h('div', { class: 'form ways' }, way('photos', t('pickPhotos'), t('pickPhotosSub'), many), coarse && way('camera', t('takePhoto'), t('takePhotoSub'), cam), folders && way('folder', t('pickFolder'), t('pickFolderSub'), dir), !coarse && h('p', { class: 'drop' }, t('dropHere')), h('p', { class: 'hint' }, t('tips')), h('p', { class: 'hint' }, t('privacy')), more, many, cam, dir)); modelsCached().then((y) => { if (!y) more.textContent = t('firstModel', { mb: Math.round(DOWNLOAD / 1e6) }); });
}
export function take(files) { const ok = files.filter(isPhoto), odd = files.length - ok.length; if (!ok.length) { if (odd) toast(t('e.not-image')); return; } emit('go:wardrobe'); add(ok); }
export function dropZone() {
  let n = 0; const show = (v) => document.body.classList.toggle('dropping', v), files = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragenter', (e) => { if (files(e)) { n++; show(true); } }); addEventListener('dragleave', (e) => { if (files(e) && --n <= 0) { n = 0; show(false); } }); addEventListener('dragover', (e) => { if (files(e)) e.preventDefault(); }); addEventListener('drop', async (e) => { if (!files(e)) return; e.preventDefault(); n = 0; show(false); document.querySelector('dialog.sheet[open]')?.close(); take(await dropped(e.dataTransfer)); });
}
export { ask };
