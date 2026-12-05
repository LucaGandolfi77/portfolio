/* Bilingual helper: every translatable value is a pair created with T(italian, english). */
window.I18n = (() => {
  const KEY = 'pp_lang';
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) {}
  const query = new URLSearchParams(location.search).get('lang');
  const pick = [query, stored, (navigator.language || 'it').slice(0, 2)].find(v => v === 'it' || v === 'en');
  let lang = pick || 'en';

  const T = (it, en) => ({ it, en });
  const L = v => (v && typeof v === 'object' && 'it' in v) ? v[lang] : v;

  function set(next) {
    if (next !== 'it' && next !== 'en') return;
    lang = next;
    try { localStorage.setItem(KEY, lang); } catch (e) {}
  }
  return { T, L, set, get lang() { return lang; } };
})();
