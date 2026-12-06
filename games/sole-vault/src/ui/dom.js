/* Tiny DOM helpers: element builder, toasts, modal sheet, kinetic headings, card tiles. */
import { motion } from './spring.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

export function toast(text, { gold = false, ms = 3200 } = {}) {
  const el = h('div', { class: `toast${gold ? ' gold' : ''}`, role: 'status' }, text);
  $('#toasts').append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms);
}

let modalClose = null;
export function openModal(title, body, { onClose } = {}) {
  const m = $('#modal');
  $('#modal-title').textContent = title;
  const b = $('#modal-body');
  b.replaceChildren(...(Array.isArray(body) ? body : [body]));
  m.hidden = false;
  modalClose = onClose ?? null;
  setTimeout(() => $('#modal-close').focus(), 30);
}

export function closeModal() {
  const m = $('#modal');
  if (m.hidden) return;
  m.hidden = true;
  const fn = modalClose;
  modalClose = null;
  fn?.();
}

/** Splits a heading into letters that spring in one after another. */
export function kinetic(el, text) {
  el.setAttribute('aria-label', text);
  el.replaceChildren(...[...text].map((ch, i) => {
    const s = h('span', { class: 'ch', 'aria-hidden': 'true' }, ch === ' ' ? ' ' : ch);
    s.style.animationDelay = motion.reduced ? '0s' : `${i * 28}ms`;
    return s;
  }));
}

const RAR_COLOR = { GR: '#9aa0a6', QS: '#4fb3ff', T0: '#c0c7d1', COLLAB: '#ff5fd2', SAMPLE: '#3d7bff', FNF: '#e3b341', GRAIL: '#ffffff' };
const RAR_SHORT = { GR: 'GR', QS: 'QS', T0: 'T0', COLLAB: 'COLLAB', SAMPLE: 'SAMPLE', FNF: 'F&F', GRAIL: '1/1' };

/** A card tile. `thumbs` fills the image asynchronously. */
export function tile(app, sku, { owned = true, count = 0, extra = null, onClick = null, label = null } = {}) {
  const s = app.cat.get(sku);
  const cls = ['tile'];
  if (!owned) cls.push('locked');
  if (owned && ['COLLAB', 'FNF', 'GRAIL', 'T0'].includes(s.rarity)) cls.push('holo');
  if (owned && s.rarity === 'SAMPLE') cls.push('sample');
  if (owned && s.rarity === 'FNF') cls.push('fnf');
  if (owned && s.rarity === 'GRAIL') cls.push('grail');
  const img = h('img', { alt: '', loading: 'lazy', decoding: 'async' });
  const el = h(onClick ? 'button' : 'div', {
    class: cls.join(' '), type: onClick ? 'button' : null, style: { '--rc': owned ? RAR_COLOR[s.rarity] : '' },
    'aria-label': label ?? (owned ? `${s.name} ${s.colourway}, ${s.rarity}` : 'Not collected yet'),
    onclick: onClick,
  },
  img,
  h('span', { class: 'rar' }, RAR_SHORT[s.rarity]),
  count > 1 ? h('span', { class: 'count' }, `×${count}`) : null,
  extra,
  h('span', { class: 'meta' }, h('b', {}, owned ? s.name : '???'), h('small', {}, owned ? s.colourway : app.cat.packs.find((p) => p.id === s.theme).name)));
  app.thumbs.get(sku, owned ? app.flairOf(sku) : []).then((r) => { if (r) img.src = r.url; });
  el.addEventListener('pointermove', (e) => {
    if (motion.reduced) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--rx', `${x * 16}deg`);
    el.style.setProperty('--ry', `${-y * 16}deg`);
    el.style.setProperty('--hx', `${(x + 0.5) * 100}%`);
  });
  el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  return el;
}

export function rarityColor(r) { return RAR_COLOR[r]; }
