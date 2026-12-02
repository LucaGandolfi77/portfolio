/* ============================================================
   LucaOS — lo stile "Desktop" della home.

   La home diventa un sistema operativo nel browser: barra dei menu,
   icone, widget, finestre, Dock, Spotlight, Terminale e Impostazioni.
   Viene caricato da style-engine.js solo quando lo stile "desktop" e'
   attivo (MODULES.desktop) ed espone window.LucaOS.mount()/unmount().

   Principi:
   - Le sezioni vere di index.html NON vengono copiate: vengono spostate
     dentro finestre e widget (un commento segnaposto ne ricorda la
     posizione) e rimesse al loro posto alla chiusura o all'uscita dallo
     stile. Cosi' restano attivi i loro listener, le traduzioni i18n e il
     JS di main.js (citazione del giorno, rotatore testimonianze...).
   - Giochi e progetti arrivano da window.PORTFOLIO_CATALOG
     (catalog-data.js): nessun elenco duplicato da mantenere.
   - I progetti si aprono in una finestra "Navigator" (iframe dello stesso
     origin) con il pulsante per aprirli in una nuova scheda.
   - Tutte le preferenze vivono in localStorage con prefisso "lucaos-".
     Tema, sfondo e accento sono stringhe semplici perche' il bootstrap
     in <head> li legge prima del primo paint.
   ============================================================ */
(function () {
  'use strict';
  if (window.LucaOS) return;

  const doc = document, root = doc.documentElement;
  const $ = (s, c) => (c || doc).querySelector(s);
  const $$ = (s, c) => Array.from((c || doc).querySelectorAll(s));
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMQ = matchMedia('(max-width: 767px)');
  const lightMQ = matchMedia('(prefers-color-scheme: light)');
  const motionOK = () => !reduceMQ.matches;
  const MENUBAR_H = 28;

  /* ---------------- tiny DOM helper ---------------- */
  function h(tag, attrs, kids) {
    const el = doc.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach((c) => { if (c != null && c !== false) el.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return el;
  }
  /* Icone vettoriali interne: nessuna dipendenza da Font Awesome / CDN,
     funzionano anche offline come PWA. */
  const SVG_ICONS = {
    'fa-xmark': '<path d="M6 6l12 12M18 6L6 18" stroke-width="2.4"/>',
    'fa-minus': '<path d="M5 12h14" stroke-width="2.4"/>',
    'fa-up-right-and-down-left-from-center': '<path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" stroke-width="2.2"/>',
    'fa-chevron-left': '<path d="M15 5l-7 7 7 7" stroke-width="2.2"/>',
    'fa-chevron-right': '<path d="M9 5l7 7-7 7" stroke-width="2.2"/>',
    'fa-rotate-right': '<path d="M20 12a8 8 0 1 1-2.3-5.6L20 9M20 4v5h-5" stroke-width="2"/>',
    'fa-arrow-up-right-from-square': '<path d="M14 4h6v6M10 14L20 4M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" stroke-width="2"/>',
    'fa-table-cells-large': '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5" stroke-width="1.9"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" stroke-width="1.9"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" stroke-width="1.9"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" stroke-width="1.9"/>',
    'fa-table-cells': '<rect x="3" y="3" width="18" height="18" rx="2" stroke-width="1.8"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18" stroke-width="1.6"/>',
    'fa-list': '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" stroke-width="2.2"/>',
    'fa-magnifying-glass': '<circle cx="10.5" cy="10.5" r="6.5" stroke-width="2.1"/><path d="M15.5 15.5L21 21" stroke-width="2.2"/>',
    'fa-sliders': '<path d="M4 7h16M4 17h16" stroke-width="1.9"/><circle cx="9" cy="7" r="2.4" fill="currentColor"/><circle cx="15" cy="17" r="2.4" fill="currentColor"/>',
    'fa-wifi': '<path d="M3 9.5a13 13 0 0 1 18 0M6.5 13a8 8 0 0 1 11 0M10 16.5a3 3 0 0 1 4 0" stroke-width="2"/><circle cx="12" cy="19.5" r="1.2" fill="currentColor"/>',
    'fa-plane': '<path d="M12 3l2 7 7 2-7 2-1 6-2-2-2 2-1-6-7-2 7-2z" stroke-width="1.8"/>',
    'fa-lock': '<rect x="5" y="11" width="14" height="10" rx="2" stroke-width="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke-width="2"/>',
    'fa-camera': '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" stroke-width="1.8"/><circle cx="12" cy="13.5" r="3.2" stroke-width="1.8"/>',
    'fa-compass': '<circle cx="12" cy="12" r="9" stroke-width="1.9"/><polygon points="16.2,7.8 14,14 7.8,16.2 10,10" fill="currentColor" stroke="none"/>',
    'fa-gear': '<circle cx="12" cy="12" r="3.2" stroke-width="2"/><path d="M12 2.5v2.4M12 19.1v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7" stroke-width="2.2"/>',
    'fa-hard-drive': '<rect x="3" y="6" width="18" height="12" rx="2.5" stroke-width="1.9"/><path d="M3 14h18" stroke-width="1.6"/><circle cx="17" cy="16" r=".9" fill="currentColor"/>',
    'fa-layer-group': '<path d="M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" stroke-width="1.8"/>',
    'fa-display': '<rect x="3" y="4" width="18" height="12" rx="2" stroke-width="1.9"/><path d="M8 20h8M12 16v4" stroke-width="1.9"/>',
    'fa-file-lines': '<path d="M6 3h8l4 4v14H6z" stroke-width="1.9"/><path d="M14 3v4h4M9 12h6M9 16h6" stroke-width="1.7"/>',
    'fa-clock': '<circle cx="12" cy="12" r="9" stroke-width="1.9"/><path d="M12 7v5l3.5 2" stroke-width="2"/>',
    'fa-rocket': '<path d="M5 19l3-1 9-9a4 4 0 0 0 1-5 4 4 0 0 0-5 1l-9 9-1 3 2 2zM9 15l-4-1 2-3M14 10l1 4-3 2" stroke-width="1.8"/>',
    'fa-gamepad': '<rect x="2.5" y="7" width="19" height="10" rx="4.5" stroke-width="1.9"/><path d="M7.5 10v4M5.5 12h4" stroke-width="1.9"/><circle cx="15.5" cy="11" r="1" fill="currentColor"/><circle cx="17.5" cy="13" r="1" fill="currentColor"/>',
    'fa-box-archive': '<rect x="3" y="4" width="18" height="4" rx="1" stroke-width="1.9"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" stroke-width="1.9"/>',
    'fa-flask': '<path d="M9 3h6M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3" stroke-width="1.9"/><path d="M7.5 15h9" stroke-width="1.6"/>',
    'fa-folder': '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" stroke-width="1.9"/>',
    'fa-trash-can': '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke-width="1.8"/>',
    'fa-circle-half-stroke': '<circle cx="12" cy="12" r="9" stroke-width="1.9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>',
    'fa-image': '<rect x="3" y="4" width="18" height="16" rx="2" stroke-width="1.9"/><circle cx="8.5" cy="9.5" r="1.5" fill="currentColor" stroke="none"/><path d="M21 16l-5-5-6 6-2-2-5 5" stroke-width="1.8"/>',
    'fa-palette': '<path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4a5 5 0 0 0 5-5A9 9 0 0 0 12 3z" stroke-width="1.8"/><circle cx="7.5" cy="10.5" r="1" fill="currentColor"/><circle cx="11" cy="7.5" r="1" fill="currentColor"/><circle cx="15" cy="8.5" r="1" fill="currentColor"/>',
    'fa-circle-info': '<circle cx="12" cy="12" r="9" stroke-width="1.9"/><path d="M12 11v5" stroke-width="2"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/>',
    'fa-keyboard': '<rect x="2.5" y="6" width="19" height="12" rx="2" stroke-width="1.9"/><path d="M6 10h2M10 10h2M14 10h4M6 14h12" stroke-width="1.8"/>',
    'fa-bolt': '<polygon points="13,2 4,14 11,14 10,22 20,10 13,10" fill="currentColor" stroke="none"/>',
    'fa-battery-full': '<rect x="2" y="7" width="17" height="10" rx="2" stroke-width="1.8"/><path d="M21 10v4" stroke-width="2"/><rect x="4.5" y="9.5" width="12" height="5" rx=".8" fill="currentColor" stroke="none"/>',
    'fa-battery-three-quarters': '<rect x="2" y="7" width="17" height="10" rx="2" stroke-width="1.8"/><path d="M21 10v4" stroke-width="2"/><rect x="4.5" y="9.5" width="9" height="5" rx=".8" fill="currentColor" stroke="none"/>',
    'fa-battery-half': '<rect x="2" y="7" width="17" height="10" rx="2" stroke-width="1.8"/><path d="M21 10v4" stroke-width="2"/><rect x="4.5" y="9.5" width="6" height="5" rx=".8" fill="currentColor" stroke="none"/>',
    'fa-battery-quarter': '<rect x="2" y="7" width="17" height="10" rx="2" stroke-width="1.8"/><path d="M21 10v4" stroke-width="2"/><rect x="4.5" y="9.5" width="3" height="5" rx=".8" fill="currentColor" stroke="none"/>'
  };
  function fa(name) {
    const body = SVG_ICONS[name];
    if (!body) return h('i', { class: 'fa-solid ' + name, 'aria-hidden': 'true' });
    const wrap = h('span', { class: 'los-svg', 'aria-hidden': 'true' });
    wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
    return wrap;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function hue(str) { let x = 7; for (let i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) >>> 0; return x % 360; }
  const grad = (hh) => `linear-gradient(160deg, hsl(${hh} 82% 64%), hsl(${(hh + 38) % 360} 72% 42%))`;

  /* ---------------- storage ---------------- */
  const raw = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage bloccato */ } }
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage bloccato */ } }
  };

  /* ---------------- i18n (chrome del sistema: EN + IT) ----------------
     I nomi delle app che corrispondono a sezioni usano il titolo della
     sezione stessa, gia' tradotto da main.js in tutte le lingue. */
  const IT = {
    'Projects': 'Progetti', 'Games': 'Giochi', 'Cabinet': 'Archivio personale', 'Prototypes': 'Prototipi', 'Applications': 'Applicazioni',
    'Documents': 'Documenti', 'Desktop': 'Scrivania', 'Recents': 'Recenti', 'Trash': 'Cestino', 'Favorites': 'Preferiti', 'Locations': 'Posizioni',
    'Back': 'Indietro', 'Forward': 'Avanti', 'Reload': 'Ricarica', 'Search': 'Cerca', 'Open': 'Apri', 'Open in New Tab': 'Apri in una nuova scheda',
    'Get Info': 'Ottieni informazioni', 'Close': 'Chiudi', 'Minimize': 'Riduci', 'Zoom': 'Ingrandisci', 'item': 'elemento', 'items': 'elementi',
    'No items': 'Nessun elemento', 'Trash is empty': 'Il cestino è vuoto', 'Empty Trash': 'Svuota cestino', 'Folder': 'Cartella', 'Application': 'Applicazione',
    'Game': 'Gioco', 'Web App': 'Web app', 'Web Page': 'Pagina web', 'Document': 'Documento', 'Kind': 'Tipo', 'Category': 'Categoria', 'Where': 'Posizione',
    'Needs the camera': 'Richiede la fotocamera', 'Start Here': 'Inizia qui', 'Contacts': 'Contatti', 'System Settings': 'Impostazioni di sistema',
    'Terminal': 'Terminale', 'Navigator': 'Navigator', 'Finder': 'Finder', 'File': 'File', 'View': 'Vista', 'Go': 'Vai', 'Window': 'Finestra', 'Help': 'Aiuto',
    'About LucaOS': 'Informazioni su LucaOS', 'Page Style': 'Stile della pagina', 'Restart…': 'Riavvia…', 'Exit to Classic': 'Torna allo stile classico',
    'New Finder Window': 'Nuova finestra del Finder', 'New Sticky Note': 'Nuovo post-it', 'Close Window': 'Chiudi finestra', 'as Icons': 'come icone',
    'as List': 'come elenco', 'Show Widgets': 'Mostra widget', 'Clean Up Desktop': 'Riordina la scrivania', 'Start Screen Saver': 'Avvia salvaschermo',
    'Close All': 'Chiudi tutto', 'Keyboard Shortcuts': 'Scorciatoie da tastiera', 'Spotlight Search': 'Ricerca Spotlight', 'Change Wallpaper…': 'Cambia sfondo…',
    'Appearance': 'Aspetto', 'Wallpaper': 'Sfondo', 'Desktop & Dock': 'Scrivania e Dock', 'About': 'Info', 'Theme': 'Tema', 'Accent color': 'Colore di evidenziazione',
    'Theme default': 'Predefinito del tema', 'Icon size': 'Dimensione icone', 'Dock size': 'Dimensione Dock', 'Magnification': 'Ingrandimento',
    'Reset LucaOS': 'Ripristina LucaOS', 'Small': 'Piccole', 'Medium': 'Medie', 'Large': 'Grandi', 'Start Page': 'Pagina iniziale', 'Favourites': 'Preferiti',
    'Type a project, a game or a path': 'Scrivi un progetto, un gioco o un percorso', 'Spotlight': 'Spotlight', 'Folders': 'Cartelle', 'Pages': 'Pagine',
    'Welcome to LucaOS': 'Benvenuto in LucaOS', 'Double-click a folder to explore. Press ⌘K or / to search everything.': 'Fai doppio clic su una cartella per esplorare. Premi ⌘K o / per cercare tutto.',
    'Open Projects': 'Apri Progetti', 'You are offline': 'Sei offline', 'Projects you already opened keep working.': 'I progetti già aperti continuano a funzionare.',
    'Back online': 'Di nuovo online', 'Achievement unlocked': 'Obiettivo sbloccato', 'Curious explorer: 5 things opened': 'Esploratore curioso: 5 cose aperte',
    'Power user: 15 things opened': 'Utente esperto: 15 cose aperte', 'Digital archaeologist: you went through the trash': 'Archeologo digitale: hai frugato nel cestino',
    'Put Back': 'Ripristina', 'Some things are better left in the trash.': 'Certe cose è meglio lasciarle nel cestino.', 'OK': 'OK', 'More Info…': 'Altre informazioni…',
    'Download CV': 'Scarica CV', 'Auto': 'Automatico', 'Restore defaults? Icons, notes and preferences will be reset.': 'Ripristinare i valori predefiniti? Icone, post-it e preferenze verranno azzerati.',
    'Cancel': 'Annulla', 'Reset': 'Ripristina', 'Show in Finder': 'Mostra nel Finder', 'Delete': 'Elimina', 'Write something…': 'Scrivi qualcosa…',
    'Change color': 'Cambia colore', 'Quit': 'Esci', 'Hide': 'Nascondi', 'Settings…': 'Impostazioni…', 'Dark mode': 'Modalità scura',
    'Control Center': 'Centro di controllo', 'Language': 'Lingua', 'Battery': 'Batteria', 'Online': 'Online', 'Offline': 'Offline', 'Today': 'Oggi',
    'Home': 'Home', 'Loading…': 'Caricamento…', 'Pick how the whole home page looks.': 'Scegli l’aspetto dell’intera home page.',
    'Widgets': 'Widget', 'Clean up': 'Riordina', 'Arrange icons in a grid': 'Sistema le icone in griglia', 'Shortcuts': 'Scorciatoie',
    'Documents and pages': 'Documenti e pagine', 'Close the window': 'Chiudi la finestra', 'Minimize the window': 'Riduci la finestra',
    'Cycle windows': 'Passa da una finestra all’altra', 'Open selected item': 'Apri l’elemento selezionato', 'Move between icons': 'Muoviti tra le icone',
    'Show desktop': 'Mostra la scrivania'
  };
  function lang() { const s = doc.getElementById('langSelect'); return (s && s.value) || 'en'; }
  function t(s) { return (lang() === 'it' && IT[s]) || s; }

  /* ---------------- themes, wallpapers, accents ---------------- */
  const THEMES = {
    auto: { label: 'Auto', sw: 'linear-gradient(135deg,#e9eefb 50%,#141a33 50%)' },
    lumen: { label: 'Lumen', light: true, sw: 'linear-gradient(135deg,#f3f0ff,#9fb8ff 55%,#ffc7b0)' },
    notte: { label: 'Notte', light: false, sw: 'linear-gradient(135deg,#0b1026,#33246b 60%,#0d4a73)' },
    lime: { label: 'Lime', light: false, sw: 'linear-gradient(135deg,#070a08 45%,#b3e836)' },
    fidenza: { label: 'Fidenza', light: false, sw: 'linear-gradient(180deg,#2b1638,#b94d3a 62%,#f2b36b)' },
    aqua: { label: 'Aqua 2001', light: true, sw: 'repeating-linear-gradient(0deg,#e8edf3 0 2px,#f6f8fb 2px 4px)' }
  };
  const WALLS = [
    ['theme', 'Theme default'], ['waves', 'Waves'], ['aurora', 'Aurora'], ['sunset', 'Fidenza sunset'],
    ['dunes', 'Dunes'], ['blueprint', 'Blueprint'], ['dynamic', 'Dynamic (time of day)'], ['graphite', 'Graphite']
  ];
  const ACCENTS = ['', '#0a84ff', '#7d5cff', '#ff375f', '#ff453a', '#ff9f0a', '#ffd60a', '#30d158', '#b3e836', '#8e8e93'];

  function resolvedTheme() {
    let th = raw.get('lucaos-theme', 'auto');
    if (!THEMES[th]) th = 'auto';
    if (th === 'auto') th = lightMQ.matches ? 'lumen' : 'notte';
    return th;
  }
  function applyTheme() {
    const th = resolvedTheme();
    root.setAttribute('data-los-theme', th);
    if (THEMES[th].light) root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
    const acc = raw.get('lucaos-accent', '');
    if (acc) root.style.setProperty('--los-accent', acc); else root.style.removeProperty('--los-accent');
    root.setAttribute('data-los-wall', raw.get('lucaos-wall', 'theme'));
    updateDynamicWall();
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEMES[th].light ? '#eef1f8' : '#0b1026');
  }
  function updateDynamicWall() {
    const hr = new Date().getHours() + new Date().getMinutes() / 60;
    // alba arancio -> giorno azzurro -> tramonto rosa -> notte blu
    const stops = [[0, 232], [5.5, 255], [7, 22], [10, 205], [16, 210], [19, 340], [21, 260], [24, 232]];
    let hv = 232;
    for (let i = 0; i < stops.length - 1; i++) {
      const [a, ha] = stops[i], [b, hb] = stops[i + 1];
      if (hr >= a && hr <= b) { let d = hb - ha; if (Math.abs(d) > 180) d -= Math.sign(d) * 360; hv = (ha + d * (hr - a) / (b - a) + 360) % 360; break; }
    }
    const light = hr > 7 && hr < 19 ? 1 : 0;
    root.style.setProperty('--los-dyn-h', hv.toFixed(0));
    root.style.setProperty('--los-dyn-l', light ? '58%' : '22%');
  }

  /* ---------------- catalogue: apps, folders, items ---------------- */
  const CATS = {
    ai: ['AI', '🧠'], audio: ['Audio', '🎧'], accessibility: ['Accessibility', '♿'], 'computer-vision': ['Computer Vision', '👁️'],
    creative: ['Creative', '🎨'], data: ['Data', '📊'], engineering: ['Engineering', '⚙️'], games: ['Games', '🎮'],
    simulation: ['Simulation', '🌍'], tools: ['Tools', '🧰'], quiz: ['Quiz', '❓'], arcade: ['Arcade', '🕹️'], action: ['Action', '💥'],
    multiplayer: ['Multiplayer', '👥'], cards: ['Cards', '🃏'], party: ['Party', '🎉'], strategy: ['Strategy', '♟️'], puzzle: ['Puzzle', '🧩'],
    story: ['Story', '📖'], educational: ['Educational', '🎓']
  };
  const CAT_IT = { Accessibility: 'Accessibilità', 'Computer Vision': 'Visione artificiale', Creative: 'Creatività', Data: 'Dati', Engineering: 'Ingegneria',
    Games: 'Giochi', Simulation: 'Simulazione', Tools: 'Strumenti', Action: 'Azione', Multiplayer: 'Multigiocatore', Cards: 'Carte', Party: 'Party',
    Strategy: 'Strategia', Story: 'Storie', Educational: 'Educativi' };
  const catName = (c) => { const n = (CATS[c] || [c])[0]; return lang() === 'it' ? (CAT_IT[n] || n) : n; };
  const catIcon = (c) => (CATS[c] || [0, '📁'])[1];

  const FOLDERS = {
    home: { name: 'Luca HD', fa: 'fa-hard-drive' }, apps: { name: 'Applications', glyph: '🧩', fa: 'fa-layer-group' },
    desktop: { name: 'Desktop', glyph: '🖥️', fa: 'fa-display' }, documents: { name: 'Documents', glyph: '📄', fa: 'fa-file-lines' },
    recents: { name: 'Recents', glyph: '🕘', fa: 'fa-clock' }, projects: { name: 'Projects', glyph: '🚀', fa: 'fa-rocket' },
    games: { name: 'Games', glyph: '🎮', fa: 'fa-gamepad' }, cabinet: { name: 'Cabinet', glyph: '🗄️', fa: 'fa-box-archive' },
    protos: { name: 'Prototypes', glyph: '🧪', fa: 'fa-flask' }, trash: { name: 'Trash', glyph: '🗑️', fa: 'fa-trash-can' }
  };

  /* Le sezioni della home trasformate in applicazioni. */
  const SECTION_APPS = [
    { id: 'about', sel: ['.header', '#about'], name: () => sectTitle('#about', 'About Me'), icon: { img: './assets/profile/luca-200.webp' }, w: 700, h: 640, desc: 'Who Luca is, in his own words.' },
    { id: 'welcome', sel: ['.orientation'], name: () => t('Start Here'), icon: { e: '✨', bg: 'linear-gradient(160deg,#ffd86b,#ff7a59)' }, w: 820, h: 540, desc: 'A quick map of the whole portfolio.' },
    { id: 'selected-work', sel: ['#selected-work'], name: () => eyebrow('#selected-work', 'Selected Work'), icon: { e: '⭐', bg: 'linear-gradient(160deg,#ffe27a,#f5a524)' }, w: 860, h: 620, desc: 'A small deck of serious experiments.' },
    { id: 'lab', sel: ['#lab'], name: () => eyebrow('#lab', 'The Lab'), icon: { e: '🧪', bg: 'linear-gradient(160deg,#7ef0c8,#139a8a)' }, w: 800, h: 540, desc: 'Where prototypes get permission to be strange.' },
    { id: 'skills', sel: ['#skills'], name: () => sectTitle('#skills', 'Skills'), icon: { e: '⚡', bg: 'linear-gradient(160deg,#8fd3ff,#3b5bdb)' }, w: 820, h: 620, desc: 'Languages, frameworks and tools.' },
    { id: 'experience', sel: ['#experience'], name: () => sectTitle('#experience', 'Experience'), icon: { e: '💼', bg: 'linear-gradient(160deg,#c9a27a,#7a4e2d)' }, w: 780, h: 640, desc: 'Work experience and education.' },
    { id: 'achievements', sel: ['#achievements'], name: () => sectTitle('#achievements', 'Achievements'), icon: { e: '🏆', bg: 'linear-gradient(160deg,#ffe08a,#d4932b)' }, w: 780, h: 600, desc: 'Achievements and certifications.' },
    { id: 'languages', sel: ['#languages'], name: () => sectTitle('#languages', 'Languages'), icon: { e: '🗣️', bg: 'linear-gradient(160deg,#a5f3fc,#0e7490)' }, w: 760, h: 560, desc: 'Spoken languages.' },
    { id: 'contact', sel: ['#contact', '#social-links'], name: () => t('Contacts'), icon: { e: '✉️', bg: 'linear-gradient(160deg,#6ee7ff,#2563eb)' }, w: 760, h: 600, desc: 'Email, phone and social profiles.' },
    { id: 'poems', sel: ['#poems'], name: () => sectTitle('#poems', 'Poems'), icon: { e: '📜', bg: 'linear-gradient(160deg,#f8e7c4,#b08850)' }, w: 700, h: 600, desc: 'Poems worth reading twice.' },
    { id: 'books', sel: ['#books'], name: () => sectTitle('#books', 'Books'), icon: { e: '📚', bg: 'linear-gradient(160deg,#fca5a5,#b91c1c)' }, w: 640, h: 420, desc: 'Recommended reads and short notes.' },
    { id: 'photobook', sel: ['#photobook'], name: () => sectTitle('#photobook', 'Photo book'), icon: { e: '📸', bg: 'linear-gradient(160deg,#fbcfe8,#be185d)' }, w: 760, h: 560, cond: () => { const e = $('#photobook'); return e && !e.hidden; } }
  ];
  const SYS_APPS = {
    finder: { name: 'Finder', icon: { finder: 1 }, desc: 'Browse everything on Luca HD.', open: () => openFinder('home') },
    navigator: { name: 'Navigator', icon: { fa: 'fa-compass', bg: 'linear-gradient(180deg,#ffffff,#dbe7ff)', color: '#0a6cff' }, desc: 'The built-in web browser.', open: () => openBrowser(null) },
    terminal: { name: 'Terminal', icon: { term: 1 }, desc: 'A tiny shell: ls, cd, open, neofetch…', open: () => openTerminal() },
    settings: { name: 'System Settings', icon: { fa: 'fa-gear', bg: 'linear-gradient(180deg,#d9dde3,#8a9099)', color: '#3a3f47' }, desc: 'Themes, wallpapers, Dock and page style.', open: () => openSettings() }
  };
  const CAB_EMOJI = { technology: '💻', the: '🫖', piano: '🎹', music: '🎵', movies: '🎬', 'tv-shows': '📺', recipes: '🍝' };
  const EXTRA_PAGES = [
    ['books', 'Books', 'pages/main/books.html', '📚', 'Recommended reads and short notes.'],
    ['poems-page', 'Poems', 'pages/content/poem.html', '📜', 'The full poem collection.'],
    ['quotes', 'Quotes', 'pages/main/quotes.html', '✨', 'Every quote of the day, in one place.'],
    ['photobook', 'Photo book', 'pages/content/photobook.html', '📸', 'A small selection of photos.'],
    ['life-comic', 'My life in comics', 'pages/main/life_comic.html', '🖍️', 'A playful timeline in images.'],
    ['timeline', 'Timeline', 'pages/main/timeline.html', '🗓️', 'The chronology of a life.'],
    ['blog', 'Blog', 'pages/main/blog.html', '📝', 'Notes, essays and experiments.'],
    ['shop', 'Shop', 'pages/main/shop.html', '🛒', 'Things you can take home.'],
    ['places', 'Places', 'pages/main/places.html', '📍', 'Places that matter.'],
    ['memes', 'Memes', 'pages/content/memes.html', '😂', 'Serious research material.'],
    ['archive', 'Archive', 'pages/main/archive.html', '🗃️', 'Everything, sorted by time.']
  ];
  const PROTOS = [
    ['fantasy-manager', 'Fantasy Manager', 'labs/fantasy-manager/index.html', '⚽', 'A football manager prototype.'],
    ['pixel-stretch', 'Pixel Stretch', 'labs/pixel-stretch-app/index.html', '🖼️', 'Stretch pixels, not budgets.'],
    ['style-preview', 'Style Preview', 'labs/style-preview/index.html', '🎨', 'The lab where page styles are born.'],
    ['quantum-lab', 'Quantum Lab', 'pages/main/quantum_lab.html', '⚛️', 'Quantum ideas and simulations.'],
    ['ai-tale', 'AI Tale', 'pages/main/ai_tale.html', '🤖', 'A story told with a machine.'],
    ['roundabout', 'Fidenza Roundabout', 'pages/main/fidenzaroundabout.html', '🔄', 'The most important roundabout in the world.'],
    ['python', 'Python', 'pages/main/python.html', '🐍', 'Python in the browser.'],
    ['next-movie', 'Next Movie', 'pages/experiments/next-movie.html', '🍿', 'What should I watch tonight?'],
    ['aviator', 'Aviator Viper', 'pages/experiments/aviator_viper.html', '✈️', 'A flying experiment.'],
    ['eight', '8', 'pages/experiments/8.html', '🎱', 'Ask the magic 8.'],
    ['easter-egg', 'Easter Egg', 'pages/experiments/easter_egg.html', '🥚', 'You found it. Or did you?']
  ];
  const TRASH = [
    ['bugs-2019', 'bugs_2019.js', '🐛', 'This file contained 1,337 bugs. All fixed. Mostly.'],
    ['final-v3', 'portfolio_FINAL_v3_really_final.html', '🌐', 'Version 3 of the "final" portfolio. 41 more versions followed.'],
    ['sleep', 'sleep_schedule.txt', '😴', 'This file is empty.'],
    ['spaghetti', 'jquery_spaghetti.js', '🍝', '$(document).ready(function () { $(document).ready(function () { … }); });'],
    ['flamewar', 'tabs_vs_spaces.flamewar', '🔥', 'Resolved in 2021: the formatter decides.'],
    ['motivation', 'motivation.exe', '💾', 'motivation.exe stopped responding. Showing the quote of the day instead…', 'quote']
  ];
  const DESKTOP_ITEMS = ['f:home', 'f:projects', 'f:games', 'f:cabinet', 'f:protos', 'a:about', 'a:welcome', 'a:selected-work', 'a:lab',
    'a:skills', 'a:experience', 'a:achievements', 'a:languages', 'a:contact', 'a:poems', 'a:books', 'a:photobook', 'l:cv', 'a:terminal'];
  const PINNED = ['a:finder', 'f:projects', 'f:games', 'a:navigator', 'a:terminal', 'a:contact', 'a:settings'];

  function titleCase(s) { return String(s).toLowerCase().replace(/(^|[\s/&-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()); }
  function sectTitle(sel, d) { const el = $(sel + ' .section-title'); const v = el && el.textContent.trim(); return v || t(d); }
  function eyebrow(sel, d) { const el = $(sel + ' .eyebrow'); const v = el && el.textContent.trim(); return v ? titleCase(v) : t(d); }

  function folderName(path) { const [r, sub] = path.split('/'); if (sub) return catName(sub); return t(FOLDERS[r] ? FOLDERS[r].name : r); }
  function folderIcon(path) {
    const [r, sub] = path.split('/');
    if (r === 'home' && !sub) return { drive: 1 };
    if (r === 'trash' && !sub) return { trash: 1 };
    return { folder: sub ? catIcon(sub) : (FOLDERS[r] || {}).glyph || '' };
  }
  const folderItem = (path, extra) => Object.assign({ id: 'f:' + path, kind: 'folder', path, name: folderName(path), icon: folderIcon(path) }, extra || {});

  function buildIndex() {
    const I = new Map();
    const add = (it) => { if (!I.has(it.id)) I.set(it.id, it); return it; };
    const cat = window.PORTFOLIO_CATALOG || { projects: [], games: [] };
    const counts = { projects: {}, games: {} };
    const addCatalog = (list, prefix, type, bucket) => list.forEach((p) => {
      if (!p || !p.href) return;
      const id = prefix + p.id;
      if (I.has(id)) return;
      const c = p.category || 'tools';
      counts[bucket][c] = (counts[bucket][c] || 0) + 1;
      add({ id, kind: 'link', type, name: p.title, href: p.href, desc: p.description || '', badges: p.badges || p.technologies || [],
        cat: c, root: bucket, icon: { e: p.icon || p.emoji || '📦', bg: grad(hue(p.id)) }, needsCam: (p.requirements || []).indexOf('camera') >= 0, featured: !!p.featured });
    });
    addCatalog(cat.projects || [], 'p:', 'project', 'projects');
    addCatalog(cat.games || [], 'g:', 'game', 'games');

    SECTION_APPS.forEach((a) => {
      if (a.cond && !a.cond()) return;
      if (!a.sel.some((s) => $(s))) return;
      add({ id: 'a:' + a.id, kind: 'app', app: a.id, name: a.name(), icon: a.icon, desc: t(a.desc || '') });
    });
    Object.keys(SYS_APPS).forEach((k) => add({ id: 'a:' + k, kind: 'app', app: k, system: true, name: t(SYS_APPS[k].name), icon: SYS_APPS[k].icon, desc: SYS_APPS[k].desc }));

    $$('#interestsContainer a[href]').forEach((a) => {
      const n = ($('h3', a) || a).textContent.trim();
      add({ id: 'c:' + slug(n), kind: 'link', type: 'page', root: 'cabinet', name: n, href: a.getAttribute('href'), desc: (($('p', a) || {}).textContent || '').trim(), icon: { e: CAB_EMOJI[slug(n)] || '📄', bg: grad(hue(n)) } });
    });
    EXTRA_PAGES.forEach(([id, n, href, e, d]) => add({ id: 'c:' + id, kind: 'link', type: 'page', root: 'cabinet', name: n, href, desc: d, icon: { e, bg: grad(hue(id)) } }));
    PROTOS.forEach(([id, n, href, e, d]) => add({ id: 'x:' + id, kind: 'link', type: 'page', root: 'protos', name: n, href, desc: d, icon: { e, bg: grad(hue(id)) } }));
    add({ id: 'l:cv', kind: 'link', type: 'file', root: 'documents', name: 'CV_Gandolfi_Luca.pdf', href: './assets/CV_Gandolfi_Luca.pdf', desc: 'Curriculum vitae — Luca Gandolfi.', icon: { pdf: 1 } });
    TRASH.forEach(([id, n, e, msg, act]) => add({ id: 't:' + id, kind: 'file', root: 'trash', name: n, icon: { e, bg: 'linear-gradient(160deg,#f1f1f4,#c9ccd3)' }, desc: msg, act }));

    Object.keys(FOLDERS).forEach((p) => add(folderItem(p)));
    ['projects', 'games'].forEach((b) => Object.keys(counts[b]).forEach((c) => add(folderItem(b + '/' + c, { count: counts[b][c] }))));
    S.counts = counts;
    S.index = I;
  }
  const item = (id) => S.index.get(id);

  function fsList(path) {
    const [r, sub] = path.split('/');
    const all = Array.from(S.index.values());
    const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    switch (r) {
      case 'home': return ['f:apps', 'f:desktop', 'f:documents', 'f:projects', 'f:games', 'f:cabinet', 'f:protos', 'f:recents', 'f:trash'].map(item).filter(Boolean);
      case 'apps': return all.filter((i) => i.kind === 'app').sort(byName);
      case 'desktop': return DESKTOP_ITEMS.map(item).filter(Boolean);
      case 'documents': return ['l:cv', 'a:about', 'c:timeline', 'c:life-comic', 'a:experience', 'a:achievements'].map(item).filter(Boolean);
      case 'recents': return store.get('lucaos-recents', []).map(item).filter(Boolean);
      case 'projects':
      case 'games':
        if (!sub) return Object.keys(S.counts[r]).sort((a, b) => S.counts[r][b] - S.counts[r][a]).map((c) => item('f:' + r + '/' + c)).filter(Boolean);
        return all.filter((i) => i.root === r && i.cat === sub).sort(byName);
      case 'cabinet': return all.filter((i) => i.root === 'cabinet').concat(['a:books', 'a:poems'].map(item).filter(Boolean));
      case 'protos': return all.filter((i) => i.root === 'protos');
      case 'trash': return raw.get('lucaos-trash-emptied', '') ? [] : all.filter((i) => i.root === 'trash');
      default: return [];
    }
  }
  function kindOf(it) {
    if (it.kind === 'folder') return t('Folder');
    if (it.kind === 'app') return t('Application');
    if (it.kind === 'file') return t('Document');
    if (it.type === 'game') return t('Game');
    if (it.type === 'project') return t('Web App');
    if (it.type === 'file') return 'PDF';
    return t('Web Page');
  }
  function search(q, scope, limit) {
    q = norm(q).trim();
    if (!q) return [];
    const out = [];
    S.index.forEach((it) => {
      if (it.kind === 'file' && scope !== 'trash') return;
      if ((scope === 'projects' || scope === 'games') && it.root !== scope) return;
      const n = norm(it.name), c = it.cat ? norm(catName(it.cat)) : '';
      let s = 0;
      if (n === q) s = 100;
      else if (n.startsWith(q)) s = 80;
      else if (n.split(/[\s—–\-_.]+/).some((w) => w.startsWith(q))) s = 60;
      else if (n.includes(q)) s = 45;
      else if (c && c.includes(q)) s = 25;
      else if (norm(it.desc).includes(q) || (it.badges || []).some((b) => norm(b).includes(q))) s = 12;
      if (s) out.push([s + (it.kind === 'app' ? 4 : 0), it]);
    });
    return out.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit || 300).map((x) => x[1]);
  }

  /* ---------------- icons ---------------- */
  const LOGO_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 4.5h5.4v17.6H25v5.4H8z" fill="currentColor"/><circle cx="23.2" cy="9.3" r="4.3" fill="currentColor"/></svg>';
  const FOLDER_SVG = '<svg viewBox="0 0 64 52" aria-hidden="true"><path class="los-f-back" d="M3 9a5 5 0 0 1 5-5h14.5a4 4 0 0 1 2.8 1.2L29 9h27a5 5 0 0 1 5 5v29a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path class="los-f-front" d="M2 19a5 5 0 0 1 5-5h50a5 5 0 0 1 5 5v25a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5z"/><path class="los-f-shine" d="M2 19a5 5 0 0 1 5-5h50a5 5 0 0 1 5 5v2H2z"/></svg>';
  function iconEl(ic, size) {
    ic = ic || { e: '📦' };
    const el = h('span', { class: 'los-ico los-ico--' + (size || 'm'), 'aria-hidden': 'true' });
    if (ic.folder != null) { el.classList.add('is-folder'); el.innerHTML = FOLDER_SVG; if (ic.folder) el.appendChild(h('span', { class: 'los-ico__glyph', text: ic.folder })); }
    else if (ic.drive) { el.classList.add('is-drive'); el.innerHTML = '<span class="los-drive"><i></i><b></b></span>'; }
    else if (ic.trash) { el.classList.add('is-trash'); if (!raw.get('lucaos-trash-emptied', '')) el.classList.add('is-full'); el.innerHTML = '<span class="los-trash"><i></i><b></b></span>'; }
    else if (ic.pdf) { el.classList.add('is-doc'); el.innerHTML = '<span class="los-doc-ico"><b>PDF</b></span>'; }
    else if (ic.finder) { el.classList.add('is-finder'); el.innerHTML = '<span class="los-finder-ico">' + LOGO_SVG + '</span>'; }
    else if (ic.term) { el.classList.add('is-term'); el.innerHTML = '<span class="los-term-ico">&gt;_</span>'; }
    else if (ic.img) { el.classList.add('is-img'); el.appendChild(h('img', { src: ic.img, alt: '', loading: 'lazy', decoding: 'async' })); }
    else if (ic.fa) { el.classList.add('is-app'); el.style.background = ic.bg || ''; const i = fa(ic.fa); if (ic.color) i.style.color = ic.color; el.appendChild(i); }
    else { el.classList.add('is-app'); el.style.background = ic.bg || grad(hue(String(ic.e))); el.appendChild(h('span', { class: 'los-ico__emoji', text: ic.e })); }
    return el;
  }

  /* ---------------- runtime state ---------------- */
  let S = null;
  const listen = (target, ev, fn, opts) => { target.addEventListener(ev, fn, opts); S.offs.push(() => target.removeEventListener(ev, fn, opts)); };
  const every = (ms, fn) => { const id = setInterval(fn, ms); S.offs.push(() => clearInterval(id)); return id; };

  /* Sposta un nodo vero della pagina dentro il sistema, lasciando un
     segnaposto per rimetterlo esattamente dov'era. */
  function adopt(el, parent) {
    if (!el) return;
    if (!S.moved.some((m) => m.el === el)) {
      const ph = doc.createComment('lucaos:' + (el.id || el.className));
      el.parentNode.insertBefore(ph, el);
      S.moved.push({ el, ph });
    }
    parent.appendChild(el);
  }
  function release(el) {
    const i = S.moved.findIndex((m) => m.el === el);
    if (i < 0) return;
    const { ph } = S.moved[i];
    if (ph.parentNode) ph.parentNode.insertBefore(el, ph);
    ph.remove();
    S.moved.splice(i, 1);
  }

  /* ---------------- generic drag ---------------- */
  function dragify(handle, o) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !S) return;
      const ctx = o.start(e);
      if (!ctx) return;
      const sx = e.clientX, sy = e.clientY;
      let moved = false;
      const move = (ev) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < (o.threshold || 3)) return;
        if (!moved) { moved = true; S.el.classList.add('los-dragging'); }
        o.move(dx, dy, ev, ctx);
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (S) S.el.classList.remove('los-dragging');
        if (o.end) o.end(ctx, moved, ev);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }

  /* ============================================================
     WINDOW MANAGER
     ============================================================ */
  function dockReserve() { return S.mobile ? 0 : Math.round(store.get('lucaos-dock-size', 52) + 26); }
  function workArea() { return { x: 0, y: MENUBAR_H, w: innerWidth, h: innerHeight - MENUBAR_H - dockReserve() }; }
  function place(w) { Object.assign(w.el.style, { left: w.x + 'px', top: w.y + 'px', width: w.w + 'px', height: w.h + 'px' }); }

  function createWindow(o) {
    const A = workArea();
    const ww = Math.min(o.w || 720, A.w - 24), hh = Math.min(o.h || 520, A.h - 16);
    const n = S.wins.filter((w) => !w.min).length % 7;
    const win = {
      id: 'w' + (++S.seq), kind: o.kind, app: o.app || null, key: o.key || null, title: o.title, icon: o.icon, dialog: !!o.dialog,
      x: o.x != null ? o.x : Math.round(clamp((A.w - ww) / 2 + n * 26 - 70, 8, A.w - ww - 8)),
      y: o.y != null ? o.y : Math.round(clamp(A.y + (A.h - hh) / 2 + n * 24 - 40, A.y + 6, A.y + A.h - hh)),
      w: ww, h: hh, max: false, min: false, onClose: o.onClose, data: {}
    };
    const el = h('section', { class: 'los-win los-win--' + o.kind + (o.cls ? ' ' + o.cls : ''), role: 'dialog', 'aria-label': o.title, tabindex: '-1', 'data-win': win.id });
    const lights = h('div', { class: 'los-lights' }, [
      h('button', { type: 'button', class: 'los-light los-light--close', 'aria-label': t('Close'), title: t('Close'), onclick: (e) => { e.stopPropagation(); closeWin(win); } }, [fa('fa-xmark')]),
      o.dialog ? null : h('button', { type: 'button', class: 'los-light los-light--min', 'aria-label': t('Minimize'), title: t('Minimize'), onclick: (e) => { e.stopPropagation(); minimizeWin(win); } }, [fa('fa-minus')]),
      o.dialog ? null : h('button', { type: 'button', class: 'los-light los-light--max', 'aria-label': t('Zoom'), title: t('Zoom'), onclick: (e) => { e.stopPropagation(); toggleMax(win); } }, [fa('fa-up-right-and-down-left-from-center')])
    ]);
    const back = h('button', { type: 'button', class: 'los-win__home', 'aria-label': t('Home'), onclick: (e) => { e.stopPropagation(); closeWin(win); } }, [fa('fa-chevron-left'), h('span', { text: t('Home') })]);
    win.nameEl = h('span', { class: 'los-win__name', text: o.title });
    const title = h('div', { class: 'los-win__title' }, [h('span', { class: 'los-win__ico' }, [iconEl(o.icon, 'xs')]), win.nameEl]);
    const bar = h('header', { class: 'los-win__bar' }, [lights, back, h('div', { class: 'los-win__tl' }, o.toolsLeft || []), title, h('div', { class: 'los-win__tools' }, o.tools || [])]);
    const body = h('div', { class: 'los-win__body' }, [].concat(o.body || []));
    el.append(bar, body);
    if (!o.dialog) ['r', 'b', 'l', 'br', 'bl'].forEach((d) => el.appendChild(h('div', { class: 'los-win__rs los-win__rs--' + d, 'data-rs': d, 'aria-hidden': 'true' })));
    Object.assign(win, { el, bar, body });
    S.winLayer.appendChild(el);
    S.wins.push(win);
    place(win);
    bindWindow(win);
    if (S.mobile && !o.dialog) setMax(win, true, false);
    focusWin(win);
    if (motionOK()) el.animate([{ opacity: 0, transform: 'scale(.94) translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
    setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (e) { /* ok */ } }, 0);
    renderDock();
    return win;
  }

  function bindWindow(win) {
    win.el.addEventListener('pointerdown', () => focusWin(win), true);
    win.bar.addEventListener('dblclick', (e) => { if (!e.target.closest('button,input,select') && !win.dialog) toggleMax(win); });
    dragify(win.bar, {
      start(e) {
        if (S.mobile || e.target.closest('button,input,select,a,.los-url')) return false;
        return { x: win.x, y: win.y, ex: e.clientX };
      },
      move(dx, dy, ev, c) {
        if (win.max) {
          // Trascinando una finestra ingrandita torna alla dimensione precedente sotto il puntatore.
          const p = win.prev || { w: 760, h: 520 };
          setMax(win, false, false);
          win.w = p.w; win.h = p.h;
          c.x = clamp(c.ex - p.w / 2, 0, innerWidth - p.w); c.y = MENUBAR_H;
          place(win);
        }
        win.x = clamp(c.x + dx, -win.w + 80, innerWidth - 80);
        win.y = clamp(c.y + dy, MENUBAR_H, innerHeight - 40);
        place(win);
        const zone = win.dialog ? null : ev.clientX <= 3 ? 'left' : ev.clientX >= innerWidth - 3 ? 'right' : ev.clientY <= MENUBAR_H + 2 ? 'max' : null;
        showSnap(zone);
        c.zone = zone;
      },
      end(c, moved) {
        showSnap(null);
        if (!moved || !c.zone) return;
        const A = workArea();
        if (c.zone === 'max') return setMax(win, true, true);
        win.prev = { x: c.x, y: c.y, w: win.w, h: win.h };
        Object.assign(win, { x: c.zone === 'left' ? 0 : Math.round(A.w / 2), y: A.y, w: Math.round(A.w / 2), h: A.h });
        animPlace(win);
      }
    });
    $$('.los-win__rs', win.el).forEach((hd) => dragify(hd, {
      start() { if (win.max || S.mobile) return false; return { x: win.x, y: win.y, w: win.w, h: win.h, d: hd.getAttribute('data-rs') }; },
      move(dx, dy, ev, c) {
        const minW = 320, minH = 200;
        if (c.d.indexOf('r') >= 0) win.w = Math.max(minW, c.w + dx);
        if (c.d.indexOf('b') >= 0) win.h = Math.max(minH, Math.min(c.h + dy, innerHeight - win.y - 4));
        if (c.d.indexOf('l') >= 0) { const nw = Math.max(minW, c.w - dx); win.x = c.x + (c.w - nw); win.w = nw; }
        place(win);
      }
    }));
  }
  function showSnap(zone) {
    const s = S.snap;
    if (!zone) { s.hidden = true; return; }
    const A = workArea();
    const r = zone === 'max' ? A : { x: zone === 'left' ? 0 : A.w / 2, y: A.y, w: A.w / 2, h: A.h };
    Object.assign(s.style, { left: r.x + 6 + 'px', top: r.y + 6 + 'px', width: r.w - 12 + 'px', height: r.h - 12 + 'px' });
    s.hidden = false;
  }
  function animPlace(win) {
    if (motionOK()) { win.el.classList.add('is-anim'); setTimeout(() => win.el && win.el.classList.remove('is-anim'), 260); }
    place(win);
  }
  function setMax(win, on, anim) {
    if (on === win.max) return;
    if (on) { win.prev = { x: win.x, y: win.y, w: win.w, h: win.h }; const A = workArea(); Object.assign(win, A); }
    else if (win.prev) Object.assign(win, win.prev);
    win.max = on;
    win.el.classList.toggle('is-max', on);
    if (anim) animPlace(win); else place(win);
  }
  function toggleMax(win) { if (!S.mobile) setMax(win, !win.max, true); }

  function focusWin(win, restore) {
    if (!win) return;
    if (win.min) { if (restore) restoreWin(win); else return; }
    win.el.style.zIndex = ++S.z;
    S.wins.forEach((w) => w.el.classList.toggle('is-focused', w === win));
    if (S.focused !== win) { S.focused = win; updateAppName(); }
  }
  function topWindow() { return S.wins.filter((w) => !w.min).sort((a, b) => (+b.el.style.zIndex) - (+a.el.style.zIndex))[0] || null; }
  function closeWin(win) {
    if (!win || !S.wins.includes(win)) return;
    S.wins.splice(S.wins.indexOf(win), 1);
    const done = () => { if (win.onClose) win.onClose(win); win.el.remove(); };
    if (motionOK() && !win.min) { const a = win.el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.95)' }], { duration: 140, easing: 'ease-in' }); a.onfinish = done; }
    else done();
    if (S.focused === win) { S.focused = null; focusWin(topWindow()); updateAppName(); }
    renderDock();
  }
  function dockTargetFor(win) {
    const el = S.dock && (S.dock.querySelector('[data-win="' + win.id + '"]') || S.dock.querySelector('[data-item="a:' + win.app + '"]') || S.dock.querySelector('[data-item="a:finder"]'));
    return el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight, width: 0, height: 0 };
  }
  function genie(win, reverse) {
    const r = dockTargetFor(win);
    const tx = r.left + r.width / 2 - (win.x + win.w / 2), ty = r.top + r.height / 2 - (win.y + win.h / 2);
    const frames = [{ transform: 'none', opacity: 1 }, { transform: `translate(${tx}px, ${ty}px) scale(.08, .04)`, opacity: 0.2 }];
    return win.el.animate(reverse ? frames.reverse() : frames, { duration: 300, easing: 'cubic-bezier(.5,0,.2,1)' });
  }
  function minimizeWin(win) {
    if (!win || win.min || win.dialog) return;
    win.min = true;
    renderDock();
    const finish = () => { win.el.hidden = true; };
    if (motionOK() && !S.mobile) genie(win, false).onfinish = finish; else finish();
    if (S.focused === win) { S.focused = null; focusWin(topWindow()); updateAppName(); renderDock(); }
  }
  function restoreWin(win) {
    win.min = false;
    win.el.hidden = false;
    if (motionOK() && !S.mobile) genie(win, true);
    focusWin(win);
    renderDock();
  }
  function setWinTitle(win, title) {
    win.title = title;
    win.nameEl.textContent = title;
    win.el.setAttribute('aria-label', title);
    if (S.focused === win) updateAppName();
    renderDock();
  }
  const winOf = (node) => S.wins.find((w) => w.el.contains(node));

  /* ============================================================
     OPENING THINGS
     ============================================================ */
  function track(it) {
    if (!it || it.kind === 'folder') return;
    const rec = store.get('lucaos-recents', []).filter((x) => x !== it.id);
    rec.unshift(it.id);
    store.set('lucaos-recents', rec.slice(0, 24));
    S.opened.add(it.id);
    if (S.opened.size === 5) achievement('Curious explorer: 5 things opened', '🧭');
    if (S.opened.size === 15) achievement('Power user: 15 things opened', '🚀');
  }
  function achievement(text, icon) { notify({ icon: { e: icon, bg: 'linear-gradient(160deg,#ffe27a,#f59e0b)' }, title: t('Achievement unlocked'), body: t(text) }); }

  function openItem(it, opts) {
    if (!it) return;
    opts = opts || {};
    if (it.kind === 'folder') {
      if (opts.finder) finderGo(opts.finder, it.path);
      else openFinder(it.path);
      return;
    }
    track(it);
    if (it.kind === 'app') return openApp(it.app);
    if (it.kind === 'link') {
      if (opts.newTab) { window.open(it.href, '_blank', 'noopener'); return; }
      return openBrowser(it.href, it.name, it.icon);
    }
    if (it.kind === 'file') {
      if (!S.trashDug) { S.trashDug = true; achievement('Digital archaeologist: you went through the trash', '🏺'); }
      dialog({ icon: it.icon, title: it.name, text: it.desc, buttons: [{ label: t('OK'), primary: true }] });
      if (it.act === 'quote') setTimeout(() => flashWidget('w:quote'), 600);
    }
  }
  function openApp(id) {
    if (id !== 'finder' && id !== 'navigator') {
      const existing = S.wins.find((w) => w.app === id);
      if (existing) return focusWin(existing, true);
    }
    if (SYS_APPS[id]) return SYS_APPS[id].open();
    const a = SECTION_APPS.find((x) => x.id === id);
    if (!a) return;
    const nodes = a.sel.map((s) => $(s)).filter(Boolean);
    if (!nodes.length) return;
    const docEl = h('div', { class: 'los-doc los-doc--' + id });
    nodes.forEach((n) => adopt(n, docEl));
    createWindow({ kind: 'section', app: id, title: a.name(), icon: a.icon, w: a.w, h: a.h, body: docEl, onClose: () => nodes.forEach(release) });
  }
  /* Ancore interne (#id) cliccate dentro il sistema. */
  function openAnchor(id) {
    const map = { projects: () => openFinder('projects'), games: () => openFinder('games'), cabinet: () => openFinder('cabinet'),
      'social-links': () => openApp('contact'), 'daily-quote': () => flashWidget('w:quote'), testimonials: () => flashWidget('w:testimonials') };
    if (map[id]) return map[id]();
    if (SECTION_APPS.some((a) => a.id === id)) openApp(id);
  }

  /* ---------------- Navigator (browser) ---------------- */
  const IFRAME_ALLOW = 'camera; microphone; fullscreen; autoplay; clipboard-read; clipboard-write; geolocation; gamepad; accelerometer; gyroscope; magnetometer; xr-spatial-tracking; display-capture; web-share; midi; screen-wake-lock; picture-in-picture';
  function prettyPath(href) {
    try { const u = new URL(href, location.href); const base = new URL('.', location.href).pathname; let p = u.pathname; if (p.indexOf(base) === 0) p = p.slice(base.length); return decodeURIComponent(p + u.search) || '/'; }
    catch (e) { return href; }
  }
  function openBrowser(href, title, icon) {
    if (href) {
      const abs = new URL(href, location.href).href;
      const ex = S.wins.find((w) => w.kind === 'browser' && w.data.src === abs);
      if (ex) return focusWin(ex, true);
    }
    const st = { src: null };
    const frameWrap = h('div', { class: 'los-nav__frame' });
    const spinner = h('div', { class: 'los-nav__spin', 'aria-hidden': 'true' }, [h('i'), h('span', { text: t('Loading…') })]);
    const url = h('input', { class: 'los-url__in', type: 'text', 'aria-label': t('Type a project, a game or a path'), placeholder: t('Type a project, a game or a path'), spellcheck: 'false', autocomplete: 'off' });
    const lock = h('span', { class: 'los-url__lock' }, [fa('fa-lock')]);
    const urlBox = h('label', { class: 'los-url' }, [lock, url]);
    let iframe = null;
    const go = (u, ttl, ic) => {
      st.src = new URL(u, location.href).href;
      win.data.src = st.src;
      url.value = prettyPath(u);
      start.hidden = true;
      if (!iframe) {
        iframe = h('iframe', { title: ttl || 'Navigator', allow: IFRAME_ALLOW, allowfullscreen: true, referrerpolicy: 'same-origin' });
        frameWrap.appendChild(iframe);
        iframe.addEventListener('load', () => {
          spinner.hidden = true;
          try {
            const loc = iframe.contentWindow.location;
            if (loc.href === 'about:blank') return;
            st.src = loc.href; win.data.src = loc.href; url.value = prettyPath(loc.href);
            const dt = iframe.contentDocument && iframe.contentDocument.title;
            if (dt && !win.data.fixedTitle) setWinTitle(win, dt);
          } catch (e) { /* cross-origin: lasciamo il titolo com'e' */ }
        });
      }
      spinner.hidden = false;
      win.data.fixedTitle = !!ttl;
      if (ttl) setWinTitle(win, ttl);
      if (ic) { win.icon = ic; const slot = $('.los-win__ico', win.el); slot.textContent = ''; slot.appendChild(iconEl(ic, 'xs')); renderDock(); }
      iframe.src = u;
    };
    const tb = (icn, label, fn) => h('button', { type: 'button', class: 'los-tb', 'aria-label': label, title: label, onclick: fn }, [fa(icn)]);
    const nav = (dir) => { try { if (dir) iframe.contentWindow.history.go(dir); else iframe.contentWindow.location.reload(); } catch (e) { if (!dir && iframe) iframe.src = iframe.src; } };
    const left = [tb('fa-chevron-left', t('Back'), () => iframe && nav(-1)), tb('fa-chevron-right', t('Forward'), () => iframe && nav(1)), tb('fa-rotate-right', t('Reload'), () => iframe && nav(0))];
    const right = [tb('fa-arrow-up-right-from-square', t('Open in New Tab'), () => window.open(st.src || location.href, '_blank', 'noopener'))];

    // Pagina iniziale: progetti e giochi in evidenza.
    const fav = Array.from(S.index.values()).filter((i) => i.featured).slice(0, 18);
    const start = h('div', { class: 'los-nav__start' }, [
      h('h2', { text: t('Favourites') }),
      h('div', { class: 'los-nav__favs' }, fav.map((it) => h('button', { type: 'button', class: 'los-nav__fav', onclick: () => { track(it); go(it.href, it.name, it.icon); } }, [iconEl(it.icon, 'm'), h('span', { text: it.name })])))
    ]);
    url.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const v = url.value.trim();
      if (!v) return;
      if (/^https?:\/\//i.test(v)) { window.open(v, '_blank', 'noopener'); return; }
      if (/[/.]/.test(v) && !/\s/.test(v)) { go(v); return; }
      const hit = search(v, null, 1).find((i) => i.kind === 'link');
      if (hit) { track(hit); go(hit.href, hit.name, hit.icon); }
    });
    url.addEventListener('focus', () => url.select());
    const win = createWindow({ kind: 'browser', app: 'navigator', title: title || t('Start Page'), icon: icon || SYS_APPS.navigator.icon,
      w: Math.min(1180, Math.round(innerWidth * 0.82)), h: Math.min(800, innerHeight - 130), toolsLeft: left, tools: [urlBox].concat(right),
      body: [start, frameWrap, spinner] });
    spinner.hidden = true;
    if (href) go(href, title, icon); else setTimeout(() => url.focus(), 50);
    return win;
  }

  /* ---------------- Finder ---------------- */
  function openFinder(path) {
    const ex = S.wins.find((w) => w.kind === 'finder' && w.data.fs.hist[w.data.fs.i] === path);
    if (ex) return focusWin(ex, true);
    const fs = { hist: [path], i: 0, view: store.get('lucaos-view', 'grid'), sel: null, q: '' };
    const tb = (icn, label, fn) => h('button', { type: 'button', class: 'los-tb', 'aria-label': label, title: label, onclick: fn }, [fa(icn)]);
    const backB = tb('fa-chevron-left', t('Back'), () => finderStep(win, -1));
    const fwdB = tb('fa-chevron-right', t('Forward'), () => finderStep(win, 1));
    const gridB = tb('fa-table-cells-large', t('as Icons'), () => setView('grid'));
    const listB = tb('fa-list', t('as List'), () => setView('list'));
    const searchIn = h('input', { type: 'search', class: 'los-search', placeholder: t('Search'), 'aria-label': t('Search') });
    const side = h('nav', { class: 'los-side', 'aria-label': 'Sidebar' });
    const view = h('div', { class: 'los-fview', role: 'listbox', tabindex: '0', 'aria-label': folderName(path) });
    const status = h('div', { class: 'los-status' });
    const prev = h('aside', { class: 'los-preview', 'aria-live': 'polite' });
    const body = h('div', { class: 'los-finder' }, [side, h('div', { class: 'los-fmain' }, [view, status]), prev]);
    const win = createWindow({ kind: 'finder', app: 'finder', title: folderName(path), icon: folderIcon(path), w: 940, h: 580,
      toolsLeft: [backB, fwdB], tools: [h('div', { class: 'los-seg' }, [gridB, listB]), searchIn], body });
    Object.assign(win.data, { fs, side, view, status, prev, backB, fwdB, gridB, listB, searchIn });
    function setView(v) { fs.view = v; store.set('lucaos-view', v); renderFinder(win); }
    let qT = 0;
    searchIn.addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => { fs.q = searchIn.value; fs.sel = null; renderFinder(win); }, 120); });
    view.addEventListener('keydown', (e) => finderKeys(win, e));
    view.addEventListener('pointerdown', (e) => { if (e.target === view) { fs.sel = null; paintSelection(win); } });
    view.addEventListener('contextmenu', (e) => { if (e.target === view && fs.hist[fs.i] === 'trash') { e.preventDefault(); showMenu([{ label: t('Empty Trash'), action: emptyTrash }], e.clientX, e.clientY); } });
    renderSidebar(win);
    renderFinder(win);
    return win;
  }
  function renderSidebar(win) {
    const { side } = win.data;
    side.textContent = '';
    const group = (label, paths) => {
      side.appendChild(h('div', { class: 'los-side__h', text: t(label) }));
      paths.forEach((p) => side.appendChild(h('button', { type: 'button', class: 'los-side__it', 'data-path': p, onclick: () => finderGo(win, p) },
        [fa((FOLDERS[p] || {}).fa || 'fa-folder'), h('span', { text: folderName(p) })])));
    };
    group('Favorites', ['recents', 'apps', 'desktop', 'documents']);
    group('Locations', ['home', 'projects', 'games', 'cabinet', 'protos', 'trash']);
  }
  function finderGo(win, path) {
    const fs = win.data.fs;
    fs.hist = fs.hist.slice(0, fs.i + 1);
    fs.hist.push(path); fs.i = fs.hist.length - 1;
    fs.sel = null; fs.q = ''; win.data.searchIn.value = '';
    renderFinder(win);
  }
  function finderStep(win, d) {
    const fs = win.data.fs;
    const ni = clamp(fs.i + d, 0, fs.hist.length - 1);
    if (ni === fs.i) return;
    fs.i = ni; fs.sel = null; fs.q = ''; win.data.searchIn.value = '';
    renderFinder(win);
  }
  function renderFinder(win) {
    const D = win.data, fs = D.fs, path = fs.hist[fs.i];
    const [r, sub] = path.split('/');
    setWinTitle(win, fs.q ? t('Search') + ': “' + fs.q + '”' : (sub ? folderName(r) + ' › ' : '') + folderName(path));
    const slot = $('.los-win__ico', win.el); slot.textContent = ''; slot.appendChild(iconEl(folderIcon(path), 'xs'));
    $$('.los-side__it', D.side).forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-path') === r));
    D.backB.disabled = fs.i === 0; D.fwdB.disabled = fs.i >= fs.hist.length - 1;
    D.gridB.classList.toggle('is-on', fs.view === 'grid'); D.listB.classList.toggle('is-on', fs.view === 'list');
    const items = fs.q ? search(fs.q, r) : fsList(path);
    D.items = items;
    D.view.className = 'los-fview is-' + fs.view;
    D.view.setAttribute('aria-label', folderName(path));
    D.view.textContent = '';
    if (!items.length) D.view.appendChild(h('div', { class: 'los-empty' }, [iconEl(folderIcon(path), 'l'), h('p', { text: r === 'trash' ? t('Trash is empty') : t('No items') })]));
    if (fs.view === 'list' && items.length) D.view.appendChild(h('div', { class: 'los-lhead', 'aria-hidden': 'true' }, [h('span', { text: 'Name' }), h('span', { text: t('Kind') }), h('span', { text: t('Category') })]));
    items.forEach((it, i) => D.view.appendChild(finderTile(win, it, i)));
    D.status.textContent = '';
    D.status.append(h('span', { text: items.length + ' ' + t(items.length === 1 ? 'item' : 'items') + (r === 'home' ? ' · ' + (S.index.size) + ' total' : '') }));
    if (r === 'trash' && items.length) D.status.appendChild(h('button', { type: 'button', class: 'los-btn los-btn--sm', text: t('Empty Trash'), onclick: emptyTrash }));
    renderPreview(win);
    D.view.scrollTop = 0;
  }
  function finderTile(win, it, i) {
    const fs = win.data.fs;
    const tile = h('button', { type: 'button', class: 'los-ftile', role: 'option', 'aria-selected': 'false', 'data-i': i, title: it.name }, [
      iconEl(it.icon, fs.view === 'list' ? 'xs' : 'l'),
      h('span', { class: 'los-ftile__name', text: it.name }),
      fs.view === 'list' ? h('span', { class: 'los-ftile__kind', text: kindOf(it) }) : null,
      fs.view === 'list' ? h('span', { class: 'los-ftile__cat', text: it.cat ? catName(it.cat) : it.count ? it.count + ' ' + t('items') : '' }) : null,
      it.count && fs.view === 'grid' ? h('span', { class: 'los-ftile__count', text: String(it.count) }) : null
    ]);
    tile.addEventListener('click', () => { fs.sel = i; paintSelection(win); });
    tile.addEventListener('dblclick', () => openItem(it, { finder: win }));
    tile.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && S.mobile) openItem(it, { finder: win }); });
    tile.addEventListener('contextmenu', (e) => { e.preventDefault(); fs.sel = i; paintSelection(win); showMenu(itemMenu(it, win), e.clientX, e.clientY); });
    return tile;
  }
  function paintSelection(win) {
    const fs = win.data.fs;
    $$('.los-ftile', win.data.view).forEach((el) => { const on = +el.getAttribute('data-i') === fs.sel; el.classList.toggle('is-sel', on); el.setAttribute('aria-selected', on ? 'true' : 'false'); });
    renderPreview(win);
  }
  function renderPreview(win) {
    const D = win.data, fs = D.fs;
    const it = fs.sel != null ? D.items[fs.sel] : null;
    D.prev.textContent = '';
    if (!it) {
      const p = fs.hist[fs.i];
      D.prev.append(iconEl(folderIcon(p), 'xl'), h('h3', { text: folderName(p) }), h('p', { class: 'los-muted', text: (D.items || []).length + ' ' + t('items') }));
      return;
    }
    D.prev.append(iconEl(it.icon, 'xl'), h('h3', { text: it.name }), h('p', { class: 'los-muted', text: kindOf(it) + (it.cat ? ' · ' + catName(it.cat) : '') }));
    if (it.desc) D.prev.appendChild(h('p', { class: 'los-preview__desc', text: it.desc }));
    if (it.badges && it.badges.length) D.prev.appendChild(h('div', { class: 'los-tags' }, it.badges.slice(0, 6).map((b) => h('span', { text: b }))));
    if (it.needsCam) D.prev.appendChild(h('p', { class: 'los-warn' }, [fa('fa-camera'), ' ' + t('Needs the camera')]));
    const acts = h('div', { class: 'los-preview__acts' }, [h('button', { type: 'button', class: 'los-btn los-btn--primary', text: t('Open'), onclick: () => openItem(it, { finder: win }) })]);
    if (it.kind === 'link') acts.appendChild(h('button', { type: 'button', class: 'los-btn', onclick: () => openItem(it, { newTab: true }) }, [fa('fa-arrow-up-right-from-square'), ' ' + t('Open in New Tab')]));
    D.prev.appendChild(acts);
  }
  function finderKeys(win, e) {
    const fs = win.data.fs, n = (win.data.items || []).length;
    if (!n) return;
    const tiles = $$('.los-ftile', win.data.view);
    let cols = 1;
    if (fs.view === 'grid' && tiles.length) { const top = tiles[0].offsetTop; cols = tiles.filter((t2) => t2.offsetTop === top).length || 1; }
    let s = fs.sel == null ? -1 : fs.sel;
    if (e.key === 'ArrowRight') s = s + 1; else if (e.key === 'ArrowLeft') s = s - 1;
    else if (e.key === 'ArrowDown') s = s < 0 ? 0 : s + cols; else if (e.key === 'ArrowUp') s = s - cols;
    else if (e.key === 'Enter' && fs.sel != null) { e.preventDefault(); openItem(win.data.items[fs.sel], { finder: win }); return; }
    else if (e.key === 'Backspace' && (e.metaKey || e.altKey)) { finderStep(win, -1); return; }
    else return;
    e.preventDefault();
    fs.sel = clamp(s, 0, n - 1);
    paintSelection(win);
    const el = tiles[fs.sel]; if (el) el.scrollIntoView({ block: 'nearest' });
  }
  function emptyTrash() {
    dialog({ icon: { trash: 1 }, title: t('Empty Trash') + '?', text: 'bugs_2019.js, motivation.exe…', buttons: [{ label: t('Cancel') }, { label: t('Empty Trash'), primary: true, fn: () => {
      raw.set('lucaos-trash-emptied', '1');
      S.wins.filter((w) => w.kind === 'finder').forEach(renderFinder);
      renderDock();
      if (motionOK()) { const tr = S.dock.querySelector('[data-item="f:trash"] .los-ico'); if (tr) tr.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-12deg)' }, { transform: 'rotate(10deg)' }, { transform: 'rotate(0)' }], { duration: 420 }); }
    } }] });
  }
  function itemMenu(it, finderWin) {
    const m = [{ label: t('Open'), action: () => openItem(it, finderWin ? { finder: finderWin } : null) }];
    if (it.kind === 'link') m.push({ label: t('Open in New Tab'), action: () => openItem(it, { newTab: true }) });
    if (it.kind === 'file') m.push({ label: t('Put Back'), action: () => dialog({ icon: it.icon, title: it.name, text: t('Some things are better left in the trash.'), buttons: [{ label: t('OK'), primary: true }] }) });
    if (!finderWin && it.root) m.push({ label: t('Show in Finder'), action: () => openFinder(it.root === 'projects' || it.root === 'games' ? it.root + '/' + it.cat : it.root) });
    m.push({ sep: true }, { label: t('Get Info'), action: () => getInfo(it) });
    return m;
  }
  function getInfo(it) {
    const rows = [[t('Kind'), kindOf(it)]];
    if (it.cat) rows.push([t('Category'), catName(it.cat)]);
    if (it.href) rows.push([t('Where'), prettyPath(it.href)]);
    if (it.count) rows.push([t('items'), String(it.count)]);
    const body = h('div', { class: 'los-info' }, [
      h('div', { class: 'los-info__head' }, [iconEl(it.icon, 'l'), h('div', {}, [h('strong', { text: it.name }), h('small', { text: kindOf(it) })])]),
      it.desc ? h('p', { text: it.desc }) : null,
      h('dl', {}, [].concat.apply([], rows.map(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })])))
    ]);
    createWindow({ kind: 'info', title: it.name + ' — ' + t('Get Info'), icon: it.icon, w: 340, h: 420, body, dialog: true });
  }

  /* ---------------- Terminal ---------------- */
  function openTerminal() {
    const out = h('div', { class: 'los-term__out', role: 'log', 'aria-live': 'polite' });
    const ps = h('span', { class: 'los-term__ps' });
    const input = h('input', { class: 'los-term__in', 'aria-label': 'Terminal input', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const body = h('div', { class: 'los-term', onclick: () => { if (!getSelection().toString()) input.focus(); } }, [out, h('div', { class: 'los-term__line' }, [ps, input])]);
    const st = { cwd: 'home', hist: store.get('lucaos-term-hist', []), hi: -1 };
    const win = createWindow({ kind: 'terminal', app: 'terminal', title: 'luca — lsh — 80×24', icon: SYS_APPS.terminal.icon, w: 700, h: 440, body, cls: 'los-win--dark' });
    const print = (txt, cls) => { out.appendChild(h('div', { class: 'los-term__row' + (cls ? ' ' + cls : ''), text: txt })); body.scrollTop = body.scrollHeight; };
    const printNodes = (nodes) => { out.appendChild(h('div', { class: 'los-term__row' }, nodes)); body.scrollTop = body.scrollHeight; };
    const disp = (p) => { if (p === 'home') return '~'; const [r, sub] = p.split('/'); return '~/' + (FOLDERS[r] ? FOLDERS[r].name : r).replace(/\s/g, '\\ ') + (sub ? '/' + catName(sub).replace(/\s/g, '\\ ') : ''); };
    const prompt = () => { ps.textContent = 'luca@lucaos ' + disp(st.cwd) + ' % '; };
    const childFolders = (p) => (p === 'home' ? fsList('home') : fsList(p)).filter((i) => i.kind === 'folder');
    const resolveDir = (arg) => {
      let p = arg.startsWith('~') || arg.startsWith('/') ? 'home' : st.cwd;
      for (const seg of arg.replace(/^[~/]+/, '').split('/').filter(Boolean)) {
        if (seg === '.') continue;
        if (seg === '..') { p = p.indexOf('/') > 0 ? p.split('/')[0] : 'home'; continue; }
        const s = norm(seg.replace(/\\ /g, ' '));
        const hit = childFolders(p).find((f) => norm(f.name) === s || slug(f.name) === s || f.path.split('/').pop() === s) || childFolders(p).find((f) => norm(f.name).startsWith(s));
        if (!hit) return null;
        p = hit.path;
      }
      return p;
    };
    const filesHere = () => (st.cwd === 'home' ? [{ name: 'about.txt', kind: 'txt' }, { name: 'contact.vcf', kind: 'txt' }] : []);
    const findHere = (arg) => { const s = norm(arg); const list = fsList(st.cwd); return list.find((i) => norm(i.name) === s) || list.find((i) => norm(i.name).startsWith(s)); };
    const aboutText = () => ($$('#about .about-content p').map((p) => p.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n')) || 'Luca Gandolfi — Full-Stack Engineer.';
    const CMDS = {
      help() { print('Available commands:\n  ls [dir]        list a folder          cd <dir>     change folder\n  open <name|.>   open an item or folder  cat <file>   print a file\n  pwd  whoami  date  echo  clear  history  neofetch\n  theme [name]    change LucaOS theme     style [name] change page style\n  projects  games  sudo  exit'); },
      ls(args) {
        const p = args[0] ? resolveDir(args[0]) : st.cwd;
        if (!p) return print('ls: ' + args[0] + ': No such file or directory', 'is-err');
        const list = fsList(p);
        const nodes = [];
        list.forEach((i) => { nodes.push(h('span', { class: 'los-term__ls is-' + i.kind, text: i.name.replace(/\s/g, '\\ ') + (i.kind === 'folder' ? '/' : i.kind === 'app' ? '*' : '') })); });
        if (p === 'home') filesHere().forEach((f) => nodes.push(h('span', { class: 'los-term__ls', text: f.name })));
        if (!nodes.length) return print('');
        printNodes(nodes);
      },
      cd(args) { const p = args.length ? resolveDir(args.join(' ')) : 'home'; if (!p) return print('cd: no such file or directory: ' + args.join(' '), 'is-err'); st.cwd = p; },
      pwd() { print('/Users/luca' + disp(st.cwd).slice(1).replace(/\\ /g, ' ')); },
      open(args) {
        const a = args.join(' ');
        if (!a) return print('usage: open <name>', 'is-err');
        if (a === '.') { openFinder(st.cwd); return print('Opening ' + disp(st.cwd) + ' in Finder…'); }
        const it = findHere(a) || search(a, null, 1)[0];
        if (!it) return print('The file ' + a + ' does not exist.', 'is-err');
        print('Opening ' + it.name + '…');
        openItem(it);
      },
      cat(args) {
        const a = args.join(' ');
        if (!a) return print('usage: cat <file>', 'is-err');
        if (norm(a) === 'about.txt') return print(aboutText());
        if (norm(a) === 'contact.vcf') return print('BEGIN:VCARD\nFN:Luca Gandolfi\nEMAIL:luca.gandolfi7@hotmail.com\nURL:https://github.com/LucaGandolfi77\nEND:VCARD');
        const it = findHere(a);
        if (!it) return print('cat: ' + a + ': No such file or directory', 'is-err');
        if (it.kind === 'folder') return print('cat: ' + a + ': Is a directory', 'is-err');
        print(it.name + '\n' + (it.desc || '(binary file)'));
      },
      whoami() { const t1 = $('.header .title'); print((t1 && t1.textContent.trim()) || 'luca'); },
      date() { print(new Date().toString()); },
      echo(args) { print(args.join(' ')); },
      clear() { out.textContent = ''; },
      history() { print(st.hist.slice(-20).map((c, i) => String(i + 1).padStart(4) + '  ' + c).join('\n')); },
      projects() { CMDS.ls(['~/Projects']); },
      games() { CMDS.ls(['~/Games']); },
      neofetch() {
        const logo = ['    ██        ', '    ██    ▄▄  ', '    ██   ████ ', '    ██    ▀▀  ', '    ██        ', '    ████████  ', '    ████████  '];
        const up = Math.round((performance.now()) / 60000);
        const info = ['luca@lucaos', '-----------', 'OS: LucaOS 26 “Fidenza”', 'Host: ' + (navigator.userAgentData && navigator.userAgentData.brands ? navigator.userAgentData.brands.map((b) => b.brand).filter((b) => !/Not/.test(b)).join(', ') : 'Web browser'),
          'Kernel: JavaScript ES2024', 'Uptime: ' + up + ' min', 'Packages: ' + (S.counts ? Object.values(S.counts.projects).reduce((a, b) => a + b, 0) : 0) + ' projects, ' + (S.counts ? Object.values(S.counts.games).reduce((a, b) => a + b, 0) : 0) + ' games',
          'Shell: lsh 1.0', 'Resolution: ' + innerWidth + 'x' + innerHeight, 'Theme: ' + THEMES[resolvedTheme()].label, 'CPU: Luca Brain™ (∞ cores)', 'Memory: 2 espressos / day'];
        const rows = [];
        for (let i = 0; i < Math.max(logo.length, info.length); i++) rows.push((logo[i] || '              ') + '  ' + (info[i] || ''));
        print(rows.join('\n'), 'is-accent');
      },
      theme(args) {
        if (!args[0]) return print('themes: ' + Object.keys(THEMES).join(', ') + '\ncurrent: ' + raw.get('lucaos-theme', 'auto'));
        if (!THEMES[args[0]]) return print('theme: unknown theme ' + args[0], 'is-err');
        setThemePref(args[0]); print('Theme set to ' + THEMES[args[0]].label + '.');
      },
      style(args) {
        const PS = window.PortfolioStyle;
        if (!args[0]) return print('styles: ' + (PS ? PS.styles.join(', ') : 'n/a'));
        if (!PS || PS.styles.indexOf(args[0]) < 0) return print('style: unknown style ' + args[0], 'is-err');
        print('Switching to ' + args[0] + '… bye!'); setTimeout(() => PS.choose(args[0]), 400);
      },
      sudo(args) {
        if (norm(args.join(' ')).indexOf('hire') >= 0) { print('[sudo] password for recruiter: ********\n✔ Access granted. Opening Contacts…', 'is-ok'); setTimeout(() => openApp('contact'), 500); return; }
        print('Nice try. This incident will be reported to Luca’s mum.', 'is-err');
      },
      rm(args) { if (args.join(' ').indexOf('-rf') >= 0) return print('rm: permission denied: this portfolio is load-bearing.', 'is-err'); print('rm: use the Trash, like a civilised person.'); },
      exit() { closeWin(win); },
      coffee() { print('☕ Brewing… done. Productivity +20%.'); },
      hello() { print('Hello, human. Try “open tetris” or “sudo hire luca”.'); }
    };
    const run = (line) => {
      printNodes([h('span', { class: 'los-term__ps', text: ps.textContent }), document.createTextNode(line)]);
      const trimmed = line.trim();
      if (!trimmed) return;
      st.hist.push(trimmed); st.hist = st.hist.slice(-80); store.set('lucaos-term-hist', st.hist); st.hi = -1;
      const parts = trimmed.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g).map((p) => p.replace(/^["']|["']$/g, ''));
      const cmd = parts.shift().toLowerCase();
      if (CMDS[cmd]) CMDS[cmd](parts); else print('lsh: command not found: ' + cmd, 'is-err');
      prompt();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const v = input.value; input.value = ''; run(v); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (!st.hist.length) return; st.hi = st.hi < 0 ? st.hist.length - 1 : Math.max(0, st.hi - 1); input.value = st.hist[st.hi]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (st.hi < 0) return; st.hi++; if (st.hi >= st.hist.length) { st.hi = -1; input.value = ''; } else input.value = st.hist[st.hi]; }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const m = input.value.match(/^(\S+\s+)(.*)$/);
        if (!m) { const c = Object.keys(CMDS).filter((k) => k.startsWith(input.value)); if (c.length === 1) input.value = c[0] + ' '; else if (c.length) print(c.join('  ')); return; }
        const pre = norm(m[2].replace(/\\ /g, ' '));
        const names = fsList(st.cwd).map((i) => i.name).concat(filesHere().map((f) => f.name)).filter((n) => norm(n).startsWith(pre));
        if (names.length === 1) input.value = m[1] + names[0].replace(/\s/g, '\\ ');
        else if (names.length) print(names.join('  '));
      } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.textContent = ''; }
    });
    print('Last login: ' + new Date().toLocaleString() + ' on ttys001');
    print('Welcome to LucaOS. Type “help” to get started.', 'is-accent');
    prompt();
    setTimeout(() => input.focus(), 60);
  }

  /* ---------------- System Settings ---------------- */
  function setThemePref(name) { raw.set('lucaos-theme', name); applyTheme(); refreshSettings(); }
  function refreshSettings() { S.wins.filter((w) => w.kind === 'settings').forEach((w) => w.data.render()); }
  function openSettings(pane) {
    const ex = S.wins.find((w) => w.kind === 'settings');
    if (ex) { if (pane) { ex.data.pane = pane; ex.data.render(); } return focusWin(ex, true); }
    const side = h('nav', { class: 'los-side' });
    const main = h('div', { class: 'los-set' });
    const win = createWindow({ kind: 'settings', app: 'settings', title: t('System Settings'), icon: SYS_APPS.settings.icon, w: 780, h: 560, body: h('div', { class: 'los-settings' }, [side, main]) });
    const PANES = [['appearance', 'Appearance', 'fa-circle-half-stroke'], ['wallpaper', 'Wallpaper', 'fa-image'], ['desktop', 'Desktop & Dock', 'fa-table-cells'], ['style', 'Page Style', 'fa-palette'], ['about', 'About', 'fa-circle-info']];
    win.data.pane = pane || 'appearance';
    const card = (title, kids) => h('section', { class: 'los-card' }, [title ? h('h3', { text: t(title) }) : null].concat(kids));
    const row = (label, ctl) => h('div', { class: 'los-row' }, [h('span', { text: t(label) }), ctl]);
    const toggle = (on, fn) => { const b = h('button', { type: 'button', role: 'switch', class: 'los-switch', 'aria-checked': on ? 'true' : 'false', onclick: () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v ? 'true' : 'false'); fn(v); } }, [h('i')]); return b; };
    win.data.render = function () {
      side.textContent = '';
      PANES.forEach(([id, label, icn]) => side.appendChild(h('button', { type: 'button', class: 'los-side__it' + (win.data.pane === id ? ' is-active' : ''), onclick: () => { win.data.pane = id; win.data.render(); } }, [fa(icn), h('span', { text: t(label) })])));
      main.textContent = '';
      const p = win.data.pane;
      main.appendChild(h('h2', { text: t((PANES.find((x) => x[0] === p) || PANES[0])[1]) }));
      if (p === 'appearance') {
        const cur = raw.get('lucaos-theme', 'auto');
        main.appendChild(card('Theme', [h('div', { class: 'los-themes' }, Object.keys(THEMES).map((k) => h('button', { type: 'button', class: 'los-theme' + (cur === k ? ' is-on' : ''), 'aria-pressed': cur === k ? 'true' : 'false', onclick: () => setThemePref(k) }, [h('span', { class: 'los-theme__sw', style: 'background:' + THEMES[k].sw }), h('span', { text: k === 'auto' ? t('Auto') : THEMES[k].label })])))]));
        const acc = raw.get('lucaos-accent', '');
        main.appendChild(card('Accent color', [h('div', { class: 'los-accents' }, ACCENTS.map((c) => h('button', { type: 'button', class: 'los-accent' + (acc === c ? ' is-on' : ''), title: c || t('Theme default'), 'aria-label': c || t('Theme default'), style: c ? 'background:' + c : '', onclick: () => { raw.set('lucaos-accent', c || null); applyTheme(); win.data.render(); } })))]));
      } else if (p === 'wallpaper') {
        const cur = raw.get('lucaos-wall', 'theme');
        main.appendChild(card(null, [h('div', { class: 'los-walls' }, WALLS.map(([k, label]) => h('button', { type: 'button', class: 'los-wallopt' + (cur === k ? ' is-on' : ''), onclick: () => { raw.set('lucaos-wall', k); applyTheme(); win.data.render(); } }, [h('span', { class: 'los-wallopt__sw', 'data-wall': k }), h('span', { text: t(label) })])))]));
      } else if (p === 'desktop') {
        const size = store.get('lucaos-icon-size', 'm');
        const seg = h('div', { class: 'los-seg los-seg--text' }, [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']].map(([k, l]) => h('button', { type: 'button', class: 'los-tb' + (size === k ? ' is-on' : ''), text: t(l), onclick: () => { store.set('lucaos-icon-size', k); S.el.setAttribute('data-icons', k); layoutIcons(true); win.data.render(); } })));
        const dock = h('input', { type: 'range', min: '36', max: '76', step: '2', value: String(store.get('lucaos-dock-size', 52)), 'aria-label': t('Dock size') });
        dock.addEventListener('input', () => { store.set('lucaos-dock-size', +dock.value); applyDockSize(); });
        main.appendChild(card('Desktop & Dock', [
          row('Icon size', seg), row('Dock size', dock),
          row('Magnification', toggle(store.get('lucaos-magnify', true), (v) => store.set('lucaos-magnify', v))),
          row('Show Widgets', toggle(!store.get('lucaos-widgets-hidden', false), (v) => setWidgetsVisible(v))),
          row('Arrange icons in a grid', h('button', { type: 'button', class: 'los-btn', text: t('Clean up'), onclick: cleanUp }))
        ]));
        main.appendChild(card(null, [h('button', { type: 'button', class: 'los-btn los-btn--danger', text: t('Reset LucaOS'), onclick: resetAll })]));
      } else if (p === 'style') {
        const PS = window.PortfolioStyle;
        main.appendChild(h('p', { class: 'los-muted', text: t('Pick how the whole home page looks.') }));
        const opts = $$('#stylePicker [data-style-opt]');
        main.appendChild(card(null, [h('div', { class: 'los-styles' }, opts.map((o) => {
          const name = o.getAttribute('data-style-opt');
          const sw = $('.style-picker__swatch', o);
          return h('button', { type: 'button', class: 'los-styleopt' + (name === 'desktop' ? ' is-on' : ''), onclick: () => PS && PS.choose(name) }, [
            h('span', { class: 'los-styleopt__sw', style: sw ? sw.getAttribute('style') : '' }),
            h('span', {}, [h('strong', { text: ($('strong', o) || {}).textContent || name }), h('small', { text: ($('small', o) || {}).textContent || '' })])]);
        }))]));
      } else {
        main.appendChild(aboutBlock(false));
      }
    };
    win.data.render();
  }
  function aboutBlock(withFooter) {
    const total = (b) => (S.counts ? Object.values(S.counts[b]).reduce((a, c) => a + c, 0) : 0);
    return h('div', { class: 'los-aboutos' }, [
      h('div', { class: 'los-aboutos__logo', html: LOGO_SVG }),
      h('h2', { text: 'LucaOS' }), h('p', { class: 'los-muted', text: 'Version 26 · “Fidenza”' }),
      h('dl', {}, [h('dt', { text: 'Chip' }), h('dd', { text: 'Luca Brain™ M∞' }), h('dt', { text: 'Memory' }), h('dd', { text: '2 espressos / day' }),
        h('dt', { text: 'Luca HD' }), h('dd', { text: total('projects') + ' projects · ' + total('games') + ' games' }),
        h('dt', { text: 'Display' }), h('dd', { text: innerWidth + ' × ' + innerHeight })]),
      withFooter ? h('div', { class: 'los-aboutos__acts' }, [
        h('button', { type: 'button', class: 'los-btn', text: t('More Info…'), onclick: () => openApp('about') }),
        h('a', { class: 'los-btn los-btn--primary', href: './assets/CV_Gandolfi_Luca.pdf', download: 'CV_Gandolfi_Luca.pdf', text: t('Download CV') })]) : null
    ]);
  }
  function aboutOS() {
    const ex = S.wins.find((w) => w.kind === 'aboutos');
    if (ex) return focusWin(ex, true);
    const body = h('div', { class: 'los-aboutwin' }, [aboutBlock(true)]);
    const footer = $('.container > .footer') || $('footer.footer');
    if (footer) adopt(footer, body);
    createWindow({ kind: 'aboutos', title: t('About LucaOS'), icon: { finder: 1 }, w: 380, h: 560, body, dialog: true, onClose: () => footer && release(footer) });
  }
  function resetAll() {
    dialog({ icon: SYS_APPS.settings.icon, title: t('Reset LucaOS'), text: t('Restore defaults? Icons, notes and preferences will be reset.'), buttons: [{ label: t('Cancel') }, { label: t('Reset'), primary: true, fn: () => {
      try { Object.keys(localStorage).filter((k) => k.indexOf('lucaos-') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ok */ }
      unmount(); mount();
    } }] });
  }

  /* ---------------- dialogs & notifications ---------------- */
  function dialog(o) {
    let win;
    const body = h('div', { class: 'los-dialog' }, [
      iconEl(o.icon || { finder: 1 }, 'l'), h('h3', { text: o.title || '' }), o.text ? h('p', { text: o.text }) : null,
      h('div', { class: 'los-dialog__btns' }, (o.buttons || [{ label: t('OK'), primary: true }]).map((b) => h('button', { type: 'button', class: 'los-btn' + (b.primary ? ' los-btn--primary' : ''), text: b.label, onclick: () => { closeWin(win); if (b.fn) b.fn(); } })))
    ]);
    win = createWindow({ kind: 'alert', title: o.title || 'LucaOS', icon: o.icon, w: 340, h: 300, body, dialog: true });
    win.el.classList.add('los-win--alert');
    win.el.style.height = 'auto';
    win.h = win.el.offsetHeight;
    win.y = Math.round(clamp((innerHeight - win.h) / 2 - 40, MENUBAR_H + 8, innerHeight - win.h));
    place(win);
    const btn = $('.los-btn--primary', body); if (btn) setTimeout(() => btn.focus(), 30);
    return win;
  }
  function notify(o) {
    if (!S) return;
    const n = h('div', { class: 'los-toast', role: 'status' }, [
      iconEl(o.icon || { finder: 1 }, 's'),
      h('div', { class: 'los-toast__txt' }, [h('strong', { text: o.title || '' }), o.body ? h('p', { text: o.body }) : null]),
      o.action ? h('button', { type: 'button', class: 'los-btn los-btn--sm', text: o.action.label, onclick: () => { o.action.fn(); dismiss(); } }) : null,
      h('button', { type: 'button', class: 'los-toast__x', 'aria-label': t('Close'), onclick: () => dismiss() }, [fa('fa-xmark')])
    ]);
    S.toasts.appendChild(n);
    let gone = false;
    const dismiss = () => { if (gone) return; gone = true; n.classList.add('is-out'); setTimeout(() => n.remove(), 260); };
    setTimeout(dismiss, o.timeout || 7000);
  }

  /* ---------------- menus (menubar + context) ---------------- */
  function closeMenus() { if (!S) return; $$('.los-menu', S.el).forEach((m) => m.remove()); $$('.los-mb__m.is-open', S.el).forEach((b) => b.classList.remove('is-open')); S.menuOpen = null; }
  function showMenu(items, x, y, opts) {
    opts = opts || {};
    if (!opts.sub) closeMenus();
    const m = h('div', { class: 'los-menu', role: 'menu' });
    items.forEach((it) => {
      if (!it) return;
      if (it.sep) return m.appendChild(h('div', { class: 'los-menu__sep', role: 'separator' }));
      if (it.header) return m.appendChild(h('div', { class: 'los-menu__h', text: it.header }));
      const b = h('button', { type: 'button', class: 'los-menu__it' + (it.sub ? ' has-sub' : ''), role: it.checked != null ? 'menuitemcheckbox' : 'menuitem', disabled: it.disabled ? true : null },
        [h('span', { class: 'los-menu__chk', text: it.checked ? '✓' : '' }), h('span', { class: 'los-menu__lbl', text: it.label }), it.key ? h('kbd', { text: it.key }) : null, it.sub ? fa('fa-chevron-right') : null]);
      if (it.checked != null) b.setAttribute('aria-checked', it.checked ? 'true' : 'false');
      if (it.sub) {
        const openSub = () => { $$('.los-menu.is-sub', S.el).forEach((s) => s.remove()); const r = b.getBoundingClientRect(); const sm = showMenu(it.sub(), r.right - 4, r.top - 5, { sub: true }); sm.classList.add('is-sub'); };
        b.addEventListener('mouseenter', openSub); b.addEventListener('click', openSub);
      } else {
        b.addEventListener('mouseenter', () => { if (!m.classList.contains('is-sub')) $$('.los-menu.is-sub', S.el).forEach((s) => s.remove()); });
        b.addEventListener('click', () => { closeMenus(); if (it.action) it.action(); });
      }
      m.appendChild(b);
    });
    m.addEventListener('keydown', (e) => {
      const its = $$('.los-menu__it:not([disabled])', m);
      const i = its.indexOf(doc.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); (its[i + 1] || its[0]).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (its[i - 1] || its[its.length - 1]).focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeMenus(); }
      else if (e.key === 'ArrowRight' && its[i] && its[i].classList.contains('has-sub')) { its[i].click(); const s = $('.los-menu.is-sub .los-menu__it', S.el); if (s) s.focus(); }
    });
    S.el.appendChild(m);
    const w = m.offsetWidth, hh = m.offsetHeight;
    m.style.left = clamp(x, 4, innerWidth - w - 4) + 'px';
    m.style.top = clamp(y, MENUBAR_H, innerHeight - hh - 4) + 'px';
    if (!opts.sub && opts.focus !== false) { const f = $('.los-menu__it', m); if (f && opts.keyboard) f.focus(); }
    return m;
  }

  function stylesSub() {
    const PS = window.PortfolioStyle;
    const opts = $$('#stylePicker [data-style-opt]');
    return opts.map((o) => { const n = o.getAttribute('data-style-opt'); return { label: ($('strong', o) || {}).textContent || n, checked: n === 'desktop', action: () => PS && PS.choose(n) }; });
  }
  const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform || navigator.userAgent);
  const MOD = isMac ? '⌥' : 'Alt+';
  function menuDefs() {
    const f = S.focused;
    const finderWin = f && f.kind === 'finder' ? f : null;
    return {
      logo: () => [
        { label: t('About LucaOS'), action: aboutOS }, { sep: true },
        { label: t('System Settings') + '…', action: () => openSettings() },
        { label: t('Page Style'), sub: stylesSub }, { sep: true },
        { label: t('Restart…'), action: () => { closeAllWins(); boot(true); } },
        { label: t('Exit to Classic'), action: () => window.PortfolioStyle && window.PortfolioStyle.choose('classic') }
      ],
      app: () => {
        const name = appName();
        return [{ label: (lang() === 'it' ? 'Informazioni su ' : 'About ') + name, action: () => (f && f.app && item('a:' + f.app)) ? getInfo(item('a:' + f.app)) : aboutOS() },
          { sep: true }, { label: t('Settings…'), action: () => openSettings() }, { sep: true },
          { label: t('Hide') + ' ' + name, disabled: !f, action: () => f && S.wins.filter((w) => w.app === f.app).forEach(minimizeWin) },
          { label: t('Quit') + ' ' + name, disabled: !f, action: () => f && S.wins.filter((w) => w.app === f.app).slice().forEach(closeWin) }];
      },
      file: () => [
        { label: t('New Finder Window'), key: MOD + 'N', action: () => openFinder('home') },
        { label: t('New Sticky Note'), action: () => newNote() },
        { label: t('Terminal'), action: () => openApp('terminal') },
        { label: t('Navigator'), action: () => openBrowser(null) }, { sep: true },
        { label: t('Close Window'), key: MOD + 'W', disabled: !f, action: () => closeWin(f) }
      ],
      view: () => [
        { label: t('as Icons'), checked: finderWin ? finderWin.data.fs.view === 'grid' : false, disabled: !finderWin, action: () => { finderWin.data.fs.view = 'grid'; store.set('lucaos-view', 'grid'); renderFinder(finderWin); } },
        { label: t('as List'), checked: finderWin ? finderWin.data.fs.view === 'list' : false, disabled: !finderWin, action: () => { finderWin.data.fs.view = 'list'; store.set('lucaos-view', 'list'); renderFinder(finderWin); } },
        { sep: true },
        { label: t('Show Widgets'), checked: !store.get('lucaos-widgets-hidden', false), action: () => setWidgetsVisible(!!store.get('lucaos-widgets-hidden', false)) },
        { label: t('Clean Up Desktop'), action: cleanUp },
        { label: t('Show desktop'), key: 'F11', action: () => S.wins.slice().forEach(minimizeWin) },
        { label: t('Start Screen Saver'), action: () => startSaver(true) }
      ],
      go: () => ['home', 'apps', 'desktop', 'documents', 'recents', 'projects', 'games', 'cabinet', 'protos', 'trash'].map((p) => ({ label: folderName(p), action: () => finderWin ? finderGo(finderWin, p) : openFinder(p) })),
      window: () => [
        { label: t('Minimize'), key: MOD + 'M', disabled: !f || f.dialog, action: () => minimizeWin(f) },
        { label: t('Zoom'), disabled: !f || f.dialog, action: () => toggleMax(f) },
        { sep: true }
      ].concat(S.wins.map((w) => ({ label: w.title, checked: w === f, action: () => focusWin(w, true) })))
        .concat([{ sep: true }, { label: t('Close All'), disabled: !S.wins.length, action: closeAllWins }]),
      help: () => [
        { label: t('Spotlight Search'), key: isMac ? '⌘K' : 'Ctrl+K', action: openSpotlight },
        { label: t('Keyboard Shortcuts'), action: shortcutsDialog },
        { label: t('Terminal') + ' — help', action: () => openApp('terminal') }
      ]
    };
  }
  function shortcutsDialog() {
    const rows = [[isMac ? '⌘K · / · Ctrl+Space' : 'Ctrl+K · / · Ctrl+Space', t('Spotlight Search')], [MOD + 'W', t('Close the window')], [MOD + 'M', t('Minimize the window')],
      [MOD + '`', t('Cycle windows')], [MOD + 'N', t('New Finder Window')], ['↵', t('Open selected item')], ['← ↑ → ↓', t('Move between icons')], ['F11', t('Show desktop')]];
    const body = h('div', { class: 'los-info' }, [h('dl', { class: 'los-keys' }, [].concat.apply([], rows.map(([k, v]) => [h('dt', {}, [h('kbd', { text: k })]), h('dd', { text: v })])))]);
    createWindow({ kind: 'info', title: t('Keyboard Shortcuts'), icon: { fa: 'fa-keyboard', bg: 'linear-gradient(180deg,#e5e7eb,#9ca3af)', color: '#1f2937' }, w: 420, h: 400, body, dialog: true });
  }
  function closeAllWins() { S.wins.slice().forEach(closeWin); }

  /* ---------------- menubar ---------------- */
  function appName() {
    const f = S && S.focused;
    if (!f) return t('Finder');
    if (f.kind === 'browser') return t('Navigator');
    if (f.kind === 'section') { const it = item('a:' + f.app); return it ? it.name : f.title; }
    if (SYS_APPS[f.app]) return t(SYS_APPS[f.app].name);
    return t('Finder');
  }
  function updateAppName() { if (S && S.appBtn) S.appBtn.textContent = appName(); }
  function buildMenubar() {
    const mb = h('div', { class: 'los-menubar', role: 'menubar', 'aria-label': 'Menu bar' });
    const mk = (key, label, cls) => {
      const b = h('button', { type: 'button', class: 'los-mb__m ' + (cls || ''), 'data-menu': key, 'aria-haspopup': 'menu', role: 'menuitem' });
      if (key === 'logo') { b.innerHTML = LOGO_SVG; b.setAttribute('aria-label', 'LucaOS'); } else b.textContent = label;
      const open = (kbd) => { const r = b.getBoundingClientRect(); const m = showMenu(menuDefs()[key](), r.left, MENUBAR_H, { keyboard: kbd }); b.classList.add('is-open'); S.menuOpen = key; m.classList.add('is-drop'); };
      b.addEventListener('click', (e) => { e.stopPropagation(); if (S.menuOpen === key) closeMenus(); else open(e.detail === 0); });
      b.addEventListener('mouseenter', () => { if (S.menuOpen && S.menuOpen !== key) open(false); });
      return b;
    };
    S.appBtn = mk('app', appName(), 'los-mb__app');
    const left = h('div', { class: 'los-mb__l' }, [mk('logo', '', 'los-mb__logo'), S.appBtn, mk('file', t('File')), mk('view', t('View')), mk('go', t('Go')), mk('window', t('Window')), mk('help', t('Help'))]);

    // Lingua: proxy del vero <select id="langSelect"> della pagina.
    const real = doc.getElementById('langSelect');
    const langSel = h('select', { class: 'los-mb__lang', 'aria-label': t('Language') }, real ? $$('option', real).map((o) => h('option', { value: o.value, text: o.textContent })) : []);
    if (real) { langSel.value = real.value; langSel.addEventListener('change', () => { real.value = langSel.value; real.dispatchEvent(new Event('change', { bubbles: true })); }); }
    S.batt = h('span', { class: 'los-mb__st', hidden: true, title: t('Battery') });
    S.wifi = h('span', { class: 'los-mb__st', title: navigator.onLine ? t('Online') : t('Offline') }, [fa(navigator.onLine ? 'fa-wifi' : 'fa-plane')]);
    const cc = h('button', { type: 'button', class: 'los-mb__st los-mb__btn', 'aria-label': t('Control Center'), title: t('Control Center'), onclick: (e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); controlCenter(r.right); } }, [fa('fa-sliders')]);
    const sp = h('button', { type: 'button', class: 'los-mb__st los-mb__btn', 'aria-label': t('Spotlight Search'), title: t('Spotlight Search'), onclick: (e) => { e.stopPropagation(); openSpotlight(); } }, [fa('fa-magnifying-glass')]);
    S.clock = h('button', { type: 'button', class: 'los-mb__clock', onclick: (e) => { e.stopPropagation(); flashWidget('w:calendar'); } });
    const right = h('div', { class: 'los-mb__r' }, [langSel, S.batt, S.wifi, cc, sp, S.clock]);
    mb.append(left, right);
    S.langSel = langSel;
    if (navigator.getBattery) navigator.getBattery().then((b) => {
      const upd = () => { if (!S) return; const lv = Math.round(b.level * 100); S.batt.hidden = false; S.batt.textContent = ''; S.batt.append(h('small', { text: lv + '%' }), fa(b.charging ? 'fa-bolt' : lv > 75 ? 'fa-battery-full' : lv > 50 ? 'fa-battery-three-quarters' : lv > 25 ? 'fa-battery-half' : 'fa-battery-quarter')); };
      upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd);
    }).catch(() => { /* niente batteria */ });
    return mb;
  }
  function controlCenter(right) {
    const th = raw.get('lucaos-theme', 'auto');
    const dark = !THEMES[resolvedTheme()].light;
    const m = showMenu([
      { header: t('Control Center') },
      { label: t('Dark mode'), checked: dark, action: () => setThemePref(dark ? (resolvedTheme() === 'aqua' ? 'aqua' : 'lumen') : (resolvedTheme() === 'lime' || resolvedTheme() === 'fidenza' ? resolvedTheme() : 'notte')) },
      { label: t('Show Widgets'), checked: !store.get('lucaos-widgets-hidden', false), action: () => setWidgetsVisible(!!store.get('lucaos-widgets-hidden', false)) },
      { sep: true }, { header: t('Theme') }
    ].concat(Object.keys(THEMES).map((k) => ({ label: k === 'auto' ? t('Auto') : THEMES[k].label, checked: th === k, action: () => setThemePref(k) })))
      .concat([{ sep: true }, { label: t('Wallpaper') + '…', action: () => openSettings('wallpaper') }]), right - 240, MENUBAR_H);
    m.classList.add('is-drop', 'los-menu--cc');
  }
  function tickClock() {
    if (!S) return;
    const d = new Date();
    let txt;
    try { txt = d.toLocaleDateString(lang(), { weekday: 'short', day: 'numeric', month: 'short' }) + '  ' + d.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { txt = d.toTimeString().slice(0, 5); }
    if (S.clock.textContent !== txt) S.clock.textContent = txt;
    updateClockWidget(d);
  }

  /* ---------------- Dock ---------------- */
  function applyDockSize() { if (S) S.el.style.setProperty('--los-dock', store.get('lucaos-dock-size', 52) + 'px'); }
  function renderDock() {
    if (!S || !S.dockList) return;
    const list = S.dockList;
    list.textContent = '';
    const running = (it) => S.wins.some((w) => (it.kind === 'app' && w.app === it.app) || (it.kind === 'folder' && w.kind === 'finder' && w.data.fs && w.data.fs.hist[w.data.fs.i].split('/')[0] === it.path));
    PINNED.forEach((id) => { const it = item(id); if (it) list.appendChild(dockBtn(it, running(it), () => dockOpen(it), id)); });
    const extraVisible = S.wins.filter((w) => !w.dialog && (w.kind === 'browser' || (w.kind !== 'finder' && !PINNED.includes('a:' + w.app))));
    if (extraVisible.length) list.appendChild(h('li', { class: 'los-dock__sep', 'aria-hidden': 'true' }));
    extraVisible.forEach((w) => {
      const b = dockBtn({ name: w.title, icon: w.icon }, true, () => { if (w.min) restoreWin(w); else if (S.focused === w) minimizeWin(w); else focusWin(w); }, null, w.id);
      if (w.min) b.classList.add('is-min');
      list.appendChild(b);
    });
    list.appendChild(h('li', { class: 'los-dock__sep', 'aria-hidden': 'true' }));
    const trash = item('f:trash');
    list.appendChild(dockBtn(Object.assign({}, trash, { icon: { trash: 1 } }), running(trash), () => dockOpen(trash), 'f:trash'));
    if (S.dockEvt) magnify(S.dockEvt);
  }
  function dockBtn(it, run, fn, id, winId) {
    const li = h('li', { class: 'los-dock__it' + (run ? ' is-run' : ''), 'data-item': id || null, 'data-win': winId || null });
    const b = h('button', { type: 'button', 'aria-label': it.name, 'data-label': it.name, onclick: (e) => { bounce(li); fn(e); } }, [iconEl(it.icon, 'dock')]);
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const wins = S.wins.filter((w) => (winId && w.id === winId) || (it.kind === 'app' && w.app === it.app));
      showMenu(wins.map((w) => ({ label: w.title, action: () => focusWin(w, true) })).concat(wins.length ? [{ sep: true }] : [])
        .concat([{ label: t('Open'), action: fn }, wins.length ? { label: t('Quit'), action: () => wins.forEach(closeWin) } : null]), e.clientX, e.clientY - 10);
    });
    li.appendChild(b);
    return li;
  }
  function bounce(li) { if (motionOK()) { const ic = $('.los-ico', li); if (ic) ic.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)' }, { transform: 'translateY(0)' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.6,1)' }); } }
  function dockOpen(it) {
    let wins;
    if (it.kind === 'app') wins = S.wins.filter((w) => w.app === it.app);
    else wins = S.wins.filter((w) => w.kind === 'finder' && w.data.fs.hist[w.data.fs.i].split('/')[0] === it.path);
    if (!wins.length) return openItem(it);
    const vis = wins.filter((w) => !w.min);
    if (!vis.length) return restoreWin(wins[wins.length - 1]);
    const top = vis.sort((a, b) => (+b.el.style.zIndex) - (+a.el.style.zIndex))[0];
    focusWin(top);
  }
  function magnify(e) {
    S.dockEvt = e;
    if (S.mobile || !store.get('lucaos-magnify', true)) return;
    const base = store.get('lucaos-dock-size', 52), max = base * 1.75, range = base * 2.6;
    $$('.los-dock__it', S.dock).forEach((li) => {
      const r = li.getBoundingClientRect();
      const d = Math.abs(e.clientX - (r.left + r.width / 2));
      const k = d > range ? 0 : Math.cos((d / range) * Math.PI / 2);
      li.style.setProperty('--sz', (base + (max - base) * k).toFixed(1) + 'px');
    });
  }
  function unmagnify() { S.dockEvt = null; $$('.los-dock__it', S.dock).forEach((li) => li.style.removeProperty('--sz')); }

  /* ---------------- Spotlight ---------------- */
  function openSpotlight() {
    if (!S) return;
    closeMenus();
    if (S.spot) { $('input', S.spot).focus(); return; }
    const input = h('input', { type: 'text', class: 'los-spot__in', placeholder: t('Spotlight Search'), 'aria-label': t('Spotlight Search'), 'aria-controls': 'los-spot-res', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true' });
    const res = h('div', { class: 'los-spot__res', id: 'los-spot-res', role: 'listbox' });
    const box = h('div', { class: 'los-spot__box', role: 'dialog', 'aria-label': t('Spotlight') }, [h('div', { class: 'los-spot__field' }, [fa('fa-magnifying-glass'), input]), res]);
    const ov = h('div', { class: 'los-spot' }, [box]);
    ov.addEventListener('pointerdown', (e) => { if (e.target === ov) closeSpotlight(); });
    let hits = [], sel = 0;
    const GROUPS = [['Applications', (i) => i.kind === 'app'], ['Folders', (i) => i.kind === 'folder'], ['Projects', (i) => i.type === 'project'], ['Games', (i) => i.type === 'game'], ['Documents and pages', (i) => i.type === 'page' || i.type === 'file']];
    const render = () => {
      res.textContent = '';
      const q = input.value;
      let list = q.trim() ? search(q, null, 60) : store.get('lucaos-recents', []).map(item).filter(Boolean).slice(0, 8);
      hits = [];
      if (!q.trim() && list.length) res.appendChild(h('div', { class: 'los-spot__h', text: t('Recents') }));
      if (!q.trim()) { list.forEach((it) => { hits.push(it); res.appendChild(row(it, hits.length - 1)); }); }
      else GROUPS.forEach(([g, f]) => {
        const sub = list.filter(f).slice(0, g === 'Projects' || g === 'Games' ? 8 : 5);
        if (!sub.length) return;
        res.appendChild(h('div', { class: 'los-spot__h', text: t(g) }));
        sub.forEach((it) => { hits.push(it); res.appendChild(row(it, hits.length - 1)); });
      });
      sel = 0; paint();
      box.classList.toggle('has-res', hits.length > 0);
    };
    const row = (it, i) => {
      const r = h('button', { type: 'button', class: 'los-spot__row', role: 'option', id: 'los-spot-' + i, 'data-i': i }, [iconEl(it.icon, 's'), h('span', { class: 'los-spot__name', text: it.name }), h('small', { text: kindOf(it) + (it.cat ? ' · ' + catName(it.cat) : '') })]);
      r.addEventListener('mousemove', () => { if (sel !== i) { sel = i; paint(); } });
      r.addEventListener('click', (e) => pick(it, e.metaKey || e.ctrlKey));
      return r;
    };
    const paint = () => { $$('.los-spot__row', res).forEach((r) => r.classList.toggle('is-sel', +r.getAttribute('data-i') === sel)); const cur = $('#los-spot-' + sel); input.setAttribute('aria-activedescendant', cur ? cur.id : ''); if (cur) cur.scrollIntoView({ block: 'nearest' }); };
    const pick = (it, newTab) => { closeSpotlight(); openItem(it, newTab ? { newTab: true } : null); };
    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(hits.length - 1, sel + 1); paint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); paint(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (hits[sel]) pick(hits[sel], e.metaKey || e.ctrlKey); }
      else if (e.key === 'Escape') { e.preventDefault(); closeSpotlight(); }
    });
    S.el.appendChild(ov);
    S.spot = ov;
    render();
    setTimeout(() => input.focus(), 20);
  }
  function closeSpotlight() { if (S && S.spot) { S.spot.remove(); S.spot = null; } }

  /* ============================================================
     DESKTOP: icons, widgets, notes
     ============================================================ */
  function cell() { const s = store.get('lucaos-icon-size', 'm'); return s === 's' ? { w: 84, h: 88 } : s === 'l' ? { w: 112, h: 120 } : { w: 96, h: 102 }; }
  function defaultIconPos(i) {
    const c = cell();
    const top = MENUBAR_H + 14, usable = innerHeight - top - dockReserve() - 10;
    const rows = Math.max(1, Math.floor(usable / c.h));
    const col = Math.floor(i / rows), row = i % rows;
    return { x: innerWidth - 14 - c.w * (col + 1), y: top + row * c.h };
  }
  function renderIcons() {
    const layer = S.iconLayer;
    layer.textContent = '';
    DESKTOP_ITEMS.map(item).filter(Boolean).forEach((it) => {
      const el = h('button', { type: 'button', class: 'los-dicon', 'data-id': it.id, title: it.desc || it.name, 'aria-label': it.name }, [iconEl(it.icon, 'desk'), h('span', { class: 'los-dicon__lbl', text: it.name })]);
      el.addEventListener('dblclick', () => openItem(it));
      el.addEventListener('keydown', (e) => iconKeys(e, el, it));
      el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); selectIcons([el]); showMenu(itemMenu(it), e.clientX, e.clientY); });
      el.addEventListener('pointerup', (e) => { if (S.mobile || (e.pointerType === 'touch' && !el._moved)) openItem(it); });
      dragify(el, {
        start(e) {
          if (S.mobile) return false;
          el._moved = false;
          if (e.shiftKey || e.metaKey || e.ctrlKey) { el.classList.toggle('is-sel'); return false; }
          if (!el.classList.contains('is-sel')) selectIcons([el]);
          return { els: $$('.los-dicon.is-sel', layer).map((x) => ({ x: x, l: x.offsetLeft, t: x.offsetTop })) };
        },
        move(dx, dy, ev, c) { el._moved = true; c.els.forEach((o) => { o.x.style.left = clamp(o.l + dx, 0, innerWidth - 60) + 'px'; o.x.style.top = clamp(o.t + dy, MENUBAR_H, innerHeight - 80) + 'px'; }); },
        end(c, moved) {
          if (!moved) return;
          const pos = store.get('lucaos-icons', {});
          c.els.forEach((o) => { const x = Math.round(o.x.offsetLeft / 8) * 8, y = Math.round(o.x.offsetTop / 8) * 8; o.x.style.left = x + 'px'; o.x.style.top = y + 'px'; pos[o.x.getAttribute('data-id')] = { x, y }; });
          store.set('lucaos-icons', pos);
          setTimeout(() => { el._moved = false; }, 0);
        }
      });
      layer.appendChild(el);
    });
    layoutIcons(false);
  }
  function layoutIcons(reset) {
    if (!S) return;
    if (reset) store.set('lucaos-icons', {});
    const pos = store.get('lucaos-icons', {});
    $$('.los-dicon', S.iconLayer).forEach((el, i) => {
      if (S.mobile) { el.style.left = el.style.top = ''; return; }
      const p = pos[el.getAttribute('data-id')] || defaultIconPos(i);
      el.style.left = clamp(p.x, 0, innerWidth - 70) + 'px';
      el.style.top = clamp(p.y, MENUBAR_H + 4, innerHeight - 90) + 'px';
    });
  }
  function cleanUp() { layoutIcons(true); store.set('lucaos-widgets-pos', {}); layoutWidgets(); }
  function selectIcons(els) { $$('.los-dicon.is-sel', S.el).forEach((x) => x.classList.remove('is-sel')); els.forEach((x) => x.classList.add('is-sel')); }
  function iconKeys(e, el, it) {
    const all = $$('.los-dicon', S.iconLayer);
    const i = all.indexOf(el);
    if (e.key === 'Enter') { e.preventDefault(); openItem(it); return; }
    let j = -1;
    if (S.mobile) { if (e.key === 'ArrowRight') j = i + 1; else if (e.key === 'ArrowLeft') j = i - 1; }
    else {
      // Navigazione geometrica: l'icona piu' vicina nella direzione della freccia.
      const r0 = el.getBoundingClientRect();
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!dir) return;
      let best = Infinity;
      all.forEach((o, k) => {
        if (o === el) return;
        const r = o.getBoundingClientRect();
        const dx = (r.left - r0.left), dy = (r.top - r0.top);
        if (dx * dir[0] + dy * dir[1] <= 4) return;
        const score = Math.abs(dir[0] ? dx : dy) + 2.5 * Math.abs(dir[0] ? dy : dx);
        if (score < best) { best = score; j = k; }
      });
    }
    if (j < 0 || j >= all.length) return;
    e.preventDefault();
    selectIcons([all[j]]);
    all[j].focus();
  }
  function marquee(e) {
    if (S.mobile || e.button !== 0) return;
    if (e.target !== S.desk && e.target !== S.iconLayer && e.target !== S.widgetLayer) return;
    closeMenus();
    selectIcons([]);
    const sx = e.clientX, sy = e.clientY;
    const box = h('div', { class: 'los-marquee' });
    S.desk.appendChild(box);
    const icons = $$('.los-dicon', S.iconLayer).map((el) => ({ el, r: el.getBoundingClientRect() }));
    const move = (ev) => {
      const x = Math.min(sx, ev.clientX), y = Math.min(sy, ev.clientY), w = Math.abs(ev.clientX - sx), hh = Math.abs(ev.clientY - sy);
      Object.assign(box.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px' });
      icons.forEach(({ el, r }) => el.classList.toggle('is-sel', r.left < x + w && r.right > x && r.top < y + hh && r.bottom > y));
    };
    const up = () => { box.remove(); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function desktopMenu(e) {
    if (e.target.closest('.los-win, .los-dock, .los-menubar, .los-dicon, .los-wg, .los-note, .los-menu, .los-spot, .los-toast')) return;
    e.preventDefault();
    showMenu([
      { label: t('New Sticky Note'), action: () => newNote(e.clientX, e.clientY) }, { sep: true },
      { label: t('Change Wallpaper…'), action: () => openSettings('wallpaper') },
      { label: t('Show Widgets'), checked: !store.get('lucaos-widgets-hidden', false), action: () => setWidgetsVisible(!!store.get('lucaos-widgets-hidden', false)) },
      { label: t('Clean Up Desktop'), action: cleanUp }, { sep: true },
      { label: t('Terminal'), action: () => openApp('terminal') },
      { label: t('Spotlight Search'), action: openSpotlight }, { sep: true },
      { label: t('About LucaOS'), action: aboutOS }
    ], e.clientX, e.clientY);
  }

  /* --- widgets --- */
  const WIDGETS = [
    { id: 'w:clock', size: 's', make: makeClock },
    { id: 'w:calendar', size: 's', make: makeCalendar },
    { id: 'w:quote', size: 'm', sel: '#daily-quote', cls: 'los-wg--quote' },
    { id: 'w:stats', size: 'm', sel: '.proof-strip', cls: 'los-wg--stats' },
    { id: 'w:cta', size: 'm', sel: '.closing-cta', cls: 'los-wg--cta' },
    { id: 'w:testimonials', size: 'm', sel: '#testimonials', cls: 'los-wg--testi' }
  ];
  function renderWidgets() {
    const layer = S.widgetLayer;
    WIDGETS.forEach((wd) => {
      let content;
      if (wd.make) content = wd.make();
      else { const node = $(wd.sel); if (!node) return; content = h('div', { class: 'los-wg__in' }); adopt(node, content); }
      const el = h('div', { class: 'los-wg los-wg--' + wd.size + (wd.cls ? ' ' + wd.cls : ''), 'data-id': wd.id }, [content]);
      bindFloating(el, 'lucaos-widgets-pos');
      layer.appendChild(el);
    });
    store.get('lucaos-notes', []).forEach((n) => layer.appendChild(noteEl(n)));
    layer.hidden = !!store.get('lucaos-widgets-hidden', false);
    requestAnimationFrame(layoutWidgets);
  }
  function bindFloating(el, key) {
    dragify(el, {
      threshold: 5,
      start(e) {
        if (S.mobile || e.target.closest('a,button,input,select,textarea,[contenteditable="true"],.acc-btn')) return false;
        return { l: el.offsetLeft, t: el.offsetTop };
      },
      move(dx, dy, ev, c) { el.style.left = clamp(c.l + dx, -el.offsetWidth + 60, innerWidth - 60) + 'px'; el.style.top = clamp(c.t + dy, MENUBAR_H, innerHeight - 60) + 'px'; el.classList.add('is-moving'); },
      end(c, moved) {
        el.classList.remove('is-moving');
        if (!moved) return;
        // Un trascinamento non deve diventare un clic sul link sottostante.
        const block = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
        el.addEventListener('click', block, { capture: true, once: true });
        setTimeout(() => el.removeEventListener('click', block, { capture: true }), 50);
        if (key === 'notes') return saveNotes();
        const pos = store.get(key, {}); pos[el.getAttribute('data-id')] = { x: el.offsetLeft, y: el.offsetTop }; store.set(key, pos);
      }
    });
  }
  function layoutWidgets() {
    if (!S) return;
    const pos = store.get('lucaos-widgets-pos', {});
    const x0 = 16, top = MENUBAR_H + 14, bottom = innerHeight - dockReserve() - 8, gap = 14;
    let x = x0, y = top, colW = 0;
    $$('.los-wg', S.widgetLayer).forEach((el) => {
      if (S.mobile) { el.style.left = el.style.top = ''; return; }
      const id = el.getAttribute('data-id');
      const w = el.offsetWidth, hh = el.offsetHeight;
      let p = pos[id];
      if (!p) {
        if (id === 'w:calendar') p = { x: x0 + 164 + gap, y: top };
        else {
          if (y + hh > bottom && y > top) { x += colW + gap; y = top; colW = 0; }
          p = { x, y };
          y += (id === 'w:clock' ? 164 : hh) + gap;
          colW = Math.max(colW, id === 'w:clock' ? 164 * 2 + gap : w);
        }
      }
      el.style.left = clamp(p.x, 0, innerWidth - 60) + 'px';
      el.style.top = clamp(p.y, MENUBAR_H, innerHeight - 60) + 'px';
    });
    $$('.los-note', S.widgetLayer).forEach((el) => { if (S.mobile) { el.style.left = el.style.top = ''; } });
  }
  function setWidgetsVisible(v) { store.set('lucaos-widgets-hidden', !v); S.widgetLayer.hidden = !v; if (v) layoutWidgets(); refreshSettings(); }
  function flashWidget(id) {
    if (store.get('lucaos-widgets-hidden', false)) setWidgetsVisible(true);
    const el = $('.los-wg[data-id="' + id + '"]', S.el);
    if (!el) return;
    if (S.mobile) el.scrollIntoView({ behavior: motionOK() ? 'smooth' : 'auto', block: 'center' });
    el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash');
  }
  function makeClock() {
    let ticks = '';
    for (let i = 0; i < 12; i++) ticks += `<line x1="50" y1="${i % 3 ? 9 : 7}" x2="50" y2="${i % 3 ? 13 : 15}" transform="rotate(${i * 30} 50 50)"/>`;
    const svg = `<svg viewBox="0 0 100 100" class="los-clock" aria-hidden="true"><circle cx="50" cy="50" r="47" class="los-clock__face"/><g class="los-clock__ticks">${ticks}</g><line class="los-clock__h" x1="50" y1="50" x2="50" y2="27"/><line class="los-clock__m" x1="50" y1="50" x2="50" y2="15"/><line class="los-clock__s" x1="50" y1="58" x2="50" y2="12"/><circle cx="50" cy="50" r="2.6" class="los-clock__pin"/></svg>`;
    const wrap = h('div', { class: 'los-wg__clock', role: 'timer' }, [h('div', { html: svg }), h('span', { class: 'los-wg__city', text: 'Fidenza' })]);
    S.clockWidget = wrap;
    return wrap;
  }
  function updateClockWidget(d) {
    const w = S.clockWidget;
    if (!w) return;
    const s = d.getSeconds(), m = d.getMinutes() + s / 60, hr = (d.getHours() % 12) + m / 60;
    const set = (sel, deg) => { const l = $(sel, w); if (l) l.setAttribute('transform', `rotate(${deg} 50 50)`); };
    set('.los-clock__h', hr * 30); set('.los-clock__m', m * 6); set('.los-clock__s', s * 6);
    w.setAttribute('aria-label', d.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }));
    if (S.calDay !== d.getDate()) { S.calDay = d.getDate(); fillCalendar(); }
  }
  function makeCalendar() { S.calWidget = h('div', { class: 'los-wg__cal' }); return S.calWidget; }
  function fillCalendar() {
    const c = S.calWidget;
    if (!c) return;
    const d = new Date(), y = d.getFullYear(), mo = d.getMonth();
    const first = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
    let wk = [];
    try { for (let i = 0; i < 7; i++) wk.push(new Date(2024, 0, 1 + i).toLocaleDateString(lang(), { weekday: 'narrow' })); } catch (e) { wk = ['M', 'T', 'W', 'T', 'F', 'S', 'S']; }
    c.textContent = '';
    let month = '';
    try { month = d.toLocaleDateString(lang(), { month: 'long' }); } catch (e) { month = String(mo + 1); }
    c.append(h('div', { class: 'los-cal__m', text: month.toUpperCase() }));
    const g = h('div', { class: 'los-cal__g', role: 'grid', 'aria-label': month + ' ' + y });
    wk.forEach((w) => g.appendChild(h('span', { class: 'los-cal__w', text: w })));
    for (let i = 0; i < first; i++) g.appendChild(h('span'));
    for (let i = 1; i <= days; i++) g.appendChild(h('span', { class: i === d.getDate() ? 'is-today' : null, text: String(i), 'aria-current': i === d.getDate() ? 'date' : null }));
    c.appendChild(g);
  }

  /* --- sticky notes --- */
  const NOTE_COLORS = ['#fff3a3', '#ffd1dc', '#c8f7c5', '#cfe6ff', '#e7d7ff'];
  function newNote(x, y) {
    if (store.get('lucaos-widgets-hidden', false)) setWidgetsVisible(true);
    const n = { id: 'n' + Date.now().toString(36), x: x != null ? x - 100 : Math.round(innerWidth / 2 - 110), y: y != null ? y - 20 : 120, text: '', c: 0 };
    const notes = store.get('lucaos-notes', []); notes.push(n); store.set('lucaos-notes', notes);
    const el = noteEl(n);
    S.widgetLayer.appendChild(el);
    setTimeout(() => $('textarea', el).focus(), 30);
  }
  function noteEl(n) {
    const ta = h('textarea', { 'aria-label': 'Sticky note', placeholder: t('Write something…') });
    ta.value = n.text || '';
    let tm = 0;
    ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(saveNotes, 300); });
    const el = h('div', { class: 'los-note', 'data-id': n.id, 'data-c': String(n.c || 0), style: `left:${n.x}px;top:${n.y}px;--note:${NOTE_COLORS[n.c || 0]}` }, [
      h('div', { class: 'los-note__bar' }, [
        h('button', { type: 'button', 'aria-label': t('Change color'), title: t('Change color'), onclick: () => { const c = ((+el.getAttribute('data-c')) + 1) % NOTE_COLORS.length; el.setAttribute('data-c', String(c)); el.style.setProperty('--note', NOTE_COLORS[c]); saveNotes(); } }, [fa('fa-palette')]),
        h('button', { type: 'button', 'aria-label': t('Delete'), title: t('Delete'), onclick: () => { el.remove(); saveNotes(); } }, [fa('fa-xmark')])
      ]), ta]);
    bindFloating(el, 'notes');
    return el;
  }
  function saveNotes() {
    if (!S) return;
    store.set('lucaos-notes', $$('.los-note', S.widgetLayer).map((el) => ({ id: el.getAttribute('data-id'), x: el.offsetLeft, y: el.offsetTop, text: $('textarea', el).value, c: +el.getAttribute('data-c') })));
  }

  /* ---------------- screen saver ---------------- */
  function startSaver(force) {
    if (!S || S.saver || (!force && (!motionOK() || S.mobile))) return;
    const cv = h('canvas', { class: 'los-saver', 'aria-hidden': 'true' });
    S.el.appendChild(cv);
    S.saver = cv;
    const ctx = cv.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    const fit = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
    fit();
    const emojis = Array.from(S.index.values()).filter((i) => i.icon && i.icon.e).map((i) => i.icon.e);
    const sprites = Array.from({ length: 14 }, () => ({ e: emojis[(Math.random() * emojis.length) | 0] || '✨', x: Math.random() * innerWidth, y: Math.random() * innerHeight, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.5) * 2.4, s: 28 + Math.random() * 40 }));
    const loop = () => {
      if (!S || S.saver !== cv) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(4,6,14,0.25)'; ctx.fillRect(0, 0, innerWidth, innerHeight);
      sprites.forEach((p) => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > innerWidth - p.s) { p.vx *= -1; p.e = emojis[(Math.random() * emojis.length) | 0] || p.e; }
        if (p.y < p.s || p.y > innerHeight) p.vy *= -1;
        ctx.font = p.s + 'px serif'; ctx.fillText(p.e, p.x, p.y);
      });
      const d = new Date();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '600 72px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(d.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }), innerWidth / 2, innerHeight / 2);
      ctx.textAlign = 'left';
      S.saverRaf = requestAnimationFrame(loop);
    };
    loop();
  }
  function stopSaver() { if (S && S.saver) { cancelAnimationFrame(S.saverRaf); S.saver.remove(); S.saver = null; } }

  /* ---------------- boot ---------------- */
  function boot(force) {
    if (!force) { try { if (sessionStorage.getItem('lucaos-booted')) return; sessionStorage.setItem('lucaos-booted', '1'); } catch (e) { return; } }
    if (!motionOK()) return;
    const b = h('div', { class: 'los-boot', 'aria-hidden': 'true' }, [h('div', { class: 'los-boot__logo', html: LOGO_SVG }), h('div', { class: 'los-boot__bar' }, [h('i')])]);
    const done = () => { b.classList.add('is-out'); setTimeout(() => b.remove(), 220); };
    b.addEventListener('pointerdown', done);
    S.el.appendChild(b);
    setTimeout(done, 750);
  }

  /* ---------------- global listeners ---------------- */
  function onKey(e) {
    if (!S) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
    const k = e.key;
    if (((e.metaKey || e.ctrlKey) && (k === 'k' || k === 'K')) || (e.ctrlKey && k === ' ') || (k === '/' && !typing)) {
      e.preventDefault(); e.stopImmediatePropagation(); openSpotlight(); return;
    }
    if (k === 'Escape') { if (S.spot) { closeSpotlight(); return; } if (S.menuOpen || $('.los-menu', S.el)) { closeMenus(); return; } }
    if (e.altKey && !e.metaKey && !e.ctrlKey) {
      const code = e.code;
      if (code === 'KeyW' && S.focused) { e.preventDefault(); closeWin(S.focused); }
      else if (code === 'KeyM' && S.focused) { e.preventDefault(); minimizeWin(S.focused); }
      else if (code === 'KeyN') { e.preventDefault(); openFinder('home'); }
      else if (code === 'Backquote') {
        e.preventDefault();
        const vis = S.wins.filter((w) => !w.min).sort((a, b) => (+a.el.style.zIndex) - (+b.el.style.zIndex));
        if (vis.length > 1) focusWin(vis[0]);
      }
    }
    if (k === 'F11' && !typing && S.wins.length) { e.preventDefault(); S.wins.slice().forEach(minimizeWin); }
  }
  /* Link cliccati dentro il sistema: le pagine del sito si aprono nel
     Navigator, i siti esterni in una nuova scheda, le ancore aprono l'app
     corrispondente. Fase di capture: precede lo smooth-scroll di main.js. */
  function onLinkClick(e) {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || !S.el.contains(a)) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.hasAttribute('download')) return;
    const href = a.getAttribute('href');
    if (/^(mailto:|tel:|javascript:|sms:)/i.test(href)) return;
    e.preventDefault();
    e.stopPropagation();
    if (href.charAt(0) === '#') { if (href.length > 1) openAnchor(href.slice(1)); return; }
    let url;
    try { url = new URL(href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin) { window.open(url.href, '_blank', 'noopener'); return; }
    const hit = Array.from(S.index.values()).find((i) => i.href && new URL(i.href, location.href).href === url.href);
    const h3 = a.querySelector('h3, strong');
    if (hit) { track(hit); openBrowser(hit.href, hit.name, hit.icon); }
    else openBrowser(href, (h3 ? h3.textContent : a.textContent).replace(/\s+/g, ' ').replace(/[→›]/g, '').trim().slice(0, 60) || null, null);
  }
  function onResize() {
    if (!S) return;
    clearTimeout(S.rzT);
    S.rzT = setTimeout(() => {
      layoutIcons(false); layoutWidgets();
      const A = workArea();
      S.wins.forEach((w) => {
        if (w.max) { Object.assign(w, A); place(w); return; }
        w.w = Math.min(w.w, A.w); w.h = Math.min(w.h, innerHeight - MENUBAR_H - 4);
        w.x = clamp(w.x, -w.w + 80, innerWidth - 80); w.y = clamp(w.y, MENUBAR_H, innerHeight - 60);
        place(w);
      });
    }, 80);
  }
  function setMobile(on) {
    S.mobile = on;
    S.el.classList.toggle('is-mobile', on);
    layoutIcons(false); layoutWidgets();
    S.wins.forEach((w) => { if (!w.dialog) { if (on) setMax(w, true, false); } });
    renderDock();
  }
  function refreshLabels() {
    if (!S) return;
    buildIndex();
    renderIcons();
    renderDock();
    const mb = buildMenubar();
    S.menubar.replaceWith(mb); S.menubar = mb;
    S.calDay = -1;
    tickClock();
    S.wins.forEach((w) => {
      if (w.kind === 'finder') { renderSidebar(w); renderFinder(w); }
      if (w.kind === 'section') { const it = item('a:' + w.app); if (it) setWinTitle(w, it.name); }
      if (w.kind === 'settings') w.data.render();
    });
  }

  /* ============================================================
     MOUNT / UNMOUNT
     ============================================================ */
  function mount() {
    if (S) return;
    S = { offs: [], moved: [], wins: [], seq: 0, z: 100, opened: new Set(), mobile: mobileMQ.matches, focused: null };
    applyTheme();
    buildIndex();
    const el = h('div', { id: 'lucaos', class: 'los' + (S.mobile ? ' is-mobile' : ''), 'aria-label': 'LucaOS desktop', 'data-icons': store.get('lucaos-icon-size', 'm') });
    S.el = el;
    applyDockSize();
    S.wall = h('div', { class: 'los-wall', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]);
    S.menubar = buildMenubar();
    S.widgetLayer = h('div', { class: 'los-widgets', 'aria-label': t('Widgets'), role: 'region' });
    S.iconLayer = h('div', { class: 'los-icons', role: 'group', 'aria-label': t('Desktop') });
    S.desk = h('div', { class: 'los-desk' }, [S.widgetLayer, S.iconLayer]);
    S.winLayer = h('div', { class: 'los-wins' });
    S.snap = h('div', { class: 'los-snap', hidden: true });
    S.dockList = h('ul', { class: 'los-dock__list' });
    S.dock = h('nav', { class: 'los-dock', 'aria-label': 'Dock' }, [S.dockList]);
    S.toasts = h('div', { class: 'los-toasts', 'aria-live': 'polite' });
    el.append(S.wall, S.desk, S.snap, S.winLayer, S.dock, S.menubar, S.toasts);
    doc.body.appendChild(el);

    renderWidgets();
    renderIcons();
    renderDock();
    tickClock();

    listen(el, 'click', onLinkClick, true);
    listen(el, 'pointerdown', (e) => { if (!e.target.closest('.los-menu, .los-mb__m, .los-mb__btn')) closeMenus(); }, true);
    listen(S.desk, 'pointerdown', marquee);
    listen(el, 'contextmenu', desktopMenu);
    listen(S.dock, 'mousemove', magnify);
    listen(S.dock, 'mouseleave', unmagnify);
    listen(window, 'keydown', onKey, true);
    listen(window, 'resize', onResize);
    listen(window, 'online', () => { S.wifi.innerHTML = ''; S.wifi.appendChild(fa('fa-wifi')); notify({ icon: { fa: 'fa-wifi', bg: 'linear-gradient(160deg,#6ee7b7,#059669)', color: '#fff' }, title: t('Back online') }); });
    listen(window, 'offline', () => { S.wifi.innerHTML = ''; S.wifi.appendChild(fa('fa-plane')); notify({ icon: { fa: 'fa-plane', bg: 'linear-gradient(160deg,#fca5a5,#dc2626)', color: '#fff' }, title: t('You are offline'), body: t('Projects you already opened keep working.') }); });
    // Un clic dentro un iframe non arriva alla pagina: il blur della finestra
    // principale ci dice quale finestra ha ricevuto il focus.
    listen(window, 'blur', () => setTimeout(() => { if (!S) return; const a = doc.activeElement; if (a && a.tagName === 'IFRAME') { const w = winOf(a); if (w) focusWin(w); closeMenus(); } }, 0));
    const onMQ = () => setMobile(mobileMQ.matches);
    const onLight = () => { if (raw.get('lucaos-theme', 'auto') === 'auto') applyTheme(); };
    listen(mobileMQ, 'change', onMQ);
    listen(lightMQ, 'change', onLight);
    const real = doc.getElementById('langSelect');
    if (real) listen(real, 'change', () => { setTimeout(refreshLabels, 350); setTimeout(refreshLabels, 1400); });
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => listen(window, ev, () => { S.idle = Date.now(); if (S.saver) stopSaver(); }, { passive: true, capture: true }));
    S.idle = Date.now();
    every(1000, tickClock);
    every(60000, updateDynamicWall);
    every(5000, () => { if (!S.saver && Date.now() - S.idle > 120000 && !S.wins.some((w) => !w.min) && !S.spot) startSaver(false); });

    boot(false);
    if (!store.get('lucaos-welcomed', false)) {
      setTimeout(() => notify({ icon: { finder: 1 }, title: t('Welcome to LucaOS'), body: t('Double-click a folder to explore. Press ⌘K or / to search everything.'), action: { label: t('Open Projects'), fn: () => openFinder('projects') }, timeout: 11000 }), 1100);
      store.set('lucaos-welcomed', true);
    }
    const hash = location.hash.slice(1);
    if (hash) setTimeout(() => openAnchor(hash), 300);
  }

  function unmount() {
    if (!S) return;
    stopSaver();
    S.wins.slice().forEach((w) => { if (w.onClose) w.onClose(w); });
    S.offs.forEach((f) => f());
    S.moved.slice().reverse().forEach((m) => release(m.el));
    S.el.remove();
    root.removeAttribute('data-los-theme');
    root.removeAttribute('data-los-wall');
    ['--los-accent', '--los-dyn-h', '--los-dyn-l'].forEach((p) => root.style.removeProperty(p));
    S = null;
  }

  window.LucaOS = { mount, unmount, open: (id) => S && openItem(item(id)), spotlight: () => S && openSpotlight() };
})();
