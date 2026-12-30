/* Small DOM helpers: elements, sheets, toasts, icons. Text always goes in as text, never as HTML. */
import { t } from './i18n.js';

/** replaceChildren that ignores empty values. */
export const fill = (e, ...kids) => e.replaceChildren(...kids.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'style') Object.assign(e.style, v); else if (k === 'vars') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c); return e;
}
const P = {
  dress: 'M9 4a3 3 0 0 0 6 0l5 2.5-1.6 4L16 9.6V20H8V9.6l-2.4.9L4 6.5z', wardrobe: 'M5 3h14v17H5zM12 3v17M10 11v2M14 11v2M7 20v1.5M17 20v1.5', looks: 'M12 7.5a2 2 0 1 1 1.7-3M12 7.5 3.6 14a1 1 0 0 0 .6 1.8h15.6a1 1 0 0 0 .6-1.8zM8 15.8V20h8v-4.2', week: 'M4 6h16v14H4zM4 10h16M8 3.5V7M16 3.5V7M8 14h2.5M13.5 14H16', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', shuffle: 'M4 7h3.5c5 0 4.5 10 9.5 10h3M17 14l3 3-3 3M4 17h3.5c1.7 0 2.7-1.1 3.4-2.5M13.3 9.3C14 8 15 7 17 7h3M17 4l3 3-3 3', undo: 'M8 5 4 9l4 4M4 9h9a6 6 0 0 1 0 12h-3', person: 'M12 11a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM4.8 20.5c.6-4 3.3-6.3 7.2-6.3s6.6 2.3 7.2 6.3', share: 'M12 15V3.5M8 7l4-3.7L16 7M6 11H5v9.5h14V11h-1', check: 'M5 12.5l4.5 4.5L19 7.5', pause: 'M8.5 5v14M15.5 5v14', play: 'M7 4.5v15l12-7.5z', camera: 'M4 7.5h4l1.5-2.5h5L16 7.5h4V19H4zM12 16.3a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z', photos: 'M7 7V4h13v13h-3M4 7h13v13H4zM4 17l4-4 3 3 2-2 4 4', folder: 'M3.5 6h6l2 2.5h9V19h-17z', trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 13h8.4L17 7', left: 'M14.5 5 8 12l6.5 7', right: 'M9.5 5 16 12l-6.5 7', edit: 'M4 20l1-4.2L16 4.8l3.2 3.2L8.2 19z', spark: 'M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9z',
};
export const icon = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', P[n] || ''); s.append(p); return s; };
export const btn = (cls, ic, label, onclick, p = {}) => h('button', { type: 'button', class: cls, onclick, ...p }, ic && icon(ic), label && h('span', {}, label));
export const icb = (ic, label, onclick, p = {}) => h('button', { type: 'button', class: 'icb', 'aria-label': label, title: label, onclick, ...p }, icon(ic));

/** Row of choices; `value` is a string or an array for several answers. */
export function chips(label, list, value, onpick, { many = false, none = true, cls = '' } = {}) {
  let v = many ? [...(value || [])] : value; const box = h('div', { class: `chips ${cls}`, role: 'group', 'aria-label': label });
  const draw = () => { for (const b of box.children) b.setAttribute('aria-pressed', String(many ? v.includes(b.dataset.k) : v === b.dataset.k)); };
  for (const [k, text, dot] of list) box.append(h('button', { type: 'button', class: 'chip', 'data-k': k, onclick: () => { if (many) v = v.includes(k) ? v.filter((x) => x !== k) : [...v, k]; else v = v === k && none ? null : k; draw(); onpick(v); } }, dot && h('i', { class: 'dot', style: { background: dot } }), text)); draw(); return box;
}
export function slider(label, { min = -1, max = 1, step = 0.05, value = 0, oninput, onchange, fmt }) {
  const o = h('output', {}, fmt ? fmt(value) : ''), i = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value), 'aria-label': label, oninput: () => { if (fmt) o.textContent = fmt(+i.value); oninput?.(+i.value); }, onchange: () => onchange?.(+i.value) }); return h('label', { class: 'slider' }, h('span', {}, label), i, fmt && o);
}

let live = null;
export function say(text) { live ||= document.getElementById('live'); live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
let tm = 0;
export function toast(text, action) { const box = document.getElementById('toast'); clearTimeout(tm); box.replaceChildren(h('span', {}, text), action ? h('button', { type: 'button', onclick: () => { box.hidden = true; action[1](); } }, action[0]) : ''); box.hidden = false; tm = setTimeout(() => { box.hidden = true; }, action ? 8000 : 3200); }

/** Bottom sheet on phones, side panel on wide screens. Native <dialog>: focus stays inside, Escape closes. */
export function sheet(title, body, { full = false, foot, onclose, cls = '', soft = false } = {}) {
  const d = h('dialog', { class: `sheet ${full ? 'full' : ''} ${cls}`, 'aria-label': title }), close = () => d.close(), head = h('header', {}, h('h2', { tabindex: '-1', autofocus: true }, title), icb('x', t('close'), close)), main = h('div', { class: 'body' }, body);
  d.append(head, main); if (foot) d.append(h('footer', {}, foot)); d.addEventListener('close', () => { d.remove(); onclose?.(); }); if (!soft) d.addEventListener('click', (e) => { if (e.target === d) close(); }); document.body.append(d);
  if (soft) { d.show(); const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog:modal')) close(); }; document.addEventListener('keydown', esc); d.addEventListener('close', () => document.removeEventListener('keydown', esc)); } else d.showModal(); main.scrollTop = 0; return { d, main, close, set: (b) => main.replaceChildren(...[b].flat()), title: (s) => { head.firstChild.textContent = s; d.setAttribute('aria-label', s); }, foot: (f) => { d.querySelector('footer')?.remove(); if (f) d.append(h('footer', {}, f)); } };
}
export function ask(text, yes, danger = true) { return new Promise((ok) => { let r = false; const s = sheet(text, '', { cls: 'ask', onclose: () => ok(r), foot: [btn('btn', null, t('cancel'), () => s.close()), btn(`btn ${danger ? 'danger' : 'main'}`, null, yes, () => { r = true; s.close(); })] }); }); }

/** Object URLs for thumbnails, made once per garment and revoked when its picture changes. */
const urls = new Map();
export function dropUrl(k) { const u = urls.get(k); if (u) { u.then((x) => x && URL.revokeObjectURL(x)); urls.delete(k); } }
export function thumb(key, load, alt = '') { const i = h('img', { alt, decoding: 'async', draggable: false }); if (!urls.has(key)) urls.set(key, load().then((b) => (b ? URL.createObjectURL(b) : null)).catch(() => null)); urls.get(key).then((u) => { if (u) i.src = u; }); return i; }

export async function shareOrSave(blob, name) {
  const f = new File([blob], name, { type: blob.type }); if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const u = URL.createObjectURL(blob); h('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
