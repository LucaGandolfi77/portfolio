/* ============================================================
   Entrepreneur & Creative Layer JS:
   1. Interactive Project Blueprint Generator (#blueprint)
   2. Global ⌘K / Ctrl+K Command Palette ("The Brain")
   Desktop mode (data-style="desktop") is strictly untouched.
   ============================================================ */
(function () {
  'use strict';

  var SITE_ROOT = './';
  try {
    var curSrc = (document.currentScript && document.currentScript.src) || '';
    if (curSrc) SITE_ROOT = curSrc.replace(/assets\/js\/entrepreneur-layer\.js(\?.*)?$/, '');
  } catch (e) {}

  function isDesktopMode() {
    return document.documentElement.getAttribute('data-style') === 'desktop';
  }

  function currentLang() {
    try {
      return document.documentElement.getAttribute('lang')
        || localStorage.getItem('site_lang')
        || localStorage.getItem('lang')
        || 'en';
    } catch (e) { return 'en'; }
  }

  /* ============================================================
     1. INTERACTIVE PROJECT BLUEPRINT GENERATOR
     ============================================================ */
  var BLUEPRINTS = {
    ai: {
      code: 'BP-01 / AI PRODUCT',
      en: {
        title: 'Local-First AI Product Sprint',
        stack: 'WebGPU / ONNX / Python FastAPI + Streamed UI (Zero-bloat, privacy-first)',
        deliverable: 'Working live AI prototype with real-time inference, guardrails, and investor-ready demo flow.',
        twist: 'Runs locally in-browser where possible so demos never stall on API limits — and feels impossibly fast.'
      },
      it: {
        title: 'Sprint Prodotto AI Local-First',
        stack: 'WebGPU / ONNX / Python FastAPI + UI in streaming (veloce e privacy-first)',
        deliverable: 'Prototipo AI funzionante dal vivo con inferenza real-time e flusso demo pronto per investitori o clienti.',
        twist: 'Gira in locale nel browser dove possibile: demo istantanee, zero blocchi API e impatto immediato.'
      }
    },
    hardware: {
      code: 'BP-02 / HW + WEB',
      en: {
        title: 'Hardware-to-Cloud Interactive System',
        stack: 'STM32 / ESP32 / FreeRTOS + WebBluetooth / WebSerial / WebRTC Control Deck',
        deliverable: 'End-to-end connected hardware prototype paired with a live browser telemetry & control app.',
        twist: 'No app-store friction: pair the device straight from a browser URL and watch live sensor data come alive.'
      },
      it: {
        title: 'Sistema Connesso Hardware + Web',
        stack: 'STM32 / ESP32 / FreeRTOS + Dashboard WebBluetooth / WebSerial / WebRTC',
        deliverable: 'Prototipo hardware connesso end-to-end con app browser per telemetria e controllo in tempo reale.',
        twist: 'Zero attrito da app store: colleghi il dispositivo direttamente dal browser e controlli tutto live.'
      }
    },
    interactive: {
      code: 'BP-03 / VIRAL PRODUCT',
      en: {
        title: 'Unforgettable Interactive Brand Experience',
        stack: 'Vanilla JS / Canvas / WebGL / Camera Vision + Zero-dependency performance',
        deliverable: 'A shareable interactive web tool or launch microsite engineered to make people stop scrolling and send it to friends.',
        twist: 'Hidden micro-interactions and responsive motion that turn a marketing page into a product people actually play with.'
      },
      it: {
        title: 'Esperienza Interattiva & Lancio Virale',
        stack: 'Vanilla JS / Canvas / WebGL / Computer Vision + prestazioni fulminee',
        deliverable: 'Microsito o tool interattivo pensato per fermare lo scroll e farsi condividere spontaneamente.',
        twist: 'Micro-interazioni curate e dettagli inaspettati che trasformano una pagina brand in un prodotto memorabile.'
      }
    },
    game: {
      code: 'BP-04 / PLAYABLE',
      en: {
        title: 'Custom Playable Prototype / Arcade Lab',
        stack: 'HTML5 Canvas / Three.js / WebAudio Synth + Mobile-first PWA',
        deliverable: 'Instant-load browser game or gamified product onboarding with tactile sound and leaderboard hooks.',
        twist: 'Zero download, 60fps on mobile and desktop, with a subtle Easter egg that rewards curious players.'
      },
      it: {
        title: 'Prototipo Giocabile / Esperienza Arcade',
        stack: 'HTML5 Canvas / Three.js / WebAudio Synth + PWA mobile-first',
        deliverable: 'Gioco browser o onboarding gamificato a caricamento istantaneo con audio procedurale e classifiche.',
        twist: 'Zero download, 60fps su mobile e desktop, con Easter egg dedicati agli utenti più curiosi.'
      }
    }
  };

  var STAGE_META = {
    napkin:    { etaEn: '7–10 days · 0→1 Spike',      etaIt: '7–10 giorni · Spike 0→1',     noteEn: 'Focus: rapid proof-of-magic to validate with users or investors.', noteIt: 'Focus: proof-of-magic rapido da validare subito con utenti o investitori.' },
    prototype: { etaEn: '2–3 weeks · Ship v1',        etaIt: '2–3 settimane · Lancio v1',   noteEn: 'Focus: harden architecture, polish UX, and ship to real users.',    noteIt: 'Focus: consolidare architettura, rifinire UX e andare live.' },
    scale:     { etaEn: 'Ongoing · Advisory / Build', etaIt: 'Continuativo · Advisory',     noteEn: 'Focus: performance, AI/HW integration, and creative product velocity.', noteIt: 'Focus: performance, integrazione AI/HW e velocità di prodotto.' }
  };

  var VIBE_TWIST = {
    crisp:  { en: 'Clean Swiss-grade clarity — zero clutter, built for boardrooms and buyers.', it: 'Chiarezza svizzera — zero rumore, pensato per clienti e decisori.' },
    bold:   { en: 'High-contrast personality — unmistakable design that stands out in 3 seconds.', it: 'Personalità forte — design riconoscibile in 3 secondi.' },
    chaos:  { en: 'Controlled chaos — delightful surprises, kinetic details, and unforgettable charm.', it: 'Caos controllato — sorprese geniali, dettagli cinetici e fascino memorabile.' }
  };

  function initBlueprint() {
    var root = document.getElementById('blueprint');
    if (!root) return;

    var state = { type: 'ai', stage: 'napkin', vibe: 'bold' };
    var els = {
      code: root.querySelector('[data-bp-out="code"]'),
      eta: root.querySelector('[data-bp-out="eta"]'),
      title: root.querySelector('[data-bp-out="title"]'),
      stack: root.querySelector('[data-bp-out="stack"]'),
      deliverable: root.querySelector('[data-bp-out="deliverable"]'),
      twist: root.querySelector('[data-bp-out="twist"]'),
      mail: root.querySelector('[data-bp-mail]'),
      copy: root.querySelector('[data-bp-copy]')
    };

    function buildBriefText(isIt) {
      var bp = BLUEPRINTS[state.type][isIt ? 'it' : 'en'];
      var st = STAGE_META[state.stage];
      var vb = VIBE_TWIST[state.vibe][isIt ? 'it' : 'en'];
      var eta = isIt ? st.etaIt : st.etaEn;
      var note = isIt ? st.noteIt : st.noteEn;
      return [
        bp.title + ' (' + eta + ')',
        'Stack: ' + bp.stack,
        'Deliverable: ' + bp.deliverable + ' ' + note,
        'Twist: ' + bp.twist + ' ' + vb
      ].join('\n');
    }

    function render() {
      var isIt = currentLang().toLowerCase().indexOf('it') === 0;
      var bp = BLUEPRINTS[state.type];
      var copy = bp[isIt ? 'it' : 'en'];
      var st = STAGE_META[state.stage];
      var vb = VIBE_TWIST[state.vibe][isIt ? 'it' : 'en'];

      if (els.code) els.code.textContent = bp.code;
      if (els.eta) els.eta.textContent = isIt ? st.etaIt : st.etaEn;
      if (els.title) els.title.textContent = copy.title;
      if (els.stack) els.stack.textContent = copy.stack;
      if (els.deliverable) els.deliverable.textContent = copy.deliverable + ' ' + (isIt ? st.noteIt : st.noteEn);
      if (els.twist) els.twist.textContent = copy.twist + ' ' + vb;

      if (els.mail) {
        var subject = encodeURIComponent('Project Blueprint: ' + copy.title);
        var body = encodeURIComponent(
          (isIt ? 'Ciao Luca,\n\necco il blueprint generato sul tuo portfolio:\n\n' : 'Hi Luca,\n\nHere is the project blueprint I generated on your portfolio:\n\n')
          + buildBriefText(isIt)
          + (isIt ? '\n\nParliamone!' : '\n\nLet’s talk!')
        );
        els.mail.setAttribute('href', 'mailto:luca.gandolfi7@hotmail.com?subject=' + subject + '&body=' + body);
      }

      root.querySelectorAll('.bp-pill').forEach(function (btn) {
        var grp = btn.getAttribute('data-bp-group');
        var val = btn.getAttribute('data-bp-value');
        btn.setAttribute('aria-pressed', state[grp] === val ? 'true' : 'false');
      });
    }

    root.addEventListener('click', function (e) {
      var pill = e.target.closest('.bp-pill');
      if (pill) {
        var grp = pill.getAttribute('data-bp-group');
        var val = pill.getAttribute('data-bp-value');
        if (grp && val) { state[grp] = val; render(); }
        return;
      }
      if (els.copy && e.target.closest('[data-bp-copy]')) {
        var isIt = currentLang().toLowerCase().indexOf('it') === 0;
        var text = buildBriefText(isIt);
        var prev = els.copy.textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            els.copy.textContent = isIt ? '✓ Copiato!' : '✓ Copied!';
            setTimeout(function () { els.copy.textContent = prev; }, 1800);
          }).catch(function () {});
        }
      }
    });

    // Venture cards can pre-select a blueprint track and scroll smoothly to #blueprint
    document.querySelectorAll('[data-bp-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var preset = btn.getAttribute('data-bp-preset');
        if (preset && BLUEPRINTS[preset]) {
          state.type = preset;
          render();
        }
      });
    });

    window.addEventListener('portfolio:langchange', render);
    var langSel = document.getElementById('langSelect');
    if (langSel) langSel.addEventListener('change', function () { setTimeout(render, 60); });
    render();
  }

  /* ============================================================
     2. GLOBAL COMMAND PALETTE (⌘K / Ctrl+K) — "THE BRAIN"
     ============================================================ */
  function buildCommandItems() {
    var items = [
      { icon: '⚡', title: 'Build With Me — Venture Sprints', sub: '0→1 Prototypes, Interactive Products, HW+AI', badge: 'Section', href: SITE_ROOT + 'index.html#ventures' },
      { icon: '🧭', title: 'Project Blueprint Generator', sub: 'Generate a custom sprint brief in 10 seconds', badge: 'Tool', href: SITE_ROOT + 'index.html#blueprint' },
      { icon: '🚀', title: 'Projects Archive', sub: 'Browse all 100+ browser tools & AI experiments', badge: 'Page', href: SITE_ROOT + 'projects.html' },
      { icon: '🎮', title: 'Games Archive', sub: 'Browse all 150+ browser games & simulations', badge: 'Page', href: SITE_ROOT + 'games.html' },
      { icon: '📄', title: 'Download CV (PDF)', sub: 'Luca Gandolfi — Full-Stack, Embedded & AI', badge: 'CV', href: SITE_ROOT + 'assets/CV_Gandolfi_Luca.pdf', external: true },
      { icon: '📝', title: 'Blog', sub: 'Articles on web development, AI & engineering', badge: 'Page', href: SITE_ROOT + 'pages/main/blog.html' },
      { icon: '🛒', title: 'Shop', sub: 'Digital drops & studio creations', badge: 'Page', href: SITE_ROOT + 'pages/main/shop.html' },
      { icon: '🎹', title: 'Piano Studio', sub: 'Metronome, sheet music & practice tools', badge: 'Page', href: SITE_ROOT + 'pages/main/piano.html' },
      { icon: '⚛️', title: 'Quantum Lab', sub: 'Quantum visualizations & simulations', badge: 'Page', href: SITE_ROOT + 'pages/main/quantum_lab.html' },
      { icon: '📚', title: 'Books & Reading Notes', sub: 'Curated library & highlights', badge: 'Page', href: SITE_ROOT + 'pages/main/books.html' },
      { icon: '🍵', title: 'Mondo del Tè', sub: 'Cozy tea timer & experience', badge: 'Page', href: SITE_ROOT + 'pages/main/the.html' },
      { icon: '🌓', title: 'Toggle Light / Dark Theme', sub: 'Switch Classic theme immediately', badge: 'Theme', action: function () {
        var d = document.documentElement;
        var isLight = d.getAttribute('data-theme') === 'light';
        if (isLight) { d.removeAttribute('data-theme'); try { localStorage.setItem('theme', 'dark'); } catch (e) {} }
        else { d.setAttribute('data-theme', 'light'); try { localStorage.setItem('theme', 'light'); } catch (e) {} }
      } }
    ];

    // Style switchers (on index.html or via ?style=...)
    var styles = [
      ['classic', 'Classic', 'Clean lime & obsidian (light or dark)'],
      ['business', 'Business', 'Swiss minimalist profile for recruiters'],
      ['glass', 'Liquid Glass', 'Frosted glass & aurora bento'],
      ['terminal', 'Terminal', 'Shell session & CRT scanlines'],
      ['arcade', 'Arcade', 'Pixel font & HUD styling'],
      ['newspaper', 'Newspaper', 'Editorial front page with columns'],
      ['fashion', 'Fashion', 'Magazine cover aesthetic'],
      ['desktop', 'Desktop (LucaOS)', 'Full interactive browser operating system']
    ];
    styles.forEach(function (s) {
      items.push({
        icon: '🎨',
        title: 'Switch Style: ' + s[1],
        sub: s[2],
        badge: 'Style',
        action: function () {
          window.location.href = SITE_ROOT + 'index.html?style=' + s[0];
        }
      });
    });

    // Add all 250+ catalog projects and games when PORTFOLIO_CATALOG is loaded
    var cat = window.PORTFOLIO_CATALOG;
    if (cat) {
      ['projects', 'games'].forEach(function (kind) {
        (cat[kind] || []).forEach(function (entry) {
          items.push({
            icon: entry.icon || (kind === 'games' ? '🎮' : '🚀'),
            title: entry.title || entry.id,
            sub: entry.description || entry.category || kind,
            badge: kind === 'games' ? 'Game' : 'Project',
            href: SITE_ROOT + entry.href
          });
        });
      });
    }
    return items;
  }

  function initCommandPalette() {
    if (document.getElementById('cmdkBackdrop')) return;

    var isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cmdk-trigger';
    trigger.id = 'cmdkTrigger';
    trigger.setAttribute('aria-label', 'Open quick command palette');
    trigger.innerHTML = '<span>Search / Jump</span><kbd>' + (isMac ? '⌘K' : 'Ctrl+K') + '</kbd>';
    document.body.appendChild(trigger);

    var backdrop = document.createElement('div');
    backdrop.id = 'cmdkBackdrop';
    backdrop.className = 'cmdk-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML =
      '<div class="cmdk-dialog" role="dialog" aria-modal="true" aria-label="Quick command palette">' +
        '<div class="cmdk-search-row">' +
          '<span aria-hidden="true">⌕</span>' +
          '<input id="cmdkInput" type="search" autocomplete="off" placeholder="Search 250+ apps, games, pages, or styles..." />' +
          '<button type="button" class="cmdk-close" id="cmdkClose">ESC</button>' +
        '</div>' +
        '<div class="cmdk-list" id="cmdkList" role="listbox"></div>' +
        '<div class="cmdk-foot"><span>↑↓ navigate · ↵ open</span><span id="cmdkCount"></span></div>' +
      '</div>';
    document.body.appendChild(backdrop);

    var input = document.getElementById('cmdkInput');
    var list = document.getElementById('cmdkList');
    var countEl = document.getElementById('cmdkCount');
    var closeBtn = document.getElementById('cmdkClose');
    var allItems = [];
    var filtered = [];
    var activeIdx = 0;

    function escapeHtml(s) {
      return String(s || '').replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    }

    function renderList() {
      var q = (input.value || '').trim().toLowerCase();
      filtered = allItems.filter(function (it) {
        if (!q) return true;
        return (it.title + ' ' + it.sub + ' ' + it.badge).toLowerCase().indexOf(q) !== -1;
      }).slice(0, 40);
      if (activeIdx >= filtered.length) activeIdx = 0;

      if (!filtered.length) {
        list.innerHTML = '<div class="cmdk-empty">No matches. Try "AI", "piano", "arcade", or "blueprint".</div>';
      } else {
        list.innerHTML = filtered.map(function (it, i) {
          return '<button type="button" class="cmdk-item" role="option" data-cmdk-idx="' + i + '" aria-selected="' + (i === activeIdx) + '">' +
            '<span class="cmdk-item__main">' +
              '<span class="cmdk-item__icon" aria-hidden="true">' + escapeHtml(it.icon) + '</span>' +
              '<span class="cmdk-item__text">' +
                '<span class="cmdk-item__title">' + escapeHtml(it.title) + '</span>' +
                '<span class="cmdk-item__sub">' + escapeHtml(it.sub) + '</span>' +
              '</span>' +
            '</span>' +
            '<span class="cmdk-item__badge">' + escapeHtml(it.badge) + '</span>' +
          '</button>';
        }).join('');
      }
      if (countEl) countEl.textContent = filtered.length + ' / ' + allItems.length + ' items';
    }

    function execute(item) {
      if (!item) return;
      close();
      if (typeof item.action === 'function') { item.action(); return; }
      if (item.external) { window.open(item.href, '_blank', 'noopener'); return; }
      window.location.href = item.href;
    }

    function open() {
      if (isDesktopMode()) return;
      allItems = buildCommandItems();
      activeIdx = 0;
      input.value = '';
      backdrop.hidden = false;
      renderList();
      setTimeout(function () { input.focus(); }, 10);
    }

    function close() {
      backdrop.hidden = true;
    }

    trigger.addEventListener('click', open);
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });
    input.addEventListener('input', function () { activeIdx = 0; renderList(); });
    list.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cmdk-idx]');
      if (!btn) return;
      execute(filtered[Number(btn.getAttribute('data-cmdk-idx'))]);
    });

    document.addEventListener('keydown', function (e) {
      if (isDesktopMode()) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (backdrop.hidden) open(); else close();
        return;
      }
      if (backdrop.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filtered.length) { activeIdx = (activeIdx + 1) % filtered.length; renderList(); }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filtered.length) { activeIdx = (activeIdx - 1 + filtered.length) % filtered.length; renderList(); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        execute(filtered[activeIdx]);
      }
    });
  }

  function start() {
    initBlueprint();
    initCommandPalette();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
