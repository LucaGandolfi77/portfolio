/* De Rerum Gatta — localizzazione IT/EN.
   - `I18n.setLang('en' | 'it')` applica i testi inglesi di window.DATA_EN ai dati
     globali (mutandoli sul posto: main.js e i minigiochi continuano a leggere
     SEASONS, FLOWERS, LETTERS… senza cambiare API).
   - I testi statici di index.html portano `data-i18n-en` (e varianti -title,
     -aria, -placeholder): il testo italiano originale viene conservato al primo
     passaggio.
   - Nei JS: `L('italiano', 'English')` sceglie la stringa della lingua attiva. */
'use strict';

const I18n = (() => {
  const TARGETS = {
    SEASONS, FLOWERS, LETTERS, ONBOARDING, CITATION_NOTE, CHAPTERS, QUESTIONS,
    PURR_LEVELS, SKY_CONSTELLATIONS, CALENDAR_FLOWERS, MINIGAME_INFO, FAQ,
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  const BASE = {};
  Object.keys(TARGETS).forEach(key => { BASE[key] = clone(TARGETS[key]); });

  let lang = 'it';

  function merge(target, source) {
    Object.keys(source).forEach(key => {
      const next = source[key];
      const prev = target[key];
      if (Array.isArray(next)) {
        if (!Array.isArray(prev)) { target[key] = clone(next); return; }
        next.forEach((item, i) => {
          if (item && typeof item === 'object') {
            if (prev[i] && typeof prev[i] === 'object') merge(prev[i], item);
            else prev[i] = clone(item);
          } else if (typeof item === 'string') {
            prev[i] = item;
          }
        });
      } else if (next && typeof next === 'object') {
        if (prev && typeof prev === 'object') merge(prev, next);
        else target[key] = clone(next);
      } else {
        target[key] = next;
      }
    });
  }

  function restoreData() {
    Object.keys(TARGETS).forEach(key => {
      const target = TARGETS[key];
      const base = BASE[key];
      if (Array.isArray(target)) {
        target.length = 0;
        clone(base).forEach(item => target.push(item));
      } else {
        Object.keys(target).forEach(k => { delete target[k]; });
        const copy = clone(base);
        Object.keys(copy).forEach(k => { target[k] = copy[k]; });
      }
    });
  }

  function applyData(nextLang) {
    restoreData();
    const overlay = typeof window !== 'undefined' ? window.DATA_EN : undefined;
    if (nextLang === 'en' && overlay) {
      Object.keys(overlay).forEach(key => {
        const target = TARGETS[key];
        const source = overlay[key];
        if (!target || !source) return;
        if (Array.isArray(target)) {
          source.forEach((item, i) => {
            if (target[i] && item && typeof item === 'object') merge(target[i], item);
          });
        } else if (typeof source === 'object') {
          merge(target, source);
        }
      });
    }
  }

  function applyStatic(root) {
    if (typeof document === 'undefined') return;
    const scope = root || document;
    scope.querySelectorAll('[data-i18n-en]').forEach(el => {
      if (!el.dataset.i18nIt) el.dataset.i18nIt = el.textContent;
      el.textContent = lang === 'en' ? el.getAttribute('data-i18n-en') : el.dataset.i18nIt;
    });
    const attrs = [
      ['data-i18n-en-title', 'title', 'i18nItTitle'],
      ['data-i18n-en-aria', 'aria-label', 'i18nItAria'],
      ['data-i18n-en-placeholder', 'placeholder', 'i18nItPlaceholder'],
      ['data-i18n-en-content', 'content', 'i18nItContent'],
    ];
    attrs.forEach(([selector, attr, store]) => {
      scope.querySelectorAll('[' + selector + ']').forEach(el => {
        if (!el.dataset[store]) el.dataset[store] = el.getAttribute(attr) || '';
        const value = lang === 'en' ? el.getAttribute(selector) : el.dataset[store];
        if (value) el.setAttribute(attr, value);
      });
    });
  }

  function detect() {
    try {
      const saved = localStorage.getItem('lang') || localStorage.getItem('site_lang');
      if (saved === 'en' || saved === 'it') return saved;
    } catch (e) { /* storage unavailable */ }
    return 'it';
  }

  function setLang(next, opts) {
    const options = opts || {};
    lang = next === 'en' ? 'en' : 'it';
    applyData(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      applyStatic();
    }
    if (options.persist) {
      try {
        localStorage.setItem('lang', lang);
        localStorage.setItem('site_lang', lang);
      } catch (e) { /* storage unavailable */ }
    }
    return lang;
  }

  return {
    get lang() { return lang; },
    detect,
    setLang,
    applyData,
    applyStatic,
    L(it, en) { return lang === 'en' ? en : it; },
  };
})();
