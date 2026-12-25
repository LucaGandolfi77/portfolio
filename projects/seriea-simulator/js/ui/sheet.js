// Panels that rise from the bottom, on top of <dialog>: focus stays inside,
// Escape works, screen readers know what is going on.
import { esc, t } from './i18n.js';
import { polish } from './glass.js';
export const h = (html) => { const e = document.createElement('template'); e.innerHTML = html.trim(); return e.content.firstElementChild; };
let n = 0;
/** o: { title, sub, html, actions:[{id,label,kind}], closable, cls, onMount(el, close) } → the chosen id, or null */
export function sheet(o) {
  return new Promise((done) => {
    const id = 'sh' + ++n, back = document.activeElement, d = h(`<dialog class="sheet ${o.cls || ''}" aria-labelledby="${id}"><div class="sheet-in glass lens"><header><div><h2 id="${id}" tabindex="-1">${o.title}</h2>${o.sub ? `<p class="sub">${o.sub}</p>` : ''}</div>${o.closable === false ? '' : `<button class="btn round x" data-x aria-label="${esc(t('ui.close'))}">${icon('x')}</button>`}</header><div class="sheet-body">${o.html || ''}</div>${o.actions?.length ? `<footer>${o.actions.map((a) => `<button class="btn ${a.kind || ''}" data-a="${a.id}">${a.label}</button>`).join('')}</footer>` : ''}</div></dialog>`);
    let shut = false; const close = (v) => { if (shut) return; shut = true; d.classList.add('out'); setTimeout(() => { d.close(); d.remove(); back?.isConnected && back.focus?.({ preventScroll: true }); done(v); }, document.documentElement.dataset.calm ? 0 : 190); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (o.closable !== false) close(null); });
    d.addEventListener('click', (e) => { if (e.target === d && o.closable !== false) return close(null); const a = e.target.closest('[data-a]'); if (a) return close(a.dataset.a); if (e.target.closest('[data-x]')) close(null); });
    document.body.append(d); d.showModal(); d.querySelector('h2').focus({ preventScroll: true }); o.onMount?.(d, close); polish(d);
  });
}
export const ask = (title, text, yes, no = t('ui.back')) => sheet({ title, html: `<p>${text}</p>`, actions: [{ id: 'no', label: no }, { id: 'yes', label: yes, kind: 'main' }] }).then((v) => v === 'yes');
let live; export function toast(msg) { live ??= h('<div class="toast glass" role="status" aria-live="polite"></div>'); (document.querySelector("dialog[open]") || document.body).append(live); live.textContent = msg; live.classList.add('on'); clearTimeout(live.t); live.t = setTimeout(() => live.classList.remove('on'), 2600); }

const P = { // our own line icons, 24 × 24
  x: 'M6 6l12 12M18 6 6 18', pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z', fast: 'M4 6l7 6-7 6zM13 6l7 6-7 6z', subs: 'M7 20V6M3.500 9.500 7 6l3.500 3.500M17 4v14M13.500 14.500 17 18l3.500-3.500', board: 'M4 4h16v16H4zM12 4v16M8 9l2 2M10 9l-2 2M16 13.500a1.500 1.500 0 1 0 0 .1',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100', cup: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 15v4M8 20h8', table: 'M4 6h16M4 12h16M4 18h16M9 4v16', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', team: 'M9 10a3 3 0 1 0 0-.1M3 20c0-4 3-6 6-6s6 2 6 6M16 11a2.500 2.500 0 1 0-1-4.800M17 14c2.500.500 4 2.500 4 6', market: 'M4 8h13l-3-3M20 16H7l3 3', train: 'M5 20l4-13h6l4 13M7.500 13h9M6 17h12', bell: 'M12 4c-4 0-5 3-5 7 0 3-1 4.500-2.500 6h15C18 15.500 17 14 17 11c0-4-1-7-5-7zM10.500 20h3', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', star: 'M12 4l2.400 5.200 5.600.600-4.200 3.800 1.200 5.600-5-2.900-5 2.900 1.200-5.600L4 9.800l5.600-.600z', share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', hand: 'M8 12V6.500a1.500 1.500 0 0 1 3 0V11V5a1.500 1.500 0 0 1 3 0v6V6.500a1.500 1.500 0 0 1 3 0V14c0 4-2.500 6.500-6 6.500-3 0-4.500-1.500-6-4L3.500 13c1-1.500 2.500-1 4.500 1z', news: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4', ball: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 8l3.800 2.800-1.500 4.400H9.700l-1.500-4.400z', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', even: 'M5 9h14M5 15h14',
};
export const icon = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k] || ''}"/></svg>`;
