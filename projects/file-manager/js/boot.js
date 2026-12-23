// Runs before first paint: applies theme, glass level and language so the page
// does not flash the wrong colours. Kept tiny and classic (non-module).
(function () {
  var s = {};
  try { s = JSON.parse(localStorage.getItem('pf.fileManager.settings') || '{}') || {}; } catch (e) { s = {}; }
  var d = document.documentElement;
  var dark = s.theme === 'dark' || ((!s.theme || s.theme === 'auto') && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  d.setAttribute('data-theme', dark ? 'dark' : 'light');
  d.setAttribute('data-glass', s.glass === 'reduced' ? 'reduced' : 'full');
  var lang = s.lang && s.lang !== 'auto' ? s.lang : null;
  if (!lang) { try { lang = localStorage.getItem('site_lang'); } catch (e) { lang = null; } }
  if (lang !== 'it' && lang !== 'en') lang = /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
  d.lang = lang;
})();
