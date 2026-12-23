// Small UI kit: icons, element builder, toasts, morphing menus, sheets.
import { t } from './i18n.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function ico(name, cls = '') {
  return `<svg class="ico ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
}

/** el('button.ibtn', {attrs}, children...) — children are nodes or text. */
export function el(spec, attrs = {}, ...kids) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') node.innerHTML = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) node.append(k.nodeType ? k : document.createTextNode(String(k)));
  return node;
}

const layer = () => document.getElementById('layer');
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function animateOut(node, cls = 'out', ms = 220) {
  return new Promise((resolve) => {
    if (reducedMotion()) { node.remove(); resolve(); return; }
    node.classList.add(cls);
    setTimeout(() => { node.remove(); resolve(); }, ms);
  });
}

/* ---------- live region ---------- */
export function announce(msg) {
  const live = document.getElementById('live');
  if (!live) return;
  live.textContent = '';
  setTimeout(() => { live.textContent = msg; }, 30);
}

/* ---------- toast ---------- */
let toastNode = null, toastTimer = 0;
export function toast(msg, { action, actionLabel, ms } = {}) {
  if (toastNode) { toastNode.remove(); toastNode = null; }
  clearTimeout(toastTimer);
  const node = el('div.toast.glass' + (action ? '' : '.solo'), { role: 'status' }, el('span.msg', { text: msg }));
  if (action) {
    node.append(el('button.ibtn', { type: 'button', text: actionLabel || t('undo'), onclick: () => { action(); hideToast(); } }));
  }
  layer().append(node);
  toastNode = node;
  announce(msg);
  toastTimer = setTimeout(hideToast, ms || (action ? 6500 : 2600));
  return node;
}
export function hideToast() {
  clearTimeout(toastTimer);
  if (toastNode) { const n = toastNode; toastNode = null; animateOut(n, 'out', 200); }
}

/* ---------- focus trap ---------- */
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
function trap(container, e) {
  if (e.key !== 'Tab') return;
  const items = $$(FOCUSABLE, container).filter((n) => n.offsetParent !== null || n === document.activeElement);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/* ---------- menus that morph out of their button ---------- */
let openMenuClose = null;
export function closeMenu() { if (openMenuClose) openMenuClose(); }

/**
 * items: [{ icon, label, action, danger, checked, disabled, hint } | 'sep' | { header }]
 * anchor: element or {x, y} point (for long-press menus).
 */
export function openMenu(anchor, items, { label } = {}) {
  closeMenu();
  const prevFocus = document.activeElement;
  const back = el('div.menu-back', { 'aria-hidden': 'true' });
  const menu = el('div.menu.glass', { role: 'menu', 'aria-label': label || '' });
  for (const it of items) {
    if (it === 'sep') { menu.append(el('div.sep', { role: 'separator' })); continue; }
    if (it.header) { menu.append(el('div.mh', { text: it.header })); continue; }
    const b = el('button.mi' + (it.danger ? '.danger' : ''), {
      type: 'button', role: it.checked != null ? 'menuitemradio' : 'menuitem',
      'aria-checked': it.checked != null ? String(!!it.checked) : null,
      'aria-disabled': it.disabled ? 'true' : null,
      html: `${it.icon ? ico(it.icon) : ''}<span>${escapeText(it.label)}</span>${it.checked ? ico('check', 'tick') : ''}`,
    });
    b.addEventListener('click', () => { close(); if (!it.disabled) setTimeout(() => it.action?.(), 10); });
    menu.append(b);
  }
  layer().append(back, menu);

  // Position near the anchor, inside the viewport; origin at the anchor for the morph.
  const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };
  const vw = innerWidth, vh = innerHeight;
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  let left = Math.min(Math.max(12, r.left + r.width / 2 - mw / 2), vw - mw - 12);
  if (r.right > vw * 0.6) left = Math.max(12, Math.min(r.right - mw, vw - mw - 12));
  else if (r.left < vw * 0.4) left = Math.max(12, Math.min(r.left, vw - mw - 12));
  let top = r.bottom + 8;
  if (top + mh > vh - 12) top = Math.max(12, r.top - mh - 8);
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  menu.style.setProperty('--ox', `${r.left + r.width / 2 - left}px`);
  menu.style.setProperty('--oy', `${(r.top + r.height / 2) - top}px`);
  if (anchor.setAttribute) anchor.setAttribute('aria-expanded', 'true');

  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    const mis = $$('.mi:not([aria-disabled="true"])', menu);
    const i = mis.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); mis[(i + 1) % mis.length]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); mis[(i - 1 + mis.length) % mis.length]?.focus(); }
    if (e.key === 'Home') { e.preventDefault(); mis[0]?.focus(); }
    if (e.key === 'End') { e.preventDefault(); mis[mis.length - 1]?.focus(); }
    trap(menu, e);
  };
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    openMenuClose = null;
    document.removeEventListener('keydown', onKey, true);
    back.remove();
    if (anchor.setAttribute) anchor.setAttribute('aria-expanded', 'false');
    animateOut(menu, 'out', 160);
    if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true });
  }
  back.addEventListener('pointerdown', (e) => { e.preventDefault(); close(); });
  document.addEventListener('keydown', onKey, true);
  openMenuClose = close;
  requestAnimationFrame(() => $('.mi:not([aria-disabled="true"])', menu)?.focus({ preventScroll: true }));
  return close;
}

function escapeText(s) { const d = document.createElement('span'); d.textContent = s ?? ''; return d.innerHTML; }

/* ---------- sheets (bottom sheet on phones, dialog on desktop) ---------- */
const sheetStack = [];
export function topSheet() { return sheetStack[sheetStack.length - 1] || null; }

/**
 * openSheet({ title, body: Node|string, actions: [{label, primary, danger, action(close) -> false to keep open}], onClose, closeLabel, dismissable })
 */
export function openSheet({ title, body, actions = [], onClose, dismissable = true, className = '' }) {
  closeMenu();
  const prevFocus = document.activeElement;
  const id = 'sh' + Math.random().toString(36).slice(2, 8);
  const back = el('div.sheet-back');
  const sheet = el('div.sheet.glass' + (className ? '.' + className : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id + 't' });
  const head = el('div.sheet-head',
    {},
    el('span', { style: { width: '44px' } }),
    el('h2', { id: id + 't', text: title || '' }),
    dismissable ? el('button.ibtn', { type: 'button', 'aria-label': t('close'), html: ico('close'), onclick: () => close() }) : el('span', { style: { width: '44px' } }),
  );
  const bodyNode = el('div.sheet-body');
  if (typeof body === 'string') bodyNode.innerHTML = body; else if (body) bodyNode.append(body);
  sheet.append(el('div.grabber', { 'aria-hidden': 'true' }), head, bodyNode);
  if (actions.length) {
    const row = el('div.sheet-actions');
    for (const a of actions) {
      const b = el('button.btn' + (a.primary ? '.pri' : '') + (a.danger ? '.danger' : ''), { type: 'button', text: a.label });
      b.addEventListener('click', async () => {
        const r = a.action ? await a.action(close) : undefined;
        if (r !== false) close();
      });
      if (a.id) b.id = a.id;
      row.append(b);
    }
    sheet.append(row);
  }
  layer().append(back, sheet);
  if (dismissable) back.addEventListener('click', () => close());

  // drag the grabber down to dismiss (phones)
  let startY = null;
  sheet.querySelector('.grabber').addEventListener('pointerdown', (e) => { if (!dismissable) return; startY = e.clientY; sheet.setPointerCapture(e.pointerId); });
  sheet.addEventListener('pointermove', (e) => { if (startY == null) return; const dy = Math.max(0, e.clientY - startY); sheet.style.transform = `translateY(${dy}px)`; });
  sheet.addEventListener('pointerup', (e) => {
    if (startY == null) return;
    const dy = e.clientY - startY; startY = null;
    if (dy > 90) close(); else sheet.style.transform = '';
  });

  const onKey = (e) => {
    if (topSheet() !== api) return;
    if (e.key === 'Escape' && dismissable) { e.preventDefault(); e.stopPropagation(); close(); return; }
    trap(sheet, e);
  };
  document.addEventListener('keydown', onKey, true);
  let closed = false;
  const api = { sheet, body: bodyNode, close };
  function close(result) {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    const i = sheetStack.indexOf(api);
    if (i >= 0) sheetStack.splice(i, 1);
    animateOut(back, 'out', 200);
    animateOut(sheet, 'out', 220);
    onClose?.(result);
    if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true });
  }
  sheetStack.push(api);
  requestAnimationFrame(() => {
    const f = $('input, textarea, select', bodyNode) || $('.sheet-actions .btn.pri', sheet) || $(FOCUSABLE, bodyNode) || $('.ibtn', head);
    f?.focus({ preventScroll: true });
    if (f && f.select && f.dataset.selectBase != null) {
      const v = f.value, dot = v.lastIndexOf('.');
      f.setSelectionRange(0, dot > 0 ? dot : v.length);
    }
  });
  return api;
}

/** Text prompt. validate(value) returns an error message or ''. Resolves value or null. */
export function promptText({ title, label, value = '', placeholder = '', okLabel, validate, selectBase = false }) {
  return new Promise((resolve) => {
    const input = el('input.field', { type: 'text', value, placeholder, 'aria-label': label || title, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done' });
    if (selectBase) input.dataset.selectBase = '';
    const errNode = el('div.field-err', { role: 'alert' });
    const wrap = el('div', {}, label ? el('p', { text: label }) : null, input, errNode);
    let done = false;
    const submit = (close) => {
      const v = input.value.trim();
      const msg = validate ? validate(v) : (v ? '' : ' ');
      if (msg) { errNode.textContent = msg.trim(); input.setAttribute('aria-invalid', 'true'); input.focus(); return false; }
      done = true;
      resolve(v);
      close();
      return true;
    };
    const api = openSheet({
      title, body: wrap,
      actions: [{ label: t('cancel') }, { label: okLabel || t('ok'), primary: true, action: (close) => (submit(close), false) }],
      onClose: () => { if (!done) resolve(null); },
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(api.close); } });
    input.addEventListener('input', () => { errNode.textContent = ''; input.removeAttribute('aria-invalid'); });
  });
}

export function confirmSheet({ title, message, okLabel, danger = false }) {
  return new Promise((resolve) => {
    let ok = false;
    openSheet({
      title, body: el('p', { text: message }),
      actions: [{ label: t('cancel') }, { label: okLabel || t('ok'), primary: true, danger, action: () => { ok = true; } }],
      onClose: () => resolve(ok),
    });
  });
}

/** Progress sheet: returns { set(done,total,label), close() }. */
export function progressSheet(title, { cancellable = false, onCancel } = {}) {
  const lbl = el('p', { text: '' });
  const bar = el('i');
  const body = el('div', {}, lbl, el('div.progress', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, bar));
  const api = openSheet({ title, body, dismissable: false, actions: cancellable ? [{ label: t('cancel'), action: () => { onCancel?.(); } }] : [] });
  return {
    set(done, total, label) {
      const pct = total ? Math.round((done / total) * 100) : 0;
      bar.style.width = pct + '%';
      bar.parentElement.setAttribute('aria-valuenow', String(pct));
      if (label != null) lbl.textContent = label;
    },
    close: () => api.close(),
  };
}
