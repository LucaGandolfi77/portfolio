/**
 * app.js — Rock Paper Scissors gesture game controller.
 * Uses a cached local MediaPipe HandLandmarker, a throttled downscaled
 * detection loop, and a CSS video + overlay canvas pipeline.
 */

import {
  GestureStabilizer,
  HAND_CONNECTIONS,
  analyzeGesture,
  primaryHandIndex
} from './gesture.js';
import { AdaptiveAI, EMOJIS, winnerOf } from './game.js';
import { loadHandModel } from './model.js';
import {
  applyStatic,
  getLang,
  initLang,
  setLang,
  t
} from './i18n.js';

const $ = (selector) => document.querySelector(selector);

const DETECT_INTERVAL_MS = 45; // target ~18-20 fps after inference time
const DETECT_MAX_SIDE = 384;

const PHASE_KEYS = {
  engine: 'phaseEngine',
  wasm: 'phaseWasm',
  model: 'phaseModel',
  init: 'phaseInit',
  done: 'phaseDone'
};

const GESTURE_KEYS = {
  rock: 'gestureRock',
  paper: 'gesturePaper',
  scissors: 'gestureScissors',
  unknown: 'gestureUnknown',
  none: 'gestureNone'
};

const state = {
  model: null,
  modelLoading: false,
  modelLoaded: false,
  modelError: '',
  modelAttempt: 0,
  loadController: null,
  cameraStream: null,
  cameraReady: false,
  cameraStarting: false,
  cameraAttempt: 0,
  cameraError: '',
  phase: 'idle', // idle | countdown | result
  score: { player: 0, ai: 0 },
  ai: new AdaptiveAI(),
  stabilizer: new GestureStabilizer(),
  landmarks: null,
  lastTimestamp: 0,
  detectTimer: 0,
  detectCanvas: null,
  detectCtx: null,
  frameBusy: false,
  countdownTimer: 0,
  loaderHideTimer: 0,
  destroyed: false,
  lastGestureUi: '',
  lastStatusKey: '',
  lastStatusText: '',
  lastStatusState: '',
  lastAiMove: '',
  view: { w: 0, h: 0, dpr: 1 },
  loadingPhase: null
};

let els = {};

/* -------------------------------------------------------------------------- */
/* UI helpers                                                                 */
/* -------------------------------------------------------------------------- */

function setStatus(text, stateName, key = '') {
  if (!els.status) return;
  state.lastStatusText = text;
  state.lastStatusState = stateName || 'idle';
  state.lastStatusKey = key;
  els.status.textContent = text;
  els.status.dataset.state = state.lastStatusState;
}

function setGestureUi(gesture, analysis) {
  if (!els.currentGesture || !els.gestureHint) return;
  let key = 'gestureNone';
  let value = 'none';
  if (gesture && GESTURE_KEYS[gesture]) {
    key = GESTURE_KEYS[gesture];
    value = gesture;
  } else if (analysis && analysis.gesture === 'unknown') {
    key = 'gestureUnknown';
    value = 'unknown';
  }
  const signature = `${value}:${key}`;
  if (state.lastGestureUi === signature) return;
  state.lastGestureUi = signature;
  els.currentGesture.textContent = t(key);
  els.currentGesture.removeAttribute('data-i18n');
  els.gestureHint.dataset.gesture = value;
}

function setStartEnabled() {
  if (!els.startBtn) return;
  const canStart = state.modelLoaded && state.cameraReady && state.phase !== 'countdown';
  els.startBtn.disabled = !canStart;
}

function updateStatusForIdle() {
  if (state.phase !== 'idle') return;
  if (state.cameraError) setStatus(t(state.cameraError), 'error', state.cameraError);
  else if (!state.modelLoaded) setStatus(t('statusModelWait'), 'loading', 'statusModelWait');
  else if (!state.cameraReady) setStatus(t('statusCameraWait'), 'loading', 'statusCameraWait');
  else setStatus(t('statusReady'), 'idle', 'statusReady');
}

function updateEngineBadge(mode, key) {
  if (!els.engineBadge) return;
  els.engineBadge.dataset.state = mode;
  if (els.engineBadgeText) els.engineBadgeText.textContent = t(key);
}

/* -------------------------------------------------------------------------- */
/* Loader                                                                     */
/* -------------------------------------------------------------------------- */

function updateLoaderProgress(payload) {
  state.loadingPhase = payload;
  const percent = Math.round(Math.max(0, Math.min(1, Number(payload.percent) || 0)) * 100);
  if (els.progressBar) els.progressBar.style.width = `${percent}%`;
  if (els.progressPercent) els.progressPercent.textContent = `${percent}%`;
  if (els.progressTrack) els.progressTrack.setAttribute('aria-valuenow', String(percent));
  if (els.loadPhase) els.loadPhase.textContent = t(PHASE_KEYS[payload.phase] || 'phaseEngine');
  if (els.loadDetail) {
    const loaded = (Number(payload.loaded) || 0) / 1048576;
    const total = (Number(payload.total) || 0) / 1048576;
    els.loadDetail.textContent = total > 0
      ? t('loaderBytes', { loaded: loaded.toFixed(1), total: total.toFixed(1) })
      : '';
  }
  if (els.loadCacheLabel) els.loadCacheLabel.hidden = !(payload.cached && payload.phase === 'done');
}

function showLoaderError(error) {
  state.modelError = String(error?.message || error || 'model error');
  if (els.loaderCard) els.loaderCard.classList.add('has-error');
  if (els.loadError) els.loadError.hidden = false;
  if (els.retryBtn) els.retryBtn.hidden = false;
  updateEngineBadge('error', 'engineError');
}

function resetLoaderUi() {
  state.modelError = '';
  if (els.loaderCard) els.loaderCard.classList.remove('has-error');
  if (els.loadError) els.loadError.hidden = true;
  if (els.retryBtn) els.retryBtn.hidden = true;
  if (els.loadCacheLabel) els.loadCacheLabel.hidden = true;
  if (els.loader) {
    els.loader.hidden = false;
    els.loader.classList.remove('is-leaving');
  }
  updateLoaderProgress({ phase: 'engine', percent: 0, loaded: 0, total: 0, cached: false });
}

function hideLoader() {
  if (!els.loader) return;
  els.loader.classList.add('is-leaving');
  clearTimeout(state.loaderHideTimer);
  state.loaderHideTimer = setTimeout(() => {
    if (!els.loader) return;
    els.loader.hidden = true;
    els.loader.classList.remove('is-leaving');
  }, 420);
}

async function loadModelAttempt(fresh = false) {
  if (state.modelLoading) return;
  const attempt = ++state.modelAttempt;
  state.modelLoading = true;
  resetLoaderUi();
  updateEngineBadge('loading', 'statusModelWait');
  updateStatusForIdle();
  const controller = new AbortController();
  state.loadController = controller;
  try {
    const model = await loadHandModel({
      fresh,
      signal: controller.signal,
      onProgress: (payload) => {
        if (attempt !== state.modelAttempt || state.destroyed) return;
        updateLoaderProgress(payload);
      }
    });
    if (attempt !== state.modelAttempt || state.destroyed) {
      model.close?.();
      return;
    }
    state.model = model;
    state.modelLoaded = true;
    state.modelError = '';
    updateLoaderProgress({ phase: 'done', percent: 1, loaded: 1, total: 1, cached: model.cached });
    updateEngineBadge('ready', 'phaseDone');
    if (els.engineBadge) {
      els.engineBadge.title = `${model.delegate}${model.cached ? ' · ' + t('loaderCached') : ''}`;
      els.engineBadge.dataset.cached = model.cached ? 'true' : 'false';
    }
    hideLoader();
    updateStatusForIdle();
    setStartEnabled();
    startDetection();
  } catch (error) {
    if (attempt !== state.modelAttempt || state.destroyed) return;
    if (error && error.name === 'AbortError') return;
    console.error('[rps] model load failed', error);
    showLoaderError(error);
    updateStatusForIdle();
  } finally {
    if (attempt === state.modelAttempt) {
      state.modelLoading = false;
      state.loadController = null;
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Camera                                                                     */
/* -------------------------------------------------------------------------- */

function mapCameraError(error) {
  const name = error?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'cameraDenied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'cameraNotFound';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'cameraBusy';
  return 'cameraError';
}

function showCameraError(key) {
  state.cameraError = key;
  if (els.cameraError) els.cameraError.hidden = false;
  if (els.cameraErrorText) els.cameraErrorText.textContent = t(key);
  updateStatusForIdle();
  setStartEnabled();
}

function hideCameraError() {
  state.cameraError = '';
  if (els.cameraError) els.cameraError.hidden = true;
}

function stopCamera() {
  if (state.cameraStream) {
    for (const track of state.cameraStream.getTracks()) {
      try { track.stop(); } catch { /* ignore */ }
    }
  }
  state.cameraStream = null;
  state.cameraReady = false;
  if (els.video) {
    try { els.video.pause(); } catch { /* ignore */ }
    els.video.srcObject = null;
    els.video.classList.remove('is-ready');
  }
  state.landmarks = null;
  drawLandmarks();
  setStartEnabled();
}

async function startCamera() {
  if (state.cameraStarting || state.destroyed) return;
  if (!window.isSecureContext) {
    showCameraError('cameraInsecure');
    return;
  }
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    showCameraError('cameraUnsupported');
    return;
  }
  const attempt = ++state.cameraAttempt;
  state.cameraStarting = true;
  stopCamera();
  hideCameraError();
  updateStatusForIdle();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30, max: 30 }
      }
    });
  } catch (error) {
    if (attempt !== state.cameraAttempt || state.destroyed) return;
    state.cameraStarting = false;
    showCameraError(mapCameraError(error));
    return;
  }
  if (attempt !== state.cameraAttempt || state.destroyed) {
    for (const track of stream.getTracks()) { try { track.stop(); } catch {} }
    return;
  }
  state.cameraStream = stream;
  state.cameraStarting = false;
  els.video.srcObject = stream;
  els.video.muted = true;
  els.video.setAttribute('playsinline', '');
  try {
    await els.video.play();
  } catch {
    if (attempt !== state.cameraAttempt || state.destroyed) return;
    stopCamera();
    showCameraError('cameraError');
    return;
  }
  if (attempt !== state.cameraAttempt || state.destroyed) return;
  state.cameraReady = true;
  els.video.classList.add('is-ready');
  hideCameraError();
  resizeOverlay();
  updateStatusForIdle();
  setStartEnabled();
  startDetection();
}

/* -------------------------------------------------------------------------- */
/* Overlay / detection                                                        */
/* -------------------------------------------------------------------------- */

function resizeOverlay() {
  if (!els.overlay) return;
  const w = Math.max(1, window.innerWidth || 1);
  const h = Math.max(1, window.innerHeight || 1);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  state.view = { w, h, dpr };
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  if (els.overlay.width !== pw || els.overlay.height !== ph) {
    els.overlay.width = pw;
    els.overlay.height = ph;
  }
  drawLandmarks();
}

function drawLandmarks() {
  if (!els.overlay) return;
  const ctx = els.overlay.getContext('2d');
  if (!ctx) return;
  const { w, h, dpr } = state.view;
  if (!w || !h) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const hand = state.landmarks;
  if (!hand || hand.length < 21) return;
  const video = els.video;
  const vw = video?.videoWidth || w;
  const vh = video?.videoHeight || h;
  const scale = Math.max(w / vw, h / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const ox = (w - dw) / 2;
  const oy = (h - dh) / 2;
  const point = (p) => ({
    x: ox + (1 - p.x) * dw,
    y: oy + p.y * dh
  });
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(110,231,255,.78)';
  ctx.shadowColor = 'rgba(110,231,255,.75)';
  ctx.shadowBlur = 9;
  for (const [a, b] of HAND_CONNECTIONS) {
    const pa = point(hand[a]);
    const pb = point(hand[b]);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.shadowBlur = 7;
  ctx.fillStyle = '#f4f7ff';
  for (let i = 0; i < hand.length; i += 1) {
    const p = point(hand[i]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, i === 8 ? 4.2 : 2.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function ensureDetectCanvas() {
  const video = els.video;
  if (!video || !video.videoWidth || !video.videoHeight) return null;
  const scale = Math.min(1, DETECT_MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.max(64, Math.round(video.videoWidth * scale));
  const h = Math.max(64, Math.round(video.videoHeight * scale));
  if (!state.detectCanvas) {
    state.detectCanvas = document.createElement('canvas');
    state.detectCtx = state.detectCanvas.getContext('2d', { alpha: false });
  }
  if (state.detectCanvas.width !== w || state.detectCanvas.height !== h) {
    state.detectCanvas.width = w;
    state.detectCanvas.height = h;
  }
  if (!state.detectCtx) return null;
  state.detectCtx.drawImage(video, 0, 0, w, h);
  return state.detectCanvas;
}

function processDetection(result, timestamp) {
  const hands = Array.isArray(result?.landmarks) ? result.landmarks : [];
  const worlds = Array.isArray(result?.worldLandmarks) ? result.worldLandmarks : [];
  const index = primaryHandIndex(worlds);
  const hand = index >= 0 ? hands[index] : hands[0];
  const world = index >= 0 ? worlds[index] : worlds[0];
  if (hand && hand.length >= 21) {
    state.landmarks = hand;
    const analysis = analyzeGesture(world && world.length >= 21 ? world : hand);
    const filtered = state.stabilizer.push(analysis.gesture, timestamp);
    setGestureUi(filtered.stable, analysis);
  } else {
    state.landmarks = null;
    const filtered = state.stabilizer.push('none', timestamp);
    setGestureUi(filtered.stable, null);
  }
  drawLandmarks();
}

function scheduleDetection(delay = DETECT_INTERVAL_MS) {
  clearTimeout(state.detectTimer);
  if (state.destroyed) return;
  state.detectTimer = setTimeout(detectTick, delay);
}

function detectTick() {
  if (state.destroyed) return;
  if (document.hidden || !state.modelLoaded || !state.cameraReady || state.phase === 'result' || state.frameBusy) {
    scheduleDetection(state.phase === 'result' ? 180 : DETECT_INTERVAL_MS);
    return;
  }
  state.frameBusy = true;
  try {
    const input = ensureDetectCanvas();
    if (input && state.model?.landmarker) {
      const now = performance.now();
      state.lastTimestamp = Math.max(now, state.lastTimestamp + 1);
      const result = state.model.landmarker.detectForVideo(input, state.lastTimestamp);
      if (result && typeof result.then === 'function') {
        result.then((resolved) => processDetection(resolved, now)).catch(() => {}).finally(() => {
          state.frameBusy = false;
          scheduleDetection();
        });
        return;
      }
      processDetection(result, now);
    }
  } catch (error) {
    // Transient inference errors should not stop the loop.
    if (!state.lastDetectError || performance.now() - state.lastDetectError > 4000) {
      state.lastDetectError = performance.now();
      console.warn('[rps] detection error', error);
    }
  } finally {
    state.frameBusy = false;
  }
  scheduleDetection();
}

function startDetection() {
  if (state.destroyed) return;
  if (!state.detectTimer) scheduleDetection(0);
}

/* -------------------------------------------------------------------------- */
/* Game                                                                       */
/* -------------------------------------------------------------------------- */

function updateScores() {
  if (els.playerScore) els.playerScore.textContent = String(state.score.player);
  if (els.aiScore) els.aiScore.textContent = String(state.score.ai);
}

function startRound() {
  if (state.phase === 'countdown') return;
  if (!state.modelLoaded || !state.cameraReady) return;
  clearInterval(state.countdownTimer);
  state.phase = 'countdown';
  state.stabilizer.reset();
  state.lastGestureUi = '';
  setGestureUi(null, null);
  setStartEnabled();
  if (els.aiMove) els.aiMove.textContent = '';
  if (els.aiOrb) {
    els.aiOrb.dataset.state = 'idle';
    els.aiOrb.classList.remove('is-revealed');
  }
  let count = 3;
  setStatus(String(count), 'countdown', '');
  state.countdownTimer = setInterval(() => {
    count -= 1;
    if (count > 0) {
      setStatus(String(count), 'countdown', '');
      return;
    }
    clearInterval(state.countdownTimer);
    state.countdownTimer = 0;
    setStatus(t('statusShoot'), 'shoot', 'statusShoot');
    resolveRound();
  }, 1000);
}

function resolveRound() {
  const playerMove = state.stabilizer.current();
  const aiMove = state.ai.choose();
  state.ai.record(playerMove);
  state.lastAiMove = aiMove;
  if (els.aiMove) {
    els.aiMove.textContent = EMOJIS[aiMove] || '';
    els.aiMove.setAttribute('aria-label', `${t('aiMoveAlt')}: ${t(GESTURE_KEYS[aiMove] || 'gestureNone')}`);
  }
  if (els.aiOrb) {
    els.aiOrb.dataset.state = 'revealed';
    els.aiOrb.classList.add('is-revealed');
  }
  const result = winnerOf(playerMove, aiMove);
  if (result === 'player') {
    state.score.player += 1;
    setStatus(t('statusYouWin'), 'win', 'statusYouWin');
  } else if (result === 'ai') {
    state.score.ai += 1;
    setStatus(t('statusAiWin'), 'lose', 'statusAiWin');
  } else if (result === 'draw') {
    setStatus(t('statusDraw'), 'draw', 'statusDraw');
  } else {
    setStatus(t('statusNoMove'), 'none', 'statusNoMove');
  }
  updateScores();
  state.phase = 'result';
  if (els.startLabel) els.startLabel.textContent = t('playAgain');
  setStartEnabled();
}

function resetMatch() {
  clearInterval(state.countdownTimer);
  state.countdownTimer = 0;
  state.score = { player: 0, ai: 0 };
  state.ai.reset();
  state.phase = 'idle';
  state.stabilizer.reset();
  state.lastGestureUi = '';
  state.lastAiMove = '';
  updateScores();
  setGestureUi(null, null);
  if (els.aiMove) els.aiMove.textContent = '';
  if (els.aiOrb) {
    els.aiOrb.dataset.state = 'idle';
    els.aiOrb.classList.remove('is-revealed');
  }
  if (els.startLabel) els.startLabel.textContent = t('startRound');
  updateStatusForIdle();
  setStartEnabled();
}

/* -------------------------------------------------------------------------- */
/* Language / events / init                                                   */
/* -------------------------------------------------------------------------- */

function updateLanguage() {
  applyStatic(document);
  document.documentElement.lang = getLang();
  updateStatusForIdle();
  if (state.phase === 'countdown') {
    if (els.status && state.lastStatusKey === 'statusShoot') setStatus(t('statusShoot'), 'shoot', 'statusShoot');
  } else if (state.phase === 'result') {
    if (state.lastStatusKey) setStatus(t(state.lastStatusKey), state.lastStatusState, state.lastStatusKey);
    if (els.startLabel) els.startLabel.textContent = t('playAgain');
    if (els.aiMove && state.lastAiMove) els.aiMove.setAttribute('aria-label', `${t('aiMoveAlt')}: ${t(GESTURE_KEYS[state.lastAiMove] || 'gestureNone')}`);
  }
  if (els.startLabel && state.phase !== 'result') els.startLabel.textContent = t('startRound');
  const prevGesture = state.lastGestureUi;
  state.lastGestureUi = '';
  if (prevGesture) {
    const value = prevGesture.split(':')[0];
    setGestureUi(value === 'none' || value === 'unknown' ? null : value, value === 'unknown' ? { gesture: 'unknown' } : null);
  }
  if (els.cameraErrorText && state.cameraError) els.cameraErrorText.textContent = t(state.cameraError);
  if (state.loadingPhase) updateLoaderProgress(state.loadingPhase);
}

function bindEvents() {
  els.startBtn?.addEventListener('click', startRound);
  els.retryBtn?.addEventListener('click', () => {
    state.modelLoaded = false;
    state.model?.close?.();
    state.model = null;
    loadModelAttempt(true);
  });
  els.cameraRetryBtn?.addEventListener('click', () => startCamera());
  window.addEventListener('resize', resizeOverlay);
  window.addEventListener('orientationchange', () => setTimeout(resizeOverlay, 200));
  window.addEventListener('project:langchange', (event) => {
    setLang(event?.detail?.lang || getLang());
    updateLanguage();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      state.lastTimestamp = Math.max(state.lastTimestamp, performance.now());
      startDetection();
    }
  });
  window.addEventListener('pagehide', cleanup);
  window.addEventListener('beforeunload', cleanup);
}

function cleanup() {
  if (state.destroyed) return;
  state.destroyed = true;
  clearTimeout(state.detectTimer);
  clearInterval(state.countdownTimer);
  clearTimeout(state.loaderHideTimer);
  state.loadController?.abort();
  stopCamera();
  try { state.model?.close?.(); } catch { /* ignore */ }
  state.model = null;
}

function init() {
  const initialLang =
    (window.ProjectShell && window.ProjectShell.getLang && window.ProjectShell.getLang()) ||
    window.__PROJECT_LANG__ ||
    document.documentElement.lang ||
    'en';
  initLang(initialLang);
  document.documentElement.lang = getLang();

  els = {
    video: $('#video'),
    overlay: $('#overlay'),
    loader: $('#loader-overlay'),
    loaderCard: $('.rps-loader__card'),
    progressBar: $('#progress-bar'),
    progressTrack: $('#progress-track'),
    progressPercent: $('#progress-percent'),
    loadPhase: $('#load-phase'),
    loadDetail: $('#load-detail'),
    loadCacheLabel: $('#load-cache-label'),
    loadError: $('#load-error'),
    retryBtn: $('#retry-btn'),
    cameraError: $('#camera-error'),
    cameraErrorText: $('#camera-error-text'),
    cameraRetryBtn: $('#camera-retry-btn'),
    startBtn: $('#start-btn'),
    startLabel: $('#start-label'),
    status: $('#status-text'),
    aiMove: $('#ai-move'),
    aiOrb: $('#ai-orb'),
    currentGesture: $('#current-gesture'),
    gestureHint: $('#gesture-hint'),
    playerScore: $('#player-score'),
    aiScore: $('#ai-score'),
    engineBadge: $('#engine-badge'),
    engineBadgeText: $('#engine-badge-text')
  };

  applyStatic(document);
  resizeOverlay();
  bindEvents();
  updateStatusForIdle();
  updateScores();
  setStartEnabled();
  setGestureUi(null, null);
  // Camera and model load in parallel to hide latency.
  startCamera();
  loadModelAttempt(false);

  window.__rps = {
    getState: () => ({
      phase: state.phase,
      modelLoaded: state.modelLoaded,
      modelError: state.modelError,
      modelCached: Boolean(state.model?.cached),
      delegate: state.model?.delegate || null,
      simd: state.model?.simd ?? null,
      cameraReady: state.cameraReady,
      cameraError: state.cameraError,
      score: { ...state.score },
      gesture: state.stabilizer.current(),
      loaderHidden: Boolean(els.loader?.hidden)
    }),
    startRound,
    resetMatch,
    loadModelAttempt,
    startCamera
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
