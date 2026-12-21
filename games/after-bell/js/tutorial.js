/* How to play: a paged card over whatever screen is showing. Touch, mouse and keyboard (←/→ page, Enter next, Esc skip).
   Pages and lines live in strings.js under `tut`, so the i18n parity test covers every language. */
import { t, i18n, DICT } from './strings.js';
import { h } from './ui.js';

export const PAGES = ['goal', 'day', 'social', 'explore', 'battle', 'rhythm', 'save'];
const lines = (id) => Object.keys(DICT.en.tut.p[id]).filter((k) => /^l\d$/.test(k)).sort().map((k) => t(`tut.p.${id}.${k}`));

/** Opens the tutorial on top of the page. Resolves when the player finishes or skips it. */
export function openTutorial({ start = 0, onLang } = {}) {
  return new Promise((resolve) => {
    const prevFocus = document.activeElement;
    let i = Math.max(0, Math.min(PAGES.length - 1, start)), x0 = null;
    const card = h('div', { class: 'tut-card' });
    const root = h('div', { class: 'tut', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tut-h' }, card);
    const close = () => { removeEventListener('keydown', onKey, true); root.remove(); prevFocus?.focus?.(); resolve(); };
    const go = (d) => { const n = i + d; if (n < 0) return; if (n >= PAGES.length) { close(); return; } i = n; render(); };
    const render = () => {
      const id = PAGES[i], last = i === PAGES.length - 1;
      const next = h('button', { class: 'btn alt tut-next', onclick: () => go(1) }, last ? t('tut.done') : t('next') + ' →');
      card.replaceChildren(
        h('div', { class: 'tut-top' },
          h('span', { class: 'chip gold' }, t('tut.title')),
          h('span', { class: 'tut-count', 'aria-live': 'polite' }, t('tut.page', { n: i + 1, max: PAGES.length })),
          h('button', { class: 'tut-lang', 'aria-label': t('language'), onclick: () => { i18n.setLang(i18n.getLang() === 'en' ? 'it' : 'en'); onLang?.(); render(); } }, i18n.getLang() === 'en' ? 'IT' : 'EN'),
          h('button', { class: 'tut-skip', onclick: close }, last ? t('close') : t('skip'))),
        h('div', { class: 'tut-icon', 'aria-hidden': 'true' }, t(`tut.p.${id}.i`)),
        h('h2', { class: 'display', id: 'tut-h' }, t(`tut.p.${id}.t`)),
        h('ul', { class: 'tut-list' }, ...lines(id).map((l) => h('li', null, l))),
        h('div', { class: 'tut-bar', 'aria-hidden': 'true' }, h('i', { style: { width: Math.round((i + 1) / PAGES.length * 100) + '%' } })),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn pale', disabled: i === 0, onclick: () => go(-1) }, '← ' + t('back')), next));
      next.focus();
    };
    // Capture on window: the game's own listeners (dialog, dungeon, rhythm) never see a key while the tutorial is open.
    const onKey = (e) => {
      e.stopImmediatePropagation();
      const k = e.key, onBtn = e.target instanceof HTMLElement && e.target.tagName === 'BUTTON' && root.contains(e.target);
      if (k === 'Escape') { e.preventDefault(); close(); }
      else if (k === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (k === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if ((k === 'Enter' || k === ' ') && !onBtn) { e.preventDefault(); go(1); }   // on a button the browser clicks it
      else if (k === 'Tab') {                                                            // keep focus inside the card
        const f = [...root.querySelectorAll('button:not([disabled])')], at = f.indexOf(document.activeElement);
        e.preventDefault(); f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
      }
    };
    addEventListener('keydown', onKey, true);
    // swipe left / right on touch screens
    root.addEventListener('pointerdown', (e) => { x0 = e.pointerType === 'mouse' ? null : e.clientX; });
    root.addEventListener('pointerup', (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); });
    document.body.append(root); render();
  });
}
