// Small DOM helpers: elements, icons, glass tints, sheets.
import { scan, wake } from './glass.js';
import { springEl, isReduced } from './spring.js';
import { t } from './i18n.js';

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(3)) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
}
const P = {
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', next: 'M9 5l7 7-7 7',
  out: 'M9 5H5v14h14v-4M13 5h6v6M19 5l-9 9', share: 'M12 15V4M8 7.5L12 4l4 3.5M6 11v8h12v-8', undo: 'M9 14L4 9l5-5M4 9h9a6 6 0 010 12h-3',
  hint: 'M12 3a6 6 0 00-3.5 10.9V17h7v-3.1A6 6 0 0012 3zM9.5 20.5h5', check: 'M5 12.5l4.5 4.5L19 7.5', cross: 'M7 7l10 10M17 7L7 17',
  flag: 'M6 21V4h11l-2.5 4L17 12H6', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', cards: 'M8 4h11v13H8zM5 8v12h11', clock: 'M12 7v5l3.5 2M12 21a9 9 0 100-18 9 9 0 000 18z', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'
};
export function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico ' + cls); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[name]); s.append(p);
  return s;
}
export function art(cat, cls = '') { return h('img', { class: 'art ' + cls, src: `./assets/${cat}.webp`, alt: '', width: 160, height: 160, decoding: 'async', draggable: 'false' }); }

/** Colours poured into the glass: [r, g, b, amount]; CSS has the same values. */
const TINTS = {
  light: { primary: [0.60, 0.16, 0.04, 0.94], good: [0.40, 0.84, 0.60, 0.42], bad: [0.98, 0.62, 0.52, 0.42], goal: [1.0, 0.80, 0.34, 0.42] },
  dark: { primary: [1.0, 0.74, 0.36, 0.95], good: [0.05, 0.42, 0.27, 0.55], bad: [0.46, 0.12, 0.08, 0.55], goal: [0.42, 0.26, 0.02, 0.55] }
};
export function tint(el, name) {
  if (name) el.dataset.tint = name; else delete el.dataset.tint;
  el._tint = name ? TINTS[document.documentElement.dataset.theme]?.[name] : null;
  wake();
}
export function refreshTints(root = document) { for (const el of root.querySelectorAll('[data-glass]')) tint(el, el.dataset.tint); }

/** Glass button with a springy press. */
export function press(el) {
  el.addEventListener('pointerdown', () => { if (!el.disabled) { el._press = 1; springEl(el, null, { s: 0.965 }, { stiffness: 600, damping: 30 }); } });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { if (el._press) { el._press = 0; springEl(el, null, { s: 1 }, { stiffness: 420, damping: 14 }); } });
  return el;
}
export function btn(label, onclick, { ic = null, kind = '', glass = true, aria = null, cls = '' } = {}) {
  const el = h('button', { class: `btn ${cls} ${label ? '' : 'round'}`, type: 'button', onclick, 'aria-label': aria, 'data-glass': glass, 'data-tint': kind || null }, ic && icon(ic), label && h('span', { text: label }));
  return press(el);
}

// ---------- screens ----------
const app = () => document.getElementById('app');
/**
 * Panels rise into place one after another. Things you can tap only grow and
 * fade in: they never slide away from under a finger.
 */
export function enter(list) {
  if (isReduced()) return;
  list.forEach((el, i) => springEl(el, el.tagName === 'BUTTON' ? { s: 0.86, o: 0 } : { y: 28, s: 0.94, o: 0 }, {}, { delay: i * 0.03, stiffness: 220, damping: 19 }));
}
/** Swap the current screen; glass panels arrive one after another. */
export function show(screen, { focus = null, stagger = true } = {}) {
  app().replaceChildren(screen);
  refit(screen);
  refreshTints(screen);
  const list = [...screen.querySelectorAll('[data-glass]')];
  if (stagger) enter(list);
  (focus || screen.querySelector('h1,h2'))?.focus?.({ preventScroll: true });
}
/** Layout overflow only: offsets ignore the transforms of running springs. */
function overflows(screen) {
  let bottom = 0;
  for (const el of screen.querySelectorAll('[data-glass]')) {
    let y = el.offsetHeight;
    for (let n = el; n && n !== screen; n = n.offsetParent) { y += n.offsetTop; if (n.offsetParent === null || !screen.contains(n.offsetParent)) break; }
    bottom = Math.max(bottom, y);
  }
  return bottom > screen.clientHeight + 2;
}
/** Screens that scroll use CSS glass: a canvas cannot keep up with scrolling. */
export function refit(screen = app().firstElementChild) {
  if (!screen) return;
  // a picture squeezed to a speck is worse than none
  for (const el of screen.querySelectorAll('.pick .art, .here .art')) el.style.visibility = el.offsetHeight < 28 ? 'hidden' : '';
  const scrolls = screen.classList.contains('long') || overflows(screen);
  screen.classList.toggle('css-glass', scrolls);
  scan(scrolls ? null : screen);
}

// ---------- sheets ----------
let open = null;
export function sheet(title, body, { onclose = null, actions = [] } = {}) {
  closeSheet();
  const from = document.activeElement;
  const head = h('h2', { text: title, tabindex: '-1' });
  const dlg = h('dialog', { class: 'sheet', 'aria-label': title },
    h('div', { class: 'sheet-head' }, head, btn('', () => closeSheet(), { ic: 'close', glass: false, aria: t('close') })),
    h('div', { class: 'sheet-body' }, body),
    actions.length ? h('div', { class: 'sheet-foot' }, actions) : null);
  document.body.append(dlg);
  dlg.showModal();
  head.focus({ preventScroll: true });
  if (!isReduced()) springEl(dlg, { y: 60, o: 0 }, { y: 0, o: 1 }, { stiffness: 320, damping: 30 });
  open = { dlg, onclose, from };
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeSheet(); });
  wake();
  return dlg;
}
export function closeSheet() {
  if (!open) return;
  const { dlg, onclose, from } = open; open = null;
  dlg.close(); dlg.remove(); from?.isConnected && from.focus({ preventScroll: true }); onclose?.();
}
export function sheetOpen() { return !!open; }
export function say(text) { const l = document.getElementById('live'); l.textContent = ''; setTimeout(() => { l.textContent = text; }, 30); }
