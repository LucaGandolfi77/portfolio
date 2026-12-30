/**
 * app.js — Coloring Studio controller: canvas editor, templates, photo modes,
 * Blender scene, local preferences and PWA registration.
 */

import {
  BUILTIN_TEMPLATES,
  CATEGORY_ORDER
} from './templates-builtin.js';
import {
  HistoryStack,
  MAX_HISTORY,
  clamp,
  filterTemplates,
  floodFillPixels,
  formatExportName,
  grayscaleImageData,
  hexToRgb,
  hslToHex,
  normalizeHex,
  sobelOutlineImageData,
  validateImageFile
} from './editor.js';
import {
  SETTINGS_KEY,
  loadFavorites,
  loadSettings,
  rememberColor,
  rememberTemplate,
  saveSettings,
  toggleFavorite
} from './storage.js';
import { createScene, STILLS } from './scene.js';
import { saveArtwork, loadArtwork, clearArtwork } from './autosave.js';
import {
  applyStatic,
  getLang,
  initLang,
  setLang,
  t,
  templateName
} from './i18n.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const W = 1000;
const H = 1000;

const PALETTE = [
  '#e63946', '#ff7b00', '#ffb703', '#ffd166', '#90be6d', '#38b000',
  '#06d6a0', '#00d4ff', '#4895ef', '#3a86ff', '#5e60ce', '#7209b7',
  '#b5179e', '#f72585', '#ff5d8f', '#ff8fab', '#f4cbaa', '#8b5e34',
  '#9ef01a', '#caf7cf', '#7ec8e3', '#8d99ae', '#343a40', '#111111'
];

const ICONS = {
  image:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
  download:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>',
  fill:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2a2 2 0 0 0 2.8 0L19 11z"/><path d="m5 2 5 5"/><path d="M2 13h15"/><path d="M20.5 15.5c1 1.6 1.5 2.8 1.5 3.5a2 2 0 1 1-4 0c0-.7.5-1.9 1.5-3.5l.5-.8.5.8z"/></svg>',
  brush:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 14.5 4 20s2.5.5 3.5-.5L13 14"/><path d="M13 14 20.3 6.7a2.4 2.4 0 0 0-3.4-3.4L9.5 10.7"/><path d="M8.5 15.5c1.7.2 3.3 1.8 3.5 3.5"/></svg>',
  rainbow:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18a9 9 0 0 1 18 0"/><path d="M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M10 18a2 2 0 0 1 4 0"/></svg>',
  spray:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="9" width="8" height="12" rx="2"/><path d="M7 9V6h4v3M9 6V3h3"/><path d="M16 7h.01M19 4h.01M20 9h.01M17 11h.01M21 13h.01M18 16h.01"/></svg>',
  eraser:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4L14 4a2 2 0 0 1 2.8 0l4.2 4.2a2 2 0 0 1 0 2.8L10 21z"/><path d="m10 8 6 6"/><path d="M7 21h14"/></svg>',
  undo:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  redo:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>',
  trash:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  shuffle:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  star:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.9z"/></svg>',
  history:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  rotateRight:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7h-9a5 5 0 0 0 0 10h6"/><path d="m16 3 4 4-4 4"/></svg>',
  eyedropper:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4z"/></svg>'
};

const SCENE_KEYS = {
  idle: 'sceneStateIdle',
  active: 'sceneStateActive',
  saved: 'sceneStateSaved',
  error: 'sceneStateError'
};

const SAVE_KEYS = { saving: 'autosaveSaving', saved: 'autosaveSaved', error: 'autosaveError' };

const history = new HistoryStack(MAX_HISTORY);

const state = {
  settings: loadSettings(),
  favorites: loadFavorites(),
  tool: 'fill',
  color: '#e63946',
  size: 28,
  tolerance: 32,
  currentTpl: 'smiley',
  category: 'All',
  favoritesOnly: false,
  recentOnly: false,
  tplQuery: '',
  photoImg: null,
  photoUrl: '',
  photoName: '',
  photoFile: null,
  photoMode: 'original',
  drawing: false,
  last: null,
  paintId: null,
  rbHue: 0,
  scene: null,
  sceneState: 'idle',
  sceneTimer: 0,
  toastTimer: 0,
  fitFrame: 0,
  restoreToken: 0,
  saveStatus: 'saved',
  restoring: true,
  restored: false,
  saveTimer: 0,
  savingPromise: null
};

const TEMPLATES = {};
for (const [key, template] of Object.entries(BUILTIN_TEMPLATES)) {
  TEMPLATES[key] = template;
}
const LIBRARY = window.COLORING_LIBRARY || {};
for (const [key, template] of Object.entries(LIBRARY)) {
  TEMPLATES[key] = {
    icon: template.icon || '🎨',
    name: template.name,
    category: template.category || 'Patterns',
    paths: template.paths,
    draw(ctx, s) {
      const paths = pathCache.get(key) || template.paths.map((d) => new Path2D(d));
      if (!pathCache.has(key)) pathCache.set(key, paths);
      ctx.save();
      ctx.scale(s / 1000, s / 1000);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      paths.forEach((path) => ctx.fill(path));
      paths.forEach((path) => ctx.stroke(path));
      ctx.restore();
    }
  };
}

const pathCache = new Map();
const thumbnailCache = new Map();
let canvas;
let ctx;

/* -------------------------------------------------------------------------- */
/* Utility                                                                    */
/* -------------------------------------------------------------------------- */

function icon(name) {
  return ICONS[name] || ICONS.star;
}

function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((node) => {
    node.innerHTML = icon(node.dataset.icon);
  });
}

function toast(message) {
  const el = $('#toast');
  if (!el || !message) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.classList.remove('is-visible'), 1900);
}

function flashScene(next, ms = 0) {
  clearTimeout(state.sceneTimer);
  state.sceneTimer = 0;
  state.sceneState = next;
  state.scene?.setState(next);
  updateSceneLabel();
  if (ms > 0) {
    state.sceneTimer = setTimeout(() => {
      state.sceneTimer = 0;
      state.sceneState = 'idle';
      state.scene?.setState('idle');
      updateSceneLabel();
    }, ms);
  }
}

function updateSceneLabel() {
  const label = $('#sceneStateLabel');
  if (!label) return;
  label.dataset.state = state.sceneState;
  label.textContent = t(SCENE_KEYS[state.sceneState] || SCENE_KEYS.idle);
}

/* -------------------------------------------------------------------------- */
/* Autosave                                                                   */
/* -------------------------------------------------------------------------- */

function setSaveChip(status = 'saved') {
  state.saveStatus = status;
  const chip = $('#saveChip');
  if (!chip) return;
  chip.dataset.state = status;
  chip.textContent = t(SAVE_KEYS[status] || SAVE_KEYS.saved);
}

function scheduleAutosave(delay = 620) {
  if (state.restoring) return;
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    state.saveTimer = 0;
    saveAutosaveNow();
  }, delay);
}

async function saveAutosaveNow() {
  if (state.restoring || !canvas) return false;
  setSaveChip('saving');
  try {
    await saveArtwork({
      dataUrl: snapshotCanvas(),
      isPhoto: Boolean(state.photoImg),
      template: state.currentTpl,
      photoName: state.photoName,
      photoMode: state.photoMode,
      photoBlob: state.photoFile || null,
      updated: Date.now()
    });
    setSaveChip('saved');
    return true;
  } catch (error) {
    setSaveChip('error');
    return false;
  }
}

function flushAutosave() {
  if (!state.saveTimer) return;
  clearTimeout(state.saveTimer);
  state.saveTimer = 0;
  saveAutosaveNow();
}

/* -------------------------------------------------------------------------- */
/* Canvas base & photo                                                        */
/* -------------------------------------------------------------------------- */

function renderBase() {
  if (!ctx) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  if (state.photoImg) {
    drawPhoto();
  } else if (TEMPLATES[state.currentTpl]) {
    ctx.save();
    TEMPLATES[state.currentTpl].draw(ctx, W);
    ctx.restore();
  }
  ctx.restore();
}

function drawPhoto() {
  const img = state.photoImg;
  if (!img) return;
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.min(W / iw, H / ih);
  const dw = Math.max(1, Math.round(iw * scale));
  const dh = Math.max(1, Math.round(ih * scale));
  const dx = (W - dw) / 2;
  const dy = (H - dh) / 2;
  if (state.photoMode === 'original') {
    ctx.drawImage(img, dx, dy, dw, dh);
    return;
  }
  const temp = document.createElement('canvas');
  temp.width = dw;
  temp.height = dh;
  const tc = temp.getContext('2d', { willReadFrequently: true });
  if (!tc) return;
  tc.drawImage(img, 0, 0, dw, dh);
  const source = tc.getImageData(0, 0, dw, dh);
  const out = state.photoMode === 'gray'
    ? grayscaleImageData(source)
    : sobelOutlineImageData(source, { threshold: 0.1, strength: 2.4 });
  tc.putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), 0, 0);
  ctx.drawImage(temp, dx, dy, dw, dh);
}

function clearPhoto() {
  if (state.photoUrl) {
    try { URL.revokeObjectURL(state.photoUrl); } catch (error) { /* ignore */ }
  }
  state.photoUrl = '';
  state.photoImg = null;
  state.photoName = '';
  state.photoFile = null;
  state.photoMode = 'original';
  const group = $('#photoGroup');
  if (group) group.hidden = true;
  updatePhotoModeUi();
}

function updatePhotoModeUi() {
  for (const button of $$('.coloring-pmode')) {
    const active = button.dataset.pmode === state.photoMode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function setPhotoMode(mode) {
  if (!state.photoImg) return;
  if (!['original', 'gray', 'edges'].includes(mode) || mode === state.photoMode) return;
  state.photoMode = mode;
  state.settings.photoMode = mode;
  saveSettings(state.settings);
  updatePhotoModeUi();
  renderBase();
  commitHistory();
  flashScene('active', 450);
}

function loadPhotoFile(file, opts = {}) {
  const validation = validateImageFile(file);
  if (!validation.ok) {
    if (!opts.silent) {
      const key = validation.code === 'IMAGE_SIZE' ? 'photoSize'
        : validation.code === 'EMPTY' ? 'photoEmpty' : 'photoType';
      toast(t(key));
      flashScene('error', 2200);
    }
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (state.photoUrl) {
        try { URL.revokeObjectURL(state.photoUrl); } catch (error) { /* ignore */ }
      }
      state.photoUrl = url;
      state.photoImg = img;
      state.photoName = file.name || 'photo';
      state.photoFile = file;
      state.photoMode = opts.photoMode || 'original';
      state.settings.photoMode = state.photoMode;
      saveSettings(state.settings);
      const group = $('#photoGroup');
      if (group) group.hidden = false;
      updatePhotoModeUi();
      updatePageHeader();
      renderBase();
      if (!opts.skipHistory) commitHistory();
      renderTemplateBar();
      if (!opts.silent) {
        flashScene('active', 700);
        toast(t('photoLoaded'));
      }
      resolve(true);
    };
    img.onerror = () => {
      try { URL.revokeObjectURL(url); } catch (error) { /* ignore */ }
      if (!opts.silent) {
        toast(t('photoError'));
        flashScene('error', 2200);
      }
      resolve(false);
    };
    img.src = url;
  });
}

/* -------------------------------------------------------------------------- */
/* History                                                                    */
/* -------------------------------------------------------------------------- */

function snapshotCanvas() {
  return canvas.toDataURL('image/png');
}

function commitHistory() {
  history.push(snapshotCanvas());
  updateHistoryButtons();
  scheduleAutosave();
}

function updateHistoryButtons() {
  const undo = $('#undoBtn');
  const redo = $('#redoBtn');
  if (undo) undo.disabled = !history.canUndo;
  if (redo) redo.disabled = !history.canRedo;
}

function drawSnapshot(data) {
  return new Promise((resolve) => {
    if (!data) { resolve(false); return; }
    const token = ++state.restoreToken;
    const img = new Image();
    img.onload = () => {
      if (token !== state.restoreToken) { resolve(false); return; }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
      ctx.restore();
      updateHistoryButtons();
      resolve(true);
    };
    img.onerror = () => resolve(false);
    img.src = data;
  });
}

function restoreSnapshot(data) {
  if (!data) return;
  drawSnapshot(data).then((ok) => {
    if (ok) scheduleAutosave();
  });
}

function undo() {
  const data = history.undo();
  if (!data) return;
  restoreSnapshot(data);
  updateHistoryButtons();
}

function redo() {
  const data = history.redo();
  if (!data) return;
  restoreSnapshot(data);
  updateHistoryButtons();
}

/* -------------------------------------------------------------------------- */
/* Tools, colors, sliders                                                     */
/* -------------------------------------------------------------------------- */

function setTool(tool) {
  if (!['fill', 'brush', 'rainbow', 'spray', 'eraser', 'eyedropper'].includes(tool)) return;
  state.tool = tool;
  state.settings.tool = tool;
  saveSettings(state.settings);
  updateToolUi();
}

function updateToolUi() {
  for (const button of $$('.coloring-tool')) {
    const active = button.dataset.tool === state.tool;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  const tolRow = $('#tolRow');
  if (tolRow) tolRow.hidden = state.tool !== 'fill';
  const ring = $('#ring');
  if (ring && (state.tool === 'fill' || state.tool === 'eyedropper')) ring.style.display = 'none';
}

function setColor(value, options = {}) {
  const hex = normalizeHex(value);
  if (!hex) return;
  state.color = hex;
  state.settings.color = hex;
  if (options.remember !== false) rememberColor(state.settings, hex);
  if (options.persist !== false) saveSettings(state.settings);
  const custom = $('#customColor');
  if (custom && custom.value !== hex) custom.value = hex;
  state.scene?.setColor(hex);
  renderPalette();
  renderRecentColors();
}

function renderPalette() {
  const el = $('#palette');
  if (!el) return;
  el.replaceChildren();
  for (const hex of PALETTE) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'coloring-swatch' + (hex === state.color ? ' is-active' : '');
    button.dataset.color = hex;
    button.style.setProperty('--sw', hex);
    button.setAttribute('aria-label', hex);
    button.setAttribute('aria-pressed', String(hex === state.color));
    button.title = hex;
    el.append(button);
  }
}

function renderRecentColors() {
  const wrap = $('#recentWrap');
  const list = $('#recentColors');
  if (!wrap || !list) return;
  const colors = Array.isArray(state.settings.recentColors) ? state.settings.recentColors : [];
  wrap.hidden = colors.length === 0;
  list.replaceChildren();
  for (const hex of colors) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'coloring-swatch coloring-swatch--recent' + (hex === state.color ? ' is-active' : '');
    button.dataset.color = hex;
    button.style.setProperty('--sw', hex);
    button.setAttribute('aria-label', hex);
    button.setAttribute('aria-pressed', String(hex === state.color));
    button.title = hex;
    list.append(button);
  }
}

function updateSliderUi() {
  const sizeR = $('#sizeR');
  const tolR = $('#tolR');
  const sizeV = $('#sizeV');
  const tolV = $('#tolV');
  if (sizeR) sizeR.value = String(state.size);
  if (tolR) tolR.value = String(state.tolerance);
  if (sizeV) sizeV.textContent = String(state.size);
  if (tolV) tolV.textContent = String(state.tolerance);
}

/* -------------------------------------------------------------------------- */
/* Templates                                                                  */
/* -------------------------------------------------------------------------- */

function populateCategories() {
  const select = $('#tplCategory');
  if (!select) return;
  select.replaceChildren();
  for (const category of CATEGORY_ORDER) {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = t('category' + category);
    select.append(option);
  }
  select.value = state.category;
}

function thumbnailFor(key) {
  if (thumbnailCache.has(key)) return thumbnailCache.get(key);
  const temp = document.createElement('canvas');
  temp.width = 128;
  temp.height = 128;
  const tctx = temp.getContext('2d');
  let url = '';
  if (tctx && TEMPLATES[key]) {
    tctx.fillStyle = '#fff';
    tctx.fillRect(0, 0, 128, 128);
    try {
      TEMPLATES[key].draw(tctx, 128);
      url = temp.toDataURL('image/png');
    } catch (error) {
      url = '';
    }
  }
  thumbnailCache.set(key, url);
  return url;
}

function activeFilterCategory() {
  if (state.favoritesOnly) return 'Favorites';
  if (state.recentOnly) return 'Recent';
  return state.category;
}

function visibleTemplateKeys() {
  return filterTemplates(TEMPLATES, {
    category: activeFilterCategory(),
    query: state.tplQuery,
    favorites: state.favorites,
    recent: state.settings.recentTemplates
  });
}

function updateFilterToggles() {
  const favorites = $('#favoritesToggle');
  const recent = $('#recentToggle');
  if (favorites) favorites.setAttribute('aria-pressed', String(state.favoritesOnly));
  if (recent) recent.setAttribute('aria-pressed', String(state.recentOnly));
}

function renderTemplateBar() {
  const bar = $('#tplBar');
  const count = $('#tplCount');
  const empty = $('#tplEmpty');
  if (!bar) return;
  const keys = visibleTemplateKeys();
  if (count) count.textContent = keys.length === 1 ? t('templateCountOne') : t('templateCount', { n: keys.length });
  if (empty) empty.hidden = keys.length > 0;
  updateFilterToggles();
  bar.replaceChildren();
  for (const key of keys) {
    const template = TEMPLATES[key];
    if (!template) continue;
    const favorite = state.favorites.includes(key);
    const item = document.createElement('div');
    item.className = 'coloring-tplitem' + (key === state.currentTpl && !state.photoImg ? ' is-active' : '');
    item.setAttribute('role', 'listitem');
    item.dataset.tpl = key;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'coloring-tpl';
    button.dataset.tpl = key;
    button.setAttribute('aria-pressed', String(key === state.currentTpl && !state.photoImg));
    const thumbUrl = thumbnailFor(key);
    if (thumbUrl) {
      const img = document.createElement('img');
      img.className = 'coloring-tpl__thumb';
      img.src = thumbUrl;
      img.width = 56;
      img.height = 56;
      img.alt = '';
      img.loading = 'lazy';
      img.draggable = false;
      button.append(img);
    }
    const label = document.createElement('span');
    label.className = 'coloring-tpl__name';
    label.textContent = templateName(key, template.name);
    button.append(label);

    const fav = document.createElement('button');
    fav.type = 'button';
    fav.className = 'coloring-tpl__fav';
    fav.dataset.fav = key;
    fav.setAttribute('aria-pressed', String(favorite));
    fav.setAttribute('aria-label', `${t(favorite ? 'favoriteRemove' : 'favoriteAdd')} ${templateName(key, template.name)}`);
    fav.title = t(favorite ? 'favoriteRemove' : 'favoriteAdd');
    fav.innerHTML = icon('star');

    item.append(button, fav);
    bar.append(item);
  }
}

function updatePageHeader() {
  const iconEl = $('#currentIcon');
  const nameEl = $('#currentName');
  if (!iconEl || !nameEl) return;
  if (state.photoImg) {
    iconEl.textContent = '📷';
    nameEl.textContent = t('photoLabel');
    return;
  }
  const template = TEMPLATES[state.currentTpl] || TEMPLATES.smiley;
  iconEl.textContent = template.icon || '🎨';
  nameEl.textContent = templateName(state.currentTpl, template.name);
  const card = $('.coloring-stage-card');
  if (card) card.dataset.template = state.currentTpl;
}

function selectTemplate(key) {
  if (!TEMPLATES[key]) return;
  state.currentTpl = key;
  clearPhoto();
  rememberTemplate(state.settings, key);
  saveSettings(state.settings);
  updatePageHeader();
  renderTemplateBar();
  renderBase();
  commitHistory();
  flashScene('active', 420);
  if (key === 'mandala') toast(t('mandalaNew'));
}

function toggleFavoriteUi(key) {
  if (!key) return;
  state.favorites = toggleFavorite(key);
  const active = state.favorites.includes(key);
  renderTemplateBar();
  toast(t(active ? 'favoriteOn' : 'favoriteOff'));
}

function setCategory(category) {
  state.category = CATEGORY_ORDER.includes(category) ? category : 'All';
  state.favoritesOnly = false;
  state.recentOnly = false;
  state.settings.category = state.category;
  saveSettings(state.settings);
  const select = $('#tplCategory');
  if (select) select.value = state.category;
  renderTemplateBar();
}

/* -------------------------------------------------------------------------- */
/* Drawing                                                                    */
/* -------------------------------------------------------------------------- */

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height)
  };
}

function floodFillAt(x, y) {
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  if (sx < 0 || sy < 0 || sx >= W || sy >= H) return { filled: false, count: 0 };
  const image = ctx.getImageData(0, 0, W, H);
  const fillRgb = hexToRgb(state.color) || [0, 0, 0];
  const result = floodFillPixels(image.data, W, H, sx, sy, fillRgb, state.tolerance);
  if (result.filled) ctx.putImageData(image, 0, 0);
  return result;
}

function paintColor(forceColor) {
  if (forceColor) return forceColor;
  if (state.tool === 'rainbow') {
    state.rbHue = (state.rbHue + 2.2) % 360;
    return hslToHex(state.rbHue, 95, 55);
  }
  if (state.tool === 'eraser') return '#ffffff';
  return state.color;
}

function drawStrokeSegment(from, to, first, forceColor) {
  if (state.tool === 'spray') {
    sprayAt(to);
    return;
  }
  const paint = paintColor(forceColor);
  ctx.strokeStyle = paint;
  ctx.fillStyle = paint;
  ctx.lineWidth = state.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (first) {
    ctx.beginPath();
    ctx.arc(to.x, to.y, state.size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
}

function sprayAt(point) {
  const count = Math.round(state.size * 1.4);
  ctx.fillStyle = state.color;
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * state.size;
    ctx.globalAlpha = 0.2 + Math.random() * 0.4;
    ctx.beginPath();
    ctx.arc(
      point.x + Math.cos(angle) * radius,
      point.y + Math.sin(angle) * radius,
      0.7 + Math.random() * 1.4,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function moveRing(e) {
  const ring = $('#ring');
  if (!ring) return;
  if (state.tool === 'fill' || state.tool === 'eyedropper' || e.pointerType === 'touch') {
    ring.style.display = 'none';
    return;
  }
  const wrap = $('#canvasWrap');
  if (!wrap) return;
  const cr = canvas.getBoundingClientRect();
  const wr = wrap.getBoundingClientRect();
  const diameter = state.size * (cr.width / W);
  ring.style.width = diameter + 'px';
  ring.style.height = diameter + 'px';
  ring.style.left = (e.clientX - wr.left) + 'px';
  ring.style.top = (e.clientY - wr.top) + 'px';
  ring.style.display = 'block';
}

function onPointerDown(e) {
  if (e.isPrimary === false) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch (error) { /* ignore */ }
  const point = canvasPoint(e);
  if (state.tool === 'eyedropper') {
    const sx = Math.max(0, Math.min(W - 1, Math.floor(point.x)));
    const sy = Math.max(0, Math.min(H - 1, Math.floor(point.y)));
    const pixel = ctx.getImageData(sx, sy, 1, 1).data;
    const hex = '#' + [pixel[0], pixel[1], pixel[2]].map(v => v.toString(16).padStart(2, '0')).join('');
    setColor(hex);
    flashScene('active', 300);
    toast(t('colorPicked', { hex }));
    return;
  }
  if (state.tool === 'fill') {
    const result = floodFillAt(point.x, point.y);
    if (result.filled) {
      commitHistory();
      flashScene('active', 350);
    }
    return;
  }
  state.drawing = true;
  state.paintId = e.pointerId;
  state.last = point;
  if (state.tool === 'rainbow') state.rbHue = Math.random() * 360;
  drawStrokeSegment(point, point, true);
  flashScene('active');
}

function onPointerMove(e) {
  moveRing(e);
  if (!state.drawing || e.pointerId !== state.paintId) return;
  let points = [e];
  if (typeof e.getCoalescedEvents === 'function') {
    try {
      const coalesced = e.getCoalescedEvents();
      if (coalesced && coalesced.length) points = coalesced;
    } catch (error) {
      points = [e];
    }
  }
  for (const item of points) {
    const point = canvasPoint(item);
    drawStrokeSegment(state.last, point, false);
    state.last = point;
  }
}

function onPointerEnd(e) {
  if (!state.drawing) return;
  if (e && state.paintId != null && e.pointerId !== state.paintId) return;
  state.drawing = false;
  state.paintId = null;
  commitHistory();
  if (state.sceneState === 'active') flashScene('idle');
}

/* -------------------------------------------------------------------------- */
/* Actions                                                                    */
/* -------------------------------------------------------------------------- */

function clearCanvas() {
  renderBase();
  commitHistory();
  flashScene('idle');
  toast(t('cleared'));
}

function savePng() {
  const template = TEMPLATES[state.currentTpl] || TEMPLATES.smiley;
  const label = state.photoImg ? 'photo' : (template ? template.name : 'coloring');
  const link = document.createElement('a');
  link.download = formatExportName(label);
  link.href = canvas.toDataURL('image/png');
  document.body.append(link);
  link.click();
  link.remove();
  flashScene('saved', 2200);
  saveAutosaveNow();
  toast(t('saved'));
}

async function restoreAutosave() {
  let record = null;
  try { record = await loadArtwork(); } catch (error) { record = null; }
  if (!record) {
    state.restoring = false;
    state.restored = true;
    setSaveChip('saved');
    return false;
  }
  clearTimeout(state.saveTimer);
  state.saveTimer = 0;
  let ok = false;
  if (record.isPhoto) {
    if (record.photoBlob) {
      const loaded = await loadPhotoFile(record.photoBlob, {
        silent: true,
        skipHistory: true,
        photoMode: record.photoMode
      });
      if (loaded) {
        state.photoName = record.photoName || state.photoName;
        state.photoMode = record.photoMode;
        updatePhotoModeUi();
        updatePageHeader();
        renderBase();
        ok = await drawSnapshot(record.dataUrl);
      }
    }
  } else if (TEMPLATES[record.template]) {
    clearPhoto();
    state.currentTpl = record.template;
    state.settings.template = record.template;
    saveSettings(state.settings);
    updatePageHeader();
    renderTemplateBar();
    renderBase();
    ok = await drawSnapshot(record.dataUrl);
  }
  if (ok) {
    history.reset();
    history.push(snapshotCanvas());
    updateHistoryButtons();
    flashScene('saved', 1200);
    toast(t('autosaveRestored'));
  } else if (state.currentTpl && TEMPLATES[state.currentTpl]) {
    renderBase();
    history.reset();
    history.push(snapshotCanvas());
    updateHistoryButtons();
  }
  state.restoring = false;
  state.restored = true;
  setSaveChip('saved');
  return ok;
}

/* -------------------------------------------------------------------------- */
/* Fitting, language, events, init                                            */
/* -------------------------------------------------------------------------- */

function fitCanvas() {
  const wrap = $('#canvasWrap');
  if (!wrap || !canvas) return;
  const rect = wrap.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const size = Math.floor(Math.min(rect.width, rect.height) - 8);
  if (size < 80) return;
  canvas.style.width = size + 'px';
  canvas.style.height = size + 'px';
}

function scheduleFit() {
  cancelAnimationFrame(state.fitFrame || 0);
  state.fitFrame = requestAnimationFrame(() => fitCanvas());
}

function updateLanguage() {
  applyStatic(document);
  hydrateIcons(document);
  populateCategories();
  updatePageHeader();
  updateSceneLabel();
  renderTemplateBar();
  updatePhotoModeUi();
  updateToolUi();
  renderPalette();
  renderRecentColors();
  updateHistoryButtons();
  setSaveChip(state.saveStatus);
}

function bindEvents() {
  const uploadBtn = $('#uploadBtn');
  const fileInput = $('#fileInput');
  if (uploadBtn && fileInput) {
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (file) loadPhotoFile(file);
    });
  }

  $('#saveBtn').addEventListener('click', savePng);
  $('#undoBtn').addEventListener('click', undo);
  $('#redoBtn').addEventListener('click', redo);
  $('#clearBtn').addEventListener('click', clearCanvas);

  for (const button of $$('.coloring-tool')) {
    button.addEventListener('click', () => setTool(button.dataset.tool));
  }
  for (const button of $$('.coloring-pmode')) {
    button.addEventListener('click', () => setPhotoMode(button.dataset.pmode));
  }

  const sizeR = $('#sizeR');
  if (sizeR) {
    sizeR.addEventListener('input', () => {
      state.size = clamp(Number(sizeR.value), 4, 80);
      state.settings.size = state.size;
      saveSettings(state.settings);
      const label = $('#sizeV');
      if (label) label.textContent = String(state.size);
    });
  }
  const tolR = $('#tolR');
  if (tolR) {
    tolR.addEventListener('input', () => {
      state.tolerance = clamp(Number(tolR.value), 4, 96);
      state.settings.tolerance = state.tolerance;
      saveSettings(state.settings);
      const label = $('#tolV');
      if (label) label.textContent = String(state.tolerance);
    });
  }

  const customColor = $('#customColor');
  if (customColor) customColor.addEventListener('input', () => setColor(customColor.value));
  const palette = $('#palette');
  if (palette) {
    palette.addEventListener('click', (event) => {
      const button = event.target.closest('[data-color]');
      if (button) setColor(button.dataset.color);
    });
  }
  const recentColors = $('#recentColors');
  if (recentColors) {
    recentColors.addEventListener('click', (event) => {
      const button = event.target.closest('[data-color]');
      if (button) setColor(button.dataset.color);
    });
  }

  const category = $('#tplCategory');
  if (category) category.addEventListener('change', () => setCategory(category.value));
  const search = $('#tplSearch');
  if (search) {
    search.addEventListener('input', () => {
      state.tplQuery = search.value;
      renderTemplateBar();
    });
  }
  const favoritesToggle = $('#favoritesToggle');
  if (favoritesToggle) {
    favoritesToggle.addEventListener('click', () => {
      state.favoritesOnly = !state.favoritesOnly;
      if (state.favoritesOnly) state.recentOnly = false;
      renderTemplateBar();
    });
  }
  const recentToggle = $('#recentToggle');
  if (recentToggle) {
    recentToggle.addEventListener('click', () => {
      state.recentOnly = !state.recentOnly;
      if (state.recentOnly) state.favoritesOnly = false;
      renderTemplateBar();
    });
  }
  const randomTpl = $('#randomTpl');
  if (randomTpl) {
    randomTpl.addEventListener('click', () => {
      const keys = visibleTemplateKeys();
      if (!keys.length) {
        toast(t('randomEmpty'));
        return;
      }
      selectTemplate(keys[Math.floor(Math.random() * keys.length)]);
    });
  }
  const tplBar = $('#tplBar');
  if (tplBar) {
    tplBar.addEventListener('click', (event) => {
      const fav = event.target.closest('[data-fav]');
      if (fav) {
        event.stopPropagation();
        toggleFavoriteUi(fav.dataset.fav);
        return;
      }
      const button = event.target.closest('.coloring-tpl');
      if (button) selectTemplate(button.dataset.tpl);
    });
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);
  canvas.addEventListener('lostpointercapture', onPointerEnd);
  canvas.addEventListener('pointerleave', () => {
    const ring = $('#ring');
    if (ring) ring.style.display = 'none';
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('resize', scheduleFit);
  if ('ResizeObserver' in window) {
    new ResizeObserver(scheduleFit).observe($('#canvasWrap'));
  }

  window.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault();
      undo();
    } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
      event.preventDefault();
      redo();
    }
  });

  window.addEventListener('project:langchange', (event) => {
    setLang(event && event.detail ? event.detail.lang : getLang());
    document.documentElement.lang = getLang();
    updateLanguage();
  });

  window.addEventListener('pagehide', flushAutosave);
  window.addEventListener('beforeunload', () => {
    flushAutosave();
    if (state.photoUrl) {
      try { URL.revokeObjectURL(state.photoUrl); } catch (error) { /* ignore */ }
    }
    state.scene?.destroy();
  });
}

function init() {
  const initialLang =
    (window.ProjectShell && window.ProjectShell.getLang && window.ProjectShell.getLang()) ||
    window.__PROJECT_LANG__ ||
    document.documentElement.lang ||
    'en';
  initLang(initialLang);
  document.documentElement.lang = getLang();

  canvas = $('#c');
  ctx = canvas.getContext('2d', { willReadFrequently: true });

  state.settings = loadSettings();
  state.favorites = loadFavorites();
  if (!TEMPLATES[state.settings.template]) state.settings.template = 'smiley';
  state.tool = state.settings.tool;
  state.color = state.settings.color;
  state.size = state.settings.size;
  state.tolerance = state.settings.tolerance;
  state.currentTpl = state.settings.template;
  state.category = CATEGORY_ORDER.includes(state.settings.category) ? state.settings.category : 'All';
  state.photoMode = state.settings.photoMode;

  applyStatic(document);
  hydrateIcons(document);
  populateCategories();
  renderPalette();
  renderRecentColors();
  updateSliderUi();
  updateToolUi();
  updatePhotoModeUi();
  updatePageHeader();
  state.scene = createScene($('#sceneStage'), {
    reducedMotion: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  });
  state.scene.setPalette(PALETTE);
  state.scene.setColor(state.color);
  updateSceneLabel();
  renderTemplateBar();
  renderBase();
  commitHistory();
  updateHistoryButtons();
  bindEvents();
  fitCanvas();
  scheduleFit();
  setSaveChip('saved');
  restoreAutosave();

  window.__coloring = {
    getState: () => ({
      tool: state.tool,
      color: state.color,
      size: state.size,
      tolerance: state.tolerance,
      template: state.currentTpl,
      photo: Boolean(state.photoImg),
      photoMode: state.photoMode,
      category: state.category,
      favoritesOnly: state.favoritesOnly,
      recentOnly: state.recentOnly,
      favorites: [...state.favorites],
      recentTemplates: [...state.settings.recentTemplates],
      recentColors: [...state.settings.recentColors],
      historyIndex: history.index,
      historySize: history.size,
      sceneState: state.sceneState,
      sceneMode: state.scene?.mode ? state.scene.mode() : 'still',
      saveStatus: state.saveStatus,
      restored: state.restored,
      settingsKey: SETTINGS_KEY
    }),
    selectTemplate,
    setTool,
    setColor,
    undo,
    redo,
    clearCanvas,
    savePng,
    scene: () => state.scene,
    saveNow: saveAutosaveNow
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
