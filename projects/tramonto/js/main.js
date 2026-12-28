/* Sunset Compass — bootstrap, sensors, view router and live solar HUD */

import { DEFAULT_POS } from './config.js';
import { t, getLang, setLang, syncFromStorage, onLanguageChange } from './i18n.js';
import { calcSunAzAlt, getSunTimes, getEventDates, nextEvent, phaseOf } from './sun.js';
import { Compass, formatCoord, normalizeHeading, compassPoint } from './compass.js';
import { CameraAR } from './camera.js';
import * as Tracker from './tracker.js';
import { applyTheme, createStars, renderFallbackCompass, renderAR, setCountdownRing } from './render.js';

const $ = (id) => document.getElementById(id);

const el = {
  home: $('view-home'),
  app: $('view-app'),
  btnStart: $('btn-start'),
  startLabel: $('start-label'),
  homeLang: $('home-lang'),
  btnLang: $('btn-lang'),
  locText: $('loc-text'),
  phaseChip: $('phase-chip'),
  clock: $('clock'),
  countdownBox: $('countdown-box'),
  cdLabel: $('cd-label'),
  cdTime: $('cd-time'),
  cdSub: $('cd-sub'),
  cdRing: $('cd-ring'),
  sunReadout: $('sun-readout'),
  obsCount: $('obs-count'),
  viewCompass: $('view-compass'),
  viewCamera: $('view-camera'),
  viewTracker: $('view-tracker'),
  arVideo: $('ar-video'),
  arSvg: $('ar-svg'),
  arTap: $('ar-tap'),
  arSunInfo: $('ar-sun-info'),
  arObsInfo: $('ar-obs-info'),
  arFallback: $('ar-fallback'),
  trailScroll: $('trail-scroll'),
  timeSlider: $('time-travel'),
  timeLabel: $('time-travel-label'),
  timeReset: $('time-reset'),
  fallbackSvg: $('fallback-svg'),
  demoNote: $('demo-note'),
  demoDismiss: $('demo-dismiss'),
  toast: $('toast'),
  navButtons: [...document.querySelectorAll('.dock-btn')],
  homeSunAlt: $('home-sun-alt'),
  homeSunAz: $('home-sun-az'),
  homeSunset: $('home-sunset'),
  sceneCanvas: $('scene3d')
};

const compass = new Compass();
const camera = new CameraAR();

const state = {
  started: false,
  mode: 'home',
  position: { ...DEFAULT_POS },
  demo: false,
  heading: 0,
  phase: 'golden',
  sceneReady: false,
  sceneFailed: false,
  debugNow: null,
  timeOffsetMin: 0,
  trackerMinute: -1,
  booting: false
};

let scene3d = null;
let dragState = null;
let toastTimer = null;

const now = () => new Date((state.debugNow !== null ? state.debugNow : Date.now()) + state.timeOffsetMin * 60000);
const sunAt = (date = now()) => calcSunAzAlt(state.position.lat, state.position.lon, date);

function formatOffset(minutes) {
  if (!minutes) return t('resetNow');
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const parts = [];
  if (h > 0) parts.push(`${h}${t('hoursShort')}`);
  if (m > 0 || h === 0) parts.push(`${m}${t('minutesShort')}`);
  return `${minutes > 0 ? '+' : '-'}${parts.join(' ')}`;
}

function updateTimeTravelUI() {
  if (!el.timeSlider) return;
  if (Number(el.timeSlider.value) !== state.timeOffsetMin) {
    el.timeSlider.value = String(state.timeOffsetMin);
  }
  const min = Number(el.timeSlider.min || -720);
  const max = Number(el.timeSlider.max || 720);
  const pct = ((state.timeOffsetMin - min) / (max - min)) * 100;
  el.timeSlider.style.setProperty('--fill', `${pct.toFixed(1)}%`);
  if (el.timeLabel) {
    el.timeLabel.textContent = formatOffset(state.timeOffsetMin);
    el.timeLabel.classList.toggle('active', state.timeOffsetMin !== 0);
  }
  if (el.timeReset) el.timeReset.disabled = state.timeOffsetMin === 0;
}

/* ── Theme / scene bridge ──────────────────────────────────────────── */

function syncScene() {
  if (!scene3d) return;
  const date = now();
  const sun = sunAt(date);
  const phase = phaseOf(sun.altitude);
  const payload = {
    sunAz: sun.azimuth,
    sunAlt: sun.altitude,
    phase,
    obstacles: camera.list(),
    homeSpin: state.mode === 'home'
  };
  if (state.mode !== 'home') payload.heading = state.heading;
  scene3d.update(payload);
}

function init3D() {
  if (!el.sceneCanvas) return;
  import('./scene3d.js').then(({ SunsetScene3D }) => {
    scene3d = new SunsetScene3D(el.sceneCanvas);
    el.sceneCanvas.addEventListener('scene-ready', () => {
      state.sceneReady = true;
      state.sceneFailed = false;
      document.documentElement.dataset['3d'] = 'on';
      syncScene();
      refreshAll();
    });
    el.sceneCanvas.addEventListener('scene-error', () => {
      state.sceneFailed = true;
      state.sceneReady = false;
      document.documentElement.dataset['3d'] = 'off';
      refreshCompassView();
    });
    // The loader may have failed before listeners were attached.
    if (scene3d.failed) {
      state.sceneFailed = true;
      state.sceneReady = false;
      document.documentElement.dataset['3d'] = 'off';
    }
  }).catch(() => {
    state.sceneFailed = true;
    state.sceneReady = false;
    document.documentElement.dataset['3d'] = 'off';
  });
}

/* ── i18n ──────────────────────────────────────────────────────────── */

function applyLanguage() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  const nextLabel = lang === 'it' ? 'EN' : 'IT';
  if (el.btnLang) {
    el.btnLang.textContent = nextLabel;
    el.btnLang.setAttribute('aria-label', t('lang'));
  }
  if (el.homeLang) {
    el.homeLang.textContent = nextLabel;
    el.homeLang.setAttribute('aria-label', t('lang'));
  }
  if (el.startLabel && !el.btnStart.disabled) el.startLabel.textContent = t('start');
  if (el.timeSlider) el.timeSlider.setAttribute('aria-label', t('timeTravel'));
  updateTimeTravelUI();
  if (state.started) refreshAll();
  else refreshHomeFacts();
}

onLanguageChange(applyLanguage);

/* ── Home facts / sensors ──────────────────────────────────────────── */

function refreshHomeFacts() {
  const date = now();
  const sun = sunAt(date);
  const times = getSunTimes(state.position.lat, state.position.lon, date);
  state.phase = applyTheme(phaseOf(sun.altitude));
  if (el.homeSunAlt) el.homeSunAlt.textContent = `${Math.round(sun.altitude)}°`;
  if (el.homeSunAz) el.homeSunAz.textContent = `${Math.round(sun.azimuth)}° ${compassPoint(sun.azimuth)}`;
  if (el.homeSunset) el.homeSunset.textContent = times.sunset.string;
  syncScene();
}

async function startSensors() {
  // Orientation permission must be requested inside the click gesture (iOS).
  compass.startOrientation((heading) => {
    state.heading = heading;
    onHeadingChange();
  });

  let fix = null;
  if (navigator.geolocation) {
    fix = await new Promise((resolve) => {
      let done = false;
      const finish = (value) => { if (!done) { done = true; resolve(value); } };
      const timer = setTimeout(() => finish(null), 6500);
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => { clearTimeout(timer); finish(pos); },
          () => { clearTimeout(timer); finish(null); },
          { enableHighAccuracy: true, timeout: 6000, maximumAge: 10000 }
        );
      } catch (e) {
        clearTimeout(timer);
        finish(null);
      }
    });
  }

  if (fix && fix.coords) {
    state.position = {
      lat: fix.coords.latitude,
      lon: fix.coords.longitude,
      accuracy: fix.coords.accuracy
    };
    state.demo = false;
  } else {
    state.position = { ...DEFAULT_POS };
    state.demo = true;
  }

  compass.startGPS((pos) => {
    state.position = pos;
    state.demo = false;
    if (el.demoNote) el.demoNote.classList.add('hidden');
    if (state.started) refreshAll();
    else refreshHomeFacts();
  });
}

/* ── Views ─────────────────────────────────────────────────────────── */

function setViewVisibility() {
  el.home.hidden = state.started;
  el.app.hidden = !state.started;
  if (el.viewCompass) el.viewCompass.hidden = state.mode !== 'compass';
  if (el.viewCamera) el.viewCamera.hidden = state.mode !== 'camera';
  if (el.viewTracker) el.viewTracker.hidden = state.mode !== 'tracker';
  el.navButtons.forEach((button) => {
    const on = button.dataset.mode === state.mode;
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
  });
  document.body.dataset.mode = state.mode;
  if (scene3d) scene3d.setActive(state.mode === 'compass' || state.mode === 'home');
}

function switchMode(next) {
  if (!state.started) return;
  if (!['compass', 'camera', 'tracker'].includes(next)) return;
  if (next !== 'camera' && camera.isActive()) camera.stop();
  if (next !== 'camera') el.arFallback.classList.add('hidden');
  state.mode = next;
  setViewVisibility();
  if (next === 'camera') startCamera();
  if (next === 'tracker') refreshTracker();
  if (next === 'compass') refreshCompassView();
  syncScene();
}

async function startCamera() {
  if (!state.started || state.mode !== 'camera') return;
  const ok = await camera.start(el.arVideo);
  if (ok) {
    el.arFallback.classList.add('hidden');
  } else {
    camera.stop();
    el.arFallback.classList.remove('hidden');
  }
  refreshAR();
}

/* ── AR ────────────────────────────────────────────────────────────── */

function refreshAR() {
  if (!state.started || state.mode !== 'camera') return;
  if (!el.arSvg) return;
  const date = now();
  const rect = el.arSvg.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width || 400));
  const h = Math.max(1, Math.round(rect.height || 400));
  el.arSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);

  const points = [];
  for (let m = -30; m <= 120; m += 10) {
    const future = new Date(date.getTime() + m * 60000);
    const sp = sunAt(future);
    const screen = camera.sunToScreen(sp.azimuth, sp.altitude, state.heading, w, h);
    if (screen) {
      points.push({
        ...screen,
        alt: sp.altitude,
        time: future.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
        isNow: m === 0
      });
    }
  }
  renderAR(el.arSvg, {
    points,
    obstacles: camera.list(),
    heading: state.heading,
    phase: state.phase,
    w,
    h
  });

  const sun = sunAt(date);
  const n = camera.list().length;
  el.arSunInfo.textContent = `${Math.round(sun.altitude)}° · ${Math.round(sun.azimuth)}° ${compassPoint(sun.azimuth)}`;
  el.arObsInfo.textContent = `${n} ${n === 1 ? t('obstacleOne') : t('obstacles')}`;
}

function handleARTap(event) {
  if (!camera.isActive()) return;
  const rect = el.arTap.getBoundingClientRect();
  const x = (event.clientX ?? 0) - rect.left;
  const y = (event.clientY ?? 0) - rect.top;

  // Tapping an existing marker removes that single obstacle.
  const hitRadius = Math.max(26, Math.min(42, rect.width * 0.055));
  let hit = null;
  let best = Infinity;
  for (const obs of camera.list()) {
    const pos = camera.sunToScreen(obs.azimuth, obs.altitude, state.heading, rect.width, rect.height);
    if (!pos) continue;
    const dist = Math.hypot(pos.x - x, pos.y - y);
    if (dist <= hitRadius && dist < best) {
      best = dist;
      hit = obs;
    }
  }
  if (hit) {
    camera.remove(hit.id);
    toast(`${t('obstacleRemoved')} · ${Math.round(hit.altitude)}°`);
    updateObstacles();
    return;
  }

  const world = camera.screenToWorld(x, y, state.heading, rect.width, rect.height);
  camera.add(world.azimuth, world.altitude);
  toast(`${t('obstacleSaved')} · ${Math.round(world.altitude)}°`);
  updateObstacles();
}

function updateObstacles() {
  refreshCompassView();
  syncScene();
  if (state.mode === 'camera') refreshAR();
  if (state.mode === 'tracker') refreshTracker();
}

/* ── Compass / tracker / countdown ─────────────────────────────────── */

function onHeadingChange() {
  if (!state.started) return;
  syncScene();
  if (state.mode === 'compass') refreshCompassView();
  if (state.mode === 'camera') refreshAR();
}

function refreshCompassView() {
  if (!state.started) return;
  const sun = sunAt();
  const obstacle = camera.nearest(sun.azimuth);
  if (el.sunReadout) {
    el.sunReadout.textContent = `${Math.round(sun.altitude)}° · ${Math.round(sun.azimuth)}° ${compassPoint(sun.azimuth)}`;
  }
  if (el.obsCount) el.obsCount.textContent = String(camera.list().length);
  if (state.sceneFailed) {
    renderFallbackCompass(el.fallbackSvg, {
      sunAz: sun.azimuth,
      sunAlt: sun.altitude,
      obstacle,
      heading: state.heading,
      phase: state.phase
    });
  }
}

function refreshTracker() {
  if (!state.started || !el.trailScroll) return;
  const date = now();
  const scrollTop = el.trailScroll.scrollTop;
  state.trackerMinute = date.getHours() * 60 + date.getMinutes();
  Tracker.update(el.trailScroll, state.position.lat, state.position.lon, camera.list(), date);
  el.trailScroll.scrollTop = Math.min(scrollTop, el.trailScroll.scrollHeight);
  updateTimeTravelUI();
}

function fmtDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return d > 0
    ? `${d}${t('daysShort')} ${pad(h)}:${pad(m)}`
    : `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function refreshCountdown() {
  if (!state.started) return;
  const date = now();
  const nowMs = date.getTime();
  const events = getEventDates(state.position.lat, state.position.lon, date);
  const times = getSunTimes(state.position.lat, state.position.lon, date);
  const sunset = nextEvent(events, 'sunset', nowMs);
  const sunrise = nextEvent(events, 'sunrise', nowMs);

  if (!sunset && !sunrise) {
    el.cdTime.textContent = '—';
    el.cdSub.textContent = t(state.phase);
    el.cdLabel.textContent = t('sun');
    return;
  }

  if (sunset && (!sunrise || sunset.time < sunrise.time)) {
    const remaining = sunset.time - nowMs;
    el.cdTime.textContent = fmtDuration(remaining);
    el.cdSub.textContent = `${t('sunsetAt')} ${times.sunset.string}`;
    el.cdLabel.textContent = t('nextSunset');
    setCountdownRing(el.cdRing, 1 - remaining / (18 * 3600000));
    el.countdownBox.classList.remove('is-night');
  } else if (sunrise) {
    const remaining = sunrise.time - nowMs;
    el.cdTime.textContent = fmtDuration(remaining);
    el.cdSub.textContent = `${t('sunriseIn')} ${times.sunrise.string}`;
    el.cdLabel.textContent = t('nightFallback');
    setCountdownRing(el.cdRing, 1 - remaining / (12 * 3600000));
    el.countdownBox.classList.add('is-night');
  }
}

function refreshAll() {
  if (!state.started) {
    refreshHomeFacts();
    return;
  }
  const date = now();
  const sun = sunAt(date);
  state.phase = applyTheme(phaseOf(sun.altitude));
  el.locText.textContent = state.demo ? t('gpsDenied') : formatCoord(state.position.lat, state.position.lon);
  el.phaseChip.textContent = t(state.phase);
  el.phaseChip.dataset.phase = state.phase;
  refreshCountdown();
  refreshCompassView();
  if (state.mode === 'camera') refreshAR();
  if (state.mode === 'tracker') refreshTracker();
  syncScene();
}

function tick() {
  syncFromStorage();
  const date = now();
  if (el.clock) el.clock.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  if (!state.started) {
    refreshHomeFacts();
    return;
  }
  const sun = sunAt(date);
  const phase = applyTheme(phaseOf(sun.altitude));
  if (phase !== state.phase) {
    state.phase = phase;
    refreshAll();
    return;
  }
  el.phaseChip.textContent = t(phase);
  refreshCountdown();
  refreshCompassView();
  if (state.mode === 'camera') refreshAR();
  if (state.mode === 'tracker') {
    const minute = date.getHours() * 60 + date.getMinutes();
    if (minute !== state.trackerMinute) refreshTracker();
  }
  syncScene();
}

function toast(text) {
  if (!el.toast) return;
  el.toast.textContent = text;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 1600);
}

function showDemoNote() {
  if (!el.demoNote) return;
  el.demoNote.classList.toggle('hidden', !state.demo);
}

/* ── Manual compass rotation (desktop / no gyro) ───────────────────── */

function bindCompassDrag() {
  if (!el.viewCompass) return;
  el.viewCompass.addEventListener('pointerdown', (event) => {
    if (!state.started || state.mode !== 'compass') return;
    if (event.button !== undefined && event.button !== 0) return;
    dragState = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startHeading: state.heading,
      moved: false
    };
    try { el.viewCompass.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
  });
  el.viewCompass.addEventListener('pointermove', (event) => {
    if (!dragState || event.pointerId !== dragState.id) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (!dragState.moved && Math.hypot(dx, dy) < 6) return;
    dragState.moved = true;
    state.heading = normalizeHeading(dragState.startHeading + dx * 0.35);
    onHeadingChange();
  });
  el.viewCompass.addEventListener('pointerup', (event) => {
    if (!dragState || (event.pointerId !== undefined && event.pointerId !== dragState.id)) return;
    const wasTap = !dragState.moved;
    dragState = null;
    if (!wasTap || state.mode !== 'compass' || !scene3d || !state.sceneReady) return;
    const id = scene3d.pickObstacle(event.clientX, event.clientY);
    if (id === null || id === undefined) return;
    const obs = camera.list().find((entry) => entry.id === id);
    camera.remove(id);
    updateObstacles();
    toast(obs ? `${t('obstacleRemoved')} · ${Math.round(obs.altitude)}°` : t('obstacleRemoved'));
  });
  el.viewCompass.addEventListener('pointercancel', (event) => {
    if (dragState && (event.pointerId === undefined || event.pointerId === dragState.id)) dragState = null;
  });
}

function bindKeyboard() {
  document.addEventListener('keydown', (event) => {
    if (!state.started || state.mode !== 'compass') return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.target && event.target.matches && event.target.matches('input, select, textarea')) return;
    event.preventDefault();
    const step = event.shiftKey ? 15 : 5;
    state.heading = normalizeHeading(state.heading + (event.key === 'ArrowRight' ? step : -step));
    onHeadingChange();
  });
}

/* ── Init ──────────────────────────────────────────────────────────── */

function bindEvents() {
  el.btnStart.addEventListener('click', async () => {
    if (state.booting) return;
    state.booting = true;
    el.btnStart.disabled = true;
    el.startLabel.textContent = t('loading');
    await startSensors();
    camera.load();
    state.started = true;
    state.mode = 'compass';
    el.btnStart.disabled = false;
    el.startLabel.textContent = t('start');
    setViewVisibility();
    showDemoNote();
    refreshAll();
    state.booting = false;
  });

  const toggleLang = () => setLang(getLang() === 'it' ? 'en' : 'it');
  el.homeLang?.addEventListener('click', toggleLang);
  el.btnLang?.addEventListener('click', toggleLang);

  el.navButtons.forEach((button) => {
    button.addEventListener('click', () => switchMode(button.dataset.mode));
  });

  el.arTap?.addEventListener('click', handleARTap);
  el.btnClearObs = $('btn-clear-obs');
  el.btnClearObs?.addEventListener('click', () => {
    camera.clear();
    updateObstacles();
    toast(t('cleared'));
  });
  el.demoDismiss?.addEventListener('click', () => el.demoNote.classList.add('hidden'));

  el.timeSlider?.addEventListener('input', () => {
    state.timeOffsetMin = Number(el.timeSlider.value) || 0;
    updateTimeTravelUI();
    if (state.started) refreshAll();
    else refreshHomeFacts();
  });
  el.timeReset?.addEventListener('click', () => {
    state.timeOffsetMin = 0;
    updateTimeTravelUI();
    if (state.started) refreshAll();
  });

  bindCompassDrag();
  bindKeyboard();

  window.addEventListener('resize', () => {
    if (state.started && state.mode === 'camera') refreshAR();
  });
  window.addEventListener('pagehide', () => {
    camera.stop();
    compass.stop();
  });
}

function init() {
  createStars($('stars'));
  bindEvents();
  applyLanguage();
  init3D();
  refreshHomeFacts();
  setInterval(tick, 1000);
  tick();
}

window.__tramonto = {
  getState: () => {
    const sun = sunAt();
    const times = getSunTimes(state.position.lat, state.position.lon, now());
    return {
      started: state.started,
      mode: state.mode,
      sceneReady: state.sceneReady,
      sceneFailed: state.sceneFailed,
      phase: state.phase,
      heading: Math.round(state.heading * 10) / 10,
      sunAlt: Math.round(sun.altitude * 10) / 10,
      sunAz: Math.round(sun.azimuth * 10) / 10,
      lat: state.position.lat,
      lon: state.position.lon,
      demo: state.demo,
      cameraActive: camera.isActive(),
      timeOffsetMin: state.timeOffsetMin,
      effectiveNow: now().toISOString(),
      lang: getLang(),
      obstacles: camera.list().length,
      obstaclesList: camera.list(),
      countdown: el.cdTime ? el.cdTime.textContent : '',
      sunset: times.sunset.string,
      sunrise: times.sunrise.string
    };
  },
  setNow: (value) => {
    if (value === null || value === undefined) state.debugNow = null;
    else if (typeof value === 'number') state.debugNow = value;
    else if (value instanceof Date) state.debugNow = value.getTime();
    else state.debugNow = Date.parse(value);
    if (state.started) refreshAll();
    else refreshHomeFacts();
  },
  setHeading: (deg) => {
    state.heading = normalizeHeading(Number(deg) || 0);
    onHeadingChange();
  }
};

init();
