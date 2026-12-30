/* Soundscape Studio 3D — bootstrap, mixer orchestration, scene and timer */
import { LAYERS, PRESETS, LAYER_IDS, PRESET_IDS, TIMER_DURATIONS } from './config.js';
import { detect, initLang, setLang, getLang, t, applyStatic } from './i18n.js';
import * as storage from './storage.js';
import {
  activeLayerIds, applyPresetToSettings, clampEq, clampMaster, clampPan,
  createTimer, hasActiveLayer, matchPresetId, normalizeSettings, pauseTimer,
  resetTimer, setLayerVolumeInSettings, setTimerMinutes as setTimerMinutesModel,
  snapshotMix, startTimer, synthEnergy, tickTimer, toggleLayerInSettings
} from './model.js';
import { mixer } from './mixer.js';
import { DioramaScene, webglAvailable } from './renderer3d.js';
import { Visual2D } from './visual2d.js';
import { initGlass } from './glass.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);

const timer = createTimer(storage.state.settings.timerMinutes);
let playing = false;
let started = false;
let manualMode = false;
let manualNow = Date.now();
let scene3d = null;
let visual2d = null;
let sceneMode = 'loading';
let visualTime = 0;
let currentLevel = 0.05;
let audioWarned = false;
let prefersReduced = false;
let lastTs = 0;
let lastUiLevelTs = 0;
let rafId = 0;
let timerInterval = 0;
let themeObserver = null;
try {
  prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
} catch (err) {
  prefersReduced = false;
}

/* ------------------------------------------------------------------ state helpers */

function timerNow() {
  return manualMode ? manualNow : Date.now();
}

function computeStatus() {
  const active = activeLayerIds(storage.state.settings.layers);
  if (playing && active.length) return 'playing';
  if (!active.length) return 'stopped';
  return started ? 'paused' : 'ready';
}

function buildUiState() {
  const settings = storage.state.settings;
  const activeIds = activeLayerIds(settings.layers);
  return {
    settings,
    mixes: storage.state.mixes,
    playing,
    status: computeStatus(),
    activeIds,
    timer,
    presetId: matchPresetId(settings)
  };
}

function exportState() {
  const settings = storage.state.settings;
  return {
    selected: null,
    playing,
    started,
    status: computeStatus(),
    activeIds: activeLayerIds(settings.layers),
    presetId: matchPresetId(settings),
    settings: {
      master: settings.master,
      bass: settings.bass,
      treble: settings.treble,
      pan: settings.pan,
      timerMinutes: settings.timerMinutes,
      layers: Object.fromEntries(Object.entries(settings.layers).map(([k, v]) => [k, { ...v }]))
    },
    mixes: storage.state.mixes.map((m) => ({ ...m, layers: Object.fromEntries(Object.entries(m.layers).map(([k, v]) => [k, { ...v }])) })),
    timer: { ...timer },
    sceneMode,
    manual: manualMode,
    level: currentLevel,
    audioWarned
  };
}

/* ------------------------------------------------------------------ render & scene sync */

function render() {
  ui.render(buildUiState());
  syncScene();
}

function syncScene() {
  const settings = storage.state.settings;
  const payload = { layers: settings.layers, playing, pan: settings.pan };
  if (scene3d && scene3d.loaded) scene3d.update(payload);
  if (visual2d) visual2d.update(payload);
  mixer.apply(settings, playing);
}

function applyLevel(dt, draw) {
  const audioLevel = mixer.getLevel();
  const synth = synthEnergy(playing, storage.state.settings.layers, visualTime);
  const level = playing ? Math.max(audioLevel, synth * 0.55) : 0.05;
  currentLevel = level;
  if (scene3d && scene3d.loaded) {
    scene3d.setLevel(level);
    if (draw) scene3d.render(dt);
  } else if (visual2d) {
    visual2d.setLevel(level);
    if (draw) visual2d.draw(dt);
  }
  ui.renderLevel(level);
}

/* ------------------------------------------------------------------ actions */

function startPlayback() {
  if (!hasActiveLayer(storage.state.settings.layers)) {
    ui.toast(t('emptyMixToast'));
    return false;
  }
  playing = true;
  started = true;
  mixer.apply(storage.state.settings, true);
  render();
  mixer.unlock().then((ok) => {
    if (!ok && !audioWarned) {
      audioWarned = true;
      ui.toast(t('audioUnavailable'));
    }
    mixer.apply(storage.state.settings, playing);
  });
  return true;
}

function playHandler() {
  if (playing) {
    playing = false;
    mixer.apply(storage.state.settings, false);
    render();
    return;
  }
  startPlayback();
}

function stopHandler() {
  playing = false;
  mixer.apply(storage.state.settings, false);
  render();
}

function toggleLayerHandler(id) {
  const next = toggleLayerInSettings(storage.state.settings, id);
  storage.setSettings(next);
  if (!activeLayerIds(next.layers).length && playing) {
    playing = false;
    mixer.apply(next, false);
  }
  render();
}

function setLayerVolumeHandler(id, value) {
  const next = setLayerVolumeInSettings(storage.state.settings, id, value);
  storage.setSettings(next);
  render();
}

function applyPresetHandler(id) {
  storage.setSettings(applyPresetToSettings(storage.state.settings, id));
  if (startPlayback()) ui.toast(t('presetApplied'));
}

function applyMixHandler(id) {
  const next = storage.applyMix(id);
  if (!next) return false;
  if (startPlayback()) ui.toast(t('mixApplied'));
  else render();
  return true;
}

function requestSaveMix() {
  if (!hasActiveLayer(storage.state.settings.layers)) {
    ui.toast(t('emptyMixToast'));
    return;
  }
  ui.openSaveMix({
    settings: storage.state.settings,
    onSave: (name) => {
      const result = storage.addMix(name);
      if (!result.ok) {
        ui.toast(t(result.reason === 'limit' ? 'mixLimitToast' : 'nameRequired'));
        return false;
      }
      ui.toast(t('mixSaved'));
      render();
      return true;
    }
  });
}

function deleteMixHandler(id) {
  const mix = storage.getMix(id);
  if (!mix) return;
  ui.openConfirmDelete(mix, () => {
    storage.removeMix(id);
    ui.toast(t('mixDeleted'));
    render();
  });
}

function setMaster(value) {
  storage.updateSettings({ master: clampMaster(value) });
  render();
}

function setBass(value) {
  storage.updateSettings({ bass: clampEq(value) });
  render();
}

function setTreble(value) {
  storage.updateSettings({ treble: clampEq(value) });
  render();
}

function setPan(value) {
  storage.updateSettings({ pan: clampPan(value) });
  render();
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

/* ------------------------------------------------------------------ timer actions */

function timerStartHandler() {
  if (timer.status === 'running') {
    pauseTimer(timer, timerNow());
    render();
    return;
  }
  startTimer(timer, timerNow());
  render();
}

function timerResetHandler() {
  resetTimer(timer);
  render();
}

function setTimerMinutesHandler(minutes) {
  setTimerMinutesModel(timer, minutes);
  storage.updateSettings({ timerMinutes: timer.minutes });
  render();
}

function timerIntervalTick() {
  if (manualMode) return;
  if (timer.status !== 'running') return;
  const res = tickTimer(timer, Date.now());
  if (res.changed) ui.renderTimer(timer);
  if (res.completed) {
    ui.toast(t('timerComplete'));
    mixer.chime();
    ui.renderTimer(timer);
  }
}

function advanceTimer(ms) {
  if (!manualMode) return null;
  manualNow += Math.max(0, Number(ms) || 0);
  const res = tickTimer(timer, manualNow);
  if (res.changed) ui.renderTimer(timer);
  if (res.completed) {
    ui.toast(t('timerComplete'));
    mixer.chime();
    ui.renderTimer(timer);
  }
  return { completed: res.completed, status: timer.status, remainingMs: timer.remainingMs };
}

/* ------------------------------------------------------------------ scene init */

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
  const canvas = $('dioramaCanvas');
  const loading = $('stageLoading');
  if (webglAvailable()) {
    try {
      scene3d = new DioramaScene(canvas, {
        reducedMotion: prefersReduced,
        onZoneClick: (layerId) => toggleLayerHandler(layerId)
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
      render();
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
  const canvas = $('dioramaCanvas');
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
      visual2d = new Visual2D(c2d);
      visual2d.init();
      visual2d.setReducedMotion(prefersReduced);
    }
    if (loading) loading.hidden = true;
    if (visual2d) {
      visual2d.update({ layers: storage.state.settings.layers, playing, pan: storage.state.settings.pan });
      visual2d.setLevel(playing ? 0.3 : 0.08);
      visual2d.draw(0);
    }
    render();
    applyLevel(0, true);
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
  visualTime += dt;
  applyLevel(dt, true);
  if (ts - lastUiLevelTs > 95) {
    lastUiLevelTs = ts;
    ui.renderLevel(currentLevel);
  }
}

function tick(dt = 1 / 60, draw = true) {
  const stepDt = Math.min(2, Math.max(0, Number(dt) || 0));
  visualTime += stepDt;
  applyLevel(stepDt, draw);
}

/* ------------------------------------------------------------------ language & observers */

function refreshLanguage() {
  if (ui.isModalOpen()) ui.closeModal(false);
  ui.refreshLanguage(buildUiState());
  syncScene();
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

  window.addEventListener('project:langchange', (event) => {
    const lang = event && event.detail && event.detail.lang;
    if (lang && lang !== getLang()) {
      setLang(lang);
      return;
    }
    applyStatic(document);
    refreshLanguage();
  });
  window.addEventListener('soundscape:langchange', () => {
    refreshLanguage();
  });
}

/* ------------------------------------------------------------------ debug API */

function setupDebugApi() {
  window.__SOUNDSCAPE__ = {
    state: () => exportState(),
    profile: () => storage.exportSnapshot(),
    toggleLayer: toggleLayerHandler,
    setLayerVolume: setLayerVolumeHandler,
    applyPreset: applyPresetHandler,
    play: playHandler,
    stop: stopHandler,
    setMaster,
    setBass,
    setTreble,
    setPan,
    saveCurrentMix: (name) => {
      const res = storage.addMix(name);
      if (res.ok) render();
      return res;
    },
    removeSavedMix: (id) => {
      const ok = storage.removeMix(id);
      if (ok) render();
      return ok;
    },
    applySavedMix: (id) => applyMixHandler(id),
    requestSaveMix,
    deleteMix: deleteMixHandler,
    openTutorial: () => ui.openTutorial(),
    timerToggle: timerStartHandler,
    timerReset: timerResetHandler,
    setTimerMinutes: setTimerMinutesHandler,
    advance: (ms) => advanceTimer(ms),
    timerState: () => ({ ...timer }),
    zoomIn,
    zoomOut,
    resetView,
    setManual: (value) => {
      manualMode = Boolean(value);
      if (manualMode) manualNow = Date.now();
      lastTs = 0;
      lastUiLevelTs = 0;
    },
    tick: (dt = 1 / 60, draw = true) => tick(dt, draw),
    sceneDebug: () => ({
      webgl: webglAvailable(),
      sceneMode,
      reducedMotion: prefersReduced,
      playing,
      manual: manualMode,
      scene: scene3d ? (scene3d.loaded ? scene3d.debugInfo() : { kind: 'diorama3d', loaded: false }) : null,
      fallback: visual2d ? visual2d.debugInfo() : null
    }),
    zoneScreenPoint: (layerId) => (scene3d && scene3d.loaded ? scene3d.zoneScreenPoint(layerId) : null),
    mixerDebug: () => mixer.debugInfo(),
    constants: { LAYER_IDS, PRESET_IDS, TIMER_DURATIONS }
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
    tutorial: () => ui.openTutorial(),
    play: playHandler,
    stop: stopHandler,
    saveMix: requestSaveMix,
    zoomIn,
    zoomOut,
    resetView,
    toggleLayer: toggleLayerHandler,
    setLayerVolume: setLayerVolumeHandler,
    applyPreset: applyPresetHandler,
    applyMix: applyMixHandler,
    deleteMix: deleteMixHandler,
    setMaster,
    setBass,
    setTreble,
    setPan,
    timerStart: timerStartHandler,
    timerReset: timerResetHandler,
    setTimerMinutes: setTimerMinutesHandler
  });

  mixer.apply(storage.state.settings, false);
  render();
  initGlass(document);
  initObservers();
  setupDebugApi();
  initScene();
  rafId = requestAnimationFrame(frame);
  timerInterval = setInterval(timerIntervalTick, 200);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
