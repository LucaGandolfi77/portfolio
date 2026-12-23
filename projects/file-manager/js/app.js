// File Manager — app shell: navigation, list, selection, import/export, settings.
import * as fs from './fs.js';
import { ROOT } from './fs.js';
import { t, setLang, getLang, applyStatic, relTime } from './i18n.js';
import { $, $$, el, ico, toast, openMenu, closeMenu, openSheet, promptText, confirmSheet, progressSheet, announce, topSheet } from './ui.js';
import { kindOf, fmtBytes, sortNodes, validateName, sanitizeName, escapeHtml, extOf } from './names.js';
import { makeZip, readZip } from './zip.js';
import { migrateLegacy, legacyPresent, removeLegacy, importLegacyBackup } from './migrate.js';
import { openViewer, closeViewer, viewerOpen } from './viewer.js';
import { setupLens } from './lens.js';

const APP_VERSION = '0.2.0';
const SETTINGS_KEY = 'pf.fileManager.settings';
const KIND_ICON = { folder: 'folder', code: 'code', text: 'text', markdown: 'markdown', csv: 'csv', image: 'image', pdf: 'pdf', audio: 'audio', video: 'video', archive: 'archive', binarchive: 'archive', file: 'file' };

/* ---------------- settings ---------------- */
const settings = Object.assign({ lang: 'auto', theme: 'auto', glass: 'full', view: 'list', sort: 'name', dir: 1, backupAt: 0, nagAt: 0, persistAsked: false },
  (() => { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch { return {}; } })());
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ } }
export function getSettings() { return settings; }
export { saveSettings };

function applyTheme() {
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.glass = settings.glass === 'reduced' ? 'reduced' : 'full';
  setupLens();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

/* ---------------- state ---------------- */
const S = {
  section: 'files', folder: ROOT, query: '', selecting: false, sel: new Set(), anchor: null,
  clipboard: null, searchHits: null, searchCtl: null, lastFocus: null,
};
window.__fm = { S, fs, settings }; // used by automated tests

const app = $('#app');
const listHost = $('#listHost');
const scroller = $('#scroller');

/* ---------------- helpers ---------------- */
const isTouch = () => matchMedia('(pointer: coarse)').matches;
function kindClass(n) { return 'k-' + kindOf(n.name, n.kind === 'dir'); }
function iconFor(n) { return KIND_ICON[kindOf(n.name, n.kind === 'dir')] || 'file'; }
function describe(n) {
  if (n.kind === 'dir') {
    const c = fs.children(n.id).length;
    return t('items', { n: c });
  }
  return `${fmtBytes(n.size, getLang())} · ${fmtDate(n.mtime)}`;
}
export function fmtDate(ms) {
  if (!ms) return '';
  const d = new Date(ms), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(getLang(), { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
function errMsg(e) {
  const code = e?.code || e?.message || '';
  const key = 'err.' + code.replace(/^err\./, '');
  const msg = t(key, { name: e?.name || '' });
  return msg === key ? t('err.generic') : msg;
}
const canShareFiles = () => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }); } catch { return false; } };

/* ---------------- entries for the current view ---------------- */
function currentEntries() {
  if (S.query) return (S.searchHits || []).map((h) => h);
  if (S.section === 'files') return sortNodes(fs.children(S.folder), settings.sort, settings.dir).map((node) => ({ node }));
  if (S.section === 'favs') return sortNodes(fs.favourites(), settings.sort, settings.dir).map((node) => ({ node, showPath: true }));
  if (S.section === 'trash') return fs.trashed().sort((a, b) => b.trashedAt - a.trashedAt).map((node) => ({ node, trash: true }));
  return [];
}

/* ---------------- render ---------------- */
let recentCache = [];
async function refreshRecents() { recentCache = await fs.recents(); }

function sectionTitle() {
  if (S.query) return t('searchResults');
  if (S.section === 'files') return S.folder === ROOT ? t('home') : fs.get(S.folder)?.name || t('home');
  return t({ recents: 'recents', favs: 'favourites', trash: 'trash' }[S.section]);
}

export function render({ keepScroll = true } = {}) {
  if (S.section === 'files' && S.folder !== ROOT && (!fs.get(S.folder) || fs.inTrash(S.folder))) S.folder = ROOT;
  const title = sectionTitle();
  $('#title').textContent = title;
  $('#compactTitle').textContent = title;
  document.title = `${title} — ${t('appName')}`;
  // back button: parent folder, or leave search
  const canBack = !!S.query || (S.section === 'files' && S.folder !== ROOT);
  $('#backCap').style.visibility = canBack ? 'visible' : 'hidden';
  $('#backBtn').setAttribute('aria-label', S.query ? t('clearSearch') : t('back'));
  renderCrumbs();
  renderTabs();
  renderBanners();
  // selection mode
  app.classList.toggle('selecting', S.selecting);
  $('#selectBtn').textContent = S.selecting ? t('done') : t('select');
  $('#selectBtn').classList.toggle('accent', S.selecting);
  // toolrow
  const showSort = !S.query && S.section !== 'recents' && S.section !== 'trash';
  $('#sortChip').hidden = !showSort;
  $('#sortLbl').textContent = t('sort.' + settings.sort) + (settings.dir > 0 ? ' ↑' : ' ↓');
  $('#sortChip').setAttribute('aria-label', t('sortBy') + ': ' + t('sort.' + settings.sort));
  $('#viewChip').setAttribute('aria-pressed', String(settings.view === 'grid'));
  $('#viewChip').classList.toggle('on', settings.view === 'grid');
  $('#viewLbl').textContent = settings.view === 'grid' ? t('grid') : t('list');
  $('#viewChip').innerHTML = `${ico(settings.view === 'grid' ? 'grid' : 'list')}<span id="viewLbl">${escapeHtml(settings.view === 'grid' ? t('grid') : t('list'))}</span>`;
  $('#viewChip').setAttribute('aria-label', t('viewAs') + ': ' + (settings.view === 'grid' ? t('grid') : t('list')));
  renderList();
  renderSidebar();
  renderSelbar();
  if (!keepScroll) scroller.scrollTop = 0;
}

function renderCrumbs() {
  const c = $('#crumbs');
  c.innerHTML = '';
  if (S.query || S.section !== 'files') { c.hidden = true; return; }
  c.hidden = S.folder === ROOT;
  const parts = [{ id: ROOT, name: t('home') }, ...fs.pathOf(S.folder)];
  parts.forEach((p, i) => {
    if (i) c.append(el('span.crumb-sep', { 'aria-hidden': 'true', text: '›' }));
    const last = i === parts.length - 1;
    const b = el('button.crumb', { type: 'button', text: p.name, 'aria-current': last ? 'page' : null, 'data-drop': p.id });
    b.addEventListener('click', () => goFolder(p.id));
    c.append(b);
  });
  requestAnimationFrame(() => { c.scrollLeft = c.scrollWidth; });
}

function renderTabs() {
  for (const b of $$('[data-section]')) b.setAttribute('aria-current', !S.query && b.dataset.section === S.section ? 'page' : 'false');
  const n = fs.trashed().length;
  $('#trashCount').textContent = n ? String(n) : '';
}

function renderSidebar() {
  const u = fs.usage();
  $('#sideUsage').textContent = t('usageLine', { size: fmtBytes(u.bytes, getLang()), n: u.files });
  storageEstimate().then((est) => {
    const pct = est && est.quota ? Math.min(100, (u.bytes / est.quota) * 100) : 0;
    $('#sideMeter').style.width = Math.max(1, pct) + '%';
  });
  const favs = fs.favourites().filter((n) => n.kind === 'dir');
  const box = $('#sideFavs');
  box.innerHTML = '';
  for (const f of sortNodes(favs)) {
    const b = el('button', { type: 'button', 'data-drop': f.id, html: `${ico('folder')}<span></span>` });
    b.querySelector('span').textContent = f.name;
    b.setAttribute('aria-current', S.section === 'files' && S.folder === f.id && !S.query ? 'page' : 'false');
    b.addEventListener('click', () => { S.section = 'files'; clearSearch(false); goFolder(f.id); });
    box.append(b);
  }
  box.previousElementSibling.hidden = !favs.length;
}

let estCache = null, estAt = 0;
async function storageEstimate() {
  if (!navigator.storage?.estimate) return null;
  if (estCache && Date.now() - estAt < 5000) return estCache;
  try { estCache = await navigator.storage.estimate(); estAt = Date.now(); } catch { estCache = null; }
  return estCache;
}

function renderBanners() {
  const box = $('#banners');
  box.innerHTML = '';
  if (S.query) return;
  const u = fs.usage();
  if (S.section === 'files' && S.folder === ROOT && u.files > 0) {
    const days = settings.backupAt ? (Date.now() - settings.backupAt) / 864e5 : Infinity;
    const nagged = settings.nagAt && Date.now() - settings.nagAt < 7 * 864e5;
    if (days > 14 && !nagged) {
      const b = el('div.banner', { role: 'note' }, el('span', { html: ico('backup') }), el('div', {},
        el('b', { text: t('backupNagTitle') }), el('div', { text: settings.backupAt ? t('backupNagOld', { when: relTime(settings.backupAt) }) : t('backupNagNever') }),
        el('div.actions', {},
          el('button.btn.small.pri', { type: 'button', text: t('backupNow'), onclick: () => backupAll() }),
          el('button.btn.small', { type: 'button', text: t('later'), onclick: () => { settings.nagAt = Date.now(); saveSettings(); renderBanners(); } }))));
      box.append(b);
    }
  }
  if (S.section === 'trash' && fs.trashed().length) {
    box.append(el('div.banner', { role: 'note' }, el('span', { html: ico('info') }), el('div', {}, el('div', { text: t('trashNote') }),
      el('div.actions', {}, el('button.btn.small.danger', { type: 'button', text: t('emptyTrash'), onclick: emptyTrash })))));
  }
}

/* ---------- list / grid ---------- */
let thumbUrls = [];
let thumbObserver = null;
function clearThumbs() { for (const u of thumbUrls) URL.revokeObjectURL(u); thumbUrls = []; thumbObserver?.disconnect(); }

function renderList() {
  clearThumbs();
  listHost.innerHTML = '';
  let entries;
  if (S.section === 'recents' && !S.query) entries = recentCache.map((r) => ({ node: r.node, at: r.at, showPath: true }));
  else entries = currentEntries();
  // drop selections that are no longer visible
  const visible = new Set(entries.map((e) => e.node.id));
  for (const id of [...S.sel]) if (!visible.has(id)) S.sel.delete(id);
  const count = entries.length;
  $('#count').textContent = S.query && S.searching ? t('searching') : t('items', { n: count });
  if (!count) { listHost.append(emptyState()); return; }
  const grid = settings.view === 'grid' && !S.query;
  const box = el(grid ? 'div.grid' : 'div.list', { role: 'list', 'aria-label': sectionTitle() });
  for (const e of entries) box.append(grid ? makeCard(e) : makeRow(e));
  listHost.append(box);
  setupThumbs(box);
}

function emptyState() {
  const wrap = el('div.empty');
  const big = (k, icon) => el('div.big.tile.' + k, { html: ico(icon) });
  if (S.query) {
    wrap.append(big('k-file', 'search'), el('h2', { text: S.searching ? t('searching') : t('noResults') }), el('p', { text: t('noResultsHint') }));
  } else if (S.section === 'files') {
    const isHome = S.folder === ROOT;
    wrap.append(big('k-folder', 'files'), el('h2', { text: isHome ? t('emptyHomeTitle') : t('emptyFolder') }),
      el('p', { text: isHome ? t('emptyHomeText') : t('emptyFolderText') }),
      el('div.actions', {},
        el('button.btn.pri', { type: 'button', html: `${ico('import')}<span>${escapeHtml(t('importFiles'))}</span>`, onclick: () => $('#pickFiles').click() }),
        el('button.btn', { type: 'button', html: `${ico('folder-plus')}<span>${escapeHtml(t('newFolder'))}</span>`, onclick: newFolder })));
    if (isHome) wrap.append(el('p', { style: { marginTop: '22px', fontSize: '13px' }, html: `${ico('lock')} ${escapeHtml(t('privacyShort'))}` }));
  } else {
    const m = { recents: ['k-file', 'clock', 'emptyRecents'], favs: ['k-image', 'star', 'emptyFavs'], trash: ['k-text', 'trash', 'emptyTrashTitle'] }[S.section];
    wrap.append(big(m[0], m[1]), el('h2', { text: t(m[2]) }), el('p', { text: t(m[2] + 'Text') }));
  }
  return wrap;
}

function highlightName(name) {
  if (!S.query) return escapeHtml(name);
  const i = name.toLowerCase().indexOf(S.query.trim().toLowerCase());
  if (i < 0) return escapeHtml(name);
  const q = S.query.trim().length;
  return escapeHtml(name.slice(0, i)) + '<mark>' + escapeHtml(name.slice(i, i + q)) + '</mark>' + escapeHtml(name.slice(i + q));
}

function subLine(e) {
  const n = e.node;
  if (e.trash) return `${t('deleted')} ${relTime(n.trashedAt)} · ${n.kind === 'dir' ? t('folder') : fmtBytes(n.size, getLang())}`;
  if (e.at) return `${relTime(e.at)} · ${parentLabel(n)}`;
  if (e.showPath || S.query) return `${parentLabel(n)} · ${describe(n)}`;
  return describe(n);
}
function parentLabel(n) { return n.parent === ROOT ? t('home') : (fs.get(n.parent)?.name || t('home')); }

function makeRow(e) {
  const n = e.node;
  const row = el('div.row', { role: 'listitem', 'data-id': n.id });
  if (S.sel.has(n.id)) row.classList.add('sel');
  if (S.clipboard?.cut && S.clipboard.ids.includes(n.id)) row.classList.add('cut');
  const main = el('button.row-main', { type: 'button', 'data-id': n.id, draggable: isTouch() ? null : 'true' });
  if (S.selecting) main.setAttribute('aria-pressed', String(S.sel.has(n.id)));
  const kindLabel = n.kind === 'dir' ? t('folder') : t('kind.' + kindOf(n.name));
  main.setAttribute('aria-label', `${n.name}, ${kindLabel}, ${subLine(e)}${n.fav ? ', ' + t('favourite') : ''}`);
  main.innerHTML = `<span class="check" aria-hidden="true">${ico('check')}</span>
    <span class="tile ${kindClass(n)}" aria-hidden="true">${ico(iconFor(n))}</span>
    <span class="meta" aria-hidden="true"><div class="name">${highlightName(n.name)}</div>
    ${e.snippet ? `<div class="snippet">${snippetHtml(e)}</div>` : `<div class="sub">${escapeHtml(subLine(e))}</div>`}</span>
    ${n.fav && !e.trash ? ico('star-fill', 'fav-dot') : ''}
    ${n.kind === 'dir' && !e.trash ? ico('chev', 'chev') : ''}`;
  if (n.kind === 'dir') main.dataset.drop = n.id;
  row.append(main);
  const more = el('button.ibtn.more', { type: 'button', 'aria-label': t('actionsFor', { name: n.name }), 'aria-haspopup': 'menu', 'aria-expanded': 'false', html: ico('more') });
  more.addEventListener('click', (ev) => { ev.stopPropagation(); itemMenu(n, more, e); });
  row.append(more);
  // swipe actions (touch); the "…" button offers the same actions
  const acts = el('div.swipe-acts', { 'aria-hidden': 'true' });
  if (e.trash) {
    acts.append(el('button.s-restore', { type: 'button', tabindex: '-1', html: `${ico('restore')}<span>${escapeHtml(t('restore'))}</span>`, onclick: () => doRestore([n.id]) }));
  } else {
    acts.append(el('button.s-fav', { type: 'button', tabindex: '-1', html: `${ico(n.fav ? 'star' : 'star-fill')}<span>${escapeHtml(n.fav ? t('unfav') : t('fav'))}</span>`, onclick: () => toggleFav([n.id], !n.fav) }));
    acts.append(el('button.s-del', { type: 'button', tabindex: '-1', html: `${ico('trash')}<span>${escapeHtml(t('delete'))}</span>`, onclick: () => doTrash([n.id]) }));
  }
  row.prepend(acts);
  bindItem(main, n, e);
  return row;
}

function snippetHtml(e) {
  const s = e.snippet;
  if (e.at == null) return escapeHtml(s);
  return escapeHtml(s.slice(0, e.at)) + '<mark>' + escapeHtml(s.slice(e.at, e.at + e.len)) + '</mark>' + escapeHtml(s.slice(e.at + e.len));
}

function makeCard(e) {
  const n = e.node;
  const card = el('button.card', { type: 'button', role: 'listitem', 'data-id': n.id, draggable: isTouch() ? null : 'true' });
  if (S.sel.has(n.id)) card.classList.add('sel');
  if (S.selecting) card.setAttribute('aria-pressed', String(S.sel.has(n.id)));
  if (n.kind === 'dir') card.dataset.drop = n.id;
  card.setAttribute('aria-label', `${n.name}, ${n.kind === 'dir' ? t('folder') : t('kind.' + kindOf(n.name))}, ${subLine(e)}`);
  card.innerHTML = `<span class="check" aria-hidden="true">${ico('check')}</span>${n.fav ? ico('star-fill', 'fav-dot') : ''}
    <span class="tile ${kindClass(n)}" aria-hidden="true" ${kindOf(n.name) === 'image' && n.size < 25e6 ? `data-thumb="${n.id}"` : ''}>${ico(iconFor(n))}</span>
    <span class="name" aria-hidden="true">${escapeHtml(n.name)}</span><span class="sub" aria-hidden="true">${escapeHtml(n.kind === 'dir' ? describe(n) : fmtBytes(n.size, getLang()))}</span>`;
  bindItem(card, n, e);
  return card;
}

function setupThumbs(box) {
  const tiles = $$('[data-thumb]', box);
  if (!tiles.length || !('IntersectionObserver' in window)) return;
  thumbObserver = new IntersectionObserver((ents) => {
    for (const en of ents) {
      if (!en.isIntersecting) continue;
      const tile = en.target;
      thumbObserver.unobserve(tile);
      fs.readBlob(tile.dataset.thumb).then((b) => {
        const u = URL.createObjectURL(b);
        thumbUrls.push(u);
        const img = new Image();
        img.alt = '';
        img.decoding = 'async';
        img.onload = () => { tile.innerHTML = ''; tile.append(img); };
        img.src = u;
      }).catch(() => {});
    }
  }, { root: scroller, rootMargin: '200px' });
  tiles.forEach((tl) => thumbObserver.observe(tl));
}

/* ---------- item interaction: click, long press, swipe, drag ---------- */
let suppressClick = false;
function bindItem(target, n, e) {
  target.addEventListener('click', (ev) => {
    if (suppressClick) { suppressClick = false; ev.preventDefault(); return; }
    const row = target.closest('.row');
    if (row && row.classList.contains('swiped')) { closeSwipe(row); return; }
    if (ev.shiftKey && (S.selecting || S.sel.size)) { rangeSelect(n.id); return; }
    if (ev.metaKey || ev.ctrlKey) { S.selecting = true; toggleSel(n.id); return; }
    if (S.selecting) { toggleSel(n.id); return; }
    openNode(n, e);
  });
  target.addEventListener('contextmenu', (ev) => { ev.preventDefault(); itemMenu(n, { x: ev.clientX, y: ev.clientY }, e); });
  target.addEventListener('focus', () => { S.lastFocus = n.id; });

  // long press + swipe for touch
  let sx = 0, sy = 0, timer = 0, mode = null, pid = null, dx = 0;
  const row = target.closest('.row');
  target.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse') return;
    sx = ev.clientX; sy = ev.clientY; mode = 'wait'; pid = ev.pointerId; dx = 0;
    timer = setTimeout(() => {
      if (mode !== 'wait') return;
      mode = 'menu';
      suppressClick = true;
      navigator.vibrate?.(8);
      itemMenu(n, target, e);
    }, 480);
  });
  target.addEventListener('pointermove', (ev) => {
    if (ev.pointerId !== pid || !mode) return;
    const mx = ev.clientX - sx, my = ev.clientY - sy;
    if (mode === 'wait' && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      clearTimeout(timer);
      mode = row && !S.selecting && Math.abs(mx) > Math.abs(my) * 1.3 ? 'swipe' : null;
      if (mode === 'swipe') { target.setPointerCapture(pid); target.style.transition = 'none'; row.classList.add('swiping'); closeOtherSwipes(row); }
    }
    if (mode === 'swipe') {
      const base = row.classList.contains('swiped') ? -swipeWidth(row) : 0;
      dx = Math.min(0, Math.max(-swipeWidth(row) - 40, base + mx));
      target.style.transform = `translateX(${dx}px)`;
      row.querySelector('.more').style.transform = `translateX(${dx}px)`;
    }
  });
  const end = (ev) => {
    if (ev.pointerId !== pid) return;
    clearTimeout(timer);
    if (mode === 'swipe') {
      target.style.transition = '';
      row.classList.remove('swiping');
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 50);
      if (dx < -60) openSwipe(row); else closeSwipe(row);
    }
    mode = null; pid = null;
  };
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);

  // drag to move (desktop)
  target.addEventListener('dragstart', (ev) => {
    const ids = S.sel.has(n.id) ? [...S.sel] : [n.id];
    ev.dataTransfer.setData('application/x-fm-ids', JSON.stringify(ids));
    ev.dataTransfer.setData('text/plain', ids.map((id) => fs.get(id)?.name).join('\n'));
    ev.dataTransfer.effectAllowed = 'move';
  });
}
function swipeWidth(row) { return row.querySelectorAll('.swipe-acts button').length * 80; }
function openSwipe(row) {
  const w = swipeWidth(row);
  row.classList.add('swiped');
  for (const elx of [row.querySelector('.row-main'), row.querySelector('.more')]) elx.style.transform = `translateX(${-w}px)`;
  row.querySelectorAll('.swipe-acts button').forEach((b) => b.removeAttribute('tabindex'));
}
function closeSwipe(row) {
  row.classList.remove('swiped');
  for (const elx of [row.querySelector('.row-main'), row.querySelector('.more')]) elx.style.transform = '';
  row.querySelectorAll('.swipe-acts button').forEach((b) => b.setAttribute('tabindex', '-1'));
}
function closeOtherSwipes(except) { for (const r of $$('.row.swiped')) if (r !== except) closeSwipe(r); }

/* ---------- selection ---------- */
function toggleSel(id) {
  if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id);
  S.anchor = id;
  updateSelectionUI();
}
function rangeSelect(id) {
  const ids = $$('[data-id].row-main, .card[data-id]').map((x) => x.dataset.id);
  const a = ids.indexOf(S.anchor ?? id), b = ids.indexOf(id);
  if (a < 0 || b < 0) { toggleSel(id); return; }
  S.selecting = true;
  for (const x of ids.slice(Math.min(a, b), Math.max(a, b) + 1)) S.sel.add(x);
  updateSelectionUI();
}
function updateSelectionUI() {
  for (const node of $$('.row[data-id], .card[data-id]', listHost)) {
    const on = S.sel.has(node.dataset.id);
    node.classList.toggle('sel', on);
    const btn = node.classList.contains('card') ? node : node.querySelector('.row-main');
    if (S.selecting) btn.setAttribute('aria-pressed', String(on)); else btn.removeAttribute('aria-pressed');
  }
  app.classList.toggle('selecting', S.selecting);
  $('#selectBtn').textContent = S.selecting ? t('done') : t('select');
  renderSelbar();
}
function setSelecting(on) {
  S.selecting = on;
  if (!on) S.sel.clear();
  closeOtherSwipes(null);
  updateSelectionUI();
  if (on) announce(t('selectHint'));
}
function selectAll() {
  S.selecting = true;
  for (const node of $$('.row[data-id], .card[data-id]', listHost)) S.sel.add(node.dataset.id);
  updateSelectionUI();
}

function renderSelbar() {
  const bar = $('#selbar');
  bar.innerHTML = '';
  const n = S.sel.size;
  const ids = [...S.sel];
  const b = (icon, label, fn, cls = '') => {
    const btn = el('button.ibtn' + cls, { type: 'button', html: `${ico(icon)}<span class="lbl">${escapeHtml(label)}</span>` });
    if (!n) btn.disabled = true;
    btn.addEventListener('click', () => fn([...S.sel]));
    bar.append(btn);
  };
  bar.append(el('span.sr-only', { text: t('nSelected', { n }) }));
  if (S.section === 'trash' && !S.query) {
    b('restore', t('restore'), doRestore);
    b('trash', t('deleteForever'), doPurge, '.danger');
    return;
  }
  b('share', t('share'), (x) => shareNodes(x));
  b('move', t('move'), (x) => moveDialog(x));
  b('copy', t('copy'), (x) => copyDialog(x));
  const allFav = ids.length && ids.every((id) => fs.get(id)?.fav);
  b(allFav ? 'star' : 'star-fill', allFav ? t('unfav') : t('fav'), (x) => toggleFav(x, !allFav));
  b('trash', t('delete'), doTrash, '.danger');
}

/* ---------------- navigation ---------------- */
function goFolder(id) {
  S.section = 'files';
  S.folder = id;
  if (S.selecting) setSelecting(false);
  render({ keepScroll: false });
  persistNav();
}
async function goSection(sec) {
  clearSearch(false);
  if (S.selecting) setSelecting(false);
  if (S.section === sec && sec === 'files') S.folder = ROOT;
  S.section = sec;
  if (sec === 'recents') await refreshRecents();
  render({ keepScroll: false });
  persistNav();
}
function goUp() {
  if (S.query) { clearSearch(); return; }
  if (S.section === 'files' && S.folder !== ROOT) goFolder(fs.get(S.folder)?.parent ?? ROOT);
}
function persistNav() {
  try { history.replaceState({ section: S.section, folder: S.folder }, '', location.pathname + location.search + (S.section === 'files' && S.folder !== ROOT ? '#f=' + S.folder : S.section !== 'files' ? '#' + S.section : '')); } catch {}
}
function restoreNav() {
  const h = location.hash.slice(1);
  if (h.startsWith('f=') && fs.get(h.slice(2))) { S.section = 'files'; S.folder = h.slice(2); }
  else if (['recents', 'favs', 'trash'].includes(h)) S.section = h;
}

function openNode(n, e) {
  if (e?.trash) { itemMenu(n, document.querySelector(`.row[data-id="${n.id}"] .more`) || { x: innerWidth / 2, y: innerHeight / 2 }, e); return; }
  if (n.kind === 'dir') { clearSearch(false); goFolder(n.id); return; }
  const siblings = S.query ? (S.searchHits || []).map((h) => h.node).filter((x) => x.kind === 'file')
    : S.section === 'files' ? sortNodes(fs.children(n.parent), settings.sort, settings.dir).filter((x) => x.kind === 'file')
      : currentEntriesForViewer();
  fs.touchRecent(n.id).catch(() => {});
  openViewer(n, { siblings, onChange: () => render(), actions: viewerActions });
}
function currentEntriesForViewer() {
  if (S.section === 'recents') return recentCache.map((r) => r.node);
  return currentEntries().map((e) => e.node).filter((x) => x.kind === 'file');
}

const viewerActions = {
  share: (n) => shareNodes([n.id]),
  rename: (n) => renameDialog(n),
  info: (n) => infoSheet(n),
  move: (n) => moveDialog([n.id]),
  duplicate: (n) => duplicateNode(n),
  fav: (n) => toggleFav([n.id], !fs.get(n.id)?.fav),
  trash: async (n) => { await doTrash([n.id]); closeViewer(true); },
  download: (n) => downloadNode(n),
  extractZip: (n, entries) => extractZip(n, entries),
};

/* ---------------- search ---------------- */
let searchTimer = 0;
function onSearchInput() {
  const q = $('#search').value;
  $('#searchClear').hidden = !q;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => runSearch(q), 140);
}
async function runSearch(q) {
  S.searchCtl?.abort();
  S.query = q.trim();
  if (!S.query) { S.searchHits = null; render(); return; }
  if (S.selecting) setSelecting(false);
  const ctl = new AbortController();
  S.searchCtl = ctl;
  S.searchHits = [];
  S.searching = true;
  render({ keepScroll: false });
  let pending = 0;
  await fs.search(S.query, {
    signal: ctl.signal,
    onHit: (h) => {
      if (ctl.signal.aborted) return;
      S.searchHits.push({ node: h.node, snippet: h.snippet, at: h.at, len: h.len, showPath: true });
      if (!pending) { pending = requestAnimationFrame(() => { pending = 0; if (!ctl.signal.aborted) renderList(); }); }
    },
  });
  if (ctl.signal.aborted) return;
  S.searching = false;
  render();
  announce(t('nResults', { n: S.searchHits.length }));
}
function clearSearch(rerender = true) {
  S.searchCtl?.abort();
  S.query = '';
  S.searchHits = null;
  S.searching = false;
  $('#search').value = '';
  $('#searchClear').hidden = true;
  if (rerender) render();
}

/* ---------------- actions ---------------- */
async function newFolder() {
  const parent = S.section === 'files' ? S.folder : ROOT;
  const name = await promptText({
    title: t('newFolder'), label: t('folderName'), value: t('untitledFolder'), okLabel: t('create'),
    validate: (v) => { const bad = validateName(v); return bad ? t(bad) : fs.nameTaken(parent, v) ? t('err.exists', { name: v }) : ''; },
  });
  if (name == null) return;
  try {
    const n = await fs.createFolder(parent, name);
    if (S.section !== 'files') { S.section = 'files'; S.folder = parent; }
    render();
    focusItem(n.id);
    toast(t('folderCreated'));
  } catch (e) { toast(errMsg(e)); }
}

async function newTextFile(ext = 'txt') {
  const parent = S.section === 'files' ? S.folder : ROOT;
  const base = ext === 'md' ? t('untitledNote') + '.md' : t('untitledText') + '.txt';
  const name = await promptText({
    title: ext === 'md' ? t('newNote') : t('newText'), label: t('fileName'), value: base, okLabel: t('create'), selectBase: true,
    validate: (v) => { const bad = validateName(v); return bad ? t(bad) : fs.nameTaken(parent, v) ? t('err.exists', { name: v }) : ''; },
  });
  if (name == null) return;
  try {
    const body = ext === 'md' ? `# ${name.replace(/\.md$/i, '')}\n\n` : '';
    const n = await fs.writeFile(parent, name, new Blob([body], { type: ext === 'md' ? 'text/markdown' : 'text/plain' }), { onCollision: 'fail' });
    if (S.section !== 'files') { S.section = 'files'; S.folder = parent; }
    render();
    fs.touchRecent(n.id).catch(() => {});
    openViewer(n, { siblings: [n], onChange: () => render(), actions: viewerActions, edit: true });
  } catch (e) { toast(errMsg(e)); }
}

async function renameDialog(n) {
  const name = await promptText({
    title: t('rename'), label: n.kind === 'dir' ? t('folderName') : t('fileName'), value: n.name, okLabel: t('rename'), selectBase: n.kind !== 'dir',
    validate: (v) => { const bad = validateName(v); return bad ? t(bad) : fs.nameTaken(n.parent, v, n.id) ? t('err.exists', { name: v }) : ''; },
  });
  if (name == null || name === n.name) return;
  try {
    if (n.kind === 'file' && extOf(name) !== extOf(n.name)) {
      const ok = await confirmSheet({ title: t('changeExtTitle'), message: t('changeExtText', { from: extOf(n.name) || '—', to: extOf(name) || '—' }), okLabel: t('useNew') });
      if (!ok) return;
    }
    await fs.rename(n.id, name);
    render();
    focusItem(n.id);
    toast(t('renamed'));
  } catch (e) { toast(errMsg(e)); }
}

async function duplicateNode(n) {
  try {
    const c = await fs.duplicate(n.id);
    render();
    focusItem(c.id);
    toast(t('duplicated'));
  } catch (e) { toast(errMsg(e)); }
}

async function toggleFav(ids, on) {
  await fs.setFav(ids, on);
  if (S.selecting) setSelecting(false);
  render();
  toast(on ? t('addedFav', { n: ids.length }) : t('removedFav', { n: ids.length }));
}

async function doTrash(ids) {
  if (!ids.length) return;
  const done = await fs.trash(ids);
  if (S.selecting) setSelecting(false);
  if (S.query) S.searchHits = (S.searchHits || []).filter((h) => !fs.inTrash(h.node.id));
  render();
  toast(t('movedToTrash', { n: done.length }), { action: async () => { await fs.restore(done.map((x) => x.id)); render(); toast(t('restored', { n: done.length })); } });
}
async function doRestore(ids) {
  const done = await fs.restore(ids);
  if (S.selecting) setSelecting(false);
  render();
  const where = done.length === 1 ? (done[0].parent === ROOT ? t('home') : fs.get(done[0].parent)?.name) : '';
  toast(done.length === 1 ? t('restoredTo', { name: done[0].name, where }) : t('restored', { n: done.length }));
}
async function doPurge(ids) {
  const ok = await confirmSheet({ title: t('deleteForeverTitle', { n: ids.length }), message: t('deleteForeverText'), okLabel: t('deleteForever'), danger: true });
  if (!ok) return;
  await fs.purge(ids);
  if (S.selecting) setSelecting(false);
  render();
  toast(t('deletedForever'));
}
async function emptyTrash() {
  const n = fs.trashed().length;
  if (!n) return;
  const ok = await confirmSheet({ title: t('emptyTrashTitle2', { n }), message: t('deleteForeverText'), okLabel: t('emptyTrash'), danger: true });
  if (!ok) return;
  await fs.emptyTrash();
  render();
  toast(t('trashEmptied'));
}

/* folder picker for move / copy */
function folderPicker({ title, exclude = [], okLabel }) {
  return new Promise((resolve) => {
    let chosen = S.section === 'files' ? S.folder : ROOT;
    const excluded = (id) => exclude.some((x) => x === id || fs.isAncestor(x, id));
    const list = el('div.opt-list.folder-pick', { role: 'radiogroup', 'aria-label': title });
    const build = () => {
      list.innerHTML = '';
      const add = (id, name, depth) => {
        const off = id !== ROOT && excluded(id);
        const b = el('button.opt', { type: 'button', role: 'radio', 'aria-checked': String(chosen === id), style: { '--d': depth }, disabled: off ? true : null,
          html: `${ico(id === ROOT ? 'home' : 'folder')}<span class="grow"></span>${ico('check', 'tick')}` });
        b.querySelector('.grow').textContent = name;
        if (off) b.style.opacity = '.4';
        b.addEventListener('click', () => { chosen = id; build(); list.querySelector('[aria-checked="true"]')?.focus(); });
        list.append(b);
        if (!off) for (const c of sortNodes(fs.children(id).filter((x) => x.kind === 'dir'))) add(c.id, c.name, depth + 1);
      };
      add(ROOT, t('home'), 0);
    };
    build();
    const newBtn = el('button.btn.small', { type: 'button', html: `${ico('folder-plus')}<span>${escapeHtml(t('newFolder'))}</span>` });
    newBtn.addEventListener('click', async () => {
      const name = await promptText({ title: t('newFolder'), label: t('folderName'), value: t('untitledFolder'), okLabel: t('create'),
        validate: (v) => { const bad = validateName(v); return bad ? t(bad) : fs.nameTaken(chosen, v) ? t('err.exists', { name: v }) : ''; } });
      if (name == null) return;
      try { const nf = await fs.createFolder(chosen, name); chosen = nf.id; build(); render(); } catch (e) { toast(errMsg(e)); }
    });
    let result = null;
    openSheet({ title, body: el('div', {}, list, newBtn), actions: [{ label: t('cancel') }, { label: okLabel, primary: true, action: () => { result = chosen; } }], onClose: () => resolve(result) });
  });
}
async function moveDialog(ids) {
  const dest = await folderPicker({ title: t('moveTo', { n: ids.length }), exclude: ids, okLabel: t('move') });
  if (dest == null) return;
  try {
    const moved = await fs.move(ids, dest);
    if (S.selecting) setSelecting(false);
    render();
    toast(t('moved', { n: moved.length }));
  } catch (e) { toast(errMsg(e)); }
}
async function copyDialog(ids) {
  const dest = await folderPicker({ title: t('copyTo', { n: ids.length }), exclude: ids.filter((id) => fs.get(id)?.kind === 'dir'), okLabel: t('copy') });
  if (dest == null) return;
  await copyInto(ids, dest);
}
async function copyInto(ids, dest) {
  try {
    const out = await fs.copy(ids, dest);
    if (S.selecting) setSelecting(false);
    render();
    toast(t('copied', { n: out.length }));
  } catch (e) { toast(errMsg(e)); }
}

/* clipboard (keyboard + menu) */
function setClipboard(ids, cut) {
  S.clipboard = { ids, cut };
  render();
  toast(cut ? t('cutN', { n: ids.length }) : t('copiedN', { n: ids.length }));
}
async function paste() {
  if (!S.clipboard) return;
  const dest = S.section === 'files' ? S.folder : ROOT;
  const ids = S.clipboard.ids.filter((id) => fs.get(id));
  try {
    if (S.clipboard.cut) { await fs.move(ids, dest); S.clipboard = null; toast(t('moved', { n: ids.length })); }
    else { await fs.copy(ids, dest); toast(t('copied', { n: ids.length })); }
  } catch (e) { toast(errMsg(e)); }
  render();
}

/* ---------------- import ---------------- */
async function requestPersist() {
  if (!navigator.storage?.persist || settings.persistAsked) return;
  settings.persistAsked = true;
  saveSettings();
  try { await navigator.storage.persist(); } catch {}
}

/**
 * items: [{ file: File, path: 'sub/dir/name.ext' }] — path relative to `dest`.
 */
async function importItems(items, dest) {
  if (!items.length) return;
  const total = items.length;
  const bytes = items.reduce((s, x) => s + (x.file.size || 0), 0);
  const prog = total > 3 || bytes > 8e6 ? progressSheet(t('importing'), { cancellable: true, onCancel: () => { cancelled = true; } }) : null;
  let cancelled = false, done = 0, renamed = 0, failed = 0, quota = false;
  const folderCache = new Map([['', dest]]);
  const ensurePath = async (dir) => {
    if (folderCache.has(dir)) return folderCache.get(dir);
    const parts = dir.split('/');
    const name = sanitizeName(parts.pop());
    const parent = await ensurePath(parts.join('/'));
    const f = await fs.ensureFolder(parent, name);
    folderCache.set(dir, f.id);
    return f.id;
  };
  for (const it of items) {
    if (cancelled) break;
    const rel = it.path || it.file.name;
    const parts = rel.split('/').filter(Boolean);
    const name = sanitizeName(parts.pop() || it.file.name);
    try {
      const parent = await ensurePath(parts.map(sanitizeName).join('/'));
      // Store the File as a Blob reference: the browser streams it to disk without loading it into memory.
      const blob = it.file.slice(0, it.file.size, it.file.type || '');
      const n = await fs.writeFile(parent, name, blob, { mtime: it.file.lastModified || Date.now(), silent: true });
      if (n.name !== name) renamed++;
      done++;
    } catch (e) {
      if (e.code === 'quota') { quota = true; break; }
      failed++;
      console.warn('import failed', rel, e);
    }
    prog?.set(done + failed, total, t('importProgress', { done: done + failed, total }));
  }
  prog?.close();
  render();
  if (done) requestPersist();
  let msg = t('imported', { n: done });
  if (renamed) msg += ' · ' + t('renamedN', { n: renamed });
  if (quota) {
    openSheet({ title: t('storageFullTitle'), body: el('p', { text: t('storageFullText', { done, total }) }), actions: [{ label: t('ok'), primary: true }] });
  } else if (failed || cancelled) {
    toast(msg + ' · ' + (cancelled ? t('importStopped') : t('failedN', { n: failed })));
  } else toast(msg);
}

function filesFromInput(list, useRelative) {
  return [...(list || [])].map((file) => ({ file, path: useRelative && file.webkitRelativePath ? file.webkitRelativePath : file.name }));
}

async function itemsFromDataTransfer(dt) {
  const out = [];
  const entries = [...(dt.items || [])].map((i) => (i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)).filter(Boolean);
  if (!entries.length) return filesFromInput(dt.files, false);
  const walk = async (entry, prefix) => {
    if (entry.isFile) {
      const file = await new Promise((res, rej) => entry.file(res, rej)).catch(() => null);
      if (file) out.push({ file, path: prefix + file.name });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      let batch;
      do {
        batch = await new Promise((res) => reader.readEntries(res, () => res([])));
        for (const e of batch) await walk(e, prefix + entry.name + '/');
      } while (batch.length);
    }
  };
  for (const e of entries) await walk(e, '');
  return out;
}

/* ---------------- export / share ---------------- */
async function downloadBlob(blob, name) {
  const u = URL.createObjectURL(blob);
  const a = el('a', { href: u, download: name, style: { display: 'none' } });
  document.body.append(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 4000);
}
async function shareOrDownload(blob, name) {
  const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
  if (canShareFiles() && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  await downloadBlob(file, name);
  return 'downloaded';
}
async function downloadNode(n) {
  try {
    if (n.kind === 'dir') return exportZip([n.id], n.name + '.zip', false);
    downloadBlob(await fs.readBlob(n.id), n.name);
  } catch (e) { toast(errMsg(e)); }
}
async function shareNodes(ids) {
  ids = ids.filter((id) => fs.get(id));
  if (!ids.length) return;
  try {
    if (ids.length === 1 && fs.get(ids[0]).kind === 'file') {
      const n = fs.get(ids[0]);
      await shareOrDownload(await fs.readBlob(n.id), n.name);
    } else {
      const name = ids.length === 1 ? fs.get(ids[0]).name + '.zip' : `${t('archiveName')} ${new Date().toISOString().slice(0, 10)}.zip`;
      await exportZip(ids, name, true);
    }
    if (S.selecting) setSelecting(false);
  } catch (e) { toast(errMsg(e)); }
}
async function exportZip(ids, name, share) {
  const files = fs.flatten(ids);
  if (!files.length) { toast(t('nothingToExport')); return; }
  const prog = files.length > 5 ? progressSheet(t('makingZip')) : null;
  try {
    const entries = [];
    for (const f of files) entries.push(f.dir ? { path: f.path, dir: true, mtime: f.node.mtime } : { path: f.path, blob: await fs.readBlob(f.node.id), mtime: f.node.mtime });
    const zip = await makeZip(entries, (d, tot) => prog?.set(d, tot, t('importProgress', { done: d, total: tot })));
    prog?.close();
    if (share) await shareOrDownload(zip, name); else await downloadBlob(zip, name);
  } catch (e) { prog?.close(); toast(errMsg(e)); }
}

/* backup = zip with all files + manifest.json describing favourites and dates */
async function backupAll() {
  const top = fs.children(ROOT).map((n) => n.id);
  const files = fs.flatten(top);
  if (!files.length) { toast(t('nothingToExport')); return; }
  const prog = progressSheet(t('makingBackup'));
  try {
    const entries = [];
    const manifest = { app: 'ios-file-manager', format: 1, version: APP_VERSION, created: new Date().toISOString(), items: [] };
    const walkMeta = (id, prefix) => {
      for (const c of fs.children(id)) {
        const p = prefix ? `${prefix}/${c.name}` : c.name;
        manifest.items.push({ path: p, kind: c.kind, mtime: c.mtime, fav: !!c.fav });
        if (c.kind === 'dir') walkMeta(c.id, p);
      }
    };
    walkMeta(ROOT, '');
    for (const f of files) entries.push(f.dir ? { path: 'files/' + f.path, dir: true, mtime: f.node.mtime } : { path: 'files/' + f.path, blob: await fs.readBlob(f.node.id), mtime: f.node.mtime });
    entries.unshift({ path: 'manifest.json', blob: new Blob([JSON.stringify(manifest, null, 1)], { type: 'application/json' }) });
    const zip = await makeZip(entries, (d, tot) => prog.set(d, tot, t('importProgress', { done: d, total: tot })));
    prog.close();
    const res = await shareOrDownload(zip, `${t('backupFileName')}-${new Date().toISOString().slice(0, 10)}.zip`);
    if (res !== 'cancelled') { settings.backupAt = Date.now(); saveSettings(); render(); toast(t('backupDone')); }
  } catch (e) { prog.close(); toast(errMsg(e)); }
}

async function restoreFrom(file) {
  if (!file) return;
  try {
    if (/\.json$/i.test(file.name) || file.type === 'application/json') {
      const folder = await fs.createFolder(ROOT, t('restoredOld'), { unique: true });
      const n = await importLegacyBackup(await file.text(), folder.id);
      render();
      toast(t('restoredN', { n }));
      return;
    }
    const entries = await readZip(file);
    const manEntry = entries.find((e) => e.path === 'manifest.json');
    let manifest = null;
    if (manEntry) { try { manifest = JSON.parse(await (await manEntry.read()).text()); } catch { manifest = null; } }
    if (!manifest || manifest.app !== 'ios-file-manager') {
      // A plain zip: extract into a new folder named after it.
      const folder = await fs.createFolder(ROOT, file.name.replace(/\.zip$/i, ''), { unique: true });
      await extractEntries(entries, folder.id);
      return;
    }
    const ok = await confirmSheet({ title: t('restoreTitle'), message: t('restoreText', { n: manifest.items.filter((i) => i.kind === 'file').length, date: new Date(manifest.created).toLocaleString(getLang()) }), okLabel: t('restore') });
    if (!ok) return;
    const meta = new Map(manifest.items.map((i) => [i.path, i]));
    const fileEntries = entries.filter((e) => e.path.startsWith('files/'));
    const prog = progressSheet(t('restoring'));
    const folderIds = new Map([['', ROOT]]);
    const ensure = async (dir) => {
      if (folderIds.has(dir)) return folderIds.get(dir);
      const parts = dir.split('/'); const name = sanitizeName(parts.pop());
      const parent = await ensure(parts.join('/'));
      const m = meta.get(dir);
      const f = await fs.ensureFolder(parent, name);
      if (m?.fav && !f.fav) await fs.setFav([f.id], true);
      folderIds.set(dir, f.id);
      return f.id;
    };
    let done = 0;
    for (const e of fileEntries) {
      const rel = e.path.slice(6).replace(/\/$/, '');
      if (!rel) continue;
      if (e.dir) { await ensure(rel); continue; }
      const parts = rel.split('/'); const name = sanitizeName(parts.pop());
      const parent = await ensure(parts.join('/'));
      const m = meta.get(rel);
      const n = await fs.writeFile(parent, name, await e.read(), { mtime: m?.mtime || e.mtime, silent: true });
      if (m?.fav) await fs.setFav([n.id], true);
      done++;
      prog.set(done, fileEntries.length, t('importProgress', { done, total: fileEntries.length }));
    }
    prog.close();
    render();
    toast(t('restoredN', { n: done }));
  } catch (e) {
    toast(e.code === 'quota' ? t('err.quota') : t('err.badBackup'));
    render();
  }
}

async function extractZip(n, entries) {
  const folder = await fs.createFolder(n.parent, n.name.replace(/\.zip$/i, ''), { unique: true });
  await extractEntries(entries, folder.id);
  closeViewer(true);
  goFolder(folder.id);
}
async function extractEntries(entries, destId) {
  const items = entries.filter((e) => !e.dir && e.supported && !/(^|\/)(__MACOSX|\.DS_Store)/.test(e.path));
  const prog = items.length > 3 ? progressSheet(t('extracting')) : null;
  const cache = new Map([['', destId]]);
  const ensure = async (dir) => {
    if (cache.has(dir)) return cache.get(dir);
    const parts = dir.split('/'); const name = sanitizeName(parts.pop());
    const id = (await fs.ensureFolder(await ensure(parts.join('/')), name)).id;
    cache.set(dir, id);
    return id;
  };
  let done = 0, skipped = entries.filter((e) => !e.dir && !e.supported).length;
  try {
    for (const e of entries.filter((x) => x.dir)) await ensure(e.path.replace(/\/$/, '').split('/').filter((p) => p && p !== '..').join('/'));
    for (const e of items) {
      const parts = e.path.split('/').filter((p) => p && p !== '..' && p !== '.');
      const name = sanitizeName(parts.pop());
      try {
        await fs.writeFile(await ensure(parts.join('/')), name, await e.read(), { mtime: e.mtime, silent: true });
        done++;
      } catch (err) { if (err.code === 'quota') throw err; skipped++; }
      prog?.set(done, items.length, t('importProgress', { done, total: items.length }));
    }
  } catch (err) { prog?.close(); toast(errMsg(err)); render(); return; }
  prog?.close();
  render();
  toast(t('extracted', { n: done }) + (skipped ? ' · ' + t('skippedN', { n: skipped }) : ''));
}

/* ---------------- menus ---------------- */
function itemMenu(n, anchor, e = {}) {
  const items = [];
  if (e.trash) {
    items.push({ icon: 'restore', label: t('restore'), action: () => doRestore([n.id]) });
    items.push({ icon: 'info', label: t('info'), action: () => infoSheet(n) });
    items.push('sep', { icon: 'trash', label: t('deleteForever'), danger: true, action: () => doPurge([n.id]) });
    openMenu(anchor, items, { label: n.name });
    return;
  }
  items.push({ icon: n.kind === 'dir' ? 'folder' : 'eye', label: t('open'), action: () => openNode(n) });
  if (S.query || S.section !== 'files') items.push({ icon: 'files', label: t('showInFolder'), action: () => { clearSearch(false); goFolder(n.parent); focusItem(n.id); } });
  items.push({ icon: 'share', label: n.kind === 'dir' ? t('shareZip') : t('share'), action: () => shareNodes([n.id]) });
  items.push({ icon: 'download', label: n.kind === 'dir' ? t('downloadZip') : t('download'), action: () => downloadNode(n) });
  items.push('sep');
  items.push({ icon: 'rename', label: t('rename'), action: () => renameDialog(n) });
  items.push({ icon: 'move', label: t('moveEllipsis'), action: () => moveDialog([n.id]) });
  items.push({ icon: 'copy', label: t('copyEllipsis'), action: () => copyDialog([n.id]) });
  items.push({ icon: 'duplicate', label: t('duplicate'), action: () => duplicateNode(n) });
  items.push({ icon: n.fav ? 'star-fill' : 'star', label: n.fav ? t('unfav') : t('fav'), action: () => toggleFav([n.id], !n.fav) });
  items.push({ icon: 'info', label: t('info'), action: () => infoSheet(n) });
  items.push({ icon: 'select', label: t('select'), action: () => { S.selecting = true; S.sel.add(n.id); updateSelectionUI(); } });
  items.push('sep', { icon: 'trash', label: t('delete'), danger: true, action: () => doTrash([n.id]) });
  openMenu(anchor, items, { label: n.name });
}

function addMenu(anchor) {
  const items = [
    { icon: 'import', label: t('importFiles'), action: () => $('#pickFiles').click() },
    { icon: 'folder-in', label: t('importFolder'), action: () => $('#pickFolder').click() },
    'sep',
    { icon: 'folder-plus', label: t('newFolder'), action: newFolder },
    { icon: 'file-plus', label: t('newText'), action: () => newTextFile('txt') },
    { icon: 'markdown', label: t('newNote'), action: () => newTextFile('md') },
  ];
  if (S.clipboard) items.push('sep', { icon: 'paste', label: t('pasteN', { n: S.clipboard.ids.length }), action: paste });
  openMenu(anchor, items, { label: t('add') });
}

function moreMenu(anchor) {
  const items = [];
  const sortable = !S.query && S.section !== 'recents' && S.section !== 'trash';
  items.push({ icon: settings.view === 'grid' ? 'list' : 'grid', label: settings.view === 'grid' ? t('viewList') : t('viewGrid'), action: toggleView });
  if (sortable) {
    items.push({ header: t('sortBy') });
    for (const k of ['name', 'date', 'size', 'kind']) items.push({ label: t('sort.' + k), checked: settings.sort === k, action: () => setSort(k) });
    items.push({ icon: 'sort', label: settings.dir > 0 ? t('descending') : t('ascending'), action: () => { settings.dir *= -1; saveSettings(); render(); } });
  }
  items.push('sep');
  items.push({ icon: 'select', label: t('selectAll'), action: selectAll });
  if (S.clipboard) items.push({ icon: 'paste', label: t('pasteN', { n: S.clipboard.ids.length }), action: paste });
  if (S.section === 'files' && S.folder !== ROOT) items.push({ icon: 'zip', label: t('exportFolderZip'), action: () => exportZip([S.folder], (fs.get(S.folder)?.name || 'folder') + '.zip', true) });
  if (S.section === 'trash') items.push({ icon: 'trash', label: t('emptyTrash'), danger: true, action: emptyTrash, disabled: !fs.trashed().length });
  items.push('sep');
  items.push({ icon: 'backup', label: t('backupNow'), action: backupAll });
  items.push({ icon: 'settings', label: t('settings'), action: settingsSheet });
  if (!isTouch()) items.push({ icon: 'keyboard', label: t('shortcuts'), action: shortcutsSheet });
  openMenu(anchor, items, { label: t('moreOptions') });
}

function sortMenu(anchor) {
  const items = ['name', 'date', 'size', 'kind'].map((k) => ({ label: t('sort.' + k), checked: settings.sort === k, action: () => setSort(k) }));
  items.push('sep', { icon: 'sort', label: settings.dir > 0 ? t('descending') : t('ascending'), action: () => { settings.dir *= -1; saveSettings(); render(); } });
  openMenu(anchor, items, { label: t('sortBy') });
}
function setSort(k) {
  if (settings.sort === k) settings.dir *= -1; else { settings.sort = k; settings.dir = k === 'date' || k === 'size' ? -1 : 1; }
  saveSettings();
  render();
}
function toggleView() { settings.view = settings.view === 'grid' ? 'list' : 'grid'; saveSettings(); render(); }

/* ---------------- sheets: info, settings, shortcuts ---------------- */
function infoSheet(n) {
  const kv = el('dl.kv');
  const add = (k, v) => { kv.append(el('dt', { text: k }), el('dd', { text: v })); };
  add(t('name'), n.name);
  add(t('kindLabel'), n.kind === 'dir' ? t('folder') : `${t('kind.' + kindOf(n.name))}${extOf(n.name) ? ' (.' + extOf(n.name) + ')' : ''}`);
  if (n.kind === 'dir') { const s = fs.folderSize(n.id); add(t('size'), `${fmtBytes(s.bytes, getLang())} · ${t('items', { n: s.count })}`); }
  else add(t('size'), `${fmtBytes(n.size, getLang())} (${n.size.toLocaleString(getLang())} B)`);
  add(t('where'), '/' + fs.pathOf(n.parent).map((x) => x.name).join('/'));
  add(t('modified'), new Date(n.mtime).toLocaleString(getLang()));
  add(t('added'), new Date(n.ctime).toLocaleString(getLang()));
  if (n.trashedAt) add(t('deleted'), new Date(n.trashedAt).toLocaleString(getLang()));
  openSheet({ title: t('info'), body: kv, actions: [{ label: t('ok'), primary: true }] });
}

async function settingsSheet() {
  const body = el('div');
  const segRow = (label, key, opts, onSet) => {
    const seg = el('div.seg', { role: 'group', 'aria-label': label });
    for (const [v, l] of opts) {
      const b = el('button', { type: 'button', text: l, 'aria-pressed': String(settings[key] === v) });
      b.addEventListener('click', () => {
        settings[key] = v; saveSettings();
        $$('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        onSet?.(v);
      });
      seg.append(b);
    }
    return el('div.opt', {}, el('span.grow', { text: label }), seg);
  };
  body.append(el('div.opt-list', {},
    segRow(t('language'), 'lang', [['auto', t('auto')], ['it', 'IT'], ['en', 'EN']], (v) => { setLang(v); applyStatic(); render(); topSheet()?.close(); settingsSheet(); }),
    segRow(t('theme'), 'theme', [['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]], applyTheme),
    segRow(t('glass'), 'glass', [['full', t('glassFull')], ['reduced', t('glassLess')]], applyTheme),
  ));

  // Storage
  const u = fs.usage();
  const est = await storageEstimate();
  let persisted = null;
  try { persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null; } catch { persisted = null; }
  const st = el('div.opt-list', { style: { padding: '12px 14px' } });
  st.append(el('div', { style: { fontWeight: '650' }, text: t('storage') }));
  st.append(el('p', { style: { margin: '4px 0 8px' }, text: t('usageDetail', { size: fmtBytes(u.bytes, getLang()), n: u.files, f: u.folders, trash: fmtBytes(u.trashBytes, getLang()) }) }));
  if (est && est.quota) {
    st.append(el('div.meter', { 'aria-hidden': 'true' }, el('i', { style: { width: Math.max(1, Math.min(100, (u.bytes / est.quota) * 100)) + '%' } })));
    st.append(el('p', { style: { margin: '8px 0 0', fontSize: '13px' }, text: t('quotaLine', { avail: fmtBytes(Math.max(0, est.quota - (est.usage || 0)), getLang()), site: fmtBytes(est.usage || 0, getLang()) }) }));
  }
  const pLine = el('p', { style: { margin: '10px 0 6px', fontSize: '14px' }, text: persisted ? t('persistOn') : t('persistOff') });
  st.append(pLine);
  if (!persisted && navigator.storage?.persist) {
    st.append(el('button.btn.small', { type: 'button', text: t('persistAsk'), onclick: async () => {
      let ok = false; try { ok = await navigator.storage.persist(); } catch {}
      pLine.textContent = ok ? t('persistOn') : t('persistDenied');
    } }));
  }
  body.append(st);

  // Backup
  const bk = el('div.opt-list', { style: { padding: '12px 14px' } },
    el('div', { style: { fontWeight: '650' }, text: t('backupTitle') }),
    el('p', { style: { margin: '4px 0 10px' }, text: settings.backupAt ? t('lastBackup', { when: relTime(settings.backupAt) }) : t('noBackupYet') }),
    el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
      el('button.btn.small.pri', { type: 'button', html: `${ico('backup')}<span>${escapeHtml(t('backupNow'))}</span>`, onclick: () => { topSheet()?.close(); backupAll(); } }),
      el('button.btn.small', { type: 'button', html: `${ico('restore')}<span>${escapeHtml(t('restoreBackup'))}</span>`, onclick: () => { topSheet()?.close(); $('#pickRestore').click(); } })));
  body.append(bk);

  // Old version data
  const mig = await fs.metaGet('migration', null);
  if (mig && mig.status === 'done' && mig.total && !mig.legacyRemoved && legacyPresent()) {
    const lg = el('div.opt-list', { style: { padding: '12px 14px' } },
      el('div', { style: { fontWeight: '650' }, text: t('legacyTitle') }),
      el('p', { style: { margin: '4px 0 10px' }, text: t('legacyText', { n: mig.copied, missing: mig.missing.length }) }),
      el('button.btn.small.danger', { type: 'button', text: t('legacyRemove'), onclick: async () => {
        const ok = await confirmSheet({ title: t('legacyRemoveTitle'), message: t('legacyRemoveText'), okLabel: t('legacyRemove'), danger: true });
        if (!ok) return;
        await removeLegacy();
        topSheet()?.close();
        toast(t('legacyRemoved'));
      } }));
    body.append(lg);
  }

  // Privacy + about
  body.append(el('div.opt-list', { style: { padding: '12px 14px' } },
    el('div', { style: { fontWeight: '650' }, html: `${ico('lock')} ${escapeHtml(t('privacyTitle'))}` }),
    el('p', { style: { margin: '6px 0 0' }, text: t('privacyText') })));
  body.append(el('p', { style: { fontSize: '13px', textAlign: 'center' }, html: `${escapeHtml(t('appName'))} ${APP_VERSION} · <a href="../../index.html" style="color:var(--accent)">${escapeHtml(t('backToPortfolio'))}</a>` }));
  openSheet({ title: t('settings'), body, actions: [{ label: t('done'), primary: true }] });
}

function shortcutsSheet() {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
  const rows = [
    [`${mod} F`, t('k.search')], ['↑ ↓', t('k.move')], ['Enter', t('k.open')], [`${mod} ↑`, t('k.up')],
    [`${mod} A`, t('k.selectAll')], ['Shift + click', t('k.range')], [`${mod} C / X / V`, t('k.clip')], [`${mod} D`, t('k.dup')],
    ['F2', t('k.rename')], ['Delete', t('k.delete')], ['Shift N', t('k.newFolder')], [`${mod} O`, t('k.import')],
    [`${mod} S`, t('k.save')], ['← →', t('k.prevNext')], ['Esc', t('k.close')], ['?', t('k.help')],
  ];
  const list = el('div.kbd-list');
  for (const [k, v] of rows) list.append(el('span', {}, el('kbd', { text: k })), el('span', { text: v }));
  openSheet({ title: t('shortcuts'), body: list, actions: [{ label: t('ok'), primary: true }] });
}

/* ---------------- focus helpers ---------------- */
function focusItem(id) {
  requestAnimationFrame(() => {
    const target = listHost.querySelector(`.row-main[data-id="${id}"], .card[data-id="${id}"]`);
    if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'nearest' }); }
  });
}
function focusables() { return $$('.row-main[data-id], .card[data-id]', listHost); }

/* ---------------- events ---------------- */
function bindEvents() {
  $('#backBtn').addEventListener('click', goUp);
  $('#selectBtn').addEventListener('click', () => setSelecting(!S.selecting));
  $('#moreBtn').addEventListener('click', (e) => moreMenu(e.currentTarget));
  $('#newBtn').addEventListener('click', (e) => addMenu(e.currentTarget));
  $('#fab').addEventListener('click', (e) => addMenu(e.currentTarget));
  $('#sortChip').addEventListener('click', (e) => sortMenu(e.currentTarget));
  $('#viewChip').addEventListener('click', toggleView);
  $('#sideImport').addEventListener('click', (e) => addMenu(e.currentTarget));
  $('#sideSettings').addEventListener('click', settingsSheet);
  $('#search').addEventListener('input', onSearchInput);
  $('#search').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { clearSearch(); e.currentTarget.blur(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); focusables()[0]?.focus(); }
  });
  $('#searchClear').addEventListener('click', () => { clearSearch(); $('#search').focus(); });
  for (const b of $$('[data-section]')) b.addEventListener('click', () => goSection(b.dataset.section));
  $('#pickFiles').addEventListener('change', (e) => { const items = filesFromInput(e.target.files, false); e.target.value = ''; importItems(items, S.section === 'files' ? S.folder : ROOT); });
  $('#pickFolder').addEventListener('change', (e) => { const items = filesFromInput(e.target.files, true); e.target.value = ''; importItems(items, S.section === 'files' ? S.folder : ROOT); });
  $('#pickRestore').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; restoreFrom(f); });

  // scroll: collapse title, minimise the tab bar going down, expand going up
  let lastY = 0, ticking = false;
  scroller.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scroller.scrollTop;
      $('#main').classList.toggle('scrolled', y > 44);
      document.body.classList.toggle('scrolled', y > 44);
      if (Math.abs(y - lastY) > 6) {
        app.classList.toggle('minimized', y > lastY && y > 80);
        lastY = y;
      }
      if ($('.row.swiped')) closeOtherSwipes(null);
    });
  }, { passive: true });

  // drag & drop: files from the OS import; items dragged inside move
  let dragDepth = 0, overlay = null;
  const isExternal = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  const dropTarget = (e) => e.target.closest?.('[data-drop], [data-section]');
  document.addEventListener('dragenter', (e) => {
    if (!isExternal(e)) return;
    dragDepth++;
    if (!overlay && !viewerOpen()) { overlay = el('div.drop-overlay', { text: t('dropHere') }); document.body.append(overlay); }
  });
  document.addEventListener('dragleave', (e) => {
    if (!isExternal(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth && overlay) { overlay.remove(); overlay = null; }
  });
  document.addEventListener('dragover', (e) => {
    e.preventDefault();
    $$('.drop-target').forEach((x) => x.classList.remove('drop-target'));
    if (isExternal(e)) { e.dataTransfer.dropEffect = 'copy'; return; }
    const tgt = dropTarget(e);
    if (tgt && (tgt.dataset.drop || tgt.dataset.section === 'trash' || tgt.dataset.section === 'files')) {
      (tgt.closest('.row') || tgt).classList.add('drop-target');
      e.dataTransfer.dropEffect = 'move';
    } else e.dataTransfer.dropEffect = 'none';
  });
  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    $$('.drop-target').forEach((x) => x.classList.remove('drop-target'));
    dragDepth = 0;
    if (overlay) { overlay.remove(); overlay = null; }
    if (isExternal(e)) {
      if (viewerOpen()) return;
      const tgt = dropTarget(e);
      const dest = tgt?.dataset.drop || (S.section === 'files' ? S.folder : ROOT);
      const items = await itemsFromDataTransfer(e.dataTransfer);
      importItems(items, dest);
      return;
    }
    let ids = [];
    try { ids = JSON.parse(e.dataTransfer.getData('application/x-fm-ids') || '[]'); } catch { ids = []; }
    if (!ids.length) return;
    const tgt = dropTarget(e);
    if (!tgt) return;
    if (tgt.dataset.section === 'trash') { doTrash(ids); return; }
    const dest = tgt.dataset.drop || (tgt.dataset.section === 'files' ? ROOT : null);
    if (dest == null || ids.includes(dest)) return;
    try { const m = await fs.move(ids, dest); if (S.selecting) setSelecting(false); render(); toast(t('moved', { n: m.length })); } catch (err) { toast(errMsg(err)); }
  });

  // keyboard
  document.addEventListener('keydown', onKey);
  // close swipe actions when tapping elsewhere
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.row.swiped')) closeOtherSwipes(null); }, { passive: true });

  // keep the bottom chrome above the on-screen keyboard
  const vv = window.visualViewport;
  if (vv) {
    const upd = () => {
      const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop);
      document.documentElement.style.setProperty('--kb', (kb > 80 ? kb : 0) + 'px');
    };
    vv.addEventListener('resize', upd);
    vv.addEventListener('scroll', upd);
  }
  window.addEventListener('hashchange', () => { restoreNav(); render(); });
  window.addEventListener('storage', (e) => { if (e.key === SETTINGS_KEY) location.reload(); });
}

function onKey(e) {
  if (viewerOpen() || topSheet() || document.querySelector('.menu')) return;
  const mod = e.metaKey || e.ctrlKey;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  const k = e.key.toLowerCase();
  if (mod && k === 'f') { e.preventDefault(); $('#search').focus(); $('#search').select(); return; }
  if (mod && k === 'o') { e.preventDefault(); $('#pickFiles').click(); return; }
  if (typing) return;
  const focused = document.activeElement?.closest?.('[data-id]');
  const fid = focused?.dataset.id;
  const targetIds = () => (S.sel.size ? [...S.sel] : fid ? [fid] : []);
  if (e.key === '/' ) { e.preventDefault(); $('#search').focus(); return; }
  if (e.key === '?') { shortcutsSheet(); return; }
  if (e.key === 'Escape') {
    if (S.selecting) setSelecting(false);
    else if (S.query) clearSearch();
    return;
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (settings.view === 'grid' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'))) {
    if (mod && e.key === 'ArrowUp') { e.preventDefault(); goUp(); return; }
    if (mod && e.key === 'ArrowDown' && fid) { e.preventDefault(); openNode(fs.get(fid)); return; }
    const list = focusables();
    if (!list.length) return;
    e.preventDefault();
    let i = list.findIndex((x) => x.dataset.id === fid);
    let step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
    if (settings.view === 'grid' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const cols = Math.max(1, Math.round(list[0].parentElement.clientWidth / (list[0].offsetWidth + 10)));
      step *= cols;
    }
    i = i < 0 ? 0 : Math.max(0, Math.min(list.length - 1, i + step));
    list[i].focus();
    if (e.shiftKey) { S.selecting = true; S.sel.add(list[i].dataset.id); updateSelectionUI(); }
    return;
  }
  if (e.key === 'Backspace' && !mod && !fid && S.section === 'files') { e.preventDefault(); goUp(); return; }
  if ((e.key === 'Delete' || (e.key === 'Backspace' && (mod || fid))) && targetIds().length) {
    e.preventDefault();
    if (S.section === 'trash') doPurge(targetIds()); else doTrash(targetIds());
    return;
  }
  if (mod && k === 'a') { e.preventDefault(); selectAll(); return; }
  if (mod && k === 'c' && targetIds().length) { e.preventDefault(); setClipboard(targetIds(), false); return; }
  if (mod && k === 'x' && targetIds().length && S.section !== 'trash') { e.preventDefault(); setClipboard(targetIds(), true); return; }
  if (mod && k === 'v' && S.clipboard) { e.preventDefault(); paste(); return; }
  if (mod && k === 'd' && fid) { e.preventDefault(); duplicateNode(fs.get(fid)); return; }
  if (e.key === 'F2' && targetIds().length === 1) { e.preventDefault(); renameDialog(fs.get(targetIds()[0])); return; }
  if (e.shiftKey && k === 'n' && !mod) { e.preventDefault(); newFolder(); return; }
  if (e.altKey && /^[1-4]$/.test(e.key)) { e.preventDefault(); goSection(['files', 'recents', 'favs', 'trash'][Number(e.key) - 1]); }
}

/* ---------------- start ---------------- */
async function start() {
  setLang(settings.lang);
  applyStatic();
  applyTheme();
  bindEvents();
  try {
    await fs.init();
  } catch (e) {
    listHost.append(el('div.banner.warn', { role: 'alert' }, el('span', { html: ico('warn') }), el('div', {}, el('b', { text: t('err.noStorageTitle') }), el('div', { text: t('err.noStorage') }))));
    console.warn(e);
    return;
  }
  // Migrate data from version 0.1.0 (kept untouched until the user removes it).
  try {
    const mig = await fs.metaGet('migration', null);
    if (legacyPresent() && (!mig || mig.status !== 'done')) {
      const prog = progressSheet(t('migrating'));
      const rec = await migrateLegacy({ onProgress: (d, tot) => prog.set(d, tot, t('importProgress', { done: d, total: tot })) });
      prog.close();
      if (rec && rec.total) {
        openSheet({
          title: t('migratedTitle'),
          body: el('div', {}, el('p', { text: t('migratedText', { n: rec.copied }) }),
            rec.missing.length ? el('p', { text: t('migratedMissing', { n: rec.missing.length, list: rec.missing.slice(0, 8).join(', ') }) }) : null),
          actions: [{ label: t('ok'), primary: true }],
        });
      }
    }
  } catch (e) {
    console.warn('migration', e);
    toast(t('err.migration'));
  }
  restoreNav();
  if (S.section === 'recents') await refreshRecents();
  render();
  fs.onChange(() => { estCache = null; });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  document.documentElement.classList.add('ready');
  window.__fm.ready = true;
}

start();
