/* Privacy Audit 3D — bootstrap, audit orchestration, 3D scanner and controls */
import { detect, initLang, t, applyStatic } from './i18n.js';
import { computeSurface, privacyScore, summary as summarize, tokenLevels } from './model.js';
import { Audit } from './audit.js';
import { Actions } from './actions.js';
import { buildReport, downloadReport } from './exporter.js';
import { AuditScene, webglAvailable } from './renderer3d.js';
import { PrivacyVisual2D } from './visual2d.js';
import { initGlass } from './glass.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);

const audit = new Audit();
const actions = new Actions((log) => ui.renderLog(log));
let snapshot = null;
let summary = summarize(null);
let refreshing = false;
let scene3d = null;
let visual2d = null;
let sceneMode = 'loading';
let manualMode = false;
let manualTime = 0;
let currentDt = 0.016;
let prefersReduced = false;
let lastTs = 0;
let rafId = 0;
let refreshTimer = 0;
let themeObserver = null;
try {
  prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
} catch (err) {
  prefersReduced = false;
}

/* ------------------------------------------------------------------ render */

function applySceneState() {
  if (scene3d && scene3d.loaded) scene3d.update(snapshot, summary.score);
  if (visual2d) visual2d.update(snapshot, summary.score);
}

function renderAll() {
  ui.renderAll({ snapshot, summary, log: actions.loadLog() });
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  const btn = $('refreshBtn');
  if (btn) btn.classList.add('is-scanning');
  try {
    snapshot = await audit.snapshot();
    summary = summarize(snapshot);
    renderAll();
    applySceneState();
    if (scene3d && scene3d.loaded) scene3d.scan();
    if (visual2d) visual2d.scan();
  } catch (err) {
    ui.toast(String(err && err.message ? err.message : err));
  } finally {
    refreshing = false;
    if (btn) btn.classList.remove('is-scanning');
  }
}

/* ------------------------------------------------------------------ actions */

function countFor(kind, scope) {
  if (!snapshot) return 0;
  if (kind === 'cookies') {
    return scope === 'all' ? snapshot.cookies.items.length : snapshot.cookies.items.filter((i) => i.prefix === 'app').length;
  }
  if (kind === 'localStorage') {
    return scope === 'all' ? snapshot.localStorage.items.length : snapshot.localStorage.items.filter((i) => i.prefix === 'app').length;
  }
  if (kind === 'indexedDB') {
    return scope === 'all' ? snapshot.indexedDb.dbs.length : snapshot.indexedDb.dbs.filter((d) => d.name === 'PrivacyAuditDB').length;
  }
  return 0;
}

function handleClear(kind, scope) {
  if (!snapshot) return;
  if (countFor(kind, scope) === 0) {
    ui.toast(t('nothingToClear'));
    return;
  }
  ui.openDangerConfirm({
    kind,
    scope,
    onConfirm: () => { performClear(kind, scope); }
  });
}

async function performClear(kind, scope) {
  let entry = null;
  try {
    if (kind === 'cookies') entry = actions.clearCookies(scope, snapshot);
    else if (kind === 'localStorage') entry = actions.clearLocalStorage(scope, snapshot);
    else if (kind === 'indexedDB') entry = await actions.clearIndexedDb(scope, snapshot);
  } catch (err) {
    ui.toast(String(err && err.message ? err.message : err));
    await refresh();
    return;
  }
  if (entry) ui.toast(entry.detail);
  await refresh();
}

function handleExport() {
  if (!snapshot) return;
  const format = $('fmtTxt') && $('fmtTxt').checked ? 'txt' : 'json';
  const includeValues = Boolean($('includeValues') && $('includeValues').checked);
  downloadReport(snapshot, { format, includeValues });
  ui.toast(t('exported'));
  actions.log('export', `${format}, values ${includeValues ? 'included' : 'redacted'}`);
  renderAll();
}

function handleClearLog() {
  actions.clearLog();
  ui.renderLog([]);
  ui.toast(t('logCleared'));
}

function selectCategory(category) {
  ui.selectCategory(category);
}

function zoomIn() {
  if (scene3d) scene3d.zoomBy(0.86);
}

function zoomOut() {
  if (scene3d) scene3d.zoomBy(1.16);
}

function resetView() {
  if (scene3d) scene3d.resetView();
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

async function initScene() {
  const canvas = $('auditCanvas');
  const loading = $('stageLoading');
  if (webglAvailable()) {
    try {
      scene3d = new AuditScene(canvas, {
        reducedMotion: prefersReduced,
        onTokenClick: (category) => selectCategory(category)
      });
      const ok = await scene3d.init();
      if (!ok) throw new Error('WebGL renderer unavailable');
      await scene3d.load();
      sceneMode = '3d';
      const app = $('app');
      if (app) app.dataset.scene = '3d';
      if (loading) loading.hidden = true;
      canvas.hidden = false;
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
  const canvas = $('auditCanvas');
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
      visual2d = new PrivacyVisual2D(c2d);
      visual2d.init();
      visual2d.setReducedMotion(prefersReduced);
      visual2d.update(snapshot, summary.score);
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
  currentDt = dt;
  if (scene3d && scene3d.loaded) scene3d.render(dt);
  else if (visual2d) visual2d.draw(dt);
}

function tick(dt = 1 / 60, draw = true) {
  const step = Math.min(2, Math.max(0, Number(dt) || 0));
  manualTime += step;
  currentDt = step;
  if (scene3d && scene3d.loaded) {
    if (draw) scene3d.render(step);
  } else if (visual2d) {
    if (draw) visual2d.draw(step);
  }
}

/* ------------------------------------------------------------------ language & observers */

function refreshLanguage() {
  if (ui.isModalOpen()) ui.closeModal(false);
  const tab = ui.getActiveTab();
  ui.refreshLanguage({ snapshot, summary, log: actions.loadLog(), tab });
  applyStatic(document);
  applySceneState();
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

  window.addEventListener('privacy:langchange', () => {
    refreshLanguage();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !manualMode) refresh();
  });
}

/* ------------------------------------------------------------------ debug API */

function setupDebugApi() {
  window.__PRIVACY__ = {
    state: () => ({
      snapshot: snapshot ? JSON.parse(JSON.stringify(snapshot)) : null,
      summary: { ...summary },
      log: actions.loadLog(),
      sceneMode,
      manual: manualMode,
      tab: ui.getActiveTab(),
      refreshing
    }),
    refresh: async () => { await refresh(); return { summary: { ...summary } }; },
    sceneDebug: () => ({
      webgl: webglAvailable(),
      sceneMode,
      reducedMotion: prefersReduced,
      manual: manualMode,
      scene: scene3d ? (scene3d.loaded ? scene3d.debugInfo() : { kind: 'audit3d', loaded: false }) : null,
      fallback: visual2d ? visual2d.debugInfo() : null
    }),
    tokenScreenPoint: (category) => (scene3d && scene3d.loaded ? scene3d.tokenScreenPoint(category) : null),
    setManual: (value) => {
      manualMode = Boolean(value);
      if (manualMode) manualTime = 0;
      lastTs = 0;
    },
    tick: (dt = 1 / 60, draw = true) => tick(dt, draw),
    zoomIn,
    zoomOut,
    resetView,
    selectCategory,
    setTab: (tab) => ui.setActiveTab(tab),
    openTutorial: () => ui.openTutorial(),
    openNotifGuide: () => ui.openNotifGuide(),
    handleClear,
    clearLog: handleClearLog,
    exportReport: (options = {}) => buildReport(snapshot, options),
    export: handleExport,
    constants: { computeSurface, privacyScore, tokenLevels }
  };
}

/* ------------------------------------------------------------------ init */

function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detect();
  initLang(shellLang);
  applyStatic(document);

  ui.initUI({
    refresh: () => { refresh(); },
    tutorial: () => ui.openTutorial(),
    notifGuide: () => { actions.notificationGuidance(); ui.openNotifGuide(); },
    clear: (kind, scope) => handleClear(kind, scope),
    clearLog: handleClearLog,
    export: handleExport,
    selectCategory,
    zoomIn,
    zoomOut,
    resetView
  });

  initGlass(document);
  initObservers();
  setupDebugApi();
  renderAll();
  initScene();
  refresh();
  rafId = requestAnimationFrame(frame);
  refreshTimer = setInterval(() => {
    if (manualMode) return;
    if (!document.hidden) refresh();
  }, 10000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
