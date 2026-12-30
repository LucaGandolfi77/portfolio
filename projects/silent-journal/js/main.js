/* Silent Journal 3D — bootstrap, vault session, archive, scene and debug API */
import { PRIVACY_KEY, TABS } from './config.js';
import { detect, initLang, t, applyStatic } from './i18n.js';
import {
  decryptRows, entryCountKey, sanitizeText, sanitizeTitle, statusFor, tabFromKey, validatePassphrase
} from './model.js';
import { Crypto } from './crypto.js';
import { JournalStore, storageAvailable } from './store.js';
import { JournalScene, webglAvailable } from './renderer3d.js';
import { JournalVisual2D } from './visual2d.js';
import { initGlass } from './glass.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);

const store = new JournalStore();
const state = {
  status: 'setup',
  hasMeta: false,
  entries: [],
  entryCount: 0,
  failedCount: 0,
  query: '',
  tab: 'write',
  editingId: null,
  editingTitle: '',
  charCount: 0,
  saveStatusKey: null,
  saveStatusError: false,
  busy: false
};

let saving = false;
let scene3d = null;
let visual2d = null;
let sceneMode = 'loading';
let manualMode = false;
let prefersReduced = false;
let lastTs = 0;
let rafId = 0;
let themeObserver = null;
try {
  prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
} catch (err) {
  prefersReduced = false;
}

function modelState() {
  return { status: state.status, entryCount: state.entryCount, hasMeta: state.hasMeta };
}

function sceneModel() {
  return { status: state.status, entryCount: state.entryCount };
}

function applySceneState() {
  if (scene3d && scene3d.built) scene3d.update(sceneModel());
  if (visual2d) visual2d.update(sceneModel());
}

function pulseScene(strength = 1) {
  if (scene3d && scene3d.built) scene3d.pulse(strength);
  if (visual2d) visual2d.pulse(strength);
}

function renderAll() {
  ui.renderVault(modelState());
  ui.renderWrite({
    status: state.status,
    editingId: state.editingId,
    editingTitle: state.editingTitle,
    charCount: state.charCount,
    saveStatusKey: state.saveStatusKey,
    saveStatusError: state.saveStatusError
  });
  ui.renderArchive({
    status: state.status,
    entries: state.entries,
    entryCount: state.entryCount,
    query: state.query
  });
  applySceneState();
}

function syncStatus() {
  state.hasMeta = Crypto.hasMeta();
  state.status = statusFor(state.hasMeta, Crypto.isUnlocked());
}

async function loadEntries() {
  if (state.status !== 'unlocked') {
    state.entries = [];
    state.failedCount = 0;
    state.entryCount = 0;
    if (state.hasMeta) {
      try {
        const rows = await store.list();
        state.entryCount = Array.isArray(rows) ? rows.length : 0;
      } catch (err) { /* ignore count when locked */ }
    }
    return;
  }
  try {
    const rows = await store.list();
    const safeRows = Array.isArray(rows) ? rows : [];
    const { entries, failed } = await decryptRows(safeRows, (cipher) => Crypto.decrypt(cipher), t('untitled'));
    state.entries = entries;
    state.failedCount = failed.length;
    state.entryCount = safeRows.length;
  } catch (err) {
    state.entries = [];
    state.entryCount = 0;
    state.failedCount = 0;
    ui.toast(t('apiUnavailable'));
  }
}

async function refreshVault() {
  syncStatus();
  await loadEntries();
  if (state.editingId != null && !state.entries.some((e) => e.id === state.editingId)) {
    state.editingId = null;
    state.editingTitle = '';
    state.charCount = 0;
  }
}

/* ------------------------------------------------------------------ editor */

function clearEditorFields() {
  const title = $('entryTitle');
  const text = $('entryText');
  if (title) title.value = '';
  if (text) text.value = '';
  state.charCount = 0;
}

function editorInput() {
  const text = $('entryText');
  state.charCount = text ? text.value.length : 0;
  const count = $('charCount');
  if (count) count.textContent = t('charCount', { n: state.charCount });
}

function clearEditor() {
  if (state.status !== 'unlocked') return;
  state.editingId = null;
  state.editingTitle = '';
  clearEditorFields();
  state.saveStatusKey = 'saveStatusCleared';
  state.saveStatusError = false;
  renderAll();
}

function cancelEdit() {
  clearEditor();
}

function newEntry() {
  if (state.status !== 'unlocked') { focusUnlock(); return; }
  state.editingId = null;
  state.editingTitle = '';
  clearEditorFields();
  state.saveStatusKey = null;
  state.saveStatusError = false;
  setTab('write');
  renderAll();
  const title = $('entryTitle');
  if (title) {
    try { title.focus(); } catch (err) { /* ignore */ }
  }
}

function focusUnlock() {
  const panel = $('authPanel');
  if (panel && !panel.hidden) {
    try { panel.scrollIntoView({ block: 'center' }); } catch (err) { /* ignore */ }
  }
  const pass = $('passInput');
  if (pass) {
    try { pass.focus(); } catch (err) { /* ignore */ }
  }
}

/* ------------------------------------------------------------------ auth */

async function authSubmit() {
  if (state.busy || state.status === 'unlocked') return;
  const mode = state.status === 'setup' ? 'create' : 'unlock';
  const passEl = $('passInput');
  const confirmEl = $('confirmPass');
  const pw = passEl ? passEl.value : '';
  const confirm = confirmEl ? confirmEl.value : '';
  const errKey = validatePassphrase(pw, confirm, mode);
  if (errKey) {
    ui.setAuthError(t(errKey));
    const target = errKey === 'errPassMismatch' ? confirmEl : passEl;
    if (target) target.focus();
    return;
  }
  state.busy = true;
  ui.setAuthBusy(true);
  ui.setAuthError(null);
  try {
    const result = await Crypto.unlock(pw);
    if (passEl) { passEl.value = ''; passEl.type = 'password'; }
    if (confirmEl) confirmEl.value = '';
    syncStatus();
    await loadEntries();
    state.saveStatusKey = null;
    state.saveStatusError = false;
    renderAll();
    pulseScene(1);
    if (state.failedCount > 0) ui.toast(t('decryptWarn', { n: state.failedCount }));
    else ui.toast(t(result === 'created' ? 'vaultCreated' : 'vaultUnlocked'));
  } catch (err) {
    const code = err && err.code;
    const key = code === 'wrong_passphrase' ? 'errWrongPass'
      : code === 'weak_passphrase' ? 'errPassShort'
      : code === 'crypto_unavailable' ? 'errCrypto'
      : 'errGeneric';
    ui.setAuthError(t(key));
    if (passEl) passEl.focus();
  } finally {
    state.busy = false;
    ui.setAuthBusy(false);
  }
}

function lockJournal() {
  if (state.status !== 'unlocked') return false;
  Crypto.lock();
  if (ui.isModalOpen()) ui.closeModal(false);
  state.editingId = null;
  state.editingTitle = '';
  state.entries = [];
  state.failedCount = 0;
  state.query = '';
  state.saveStatusKey = null;
  state.saveStatusError = false;
  clearEditorFields();
  const search = $('searchInput');
  if (search) search.value = '';
  syncStatus();
  renderAll();
  pulseScene(0.6);
  ui.toast(t('vaultLocked'));
  return true;
}

function handleLockButton() {
  if (state.status === 'unlocked') lockJournal();
  else focusUnlock();
}

/* ------------------------------------------------------------------ entries */

async function saveEntry() {
  if (state.status !== 'unlocked') {
    ui.toast(t('saveStatusLocked'));
    focusUnlock();
    return;
  }
  if (saving) return;
  const textEl = $('entryText');
  const titleEl = $('entryTitle');
  const text = sanitizeText(textEl ? textEl.value : '');
  if (!text) {
    state.saveStatusKey = 'saveStatusEmpty';
    state.saveStatusError = true;
    renderAll();
    ui.toast(t('saveStatusEmpty'));
    if (textEl) textEl.focus();
    return;
  }
  const title = sanitizeTitle(titleEl ? titleEl.value : '', t('untitled'));
  const editing = state.editingId;
  saving = true;
  try {
    const encrypted = await Crypto.encrypt(JSON.stringify({ title, text }));
    const saved = new Date().toISOString();
    if (editing != null) await store.put({ id: editing, encrypted, saved });
    else await store.add({ encrypted, saved });
    await loadEntries();
    state.editingId = null;
    state.editingTitle = '';
    clearEditorFields();
    state.saveStatusKey = editing != null ? 'saveStatusUpdated' : 'saveStatusSaved';
    state.saveStatusError = false;
    if (editing != null) state.tab = 'archive';
    renderAll();
    ui.setActiveTab(state.tab);
    pulseScene(0.9);
    ui.toast(t(editing != null ? 'entryUpdated' : 'entrySaved'));
  } catch (err) {
    state.saveStatusKey = 'entrySaveError';
    state.saveStatusError = true;
    renderAll();
    ui.toast(t('entrySaveError'));
  } finally {
    saving = false;
  }
}

function editEntry(id) {
  if (state.status !== 'unlocked') { focusUnlock(); return; }
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;
  state.editingId = entry.id;
  state.editingTitle = entry.title;
  const titleEl = $('entryTitle');
  const textEl = $('entryText');
  if (titleEl) titleEl.value = entry.title;
  if (textEl) textEl.value = entry.text;
  state.charCount = entry.text.length;
  state.saveStatusKey = null;
  state.saveStatusError = false;
  state.tab = 'write';
  renderAll();
  ui.setActiveTab('write');
  const editor = $('editorWrap');
  if (editor) {
    try { editor.scrollIntoView({ block: 'start' }); } catch (err) { /* ignore */ }
  }
  if (titleEl) {
    try { titleEl.focus(); } catch (err) { /* ignore */ }
  }
}

function requestDelete(id) {
  if (state.status !== 'unlocked') { focusUnlock(); return; }
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;
  ui.openDeleteConfirm(entry);
}

async function deleteEntry(id) {
  if (state.status !== 'unlocked') { focusUnlock(); return; }
  try {
    await store.remove(id);
    if (state.editingId === id) {
      state.editingId = null;
      state.editingTitle = '';
      clearEditorFields();
      state.saveStatusKey = null;
      state.saveStatusError = false;
    }
    await loadEntries();
    renderAll();
    pulseScene(0.7);
    ui.toast(t('entryDeleted'));
  } catch (err) {
    ui.toast(t('errGeneric'));
  }
}

function openReader(id) {
  if (state.status !== 'unlocked') { focusUnlock(); return; }
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;
  ui.openReader(entry);
}

function searchEntries(value) {
  state.query = String(value == null ? '' : value);
  if (state.status !== 'unlocked') return;
  ui.renderArchive({
    status: state.status,
    entries: state.entries,
    entryCount: state.entryCount,
    query: state.query
  });
}

function setTab(name) {
  const tab = TABS.includes(name) ? name : 'write';
  state.tab = tab;
  ui.setActiveTab(tab);
  if (tab === 'archive') {
    ui.renderArchive({
      status: state.status,
      entries: state.entries,
      entryCount: state.entryCount,
      query: state.query
    });
  }
}

/* ------------------------------------------------------------------ privacy gate */

function maybeShowPrivacyGate() {
  let seen = false;
  try { seen = localStorage.getItem(PRIVACY_KEY) === '1'; } catch (err) { seen = false; }
  if (!seen) ui.openPrivacyGate();
}

function privacyAccept() {
  try { localStorage.setItem(PRIVACY_KEY, '1'); } catch (err) { /* ignore */ }
  ui.closePrivacyGate();
}

/* ------------------------------------------------------------------ scene */

function setSceneBadge(mode) {
  const badge = $('stageBadge');
  if (!badge) return;
  if (mode === '2d') {
    badge.dataset.i18n = 'fallbackBadge';
    badge.textContent = t('fallbackBadge');
  } else {
    badge.dataset.i18n = 'studioLabel';
    badge.textContent = t('studioLabel');
  }
}

function handleSceneClick(kind) {
  if (kind === 'book' || kind === 'quill') {
    if (state.status === 'unlocked') setTab('write');
    else focusUnlock();
    return;
  }
  if (kind === 'entry') {
    if (state.status === 'unlocked') {
      setTab('archive');
      const archive = $('panel-archive');
      if (archive) {
        try { archive.scrollIntoView({ block: 'nearest' }); } catch (err) { /* ignore */ }
      }
    } else {
      focusUnlock();
    }
    return;
  }
  if (state.status === 'unlocked') setTab('security');
  else focusUnlock();
}

async function initScene() {
  const canvas = $('journalCanvas');
  const loading = $('stageLoading');
  if (webglAvailable()) {
    try {
      scene3d = new JournalScene(canvas, {
        reducedMotion: prefersReduced,
        onNodeClick: (kind) => handleSceneClick(kind)
      });
      const ok = await scene3d.init();
      if (!ok) throw new Error('WebGL renderer unavailable');
      await scene3d.load();
      sceneMode = '3d';
      const app = $('app');
      if (app) app.dataset.scene = '3d';
      if (loading) loading.hidden = true;
      if (canvas) canvas.hidden = false;
      const fallback = $('stageFallback');
      if (fallback) fallback.hidden = true;
      setSceneBadge('3d');
      scene3d.setTheme(document.documentElement.dataset.theme === 'dark');
      applySceneState();
      scene3d.render(0);
      return;
    } catch (err) {
      if (scene3d) {
        try { scene3d.dispose(); } catch (e) { /* ignore */ }
        scene3d = null;
      }
    }
  }
  await activateFallback();
}

async function activateFallback() {
  sceneMode = '2d';
  const app = $('app');
  if (app) app.dataset.scene = '2d';
  const canvas = $('journalCanvas');
  const loading = $('stageLoading');
  const fallback = $('stageFallback');
  if (canvas) canvas.hidden = true;
  if (fallback) fallback.hidden = false;
  if (loading) loading.hidden = false;
  setSceneBadge('2d');
  const img = $('fallbackPreview');
  if (img && img.decode) {
    try { await img.decode(); } catch (err) { /* ignore */ }
  }
  try {
    const c2d = $('visual2d');
    if (c2d) {
      visual2d = new JournalVisual2D(c2d);
      visual2d.init();
      visual2d.setReducedMotion(prefersReduced);
      visual2d.update(sceneModel());
    }
    if (loading) loading.hidden = true;
    applySceneState();
    if (visual2d) visual2d.draw(0);
  } catch (err) {
    if (loading) loading.hidden = true;
  }
}

/* ------------------------------------------------------------------ loop */

function frame(ts) {
  rafId = requestAnimationFrame(frame);
  if (manualMode) return;
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  if (document.hidden) return;
  if (scene3d && scene3d.built) scene3d.render(dt);
  else if (visual2d) visual2d.draw(dt);
}

function tick(dt = 1 / 60, draw = true) {
  const step = Math.min(2, Math.max(0, Number(dt) || 0));
  if (scene3d && scene3d.built) {
    if (draw) scene3d.render(step);
  } else if (visual2d) {
    if (draw) visual2d.draw(step);
  }
}

/* ------------------------------------------------------------------ language & observers */

function refreshLanguage() {
  if (ui.isModalOpen()) ui.closeModal(false);
  ui.setAuthError(null);
  applyStatic(document);
  if (sceneMode === '2d') setSceneBadge('2d');
  else if (sceneMode === '3d') setSceneBadge('3d');
  renderAll();
  ui.setActiveTab(state.tab);
}

function initObservers() {
  try {
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (ev) => {
      prefersReduced = ev.matches;
      if (scene3d) scene3d.setReducedMotion(prefersReduced);
      if (visual2d) visual2d.setReducedMotion(prefersReduced);
    });
  } catch (err) { /* ignore */ }

  if (typeof MutationObserver === 'function') {
    themeObserver = new MutationObserver(() => {
      if (scene3d) scene3d.setTheme(document.documentElement.dataset.theme === 'dark');
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  window.addEventListener('journal:langchange', () => refreshLanguage());
}

/* ------------------------------------------------------------------ debug API */

function setupDebugApi() {
  window.__SILENT__ = {
    state: () => ({
      status: state.status,
      hasMeta: state.hasMeta,
      entryCount: state.entryCount,
      failedCount: state.failedCount,
      entries: state.entries.map((e) => ({ id: e.id, title: e.title, text: e.text, saved: e.saved })),
      query: state.query,
      tab: state.tab,
      editingId: state.editingId,
      charCount: state.charCount,
      busy: state.busy,
      sceneMode,
      manual: manualMode
    }),
    refresh: async () => {
      await refreshVault();
      renderAll();
      return { status: state.status, entryCount: state.entryCount };
    },
    sceneDebug: () => ({
      webgl: webglAvailable(),
      sceneMode,
      reducedMotion: prefersReduced,
      manual: manualMode,
      scene: scene3d ? (scene3d.built ? scene3d.debugInfo() : { kind: 'journal3d', loaded: false }) : null,
      fallback: visual2d ? visual2d.debugInfo() : null
    }),
    anchorScreenPoint: (kind = 'vault', index = 0) => (scene3d && scene3d.built ? scene3d.anchorScreenPoint(kind, index) : null),
    setManual: (value) => {
      manualMode = Boolean(value);
      lastTs = 0;
    },
    tick: (dt = 1 / 60, draw = true) => tick(dt, draw),
    zoomIn: () => { if (scene3d) scene3d.zoomBy(0.86); },
    zoomOut: () => { if (scene3d) scene3d.zoomBy(1.16); },
    resetView: () => { if (scene3d) scene3d.resetView(); },
    setTab: (tab) => setTab(tab),
    openTutorial: () => ui.openTutorial(),
    openPrivacy: () => ui.openPrivacyGate(),
    openReader: (id) => openReader(id),
    lock: () => lockJournal(),
    authInfo: () => ({
      hasMeta: Crypto.hasMeta(),
      unlocked: Crypto.isUnlocked(),
      meta: Crypto.readMeta()
    }),
    constants: { statusFor, entryCountKey, tabFromKey }
  };
}

/* ------------------------------------------------------------------ init */

async function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detect();
  initLang(shellLang);
  applyStatic(document);

  ui.initUI({
    lockBtn: handleLockButton,
    tutorial: () => ui.openTutorial(),
    zoomIn: () => { if (scene3d) scene3d.zoomBy(0.86); },
    zoomOut: () => { if (scene3d) scene3d.zoomBy(1.16); },
    resetView: () => { if (scene3d) scene3d.resetView(); },
    focusUnlock,
    newEntry,
    lock: lockJournal,
    showPrivacy: () => ui.openPrivacyGate(),
    privacyAccept,
    authSubmit,
    save: saveEntry,
    clearEditor,
    cancelEdit,
    editorInput,
    search: searchEntries,
    setTab,
    openReader,
    editEntry,
    requestDelete,
    deleteEntry
  });

  initGlass(document);
  initObservers();
  setupDebugApi();
  await refreshVault();
  renderAll();
  maybeShowPrivacyGate();
  initScene();
  rafId = requestAnimationFrame(frame);
  void rafId;
}

if (!storageAvailable()) {
  document.addEventListener('DOMContentLoaded', () => {
    const app = $('app');
    if (app) app.dataset.scene = 'error';
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
