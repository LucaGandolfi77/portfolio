/* Pocket Tails: tiny DOM helpers (elements, toasts, bottom sheets, modals). */
import { t } from './strings.js';

export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

let toastTimer = 0;
export function toast(msg, ms = 1800) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), ms);
}
export function popText(x, y, text) {
  const el = h('div', { class: 'pop', text, style: `left:${x}px;top:${y}px` });
  $('#fx').append(el); setTimeout(() => el.remove(), 1100);
}

let sheetState = null;
export function openSheet({ title, tabs = null, tab = 0, render, onClose = null }) {
  const sheet = $('#sheet');
  sheetState = { title, tabs, tab, render, onClose };
  sheet.classList.remove('hidden'); draw();
  $('#sheet-close').focus({ preventScroll: true });
}
function draw() {
  const s = sheetState; if (!s) return;
  $('#sheet-title').textContent = typeof s.title === 'function' ? s.title() : s.title;
  const tabs = $('#sheet-tabs'); tabs.replaceChildren();
  if (s.tabs) s.tabs.forEach((tb, i) => tabs.append(h('button', { role: 'tab', 'aria-selected': String(i === s.tab), text: tb.label, onclick: () => { s.tab = i; draw(); } })));
  tabs.classList.toggle('hidden', !s.tabs);
  const body = $('#sheet-body'); body.replaceChildren(); const keep = body.scrollTop;
  body.append(s.render(s.tabs ? s.tabs[s.tab].id : null));
  body.scrollTop = keep;
}
export const redrawSheet = () => draw();
export function closeSheet() {
  const s = sheetState; sheetState = null; $('#sheet').classList.add('hidden');
  if (s && s.onClose) s.onClose();
}
export const sheetOpen = () => !!sheetState;

export function openModal(...nodes) { const c = $('#modal-card'); c.replaceChildren(...nodes); $('#modal').classList.remove('hidden'); const b = c.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
export function closeModal() { $('#modal').classList.add('hidden'); }
export const btn = (label, onclick, cls = 'btn') => h('button', { class: cls, text: label, onclick });
export function setupUi() {
  $('#sheet-close').addEventListener('click', closeSheet);
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && e.target.dataset.dismiss === '1') closeModal(); });
}
export { t };
