/* Audio Neural Analysis — bootstrap, UI, training worker, audio loop and 3D bridge */

import { GENRE_ORDER, GENRE_NAMES, GENRE_COLORS, FEATURE_KEYS } from './config.js';
import { t, getLang, setLang, syncFromStorage, onLanguageChange } from './i18n.js';
import { extractFeatures } from './features.js';
import {
  GENRES, createModel, modelFromArrays, classify, generateSamples, trainEpoch,
  serializeModel, PROFILES
} from './neural.js';
import { AudioEngine } from './audio.js';
import { Visualizer } from './visualizer.js';

const $ = (id) => document.getElementById(id);

const el = {
  stars: $('stars'),
  sceneCanvas: $('scene3d'),
  spectrum: $('spectrum'),
  welcome: $('view-welcome'),
  app: $('view-app'),
  trainPillWelcome: $('train-pill-welcome'),
  trainLabelWelcome: $('train-label-welcome'),
  trainPillApp: $('train-pill-app'),
  trainLabelApp: $('train-label-app'),
  btnLangWelcome: $('btn-lang-welcome'),
  btnLang: $('btn-lang'),
  btnMicWelcome: $('btn-mic-welcome'),
  btnFileWelcome: $('btn-file-welcome'),
  btnDemoWelcome: $('btn-demo-welcome'),
  welcomeModelPct: $('welcome-model-pct'),
  welcomeTrainBar: $('welcome-train-bar'),
  btnHome: $('btn-home'),
  resultPill: $('result-pill'),
  genreVal: $('genreVal'),
  confVal: $('confVal'),
  timeVal: $('timeVal'),
  btnInfo: $('btn-info'),
  genreCards: [...document.querySelectorAll('.genre-card')],
  networkCanvas: $('network-canvas'),
  featureBars: $('feature-bars'),
  sourceHint: $('source-hint'),
  btnMic: $('btn-mic'),
  btnFile: $('btn-file'),
  btnStop: $('btn-stop'),
  fileInput: $('fileAudio'),
  modal: $('info-modal'),
  modalBackdrop: $('modal-backdrop'),
  modalClose: $('modal-close'),
  modalOk: $('modal-ok'),
  toasts: $('toasts')
};

const audio = new AudioEngine();
const visualizer = new Visualizer(el.spectrum, el.networkCanvas);
const featureBarEls = [];
let scene3d = null;
let rafId = 0;
let localTraining = false;
let lastNetworkDraw = 0;
let lastReducedDraw = 0;
let lastUiUpdate = 0;
let reducedMotion = false;
try { reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }

const state = {
  view: 'welcome',
  training: { status: 'idle', progress: 0, epoch: 0, total: 250, loss: 0 },
  model: null,
  modelReady: false,
  audioStarting: false,
  features: new Float32Array(12),
  hidden: new Float32Array(16),
  outs: new Float32Array([0.25, 0.25, 0.25, 0.25]),
  smoothConf: [0.25, 0.25, 0.25, 0.25],
  genre: null,
  conf: 0,
  winnerIndex: -1,
  energy: 0,
  bass: 0,
  elapsed: 0,
  prevDb: null,
  lastClassify: 0,
  fileName: '',
  demoGenre: null,
  injected: false,
  sceneReady: false,
  sceneFailed: false
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ── Background stars ──────────────────────────────────────────────── */
function createStars(container, count = 84) {
  if (!container) return;
  let html = '';
  for (let i = 0; i < count; i += 1) {
    const x = (i * 137.5 + 7) % 100;
    const y = (i * 61.8 + (i % 7) * 9) % 78;
    const size = i % 13 === 0 ? 2.8 : i % 5 === 0 ? 2.0 : 1.3;
    const delay = ((i * 0.37) % 4).toFixed(2);
    const dur = (2.6 + (i % 5) * 0.7).toFixed(1);
    html += `<i class="star" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;width:${size}px;height:${size}px;animation-delay:${delay}s;animation-duration:${dur}s"></i>`;
  }
  container.innerHTML = html;
}

/* ── Toasts & modal ────────────────────────────────────────────────── */
function showToast(message, kind = 'info') {
  if (!el.toasts) return;
  const node = document.createElement('div');
  node.className = `toast${kind === 'error' ? ' error' : kind === 'good' ? ' good' : ''}`;
  node.textContent = message;
  el.toasts.appendChild(node);
  setTimeout(() => {
    node.classList.add('out');
    setTimeout(() => node.remove(), 380);
  }, 3200);
}

function openModal() {
  el.modal.hidden = false;
  setTimeout(() => el.modalOk?.focus(), 20);
}
function closeModal() {
  el.modal.hidden = true;
}

/* ── Feature bars (12) ─────────────────────────────────────────────── */
function buildFeatureBars() {
  if (!el.featureBars) return;
  el.featureBars.innerHTML = '';
  FEATURE_KEYS.forEach((key) => {
    const wrap = document.createElement('div');
    wrap.className = 'fb';
    const label = document.createElement('span');
    label.className = 'fb-label';
    const track = document.createElement('div');
    track.className = 'fb-track';
    const fill = document.createElement('i');
    track.appendChild(fill);
    wrap.append(label, track);
    el.featureBars.appendChild(wrap);
    featureBarEls.push({ key, label, fill, track });
  });
}

function updateFeatureLabels() {
  featureBarEls.forEach((entry) => {
    entry.label.textContent = t(`features.${entry.key}`);
    entry.track.title = `${t(`features.${entry.key}`)}`;
  });
}

function updateFeatureUI() {
  featureBarEls.forEach((entry, index) => {
    const value = clamp(Number(state.features[index]) || 0, 0, 1);
    entry.fill.style.width = `${Math.round(value * 100)}%`;
    entry.track.setAttribute('aria-label', `${t(`features.${entry.key}`)}: ${Math.round(value * 100)}%`);
  });
}

/* ── Language ──────────────────────────────────────────────────────── */
function applyLanguage() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  const nextLabel = lang === 'it' ? 'EN' : 'IT';
  [el.btnLang, el.btnLangWelcome].forEach((btn) => {
    if (!btn) return;
    btn.textContent = nextLabel;
    btn.setAttribute('aria-label', t('lang'));
  });
  el.btnInfo?.setAttribute('aria-label', t('info'));
  el.btnHome?.setAttribute('aria-label', t('backHome'));
  el.modalClose?.setAttribute('aria-label', t('close'));
  el.genreCards.forEach((card) => {
    const genre = GENRE_NAMES[card.dataset.genre];
    const label = t('playGenreDemo').replace('{genre}', genre);
    card.setAttribute('aria-label', label);
    card.title = label;
  });
  updateFeatureLabels();
  updateFeatureUI();
  updateTrainingUI();
  updateSourceHint();
  updateResultUI();
}

onLanguageChange(applyLanguage);

function toggleLang() {
  setLang(getLang() === 'it' ? 'en' : 'it');
}

/* ── Training ──────────────────────────────────────────────────────── */
function updateTrainingUI() {
  const status = state.training.status;
  const ready = status === 'ready';
  const error = status === 'error';
  const pct = ready ? 100 : Math.round((state.training.progress || 0) * 100);
  const text = error ? t('modelError') : ready ? t('modelReady') : `${t('training')} ${pct}%`;
  [el.trainLabelWelcome, el.trainLabelApp].forEach((label) => { if (label) label.textContent = text; });
  [el.trainPillWelcome, el.trainPillApp].forEach((pill) => {
    if (!pill) return;
    pill.classList.toggle('ready', ready);
    pill.classList.toggle('error', error);
  });
  if (el.welcomeModelPct) el.welcomeModelPct.textContent = `${pct}%`;
  if (el.welcomeTrainBar) el.welcomeTrainBar.style.width = `${pct}%`;
  const enable = state.modelReady && !state.audioStarting;
  [el.btnMicWelcome, el.btnFileWelcome, el.btnDemoWelcome].forEach((btn) => { if (btn) btn.disabled = !enable; });
  [el.btnMic, el.btnFile].forEach((btn) => { if (btn) btn.disabled = !enable; });
  el.genreCards.forEach((card) => { card.disabled = !state.modelReady || state.audioStarting; });
  updateStopButton();
}

function setTrainingProgress(progress, loss) {
  state.training.progress = clamp(progress, 0, 1);
  state.training.loss = loss || 0;
  updateTrainingUI();
}

function finishTraining(serialized, loss) {
  if (state.modelReady) return;
  state.model = modelFromArrays(serialized);
  state.modelReady = true;
  state.training.status = 'ready';
  state.training.progress = 1;
  state.training.epoch = state.training.total;
  state.training.loss = loss || state.training.loss;
  updateTrainingUI();
  updateResultUI();
}

function startLocalTraining() {
  if (localTraining || state.modelReady) return;
  localTraining = true;
  const seed = 20261228;
  const epochs = 250;
  try {
    const model = createModel(seed);
    const data = generateSamples(250, (seed ^ 0x9E3779B9) >>> 0);
    let epoch = 0;
    let loss = 0;
    const step = () => {
      try {
        const started = performance.now();
        while (epoch < epochs && performance.now() - started < 24) {
          loss = trainEpoch(model, data, 0.05, 0.9);
          epoch += 1;
        }
        state.training.epoch = epoch;
        state.training.total = epochs;
        setTrainingProgress(epoch / epochs, loss);
        if (epoch < epochs) setTimeout(step, 0);
        else {
          localTraining = false;
          finishTraining(serializeModel(model), loss);
        }
      } catch (error) {
        localTraining = false;
        state.training.status = 'error';
        updateTrainingUI();
      }
    };
    setTimeout(step, 0);
  } catch (error) {
    localTraining = false;
    state.training.status = 'error';
    updateTrainingUI();
  }
}

function startTraining() {
  state.training = { status: 'training', progress: 0, epoch: 0, total: 250, loss: 0 };
  updateTrainingUI();
  let workerFinished = false;
  const fallback = () => {
    if (workerFinished) return;
    workerFinished = true;
    startLocalTraining();
  };
  try {
    const worker = new Worker(new URL('./neural.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (event) => {
      const msg = event.data || {};
      if (workerFinished) return;
      if (msg.type === 'progress') {
        state.training.epoch = msg.epoch;
        state.training.total = msg.total;
        setTrainingProgress(msg.progress, msg.loss);
      } else if (msg.type === 'ready') {
        workerFinished = true;
        worker.terminate();
        finishTraining(msg.model, msg.loss);
      } else if (msg.type === 'error') {
        worker.terminate();
        fallback();
      }
    };
    worker.onerror = () => {
      try { worker.terminate(); } catch (e) { /* ignore */ }
      fallback();
    };
    worker.postMessage({ type: 'train', seed: 20261228, epochs: 250, samplesPerGenre: 250 });
  } catch (error) {
    fallback();
  }
}

/* ── UI state updates ──────────────────────────────────────────────── */
function updateStopButton() {
  if (el.btnStop) el.btnStop.disabled = !audio.running;
}

function updateControls() {
  const mode = audio.mode;
  const ready = state.modelReady && !state.audioStarting;
  if (el.btnMic) {
    el.btnMic.disabled = !ready;
    el.btnMic.classList.toggle('on', mode === 'mic');
    el.btnMic.setAttribute('aria-pressed', String(mode === 'mic'));
  }
  if (el.btnFile) {
    el.btnFile.disabled = !ready;
    el.btnFile.classList.toggle('on', mode === 'file');
    el.btnFile.setAttribute('aria-pressed', String(mode === 'file'));
  }
  [el.btnMicWelcome, el.btnFileWelcome, el.btnDemoWelcome].forEach((btn) => { if (btn) btn.disabled = !ready; });
  el.genreCards.forEach((card) => {
    card.disabled = !state.modelReady || state.audioStarting;
    const on = mode === 'demo' && audio.demoGenre === card.dataset.genre;
    card.classList.toggle('on', on);
    card.setAttribute('aria-pressed', String(on));
  });
  updateStopButton();
}

function updateResultUI() {
  const genre = state.genre;
  const color = genre ? GENRE_COLORS[genre] : '#6ee7ff';
  if (el.resultPill) {
    el.resultPill.style.setProperty('--genre-color', color);
    el.resultPill.classList.toggle('live', Boolean(genre && (audio.running || state.injected)));
  }
  if (el.genreVal) el.genreVal.textContent = genre ? GENRE_NAMES[genre] : '—';
  if (el.confVal) el.confVal.textContent = genre ? `${Math.round(state.conf * 100)}%` : '0%';
}

function updateTimeUI() {
  if (!el.timeVal) return;
  if (audio.running) state.elapsed = Math.max(0, (performance.now() - audio.startedAt) / 1000);
  const sec = Math.floor(state.elapsed);
  el.timeVal.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function updateSourceHint() {
  if (!el.sourceHint) return;
  let text = t('sourceIdle');
  if (audio.mode === 'mic') text = t('sourceMic');
  else if (audio.mode === 'file') text = t('sourceFile').replace('{name}', state.fileName || 'audio');
  else if (audio.mode === 'demo') text = t('sourceDemo').replace('{genre}', GENRE_NAMES[audio.demoGenre] || '');
  el.sourceHint.textContent = text;
}

function setView(view) {
  state.view = view;
  document.documentElement.dataset.view = view;
  el.welcome.hidden = view !== 'welcome';
  el.app.hidden = view !== 'app';
  updateControls();
}

/* ── Audio flows ───────────────────────────────────────────────────── */
function clearAnalysis() {
  state.features = new Float32Array(12);
  state.hidden = new Float32Array(16);
  state.outs = new Float32Array([0.25, 0.25, 0.25, 0.25]);
  state.smoothConf = [0.25, 0.25, 0.25, 0.25];
  state.genre = null;
  state.conf = 0;
  state.winnerIndex = -1;
  state.energy = 0;
  state.bass = 0;
  state.elapsed = 0;
  state.prevDb = null;
  state.injected = false;
  state.fileName = '';
  state.demoGenre = null;
  updateResultUI();
  updateFeatureUI();
  updateTimeUI();
}

function resetAudioState() {
  audio.stop();
  clearAnalysis();
  updateSourceHint();
  updateControls();
}

function onAudioStarted() {
  state.injected = false;
  state.prevDb = null;
  state.lastClassify = 0;
  state.features = new Float32Array(12);
  state.hidden = new Float32Array(16);
  state.outs = new Float32Array([0.25, 0.25, 0.25, 0.25]);
  state.smoothConf = [0.25, 0.25, 0.25, 0.25];
  state.genre = null;
  state.conf = 0;
  state.winnerIndex = -1;
  state.energy = 0;
  state.bass = 0;
  state.elapsed = 0;
  state.demoGenre = audio.mode === 'demo' ? audio.demoGenre : null;
  state.fileName = audio.mode === 'file' ? state.fileName : '';
  setView('app');
  updateSourceHint();
  updateControls();
  updateResultUI();
  updateFeatureUI();
  updateTimeUI();
}

const AUDIO_ERROR_KEYS = {
  unsupported: 'errUnsupported',
  denied: 'errDenied',
  nodevice: 'errNodevice',
  mic: 'errMic',
  decode: 'errDecode',
  file: 'errFile',
  demo: 'errDemo'
};

function handleAudioError(error, fallbackKey = 'errGeneric') {
  const key = (error && AUDIO_ERROR_KEYS[error.code]) || fallbackKey;
  showToast(t(key), 'error');
}

async function startMicFlow() {
  if (state.audioStarting || !state.modelReady) return;
  state.audioStarting = true;
  updateControls();
  try {
    await audio.startMic();
    onAudioStarted();
  } catch (error) {
    handleAudioError(error, 'errMic');
    resetAudioState();
  } finally {
    state.audioStarting = false;
    updateControls();
  }
}

async function startFileFlow(file) {
  if (!file || state.audioStarting || !state.modelReady) return;
  state.audioStarting = true;
  updateControls();
  try {
    await audio.startFile(file);
    state.fileName = file.name;
    onAudioStarted();
  } catch (error) {
    handleAudioError(error, 'errDecode');
    resetAudioState();
  } finally {
    state.audioStarting = false;
    updateControls();
  }
}

async function startDemoFlow(genre) {
  if (state.audioStarting || !state.modelReady) return;
  state.audioStarting = true;
  updateControls();
  try {
    await audio.startDemo(genre);
    onAudioStarted();
  } catch (error) {
    handleAudioError(error, 'errDemo');
    resetAudioState();
  } finally {
    state.audioStarting = false;
    updateControls();
  }
}

function stopAudio() {
  resetAudioState();
}

function handleAudioEnd() {
  clearAnalysis();
  showToast(t('fileFinished'), 'good');
  updateSourceHint();
  updateControls();
}

audio.onEnd = handleAudioEnd;

/* ── 3D scene ──────────────────────────────────────────────────────── */
function init3D() {
  if (!el.sceneCanvas) return;
  import('./scene3d.js').then(({ AudioNeuralScene3D }) => {
    scene3d = new AudioNeuralScene3D(el.sceneCanvas);
    el.sceneCanvas.addEventListener('scene-ready', () => {
      state.sceneReady = true;
      state.sceneFailed = false;
      document.documentElement.dataset['3d'] = 'on';
    });
    el.sceneCanvas.addEventListener('scene-error', () => {
      state.sceneReady = false;
      state.sceneFailed = true;
      document.documentElement.dataset['3d'] = 'off';
    });
    if (scene3d.failed) {
      state.sceneReady = false;
      state.sceneFailed = true;
      document.documentElement.dataset['3d'] = 'off';
    }
  }).catch(() => {
    state.sceneReady = false;
    state.sceneFailed = true;
    document.documentElement.dataset['3d'] = 'off';
  });
}

/* ── Main visualization loop ───────────────────────────────────────── */
function loop(now) {
  rafId = requestAnimationFrame(loop);
  const time = now / 1000;
  const reduceThrottle = reducedMotion && (now - lastReducedDraw < 100);
  if (reduceThrottle) return;
  lastReducedDraw = now;

  let frame = null;
  if (audio.running && state.modelReady) {
    frame = audio.sample();
    if (frame) {
      const db = frame.db;
      const td = frame.td;
      let sum = 0;
      for (let i = 0; i < td.length; i += 4) sum += td[i] * td[i];
      const rms = Math.min(1, Math.sqrt(sum / Math.max(1, td.length / 4)) * 3.2);
      const lowBins = Math.max(1, Math.floor(db.length * 0.06));
      let bassSum = 0;
      for (let i = 0; i < lowBins; i += 1) {
        const value = Number.isFinite(db[i]) ? db[i] : -100;
        bassSum += Math.max(0, (value + 90) / 90);
      }
      const bass = Math.min(1, bassSum / lowBins);
      state.energy = state.energy * 0.78 + rms * 0.22;
      state.bass = state.bass * 0.78 + bass * 0.22;

      if (now - audio.startedAt > 650 && now - state.lastClassify > 250) {
        state.lastClassify = now;
        const feats = extractFeatures(db, state.prevDb, td);
        state.prevDb = Float32Array.from(db);
        const res = classify(state.model, feats);
        state.features = feats;
        state.hidden = res.h;
        for (let k = 0; k < 4; k += 1) {
          state.smoothConf[k] += (res.outs[k] - state.smoothConf[k]) * 0.5;
        }
        let best = 0;
        for (let k = 1; k < 4; k += 1) {
          if (state.smoothConf[k] > state.smoothConf[best]) best = k;
        }
        state.outs = Float32Array.from(state.smoothConf);
        state.genre = GENRES[best];
        state.winnerIndex = best;
        state.conf = state.smoothConf[best];
        state.elapsed = Math.max(0, (now - audio.startedAt) / 1000);
        updateResultUI();
        updateFeatureUI();
        updateTimeUI();
      }
    }
  } else if (!audio.running && !state.modelReady) {
    state.energy = 0.05 + 0.03 * Math.sin(time * 1.2);
    state.bass = 0.04;
  } else if (!audio.running && !state.injected) {
    state.energy = 0.07 + 0.04 * Math.sin(time * 1.3);
    state.bass = 0.04 + 0.03 * Math.sin(time * 0.8);
  } else if (state.injected) {
    state.energy *= 0.94;
    state.bass *= 0.94;
  }

  const winner = state.winnerIndex >= 0 ? state.winnerIndex : 0;
  visualizer.drawSpectrum(frame ? frame.db : null, state.smoothConf, {
    time,
    running: audio.running,
    energy: state.energy,
    fallbackCore: state.sceneFailed,
    winnerIndex: state.winnerIndex
  });

  if (state.view === 'app' && now - lastNetworkDraw > 40) {
    lastNetworkDraw = now;
    visualizer.drawNetwork(state.features, state.hidden, state.outs, {
      time,
      running: audio.running
    });
  }

  if (scene3d) {
    scene3d.update({
      energy: state.energy,
      bass: state.bass,
      features: state.features,
      hidden: state.hidden,
      outs: state.outs,
      winnerIndex: winner,
      running: audio.running
    });
  }

  if (now - lastUiUpdate > 500) {
    lastUiUpdate = now;
    if (audio.running) updateTimeUI();
  }
}

/* ── Classification injection (tests / deterministic preview) ──────── */
function classifyFeatures(features, source = 'inject') {
  if (!state.modelReady || !state.model) return null;
  const res = classify(state.model, features);
  state.features = Float32Array.from(features);
  state.hidden = res.h;
  state.outs = res.outs;
  state.smoothConf = Array.from(res.outs);
  state.genre = res.genre;
  state.winnerIndex = res.index;
  state.conf = res.conf;
  state.injected = source === 'inject';
  state.energy = 0.6;
  state.bass = 0.5;
  updateResultUI();
  updateFeatureUI();
  return { genre: res.genre, conf: res.conf, outs: Array.from(res.outs), hidden: Array.from(res.h) };
}

/* ── Events ────────────────────────────────────────────────────────── */
function bindEvents() {
  const toggle = toggleLang;
  el.btnLangWelcome?.addEventListener('click', toggle);
  el.btnLang?.addEventListener('click', toggle);

  el.btnMicWelcome?.addEventListener('click', startMicFlow);
  el.btnFileWelcome?.addEventListener('click', () => el.fileInput.click());
  el.btnDemoWelcome?.addEventListener('click', () => startDemoFlow('rock'));

  el.btnMic?.addEventListener('click', startMicFlow);
  el.btnFile?.addEventListener('click', () => el.fileInput.click());
  el.btnStop?.addEventListener('click', stopAudio);
  el.fileInput?.addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) startFileFlow(file);
    event.target.value = '';
  });

  el.genreCards.forEach((card) => {
    card.addEventListener('click', () => {
      const genre = card.dataset.genre;
      if (audio.mode === 'demo' && audio.demoGenre === genre) stopAudio();
      else startDemoFlow(genre);
    });
  });

  el.btnHome?.addEventListener('click', () => {
    stopAudio();
    setView('welcome');
  });

  el.btnInfo?.addEventListener('click', openModal);
  el.modalBackdrop?.addEventListener('click', closeModal);
  el.modalClose?.addEventListener('click', closeModal);
  el.modalOk?.addEventListener('click', closeModal);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !el.modal.hidden) closeModal();
  });

  window.addEventListener('pagehide', () => {
    audio.stop();
    if (scene3d && scene3d.dispose) scene3d.dispose();
    cancelAnimationFrame(rafId);
  });
}

/* ── Init ──────────────────────────────────────────────────────────── */
function init() {
  createStars(el.stars);
  buildFeatureBars();
  bindEvents();
  applyLanguage();
  updateControls();
  startTraining();
  init3D();
  setInterval(() => syncFromStorage(), 1000);
  rafId = requestAnimationFrame(loop);
}

window.__audioNeural = {
  getState: () => ({
    view: state.view,
    training: { ...state.training },
    modelReady: state.modelReady,
    source: audio.mode,
    running: audio.running,
    demoGenre: audio.demoGenre,
    fileName: state.fileName,
    sceneReady: state.sceneReady,
    sceneFailed: state.sceneFailed,
    genre: state.genre,
    conf: state.conf,
    outs: Array.from(state.outs),
    features: Array.from(state.features),
    hidden: Array.from(state.hidden),
    energy: state.energy,
    bass: state.bass,
    elapsed: state.elapsed,
    lang: getLang(),
    injected: state.injected,
    contexts: audio.ctx ? audio.ctx.state : 'none'
  }),
  injectProfile: (genre) => {
    if (!GENRE_ORDER.includes(genre) || !state.model) return null;
    return classifyFeatures(Float32Array.from(PROFILES[genre].m), 'inject');
  },
  injectFeatures: (values) => {
    if (!state.model || !Array.isArray(values) || values.length !== 12) return null;
    const feats = Float32Array.from(values.map((v) => clamp(Number(v) || 0, 0, 1)));
    return classifyFeatures(feats, 'inject');
  },
  stop: stopAudio
};

init();
