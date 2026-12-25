/* How to play: a paged card over whatever screen is showing. Touch, mouse and keyboard (←/→ page, Enter next, Esc skip).
   Pages and lines live in strings.js under `tut`, so the i18n parity test covers every language. */
import { t, i18n, DICT } from './strings.js';
import { h } from './ui.js';

export const PAGES = ['goal', 'day', 'social', 'explore', 'battle', 'rhythm', 'save'];

/* One small diagram per page, drawn in the game's palette. No words inside, so nothing to translate. */
const N = '#14233f', Y = '#f7b500', R = '#c4412b', T = '#2ea89b', C = '#f4ead2', K = '#0e1424';
const ART = {
  goal: `<rect x="10" y="44" width="240" height="22" fill="${N}"/>${[...Array(10)].map((_, i) => `<rect x="${16 + i * 23.5}" y="50" width="18" height="10" fill="${i < 3 ? Y : C}"/>`).join('')}
    <path d="M86 44v-30l22 8-22 8" fill="${R}" stroke="${K}" stroke-width="2"/><path d="M180 44v-30l22 8-22 8" fill="${R}" stroke="${K}" stroke-width="2"/>
    <path d="M232 96c0-14 6-22 12-22s12 8 12 22z" transform="translate(-14 -2)" fill="${Y}" stroke="${K}" stroke-width="2"/><circle cx="236" cy="96" r="3" fill="${K}"/>
    <circle cx="30" cy="88" r="10" fill="${Y}" stroke="${K}" stroke-width="2"/><circle cx="54" cy="88" r="10" fill="${T}" stroke="${K}" stroke-width="2"/><circle cx="78" cy="88" r="10" fill="${R}" stroke="${K}" stroke-width="2"/>`,
  day: `${[['☀', Y, 'A B C'], ['🏫', T, ''], ['🌙', N, '']].map(([g, col, sub], i) => `<rect x="${10 + i * 84}" y="14" width="74" height="82" fill="${col}" stroke="${K}" stroke-width="3" transform="skewX(-6)"/><text x="${50 + i * 84}" y="58" font-size="30" text-anchor="middle">${g}</text>${sub ? `<text x="${48 + i * 84}" y="86" font-size="14" font-weight="900" text-anchor="middle" fill="${N}">${sub}</text>` : ''}`).join('')}
    <path d="M84 55h8M168 55h8" stroke="${K}" stroke-width="4"/>`,
  social: `${[0.8, 0.5, 0.65, 0.35, 0.55].map((v, i) => `<rect x="14" y="${12 + i * 18}" width="140" height="11" fill="${C}" stroke="${K}" stroke-width="2"/><rect x="14" y="${12 + i * 18}" width="${140 * v}" height="11" fill="${[Y, R, T, '#e98ab0', '#7aa7ff'][i]}"/>`).join('')}
    <circle cx="200" cy="40" r="20" fill="${C}" stroke="${K}" stroke-width="3"/><circle cx="230" cy="62" r="20" fill="${C}" stroke="${K}" stroke-width="3"/><path d="M216 18l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="${Y}" stroke="${K}" stroke-width="2"/>
    ${[1, 2, 3, 4, 5].map((r) => `<rect x="${176 + r * 11}" y="92" width="8" height="8" fill="${r <= 3 ? R : C}" stroke="${K}" stroke-width="1.5"/>`).join('')}`,
  explore: `<circle cx="40" cy="70" r="30" fill="none" stroke="${N}" stroke-width="3" opacity=".5"/><circle cx="52" cy="62" r="13" fill="${Y}" stroke="${K}" stroke-width="2"/>
    <path d="M190 54l60-26v52z" fill="${R}" opacity=".25"/><circle cx="190" cy="54" r="12" fill="${R}" stroke="${K}" stroke-width="2"/>
    <circle cx="120" cy="62" r="10" fill="${Y}" stroke="${K}" stroke-width="2"/><path d="M134 60q20-6 40-4" fill="none" stroke="${K}" stroke-width="3" stroke-dasharray="5 4"/><path d="M170 50l8 6-9 5" fill="none" stroke="${K}" stroke-width="3"/>`,
  battle: `<circle cx="40" cy="56" r="20" fill="${R}" stroke="${K}" stroke-width="2"/><text x="40" y="64" font-size="22" font-weight="900" fill="${C}" text-anchor="middle">?</text>
    <path d="M72 56h30" stroke="${K}" stroke-width="4"/><path d="M98 48l10 8-10 8" fill="none" stroke="${K}" stroke-width="4"/><text x="130" y="66" font-size="28" text-anchor="middle">⚡</text>
    <path d="M152 56h20" stroke="${K}" stroke-width="4"/><path d="M168 48l10 8-10 8" fill="none" stroke="${K}" stroke-width="4"/>
    <ellipse cx="214" cy="70" rx="24" ry="12" fill="${R}" stroke="${K}" stroke-width="2"/><rect x="188" y="20" width="62" height="20" fill="${Y}" stroke="${K}" stroke-width="2" transform="skewX(-10)"/><text x="215" y="35" font-size="14" font-weight="900" fill="${N}" text-anchor="middle">+1</text>`,
  rhythm: `${[Y, R, T, C].map((col, i) => `<rect x="${60 + i * 36}" y="4" width="34" height="74" fill="${N}" opacity="${0.75 + (i % 2) * 0.1}"/><rect x="${60 + i * 36}" y="84" width="34" height="22" fill="${col}" stroke="${K}" stroke-width="2"/><text x="${77 + i * 36}" y="100" font-size="13" font-weight="900" fill="${K}" text-anchor="middle">${'DFJK'[i]}</text>`).join('')}
    <rect x="60" y="62" width="142" height="4" fill="${Y}"/>${[[0, 16], [1, 40], [2, 26], [3, 58]].map(([l, y]) => `<rect x="${64 + l * 36}" y="${y}" width="26" height="10" rx="4" fill="${[Y, R, T, C][l]}" stroke="${K}" stroke-width="2"/>`).join('')}`,
  save: `<rect x="96" y="16" width="70" height="76" rx="6" fill="${N}" stroke="${K}" stroke-width="3"/><rect x="110" y="16" width="42" height="24" fill="${C}"/><rect x="108" y="58" width="46" height="30" fill="${Y}"/>
    <path d="M40 80V50l20-16 20 16v30z" fill="${C}" stroke="${K}" stroke-width="3"/><path d="M190 30a30 30 0 1 1-8 40" fill="none" stroke="${T}" stroke-width="5"/><path d="M176 62l6 10 10-6" fill="none" stroke="${T}" stroke-width="5"/>`,
};
const artOf = (id) => ART[id] ? `<svg viewBox="0 0 260 110" role="img" aria-hidden="true" focusable="false">${ART[id]}</svg>` : '';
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
        h('div', { class: 'tut-art', 'aria-hidden': 'true', html: artOf(id) }),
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
