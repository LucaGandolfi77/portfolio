/* Small DOM helpers: escaping, formatting, event delegation. */

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function money(v) {
  const sign = v < 0 ? '−' : '';
  const a = Math.abs(v);
  if (a >= 1e6) return `${sign}€${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M`;
  if (a >= 1e3) return `${sign}€${Math.round(a / 1e3)}K`;
  return `${sign}€${Math.round(a)}`;
}
export const signed = (v, f = x => x) => (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v));
export const pad2 = n => String(n).padStart(2, '0');
export const lookCode = (i, code) => `LOOK ${pad2(i + 1)} // ${code}`;

/* Delegate clicks on [data-act] inside root to handlers[act](el, event). */
export function bind(root, handlers) {
  root.onclick = e => {
    const el = e.target.closest('[data-act]');
    if (!el || !root.contains(el)) return;
    const fn = handlers[el.dataset.act];
    if (fn) fn(el, e);
  };
}

export const pressed = on => `aria-pressed="${on ? 'true' : 'false'}"`;
export const bar = (v, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div>`;
