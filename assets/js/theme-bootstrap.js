/* Shared pre-paint theme, style, and language bootstrap for subpages.
   Applies saved portfolio-style (excluding desktop/LucaOS which stays on index.html),
   light/dark data-theme, and document lang/dir before first paint. */
(function () {
  'use strict';
  var STYLES = {
    classic:   { theme: null },
    business:  { theme: 'light', fonts: 'family=Poppins:wght@500;600;700&family=Open+Sans:wght@400;600;700' },
    glass:     { theme: 'dark',  fonts: 'family=Space+Grotesk:wght@500;700&family=DM+Sans:wght@400;500;700' },
    terminal:  { theme: 'dark',  fonts: 'family=JetBrains+Mono:wght@400;700&family=IBM+Plex+Sans:wght@400;600' },
    arcade:    { theme: 'dark',  fonts: 'family=Press+Start+2P&family=VT323' },
    newspaper: { theme: 'light', fonts: 'family=Playfair+Display:ital,wght@0,700;0,900;1,400&family=Source+Serif+4:ital,wght@0,400;0,600;1,400' },
    fashion:   { theme: 'light', fonts: 'family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,700;1,6..96,400&family=Jost:wght@300;400;500' }
  };
  var d = document.documentElement;
  var style = null;
  var theme = null;
  var lang = null;
  try {
    var params = new URLSearchParams(location.search);
    var q = params.get('style') || (params.get('mode') === 'business' ? 'business' : null);
    if (q && Object.prototype.hasOwnProperty.call(STYLES, q)) {
      style = q;
      localStorage.setItem('portfolio-style', q);
    }
    if (!style) style = localStorage.getItem('portfolio-style');
    if (localStorage.getItem('theme') === 'light') theme = 'light';
    lang = localStorage.getItem('site_lang') || localStorage.getItem('lang');
    // If desktop mode is active on index.html, keep subpages in classic dark/light matching LucaOS theme
    if (style === 'desktop') {
      var lt = localStorage.getItem('lucaos-theme') || 'auto';
      if (lt === 'auto') lt = (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) ? 'lumen' : 'notte';
      theme = (lt === 'lumen' || lt === 'aqua') ? 'light' : null;
      style = 'classic';
    }
  } catch (e) { /* storage unavailable */ }

  if (!style || !Object.prototype.hasOwnProperty.call(STYLES, style)) style = 'classic';
  if (STYLES[style].theme) theme = STYLES[style].theme;

  if (theme === 'light') d.setAttribute('data-theme', 'light');
  else d.removeAttribute('data-theme');

  if (style !== 'classic') {
    d.setAttribute('data-style', style);
    if (STYLES[style].fonts && document.head) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.id = 'style-fonts-' + style;
      link.href = 'https://fonts.googleapis.com/css2?' + STYLES[style].fonts + '&display=swap';
      document.head.appendChild(link);
    }
  }

  if (lang) {
    d.setAttribute('lang', lang);
    d.setAttribute('dir', (lang === 'ar' || lang === 'he') ? 'rtl' : 'ltr');
  }
})();
