// Create a fixed top bar with Home and Language buttons, and push page content down
if (!document.getElementById('site-top-bar')) {
  (function(){
    const BAR_HEIGHT = 36; // px

    // Resolve the site root from THIS script's own URL. Works identically on
    // GitHub Pages project sites (/portfolio/...), localhost subfolders and
    // custom domains — no depth guessing from location.pathname, no 404s.
    let SITE_ROOT = './';
    try {
      const src = (document.currentScript && document.currentScript.src) || '';
      if (src) SITE_ROOT = src.replace(/top_buttons\.js(\?.*)?$/, '');
    } catch (e) { /* fallback below keeps relative candidates */ }

    // Remove any legacy overlays and duplicate language selectors if present
    ['top-left','top-right','lang-top-left'].forEach(c => {
      document.querySelectorAll('.' + c).forEach(el => el.remove());
    });

    const bar = document.createElement('div');
    bar.id = 'site-top-bar';
    const left = document.createElement('div');
    const right = document.createElement('div');
    left.className = 'site-top-left';
    right.className = 'site-top-right';

    const style = document.createElement('style');
    style.textContent = `
      #site-top-bar { position: fixed; top: 0; left: 0; right: 0; height: ${BAR_HEIGHT}px; display: flex; align-items: center; justify-content: space-between; padding: 6px 12px; background: color-mix(in srgb, var(--c-bg, #0a0d0b) 84%, var(--c-accent, #b3e836) 16%); color: var(--c-accent, #b3e836); z-index: 9999; box-shadow: 0 1px 12px color-mix(in srgb, var(--c-accent, #b3e836) 12%, transparent); backdrop-filter: blur(12px); border-bottom: 1px solid color-mix(in srgb, var(--c-accent, #b3e836) 22%, transparent); }
      #site-top-bar .site-top-left, #site-top-bar .site-top-right { display:flex; align-items:center; gap:8px; }
      #site-top-bar .tb { padding: 5px 11px; border-radius: var(--radius-s, 8px); font-weight:700; font-size: 13px; line-height: 1.2; border: 1px solid color-mix(in srgb, var(--c-accent, #b3e836) 24%, transparent); cursor: pointer; background: color-mix(in srgb, var(--c-accent, #b3e836) 10%, transparent); color: var(--c-accent, #b3e836); transition: all 0.2s ease; backdrop-filter: blur(4px); }
      #site-top-bar .tb:hover { background: color-mix(in srgb, var(--c-accent, #b3e836) 20%, transparent); border-color: color-mix(in srgb, var(--c-accent, #b3e836) 45%, transparent); }
      body { --site-top-bar-height: ${BAR_HEIGHT}px; }
      #site-top-bar::after { content:''; position:absolute; top:0; left:0; right:0; height:2px; background:linear-gradient(90deg,transparent,var(--c-accent, #b3e836),var(--c-accent-strong, #7cbf1f),var(--c-accent, #b3e836),transparent); background-size:200% 100%; animation:topbar-shimmer 3s linear infinite; opacity:0.75; }
      @keyframes topbar-shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
      [data-theme="light"] #site-top-bar { background: color-mix(in srgb, var(--c-bg, #f6f7f3) 90%, var(--c-accent, #3d6a10) 10%); color: var(--c-accent, #3d6a10); border-bottom-color: color-mix(in srgb, var(--c-accent, #3d6a10) 20%, transparent); }
      [data-theme="light"] #site-top-bar .tb { background: color-mix(in srgb, var(--c-accent, #3d6a10) 8%, transparent); color: var(--c-accent, #3d6a10); border-color: color-mix(in srgb, var(--c-accent, #3d6a10) 20%, transparent); }
      [data-theme="light"] #site-top-bar .tb:hover { background: color-mix(in srgb, var(--c-accent, #3d6a10) 16%, transparent); border-color: color-mix(in srgb, var(--c-accent, #3d6a10) 40%, transparent); }
      [data-theme="light"] #site-top-bar select { background: color-mix(in srgb, var(--c-surface, #ffffff) 85%, transparent); border-color: color-mix(in srgb, var(--c-accent, #3d6a10) 22%, transparent); color: var(--c-accent, #3d6a10); }
    `;

    // Sync saved theme if theme-bootstrap.js was not loaded in <head>
    try {
      const savedStyle = localStorage.getItem('portfolio-style');
      const fixedLight = savedStyle === 'business' || savedStyle === 'newspaper' || savedStyle === 'fashion';
      const fixedDark = savedStyle === 'glass' || savedStyle === 'terminal' || savedStyle === 'arcade';
      if (!document.documentElement.hasAttribute('data-style') && savedStyle && savedStyle !== 'classic' && savedStyle !== 'desktop') {
        document.documentElement.setAttribute('data-style', savedStyle);
      }
      if (fixedLight) {
        document.documentElement.setAttribute('data-theme', 'light');
      } else if (fixedDark) {
        document.documentElement.removeAttribute('data-theme');
      } else if (localStorage.getItem('theme') === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
      }
    } catch (e) {}

    // Create a fresh exit button (don't reuse existing DOM nodes to avoid leftover event listeners)
    if (document.getElementById('siteExitBtn')) {
      const old = document.getElementById('siteExitBtn'); if (old.parentNode) old.parentNode.removeChild(old);
    }
    if (document.getElementById('exitTop')) {
      const old2 = document.getElementById('exitTop'); if (old2.parentNode) old2.parentNode.removeChild(old2);
    }
    // Always navigate to the resolved site home — deterministic on every host.
    function homeHref() {
      return SITE_ROOT + 'index.html';
    }

    const exitBtn = document.createElement('button');
    exitBtn.id = 'siteExitBtn';
    exitBtn.className = 'tb';
    exitBtn.textContent = '← Home';
    exitBtn.addEventListener('click', () => {
      try { sessionStorage.setItem('index_scroll', String(window.scrollY || window.pageYOffset || 0)); } catch(e){}
      window.location.href = homeHref();
    });

    // Create or reuse language selector (select with options like index.html)
    // Remove older site-wide language controls if present. A page's own
    // #langBtn belongs to that page (several games have one): leave it alone.
    ['siteLangBtn','siteLangSelect'].forEach(id => { const el = document.getElementById(id); if (el && el.parentNode) el.parentNode.removeChild(el); });

    function getLang() { try { return localStorage.getItem('site_lang') || (localStorage.getItem('lang') || 'en'); } catch (e) { return 'en'; } }
    function setLang(v){ try { localStorage.setItem('site_lang', v); localStorage.setItem('lang', v); } catch(e){} updateLangUI(); }

    // Build select element with language list (same options as index.html)
    const langSelect = document.createElement('select');
    langSelect.id = 'siteLangSelect';
    langSelect.className = 'tb';
    langSelect.setAttribute('aria-label', 'Select language');
    langSelect.title = 'Change language';
    const languages = [
      ['en','🇬🇧 EN'],['it','🇮🇹 IT'],['fr','🇫🇷 FR'],['es','🇪🇸 ES'],['zh','🇨🇳 中'],['ru','🇷🇺 RU'],['de','🇩🇪 DE'],['ja','🇯🇵 日本'],['sv','🇸🇪 SV'],['ar','🇸🇦 AR'],['he','🇮🇱 HE']
    ];
    languages.forEach(([code,label]) => {
      const o = document.createElement('option'); o.value = code; o.textContent = label; langSelect.appendChild(o);
    });
    langSelect.addEventListener('change', () => setLang(langSelect.value));
    async function loadTranslations(lang) {
      // The FIRST candidate (script-derived site root) is already correct on
      // every host — GitHub Pages project sites, Live Server, file:// previews.
      // The remaining entries are fallbacks for unusual hosting layouts.
      const candidates = [
        `${SITE_ROOT}i18n/${lang}.json`,
        './i18n/' + lang + '.json',
        '../i18n/' + lang + '.json',
        '../../i18n/' + lang + '.json'
      ];

      for (const path of candidates) {
        try {
          const res = await fetch(path);
          if (!res.ok) throw new Error('no translations at ' + path);
          const translations = await res.json();
          window.translations = translations;
          applyTranslations();
          if (langSelect) langSelect.disabled = false;
          return true;
        } catch (e) {
          // try next candidate
        }
      }

      console.warn('Translations not found for', lang);
      // Fallback to English and disable selector so user cannot pick unavailable languages
      if (lang !== 'en') {
        try { if (langSelect) langSelect.value = 'en'; } catch(e){}
        try { await loadTranslations('en'); } catch(e){}
      }
      if (langSelect) langSelect.disabled = true;
      return false;
    }

    function resolveKey(obj, key) {
      if (!obj || !key) return null;
      const parts = key.split('.');
      let value = obj;
      for (const p of parts) {
        if (value && typeof value === 'object' && p in value) value = value[p];
        else return null;
      }
      return value;
    }

    function applyTranslations() {
      if (!window.translations) return;
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        const value = resolveKey(window.translations, key);
        if (value === null || value === undefined) return;

        // Special handling for common attributes
        const lower = key.toLowerCase();
        if (el.tagName === 'TITLE' || lower.endsWith('page.title')) {
          try { document.title = value; } catch (e) {}
          return;
        }

        if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && lower.endsWith('.placeholder')) {
          try { el.placeholder = value; } catch (e) { el.setAttribute('placeholder', value); }
          return;
        }

        if (el.tagName === 'OPTION') {
          el.textContent = value;
          return;
        }

        // fallback: set textContent
        el.textContent = value;
      });
      document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const value = resolveKey(window.translations, el.getAttribute('data-i18n-placeholder'));
        if (value !== null && value !== undefined) el.setAttribute('placeholder', value);
      });
      document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
        const value = resolveKey(window.translations, el.getAttribute('data-i18n-aria-label'));
        if (value !== null && value !== undefined) el.setAttribute('aria-label', value);
      });
      try {
        window.dispatchEvent(new CustomEvent('portfolio:langchange', {
          detail: { lang: getLang(), translations: window.translations }
        }));
      } catch (e) {}
    }

    function updateLangUI() {
      const v = getLang() || 'en';
      try { langSelect.value = v; } catch(e){}
      document.documentElement.setAttribute('lang', v);
      document.documentElement.setAttribute('dir', (v === 'ar' || v === 'he') ? 'rtl' : 'ltr');
      loadTranslations(v);
    }

    // Theme toggle button for Classic style (hidden when a fixed-theme style is active)
    const activeStyle = document.documentElement.getAttribute('data-style');
    if (!activeStyle || activeStyle === 'classic') {
      const themeBtn = document.createElement('button');
      themeBtn.id = 'siteThemeToggle';
      themeBtn.className = 'tb';
      themeBtn.type = 'button';
      const syncThemeBtn = () => {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        themeBtn.textContent = isLight ? '🌙' : '☀️';
        themeBtn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
        themeBtn.title = isLight ? 'Dark theme' : 'Light theme';
      };
      themeBtn.addEventListener('click', () => {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        if (isLight) {
          document.documentElement.removeAttribute('data-theme');
          try { localStorage.setItem('theme', 'dark'); } catch (e) {}
        } else {
          document.documentElement.setAttribute('data-theme', 'light');
          try { localStorage.setItem('theme', 'light'); } catch (e) {}
        }
        syncThemeBtn();
      });
      syncThemeBtn();
      right.appendChild(themeBtn);
    }

    left.appendChild(exitBtn);
    right.appendChild(langSelect);
    bar.appendChild(style);
    bar.appendChild(left);
    bar.appendChild(right);

    // Insert bar before other content and push body content down
    document.body.insertBefore(bar, document.body.firstChild);
    // Ensure we don't overwrite existing inline padding; add to current paddingTop
    const currentPadding = parseInt(window.getComputedStyle(document.body).paddingTop || '0', 10) || 0;
    document.body.style.paddingTop = (currentPadding + BAR_HEIGHT) + 'px';

    // Accessibility: allow focus to first element
    exitBtn.setAttribute('aria-label', 'Return to home');
    if (langSelect) langSelect.setAttribute('aria-label', 'Select language');

    updateLangUI();
  })();
}
