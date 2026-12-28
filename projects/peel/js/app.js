/*
 * Peel — app controller.
 * State machine: home -> reading -> engine -> inference -> refine -> ready.
 * The photo never leaves the device: only local canvas + WASM work happens.
 */

import { engine, isEngineCached, isTapCached } from './engine.js';
import { chooseSamCandidate, decodeSamMask } from './sam.js';
import {
  brushDab,
  clamp,
  coverage,
  decontaminateRgba,
  guidedFilter,
  lumaGuide,
  matteToAlpha,
  resizeAlphaBilinear
} from './matte.js';
import {
  commitStroke,
  createRefineState,
  dabLive,
  radiusFor,
  resetRefine,
  undoStroke
} from './refine.js';
import {
  PREVIEW_EDGE,
  buildCutoutCanvas,
  buildExportBlob,
  downloadBlob,
  maxWorkingEdge,
  originalPreviewCanvas,
  paintBackdrop,
  outlineCanvasFromAlpha,
  downsampleAlpha,
  prepareWorkingImage,
  previewSize,
  samInputRgba,
  shareBlob,
  updateCutoutRect
} from './image.js';
import { applyI18n, normalizeLang, t } from './i18n.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const BACKDROP_KEYS = {
  transparent: 'backdropTransparent',
  night: 'backdropNight',
  ivory: 'backdropIvory',
  dusk: 'backdropDusk',
  aurora: 'backdropAurora'
};

const els = {};
const state = {
  lang: 'en',
  view: 'home',
  token: 0,
  busy: false,
  ready: false,
  file: null,
  procMode: 'busy',
  procStep: 'read',
  procMeter: null,
  procIndeterminate: false,
  procExtra: '',
  errorTitleKey: 'errGenericTitle',
  errorBodyKey: 'errGenericBody',
  errorRetryable: false,
  errorCancelKey: 'procChooseOther',
  errorCancelAction: 'pick',
  width: 0,
  height: 0,
  previewW: 0,
  previewH: 0,
  sourceRGBA: null,
  originalPreview: null,
  autoAlpha: null,
  refine: null,
  cutoutCanvas: null,
  outlinePreview: null,
  outlineValid: false,
  backdrop: 'transparent',
  sticker: false,
  compare: false,
  refineMode: false,
  brushMode: 'erase',
  brushSize: 0.07,
  drawing: false,
  activePointer: null,
  activeStroke: null,
  lastPoint: null,
  exporting: false,
  photoId: 0,
  tapMode: false,
  tapFallback: false,
  tapBusy: false,
  tapPreparing: false,
  tapStatus: 'idle',
  tapPercent: 0,
  tapSession: 0,
  samKey: null,
  samPreparing: null,
  pendingTap: null,
  tapPinAt: null
};

let stageCtx = null;
let samKeySeq = 0;
let deferredInstall = null;
let dragDepth = 0;
let dirtyRect = null;
let liveFrame = 0;

/* ── Small helpers ─────────────────────────────────────────────────────── */

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function toast(message) {
  if (window.ProjectShell && window.ProjectShell.toast) {
    window.ProjectShell.toast(message);
    return;
  }
  let el = document.getElementById('peelFallbackToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'peelFallbackToast';
    el.className = 'peel-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('is-visible'), 2400);
}

function announce(message) {
  if (els.liveStatus) els.liveStatus.textContent = message;
}

function currentLang() {
  const shellLang = window.ProjectShell && window.ProjectShell.getLang
    ? window.ProjectShell.getLang()
    : (window.__PROJECT_LANG__ || document.documentElement.lang || 'en');
  return normalizeLang(shellLang);
}

function announceKey(key) {
  announce(t(state.lang, key));
}

function announceMessage(key) {
  toast(t(state.lang, key));
}

/* ── Language ──────────────────────────────────────────────────────────── */

function refreshLang() {
  state.lang = currentLang();
  applyI18n(document, state.lang);
  refreshDynamicLabels();
}

function refreshDynamicLabels() {
  const lang = state.lang;
  if (els.stageCanvas) els.stageCanvas.setAttribute('aria-label', t(lang, 'stageLabel'));
  $$('.swatch').forEach((button) => {
    const label = t(lang, BACKDROP_KEYS[button.dataset.backdrop] || 'backdropTransparent');
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
  });
  if (els.backdropName) {
    els.backdropName.textContent = t(lang, BACKDROP_KEYS[state.backdrop] || 'backdropTransparent');
  }
  if (els.processing && !els.processing.hidden) renderProcessingUI();
  if (els.tapPanel && state.tapMode) renderTapPanel();
  updateStatusChip();
  syncBrushUI();
}

/* ── View / reset ──────────────────────────────────────────────────────── */

function showView(view) {
  state.view = view;
  els.homeView.hidden = view !== 'home';
  els.editorView.hidden = view !== 'editor';
  document.body.dataset.view = view;
}

function hideBrushCursor() {
  if (els.brushCursor) els.brushCursor.hidden = true;
}

function resetEditorState() {
  cancelAnimationFrame(liveFrame);
  liveFrame = 0;
  dirtyRect = null;
  state.busy = false;
  state.ready = false;
  state.file = null;
  state.width = 0;
  state.height = 0;
  state.previewW = 0;
  state.previewH = 0;
  state.sourceRGBA = null;
  state.originalPreview = null;
  state.autoAlpha = null;
  state.refine = null;
  state.cutoutCanvas = null;
  state.outlinePreview = null;
  state.outlineValid = false;
  state.backdrop = 'transparent';
  state.sticker = false;
  state.compare = false;
  state.refineMode = false;
  state.brushMode = 'erase';
  state.brushSize = 0.07;
  state.drawing = false;
  state.activePointer = null;
  state.activeStroke = null;
  state.lastPoint = null;
  state.exporting = false;
  state.photoId++;
  state.tapMode = false;
  state.tapFallback = false;
  state.tapBusy = false;
  state.tapPreparing = false;
  state.tapStatus = 'idle';
  state.tapPercent = 0;
  state.tapSession++;
  state.samKey = null;
  state.samPreparing = null;
  state.pendingTap = null;
  state.tapPinAt = null;
  state.procMode = 'busy';
  state.procMeter = null;
  state.procIndeterminate = false;
  state.procExtra = '';

  if (els.stageCanvas) {
    els.stageCanvas.width = 1;
    els.stageCanvas.height = 1;
    els.stageCanvas.style.width = '';
    els.stageCanvas.style.height = '';
  }
  if (els.processing) {
    els.processing.hidden = true;
    els.processing.classList.remove('is-error');
  }
  if (els.dock) els.dock.hidden = false;
  if (els.refinePanel) els.refinePanel.hidden = true;
  if (els.tapPanel) els.tapPanel.hidden = true;
  if (els.tapPin) els.tapPin.hidden = true;
  if (els.tapRetry) els.tapRetry.hidden = true;
  if (els.editorView) {
    els.editorView.classList.remove('is-busy', 'is-ready', 'is-refining', 'is-sticker', 'is-compare', 'is-tapping', 'has-error');
  }
  if (els.stage) els.stage.classList.remove('is-busy');
  if (els.saveBtn) els.saveBtn.disabled = false;
  if (els.shareBtn) els.shareBtn.disabled = false;
  if (els.saveBtn) els.saveBtn.removeAttribute('aria-busy');
  hideBrushCursor();
}

function goHome({ focusPick = false } = {}) {
  state.token++;
  resetEditorState();
  showView('home');
  refreshDynamicLabels();
  if (focusPick && els.pickBtn) {
    requestAnimationFrame(() => els.pickBtn.focus());
  }
}

/* ── Processing overlay ────────────────────────────────────────────────── */

function setBusyStep(step, { meter = null, indeterminate = false, extra = '' } = {}) {
  state.procMode = 'busy';
  state.procStep = step;
  state.procMeter = meter;
  state.procIndeterminate = indeterminate;
  state.procExtra = extra;
  renderProcessingUI();
}

function renderProcessingUI() {
  if (!els.processing) return;
  const lang = state.lang;
  els.processing.classList.toggle('is-error', state.procMode === 'error');
  if (state.procMode === 'busy') {
    const steps = {
      read: ['procReadTitle', 'procReadDetail'],
      engine: ['procEngineTitle', 'procEngineDetail'],
      init: ['procInitTitle', 'procInitDetail'],
      infer: ['procInferTitle', 'procInferDetail'],
      refine: ['procRefineTitle', 'procRefineDetail']
    };
    const [titleKey, detailKey] = steps[state.procStep] || steps.read;
    els.procTitle.textContent = t(lang, titleKey);
    let detail = t(lang, detailKey);
    if (state.procStep === 'engine' && state.procExtra) detail += ` · ${state.procExtra}`;
    els.procDetail.textContent = detail;
    els.procRing.hidden = false;
    els.procRing.classList.toggle('is-download', state.procStep === 'engine');
    els.procMeter.hidden = !(state.procMeter != null || state.procIndeterminate);
    els.procMeter.classList.toggle('is-indeterminate', !(state.procMeter != null));
    if (state.procMeter != null) {
      els.procMeter.setAttribute('aria-valuenow', String(state.procMeter));
      els.procFill.style.width = `${clamp(state.procMeter, 0, 100)}%`;
    } else {
      els.procMeter.removeAttribute('aria-valuenow');
      els.procFill.style.width = '';
    }
    els.procCancel.hidden = false;
    els.procCancel.textContent = t(lang, 'procCancel');
    els.procRetry.hidden = true;
  } else {
    els.procTitle.textContent = t(lang, state.errorTitleKey);
    els.procDetail.textContent = t(lang, state.errorBodyKey);
    els.procRing.hidden = true;
    els.procMeter.hidden = true;
    els.procRetry.hidden = !state.errorRetryable;
    els.procRetry.textContent = t(lang, 'procRetry');
    els.procCancel.hidden = false;
    els.procCancel.textContent = t(lang, state.errorCancelKey);
  }
}

function categorizeError(error) {
  const message = String((error && error.message) || error || '').toLowerCase();
  if (message === 'no-person') {
    return { title: 'errNoPersonTitle', body: 'errNoPersonBody', retry: false, cancelKey: 'procChooseOther', cancelAction: 'pick' };
  }
  if (message === 'too-large' || message === 'too-many-pixels') {
    return { title: 'errTooLargeTitle', body: 'errTooLargeBody', retry: false, cancelKey: 'procChooseOther', cancelAction: 'pick' };
  }
  if (message === 'decode-failed' || message === 'not-image' || message === 'empty-image' || message === 'encoding') {
    return { title: 'errDecodeTitle', body: 'errDecodeBody', retry: false, cancelKey: 'procChooseOther', cancelAction: 'pick' };
  }
  if (/fetch|http|engine|worker|model|wasm|onnx|not-ready|network|load|memory|allocat|abort/.test(message)) {
    return { title: 'errEngineTitle', body: 'errEngineBody', retry: true, cancelKey: 'procChooseOther', cancelAction: 'pick' };
  }
  return { title: 'errGenericTitle', body: 'errGenericBody', retry: true, cancelKey: 'procChooseOther', cancelAction: 'pick' };
}

function showProcessingError(error) {
  const mapped = categorizeError(error);
  state.busy = false;
  state.ready = false;
  state.procMode = 'error';
  state.errorTitleKey = mapped.title;
  state.errorBodyKey = mapped.body;
  state.errorRetryable = mapped.retry;
  state.errorCancelKey = mapped.cancelKey;
  state.errorCancelAction = mapped.cancelAction;
  els.editorView.classList.add('is-busy', 'has-error');
  els.editorView.classList.remove('is-ready', 'is-tapping', 'is-refining');
  els.stage.classList.add('is-busy');
  els.dock.hidden = true;
  els.refinePanel.hidden = true;
  els.tapPanel.hidden = true;
  els.tapPin.hidden = true;
  state.tapPinAt = null;
  els.processing.hidden = false;
  renderProcessingUI();
  updateStatusChip();
}

/* ── Automatic cutout pipeline ─────────────────────────────────────────── */

/**
 * Shared edge refinement: any raw alpha (MODNet matte or MobileSAM mask) is
 * aligned to the photo's real edges with the guided filter. Works on both
 * people (MODNet) and tapped objects (SAM), so every output gets the same look.
 */
function refineMaskAlpha(rgba, baseAlpha, width, height) {
  const n = width * height;
  const p = new Float32Array(n);
  for (let i = 0; i < n; i++) p[i] = baseAlpha[i] / 255;
  const guide = lumaGuide(rgba, n);
  const radius = Math.max(2, Math.min(28, Math.round(Math.min(width, height) * 0.008)));
  const refined = guidedFilter(guide, p, width, height, {
    radius,
    eps: 0.0022,
    subsample: 4,
    strength: 0.82
  });
  const alpha = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) alpha[i] = Math.round(clamp(refined[i]) * 255);
  return alpha;
}

function finishAlpha(rgba, width, height, result) {
  const raw = matteToAlpha(result.matte);
  const up = resizeAlphaBilinear(raw, result.width, result.height, width, height);
  return refineMaskAlpha(rgba, up, width, height);
}

function layoutPhotoFrame() {
  if (!els.stage || !els.stageCanvas) return;
  const cw = state.previewW || els.stageCanvas.width;
  const ch = state.previewH || els.stageCanvas.height;
  if (!(cw > 1 && ch > 1)) return;
  const availW = Math.max(80, els.stage.clientWidth - 18);
  const availH = Math.max(80, els.stage.clientHeight - 18);
  const scale = Math.min(availW / cw, availH / ch);
  els.stageCanvas.style.width = `${Math.max(40, Math.round(cw * scale))}px`;
  els.stageCanvas.style.height = `${Math.max(40, Math.round(ch * scale))}px`;
  if (state.tapPinAt && els.tapPin && !els.tapPin.hidden) placeTapPin(state.tapPinAt[0], state.tapPinAt[1]);
}

function paintBusyBackdrop() {
  if (!state.originalPreview || !els.stageCanvas) return;
  els.stageCanvas.width = state.originalPreview.width;
  els.stageCanvas.height = state.originalPreview.height;
  stageCtx = els.stageCanvas.getContext('2d');
  stageCtx.clearRect(0, 0, els.stageCanvas.width, els.stageCanvas.height);
  stageCtx.drawImage(state.originalPreview.canvas, 0, 0);
  layoutPhotoFrame();
}

/**
 * Publish a finished alpha map (from MODNet or a tap) as the new cutout:
 * cleans edge colours, resets the manual refine history and returns to the dock.
 */
function applyCutoutAlpha(autoAlpha) {
  if (!state.sourceRGBA) return;
  const width = state.width;
  const height = state.height;
  decontaminateRgba(state.sourceRGBA, autoAlpha, width, height);
  state.autoAlpha = autoAlpha;
  state.refine = createRefineState(autoAlpha, width, height);
  state.cutoutCanvas = buildCutoutCanvas(state.sourceRGBA, state.refine.work, width, height);

  state.ready = true;
  state.busy = false;
  state.tapMode = false;
  state.tapFallback = false;
  state.tapBusy = false;
  state.tapPreparing = false;
  state.pendingTap = null;
  state.tapPinAt = null;
  state.tapSession++;

  if (els.stageCanvas.width !== state.previewW || els.stageCanvas.height !== state.previewH) {
    els.stageCanvas.width = state.previewW;
    els.stageCanvas.height = state.previewH;
  }
  stageCtx = els.stageCanvas.getContext('2d');
  els.processing.hidden = true;
  els.processing.classList.remove('is-error');
  els.tapPanel.hidden = true;
  els.tapPin.hidden = true;
  els.stage.classList.remove('is-busy');
  els.editorView.classList.remove('is-busy', 'is-refining', 'is-tapping', 'has-error');
  els.editorView.classList.add('is-ready');
  els.dock.hidden = false;
  els.refinePanel.hidden = true;
  layoutPhotoFrame();

  invalidateOutline();
  syncDock();
  updateStatusChip();
  renderStage();
  syncBrushUI();
}

async function startWithFile(file) {
  if (!file) return;
  const runToken = ++state.token;
  resetEditorState();
  state.file = file;
  state.busy = true;
  showView('editor');
  els.editorView.classList.add('is-busy');
  els.dock.hidden = true;
  els.refinePanel.hidden = true;
  els.processing.hidden = false;
  els.stage.classList.add('is-busy');
  els.editorView.classList.remove('has-error');
  setBusyStep('read');
  updateStatusChip();
  await nextFrame();

  try {
    const prepared = await prepareWorkingImage(file, maxWorkingEdge());
    if (runToken !== state.token) return;
    const { width, height, rgba } = prepared;
    state.width = width;
    state.height = height;
    state.sourceRGBA = rgba;

    const preview = originalPreviewCanvas(rgba, width, height, PREVIEW_EDGE);
    state.originalPreview = preview;
    state.previewW = preview.width;
    state.previewH = preview.height;
    paintBusyBackdrop();

    const cached = await isEngineCached();
    if (runToken !== state.token) return;
    if (cached) {
      setBusyStep('init', { indeterminate: true });
    } else {
      setBusyStep('engine', { meter: 0, extra: '0%' });
    }
    await engine.load((progress) => {
      if (runToken !== state.token) return;
      if (progress.phase === 'download') {
        const pct = progress.total ? Math.min(100, Math.round((progress.loaded / progress.total) * 100)) : 0;
        setBusyStep('engine', { meter: pct, extra: `${pct}%` });
      } else if (progress.phase === 'cached' || progress.phase === 'init') {
        setBusyStep('init', { indeterminate: true });
      }
    });
    if (runToken !== state.token) return;

    setBusyStep('infer');
    await nextFrame();
    const result = await engine.run(rgba, width, height);
    if (runToken !== state.token) return;

    setBusyStep('refine');
    await nextFrame();
    const autoAlpha = finishAlpha(rgba, width, height, result);
    if (runToken !== state.token) return;
    if (coverage(autoAlpha) < 0.004) {
      // No person found: turn the dead end into Tap mode for dogs and objects.
      state.busy = false;
      updateEngineHint();
      enterTapMode({ fallback: true });
      return;
    }

    applyCutoutAlpha(autoAlpha);
    announce(t(state.lang, 'liveReady'));
    updateEngineHint();
  } catch (error) {
    if (runToken !== state.token) return;
    showProcessingError(error);
  }
}

function cancelProcessing() {
  if (state.procMode === 'error') {
    const pickNext = state.errorCancelAction === 'pick';
    goHome({ focusPick: false });
    if (pickNext) openFilePicker(false);
    return;
  }
  state.token++;
  announceKey('liveCancelled');
  goHome();
}

/* ── Stage rendering ───────────────────────────────────────────────────── */

function invalidateOutline() {
  state.outlineValid = false;
  state.outlinePreview = null;
}

function renderStage({ live = false } = {}) {
  if ((!state.ready && !state.tapMode) || !els.stageCanvas || !stageCtx) return;
  const { previewW: pw, previewH: ph } = state;
  stageCtx.setTransform(1, 0, 0, 1, 0, 0);
  stageCtx.clearRect(0, 0, pw, ph);
  stageCtx.imageSmoothingEnabled = true;
  stageCtx.imageSmoothingQuality = 'high';

  // While choosing with a tap, show the untouched original so any subject is visible.
  if (state.tapMode && state.originalPreview) {
    stageCtx.drawImage(state.originalPreview.canvas, 0, 0, pw, ph);
    return;
  }

  if (state.compare && state.originalPreview) {
    stageCtx.drawImage(state.originalPreview.canvas, 0, 0, pw, ph);
    return;
  }

  paintBackdrop(stageCtx, pw, ph, state.backdrop);

  if (state.sticker) {
    if (!state.outlineValid) {
      if (!(live && state.outlinePreview)) {
        const down = downsampleAlpha(state.refine.work, state.width, state.height, pw, ph);
        state.outlinePreview = outlineCanvasFromAlpha(down, pw, ph);
        state.outlineValid = true;
      }
    }
    if (state.outlinePreview) stageCtx.drawImage(state.outlinePreview, 0, 0);
  }

  if (state.cutoutCanvas) stageCtx.drawImage(state.cutoutCanvas, 0, 0, pw, ph);
}

function updateStatusChip() {
  if (!els.statusChip) return;
  let key = 'statusEmpty';
  if (state.tapMode) key = 'statusTap';
  else if (state.ready) {
    if (state.refineMode) key = 'statusRefining';
    else if (state.compare) key = 'statusCompare';
    else key = 'statusReady';
  }
  els.statusChip.textContent = t(state.lang, key);
  if (els.sizeChip) {
    if ((state.ready || state.tapMode) && state.width) {
      els.sizeChip.hidden = false;
      els.sizeChip.textContent = `${(state.width * state.height / 1e6).toFixed(1)} MP`;
    } else {
      els.sizeChip.hidden = true;
    }
  }
}

function syncDock() {
  $$('.swatch').forEach((button) => {
    const active = button.dataset.backdrop === state.backdrop;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  if (els.backdropName) {
    els.backdropName.textContent = t(state.lang, BACKDROP_KEYS[state.backdrop] || 'backdropTransparent');
  }
  if (els.compareBtn) els.compareBtn.setAttribute('aria-pressed', String(state.compare));
  if (els.stickerBtn) els.stickerBtn.setAttribute('aria-pressed', String(state.sticker));
  if (els.refineBtn) els.refineBtn.setAttribute('aria-pressed', String(state.refineMode));
  if (els.tapBtn) els.tapBtn.setAttribute('aria-pressed', String(state.tapMode));
  els.editorView.classList.toggle('is-sticker', state.sticker);
  els.editorView.classList.toggle('is-compare', state.compare);
  els.editorView.classList.toggle('is-refining', state.refineMode);
  els.editorView.classList.toggle('is-tapping', state.tapMode);
  els.editorView.classList.toggle('is-transparent', state.backdrop === 'transparent');
  updateStatusChip();
}

/* ── Backdrop / compare / sticker ──────────────────────────────────────── */

function setBackdrop(id) {
  if (!state.ready || state.refineMode || state.tapMode || !BACKDROP_KEYS[id]) return;
  state.backdrop = id;
  if (state.compare) state.compare = false;
  syncDock();
  renderStage();
}

function toggleCompare() {
  if (!state.ready || state.refineMode || state.tapMode) return;
  state.compare = !state.compare;
  syncDock();
  renderStage();
  announceKey(state.compare ? 'liveCompareOn' : 'liveCompareOff');
}

function toggleSticker() {
  if (!state.ready || state.refineMode || state.tapMode) return;
  state.sticker = !state.sticker;
  if (state.sticker) state.compare = false;
  invalidateOutline();
  syncDock();
  renderStage();
  announceKey(state.sticker ? 'liveStickerOn' : 'liveStickerOff');
}

/* ── Refine mode ───────────────────────────────────────────────────────── */

function syncBrushUI() {
  if (!els.refinePanel) return;
  $$('[data-brush-mode]', els.refinePanel).forEach((button) => {
    const active = button.dataset.brushMode === state.brushMode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  if (els.brushSize) els.brushSize.value = String(Math.round(state.brushSize * 100));
  if (els.brushSizeValue) els.brushSizeValue.textContent = `${Math.round(state.brushSize * 100)}%`;
  const hasStrokes = !!(state.refine && state.refine.strokes.length);
  if (els.undoBtn) els.undoBtn.disabled = !hasStrokes;
  if (els.resetBtn) els.resetBtn.disabled = !hasStrokes;
  if (els.brushCursor) els.brushCursor.dataset.mode = state.brushMode;
}

function enterRefine() {
  if (!state.ready || state.tapMode) return;
  state.refineMode = true;
  state.compare = false;
  els.dock.hidden = true;
  els.refinePanel.hidden = false;
  syncDock();
  syncBrushUI();
  renderStage();
  const active = els.refinePanel.querySelector('[data-brush-mode].is-active');
  if (active) active.focus();
  announce(t(state.lang, 'refineHint'));
}

function exitRefine() {
  if (!state.refineMode) return;
  flushLive();
  state.refineMode = false;
  state.drawing = false;
  state.activePointer = null;
  state.activeStroke = null;
  hideBrushCursor();
  els.refinePanel.hidden = true;
  els.dock.hidden = false;
  invalidateOutline();
  syncDock();
  syncBrushUI();
  renderStage();
  if (els.refineBtn) els.refineBtn.focus();
}

function rebuildCutout() {
  if (!state.refine) return;
  state.cutoutCanvas = buildCutoutCanvas(
    state.sourceRGBA,
    state.refine.work,
    state.width,
    state.height,
    state.cutoutCanvas || document.createElement('canvas')
  );
}

function doUndo() {
  if (!state.refine || !undoStroke(state.refine)) return;
  rebuildCutout();
  invalidateOutline();
  syncBrushUI();
  renderStage();
  announceKey('liveUndo');
}

function doReset() {
  if (!state.refine || (!state.refine.strokes.length && !state.refine.redo.length)) return;
  resetRefine(state.refine);
  rebuildCutout();
  invalidateOutline();
  syncBrushUI();
  renderStage();
  announceKey('liveReset');
}

/* ── Tap mode: dogs, objects and anything else ─────────────────────────── */

function placeTapPin(nx, ny) {
  if (!els.tapPin || !els.stageCanvas || !els.stage) return;
  const rect = els.stageCanvas.getBoundingClientRect();
  const stageRect = els.stage.getBoundingClientRect();
  state.tapPinAt = [nx, ny];
  els.tapPin.hidden = false;
  els.tapPin.style.left = `${rect.left - stageRect.left + nx * rect.width}px`;
  els.tapPin.style.top = `${rect.top - stageRect.top + ny * rect.height}px`;
}

function setTapState(kind, percent = 0) {
  state.tapStatus = kind;
  state.tapPercent = percent;
  if (state.tapMode) renderTapPanel();
}

function renderTapPanel() {
  if (!els.tapPanel) return;
  const lang = state.lang;
  els.tapTitle.textContent = t(lang, state.tapFallback ? 'tapTitleFallback' : 'tapTitle');
  let status = '';
  let working = false;
  let error = false;
  let ready = false;
  switch (state.tapStatus) {
    case 'download':
      status = t(lang, 'tapDownload', { percent: Math.round(state.tapPercent || 0) });
      working = true;
      break;
    case 'init':
      status = t(lang, 'tapInit');
      working = true;
      break;
    case 'embed':
      status = t(lang, 'tapEmbed');
      working = true;
      break;
    case 'decode':
      status = t(lang, 'tapDecode');
      working = true;
      break;
    case 'ready':
      status = t(lang, 'tapReady');
      ready = true;
      break;
    case 'invalid':
      status = t(lang, 'tapInvalid');
      break;
    case 'error':
      status = t(lang, 'tapError');
      error = true;
      break;
    default:
      status = t(lang, 'tapInit');
      working = true;
  }
  els.tapStatus.textContent = status;
  els.tapPanel.classList.toggle('is-working', working);
  els.tapPanel.classList.toggle('is-ready', ready);
  els.tapPanel.classList.toggle('is-error', error);
  els.tapRetry.hidden = !error;
}

function enterTapMode({ fallback = false } = {}) {
  if (!state.originalPreview || !state.sourceRGBA) return;
  if (!fallback && !state.ready) return;

  state.tapSession++;
  state.tapMode = true;
  state.tapFallback = !!fallback;
  state.tapBusy = false;
  state.pendingTap = null;
  state.tapPinAt = null;
  state.compare = false;
  if (state.refineMode) {
    state.refineMode = false;
    state.drawing = false;
    state.activePointer = null;
    state.activeStroke = null;
    hideBrushCursor();
  }

  state.tapStatus = 'loading';
  state.tapPercent = 0;
  els.tapPin.hidden = true;
  els.tapRetry.hidden = true;
  if (els.stageCanvas.width !== state.previewW || els.stageCanvas.height !== state.previewH) {
    els.stageCanvas.width = state.previewW;
    els.stageCanvas.height = state.previewH;
  }
  stageCtx = els.stageCanvas.getContext('2d');
  els.processing.hidden = true;
  els.processing.classList.remove('is-error');
  els.stage.classList.remove('is-busy');
  els.dock.hidden = true;
  els.refinePanel.hidden = true;
  els.tapPanel.hidden = false;
  els.editorView.classList.remove('is-busy', 'has-error', 'is-refining');
  if (!fallback) els.editorView.classList.add('is-ready');
  layoutPhotoFrame();
  syncDock();
  updateStatusChip();
  renderStage();
  renderTapPanel();
  announceKey(fallback ? 'liveTapNoPerson' : 'liveTapMode');
  prepareTapEmbeddings();
}

function prepareTapEmbeddings() {
  if (state.samKey) {
    if (state.tapMode) {
      setTapState('ready');
      flushPendingTap();
    }
    return Promise.resolve();
  }
  if (state.tapPreparing && state.samPreparing) return state.samPreparing;

  const photoId = state.photoId;
  const key = ++samKeySeq;
  state.tapPreparing = true;
  state.samKey = null;
  if (state.tapMode) setTapState('init');
  state.samPreparing = (async () => {
    try {
      const cached = await isTapCached();
      if (photoId !== state.photoId) return;
      if (state.tapMode) setTapState(cached ? 'init' : 'download', 0);
      await engine.loadSam((progress) => {
        if (photoId !== state.photoId || !state.tapMode) return;
        if (progress.phase === 'download') {
          const pct = progress.total ? Math.min(100, Math.round((progress.loaded / progress.total) * 100)) : 0;
          setTapState('download', pct);
        } else if (progress.phase === 'init') {
          setTapState('init');
        }
      });
      if (photoId !== state.photoId) return;
      if (state.tapMode) setTapState('embed');
      await nextFrame();
      const input = samInputRgba(state.originalPreview, state.width, state.height);
      await engine.samEmbed(key, input.rgba, input.width, input.height);
      if (photoId !== state.photoId) return;
      state.samKey = key;
      state.tapPreparing = false;
      if (state.tapMode) {
        setTapState('ready');
        if (state.pendingTap) flushPendingTap();
        else announce(t(state.lang, 'tapReady'));
      }
    } catch (error) {
      if (photoId !== state.photoId) return;
      state.tapPreparing = false;
      state.samKey = null;
      console.warn('[Peel] tap module failed', error);
      if (state.tapMode) {
        setTapState('error');
        announce(t(state.lang, 'tapError'));
      }
    }
  })();
  return state.samPreparing;
}

async function flushPendingTap() {
  if (!state.tapMode || state.tapBusy || !state.samKey || !state.pendingTap) return;
  const [nx, ny] = state.pendingTap;
  const key = state.samKey;
  const photoId = state.photoId;
  const session = state.tapSession;
  state.pendingTap = null;
  state.tapBusy = true;
  setTapState('decode');

  try {
    const result = await engine.samDecode(key, nx, ny);
    if (photoId !== state.photoId || session !== state.tapSession || !state.tapMode) return;

    const choice = chooseSamCandidate(result.logits, result.scores, result.rw, result.rh);
    if (!choice) {
      state.tapBusy = false;
      state.tapPinAt = null;
      els.tapPin.hidden = true;
      setTapState('invalid');
      announce(t(state.lang, 'tapInvalid'));
      return;
    }

    const baseAlpha = decodeSamMask(result.logits[choice.index], result.rw, result.rh, state.width, state.height);
    await nextFrame();
    if (photoId !== state.photoId || session !== state.tapSession || !state.tapMode) return;
    const refined = refineMaskAlpha(state.sourceRGBA, baseAlpha, state.width, state.height);
    if (coverage(refined) < 0.0015) {
      state.tapBusy = false;
      state.tapPinAt = null;
      els.tapPin.hidden = true;
      setTapState('invalid');
      announce(t(state.lang, 'tapInvalid'));
      return;
    }

    state.tapBusy = false;
    applyCutoutAlpha(refined);
    announceKey('liveTapApplied');
    if (els.tapBtn) els.tapBtn.focus({ preventScroll: true });
  } catch (error) {
    if (photoId !== state.photoId || session !== state.tapSession) return;
    state.tapBusy = false;
    state.samKey = null;
    state.tapPinAt = null;
    els.tapPin.hidden = true;
    console.warn('[Peel] tap decode failed', error);
    if (state.tapMode) {
      setTapState('error');
      announce(t(state.lang, 'tapError'));
    }
  }
}

function handleTapAt(nx, ny) {
  if (!state.tapMode || state.tapBusy || state.tapStatus === 'error') return;
  state.pendingTap = [nx, ny];
  placeTapPin(nx, ny);
  if (!state.samKey) {
    if (!state.tapPreparing) prepareTapEmbeddings();
    return;
  }
  flushPendingTap();
}

function cancelTapMode() {
  if (!state.tapMode) return;
  const returnToError = state.tapFallback && !state.ready;
  state.tapMode = false;
  state.tapFallback = false;
  state.tapSession++;
  state.tapBusy = false;
  state.pendingTap = null;
  state.tapPinAt = null;
  els.tapPin.hidden = true;
  els.tapPanel.hidden = true;
  els.tapRetry.hidden = true;
  els.editorView.classList.remove('is-tapping');

  if (returnToError) {
    state.ready = false;
    updateStatusChip();
    showProcessingError(new Error('no-person'));
    return;
  }
  if (state.ready) {
    els.dock.hidden = false;
    syncDock();
    syncBrushUI();
    updateStatusChip();
    renderStage();
    announceKey('liveTapBack');
    if (els.tapBtn) els.tapBtn.focus({ preventScroll: true });
  }
}

function retryTapPreparation() {
  if (!state.tapMode) return;
  state.samKey = null;
  state.tapPreparing = false;
  state.samPreparing = null;
  state.pendingTap = null;
  state.tapPinAt = null;
  els.tapPin.hidden = true;
  setTapState('init');
  prepareTapEmbeddings();
}

/* ── Brush pointer handling ────────────────────────────────────────────── */

function pointFromEvent(event) {
  const rect = els.stageCanvas.getBoundingClientRect();
  return {
    x: clamp((event.clientX - rect.left) / Math.max(1, rect.width)),
    y: clamp((event.clientY - rect.top) / Math.max(1, rect.height)),
    rect
  };
}

function markDirty(x0, y0, x1, y1) {
  if (!dirtyRect) dirtyRect = { x0, y0, x1, y1 };
  else {
    dirtyRect.x0 = Math.min(dirtyRect.x0, x0);
    dirtyRect.y0 = Math.min(dirtyRect.y0, y0);
    dirtyRect.x1 = Math.max(dirtyRect.x1, x1);
    dirtyRect.y1 = Math.max(dirtyRect.y1, y1);
  }
}

function scheduleLiveFlush() {
  if (liveFrame) return;
  liveFrame = requestAnimationFrame(() => {
    liveFrame = 0;
    flushLive();
  });
}

function flushLive() {
  if (liveFrame) {
    cancelAnimationFrame(liveFrame);
    liveFrame = 0;
  }
  if (dirtyRect && state.cutoutCanvas && state.refine) {
    updateCutoutRect(
      state.cutoutCanvas,
      state.sourceRGBA,
      state.refine.work,
      state.width,
      state.height,
      Math.floor(dirtyRect.x0) - 2,
      Math.floor(dirtyRect.y0) - 2,
      Math.ceil(dirtyRect.x1) + 2,
      Math.ceil(dirtyRect.y1) + 2
    );
    dirtyRect = null;
    renderStage({ live: true });
  }
}

function updateBrushCursor(event) {
  if (!state.refineMode || !state.ready || !els.brushCursor) {
    hideBrushCursor();
    return;
  }
  const rect = els.stageCanvas.getBoundingClientRect();
  const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  if (!inside) {
    hideBrushCursor();
    return;
  }
  const stageRect = els.stage.getBoundingClientRect();
  const diameter = Math.max(8, state.brushSize * Math.min(rect.width, rect.height));
  els.brushCursor.hidden = false;
  els.brushCursor.style.width = `${diameter}px`;
  els.brushCursor.style.height = `${diameter}px`;
  els.brushCursor.style.left = `${event.clientX - stageRect.left}px`;
  els.brushCursor.style.top = `${event.clientY - stageRect.top}px`;
  els.brushCursor.dataset.mode = state.brushMode;
}

function onCanvasPointerDown(event) {
  if (state.tapMode) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    const point = pointFromEvent(event);
    handleTapAt(point.x, point.y);
    return;
  }
  if (!state.refineMode || !state.ready || state.drawing || !state.refine) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  const point = pointFromEvent(event);
  const stroke = { mode: state.brushMode, size: state.brushSize, points: [[point.x, point.y]] };
  state.drawing = true;
  state.activePointer = event.pointerId;
  state.activeStroke = stroke;
  state.lastPoint = [point.x, point.y];
  try { els.stageCanvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }

  const radius = radiusFor(stroke.size, state.width, state.height);
  const px = point.x * state.width;
  const py = point.y * state.height;
  brushDab(state.refine.work, state.width, state.height, px, py, radius, stroke.mode);
  markDirty(px - radius, py - radius, px + radius, py + radius);
  flushLive();
}

function onCanvasPointerMove(event) {
  updateBrushCursor(event);
  if (!state.drawing || event.pointerId !== state.activePointer || !state.refine || !state.activeStroke) return;
  event.preventDefault();
  const point = pointFromEvent(event);
  const last = state.lastPoint;
  const minMove = Math.max(1, radiusFor(state.brushSize, state.width, state.height) * 0.12);
  const dx = (point.x - last[0]) * state.width;
  const dy = (point.y - last[1]) * state.height;
  if (Math.hypot(dx, dy) < minMove) return;

  const stroke = state.activeStroke;
  dabLive(state.refine, last, [point.x, point.y], stroke.size, stroke.mode);
  stroke.points.push([point.x, point.y]);
  state.lastPoint = [point.x, point.y];
  const radius = radiusFor(stroke.size, state.width, state.height);
  markDirty(
    Math.min(last[0], point.x) * state.width - radius,
    Math.min(last[1], point.y) * state.height - radius,
    Math.max(last[0], point.x) * state.width + radius,
    Math.max(last[1], point.y) * state.height + radius
  );
  scheduleLiveFlush();
}

function finishStroke(event) {
  if (!state.drawing || event.pointerId !== state.activePointer) return;
  const stroke = state.activeStroke;
  state.drawing = false;
  state.activePointer = null;
  state.activeStroke = null;
  state.lastPoint = null;
  try { els.stageCanvas.releasePointerCapture(event.pointerId); } catch { /* ignore */ }
  if (stroke && stroke.points.length && state.refine) {
    flushLive();
    commitStroke(state.refine, stroke);
    invalidateOutline();
    syncBrushUI();
    renderStage();
    announceKey('liveStroke');
  }
}

/* ── Export ────────────────────────────────────────────────────────────── */

async function performExport(mode) {
  if (!state.ready || state.exporting || !state.refine || state.tapMode) return;
  state.exporting = true;
  if (els.saveBtn) { els.saveBtn.disabled = true; els.saveBtn.setAttribute('aria-busy', mode === 'save' ? 'true' : 'false'); }
  if (els.shareBtn) els.shareBtn.disabled = true;
  const saveLabel = $('#saveBtnLabel');
  const originalLabel = saveLabel ? saveLabel.textContent : '';
  if (mode === 'save' && saveLabel) saveLabel.textContent = t(state.lang, 'saving');
  await nextFrame();
  try {
    const built = await buildExportBlob({
      cutoutCanvas: state.cutoutCanvas,
      workAlpha: state.refine.work,
      width: state.width,
      height: state.height,
      backdrop: state.backdrop,
      sticker: state.sticker
    });
    if (mode === 'save') {
      downloadBlob(built.blob, built.fileName);
      toast(t(state.lang, 'toastSaved'));
    } else {
      const result = await shareBlob(built.blob, built.fileName);
      if (result === 'shared') {
        toast(t(state.lang, 'toastShared'));
      } else if (result !== 'cancelled') {
        downloadBlob(built.blob, built.fileName);
        toast(t(state.lang, 'toastShareFallback'));
      }
    }
  } catch (error) {
    console.error('[Peel] export failed', error);
    toast(t(state.lang, 'toastExportError'));
  } finally {
    state.exporting = false;
    if (els.saveBtn) { els.saveBtn.disabled = false; els.saveBtn.removeAttribute('aria-busy'); }
    if (els.shareBtn) els.shareBtn.disabled = false;
    if (saveLabel) saveLabel.textContent = t(state.lang, 'actionSave') || originalLabel;
  }
}

/* ── Install / engine hint / service worker ────────────────────────────── */

async function updateEngineHint() {
  if (!els.engineHint) return;
  try {
    els.engineHint.hidden = await isEngineCached();
  } catch {
    els.engineHint.hidden = false;
  }
}

function initInstall() {
  if (!els.installBtn) return;
  const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (standalone) {
    els.installBtn.hidden = true;
    return;
  }
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) els.installBtn.hidden = false;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstall = event;
    els.installBtn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    els.installBtn.hidden = true;
  });
  els.installBtn.addEventListener('click', async () => {
    if (deferredInstall) {
      const promptEvent = deferredInstall;
      deferredInstall = null;
      try {
        await promptEvent.prompt();
        if (promptEvent.userChoice) await promptEvent.userChoice;
      } catch { /* ignore */ }
      els.installBtn.hidden = true;
      return;
    }
    if (els.installSheet && typeof els.installSheet.showModal === 'function') {
      if (!els.installSheet.open) els.installSheet.showModal();
    }
  });
  if (els.installClose && els.installSheet) {
    els.installClose.addEventListener('click', () => {
      if (typeof els.installSheet.close === 'function') els.installSheet.close();
      else els.installSheet.removeAttribute('open');
    });
    els.installSheet.addEventListener('click', (event) => {
      if (event.target === els.installSheet) {
        if (typeof els.installSheet.close === 'function') els.installSheet.close();
      }
    });
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('sw.js', { scope: './' }).catch((error) => {
      console.warn('[Peel] service worker registration failed', error);
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

/* ── File intake ───────────────────────────────────────────────────────── */

function openFilePicker(camera = false) {
  const input = camera ? els.cameraInput : els.fileInput;
  if (input) input.click();
}

function handleIncomingFile(file) {
  if (!file) return;
  startWithFile(file);
}

function firstImageFile(list) {
  const files = Array.from(list || []);
  return files.find((file) => file && file.type && file.type.startsWith('image/')) || files[0] || null;
}

function onDragEnter(event) {
  if (!event.dataTransfer || !Array.from(event.dataTransfer.types || []).includes('Files')) return;
  event.preventDefault();
  dragDepth++;
  if (els.dropOverlay) els.dropOverlay.hidden = false;
}

function onDragOver(event) {
  if (!event.dataTransfer || !Array.from(event.dataTransfer.types || []).includes('Files')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
}

function onDragLeave(event) {
  if (!event.dataTransfer || !Array.from(event.dataTransfer.types || []).includes('Files')) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0 && els.dropOverlay) els.dropOverlay.hidden = true;
}

function onDrop(event) {
  if (!event.dataTransfer) return;
  event.preventDefault();
  dragDepth = 0;
  if (els.dropOverlay) els.dropOverlay.hidden = true;
  const file = firstImageFile(event.dataTransfer.files);
  if (file) handleIncomingFile(file);
}

function onPaste(event) {
  const data = event.clipboardData;
  if (!data) return;
  const items = data.items ? Array.from(data.items) : [];
  let file = null;
  for (const item of items) {
    if (item.kind === 'file' && item.type && item.type.startsWith('image/')) {
      file = item.getAsFile();
      if (file) break;
    }
  }
  if (!file && data.files && data.files.length) file = firstImageFile(data.files);
  if (!file) return;
  event.preventDefault();
  handleIncomingFile(file);
}

/* ── Wiring ────────────────────────────────────────────────────────────── */

function cacheElements() {
  const ids = [
    'homeView', 'editorView', 'fileInput', 'cameraInput', 'pickBtn', 'cameraBtn',
    'dropGlass', 'dropOverlay', 'engineHint', 'installBtn', 'installSheet', 'installClose',
    'stage', 'photoFrame', 'stageCanvas', 'statusChip', 'sizeChip', 'changeBtn',
    'processing', 'procRing', 'procTitle', 'procDetail', 'procMeter', 'procFill',
    'procCancel', 'procRetry', 'dock', 'backdropName', 'tapBtn', 'refineBtn', 'compareBtn',
    'stickerBtn', 'shareBtn', 'saveBtn', 'refinePanel', 'tapPanel', 'tapTitle', 'tapStatus',
    'tapRetry', 'tapCancel', 'tapBadge', 'tapPin', 'brushSize', 'brushSizeValue',
    'undoBtn', 'resetBtn', 'doneBtn', 'brushCursor', 'liveStatus'
  ];
  for (const id of ids) els[id] = document.getElementById(id);
  els.refinePanel = document.getElementById('refinePanel');
}

function bindEvents() {
  els.pickBtn.addEventListener('click', () => openFilePicker(false));
  els.cameraBtn.addEventListener('click', () => openFilePicker(true));
  els.fileInput.addEventListener('change', () => {
    const file = els.fileInput.files && els.fileInput.files[0];
    els.fileInput.value = '';
    if (file) handleIncomingFile(file);
  });
  els.cameraInput.addEventListener('change', () => {
    const file = els.cameraInput.files && els.cameraInput.files[0];
    els.cameraInput.value = '';
    if (file) handleIncomingFile(file);
  });
  els.changeBtn.addEventListener('click', () => openFilePicker(false));

  els.procCancel.addEventListener('click', cancelProcessing);
  els.procRetry.addEventListener('click', () => {
    if (state.file) startWithFile(state.file);
  });

  $$('.swatch').forEach((button) => {
    button.addEventListener('click', () => setBackdrop(button.dataset.backdrop));
  });
  els.tapBtn.addEventListener('click', () => enterTapMode());
  els.refineBtn.addEventListener('click', enterRefine);
  els.compareBtn.addEventListener('click', toggleCompare);
  els.stickerBtn.addEventListener('click', toggleSticker);
  els.tapCancel.addEventListener('click', cancelTapMode);
  els.tapRetry.addEventListener('click', retryTapPreparation);
  els.saveBtn.addEventListener('click', () => performExport('save'));
  els.shareBtn.addEventListener('click', () => performExport('share'));

  $$('[data-brush-mode]', els.refinePanel).forEach((button) => {
    button.addEventListener('click', () => {
      state.brushMode = button.dataset.brushMode === 'restore' ? 'restore' : 'erase';
      syncBrushUI();
    });
  });
  els.brushSize.addEventListener('input', () => {
    state.brushSize = clamp(Number(els.brushSize.value) / 100, 0.02, 0.16);
    if (els.brushSizeValue) els.brushSizeValue.textContent = `${Math.round(state.brushSize * 100)}%`;
  });
  els.undoBtn.addEventListener('click', doUndo);
  els.resetBtn.addEventListener('click', doReset);
  els.doneBtn.addEventListener('click', exitRefine);

  els.stageCanvas.addEventListener('pointerdown', onCanvasPointerDown);
  els.stageCanvas.addEventListener('pointermove', onCanvasPointerMove);
  els.stageCanvas.addEventListener('pointerup', finishStroke);
  els.stageCanvas.addEventListener('pointercancel', finishStroke);
  els.stageCanvas.addEventListener('lostpointercapture', finishStroke);
  els.stageCanvas.addEventListener('pointerleave', () => {
    if (!state.drawing) hideBrushCursor();
  });

  window.addEventListener('dragenter', onDragEnter);
  window.addEventListener('dragover', onDragOver);
  window.addEventListener('dragleave', onDragLeave);
  window.addEventListener('drop', onDrop);
  window.addEventListener('paste', onPaste);

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;
    if (event.key === 'Escape') {
      if (state.tapMode) {
        cancelTapMode();
        return;
      }
      if (state.refineMode) {
        exitRefine();
        return;
      }
      if (state.compare) {
        state.compare = false;
        syncDock();
        renderStage();
      }
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's' && state.view === 'editor' && state.ready && !state.tapMode) {
      event.preventDefault();
      performExport('save');
    }
  });

  window.addEventListener('project:langchange', refreshLang);
  window.addEventListener('resize', layoutPhotoFrame);
  if (typeof ResizeObserver !== 'undefined' && els.stage) {
    try { new ResizeObserver(layoutPhotoFrame).observe(els.stage); } catch { /* ignore */ }
  }
}

function init() {
  cacheElements();
  refreshLang();
  bindEvents();
  initInstall();
  registerServiceWorker();
  updateEngineHint();
  showView('home');
  // Expose a tiny read-only hook for the automated browser checks.
  window.__peel = {
    getState: () => ({
      view: state.view,
      ready: state.ready,
      busy: state.busy,
      width: state.width,
      height: state.height,
      backdrop: state.backdrop,
      sticker: state.sticker,
      compare: state.compare,
      refineMode: state.refineMode,
      outlineValid: state.outlineValid,
      tapMode: state.tapMode,
      tapFallback: state.tapFallback,
      tapBusy: state.tapBusy,
      tapPreparing: state.tapPreparing,
      tapStatus: state.tapStatus,
      tapPercent: state.tapPercent,
      samKey: !!state.samKey,
      strokes: state.refine ? state.refine.strokes.length : 0
    })
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
