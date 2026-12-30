/* SHHH — Quiet Glass controller: library, reader, silence engine, stats and focus. */
import { initLang, getLang, setLang, t, applyStatic, onLanguageChange } from './i18n.js';
import { LocalLibrary, bookFormat, MAX_BOOK_BYTES } from './library.js';
import { AudioMonitor } from './audio-monitor.js';
import { Reader } from './reader.js';

const Silence = window.ShhhSilence;
const Store = window.ShhhStorage;
const Fmt = window.ShhhText;
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

const app = $('#app');
const library = new LocalLibrary();
let books = [];
let libraryAvailable = true;
let settings = Store.sanitizeSettings({});
let stats = Store.emptyStats(new Date());
let engine = null;
let monitor = null;
let reader = null;
let micActive = false;
let micBusy = false;
let simTimer = 0;
let simLevel = null;
let simActive = false;
let lastLevelDb = -60;
let lastNoise = { mode: 'threshold', overlay: false, opacity: 1, veil: 0, state: 'quiet', graceRemaining: 0 };
let lastLevelAt = 0;
let quietAccumulator = 0;
let activeBook = null;
let pendingBookSave = 0;
let activeView = 'library';
let focusMode = false;
let fontScale = 1;
let lastProgressInfo = null;
let calibration = { active: false, levels: [], endAt: 0, timer: 0 };
let focus = { minutes: 25, remaining: 25 * 60, running: false, lastPerf: 0 };
let focusTimer = 0;
let webCheckTimer = 0;
let cueCtx = null;
let toastTimer = 0;
let lastFocusedBeforeSheet = null;

/* ------------------------------------------------------------------ helpers */

function toast(message) {
  const el = $('#toast');
  if (!el || !message) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2600);
}

function confirmDialog(opts) {
  if (window.ProjectShell && typeof window.ProjectShell.confirm === 'function') return window.ProjectShell.confirm(opts);
  return Promise.resolve(window.confirm(opts.message || opts.title || ''));
}

function playCue(kind) {
  if (!settings.sound) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!cueCtx) cueCtx = new AC();
    if (cueCtx.state === 'suspended') cueCtx.resume().catch(() => {});
    const now = cueCtx.currentTime;
    const tones = kind === 'chime' ? [[660, 0, .12], [880, .11, .18]]
      : kind === 'done' ? [[523.25, 0, .16], [659.25, .13, .16], [783.99, .26, .3]]
        : [[520, 0, .045]];
    tones.forEach(([freq, delay, dur]) => {
      const osc = cueCtx.createOscillator();
      const gain = cueCtx.createGain();
      osc.type = kind === 'click' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(kind === 'click' ? .035 : .055, now + delay + .015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain).connect(cueCtx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + .03);
    });
  } catch (e) { /* audio cues are optional */ }
}

/* ------------------------------------------------------------------ storage */

function readLegacy() {
  const get = (k) => {
    try {
      const raw = localStorage.getItem('shhh_' + k);
      return raw === null ? undefined : JSON.parse(raw);
    } catch (e) { return undefined; }
  };
  return {
    settings: get('settings'),
    mode: get('mode'),
    micChoice: get('micChoice'),
    stats: get('stats'),
    lastSuccessDay: get('lastSuccessDay')
  };
}

function loadState() {
  let rawSettings = null;
  let rawStats = null;
  try {
    const s = localStorage.getItem(Store.SETTINGS_KEY);
    const st = localStorage.getItem(Store.STATS_KEY);
    if (s !== null) rawSettings = JSON.parse(s);
    if (st !== null) rawStats = JSON.parse(st);
  } catch (e) { rawSettings = null; rawStats = null; }
  if (rawSettings === null || rawStats === null) {
    const legacy = readLegacy();
    const hasLegacy = legacy.settings !== undefined || legacy.mode !== undefined || legacy.micChoice !== undefined || legacy.stats !== undefined || legacy.lastSuccessDay !== undefined;
    if (hasLegacy) {
      const migrated = Store.migrateLegacy(legacy, new Date());
      if (rawSettings === null) rawSettings = migrated.settings;
      if (rawStats === null) rawStats = migrated.stats;
      try {
        localStorage.setItem(Store.SETTINGS_KEY, JSON.stringify(rawSettings));
        localStorage.setItem(Store.STATS_KEY, JSON.stringify(rawStats));
        ['settings', 'mode', 'micChoice', 'stats', 'lastSuccessDay', 'hist'].forEach((k) => localStorage.removeItem('shhh_' + k));
      } catch (e) { /* ignore */ }
    }
  }
  settings = Store.sanitizeSettings(rawSettings);
  stats = Store.sanitizeStats(rawStats, new Date());
}

function saveSettings() {
  settings = Store.sanitizeSettings(settings);
  try { localStorage.setItem(Store.SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
}

function saveStats() {
  stats = Store.sanitizeStats(stats, new Date());
  try { localStorage.setItem(Store.STATS_KEY, JSON.stringify(stats)); } catch (e) { /* ignore */ }
}

/* ------------------------------------------------------------------ silence */

function setNoiseState(result) {
  lastNoise = result;
  app.dataset.state = result.state;
  app.dataset.veil = result.overlay ? 'on' : (result.mode === 'fade' && result.veil > 0.4 ? 'on' : 'off');
  app.dataset.mode = result.mode;
  const stage = $('#readerStage');
  const veil = $('#noiseVeil');
  const fill = $('#veilMeterFill');
  const norm = Silence.dbToNorm(lastLevelDb);
  if (fill) fill.style.width = (norm * 100).toFixed(1) + '%';
  $('#veilDb').textContent = (lastLevelDb <= -59.9 ? '-∞' : lastLevelDb.toFixed(1)) + ' dB';
  if (result.mode === 'fade') {
    if (stage) {
      stage.style.opacity = String(Math.max(0.14, 0.14 + result.opacity * 0.86));
      stage.style.filter = result.opacity < 0.985 ? 'blur(' + ((1 - result.opacity) * 4.5).toFixed(2) + 'px)' : 'none';
    }
    if (veil) {
      veil.classList.remove('is-message');
      veil.style.opacity = String(Math.min(0.82, result.veil * 0.78));
      veil.style.setProperty('--veil-blur', (result.veil * 13).toFixed(1) + 'px');
      veil.style.pointerEvents = 'none';
    }
  } else {
    if (stage) { stage.style.opacity = '1'; stage.style.filter = 'none'; }
    if (veil) {
      veil.classList.toggle('is-message', result.overlay);
      veil.style.opacity = result.overlay ? '1' : '0';
      veil.style.setProperty('--veil-blur', result.overlay ? '15px' : '0px');
      veil.style.pointerEvents = result.overlay ? 'auto' : 'none';
    }
  }
  // Dock state
  const stateText = t('sound.' + result.state);
  $('#dockState').textContent = stateText;
  $('#dockDb').textContent = (lastLevelDb <= -59.9 ? '-∞' : lastLevelDb.toFixed(1)) + ' dB';
  const meter = $('#dockMeterFill');
  if (meter) meter.style.width = (norm * 100).toFixed(1) + '%';
  const meterWrap = $('.sh-meter');
  if (meterWrap) meterWrap.setAttribute('aria-valuenow', String(Math.round(norm * 100)));
}

function processLevel(db, now) {
  if (!Number.isFinite(db)) return;
  const perf = now === undefined ? performance.now() : now;
  lastLevelDb = Math.max(-60, Math.min(0, db));
  const result = engine.update(lastLevelDb, perf);
  setNoiseState(result);
  const dt = lastLevelAt ? Math.min(0.35, (perf - lastLevelAt) / 1000) : 0;
  lastLevelAt = perf;
  if (calibration.active) {
    calibration.levels.push(lastLevelDb);
  }
  const quietNow = result.state === 'quiet' && !result.overlay && (result.mode !== 'fade' || result.opacity >= 0.6);
  if (micActive && quietNow && !focus.running) {
    quietAccumulator += dt;
    if (quietAccumulator >= 1) {
      const whole = Math.floor(quietAccumulator);
      quietAccumulator -= whole;
      stats = Store.addQuiet(stats, whole, new Date());
      saveStats();
      updateStatsUI();
    }
  }
}

function updateMicUI() {
  const stateKey = micActive ? 'mic.active' : (settings.micChoice === 'denied' ? 'mic.denied' : 'mic.off');
  const label = t(stateKey);
  $('#micStatus').textContent = label;
  const dot = $('#micDot');
  dot.className = 'sh-dot ' + (micActive ? 'is-on' : 'is-off');
  $('#sheetMicState').textContent = label;
  const btn = $('#enableMicBtn');
  if (btn) {
    btn.disabled = micActive;
    btn.querySelector('span').textContent = t(micActive ? 'mic.active' : 'mic.enable');
  }
  const orb = $('#dockOrb');
  orb.setAttribute('aria-pressed', String(micActive));
  orb.title = label;
  const calibrateBtn = $('#calibrateBtn');
  if (calibrateBtn && !calibration.active) calibrateBtn.textContent = t('settings.calibrate');
}

async function startMic({ silent } = {}) {
  if (micActive || micBusy) return micActive;
  micBusy = true;
  const ok = await monitor.start();
  micBusy = false;
  if (ok) {
    micActive = true;
    settings.micChoice = 'granted';
    saveSettings();
    closeOnboard();
    updateMicUI();
    if (!silent) { toast(t('toast.micOn')); playCue('chime'); }
  } else {
    micActive = false;
    settings.micChoice = 'denied';
    saveSettings();
    closeOnboard();
    updateMicUI();
    if (!silent) toast(t('toast.micDenied'));
  }
  return ok;
}

function openOnboard() { $('#onboard').hidden = false; }
function closeOnboard() { $('#onboard').hidden = true; }

/* ---------------------------------------------------------------- settings */

function syncModeUi() {
  app.dataset.mode = settings.mode;
  $('#dockModeLabel').textContent = t(settings.mode === 'threshold' ? 'sound.threshold' : 'sound.fade');
  $$('[data-set-mode]').forEach((b) => b.classList.toggle('is-on', b.dataset.setMode === settings.mode));
  $('#fadeGroup').hidden = settings.mode !== 'fade';
}

function updateSettingsUI() {
  $('#thresholdRange').value = String(settings.threshold);
  $('#thresholdVal').textContent = String(settings.threshold);
  $('#floorRange').value = String(settings.floor);
  $('#floorVal').textContent = String(settings.floor);
  $('#ceilingRange').value = String(settings.ceiling);
  $('#ceilingVal').textContent = String(settings.ceiling);
  $('#graceRange').value = String(settings.gracePeriod);
  $('#graceVal').textContent = Number(settings.gracePeriod).toFixed(1);
  $('#hystRange').value = String(settings.hysteresis);
  $('#hystVal').textContent = String(settings.hysteresis);
  const soundBtn = $('#soundToggle');
  soundBtn.setAttribute('aria-pressed', String(settings.sound));
  soundBtn.querySelector('span').textContent = t(settings.sound ? 'settings.on' : 'settings.off');
  syncModeUi();
  updateMicUI();
}

function openSheet() {
  lastFocusedBeforeSheet = document.activeElement;
  $('#scrim').hidden = false;
  $('#settingsSheet').hidden = false;
  updateSettingsUI();
  setTimeout(() => { const close = $('#settingsClose'); if (close) close.focus(); }, 30);
}

function closeSheet() {
  $('#scrim').hidden = true;
  $('#settingsSheet').hidden = true;
  if (lastFocusedBeforeSheet && document.contains(lastFocusedBeforeSheet)) {
    try { lastFocusedBeforeSheet.focus(); } catch (e) { /* ignore */ }
  }
  lastFocusedBeforeSheet = null;
}

function applySettingsChange() {
  saveSettings();
  engine.configure(settings);
  syncModeUi();
  if (micActive) {
    lastNoise = engine.update(lastLevelDb, performance.now());
    setNoiseState(lastNoise);
  } else {
    app.dataset.mode = settings.mode;
    if (settings.mode === 'threshold') {
      setNoiseState({ mode: 'threshold', overlay: false, opacity: 1, veil: 0, state: 'quiet', graceRemaining: 0 });
    } else {
      setNoiseState({ mode: 'fade', overlay: false, opacity: 1, veil: 0, state: 'quiet', graceRemaining: 0 });
    }
  }
}

function startCalibration() {
  if (calibration.active) return;
  const begin = () => {
    calibration = { active: true, levels: [], endAt: performance.now() + 5000, timer: 0 };
    const btn = $('#calibrateBtn');
    btn.disabled = true;
    calibration.timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((calibration.endAt - performance.now()) / 1000));
      btn.textContent = t('settings.calibrating', { n: left });
      if (performance.now() >= calibration.endAt) finishCalibration();
    }, 200);
    $('#calibrateHint').textContent = t('settings.calibrating', { n: 5 });
  };
  if (!micActive) startMic({ silent: true }).then((ok) => { if (ok) begin(); });
  else begin();
}

function finishCalibration() {
  if (!calibration.active) return;
  clearInterval(calibration.timer);
  const suggested = Silence.calibrate(calibration.levels, 8);
  calibration = { active: false, levels: [], endAt: 0, timer: 0 };
  settings.threshold = suggested;
  const btn = $('#calibrateBtn');
  btn.disabled = false;
  btn.textContent = t('settings.calibrate');
  applySettingsChange();
  updateSettingsUI();
  $('#calibrateHint').textContent = t('settings.calibrated', { n: suggested });
  playCue('chime');
  toast(t('settings.calibrated', { n: suggested }));
}

/* ------------------------------------------------------------------- stats */

function updateStatsUI() {
  stats = Store.sanitizeStats(stats, new Date());
  $('#statToday').textContent = Store.formatCompact(stats.today);
  $('#statTotal').textContent = Store.formatCompact(stats.total);
  $('#statStreak').textContent = String(stats.streak);
  $('#statBest').textContent = t('stats.bestStreak', { n: stats.bestStreak });
  $('#statPages').textContent = String(stats.pages);
  $('#statFocus').textContent = String(stats.focusMinutes);
  const prog = Store.goalProgress(stats, new Date());
  $('#goalPct').textContent = Math.round(prog * 100) + '%';
  $('#goalText').textContent = t('stats.goalText', { n: Math.round(stats.today) });
  const ring = $('#goalRing');
  const circumference = 2 * Math.PI * 32;
  ring.style.strokeDasharray = circumference.toFixed(2);
  ring.style.strokeDashoffset = (circumference * (1 - prog)).toFixed(2);
  const strip = $('#weekStrip');
  strip.innerHTML = '';
  const series = Store.weekSeries(stats, new Date());
  const maxVal = Math.max(Store.GOAL_SECONDS, ...series.map((d) => d.seconds));
  series.forEach((day, i) => {
    const col = document.createElement('div');
    col.className = 'sh-week__day' + (day.goal ? ' is-goal' : '') + (i === 6 ? ' is-today' : '');
    const barwrap = document.createElement('div');
    barwrap.className = 'sh-week__barwrap';
    const bar = document.createElement('div');
    bar.className = 'sh-week__bar';
    const ratio = Math.max(0.06, Math.min(1, day.seconds / maxVal));
    bar.style.height = Math.round(ratio * 100) + '%';
    barwrap.appendChild(bar);
    const label = document.createElement('span');
    label.className = 'sh-week__label';
    label.textContent = t('weekday.' + day.weekday);
    const val = document.createElement('span');
    val.className = 'sh-week__val';
    val.textContent = Store.formatCompact(day.seconds);
    col.append(barwrap, label, val);
    strip.appendChild(col);
  });
  strip.setAttribute('aria-label', series.map((d) => t('weekday.' + d.weekday) + ': ' + d.seconds + ' s').join(', '));
}

function updateFocusUI() {
  const seconds = Math.max(0, Math.ceil(focus.remaining));
  $('#focusTime').textContent = Store.formatClock(seconds);
  const label = $('#focusToggleLabel');
  label.textContent = t(focus.running ? 'focus.pause' : 'focus.start');
  $('#focusToggle').querySelector('use').setAttribute('href', focus.running ? '#i-pause' : '#i-play');
  $('#focusState').textContent = focus.running ? t('focus.pause') : '';
  $$('[data-focus]').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.focus) === focus.minutes));
}

function tickFocus() {
  if (!focus.running) return;
  const now = performance.now();
  const dt = Math.min(1.5, (now - focus.lastPerf) / 1000);
  focus.lastPerf = now;
  focus.remaining -= dt;
  if (focus.remaining <= 0) {
    focus.remaining = 0;
    focus.running = false;
    updateFocusUI();
    stats = Store.addFocus(stats, focus.minutes, new Date());
    saveStats();
    updateStatsUI();
    playCue('done');
    toast(t('toast.focusDone', { n: focus.minutes }));
    return;
  }
  updateFocusUI();
}

function toggleFocus() {
  if (focus.running) {
    focus.running = false;
  } else {
    if (focus.remaining <= 0) focus.remaining = focus.minutes * 60;
    focus.running = true;
    focus.lastPerf = performance.now();
  }
  playCue('click');
  updateFocusUI();
}

function setFocusMinutes(min) {
  focus.minutes = min;
  focus.remaining = min * 60;
  focus.running = false;
  updateFocusUI();
  playCue('click');
}

async function resetStats() {
  const ok = await confirmDialog({
    title: t('stats.resetTitle'),
    message: t('stats.resetMessage'),
    confirmText: t('stats.confirmReset'),
    cancelText: t('close')
  });
  if (!ok) return;
  stats = Store.resetStats(new Date());
  saveStats();
  updateStatsUI();
  toast(t('toast.quietReset'));
}

/* ------------------------------------------------------------------ library */

function fileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

function initials(name) {
  const clean = String(name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  return (words[0][0] + (words[1] ? words[1][0] : (words[0][1] || ''))).toUpperCase();
}

const COVERS = [['#3b7bff', '#8a5cff'], ['#0ea5a0', '#22d3a7'], ['#7a4dff', '#e06cb0'], ['#ff8a5c', '#ffcf6b'], ['#2463eb', '#50d7ff'], ['#b44dff', '#6b7bff']];

function renderShelf() {
  const shelf = $('#shelf');
  const empty = $('#shelfEmpty');
  shelf.innerHTML = '';
  $('#shelfCount').textContent = String(books.length);
  empty.hidden = books.length > 0;
  books.forEach((book, index) => {
    const card = document.createElement('article');
    card.className = 'sh-book';
    card.setAttribute('role', 'listitem');
    const cover = document.createElement('div');
    cover.className = 'sh-book__cover';
    const pair = COVERS[(book.name.length + index) % COVERS.length];
    cover.style.setProperty('--cover-a', pair[0]);
    cover.style.setProperty('--cover-b', pair[1]);
    const fmt = document.createElement('span');
    fmt.className = 'sh-book__fmt';
    fmt.textContent = book.format;
    const init = document.createElement('span');
    init.className = 'sh-book__initials';
    init.textContent = initials(book.name);
    cover.append(fmt, init);
    const body = document.createElement('div');
    body.className = 'sh-book__body';
    const name = document.createElement('div');
    name.className = 'sh-book__name';
    name.textContent = book.name;
    name.title = book.name;
    const meta = document.createElement('div');
    meta.className = 'sh-book__meta';
    meta.textContent = fileSize(book.size) + ' · ' + t('shelf.progress', { n: Math.round((book.progress || 0) * 100) });
    const bar = document.createElement('div');
    bar.className = 'sh-book__bar';
    const fill = document.createElement('span');
    fill.style.width = Math.round((book.progress || 0) * 100) + '%';
    bar.appendChild(fill);
    body.append(name, meta, bar);
    const actions = document.createElement('div');
    actions.className = 'sh-book__actions';
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'sh-iconbtn';
    openBtn.setAttribute('aria-label', t('shelf.open') + ' ' + book.name);
    openBtn.title = t('shelf.open');
    openBtn.innerHTML = '<svg class="sh-ico" aria-hidden="true"><use href="#i-right"/></svg>';
    openBtn.addEventListener('click', () => openFromShelf(book.id));
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'sh-iconbtn';
    delBtn.setAttribute('aria-label', t('shelf.remove') + ' ' + book.name);
    delBtn.title = t('shelf.remove');
    delBtn.innerHTML = '<svg class="sh-ico" aria-hidden="true"><use href="#i-trash"/></svg>';
    delBtn.addEventListener('click', () => removeBook(book));
    actions.append(openBtn, delBtn);
    card.append(cover, body, actions);
    shelf.appendChild(card);
  });
}

async function handleFile(file) {
  if (!file) return;
  const fmt = bookFormat(file.name, file.type);
  if (!fmt) { toast(t('format.unsupported')); return; }
  if (file.size > MAX_BOOK_BYTES) { toast(t('format.tooBig')); return; }
  let meta;
  if (libraryAvailable) {
    try {
      meta = await library.add(file);
      books = [meta, ...books.filter((b) => b.id !== meta.id)];
      renderShelf();
      playCue('click');
      toast(t('toast.bookAdded'));
    } catch (err) {
      if (err && err.code === 'too-big') { toast(t('format.tooBig')); return; }
      if (err && err.code === 'unsupported') { toast(t('format.unsupported')); return; }
      libraryAvailable = false;
      toast(t('toast.bookError'));
    }
  }
  if (!meta) {
    meta = { id: 'tmp-' + Date.now(), name: file.name, format: fmt, size: file.size, progress: 0, page: 1, total: 0, cfi: null, transient: true };
  }
  await openBook(meta, file);
}

async function openFromShelf(id) {
  if (!libraryAvailable) return;
  try {
    const row = await library.get(id);
    if (!row) return;
    const { blob, ...meta } = row;
    await library.update(id, { openedAt: Date.now() });
    meta.openedAt = Date.now();
    books = books.map((b) => b.id === id ? meta : b).sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
    renderShelf();
    await openBook(meta, blob);
  } catch (err) {
    toast(t('format.readError'));
  }
}

async function removeBook(book) {
  const ok = await confirmDialog({
    title: t('shelf.removeTitle'),
    message: t('shelf.removeMessage', { name: book.name }),
    confirmText: t('shelf.remove'),
    cancelText: t('close')
  });
  if (!ok) return;
  try {
    if (libraryAvailable) await library.remove(book.id);
    books = books.filter((b) => b.id !== book.id);
    if (activeBook && activeBook.id === book.id) {
      activeBook = null;
      lastProgressInfo = null;
      reader.close();
      updateReaderDisplay(null);
      if (activeView === 'reader') switchView('library');
    }
    renderShelf();
    toast(t('toast.bookRemoved'));
  } catch (err) {
    toast(t('toast.bookError'));
  }
}

async function openBook(meta, blob) {
  try {
    activeBook = { ...meta };
    lastProgressInfo = null;
    updateReaderDisplay(null);
    $('#readerTitle').textContent = activeBook.name;
    $('#readerTitle').title = activeBook.name;
    switchView('reader');
    reader.setFontScale(fontScale);
    await reader.open(activeBook, blob);
    updateReaderDisplay(lastProgressInfo);
  } catch (err) {
    console.warn('SHHH reader error', err);
    reader.close();
    activeBook = null;
    updateReaderDisplay(null);
    switchView('library');
    toast(t('format.readError'));
  }
}

function handleReaderProgress(info) {
  lastProgressInfo = info;
  updateReaderDisplay(info);
  if (info.turned) {
    stats = Store.addPage(stats, new Date(), 1);
    saveStats();
    updateStatsUI();
    playCue('click');
  }
  if (activeBook) {
    activeBook.progress = Number(info.fraction) || 0;
    if (info.kind === 'pdf') {
      activeBook.page = info.page || 1;
      activeBook.total = info.total || 0;
    } else if (info.kind === 'epub') {
      if (info.cfi) activeBook.cfi = info.cfi;
    }
    scheduleBookSave();
  }
}

function updateReaderDisplay(info) {
  const bar = $('#readerProgress');
  const pageEl = $('#readerPage');
  if (!info || !reader || !reader.hasBook()) {
    bar.style.width = '0%';
    pageEl.textContent = '';
    return;
  }
  const pct = Math.max(0, Math.min(100, Math.round((Number(info.fraction) || 0) * 100)));
  bar.style.width = pct + '%';
  if (info.label === 'scroll') pageEl.textContent = t('reader.scroll', { n: pct });
  else if (info.label === 'percent') pageEl.textContent = pct + '%';
  else if (info.total) pageEl.textContent = t('reader.page', { p: info.page || 1, t: info.total });
  else pageEl.textContent = pct + '%';
}

function scheduleBookSave() {
  if (!activeBook || activeBook.transient || !libraryAvailable) return;
  clearTimeout(pendingBookSave);
  const snapshot = { id: activeBook.id, progress: activeBook.progress || 0, page: activeBook.page, total: activeBook.total, cfi: activeBook.cfi || null };
  pendingBookSave = setTimeout(async () => {
    try {
      await library.update(snapshot.id, { progress: snapshot.progress, page: snapshot.page, total: snapshot.total, cfi: snapshot.cfi });
      books = books.map((b) => b.id === snapshot.id ? { ...b, ...snapshot } : b);
    } catch (e) { /* storage error is non fatal */ }
  }, 350);
}

async function flushBookSave() {
  clearTimeout(pendingBookSave);
  if (!activeBook || activeBook.transient || !libraryAvailable) return;
  const state = reader && reader.hasBook() ? reader.state() : {};
  try {
    await library.update(activeBook.id, {
      progress: state.progress !== undefined ? state.progress : (activeBook.progress || 0),
      page: state.page !== undefined ? state.page : activeBook.page,
      total: state.total !== undefined ? state.total : activeBook.total,
      cfi: state.cfi !== undefined ? state.cfi : activeBook.cfi
    });
  } catch (e) { /* ignore */ }
}

function closeBook() {
  flushBookSave();
  activeBook = null;
  lastProgressInfo = null;
  reader.close();
  updateReaderDisplay(null);
  if (focusMode) toggleFocusMode(false);
  switchView('library');
  renderShelf();
}

/* ------------------------------------------------------------------- views */

function switchView(name) {
  if (!['library', 'reader', 'web', 'stats'].includes(name)) return;
  if (activeView === 'reader' && name !== 'reader') flushBookSave();
  activeView = name;
  app.dataset.view = name;
  $$('.sh-tab').forEach((tab) => {
    const on = tab.dataset.view === name;
    tab.classList.toggle('is-active', on);
    tab.setAttribute('aria-selected', String(on));
  });
  $$('.sh-view').forEach((view) => { view.hidden = view.id !== 'view-' + name; });
  if (name === 'reader') {
    if (!reader.hasBook()) $('#reader-empty').hidden = false;
    setTimeout(() => { if (activeBook) reader.resize(); }, 30);
  }
  if (name === 'stats') updateStatsUI();
  if (name !== 'reader' && focusMode) toggleFocusMode(false);
  playCue('click');
}

function toggleFocusMode(force) {
  focusMode = typeof force === 'boolean' ? force : !focusMode;
  app.classList.toggle('is-focus', focusMode);
  const btn = $('#focusBtn');
  btn.setAttribute('aria-pressed', String(focusMode));
  if (activeView === 'reader') setTimeout(() => { if (activeBook) reader.resize(); }, 40);
}

/* --------------------------------------------------------------------- web */

function openExternal(url) {
  const a = $('#webOpenExternal');
  a.href = url;
}

function navigateWeb(raw) {
  let url = String(raw || '').trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  let parsed;
  try { parsed = new URL(url); } catch (e) { return; }
  if (!/^https?:$/.test(parsed.protocol)) return;
  $('#urlInput').value = parsed.href;
  openExternal(parsed.href);
  $('#webBlocked').hidden = true;
  const frame = $('#webFrame');
  try { frame.src = parsed.href; } catch (e) { $('#webBlocked').hidden = false; return; }
  clearTimeout(webCheckTimer);
  webCheckTimer = setTimeout(() => {
    try {
      const doc = frame.contentDocument;
      if (doc && (!doc.body || !doc.body.innerHTML.trim())) $('#webBlocked').hidden = false;
    } catch (e) { /* cross-origin frame loaded (or blocked by browser) */ }
  }, 1800);
  playCue('click');
}

/* ------------------------------------------------------------------ events */

function bindEvents() {
  // Glass pointer sheen
  document.addEventListener('pointermove', (e) => {
    const glass = e.target && e.target.closest ? e.target.closest('.glass') : null;
    if (!glass) return;
    const rect = glass.getBoundingClientRect();
    glass.style.setProperty('--mx', (((e.clientX - rect.left) / Math.max(1, rect.width)) * 100).toFixed(0) + '%');
    glass.style.setProperty('--my', (((e.clientY - rect.top) / Math.max(1, rect.height)) * 100).toFixed(0) + '%');
  }, { passive: true });

  $$('.sh-tab').forEach((tab) => tab.addEventListener('click', () => switchView(tab.dataset.view)));

  // Library upload
  const dropzone = $('#dropzone');
  const input = $('#fileInput');
  $('#browseBtn').addEventListener('click', (e) => { e.stopPropagation(); input.click(); });
  dropzone.addEventListener('click', () => input.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  });
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (file) await handleFile(file);
  });
  ['dragenter', 'dragover'].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('is-drag'); }));
  ['dragleave', 'drop'].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('is-drag'); }));
  dropzone.addEventListener('drop', async (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) await handleFile(file);
  });

  // Reader
  $('#readerBack').addEventListener('click', closeBook);
  $('#prevPage').addEventListener('click', () => reader.prev());
  $('#nextPage').addEventListener('click', () => reader.next());
  $('#fontSmaller').addEventListener('click', () => { fontScale = Math.max(0.8, fontScale - 0.1); reader.setFontScale(fontScale); playCue('click'); });
  $('#fontLarger').addEventListener('click', () => { fontScale = Math.min(1.6, fontScale + 0.1); reader.setFontScale(fontScale); playCue('click'); });
  $('#focusBtn').addEventListener('click', () => toggleFocusMode());

  // Web
  $('#webForm').addEventListener('submit', (e) => { e.preventDefault(); navigateWeb($('#urlInput').value); });
  $$('.sh-web__quick [data-url]').forEach((btn) => btn.addEventListener('click', () => navigateWeb(btn.dataset.url)));

  // Dock + settings
  $('#dockModeBtn').addEventListener('click', () => {
    settings.mode = settings.mode === 'threshold' ? 'fade' : 'threshold';
    applySettingsChange();
    updateSettingsUI();
    playCue('click');
  });
  $('#dockOrb').addEventListener('click', () => { if (!micActive) startMic(); else openSheet(); });
  $('#settingsBtn').addEventListener('click', openSheet);
  $('#settingsClose').addEventListener('click', closeSheet);
  $('#scrim').addEventListener('click', closeSheet);
  $$('[data-set-mode]').forEach((btn) => btn.addEventListener('click', () => {
    settings.mode = btn.dataset.setMode;
    applySettingsChange();
    updateSettingsUI();
    playCue('click');
  }));
  const rangeBind = (id, key, parse, after) => {
    $(id).addEventListener('input', (e) => {
      settings[key] = parse(e.target.value);
      if (after) after();
      applySettingsChange();
    });
  };
  rangeBind('#thresholdRange', 'threshold', (v) => Math.round(Number(v)));
  rangeBind('#floorRange', 'floor', (v) => Math.round(Number(v)));
  rangeBind('#ceilingRange', 'ceiling', (v) => Math.round(Number(v)));
  rangeBind('#graceRange', 'gracePeriod', (v) => Math.round(Number(v) * 10) / 10);
  rangeBind('#hystRange', 'hysteresis', (v) => Math.round(Number(v)));
  $('#thresholdRange').addEventListener('input', () => { $('#thresholdVal').textContent = String(settings.threshold); });
  $('#floorRange').addEventListener('input', () => { $('#floorVal').textContent = String(settings.floor); });
  $('#ceilingRange').addEventListener('input', () => { $('#ceilingVal').textContent = String(settings.ceiling); });
  $('#graceRange').addEventListener('input', () => { $('#graceVal').textContent = Number(settings.gracePeriod).toFixed(1); });
  $('#hystRange').addEventListener('input', () => { $('#hystVal').textContent = String(settings.hysteresis); });
  $('#soundToggle').addEventListener('click', () => {
    settings.sound = !settings.sound;
    saveSettings();
    updateSettingsUI();
    if (settings.sound) playCue('click');
  });
  $('#enableMicBtn').addEventListener('click', () => startMic());
  $('#calibrateBtn').addEventListener('click', startCalibration);

  // Onboarding
  $('#onboardEnable').addEventListener('click', () => startMic());
  $('#onboardSkip').addEventListener('click', () => {
    settings.micChoice = 'skipped';
    saveSettings();
    closeOnboard();
    updateMicUI();
  });

  // Stats + focus
  $('#resetStatsBtn').addEventListener('click', resetStats);
  $$('[data-focus]').forEach((btn) => btn.addEventListener('click', () => setFocusMinutes(Number(btn.dataset.focus) || 25)));
  $('#focusToggle').addEventListener('click', toggleFocus);
  $('#focusReset').addEventListener('click', () => {
    focus.running = false;
    focus.remaining = focus.minutes * 60;
    playCue('click');
    updateFocusUI();
  });

  window.addEventListener('project:langchange', (e) => {
    const next = e && e.detail && e.detail.lang;
    if (next && next !== getLang()) setLang(next);
  });
  onLanguageChange(() => {
    applyStatic(document);
    renderShelf();
    updateStatsUI();
    updateSettingsUI();
    updateFocusUI();
    updateReaderDisplay(lastProgressInfo);
    if (activeBook) { $('#readerTitle').textContent = activeBook.name; }
    setNoiseState(lastNoise);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('#settingsSheet').hidden) { closeSheet(); return; }
      if (!$('#onboard').hidden) { settings.micChoice = 'skipped'; saveSettings(); closeOnboard(); updateMicUI(); return; }
      if (focusMode) { toggleFocusMode(false); return; }
    }
    if (activeView === 'reader' && reader && reader.hasBook() && !/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); reader.prev(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); reader.next(); }
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushBookSave();
  });
  window.addEventListener('pagehide', () => { flushBookSave(); saveStats(); });
}

/* -------------------------------------------------------------------- init */

function setFocusTimerLoop() {
  clearInterval(focusTimer);
  focusTimer = setInterval(tickFocus, 250);
}

async function init() {
  initLang();
  applyStatic(document);
  loadState();
  engine = new Silence.SilenceEngine(settings);
  monitor = new AudioMonitor({ onLevel: (db) => processLevel(db) });
  reader = new Reader({ onProgress: handleReaderProgress, onError: (err) => console.warn(err) });
  bindEvents();
  updateSettingsUI();
  updateStatsUI();
  updateFocusUI();
  setFocusTimerLoop();
  setNoiseState({ mode: settings.mode, overlay: false, opacity: 1, veil: 0, state: 'quiet', graceRemaining: 0 });
  updateMicUI();
  renderShelf();
  try {
    await library.open();
    books = await library.list();
    libraryAvailable = true;
  } catch (err) {
    libraryAvailable = false;
    books = [];
  }
  renderShelf();
  if (!settings.micChoice) {
    openOnboard();
  } else if (settings.micChoice === 'granted') {
    startMic({ silent: true });
  }

  window.__SHHH__ = {
    get state() {
      return {
        view: activeView,
        settings: { ...settings },
        stats: { ...stats, history: { ...stats.history } },
        micActive,
        micChoice: settings.micChoice,
        levelDb: lastLevelDb,
        noise: { ...lastNoise },
        focusMode,
        focus: { minutes: focus.minutes, remaining: Math.ceil(focus.remaining), running: focus.running },
        book: activeBook ? { id: activeBook.id, name: activeBook.name, format: activeBook.format, progress: activeBook.progress || 0, page: activeBook.page || 1, cfi: activeBook.cfi || null } : null,
        library: books.map((b) => ({ id: b.id, name: b.name, format: b.format, progress: b.progress || 0 })),
        reading: !!(reader && reader.hasBook()),
        calibrationActive: calibration.active,
        fontScale
      };
    },
    simulateLevel(db) {
      if (db === null || db === undefined) {
        clearInterval(simTimer);
        simTimer = 0;
        simLevel = null;
        simActive = false;
        updateMicUI();
        return;
      }
      simActive = true;
      simLevel = Number(db);
      micActive = true;
      updateMicUI();
      if (!simTimer) {
        lastLevelAt = 0;
        processLevel(simLevel, performance.now());
        simTimer = setInterval(() => { if (simActive) processLevel(simLevel, performance.now()); }, 100);
      }
    },
    simulateStatus() { return { micActive, levelDb: lastLevelDb, noise: { ...lastNoise }, stats: { today: stats.today, total: stats.total } }; },
    switchView,
    openBookFromShelf: openFromShelf,
    finishCalibrationNow: finishCalibration,
    addPageForTest() { stats = Store.addPage(stats, new Date(), 1); saveStats(); updateStatsUI(); },
    toggleFocus,
    finishFocusNow() {
      if (!focus.running) return false;
      focus.remaining = 0.1;
      return true;
    }
  };
  document.documentElement.dataset.ready = '1';
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
