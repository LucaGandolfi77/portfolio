/* Fashion Detect — Liquid Glass Atelier bootstrap: local CLIP worker, stage, palette, history */
import { DEFAULT_LABELS, LABEL_PRESETS, MODEL_APPROX_MB, PRODUCTS, PRODUCT_BY_ID, STATE_ART } from './config.js';
import { detect, initLang, getLang, t, applyStatic as applyI18n } from './i18n.js';
import {
  profile, getSettings, setSettings, addScan, removeScan, clearHistory, resetProfile
} from './storage.js';
import {
  normalizeLabels, buildRequestLabels, parseAnalysis, displayLabel
} from './labels.js';
import { paletteFromImage, colorName } from './palette.js';
import { createVisionClient } from './vision.js';
import { createAtelierStage } from './stage.js';
import * as glass from './glass.js';
import {
  toast, modalConfirm, applyStatic, renderPresets, setLabelsValue, setAnalyzeEnabled, setAnalyzing,
  setModelStatus, setProgress, setAnalyzeError, renderMiniPalette, showPreview, clearPreview,
  renderResults, renderSavedScan, renderHistory, esc
} from './ui.js';

const $ = (id) => document.getElementById(id);
const DEMO_ORDER = ['p-dress', 'p-sneakers', 'p-jacket', 'p-jeans'];
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_SIDE = 1024;

let vision = null;
let stage = null;
let analyzing = false;
let pendingImage = null;
let currentResult = null;
let currentScanId = null;
let viewingScanId = null;
let demoIndex = -1;

function lang() { return getLang(); }

/* ------------------------------------------------------------------ stage */

function syncStage(state) {
  try { stage?.setState(state); } catch (e) {}
}

/* ------------------------------------------------------------------ image helpers */

function dataUrlFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read error'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image error'));
    img.src = src;
  });
}

function normalizeImage(img) {
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  const maxSide = Math.max(w0, h0);
  const scale = maxSide > MAX_IMAGE_SIDE ? MAX_IMAGE_SIDE / maxSide : 1;
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b0f22';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);

  const tw = 200;
  const th = Math.max(1, Math.round((h0 / Math.max(1, w0)) * tw));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = tw;
  thumbCanvas.height = Math.min(300, th);
  const tctx = thumbCanvas.getContext('2d');
  tctx.fillStyle = '#0b0f22';
  tctx.fillRect(0, 0, thumbCanvas.width, thumbCanvas.height);
  tctx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
  const thumb = thumbCanvas.toDataURL('image/jpeg', 0.62);

  return { dataUrl, thumb, width: w0, height: h0, scaledWidth: w, scaledHeight: h };
}

async function setPendingFromImage(img, kind) {
  const normalized = normalizeImage(img);
  const palette = paletteFromImage(img, 6);
  pendingImage = { ...normalized, palette, kind };
  viewingScanId = null;
  currentResult = null;
  currentScanId = null;
  setAnalyzeError('', '');
  showPreview({ src: normalized.dataUrl, kind, width: normalized.width, height: normalized.height, alt: t('imageReady') });
  renderMiniPalette(palette, lang());
  setAnalyzeEnabled(true);
  renderResults(null, lang());
  uiRenderHistory();
  syncStage('scanning');
}

function clearPhoto() {
  pendingImage = null;
  currentResult = null;
  currentScanId = null;
  viewingScanId = null;
  clearPreview();
  setAnalyzeEnabled(false);
  setAnalyzeError('', '');
  renderResults(null, lang());
  uiRenderHistory();
  syncStage('idle');
}

async function handleFile(file) {
  if (!file) return;
  if (!String(file.type || '').startsWith('image/')) { toast(t('photoInvalid')); return; }
  if (file.size > MAX_FILE_BYTES) { toast(t('photoTooBig')); return; }
  try {
    const dataUrl = await dataUrlFromFile(file);
    const img = await loadImageElement(dataUrl);
    await setPendingFromImage(img, 'photo');
  } catch (e) {
    toast(t('photoInvalid'));
  }
}

async function loadDemo() {
  if (!DEMO_ORDER.length) return;
  demoIndex = (demoIndex + 1) % DEMO_ORDER.length;
  const product = PRODUCT_BY_ID[DEMO_ORDER[demoIndex]];
  if (!product) return;
  try {
    const img = await loadImageElement(product.img);
    await setPendingFromImage(img, 'demo');
  } catch (e) {
    toast(t('photoInvalid'));
  }
}

/* ------------------------------------------------------------------ vision worker */

function bindVision(client) {
  return createVisionClient({
    onStatus(status) {
      if (status === 'loading') {
        setModelStatus('loading', t('modelLoading'));
        setProgress(true, 0, t('modelWarming'));
      } else if (status === 'error') {
        setModelStatus('error', t('modelError'));
        setProgress(false);
      }
    },
    onProgress(pct) {
      if (vision?.ready) return;
      setModelStatus('loading', t('modelLoading'));
      setProgress(true, pct, t('modelProgress', { pct }));
    },
    onReady() {
      setModelStatus('ready', t('modelReady'));
      setProgress(false, 100, t('modelCached'));
      $('retryModelBtn')?.classList.add('hidden');
    },
    onError(message) {
      setModelStatus('error', t('modelError'));
      setProgress(false);
      setAnalyzeError(t('modelErrorTitle'), t('modelErrorHint') + (message ? ` (${message})` : ''));
      syncStage('error');
    }
  });
}

function getVision() {
  if (!vision) {
    vision = bindVision();
  }
  return vision;
}

function dropVision() {
  if (vision) {
    try { vision.dispose(); } catch (e) {}
    vision = null;
  }
}

async function ensureModel() {
  if (vision?.ready) return;
  if (navigator.onLine === false && !vision?.ready) {
    $('retryModelBtn')?.classList.remove('hidden');
    const err = new Error(t('offlineError'));
    err.name = 'OfflineError';
    throw err;
  }
  const client = getVision();
  try {
    await client.load();
  } catch (error) {
    dropVision();
    $('retryModelBtn')?.classList.remove('hidden');
    if (error.name !== 'OfflineError') error.name = 'ModelError';
    throw error;
  }
}

async function analyze() {
  if (analyzing) return;
  if (!pendingImage) { toast(t('noPhoto')); return; }
  const input = $('labelsInput');
  const labels = normalizeLabels(input?.value || DEFAULT_LABELS.join(','));
  if (!labels.length) { toast(t('noLabels')); return; }
  setSettings({ labels: labels.join(', '), preset: currentPresetId(labels) });

  analyzing = true;
  setAnalyzeError('', '');
  setAnalyzing(true);
  setAnalyzeEnabled(false);
  syncStage('analyzing');
  try {
    await ensureModel();
    const built = buildRequestLabels(labels, PRODUCTS);
    const rows = await vision.classify(pendingImage.dataUrl, built.labels);
    if (!rows.length) throw new Error(t('analyzeErrorEmpty'));
    const parsed = parseAnalysis(rows, { userLabels: labels, products: PRODUCTS, topK: 5 });
    if (!parsed.top) throw new Error(t('analyzeErrorEmpty'));
    const palette = pendingImage.palette || [];
    const scan = addScan({
      id: `scan-${Date.now().toString(36)}`,
      t: Date.now(),
      topLabel: parsed.top.label,
      topScore: parsed.top.score,
      topPct: parsed.top.pct,
      confidence: parsed.confidence,
      labels: parsed.labels,
      palette,
      product: parsed.products[0]?.product.id || '',
      productPct: parsed.products[0]?.pct || 0,
      thumb: pendingImage.thumb
    });
    currentResult = { ...parsed, palette };
    currentScanId = scan?.id || null;
    viewingScanId = null;
    renderResults(currentResult, lang());
    uiRenderHistory();
    syncStage('result');
    toast(t('scanDone'));
  } catch (error) {
    const offline = error?.name === 'OfflineError' || (navigator.onLine === false && !vision?.ready);
    if (offline) {
      setModelStatus('error', t('modelError'));
      setProgress(false);
      setAnalyzeError(t('modelErrorTitle'), t('offlineError'));
    } else {
      const title = error?.name === 'ModelError' ? t('modelErrorTitle') : t('analyzeError');
      const detail = error?.message ? String(error.message) : t('modelErrorHint');
      const msg = title === t('modelErrorTitle') ? `${t('modelErrorHint')} (${detail})` : `${t('analyzeError')} (${detail})`;
      setAnalyzeError(title, msg);
    }
    setProgress(false);
    syncStage('error');
  } finally {
    analyzing = false;
    setAnalyzing(false);
    setAnalyzeEnabled(!!pendingImage);
  }
}

/* ------------------------------------------------------------------ labels & presets */

function currentPresetId(labels) {
  const key = labels.join(',');
  const found = LABEL_PRESETS.find((p) => normalizeLabels(p.labels).join(',') === key);
  return found ? found.id : 'custom';
}

function refreshPresets() {
  const active = getSettings().preset || 'all';
  renderPresets(LABEL_PRESETS, active, lang());
  bindPresetButtons();
}

function bindPresetButtons() {
  const box = $('labelPresets');
  box?.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.onclick = () => {
      const preset = LABEL_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (!preset) return;
      setLabelsValue(preset.labels.join(', '));
      setSettings({ labels: preset.labels.join(', '), preset: preset.id });
      renderPresets(LABEL_PRESETS, preset.id, lang());
      bindPresetButtons();
    };
  });
}

function onLabelsEdited() {
  const value = $('labelsInput')?.value || '';
  setSettings({ labels: value, preset: currentPresetId(normalizeLabels(value)) });
  renderPresets(LABEL_PRESETS, currentPresetId(normalizeLabels(value)), lang());
  bindPresetButtons();
}

/* ------------------------------------------------------------------ history */

function uiRenderHistory() {
  renderHistory(profile.history, lang());
  const box = $('historyList');
  box?.querySelectorAll('[data-view-scan]').forEach((btn) => {
    btn.addEventListener('click', () => viewScan(btn.dataset.viewScan));
  });
  box?.querySelectorAll('[data-remove-scan]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      handleRemoveScan(btn.dataset.removeScan);
    });
  });
  if (viewingScanId) {
    box?.querySelector(`[data-scan="${CSS.escape(viewingScanId)}"]`)?.classList.add('is-active');
  }
}

function viewScan(id) {
  const scan = profile.history.find((s) => s.id === id);
  if (!scan) return;
  viewingScanId = id;
  currentScanId = null;
  currentResult = null;
  pendingImage = null;
  setAnalyzeEnabled(false);
  setAnalyzeError('', '');
  showPreview({ src: scan.thumb, kind: 'photo', width: 0, height: 0, alt: displayLabel(scan.topLabel, lang()) });
  renderMiniPalette(scan.palette || [], lang());
  renderSavedScan(scan, lang());
  syncStage('result');
  uiRenderHistory();
}

function handleRemoveScan(id) {
  if (!removeScan(id)) return;
  if (viewingScanId === id) {
    viewingScanId = null;
    if (!currentResult) {
      clearPreview();
      setAnalyzeEnabled(!!pendingImage);
      renderResults(null, lang());
      syncStage('idle');
    }
  }
  if (currentScanId === id) currentScanId = null;
  uiRenderHistory();
  toast(t('historyRemoved'));
}

async function handleClearHistory() {
  if (!profile.history.length) return;
  const ok = await modalConfirm({ title: t('confirmClearHistory'), confirmLabel: t('clearAll'), cancelLabel: t('cancel'), danger: true });
  if (!ok) return;
  clearHistory();
  viewingScanId = null;
  currentScanId = null;
  if (!pendingImage) syncStage('idle');
  uiRenderHistory();
  toast(t('historyCleared'));
}

/* ------------------------------------------------------------------ language / UI refresh */

function rerenderForLang() {
  applyStatic(document);
  applyI18n(document);
  refreshPresets();
  if (viewingScanId) {
    const scan = profile.history.find((s) => s.id === viewingScanId);
    if (scan) renderSavedScan(scan, lang());
  } else if (currentResult) {
    renderResults(currentResult, lang());
  }
  uiRenderHistory();
  if (pendingImage) renderMiniPalette(pendingImage.palette, lang());
  if ($('previewImg')?.getAttribute('src')) {
    const kind = pendingImage ? pendingImage.kind : 'photo';
    const dims = pendingImage ? t('dimensions', { w: pendingImage.width, h: pendingImage.height }) : '';
    if ($('previewKind')) $('previewKind').textContent = kind === 'demo' ? t('demoLabel') : t('photoLabel');
    if ($('previewDims')) $('previewDims').textContent = dims;
  }
  if (!analyzing) {
    setAnalyzing(false);
    setAnalyzeEnabled(!!pendingImage);
  }
  const st = $('modelStatus')?.dataset.state || 'idle';
  const map = { idle: 'modelIdle', loading: 'modelLoading', ready: 'modelReady', error: 'modelError' };
  setModelStatus(st, t(map[st] || 'modelIdle'));
}

/* ------------------------------------------------------------------ wiring */

function bindEvents() {
  const fileInput = $('fileInput');
  $('pickBtn')?.addEventListener('click', () => fileInput?.click());
  $('cameraBtn')?.addEventListener('click', () => fileInput?.click());
  $('demoBtn')?.addEventListener('click', () => { loadDemo(); });
  $('clearPhotoBtn')?.addEventListener('click', () => clearPhoto());
  fileInput?.addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) handleFile(file);
    event.target.value = '';
  });

  const zone = $('dropZone');
  if (zone) {
    zone.addEventListener('dragover', (event) => {
      event.preventDefault();
      zone.classList.add('is-drag');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('is-drag'));
    zone.addEventListener('drop', (event) => {
      event.preventDefault();
      zone.classList.remove('is-drag');
      const file = event.dataTransfer?.files?.[0];
      if (file) handleFile(file);
    });
    zone.addEventListener('keydown', (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && !event.target.closest('button') && !pendingImage) {
        event.preventDefault();
        fileInput?.click();
      }
    });
  }

  $('analyzeBtn')?.addEventListener('click', () => { analyze(); });
  $('analyzeRetryBtn')?.addEventListener('click', () => { analyze(); });
  $('retryModelBtn')?.addEventListener('click', () => {
    dropVision();
    setAnalyzeError('', '');
    ensureModel().then(() => {
      if (pendingImage) analyze();
    }).catch(() => {});
  });
  $('clearHistory')?.addEventListener('click', () => { handleClearHistory(); });
  $('labelsInput')?.addEventListener('change', onLabelsEdited);
  $('labelsInput')?.addEventListener('blur', onLabelsEdited);

  window.addEventListener('fashiondetect:langchange', () => rerenderForLang());
  window.addEventListener('online', () => setOffline(false));
  window.addEventListener('offline', () => setOffline(true));
  document.addEventListener('visibilitychange', () => {
    stage?.setActive(document.visibilityState !== 'hidden');
  });
}

function setOffline(offline) {
  $('offlineBar')?.classList.toggle('hidden', !offline);
  document.body.classList.toggle('is-offline', !!offline);
}

function boot() {
  initLang(detect());
  setOffline(navigator.onLine === false);
  applyStatic(document);
  applyI18n(document);

  stage = createAtelierStage({
    stageEl: $('atelierStage'),
    artEl: $('atelierArt'),
    imgEl: $('atelierModel'),
    hintEl: $('stageHint'),
    onMode: (mode) => { document.body.dataset.stage = mode; },
    onState: (state) => { document.body.dataset.atelierState = state; }
  });

  const settings = getSettings();
  setLabelsValue(settings.labels || DEFAULT_LABELS.join(', '));
  refreshPresets();
  bindPresetButtons();
  setModelStatus('idle', t('modelIdle'));
  setProgress(false);
  bindEvents();
  uiRenderHistory();
  setAnalyzeEnabled(false);
  renderResults(null, lang());

  window.addEventListener('pagehide', () => dropVision());
  requestAnimationFrame(() => glass.enhance(document));
}

boot();

/* Test / debug hook */
window.__fashion = {
  get state() {
    return {
      lang: lang(),
      hasImage: !!pendingImage,
      kind: pendingImage?.kind || (viewingScanId ? 'saved' : null),
      palette: pendingImage?.palette || [],
      analyzing,
      result: currentResult,
      viewingScanId,
      history: profile.history.slice(),
      settings: { ...profile.settings },
      stats: { ...profile.stats },
      modelStatus: vision?.status || 'idle',
      modelReady: !!vision?.ready,
      stageEngine: stage?.mode() || 'still',
      stageState: $('atelierStage')?.dataset.state || 'idle',
      analyzeDisabled: !!$('analyzeBtn')?.disabled,
      errorVisible: !$('analyzeError')?.classList.contains('hidden'),
      progressVisible: !$('modelProgress')?.classList.contains('hidden')
    };
  },
  analyze,
  loadDemo,
  clearPhoto,
  viewScan,
  handleRemoveScan,
  handleClearHistory,
  onLabelsEdited,
  get profile() { return profile; },
  setPendingFromImage,
  reset: () => { resetProfile(); }
};
