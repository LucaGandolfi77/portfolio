(function () {
  'use strict';

  /* ── Constants ─────────────────────────────────────────────────────── */
  var EJS_VERSION = '4.2.3';
  var EJS_DATA = 'https://cdn.emulatorjs.org/' + EJS_VERSION + '/data/';
  var DB_NAME = 'gba-arcade';
  var DB_VERSION = 1;
  var SETTINGS_KEY = 'gba-arcade.settings.v1';
  var IS_TOUCH = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 0;
  var MAX_UPLOAD = 128 * 1024 * 1024;

  var BUILTINS = [
    { key: '1', ejsId: 1, name: 'Pocket Walker', meta: 'Homebrew · 15 KB', icon: '🚶', tag: 'Homebrew', rom: '../../assets/games/pocket-walker.gba', c1: '#22d3ee', c2: '#3b82f6' },
    { key: '2', ejsId: 2, name: 'juanmv94 Demo', meta: 'Demo · 5.1 MB', icon: '🕹️', tag: 'Demo', rom: '../../assets/games/juanmv94demo.gba', c1: '#8b5cf6', c2: '#ec4899' },
    { key: '4', ejsId: 4, name: 'Skyland', meta: 'Adventure · 24 MB', icon: '🗺️', tag: 'Adventure', rom: '../../assets/games/Skyland.gba', c1: '#34d399', c2: '#0ea5e9' }
  ];

  var UPLOAD_PALETTE = [
    ['#22d3ee', '#6366f1'], ['#f59e0b', '#ec4899'], ['#34d399', '#0ea5e9'],
    ['#a78bfa', '#f43f5e'], ['#fbbf24', '#84cc16'], ['#38bdf8', '#8b5cf6']
  ];

  /* ── Settings ──────────────────────────────────────────────────────── */
  var DEFAULTS = {
    turboSpeed: '3',
    turboMode: 'toggle',
    turboPlacement: 'fab',
    shader: 'disabled',
    filter: 'none',
    brightness: 100,
    saturation: 100,
    contrast: 100,
    screenY: 0,
    fit: 'contain',
    pixelated: false,
    fps: false,
    perf: false,
    volume: 80,
    muted: false,
    gamepad: IS_TOUCH,
    padSize: 100,
    padOpacity: 85,
    leftHanded: false,
    haptics: true,
    autoHide: true,
    autoResume: true,
    autoSaveInterval: 0,
    pauseHidden: true,
    glassTheme: 'midnight',
    glassMotion: true
  };

  function loadSettings() {
    var out = {};
    for (var k in DEFAULTS) out[k] = DEFAULTS[k];
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        for (var key in DEFAULTS) {
          if (saved && Object.prototype.hasOwnProperty.call(saved, key) && saved[key] !== null && saved[key] !== undefined) {
            out[key] = saved[key];
          }
        }
      }
    } catch (err) { /* ignore corrupt storage */ }
    return out;
  }

  var settings = loadSettings();
  var settingsSaveTimer = null;
  function saveSettings() {
    clearTimeout(settingsSaveTimer);
    settingsSaveTimer = setTimeout(function () {
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (err) {}
    }, 120);
  }

  /* ── DOM ───────────────────────────────────────────────────────────── */
  var $ = function (id) { return document.getElementById(id); };
  var dom = {
    body: document.body,
    themeToggle: $('themeToggle'),
    home: $('home'), homeSettingsBtn: $('homeSettingsBtn'), heroUpload: $('heroUpload'), heroBrowse: $('heroBrowse'),
    gameGrid: $('gameGrid'), libCount: $('libCount'), fileInput: $('fileInput'),
    loading: $('loading'), loadTitle: $('loadTitle'), loadSub: $('loadSub'), loadBackBtn: $('loadBackBtn'), loadRetryBtn: $('loadRetryBtn'),
    topbar: $('topbar'), backBtn: $('backBtn'), homeBtn: $('homeBtn'), gameTitle: $('gameTitle'),
    turboBtn: $('turboBtn'), turboLabel: $('turboLabel'), turboFab: $('turboFab'), turboFabLabel: $('turboFabLabel'), turboState: $('turboState'),
    saveQuickBtn: $('saveQuickBtn'), pauseBtn: $('pauseBtn'), fsBtn: $('fsBtn'), menuBtn: $('menuBtn'),
    fps: $('fps'), toast: $('toast'),
    sheetWrap: $('sheetWrap'), sheetBackdrop: $('sheetBackdrop'), sheetClose: $('sheetClose'), sheet: $('sheet'),
    playNote: $('playNote'), saveSlots: $('saveSlots'),
    dialog: $('dialog'), dialogTitle: $('dialogTitle'), dialogText: $('dialogText'), dialogCancel: $('dialogCancel'), dialogConfirm: $('dialogConfirm'),
    turboNowBtn: $('turboNowBtn'), pauseAction: $('pauseAction'), resetAction: $('resetAction'), shotAction: $('shotAction'),
    controlsAction: $('controlsAction'), cheatsAction: $('cheatsAction'), fullscreenAction: $('fullscreenAction'),
    padResetBtn: $('padResetBtn'), padPreviewBtn: $('padPreviewBtn'), clearDataBtn: $('clearDataBtn'),
    storageBar: $('storageBar'), storageText: $('storageText')
  };

  /* ── Runtime state ─────────────────────────────────────────────────── */
  var current = null;
  var ready = false;
  var starting = false;
  var failed = false;
  var ejs = null;
  var paused = false;
  var autoPaused = false;
  var turboActive = false;
  var holdTurbo = false;
  var shiftTurbo = false;
  var loaderInjected = false;
  var pollTimer = null;
  var loadTimeout = null;
  var idleTimer = null;
  var autoSaveTimer = null;
  var fpsTimer = null;
  var fpsLastFrame = 0;
  var fpsLastTime = 0;
  var toastTimer = null;
  var dialogResolve = null;
  var uploadedGames = [];
  var activeTab = 'play';

  /* ── Small utilities ───────────────────────────────────────────────── */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(bytes < 10240 ? 1 : 0) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function formatDate(ts) {
    if (!ts) return '—';
    try {
      return new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    } catch (err) { return new Date(ts).toLocaleDateString(); }
  }

  function stripExt(name) {
    return String(name || 'Game').replace(/\.(gba|agb|zip|7z|rar)$/i, '');
  }

  function hashId(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % 2000000000 + 100;
  }

  function toast(message, tone, duration) {
    dom.toast.textContent = message;
    dom.toast.className = 'toast visible' + (tone ? ' ' + tone : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      dom.toast.classList.remove('visible');
    }, duration || 2600);
  }

  function confirmDialog(opts) {
    opts = opts || {};
    if (dialogResolve) {
      dialogResolve(false);
      dialogResolve = null;
    }
    dom.dialogTitle.textContent = opts.title || 'Are you sure?';
    dom.dialogText.textContent = opts.text || '';
    dom.dialogConfirm.textContent = opts.confirm || 'Confirm';
    dom.dialogConfirm.className = 'primary-btn' + (opts.danger ? ' danger' : '');
    dom.dialog.classList.add('open');
    dom.body.classList.add('dialog-open');
    setTimeout(function () { try { dom.dialogConfirm.focus(); } catch (err) {} }, 30);
    return new Promise(function (resolve) {
      dialogResolve = resolve;
    });
  }

  function closeDialog(result) {
    if (!dialogResolve) return;
    var resolve = dialogResolve;
    dialogResolve = null;
    dom.dialog.classList.remove('open');
    dom.body.classList.remove('dialog-open');
    resolve(!!result);
  }

  /* ── IndexedDB ─────────────────────────────────────────────────────── */
  var dbPromise = null;
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('states')) db.createObjectStore('states', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('roms')) db.createObjectStore('roms', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('romFiles')) db.createObjectStore('romFiles', { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('Could not open storage')); };
    });
    return dbPromise;
  }

  function idbRequest(store, mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, mode);
        var os = tx.objectStore(store);
        var req;
        try { req = fn(os); } catch (err) { reject(err); return; }
        tx.oncomplete = function () { resolve(req ? req.result : undefined); };
        tx.onerror = function () { reject(tx.error || new Error('Storage error')); };
        tx.onabort = function () { reject(tx.error || new Error('Storage aborted')); };
      });
    });
  }

  function idbGet(store, key) { return idbRequest(store, 'readonly', function (os) { return os.get(key); }); }
  function idbAll(store) { return idbRequest(store, 'readonly', function (os) { return os.getAll(); }); }
  function idbPut(store, value) { return idbRequest(store, 'readwrite', function (os) { return os.put(value); }); }
  function idbDelete(store, key) { return idbRequest(store, 'readwrite', function (os) { return os.delete(key); }); }

  /* ── Library ───────────────────────────────────────────────────────── */
  function uploadedToGame(meta) {
    var pair = UPLOAD_PALETTE[hashId(meta.id) % UPLOAD_PALETTE.length];
    var ext = (meta.ext || (meta.fileName || '').split('.').pop() || 'gba').toUpperCase();
    return {
      key: meta.id,
      ejsId: hashId(meta.id),
      name: meta.name,
      meta: formatBytes(meta.size) + ' · ' + ext,
      icon: '📁',
      tag: 'Your ROM',
      uploaded: true,
      fileName: meta.fileName,
      size: meta.size,
      time: meta.time,
      c1: pair[0],
      c2: pair[1]
    };
  }

  function cardHTML(game) {
    return '<button class="game-card" data-key="' + esc(game.key) + '" style="--c1:' + game.c1 + ';--c2:' + game.c2 + '">' +
      '<span class="card-art">' +
        '<span class="card-tag">' + esc(game.tag) + '</span>' +
        '<span class="card-emoji">' + game.icon + '</span>' +
        '<span class="card-play">▶</span>' +
      '</span>' +
      '<span class="card-body">' +
        '<span class="card-name">' + esc(game.name) + '</span>' +
        '<span class="card-meta">' + esc(game.meta) + '</span>' +
      '</span>' +
      (game.uploaded ? '<span class="card-del" data-del="' + esc(game.key) + '" title="Delete ROM" role="button" aria-label="Delete ROM">✕</span>' : '') +
    '</button>';
  }

  var UPLOAD_TILE = '<div class="game-card upload-card" id="uploadTile" role="button" tabindex="0" aria-label="Upload a ROM">' +
    '<span class="card-art"><span class="card-emoji">📂</span></span>' +
    '<span class="card-body"><span class="card-name">Upload your own</span><span class="card-meta">.gba, .agb, .zip, .7z, .rar</span></span>' +
  '</div>';

  async function renderLibrary() {
    try {
      var metas = await idbAll('roms');
      metas.sort(function (a, b) { return (b.time || 0) - (a.time || 0); });
      uploadedGames = metas.map(uploadedToGame);
      dom.gameGrid.innerHTML = BUILTINS.map(cardHTML).join('') + uploadedGames.map(cardHTML).join('') + UPLOAD_TILE;
      dom.libCount.textContent = (BUILTINS.length + uploadedGames.length) + ' game' + (BUILTINS.length + uploadedGames.length === 1 ? '' : 's');
    } catch (err) {
      uploadedGames = [];
      dom.gameGrid.innerHTML = BUILTINS.map(cardHTML).join('') + UPLOAD_TILE;
      dom.libCount.textContent = BUILTINS.length + ' games';
    }
  }

  async function resolveGame(key) {
    var builtin = BUILTINS.find(function (g) { return g.key === key; });
    if (builtin) return builtin;
    try {
      var meta = await idbGet('roms', key);
      var file = await idbGet('romFiles', key);
      if (!meta || !file || !file.data) return null;
      var game = uploadedToGame(meta);
      var blob = new Blob([file.data], { type: 'application/octet-stream' });
      game.rom = URL.createObjectURL(blob);
      game.blobUrl = game.rom;
      return game;
    } catch (err) {
      return null;
    }
  }

  function showHome() {
    ready = false;
    starting = false;
    current = null;
    document.title = 'GBA Arcade';
    dom.body.classList.remove('playing', 'idle', 'turbo-on', 'pad-visible', 'started', 'sheet-open');
    dom.sheetWrap.classList.remove('open');
    dom.home.classList.remove('hidden');
    dom.loading.classList.add('hidden');
    stopFps();
    stopAutoSaveTimer();
    try { history.replaceState(null, '', location.pathname); } catch (err) {}
  }

  async function deleteUploaded(key) {
    var game = uploadedGames.find(function (g) { return g.key === key; });
    if (!game) return;
    var ok = await confirmDialog({
      title: 'Delete “' + game.name + '”?',
      text: 'The ROM and all of its save states will be removed from this browser. This cannot be undone.',
      confirm: 'Delete ROM',
      danger: true
    });
    if (!ok) return;
    try {
      await idbDelete('roms', key);
      await idbDelete('romFiles', key);
      var states = await idbAll('states');
      await Promise.all(states.filter(function (s) { return s.gameId === key; }).map(function (s) { return idbDelete('states', s.key); }));
      await renderLibrary();
      toast('ROM deleted', 'good');
    } catch (err) {
      toast('Could not delete ROM', 'bad');
    }
  }

  async function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    var firstKey = null;
    var added = 0;
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      if (!/\.(gba|agb|zip|7z|rar)$/i.test(file.name)) {
        toast('Skipped “' + file.name + '” — unsupported format', 'bad', 3400);
        continue;
      }
      if (file.size > MAX_UPLOAD) {
        toast('“' + file.name + '” is larger than 128 MB', 'bad', 3400);
        continue;
      }
      try {
        var buffer = await file.arrayBuffer();
        var key = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
        var meta = {
          id: key,
          name: stripExt(file.name),
          fileName: file.name,
          size: file.size,
          ext: (file.name.split('.').pop() || 'gba').toLowerCase(),
          time: Date.now()
        };
        await idbPut('roms', meta);
        await idbPut('romFiles', { id: key, data: buffer });
        if (!firstKey) firstKey = key;
        added++;
      } catch (err) {
        toast('Could not store “' + file.name + '”', 'bad', 3400);
      }
    }
    dom.fileInput.value = '';
    if (added) {
      await renderLibrary();
      toast(added === 1 ? 'ROM added to your library' : added + ' ROMs added', 'good');
    }
    if (firstKey) launch(firstKey);
  }

  async function launch(key) {
    if (current && current.key === key && (ready || starting)) {
      if (ready) closeSheet();
      return;
    }
    if (ready || starting) {
      await autoSaveState(true);
      var url = new URL(location.href);
      url.searchParams.set('game', key);
      location.href = url.toString();
      return;
    }
    var game = await resolveGame(key);
    if (!game) {
      toast('That game could not be found', 'bad');
      return;
    }
    try { history.replaceState(null, '', '?game=' + encodeURIComponent(key)); } catch (err) {}
    startGame(game);
  }

  /* ── Emulator boot ─────────────────────────────────────────────────── */
  function startGame(game) {
    current = game;
    starting = true;
    ready = false;
    failed = false;
    paused = false;
    autoPaused = false;
    turboActive = false;
    holdTurbo = false;
    shiftTurbo = false;
    dom.body.classList.remove('idle', 'turbo-on', 'started');
    dom.body.classList.add('playing');
    dom.home.classList.add('hidden');
    dom.gameTitle.textContent = game.name;
    document.title = game.name + ' · GBA Arcade';
    dom.loading.classList.remove('hidden', 'error');
    dom.loadTitle.textContent = 'Loading ' + game.name + '…';
    dom.loadSub.textContent = 'Fetching the emulator core. The first load can take a moment.';
    dom.loadRetryBtn.style.display = '';
    dom.loadBackBtn.textContent = 'Back to library';
    dom.fps.textContent = '— FPS';

    configureEJS(game);
    startLoadPolling();

    if (!loaderInjected) {
      loaderInjected = true;
      var script = document.createElement('script');
      script.src = EJS_DATA + '../loader.js';
      script.async = true;
      script.onload = function () {
        dom.loadSub.textContent = 'Starting emulator…';
      };
      script.onerror = function () {
        loadFailed('The emulator could not be downloaded. Check your connection and try again.');
      };
      document.body.appendChild(script);
    }
  }

  function configureEJS(game) {
    window.EJS_player = '#game';
    window.EJS_core = 'gba';
    window.EJS_pathtodata = EJS_DATA;
    window.EJS_startOnLoaded = true;
    window.EJS_DEBUG_XX = false;
    window.EJS_language = 'en-US';
    window.EJS_color = '#060a12';
    window.EJS_volume = settings.muted ? 0 : settings.volume / 100;
    window.EJS_gamepadShadows = true;
    window.EJS_gameUrl = game.rom;
    window.EJS_gameID = game.ejsId;
    window.EJS_gameName = game.fileName || (game.name + '.gba');
    window.EJS_Buttons = {
      playPause: false, play: false, pause: false, restart: false,
      mute: false, unmute: false, settings: false,
      fullscreen: false, enterFullscreen: false, exitFullscreen: false,
      saveState: false, loadState: false, screenRecord: false,
      gamepad: false, cheat: false, volumeSlider: false,
      saveSavFiles: false, loadSavFiles: false, quickSave: false, quickLoad: false,
      screenshot: false, cacheManager: false, exitEmulation: false,
      netplay: false, diskButton: false, contextMenu: false
    };
    window.EJS_onGameStart = onGameStart;
    window.EJS_onGameStartError = function (message) {
      loadFailed(message || 'The emulator could not start this ROM.');
    };
  }

  function startLoadPolling() {
    clearInterval(pollTimer);
    clearTimeout(loadTimeout);
    var ticks = 0;
    pollTimer = setInterval(function () {
      ticks++;
      if (ready) { clearInterval(pollTimer); return; }
      if (window.EJS_emulator && window.EJS_emulator.failedToStart) {
        loadFailed('This ROM could not be started. It may be corrupt or unsupported.');
        return;
      }
      if (window.EJS_emulator && window.EJS_emulator.started && !ready) {
        onGameStart();
        return;
      }
      if (ticks === 20) dom.loadSub.textContent = 'Still loading — larger ROMs take longer on mobile.';
      if (ticks === 60) dom.loadSub.textContent = 'Almost there. The core is still initializing…';
    }, 500);
    loadTimeout = setTimeout(function () {
      if (!ready) loadFailed('Loading timed out. Try again — the first load can be slow on a mobile connection.');
    }, 120000);
  }

  function onGameStart() {
    if (ready) return;
    ready = true;
    starting = false;
    failed = false;
    clearInterval(pollTimer);
    clearTimeout(loadTimeout);
    ejs = window.EJS_emulator || null;
    dom.loading.classList.add('hidden');
    dom.body.classList.add('started');
    dom.playNote.textContent = 'Changes apply live. Save states are stored in this browser.';
    applyAllSettings();
    startFpsIfNeeded();
    restartAutoSaveTimer();
    maybeResumeAuto();
    scheduleIdle();
    setTimeout(function () { applyGamepad(); ensurePadTurbo(); }, 400);
    setTimeout(ensurePadTurbo, 1500);
  }

  function loadFailed(message) {
    if (ready) return;
    failed = true;
    starting = false;
    clearInterval(pollTimer);
    clearTimeout(loadTimeout);
    dom.loading.classList.remove('hidden');
    dom.loading.classList.add('error');
    dom.loadTitle.textContent = 'Could not start the game';
    dom.loadSub.textContent = message || 'Something went wrong while loading the emulator.';
    dom.loadRetryBtn.style.display = '';
  }

  function retryLoad() {
    var url = new URL(location.href);
    if (current) url.searchParams.set('game', current.key);
    location.href = url.toString();
  }

  /* ── Settings application ──────────────────────────────────────────── */
  function applyAllSettings() {
    applyVisualSettings();
    applyShader();
    applyVolume();
    applyGamepad();
    updateTurboLabels();
    restartAutoSaveTimer();
    syncUI();
  }

  function applyVisualSettings() {
    var b = dom.body;
    var rootEl = document.documentElement;
    rootEl.dataset.theme = settings.glassTheme === 'opal' ? 'opal' : 'midnight';
    rootEl.dataset.motion = settings.glassMotion ? 'on' : 'off';
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', settings.glassTheme === 'opal' ? '#e7ecff' : '#060818');
    if (dom.themeToggle) {
      var nextTheme = settings.glassTheme === 'opal' ? 'Midnight' : 'Opal';
      dom.themeToggle.setAttribute('aria-label', 'Switch to ' + nextTheme + ' glass theme');
      dom.themeToggle.setAttribute('title', nextTheme + ' glass theme');
      var themeLabel = document.getElementById('themeToggleLabel');
      if (themeLabel) themeLabel.textContent = nextTheme;
    }
    if (window.GBA_GLASS && typeof window.GBA_GLASS.refresh === 'function') window.GBA_GLASS.refresh();
    b.style.setProperty('--brightness', settings.brightness / 100);
    b.style.setProperty('--saturation', settings.saturation / 100);
    b.style.setProperty('--contrast', settings.contrast / 100);
    b.style.setProperty('--screen-y', settings.screenY + 'px');
    b.style.setProperty('--pad-scale', settings.padSize / 100);
    b.style.setProperty('--pad-opacity', settings.padOpacity / 100);
    b.classList.toggle('fit-fill', settings.fit === 'fill');
    b.classList.toggle('fit-cover', settings.fit === 'cover');
    b.classList.toggle('pixelated', !!settings.pixelated);
    b.classList.toggle('pad-left', !!settings.leftHanded);
    b.classList.toggle('show-fps', !!settings.fps);
    b.classList.toggle('perf', !!settings.perf);
    b.classList.toggle('fx-scanlines', settings.filter === 'scanlines');
    b.classList.toggle('fx-crt', settings.filter === 'crt');
    b.classList.toggle('fx-vignette', settings.filter === 'vignette');
    b.classList.toggle('turbo-placement-fab', settings.turboPlacement === 'fab');
    b.classList.toggle('turbo-placement-top', settings.turboPlacement === 'top');
    b.classList.toggle('turbo-placement-none', settings.turboPlacement === 'none');
    updateRangeFills();
    if (settings.fps) startFpsIfNeeded(); else stopFps();
  }

  function applyShader() {
    if (!ready || !ejs) return;
    var shader = settings.shader || 'disabled';
    try {
      if (typeof ejs.changeSettingOption === 'function') ejs.changeSettingOption('shader', shader);
      if (typeof ejs.menuOptionChanged === 'function') ejs.menuOptionChanged('shader', shader);
    } catch (err) { /* shader unavailable on this device */ }
  }

  function applyVolume() {
    if (!ejs) return;
    var value = settings.muted ? 0 : Math.max(0, Math.min(1, settings.volume / 100));
    try {
      ejs.volume = value;
      if (typeof ejs.setVolume === 'function') ejs.setVolume(value);
    } catch (err) {}
  }

  function ensurePadTurbo() {
    var right = document.querySelector('.ejs_virtualGamepad_right');
    if (!right || right.querySelector('.pad-turbo')) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'pad-turbo';
    button.id = 'padTurbo';
    button.setAttribute('aria-label', 'Turbo fast-forward');
    button.innerHTML = '<span>⚡</span><small>3×</small>';
    bindTurboControl(button);
    right.appendChild(button);
    updateTurboLabels();
  }

  function applyGamepad() {
    if (!ejs) return;
    try {
      if (typeof ejs.toggleVirtualGamepad === 'function') ejs.toggleVirtualGamepad(!!settings.gamepad);
    } catch (err) {}
    var pad = document.querySelector('.ejs_virtualGamepad_parent');
    var visible = !!settings.gamepad && !!pad && getComputedStyle(pad).display !== 'none';
    dom.body.classList.toggle('pad-visible', visible);
    ensurePadTurbo();
  }

  /* ── Turbo ─────────────────────────────────────────────────────────── */
  function turboRatio() {
    return settings.turboSpeed === 'max' ? 0 : (parseFloat(settings.turboSpeed) || 3);
  }

  function turboSpeedLabel() {
    return settings.turboSpeed === 'max' ? 'MAX' : settings.turboSpeed + '×';
  }

  function updateTurboLabels() {
    var label = turboSpeedLabel();
    dom.turboLabel.textContent = label;
    dom.turboFabLabel.textContent = label;
    dom.turboState.textContent = turboActive ? 'On · ' + label : 'Off';
    dom.turboNowBtn.textContent = turboActive ? '⚡ Turbo off' : '⚡ Turbo now';
    dom.turboBtn.classList.toggle('on', turboActive);
    dom.turboFab.classList.toggle('on', turboActive);
    var padLabel = document.querySelector('#padTurbo small');
    if (padLabel) padLabel.textContent = label;
    dom.body.classList.toggle('turbo-on', turboActive);
  }

  function setTurbo(on) {
    if (!ready || !ejs || !ejs.gameManager) {
      if (on) toast('The game is still loading');
      return;
    }
    if (on && paused) {
      toast('Resume the game before using turbo', 'bad');
      return;
    }
    turboActive = !!on;
    try {
      ejs.gameManager.setFastForwardRatio(turboRatio());
      ejs.gameManager.toggleFastForward(turboActive ? 1 : 0);
      ejs.isFastForward = turboActive;
    } catch (err) {}
    updateTurboLabels();
    if (turboActive && settings.turboMode !== 'hold') toast('Turbo ' + turboSpeedLabel() + ' — hold Shift or press T to stop', null, 1800);
  }

  function turboPressStart() {
    if (settings.turboMode !== 'hold') return;
    holdTurbo = true;
    setTurbo(true);
  }

  function turboPressEnd() {
    if (!holdTurbo) return;
    holdTurbo = false;
    if (!shiftStartedTurbo) setTurbo(false);
  }

  function toggleTurbo() {
    setTurbo(!turboActive);
  }

  function bindTurboControl(el) {
    el.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      turboPressStart();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (evt) {
      el.addEventListener(evt, turboPressEnd);
    });
    el.addEventListener('click', function (event) {
      event.preventDefault();
      if (settings.turboMode === 'toggle') toggleTurbo();
    });
    el.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  }

  /* ── Pause / reset / fullscreen ────────────────────────────────────── */
  var PAUSE_ICON = '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z"/></svg>';
  var PLAY_ICON = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7L8 5z"/></svg>';

  function setPaused(value, silent) {
    if (!ready || !ejs) {
      if (!silent) toast('Start a game first');
      return;
    }
    try {
      if (value) ejs.pause(); else ejs.play();
    } catch (err) {}
    paused = !!value;
    dom.pauseBtn.innerHTML = paused ? PLAY_ICON : PAUSE_ICON;
    dom.pauseBtn.title = paused ? 'Resume' : 'Pause';
    dom.pauseBtn.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    dom.pauseAction.textContent = paused ? '▶ Resume' : '⏸ Pause';
    dom.body.classList.toggle('paused', paused);
    if (paused && turboActive) setTurbo(false);
  }

  function togglePause() { setPaused(!paused); }

  async function resetGame() {
    if (!ready || !ejs) { toast('Start a game first'); return; }
    var ok = await confirmDialog({
      title: 'Reset the game?',
      text: 'The console will reboot and any progress since your last manual save will be lost. The auto-save for this game is cleared so a reload starts fresh.',
      confirm: 'Reset',
      danger: true
    });
    if (!ok) return;
    try {
      if (current) await idbDelete('states', current.key + ':auto');
    } catch (err) {}
    try { ejs.restart(); } catch (err) {}
    paused = false;
    dom.pauseBtn.innerHTML = PAUSE_ICON;
    dom.pauseAction.textContent = '⏸ Pause';
    dom.body.classList.remove('paused');
    closeSheet();
    toast('Game reset', 'good');
  }

  function toggleFullscreen() {
    var doc = document;
    var el = doc.documentElement;
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      } else if (el.requestFullscreen) {
        var p = el.requestFullscreen();
        if (p && p.catch) p.catch(function () { toast('Fullscreen was blocked', 'bad'); });
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
    } catch (err) {
      toast('Fullscreen is not available', 'bad');
    }
  }

  function updateFullscreenButton() {
    var active = !!(document.fullscreenElement || document.webkitFullscreenElement);
    dom.fsBtn.classList.toggle('active', active);
    dom.fsBtn.title = active ? 'Exit fullscreen' : 'Fullscreen';
  }

  /* ── Screenshot / native menus ─────────────────────────────────────── */
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function takeScreenshot() {
    if (!ready || !ejs) { toast('Start a game first'); return; }
    try {
      ejs.screenshot(function (blob) {
        if (blob instanceof Blob) {
          downloadBlob(blob, (current ? current.name : 'gba') + '-' + Date.now() + '.png');
          toast('Screenshot saved', 'good');
        } else {
          toast('Screenshot is not available', 'bad');
        }
      }, 'canvas', 'png', 2);
    } catch (err) {
      toast('Screenshot is not available', 'bad');
    }
  }

  function openNativeMenu(which) {
    if (!ready || !ejs) { toast('Start a game first'); return; }
    closeSheet();
    setTimeout(function () {
      var menu = which === 'cheats' ? ejs.cheatMenu : ejs.controlMenu;
      if (menu) {
        menu.style.display = '';
        menu.style.zIndex = '110';
      } else {
        toast('That menu is not available for this core', 'bad');
      }
    }, 60);
  }

  /* ── FPS counter ───────────────────────────────────────────────────── */
  function startFpsIfNeeded() {
    if (!settings.fps || fpsTimer) return;
    if (!ejs || !ejs.gameManager) {
      dom.fps.textContent = '— FPS';
      return;
    }
    fpsLastFrame = Number(ejs.gameManager.getFrameNum()) || 0;
    fpsLastTime = performance.now();
    fpsTimer = setInterval(function () {
      if (!ejs || !ejs.gameManager) return;
      var now = performance.now();
      var frame = Number(ejs.gameManager.getFrameNum()) || 0;
      var elapsed = now - fpsLastTime;
      if (elapsed <= 0) return;
      var value = Math.round(((frame - fpsLastFrame) * 1000) / elapsed);
      dom.fps.textContent = Math.max(0, value) + ' FPS';
      fpsLastFrame = frame;
      fpsLastTime = now;
    }, 500);
  }

  function stopFps() {
    clearInterval(fpsTimer);
    fpsTimer = null;
  }

  /* ── Auto-save timer ───────────────────────────────────────────────── */
  function restartAutoSaveTimer() {
    clearInterval(autoSaveTimer);
    autoSaveTimer = null;
    var minutes = parseInt(settings.autoSaveInterval, 10) || 0;
    if (minutes > 0) {
      autoSaveTimer = setInterval(function () {
        if (ready) autoSaveState(false);
      }, minutes * 60000);
    }
  }

  function stopAutoSaveTimer() {
    clearInterval(autoSaveTimer);
    autoSaveTimer = null;
  }

  /* ── Save states ───────────────────────────────────────────────────── */
  var MANUAL_SLOTS = [1, 2, 3, 4];

  function stateKey(slot) {
    return (current ? current.key : 'unknown') + ':' + slot;
  }

  function captureThumb() {
    return new Promise(function (resolve) {
      if (!ready || !ejs || typeof ejs.screenshot !== 'function') { resolve(null); return; }
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) { settled = true; resolve(null); }
      }, 1200);
      try {
        ejs.screenshot(function (blob) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (blob instanceof Blob) {
            var reader = new FileReader();
            reader.onload = function () {
              var result = typeof reader.result === 'string' ? reader.result : null;
              shrinkThumb(result).then(resolve);
            };
            reader.onerror = function () { resolve(null); };
            reader.readAsDataURL(blob);
          } else if (typeof blob === 'string') {
            shrinkThumb(blob).then(resolve);
          } else {
            resolve(null);
          }
        }, 'canvas', 'png', 1);
      } catch (err) {
        if (!settled) { settled = true; clearTimeout(timer); resolve(null); }
      }
    });
  }

  function shrinkThumb(dataUrl) {
    return new Promise(function (resolve) {
      if (!dataUrl) { resolve(null); return; }
      var image = new Image();
      image.onload = function () {
        try {
          var scale = Math.min(320 / image.width, 214 / image.height, 1);
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          var context = canvas.getContext('2d');
          context.imageSmoothingEnabled = true;
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        } catch (err) {
          resolve(dataUrl);
        }
      };
      image.onerror = function () { resolve(dataUrl); };
      image.src = dataUrl;
    });
  }

  async function saveSlot(slot) {
    if (!ready || !ejs || !ejs.gameManager || !current) {
      toast('Start a game before saving');
      return;
    }
    var gameKey = current.key;
    var gameName = current.name;
    try {
      var state = ejs.gameManager.getState();
      if (!state || !(state.length || state.byteLength)) throw new Error('Empty state');
      var thumb = await captureThumb();
      var record = {
        key: gameKey + ':' + slot,
        gameId: gameKey,
        gameName: gameName,
        slot: slot,
        time: Date.now(),
        size: state.byteLength || state.length,
        thumb: thumb,
        data: state
      };
      await idbPut('states', record);
      await renderSaves();
      updateStorageInfo();
      toast(slot === 'auto' ? 'Auto-save updated' : 'Saved to slot ' + slot, 'good');
    } catch (err) {
      toast('Could not save this state', 'bad');
    }
  }

  async function loadSlot(slot) {
    if (!ready || !ejs || !ejs.gameManager || !current) {
      toast('Start a game first');
      return;
    }
    try {
      var record = await idbGet('states', stateKey(slot));
      if (!record) { toast('That slot is empty'); return; }
      ejs.gameManager.loadState(new Uint8Array(record.data));
      setPaused(false, true);
      toast('Loaded ' + (slot === 'auto' ? 'auto-save' : 'slot ' + slot) + ' · ' + formatDate(record.time), 'good');
    } catch (err) {
      toast('Could not load this state', 'bad');
    }
  }

  async function deleteSlot(slot) {
    if (!current) return;
    var label = slot === 'auto' ? 'auto-save' : 'slot ' + slot;
    var ok = await confirmDialog({
      title: 'Delete ' + label + '?',
      text: 'This save state will be removed from this browser. Other slots are not affected.',
      confirm: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await idbDelete('states', stateKey(slot));
      await renderSaves();
      updateStorageInfo();
      toast('Save deleted', 'good');
    } catch (err) {
      toast('Could not delete the save', 'bad');
    }
  }

  async function autoSaveState(showFeedback) {
    if (!ready || !ejs || !ejs.gameManager || !current) return;
    var gameKey = current.key;
    var gameName = current.name;
    try {
      var state = ejs.gameManager.getState();
      if (!state || !(state.length || state.byteLength)) return;
      await idbPut('states', {
        key: gameKey + ':auto',
        gameId: gameKey,
        gameName: gameName,
        slot: 'auto',
        time: Date.now(),
        size: state.byteLength || state.length,
        thumb: null,
        data: state
      });
      updateStorageInfo();
      if (showFeedback) toast('Auto-saved', 'good', 1600);
    } catch (err) { /* saving on pagehide is best-effort */ }
  }

  async function maybeResumeAuto() {
    if (!settings.autoResume || !current) return;
    var gameKey = current.key;
    try {
      var record = await idbGet('states', gameKey + ':auto');
      if (!record || !ready || !ejs || !ejs.gameManager) return;
      await new Promise(function (resolve) { setTimeout(resolve, 350); });
      if (!ready || !current || current.key !== gameKey) return;
      ejs.gameManager.loadState(new Uint8Array(record.data));
      setPaused(false, true);
      toast('Resumed from auto-save · ' + formatDate(record.time), 'good', 3200);
    } catch (err) { /* ignore missing / invalid auto-save */ }
  }

  function slotHTML(slot, record, isAuto) {
    var label = isAuto ? 'Auto-save' : 'Slot ' + slot;
    var meta = record
      ? formatDate(record.time) + ' · ' + formatBytes(record.size)
      : (isAuto ? 'No auto-save yet' : 'Empty — save your progress here');
    var thumb = record && record.thumb
      ? '<img src="' + esc(record.thumb) + '" alt="Save preview">'
      : (record ? '💾' : '—');
    var saveButton = isAuto ? '' :
      '<button class="save-btn" data-save="' + slot + '" title="Save to ' + label + '" aria-label="Save to ' + label + '">💾</button>';
    return '<div class="slot">' +
      '<div class="slot-thumb">' + thumb + '</div>' +
      '<div class="slot-info"><strong>' + label + (isAuto ? ' <span style="color:var(--cyan);font-size:0.55rem;letter-spacing:0.8px;">AUTO</span>' : '') + '</strong><small>' + esc(meta) + '</small></div>' +
      '<div class="slot-actions">' +
        saveButton +
        '<button class="load-btn" data-load="' + slot + '" title="Load ' + label + '" aria-label="Load ' + label + '"' + (record ? '' : ' disabled') + '>▶</button>' +
        '<button class="del-btn" data-delete="' + slot + '" title="Delete ' + label + '" aria-label="Delete ' + label + '"' + (record ? '' : ' disabled') + '>✕</button>' +
      '</div>' +
    '</div>';
  }

  async function renderSaves() {
    if (!dom.saveSlots) return;
    if (!current) {
      dom.saveSlots.innerHTML = '<div class="panel-note">Start a game to use save states.</div>';
      return;
    }
    var map = {};
    try {
      var all = await idbAll('states');
      all.forEach(function (record) {
        if (record.gameId === current.key) map[record.slot] = record;
      });
    } catch (err) {}
    var html = slotHTML('auto', map.auto, true);
    MANUAL_SLOTS.forEach(function (slot) { html += slotHTML(slot, map[slot], false); });
    dom.saveSlots.innerHTML = html;
  }

  /* ── Storage info / clear data ─────────────────────────────────────── */
  async function updateStorageInfo() {
    if (!dom.storageText) return;
    if (!navigator.storage || !navigator.storage.estimate) {
      dom.storageText.textContent = 'Storage information is not available in this browser.';
      return;
    }
    try {
      var estimate = await navigator.storage.estimate();
      var used = estimate.usage || 0;
      var quota = estimate.quota || 0;
      var percent = quota ? Math.min(100, (used / quota) * 100) : 0;
      dom.storageBar.style.width = percent.toFixed(1) + '%';
      dom.storageText.textContent = formatBytes(used) + ' used of ' + formatBytes(quota) + ' available in this browser.';
    } catch (err) {
      dom.storageText.textContent = 'Could not read storage usage.';
    }
  }

  async function clearAllData() {
    var ok = await confirmDialog({
      title: 'Delete all local data?',
      text: 'Every save state, uploaded ROM and setting stored by GBA Arcade will be erased. This cannot be undone.',
      confirm: 'Delete everything',
      danger: true
    });
    if (!ok) return;
    try {
      if (dbPromise) {
        var db = await dbPromise;
        try { db.close(); } catch (err) {}
        dbPromise = null;
      }
      await new Promise(function (resolve) {
        var request = indexedDB.deleteDatabase(DB_NAME);
        request.onsuccess = request.onerror = request.onblocked = function () { resolve(); };
      });
      try {
        localStorage.removeItem(SETTINGS_KEY);
        Object.keys(localStorage).forEach(function (key) {
          if (key.indexOf('ejs-') === 0) localStorage.removeItem(key);
        });
      } catch (err) {}
      location.reload();
    } catch (err) {
      toast('Could not clear storage', 'bad');
    }
  }

  /* ── Settings UI ───────────────────────────────────────────────────── */
  function updateRangeFills() {
    document.querySelectorAll('input[type="range"]').forEach(function (input) {
      var min = parseFloat(input.min) || 0;
      var max = parseFloat(input.max) || 100;
      var value = parseFloat(input.value) || 0;
      var percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
      input.style.setProperty('--fill', percent.toFixed(1) + '%');
      var field = input.closest('.field');
      var out = field ? field.querySelector('[data-out="' + input.getAttribute('data-setting') + '"]') : null;
      if (out) out.textContent = input.getAttribute('data-setting') === 'screenY' ? String(value) : value + '%';
    });
  }

  function syncUI() {
    document.querySelectorAll('[data-setting]').forEach(function (el) {
      var key = el.getAttribute('data-setting');
      if (!Object.prototype.hasOwnProperty.call(settings, key)) return;
      var value = settings[key];
      if (el.tagName === 'SELECT') {
        el.value = String(value);
      } else if (el.matches('input[type="range"]')) {
        el.value = value;
      } else if (el.classList.contains('switch')) {
        var on = !!value;
        el.classList.toggle('on', on);
        el.setAttribute('aria-checked', on ? 'true' : 'false');
      } else if (el.classList.contains('seg')) {
        el.querySelectorAll('button[data-value]').forEach(function (button) {
          button.classList.toggle('active', String(button.getAttribute('data-value')) === String(value));
        });
      }
    });
    var volOut = document.getElementById('volOut');
    if (volOut) volOut.textContent = settings.volume + '%';
    updateRangeFills();
    updateTurboLabels();
  }

  function applySetting(key) {
    applyVisualSettings();
    if (key === 'shader') applyShader();
    if (key === 'volume' || key === 'muted') applyVolume();
    if (key === 'gamepad') applyGamepad();
    if (key === 'autoSaveInterval') restartAutoSaveTimer();
    if (key === 'autoHide') {
      if (!settings.autoHide) {
        clearTimeout(idleTimer);
        dom.body.classList.remove('idle');
      } else {
        scheduleIdle();
      }
    }
    if (key === 'turboSpeed' && turboActive) setTurbo(true);
    if (key === 'turboMode' && settings.turboMode === 'toggle' && holdTurbo) {
      holdTurbo = false;
      if (!shiftTurbo) setTurbo(false);
    }
  }

  function setSetting(key, value) {
    if (!Object.prototype.hasOwnProperty.call(settings, key)) return;
    settings[key] = value;
    saveSettings();
    syncUI();
    applySetting(key);
  }

  function openSheet(tab) {
    dom.sheetWrap.classList.add('open');
    dom.body.classList.add('sheet-open');
    if (tab) selectTab(tab);
    syncUI();
    renderSaves();
    updateStorageInfo();
    scheduleIdle();
  }

  function closeSheet() {
    dom.sheetWrap.classList.remove('open');
    dom.body.classList.remove('sheet-open');
    scheduleIdle();
  }

  function selectTab(name) {
    activeTab = name;
    document.querySelectorAll('.tab-btn').forEach(function (button) {
      var on = button.getAttribute('data-tab') === name;
      button.classList.toggle('active', on);
      button.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(function (panel) {
      panel.classList.toggle('active', panel.getAttribute('data-panel') === name);
    });
    if (name === 'saves') renderSaves();
    if (name === 'about') updateStorageInfo();
  }

  /* ── Idle UI ───────────────────────────────────────────────────────── */
  function scheduleIdle() {
    clearTimeout(idleTimer);
    dom.body.classList.remove('idle');
    if (!settings.autoHide || !ready) return;
    idleTimer = setTimeout(function () {
      if (dom.sheetWrap.classList.contains('open')) return;
      if (dom.dialog.classList.contains('open')) return;
      if (paused) return;
      dom.body.classList.add('idle');
    }, 3800);
  }

  function wakeUi() {
    if (!ready) return;
    dom.body.classList.remove('idle');
    scheduleIdle();
  }

  /* ── Exit / switch ─────────────────────────────────────────────────── */
  async function exitToPortfolio() {
    if (ready || starting) {
      var ok = await confirmDialog({
        title: 'Leave the emulator?',
        text: 'Your game will be auto-saved to this browser, then you will return to the portfolio.',
        confirm: 'Leave game'
      });
      if (!ok) return;
      await autoSaveState(false);
    }
    location.href = '../../index.html#projects';
  }

  async function goToLibrary() {
    if (ready || starting) {
      var ok = await confirmDialog({
        title: 'Close this game?',
        text: 'Your game will be auto-saved, then the emulator will close and return to the library.',
        confirm: 'Close game'
      });
      if (!ok) return;
      await autoSaveState(false);
    }
    location.href = location.pathname;
  }

  /* ── Event wiring ──────────────────────────────────────────────────── */
  function bindEvents() {
    /* Settings controls */
    document.addEventListener('input', function (event) {
      var input = event.target.closest('input[type="range"][data-setting]');
      if (!input) return;
      setSetting(input.getAttribute('data-setting'), Number(input.value));
    });

    document.addEventListener('change', function (event) {
      var select = event.target.closest('select[data-setting]');
      if (!select) return;
      setSetting(select.getAttribute('data-setting'), select.value);
    });

    document.addEventListener('click', function (event) {
      var segButton = event.target.closest('.seg[data-setting] button[data-value]');
      if (segButton) {
        var group = segButton.closest('.seg');
        setSetting(group.getAttribute('data-setting'), segButton.getAttribute('data-value'));
        return;
      }
      var switchEl = event.target.closest('.switch[data-setting]');
      if (switchEl) {
        var key = switchEl.getAttribute('data-setting');
        setSetting(key, !settings[key]);
      }
    });

    /* Tabs */
    document.querySelectorAll('.tab-btn').forEach(function (button) {
      button.addEventListener('click', function () {
        selectTab(button.getAttribute('data-tab'));
      });
    });

    /* Library */
    dom.gameGrid.addEventListener('click', function (event) {
      var del = event.target.closest('[data-del]');
      if (del) {
        event.preventDefault();
        event.stopPropagation();
        deleteUploaded(del.getAttribute('data-del'));
        return;
      }
      var card = event.target.closest('[data-key]');
      if (card) {
        launch(card.getAttribute('data-key'));
        return;
      }
      if (event.target.closest('#uploadTile')) dom.fileInput.click();
    });

    dom.gameGrid.addEventListener('keydown', function (event) {
      if ((event.key === 'Enter' || event.key === ' ') && event.target.id === 'uploadTile') {
        event.preventDefault();
        dom.fileInput.click();
      }
    });

    dom.heroUpload.addEventListener('click', function () { dom.fileInput.click(); });
    dom.heroBrowse.addEventListener('click', function () {
      var section = document.getElementById('librarySection');
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    dom.homeSettingsBtn.addEventListener('click', function () { openSheet('graphics'); });
    if (dom.themeToggle) dom.themeToggle.addEventListener('click', function () { setSetting('glassTheme', settings.glassTheme === 'opal' ? 'midnight' : 'opal'); });
    dom.fileInput.addEventListener('change', function (event) { handleFiles(event.target.files); });

    /* In-game bar */
    dom.backBtn.addEventListener('click', exitToPortfolio);
    dom.homeBtn.addEventListener('click', goToLibrary);
    dom.menuBtn.addEventListener('click', function () { openSheet(activeTab || 'play'); });
    dom.saveQuickBtn.addEventListener('click', function () { openSheet('saves'); });
    dom.pauseBtn.addEventListener('click', togglePause);
    dom.fsBtn.addEventListener('click', toggleFullscreen);
    bindTurboControl(dom.turboBtn);
    bindTurboControl(dom.turboFab);

    /* Sheet */
    dom.sheetClose.addEventListener('click', closeSheet);
    dom.sheetBackdrop.addEventListener('click', closeSheet);

    /* Dialog */
    dom.dialogCancel.addEventListener('click', function () { closeDialog(false); });
    dom.dialogConfirm.addEventListener('click', function () { closeDialog(true); });
    dom.dialog.addEventListener('click', function (event) {
      if (event.target === dom.dialog) closeDialog(false);
    });

    /* Loading */
    dom.loadRetryBtn.addEventListener('click', retryLoad);
    dom.loadBackBtn.addEventListener('click', function () { location.href = location.pathname; });

    /* Play actions */
    dom.turboNowBtn.addEventListener('click', toggleTurbo);
    dom.pauseAction.addEventListener('click', togglePause);
    dom.resetAction.addEventListener('click', resetGame);
    dom.shotAction.addEventListener('click', takeScreenshot);
    dom.controlsAction.addEventListener('click', function () { openNativeMenu('controls'); });
    dom.cheatsAction.addEventListener('click', function () { openNativeMenu('cheats'); });
    dom.fullscreenAction.addEventListener('click', toggleFullscreen);

    /* Controls panel actions */
    dom.padResetBtn.addEventListener('click', function () {
      settings.padSize = 100;
      settings.padOpacity = 85;
      settings.leftHanded = false;
      settings.turboPlacement = 'fab';
      saveSettings();
      syncUI();
      applyVisualSettings();
      toast('Touch layout reset', 'good');
    });
    dom.padPreviewBtn.addEventListener('click', function () {
      settings.gamepad = true;
      saveSettings();
      syncUI();
      applyGamepad();
      ensurePadTurbo();
      toast(ready ? 'Touch gamepad shown' : 'The gamepad will appear when a game starts', 'good');
    });

    /* Save slot delegation */
    dom.saveSlots.addEventListener('click', function (event) {
      var save = event.target.closest('[data-save]');
      if (save) { saveSlot(save.getAttribute('data-save')); return; }
      var load = event.target.closest('[data-load]');
      if (load) { loadSlot(load.getAttribute('data-load')); return; }
      var del = event.target.closest('[data-delete]');
      if (del) deleteSlot(del.getAttribute('data-delete'));
    });

    /* About */
    dom.clearDataBtn.addEventListener('click', clearAllData);

    /* Idle / wake */
    ['pointerdown', 'pointermove', 'touchstart', 'keydown'].forEach(function (evt) {
      document.addEventListener(evt, wakeUi, { passive: evt !== 'keydown' });
    });

    /* Haptics on the emulator's touch controls */
    document.addEventListener('pointerdown', function (event) {
      if (!settings.haptics || !navigator.vibrate) return;
      if (!event.target.closest('.ejs_virtualGamepad_button, .ejs_dpad_main, .ejs_virtualGamepad_bottom')) return;
      try { navigator.vibrate(8); } catch (err) {}
    }, { passive: true });

    /* Keyboard */
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (dom.dialog.classList.contains('open')) { event.preventDefault(); closeDialog(false); return; }
        if (dom.sheetWrap.classList.contains('open')) { event.preventDefault(); closeSheet(); return; }
        var popups = Array.prototype.filter.call(document.querySelectorAll('.ejs_popup_container'), function (el) {
          return el.offsetParent !== null && getComputedStyle(el).display !== 'none';
        });
        if (popups.length) {
          event.preventDefault();
          popups.forEach(function (el) { el.style.display = 'none'; });
          return;
        }
        if (ready) { event.preventDefault(); openSheet('play'); }
        return;
      }
      if (event.target && event.target.matches && event.target.matches('input, select, textarea')) return;
      if (event.key === 'Shift' && ready) {
        if (!shiftTurbo) {
          shiftTurbo = true;
          if (!turboActive) {
            shiftStartedTurbo = true;
            setTurbo(true);
          }
        }
        return;
      }
      if (!ready) return;
      var key = event.key.toLowerCase();
      if (key === 't') { event.preventDefault(); toggleTurbo(); }
      else if (key === 'p') { event.preventDefault(); togglePause(); }
      else if (key === 'f') { event.preventDefault(); toggleFullscreen(); }
    });

    document.addEventListener('keyup', function (event) {
      if (event.key !== 'Shift' || !shiftTurbo) return;
      shiftTurbo = false;
      if (shiftStartedTurbo) {
        shiftStartedTurbo = false;
        if (!holdTurbo) setTurbo(false);
      }
    });

    /* Fullscreen state */
    document.addEventListener('fullscreenchange', updateFullscreenButton);
    document.addEventListener('webkitfullscreenchange', updateFullscreenButton);

    /* Lifecycle */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        if (ready) {
          autoSaveState(false);
          if (settings.pauseHidden && !paused) {
            autoPaused = true;
            setPaused(true, true);
          }
        }
      } else {
        wakeUi();
        if (autoPaused) {
          autoPaused = false;
          setPaused(false, true);
        }
      }
    });
    window.addEventListener('pagehide', function () {
      if (ready) autoSaveState(false);
    });
    window.addEventListener('blur', function () {
      if (shiftTurbo) {
        shiftTurbo = false;
        if (shiftStartedTurbo) {
          shiftStartedTurbo = false;
          if (!holdTurbo) setTurbo(false);
        }
      }
    });
  }

  var shiftStartedTurbo = false;

  /* ── Init ──────────────────────────────────────────────────────────── */
  async function init() {
    bindEvents();
    applyVisualSettings();
    syncUI();
    updateStorageInfo();
    await renderLibrary();

    var params = new URLSearchParams(location.search);
    var key = params.get('game');
    if (key) {
      dom.home.classList.add('hidden');
      dom.loading.classList.remove('hidden', 'error');
      dom.loadTitle.textContent = 'Loading game…';
      dom.loadSub.textContent = 'Preparing the emulator…';
      var game = await resolveGame(key);
      if (game) {
        startGame(game);
      } else {
        showHome();
        toast('That game is not in this browser', 'bad');
      }
    } else {
      showHome();
    }
  }

  init();
})();
