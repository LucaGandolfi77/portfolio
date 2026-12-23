// File viewer and editor. Content sits on calm surfaces; only the floating
// bars are glass. Imported HTML, SVG and Markdown can never run scripts here:
// Markdown is rendered from escaped text, SVG is shown through <img>, HTML only
// in a sandboxed iframe without allow-scripts, and the page CSP forbids inline
// and remote scripts anyway.
import * as fs from './fs.js';
import { t, getLang } from './i18n.js';
import { $, $$, el, ico, toast, openMenu, closeMenu, openSheet, confirmSheet, topSheet } from './ui.js';
import { kindOf, extOf, fmtBytes, escapeHtml, isTextKind } from './names.js';
import { highlightLines } from './highlight.js';
import { renderMarkdown } from './markdown.js';
import { parseCsv } from './csv.js';
import { readZip } from './zip.js';

const EDIT_LIMIT = 5 * 1024 * 1024;
const TEXT_LIMIT = 20 * 1024 * 1024;
const PREFS_KEY = 'pf.fileManager.viewer';
const prefs = Object.assign({ wrap: false, size: 14 }, (() => { try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'); } catch { return {}; } })());
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {} };

let V = null; // current viewer state
let ignorePop = false;

export function viewerOpen() { return !!V; }

window.addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; return; }
  if (V) {
    if (V.dirty) { history.pushState({ fmViewer: true }, ''); requestClose(); }
    else closeViewer(true, { fromPop: true });
  }
});

export function openViewer(node, opts = {}) {
  if (V) closeViewer(true, { keepHistory: true });
  const prevFocus = document.activeElement;
  const root = el('div.viewer', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'vName' });
  const closeBtn = el('button.ibtn', { type: 'button', 'aria-label': t('close'), html: ico('back') });
  const shareBtn = el('button.ibtn', { type: 'button', 'aria-label': t('share'), html: ico('share') });
  const moreBtn = el('button.ibtn', { type: 'button', 'aria-label': t('moreOptions'), 'aria-haspopup': 'menu', 'aria-expanded': 'false', html: ico('more') });
  const title = el('div.vtitle.glass', {}, el('b', { id: 'vName' }), el('span', { id: 'vSub' }));
  const bar = el('div.vbar', {}, el('div.capsule.glass.lens', {}, closeBtn), title, el('div.capsule.glass.lens', {}, shareBtn, moreBtn));
  const body = el('div.vbody', { id: 'vbody', tabindex: '-1' });
  const tools = el('div.vtools.glass', { role: 'toolbar', 'aria-label': t('tools') });
  root.append(body, bar, tools);
  document.body.append(root);
  document.getElementById('app').inert = true;
  V = { node, root, body, tools, opts, prevFocus, cleanups: [], dirty: false, mode: null, siblings: opts.siblings || [node] };
  closeBtn.addEventListener('click', () => requestClose());
  shareBtn.addEventListener('click', () => opts.actions?.share(V.node));
  moreBtn.addEventListener('click', () => viewerMenu(moreBtn));
  document.addEventListener('keydown', onKey, true);
  if (!opts.keepHistory) { try { history.pushState({ fmViewer: true }, ''); } catch {} }
  import('./lens.js').then((m) => m.setupLens());
  load(node, { edit: !!opts.edit });
  requestAnimationFrame(() => closeBtn.focus({ preventScroll: true }));
}

function setTitle() {
  const n = fs.get(V.node.id) || V.node;
  V.node = n;
  $('#vName', V.root).innerHTML = escapeHtml(n.name) + (V.dirty ? '<span class="dirty-dot" aria-label="' + escapeHtml(t('unsaved')) + '"></span>' : '');
  const pos = V.siblings.length > 1 ? `${V.siblings.findIndex((s) => s.id === n.id) + 1}/${V.siblings.length} · ` : '';
  $('#vSub', V.root).textContent = `${pos}${fmtBytes(n.size, getLang())}`;
  V.root.setAttribute('aria-label', n.name);
}

function cleanup() {
  for (const fn of V.cleanups.splice(0)) { try { fn(); } catch {} }
}

async function load(node, { edit = false, asText = false } = {}) {
  cleanup();
  V.node = node;
  V.dirty = false;
  V.mode = null;
  V.zoom = null; V.pdf = null; V.editor = null;
  V.body.innerHTML = '';
  V.body.scrollTop = 0;
  V.tools.innerHTML = '';
  V.tools.hidden = false;
  V.body.style.padding = '';
  setTitle();
  const kind = asText ? 'text' : kindOf(node.name);
  V.kind = kind;
  let blob;
  try { blob = await fs.readBlob(node.id); } catch (e) { showMissing(); return; }
  if (V?.node.id !== node.id) return;
  try {
    if (isTextKind(kind) || (kind === 'image' && extOf(node.name) === 'svg') || asText) await showText(blob, kind, { edit });
    else if (kind === 'image') showImage(blob);
    else if (kind === 'audio' || kind === 'video') showMedia(blob, kind);
    else if (kind === 'pdf') await showPdf(blob);
    else if (kind === 'archive') await showZip(blob);
    else showBinary(blob);
  } catch (e) {
    console.warn('viewer', e);
    V.body.innerHTML = '';
    showBinary(blob, t('err.cannotOpen'));
  }
}

function showMissing() {
  V.body.append(el('div.bin', {}, el('div.tile.k-file', { html: ico('warn') }), el('h2', { text: t('err.noContentTitle') }), el('p', { text: t('err.no-content') })));
  V.tools.hidden = true;
}

/* ---------------- toolbar helpers ---------------- */
function tbtn(icon, label, fn, { pressed, id, text } = {}) {
  const b = el('button.ibtn', { type: 'button', 'aria-label': label, title: label, html: ico(icon) + (text ? `<span class="lbl">${escapeHtml(text)}</span>` : '') });
  if (pressed != null) b.setAttribute('aria-pressed', String(!!pressed));
  if (id) b.id = id;
  b.addEventListener('click', fn);
  return b;
}
function segmented(options, current, onPick) {
  const seg = el('div.seg', { role: 'group' });
  for (const [v, label] of options) {
    const b = el('button', { type: 'button', text: label, 'aria-pressed': String(v === current) });
    b.addEventListener('click', () => { $$('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); onPick(v); });
    seg.append(b);
  }
  return seg;
}
function sep() { return el('span.vsep', { 'aria-hidden': 'true' }); }

/* ---------------- text, code, markdown, csv, html, svg ---------------- */
async function showText(blob, kind, { edit }) {
  const ext = extOf(V.node.name);
  if (blob.size > TEXT_LIMIT) {
    V.body.append(el('div.notice', { text: t('tooLargePreview', { size: fmtBytes(TEXT_LIMIT, getLang()) }) }));
    blob = blob.slice(0, 1024 * 1024);
  }
  V.text = await blob.text();
  V.original = V.text;
  V.editable = blob.size <= EDIT_LIMIT && V.node.size <= EDIT_LIMIT;
  const modes = [];
  if (kind === 'markdown') modes.push(['preview', t('preview')], ['source', t('source')]);
  else if (kind === 'csv') modes.push(['table', t('table')], ['source', t('source')]);
  else if (ext === 'html' || ext === 'htm') modes.push(['source', t('source')], ['preview', t('preview')]);
  else if (ext === 'svg') modes.push(['preview', t('preview')], ['source', t('source')]);
  V.modes = modes;
  if (edit && V.editable) { startEdit(); return; }
  renderTextMode(modes.length ? modes[0][0] : 'source');
}

function renderTextMode(mode) {
  V.mode = mode;
  V.body.innerHTML = '';
  V.body.style.padding = '';
  const ext = extOf(V.node.name);
  if (mode === 'preview' && V.kind === 'markdown') renderMarkdownView();
  else if (mode === 'preview' && ext === 'svg') renderSvgPreview();
  else if (mode === 'preview') renderHtmlPreview();
  else if (mode === 'table') renderCsvTable();
  else renderCode();
  textTools();
}

function textTools() {
  const tl = V.tools;
  tl.innerHTML = '';
  if (V.modes.length) {
    tl.append(segmented(V.modes, V.mode, (m) => renderTextMode(m)));
    tl.append(sep());
  }
  if (V.mode === 'source') {
    tl.append(tbtn('wrap', t('wrap'), () => { prefs.wrap = !prefs.wrap; savePrefs(); $('.code', V.body)?.classList.toggle('wrap', prefs.wrap); textTools(); }, { pressed: prefs.wrap }));
    tl.append(tbtn('zoom-out', t('smaller'), () => setSize(-1)));
    tl.append(tbtn('zoom-in', t('larger'), () => setSize(1)));
  }
  tl.append(tbtn('copy', t('copyText'), copyText));
  if (V.editable) tl.append(tbtn('rename', t('edit'), () => startEdit(), { text: t('edit'), id: 'editBtn' }));
}

function setSize(d) {
  prefs.size = Math.max(10, Math.min(24, prefs.size + d));
  savePrefs();
  V.root.style.setProperty('--code-size', prefs.size + 'px');
}

async function copyText() {
  try { await navigator.clipboard.writeText(V.text); toast(t('textCopied')); } catch { toast(t('err.clipboard')); }
}

function renderCode() {
  V.root.style.setProperty('--code-size', prefs.size + 'px');
  const pre = el('div.code' + (prefs.wrap ? '.wrap' : ''), { role: 'document', 'aria-label': V.node.name });
  V.body.append(pre);
  const lines = highlightLines(V.text, extOf(V.node.name), V.node.name);
  // Render in chunks so very long files stay responsive.
  let i = 0;
  const CHUNK = 2000;
  const addChunk = () => {
    const end = Math.min(lines.length, i + CHUNK);
    let html = '';
    for (; i < end; i++) html += `<div class="ln" data-n="${i + 1}"><span class="t">${lines[i] || ' '}</span></div>`;
    pre.insertAdjacentHTML('beforeend', html);
    if (i < lines.length) {
      const sentinel = el('div', { style: { height: '1px' } });
      pre.append(sentinel);
      const io = new IntersectionObserver((ents) => { if (ents[0].isIntersecting) { io.disconnect(); sentinel.remove(); addChunk(); } }, { root: V.body, rootMargin: '800px' });
      io.observe(sentinel);
      V.cleanups.push(() => io.disconnect());
    }
  };
  addChunk();
}

function renderMarkdownView() {
  const urls = [];
  const folder = V.node.parent;
  const resolveImage = (src) => {
    if (/^[a-z]+:/i.test(src) || src.startsWith('//')) return '';
    const parts = src.split('?')[0].split('/').filter((p) => p && p !== '.');
    let dir = folder;
    for (let k = 0; k < parts.length - 1; k++) {
      if (parts[k] === '..') { dir = fs.get(dir)?.parent ?? fs.ROOT; continue; }
      const sub = fs.children(dir).find((c) => c.kind === 'dir' && c.name === decodeURIComponent(parts[k]));
      if (!sub) return '';
      dir = sub.id;
    }
    const file = fs.children(dir).find((c) => c.kind === 'file' && c.name === decodeURIComponent(parts[parts.length - 1] || ''));
    if (!file || kindOf(file.name) !== 'image') return '';
    const marker = `fm-img:${file.id}`;
    urls.push(file.id);
    return marker;
  };
  const doc = el('article.doc.md', { lang: '' });
  doc.innerHTML = renderMarkdown(V.text, { resolveImage });
  // swap markers for blob URLs (read asynchronously)
  for (const img of $$('img[src^="fm-img:"]', doc)) {
    const id = img.getAttribute('src').slice(7);
    img.removeAttribute('src');
    fs.readBlob(id).then((b) => { const u = URL.createObjectURL(b); V?.cleanups.push(() => URL.revokeObjectURL(u)); img.src = u; }).catch(() => {});
  }
  // in-page anchors scroll inside the viewer
  doc.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    const target = doc.querySelector(`[id="${CSS.escape(a.getAttribute('href').slice(1))}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  V.body.append(el('div', { style: { padding: '0 12px' } }, doc));
}

function renderSvgPreview() {
  const blob = new Blob([V.text], { type: 'image/svg+xml' });
  showImage(blob, { keepTools: true });
}

function renderHtmlPreview() {
  V.body.append(el('div.notice', { text: t('htmlSandbox') }));
  const frame = el('iframe.html-frame', { sandbox: '', title: t('preview') + ': ' + V.node.name, referrerpolicy: 'no-referrer' });
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:">${V.text}`;
  frame.style.height = 'calc(100% - 60px)';
  V.body.append(frame);
}

function renderCsvTable() {
  const { rows, delimiter, truncated } = parseCsv(V.text, { delimiter: extOf(V.node.name) === 'tsv' ? '\t' : undefined, maxRows: 5001 });
  if (!rows.length) { renderCode(); return; }
  const cols = Math.max(...rows.slice(0, 200).map((r) => r.length));
  const table = el('table.csv');
  const head = rows[0];
  let html = '<thead><tr><th class="n" scope="col">#</th>';
  for (let c = 0; c < cols; c++) html += `<th scope="col">${escapeHtml(head[c] ?? '')}</th>`;
  html += '</tr></thead><tbody>';
  const max = Math.min(rows.length, 5001);
  for (let r = 1; r < max; r++) {
    html += `<tr><td class="n">${r}</td>`;
    for (let c = 0; c < cols; c++) {
      const v = rows[r][c] ?? '';
      html += `<td${/^-?[\d.,]+%?$/.test(v.trim()) ? ' style="text-align:right"' : ''} title="${escapeHtml(v)}">${escapeHtml(v)}</td>`;
    }
    html += '</tr>';
  }
  table.innerHTML = html + '</tbody>';
  const info = t('csvInfo', { rows: rows.length - 1, cols, sep: delimiter === '\t' ? 'Tab' : delimiter }) + (truncated || rows.length > 5001 ? ' · ' + t('csvTruncated', { n: 5000 }) : '');
  V.body.append(el('div.notice', { text: info }), el('div.table-wrap', {}, table));
}

/* ---------- editor with its own undo/redo ---------- */
function startEdit() {
  if (!V.editable) return;
  V.mode = 'edit';
  V.body.innerHTML = '';
  V.root.style.setProperty('--code-size', prefs.size + 'px');
  const ta = el('textarea.editor' + (prefs.wrap ? '.wrap' : ''), { spellcheck: V.kind === 'markdown' || V.kind === 'text' ? 'true' : 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': t('editing', { name: V.node.name }) });
  ta.value = V.text;
  V.body.append(ta);
  V.body.style.paddingBottom = `calc(var(--safe-b) + 92px + var(--kb))`;
  const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(V.body.clientHeight - 150, ta.scrollHeight + 20) + 'px'; };
  const undo = [], redo = [];
  let last = { v: ta.value, s: 0, e: 0 };
  let timer = 0;
  const snapshot = () => {
    if (ta.value === last.v) return;
    undo.push(last);
    if (undo.length > 300) undo.shift();
    redo.length = 0;
    last = { v: ta.value, s: ta.selectionStart, e: ta.selectionEnd };
    syncButtons();
  };
  const apply = (st) => { ta.value = st.v; ta.setSelectionRange(st.s, st.e); last = st; changed(); fit(); };
  const doUndo = () => { clearTimeout(timer); snapshot(); const st = undo.pop(); if (!st) return; redo.push({ v: ta.value, s: ta.selectionStart, e: ta.selectionEnd }); apply(st); syncButtons(); };
  const doRedo = () => { const st = redo.pop(); if (!st) return; undo.push({ v: ta.value, s: ta.selectionStart, e: ta.selectionEnd }); apply(st); syncButtons(); };
  const changed = () => {
    V.text = ta.value;
    const d = V.text !== V.original;
    if (d !== V.dirty) { V.dirty = d; setTitle(); }
    saveBtn.disabled = !V.dirty;
  };
  ta.addEventListener('input', (e) => {
    changed();
    clearTimeout(timer);
    if (e.inputType === 'insertFromPaste' || e.inputType === 'deleteByCut' || /\s/.test(e.data || '')) snapshot();
    else timer = setTimeout(snapshot, 500);
    fit();
  });
  ta.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) doRedo(); else doUndo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); e.stopPropagation(); doRedo(); }
  });
  ta.addEventListener('focus', () => setTimeout(() => ta.scrollIntoView({ block: 'nearest' }), 300));

  const tl = V.tools;
  tl.innerHTML = '';
  const doneBtn = tbtn('check', t('done'), () => finishEdit(), { text: t('done'), id: 'doneBtn' });
  const undoBtn = tbtn('undo', t('undo'), doUndo, { id: 'undoBtn' });
  const redoBtn = tbtn('redo', t('redo'), doRedo, { id: 'redoBtn' });
  const saveBtn = tbtn('download', t('save'), () => save(), { text: t('save'), id: 'saveBtn' });
  saveBtn.disabled = true;
  const syncButtons = () => { undoBtn.disabled = !undo.length && ta.value === last.v; redoBtn.disabled = !redo.length; };
  tl.append(doneBtn, sep(), undoBtn, redoBtn,
    tbtn('wrap', t('wrap'), (e) => { prefs.wrap = !prefs.wrap; savePrefs(); ta.classList.toggle('wrap', prefs.wrap); e.currentTarget.setAttribute('aria-pressed', String(prefs.wrap)); }, { pressed: prefs.wrap }),
    tbtn('zoom-out', t('smaller'), () => setSize(-1)), tbtn('zoom-in', t('larger'), () => setSize(1)), sep(), saveBtn);
  syncButtons();
  V.editor = { ta, snapshot };
  requestAnimationFrame(() => { fit(); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); });
}

async function save() {
  if (!V || V.mode !== 'edit') return true;
  try {
    const type = V.node.type && V.node.type.startsWith('text') ? V.node.type : 'text/plain';
    await fs.saveContent(V.node.id, new Blob([V.text], { type: type + ';charset=utf-8' }));
    V.original = V.text;
    V.dirty = false;
    setTitle();
    const sb = $('#saveBtn', V.tools); if (sb) sb.disabled = true;
    toast(t('saved'));
    V.opts.onChange?.();
    return true;
  } catch (e) {
    toast(e.code === 'quota' ? t('err.quota') : t('err.saveFailed'));
    return false;
  }
}

async function finishEdit() {
  if (V.dirty && !(await save())) return;
  renderTextMode(V.modes.length ? V.modes[0][0] : 'source');
}

/** Asks what to do with unsaved changes. Resolves true if it is fine to leave. */
async function guardDirty() {
  if (!V?.dirty) return true;
  return new Promise((resolve) => {
    let choice = 'cancel';
    openSheet({
      title: t('unsavedTitle'),
      body: el('p', { text: t('unsavedText', { name: V.node.name }) }),
      actions: [
        { label: t('discard'), danger: true, action: () => { choice = 'discard'; } },
        { label: t('save'), primary: true, action: () => { choice = 'save'; } },
      ],
      onClose: async () => {
        if (choice === 'save') resolve(await save());
        else if (choice === 'discard') { V.dirty = false; V.text = V.original; setTitle(); resolve(true); }
        else resolve(false);
      },
    });
  });
}

/* ---------------- images: pinch, wheel, double-tap zoom ---------------- */
function showImage(blob, { keepTools = false } = {}) {
  const url = URL.createObjectURL(blob);
  V.cleanups.push(() => URL.revokeObjectURL(url));
  const stage = el('div.imgstage.checker', { role: 'img', 'aria-label': V.node.name });
  const img = el('img', { alt: V.node.name, draggable: 'false' });
  img.style.maxWidth = 'none';
  img.style.maxHeight = 'none';
  stage.append(img);
  V.body.append(stage);
  let s = 1, tx = 0, ty = 0, fit = 1, natW = 1, natH = 1;
  const apply = () => { img.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`; if (zl) zl.textContent = Math.round((s / fit) * 100) + '%'; };
  const reset = () => {
    const W = stage.clientWidth, H = stage.clientHeight;
    fit = Math.min((W - 24) / natW, (H - 150) / natH, 1) || 1;
    s = fit; tx = (W - natW * s) / 2; ty = (H - natH * s) / 2 + 10;
    apply();
  };
  const zoomAt = (ns, px, py) => {
    ns = Math.max(fit * 0.5, Math.min(Math.max(fit * 10, 4), ns));
    tx = px - (px - tx) * (ns / s); ty = py - (py - ty) * (ns / s); s = ns; apply();
  };
  const settle = () => { if (s < fit) reset(); };
  img.onload = () => { natW = img.naturalWidth || 300; natH = img.naturalHeight || 300; img.width = natW; img.height = natH; reset(); };
  img.onerror = () => { stage.remove(); showBinary(blob, t('err.cannotOpen')); };
  img.src = url;
  const ro = new ResizeObserver(() => reset());
  ro.observe(stage);
  V.cleanups.push(() => ro.disconnect());
  // pointers
  const pts = new Map();
  let lastDist = 0, lastMid = null, lastTap = 0;
  stage.addEventListener('pointerdown', (e) => {
    stage.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; lastDist = Math.hypot(a.x - b.x, a.y - b.y); lastMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    if (e.pointerType !== 'mouse' && pts.size === 1) {
      const now = Date.now();
      if (now - lastTap < 300) { const r = stage.getBoundingClientRect(); zoomAt(s > fit * 1.05 ? fit : fit * 2.5, e.clientX - r.left, e.clientY - r.top); if (s === fit) reset(); lastTap = 0; }
      else lastTap = now;
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = stage.getBoundingClientRect();
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (lastDist) zoomAt(s * (d / lastDist), mid.x - r.left, mid.y - r.top);
      if (lastMid) { tx += mid.x - lastMid.x; ty += mid.y - lastMid.y; apply(); }
      lastDist = d; lastMid = mid;
    } else if (pts.size === 1) {
      tx += e.clientX - prev.x; ty += e.clientY - prev.y; apply();
    }
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) { lastDist = 0; lastMid = null; } if (!pts.size) settle(); };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('dblclick', (e) => { const r = stage.getBoundingClientRect(); if (s > fit * 1.05) reset(); else zoomAt(fit * 2.5, e.clientX - r.left, e.clientY - r.top); });
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX) * 2) zoomAt(s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), e.clientX - r.left, e.clientY - r.top);
    else { tx -= e.deltaX; ty -= e.deltaY; apply(); }
  }, { passive: false });
  V.zoom = { in: () => zoomAt(s * 1.4, stage.clientWidth / 2, stage.clientHeight / 2), out: () => { zoomAt(s / 1.4, stage.clientWidth / 2, stage.clientHeight / 2); settle(); }, fit: reset };
  let zl = null;
  if (keepTools) return;
  const tl = V.tools;
  tl.innerHTML = '';
  if (V.siblings.length > 1) tl.append(tbtn('back', t('previous'), () => step(-1)));
  tl.append(tbtn('zoom-out', t('zoomOut'), V.zoom.out));
  zl = el('span.pg', { 'aria-live': 'polite', text: '100%' });
  tl.append(zl, tbtn('zoom-in', t('zoomIn'), V.zoom.in), tbtn('fit', t('fit'), reset));
  if (V.siblings.length > 1) tl.append(tbtn('chev', t('next'), () => step(1)));
}

/* ---------------- audio / video ---------------- */
function showMedia(blob, kind) {
  const url = URL.createObjectURL(blob);
  V.cleanups.push(() => URL.revokeObjectURL(url));
  const wrap = el('div.media');
  if (kind === 'video') {
    const v = el('video', { controls: true, playsinline: true, preload: 'metadata', 'aria-label': V.node.name });
    v.src = url;
    v.addEventListener('error', () => wrap.replaceChildren(el('div.notice', { text: t('err.mediaFormat') })));
    wrap.append(v);
    V.cleanups.push(() => { v.pause(); v.removeAttribute('src'); v.load(); });
  } else {
    const a = el('audio', { controls: true, preload: 'metadata', 'aria-label': V.node.name });
    a.src = url;
    a.addEventListener('error', () => card.append(el('p', { text: t('err.mediaFormat') })));
    const card = el('div.audio-card', {}, el('div.tile.k-audio', { html: ico('audio') }), el('h2', { style: { fontSize: '18px', margin: '0 0 14px', overflowWrap: 'anywhere' }, text: V.node.name }), a);
    wrap.append(card);
    V.cleanups.push(() => { a.pause(); a.removeAttribute('src'); a.load(); });
  }
  V.body.append(wrap);
  V.tools.hidden = V.siblings.length < 2;
  if (V.siblings.length > 1) V.tools.append(tbtn('back', t('previous'), () => step(-1)), tbtn('chev', t('next'), () => step(1)));
}

/* ---------------- PDF (pdf.js, bundled, loaded on demand) ---------------- */
let pdfjsP = null;
function loadPdfJs() {
  if (!pdfjsP) {
    if (!Promise.withResolvers) {
      Promise.withResolvers = function () { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
    }
    pdfjsP = import('../vendor/pdfjs/pdf.min.mjs').then((m) => {
      const lib = m.GlobalWorkerOptions ? m : globalThis.pdfjsLib;
      lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
      return lib;
    }).catch((e) => { pdfjsP = null; throw e; });
  }
  return pdfjsP;
}

async function showPdf(blob) {
  const loading = el('div.notice', { text: t('loadingPdf') });
  V.body.append(loading);
  let lib;
  try { lib = await loadPdfJs(); } catch (e) { loading.textContent = t('err.pdfEngine'); return; }
  const data = new Uint8Array(await blob.arrayBuffer());
  const task = lib.getDocument({ data, isEvalSupported: false, disableFontFace: false, useSystemFonts: true });
  V.cleanups.push(() => { try { task.destroy(); } catch {} });
  let doc;
  try { doc = await task.promise; } catch (e) {
    loading.textContent = e?.name === 'PasswordException' ? t('err.pdfPassword') : t('err.pdfBroken');
    return;
  }
  if (!V || V.kind !== 'pdf') return;
  loading.remove();
  const nodeId = V.node.id;
  const first = await doc.getPage(1);
  const vp1 = first.getViewport({ scale: 1 });
  const ratio = vp1.height / vp1.width;
  const pagesBox = el('div.pdf-pages', { role: 'document', 'aria-label': V.node.name });
  V.body.append(pagesBox);
  let zoom = 1;
  const pageEls = [];
  const rendered = new Map(); // page -> {task}
  const widthFor = () => Math.min(V.body.clientWidth - 16, 900) * zoom;
  for (let p = 1; p <= doc.numPages; p++) {
    const d = el('div.pdf-page', { 'data-page': String(p), 'aria-label': t('pageN', { n: p }) });
    pageEls.push(d);
    pagesBox.append(d);
  }
  const sizeAll = () => { const w = widthFor(); for (const d of pageEls) { d.style.width = w + 'px'; d.style.height = (d.dataset.ratio ? Number(d.dataset.ratio) : ratio) * w + 'px'; } };
  sizeAll();
  let highlight = null; // {page, items:[index]}
  const renderPage = async (p) => {
    if (rendered.has(p)) return;
    const d = pageEls[p - 1];
    const job = { cancelled: false };
    rendered.set(p, job);
    try {
      const page = await doc.getPage(p);
      if (job.cancelled) return;
      const base = page.getViewport({ scale: 1 });
      d.dataset.ratio = String(base.height / base.width);
      const w = widthFor();
      d.style.height = (base.height / base.width) * w + 'px';
      const scale = (w / base.width) * Math.min(2, devicePixelRatio || 1);
      const vp = page.getViewport({ scale });
      const canvas = el('canvas', { 'aria-hidden': 'true' });
      canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
      const rt = page.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
      job.task = rt;
      await rt.promise;
      if (job.cancelled) return;
      d.replaceChildren(canvas);
      if (highlight && highlight.page === p) drawHighlights(p, page);
    } catch (e) { if (e?.name !== 'RenderingCancelledException') console.warn('pdf page', p, e); }
  };
  const unrender = (p) => { const j = rendered.get(p); if (!j) return; j.cancelled = true; try { j.task?.cancel(); } catch {} rendered.delete(p); pageEls[p - 1].replaceChildren(); };
  const io = new IntersectionObserver((ents) => {
    for (const en of ents) {
      const p = Number(en.target.dataset.page);
      if (en.isIntersecting) renderPage(p);
      else if (rendered.size > 6) unrender(p);
    }
  }, { root: V.body, rootMargin: '600px 0px' });
  pageEls.forEach((d) => io.observe(d));
  V.cleanups.push(() => { io.disconnect(); for (const p of [...rendered.keys()]) unrender(p); doc.destroy?.(); });

  // page indicator + memory
  let current = 1;
  const pg = el('span.pg', { 'aria-live': 'polite' });
  const updatePg = () => { pg.textContent = `${current} / ${doc.numPages}`; };
  let saveTimer = 0;
  const onScroll = () => {
    const mid = V.body.scrollTop + V.body.clientHeight / 3;
    let best = 1;
    for (const d of pageEls) { if (d.offsetTop <= mid) best = Number(d.dataset.page); else break; }
    if (best !== current) {
      current = best; updatePg();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => fs.metaSet('pdfpage:' + nodeId, current).catch(() => {}), 400);
    }
  };
  V.body.addEventListener('scroll', onScroll, { passive: true });
  V.cleanups.push(() => V.body.removeEventListener('scroll', onScroll));
  const goTo = (p, smooth = true) => { p = Math.max(1, Math.min(doc.numPages, p)); pageEls[p - 1].scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' }); current = p; updatePg(); };
  const setZoom = (z) => {
    const keep = current;
    zoom = Math.max(0.5, Math.min(4, z));
    for (const p of [...rendered.keys()]) unrender(p);
    sizeAll();
    goTo(keep, false);
    zl.textContent = Math.round(zoom * 100) + '%';
  };
  const ro = new ResizeObserver(() => { if (Math.abs((ro.w || 0) - V.body.clientWidth) > 20) { ro.w = V.body.clientWidth; setZoom(zoom); } });
  ro.w = V.body.clientWidth;
  ro.observe(V.body);
  V.cleanups.push(() => ro.disconnect());

  // search inside the PDF
  const textCache = new Map();
  const pageText = async (p) => {
    if (!textCache.has(p)) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      textCache.set(p, tc.items.map((it) => ({ str: it.str || '', transform: it.transform, width: it.width, height: it.height })));
    }
    return textCache.get(p);
  };
  let matches = [], mi = -1, searchBar = null;
  function drawHighlights(p, page) {
    const d = pageEls[p - 1];
    $$('.hl', d).forEach((x) => x.remove());
    const items = textCache.get(p);
    if (!items || !highlight) return;
    const base = page.getViewport({ scale: 1 });
    const k = d.clientWidth / base.width;
    for (const idx of highlight.items) {
      const it = items[idx];
      if (!it) continue;
      const [x, y] = base.convertToViewportPoint(it.transform[4], it.transform[5]);
      const h = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
      const box = el('div.hl');
      Object.assign(box.style, { left: x * k + 'px', top: (y - h) * k + 'px', width: Math.max(4, it.width * k) + 'px', height: h * k * 1.15 + 'px' });
      d.append(box);
    }
  }
  const showMatch = async () => {
    const m = matches[mi];
    if (!m) return;
    highlight = { page: m.page, items: matches.filter((x) => x.page === m.page).map((x) => x.item) };
    goTo(m.page);
    searchCount.textContent = `${mi + 1}/${matches.length}`;
    const page = await doc.getPage(m.page);
    if (rendered.has(m.page) && pageEls[m.page - 1].querySelector('canvas')) drawHighlights(m.page, page);
  };
  const searchCount = el('span.pg', { 'aria-live': 'polite' });
  const runSearch = async (q) => {
    q = q.trim().toLowerCase();
    $$('.hl', pagesBox).forEach((x) => x.remove());
    matches = []; mi = -1; highlight = null;
    if (!q) { searchCount.textContent = ''; return; }
    searchCount.textContent = t('searching');
    for (let p = 1; p <= doc.numPages; p++) {
      const items = await pageText(p);
      items.forEach((it, i) => { if (it.str.toLowerCase().includes(q)) matches.push({ page: p, item: i }); });
      if (!V || V.kind !== 'pdf') return;
    }
    if (!matches.length) { searchCount.textContent = t('noMatches'); return; }
    mi = matches.findIndex((m) => m.page >= current);
    if (mi < 0) mi = 0;
    showMatch();
  };
  const toggleSearch = () => {
    if (searchBar) { searchBar.remove(); searchBar = null; highlight = null; $$('.hl', pagesBox).forEach((x) => x.remove()); return; }
    const input = el('input', { type: 'search', placeholder: t('findInPdf'), 'aria-label': t('findInPdf'), enterkeyhint: 'search' });
    let timer = 0;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => runSearch(input.value), 300); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); if (matches.length) { mi = (mi + (e.shiftKey ? -1 : 1) + matches.length) % matches.length; showMatch(); } else runSearch(input.value); }
    });
    searchBar = el('div.pdf-search.glass', { role: 'search' }, el('span', { html: ico('search'), style: { paddingLeft: '8px', color: 'var(--text-3)', display: 'flex' } }), input, searchCount,
      tbtn('up', t('previousMatch'), () => { if (matches.length) { mi = (mi - 1 + matches.length) % matches.length; showMatch(); } }),
      tbtn('down', t('nextMatch'), () => { if (matches.length) { mi = (mi + 1) % matches.length; showMatch(); } }),
      tbtn('close', t('close'), toggleSearch));
    V.root.append(searchBar);
    input.focus();
  };
  V.pdf = { toggleSearch, zoomIn: () => setZoom(zoom + 0.25), zoomOut: () => setZoom(zoom - 0.25), goTo, next: () => goTo(current + 1), prev: () => goTo(current - 1) };
  V.cleanups.push(() => { searchBar?.remove(); });

  const zl = el('span.pg', { text: '100%' });
  V.tools.append(tbtn('up', t('prevPage'), () => goTo(current - 1)), pg, tbtn('down', t('nextPage'), () => goTo(current + 1)), sep(),
    tbtn('zoom-out', t('zoomOut'), () => setZoom(zoom - 0.25)), zl, tbtn('zoom-in', t('zoomIn'), () => setZoom(zoom + 0.25)), sep(),
    tbtn('search', t('findInPdf'), toggleSearch));
  updatePg();
  const remembered = await fs.metaGet('pdfpage:' + nodeId, 1);
  if (remembered > 1 && remembered <= doc.numPages) {
    requestAnimationFrame(() => { goTo(remembered, false); toast(t('resumedPage', { n: remembered })); });
  }
}

/* ---------------- zip ---------------- */
async function showZip(blob) {
  let entries;
  try { entries = await readZip(blob); } catch (e) { showBinary(blob, t('err.zip-invalid')); return; }
  const files = entries.filter((e) => !e.dir);
  const total = files.reduce((s, e) => s + e.size, 0);
  const box = el('div.zip-list');
  box.append(el('div.notice', { text: t('zipInfo', { n: files.length, size: fmtBytes(total, getLang()) }) + (entries.some((e) => !e.supported) ? ' · ' + t('zipUnsupported') : '') }));
  const list = el('div.list', { role: 'list' });
  for (const e of entries.slice(0, 500)) {
    const name = e.path.replace(/\/$/, '');
    const k = e.dir ? 'folder' : kindOf(name);
    const iconName = { folder: 'folder', code: 'code', text: 'text', markdown: 'markdown', csv: 'csv', image: 'image', pdf: 'pdf', audio: 'audio', video: 'video', archive: 'archive' }[k] || 'file';
    list.append(el('div.row', { role: 'listitem' }, el('div.row-main', { html: `<span class="tile k-${k}" aria-hidden="true">${ico(iconName)}</span><span class="meta"><div class="name"></div><div class="sub"></div></span>` })));
    const last = list.lastElementChild;
    last.querySelector('.name').textContent = name;
    last.querySelector('.sub').textContent = e.dir ? t('folder') : fmtBytes(e.size, getLang()) + (e.supported ? '' : ' · ' + t('zipCannot'));
  }
  if (entries.length > 500) list.append(el('div.notice', { text: t('andMore', { n: entries.length - 500 }) }));
  box.append(list);
  V.body.append(box);
  V.tools.append(tbtn('folder-in', t('extractAll'), () => V.opts.actions?.extractZip(V.node, entries), { text: t('extractAll'), id: 'extractBtn' }));
}

/* ---------------- anything else ---------------- */
function showBinary(blob, message) {
  const n = V.node;
  const k = kindOf(n.name);
  V.body.append(el('div.bin', {},
    el('div.tile.k-' + k, { html: ico({ binarchive: 'archive', image: 'image', video: 'video', audio: 'audio', pdf: 'pdf' }[k] || 'file') }),
    el('h2', { text: n.name }),
    el('p', { text: message || t('noPreview') }),
    el('p', { style: { fontSize: '14px' }, text: `${fmtBytes(n.size, getLang())} · ${n.type || 'application/octet-stream'}` }),
    el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' } },
      el('button.btn.pri', { type: 'button', html: `${ico('share')}<span>${escapeHtml(t('share'))}</span>`, onclick: () => V.opts.actions?.share(n) }),
      el('button.btn', { type: 'button', html: `${ico('text')}<span>${escapeHtml(t('openAsText'))}</span>`, onclick: () => load(n, { asText: true }) }))));
  V.tools.hidden = true;
}

/* ---------------- navigation inside the viewer ---------------- */
async function step(d) {
  const list = V.siblings;
  if (list.length < 2) return;
  if (!(await guardDirty())) return;
  const i = list.findIndex((s) => s.id === V.node.id);
  const next = list[(i + d + list.length) % list.length];
  const fresh = fs.get(next.id);
  if (!fresh) return;
  fs.touchRecent(fresh.id).catch(() => {});
  load(fresh);
}

function viewerMenu(anchor) {
  const n = fs.get(V.node.id) || V.node;
  const a = V.opts.actions || {};
  const items = [
    { icon: 'download', label: t('download'), action: () => a.download?.(n) },
    { icon: 'rename', label: t('rename'), action: async () => { await a.rename?.(n); setTitle(); } },
    { icon: 'move', label: t('moveEllipsis'), action: async () => { await a.move?.(n); setTitle(); } },
    { icon: 'duplicate', label: t('duplicate'), action: () => a.duplicate?.(n) },
    { icon: n.fav ? 'star-fill' : 'star', label: n.fav ? t('unfav') : t('fav'), action: () => a.fav?.(n) },
    { icon: 'info', label: t('info'), action: () => a.info?.(n) },
  ];
  if (!isTextKind(V.kind) && V.kind !== 'archive') items.push({ icon: 'text', label: t('openAsText'), action: () => load(n, { asText: true }) });
  if (isTextKind(V.kind) && V.editable && V.mode !== 'edit') items.push({ icon: 'rename', label: t('edit'), action: () => startEdit() });
  items.push('sep', { icon: 'trash', label: t('delete'), danger: true, action: async () => { if (await guardDirty()) a.trash?.(n); } });
  openMenu(anchor, items, { label: n.name });
}

async function requestClose() {
  if (!V) return;
  if (!(await guardDirty())) return;
  closeViewer(true);
}

export function closeViewer(force = false, { fromPop = false, keepHistory = false } = {}) {
  if (!V) return;
  if (!force && V.dirty) { requestClose(); return; }
  const cur = V;
  V = null;
  for (const fn of cur.cleanups.splice(0)) { try { fn(); } catch {} }
  document.removeEventListener('keydown', onKey, true);
  document.getElementById('app').inert = false;
  closeMenu();
  const root = cur.root;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) root.remove();
  else { root.classList.add('out'); setTimeout(() => root.remove(), 220); }
  if (!fromPop && !keepHistory && history.state?.fmViewer) { ignorePop = true; history.back(); }
  cur.opts.onChange?.();
  requestAnimationFrame(() => {
    const row = document.querySelector(`.row-main[data-id="${cur.node.id}"], .card[data-id="${cur.node.id}"]`);
    (row || (document.contains(cur.prevFocus) ? cur.prevFocus : null))?.focus({ preventScroll: false });
  });
}

function onKey(e) {
  if (!V || topSheet() || document.querySelector('.menu')) return;
  const mod = e.metaKey || e.ctrlKey;
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); if (V.mode === 'edit') save(); return; }
  if (mod && e.key.toLowerCase() === 'f' && V.pdf) { e.preventDefault(); V.pdf.toggleSearch(); return; }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (V.mode === 'edit') { finishEditOrAsk(); return; }
    // An open PDF search bar closes first; the viewer closes on the next Escape.
    if (V.pdf && V.root.querySelector('.pdf-search')) { V.pdf.toggleSearch(); return; }
    requestClose();
    return;
  }
  if (typing) return;
  if (e.key === 'ArrowLeft' && !mod) { if (V.siblings.length > 1) { e.preventDefault(); step(-1); } return; }
  if (e.key === 'ArrowRight' && !mod) { if (V.siblings.length > 1) { e.preventDefault(); step(1); } return; }
  if ((e.key === '+' || e.key === '=') && (V.zoom || V.pdf)) { e.preventDefault(); (V.zoom?.in || V.pdf.zoomIn)(); return; }
  if (e.key === '-' && (V.zoom || V.pdf)) { e.preventDefault(); (V.zoom?.out || V.pdf.zoomOut)(); return; }
  if (V.pdf && (e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); e.key === 'PageDown' ? V.pdf.next() : V.pdf.prev(); }
}

async function finishEditOrAsk() {
  if (!V.dirty) { renderTextMode(V.modes.length ? V.modes[0][0] : 'source'); return; }
  if (await guardDirty()) renderTextMode(V.modes.length ? V.modes[0][0] : 'source');
}
