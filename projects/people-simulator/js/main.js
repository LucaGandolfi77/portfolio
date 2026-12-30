/* People Simulator 3D — bootstrap, scene orchestration and interaction */
import { STATES, ACTIVITIES, EVENTS, SPEEDS } from './config.js';
import { detect, initLang, setLang, getLang, t, applyStatic } from './i18n.js';
import { profile, setSetting, toggleFavorite, saveScenario, setLastState } from './storage.js';
import { Simulator } from './engine.js';
import { hourlySeries } from './model.js';
import { createFallbackMap } from './geo.js';
import { MapScene, webglAvailable } from './renderer3d.js';
import { initGlass } from './glass.js';
import { ui, esc } from './ui.js';

const $ = (id) => document.getElementById(id);
const VALID_STATES = new Set(STATES.map((s) => s[0]));
const VALID_EVENTS = new Set(EVENTS.map((e) => e.id));

const sim = new Simulator();
let selected = VALID_STATES.has(profile.lastState) ? profile.lastState : null;
let scene3d = null;
let fallbackMap = null;
let sceneMode = 'loading';
let manualMode = false;
let rafId = 0;
let lastTs = 0;
let prefersReduced = false;
let themeObserver = null;
try {
  prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
} catch (err) { prefersReduced = false; }

/* ------------------------------------------------------------------ render */

function render() {
  if (!sim.state) return;
  const series = hourlySeries(selected, sim.state.time, sim.event, 24);
  ui.renderSnapshot({
    state: sim.state,
    series,
    selectedName: selected,
    eventId: sim.event,
    running: sim.running,
    speed: sim.speed,
    favorites: profile.favorites
  });
  if (scene3d && scene3d.loaded) {
    scene3d.update({ time: sim.state.time, event: sim.event, selected, status: sim.running ? 'running' : 'paused' });
  }
  if (fallbackMap) {
    fallbackMap.update({ time: sim.state.time, event: sim.event, selected });
  }
}

function renderScene(dt = 0) {
  if (scene3d && scene3d.loaded) scene3d.render(dt);
}

/* ------------------------------------------------------------------ actions */

function selectState(name) {
  const next = name && VALID_STATES.has(name) ? name : null;
  selected = next;
  setLastState(next);
  hideMapTip();
  sim.recompute(selected);
}

function setEvent(id) {
  const next = VALID_EVENTS.has(id) ? id : 'none';
  setSetting({ event: next });
  sim.setEvent(next);
}

function play() {
  sim.toggle();
  render();
}

function speed() {
  const i = SPEEDS.indexOf(sim.speed);
  const next = SPEEDS[(i + 1) % SPEEDS.length];
  sim.setSpeed(next);
  setSetting({ speed: next });
  render();
}

function stepHour() {
  sim.step();
}

function stepDay() {
  sim.stepDay();
}

function jumpHours(index) {
  const n = Math.max(0, Number(index) || 0);
  if (!n) return;
  const d = new Date(sim.time.getTime() + n * 3600000);
  sim.setTime(d);
}

function favorite() {
  if (!selected) {
    ui.toast(t('toastState'));
    return;
  }
  const added = toggleFavorite(selected);
  ui.toast(t(added ? 'favoriteAdded' : 'favoriteRemoved'));
  render();
}

function openCompare() {
  ui.openCompare({ time: sim.state.time, event: sim.event, selectedName: selected });
}

function openScenario() {
  ui.openScenario({
    event: sim.event,
    onApply: (ev) => {
      setEvent(ev);
      saveScenario({ event: ev, state: selected, time: sim.time.toISOString() });
      ui.toast(t('scenarioApplied'));
    }
  });
}

function resetView() {
  if (scene3d) scene3d.resetView();
  if (fallbackMap) fallbackMap.resetView();
  hideMapTip();
}

function zoomIn() {
  if (scene3d) scene3d.zoomBy(0.86);
  else if (fallbackMap) fallbackMap.zoomBy(1.35);
}

function zoomOut() {
  if (scene3d) scene3d.zoomBy(1.16);
  else if (fallbackMap) fallbackMap.zoomBy(1 / 1.35);
}

/* ------------------------------------------------------------------ hover tooltip */

function hideMapTip() {
  const tip = $('mapTip');
  if (tip) tip.hidden = true;
}

function actLabel(id) {
  const a = ACTIVITIES.find((x) => x.id === id);
  if (!a) return id;
  return getLang() === 'it' ? a.it : a.en;
}

function onHover(info, ev) {
  const tip = $('mapTip');
  const wrap = $('stageWrap');
  if (!tip || !wrap) return;
  if (!info || !ev || sceneMode !== '3d') {
    tip.hidden = true;
    return;
  }
  const dom = info.dominant;
  tip.innerHTML = `<b>${esc(info.name)}</b>${dom ? `<span>${esc(actLabel(dom.id))} · ${dom.value}%</span>` : ''}`;
  const rect = wrap.getBoundingClientRect();
  const x = Math.min(rect.width - 170, Math.max(8, ev.clientX - rect.left + 14));
  const y = Math.min(rect.height - 70, Math.max(8, ev.clientY - rect.top + 14));
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
  tip.hidden = false;
}

/* ------------------------------------------------------------------ scenes */

function setSceneBadge(mode) {
  const badge = $('stageBadge');
  const hint = $('mapHint');
  if (mode === '2d') {
    if (badge) {
      badge.dataset.i18n = 'fallbackBadge';
      badge.textContent = t('fallbackBadge');
    }
    if (hint) {
      hint.dataset.i18n = 'mapHint2d';
      hint.textContent = t('mapHint2d');
    }
  } else {
    if (badge) {
      badge.dataset.i18n = 'studioLabel';
      badge.textContent = t('studioLabel');
    }
    if (hint) {
      hint.dataset.i18n = 'mapHint';
      hint.textContent = t('mapHint');
    }
  }
}

async function initScene() {
  const canvas = $('mapCanvas');
  const loading = $('mapLoading');
  if (webglAvailable()) {
    try {
      scene3d = new MapScene(canvas, {
        reducedMotion: prefersReduced,
        onSelect: (name) => selectState(name),
        onHover
      });
      const ok = await scene3d.init();
      if (!ok) throw new Error('WebGL renderer unavailable');
      await scene3d.load();
      sceneMode = '3d';
      const app = $('app');
      if (app) app.dataset.scene = '3d';
      if (loading) loading.hidden = true;
      canvas.hidden = false;
      const fb = $('mapFallback');
      if (fb) fb.hidden = true;
      setSceneBadge('3d');
      const dark = document.documentElement.dataset.theme === 'dark';
      scene3d.setTheme(dark);
      render();
      renderScene(0);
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
  const canvas = $('mapCanvas');
  const loading = $('mapLoading');
  const fb = $('mapFallback');
  const holder = $('mapFallbackSvg');
  if (canvas) canvas.hidden = true;
  if (fb) fb.hidden = false;
  if (loading) loading.hidden = false;
  setSceneBadge('2d');
  try {
    fallbackMap = await createFallbackMap(holder, {
      onSelect: (name) => selectState(name)
    });
    if (loading) loading.hidden = true;
    if (sim.state) render();
  } catch (err) {
    if (loading) loading.hidden = true;
    if (holder) holder.innerHTML = `<p class="ps-error">${esc(err && err.message ? err.message : 'Map unavailable')}</p>`;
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
  sim.update(dt);
  if (scene3d && scene3d.loaded) scene3d.render(dt);
}

function tick(dt = 1 / 60, draw = true) {
  sim.update(Math.max(0, Number(dt) || 0));
  if (draw && scene3d && scene3d.loaded) scene3d.render(Math.max(0, Number(dt) || 0));
}

/* ------------------------------------------------------------------ language & theme */

function refreshLanguage() {
  if (ui.isModalOpen()) ui.closeModal(false);
  ui.rebuildOptions();
  applyStatic(document);
  hideMapTip();
  render();
}

function initObservers() {
  try {
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (ev) => {
      prefersReduced = ev.matches;
      if (scene3d) scene3d.setReducedMotion(prefersReduced);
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
  window.addEventListener('people:langchange', () => {
    refreshLanguage();
  });
}

/* ------------------------------------------------------------------ init */

function setupDebugApi() {
  window.__PEOPLE__ = {
    state: () => ({
      selected,
      time: sim.state ? sim.state.time.toISOString() : null,
      event: sim.event,
      running: sim.running,
      speed: sim.speed,
      dominant: sim.state ? sim.state.dominant : null,
      mix: sim.state ? { ...sim.state.mix } : null,
      metrics: sim.state ? { ...sim.state.metrics } : null,
      population: sim.state ? sim.state.population : null,
      profile: {
        favorites: profile.favorites.slice(),
        lastState: profile.lastState,
        settings: { ...profile.settings }
      },
      sceneMode
    }),
    profile: () => ({ ...profile, favorites: profile.favorites.slice(), scenarios: profile.scenarios.slice(), settings: { ...profile.settings } }),
    selectState,
    setEvent,
    play,
    toggle: play,
    speed,
    stepHour,
    stepDay,
    jumpHours,
    setTime: (iso) => { sim.setTime(new Date(iso)); },
    resetView,
    zoomIn,
    zoomOut,
    openTutorial: () => ui.openTutorial(),
    openCompare,
    openScenario,
    sceneDebug: () => ({
      webgl: webglAvailable(),
      sceneMode,
      selected,
      event: sim.event,
      reducedMotion: prefersReduced,
      scene: scene3d ? (scene3d.loaded ? scene3d.debugInfo() : { kind: 'map3d', loaded: false }) : null,
      fallback: fallbackMap ? fallbackMap.debugInfo() : null
    }),
    stateScreenPoint: (name) => (scene3d && scene3d.loaded ? scene3d.screenPoint(name) : null),
    setManual: (value) => {
      manualMode = Boolean(value);
      lastTs = 0;
    },
    tick,
    renderScene: () => renderScene(0),
    constants: { SPEEDS }
  };
}

function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detect();
  initLang(shellLang);
  applyStatic(document);

  sim.hooks.onChange = () => render();
  ui.initUI({
    tutorial: () => ui.openTutorial(),
    play,
    speed,
    stepHour,
    stepDay,
    resetView,
    zoomIn,
    zoomOut,
    compare: openCompare,
    scenario: openScenario,
    favorite,
    selectState,
    setEvent,
    jumpHours
  });

  sim.speed = SPEEDS.includes(profile.settings.speed) ? profile.settings.speed : 4;
  sim.event = VALID_EVENTS.has(profile.settings.event) ? profile.settings.event : 'none';
  sim.recompute(selected);
  if (!sim.state) render();

  initGlass(document);
  initObservers();
  setupDebugApi();
  initScene();
  rafId = requestAnimationFrame(frame);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
