/**
 * app.js — Audio Editor PWA controller (ES module)
 * Liquid glass UI, Blender Audio Prism stage, multi-track timeline,
 * Web Audio playback, IndexedDB persistence and WAV/MP3 export.
 */

import { detectLang, initLang, getLang, t, applyStatic } from './i18n.js';
import { initGlass } from './glass.js';
import { createStage, stillFor } from './stage.js';
import { createDemoMix, DEMO_SAMPLE_RATE } from './demo.js';

const Project = window.AudioProject;
const AudioEngine = window.AudioEngine;
const Wav = window.WavEncoder;
const Mp3 = window.Mp3Encoder;
const Waveform = window.Waveform;
const Store = window.AudioStore;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const RULER_H = 28;
const MAX_CANVAS_SIDE = 4096;
const MAX_IMPORT_BYTES = 150 * 1024 * 1024;
const UNDO_LIMIT = 60;

const el = {
  app: $('#app'),
  head: $('.ae-head'),
  projectName: $('#projectName'),
  projectStats: $('#projectStats'),
  autosaveStatus: $('#autosaveStatus'),
  moreToggle: $('#moreToggle'),
  mainToolbar: $('#mainToolbar'),
  emptyState: $('#emptyState'),
  emptyStage: $('#emptyStage'),
  stageModel: $('#stageModel'),
  stageHint: $('#stageHint'),
  dropZone: $('#dropZone'),
  emptyImportBtn: $('#emptyImportBtn'),
  emptyOpenBtn: $('#emptyOpenBtn'),
  emptyDemoBtn: $('#emptyDemoBtn'),
  editor: $('#editor'),
  btnNew: $('#btnNew'),
  btnOpen: $('#btnOpen'),
  btnSave: $('#btnSave'),
  btnExportProject: $('#btnExportProject'),
  btnImport: $('#btnImport'),
  btnAddTrack: $('#btnAddTrack'),
  btnSplit: $('#btnSplit'),
  btnUndo: $('#btnUndo'),
  btnRedo: $('#btnRedo'),
  snapToggle: $('#snapToggle'),
  btnPlay: $('#btnPlay'),
  playIcon: $('#playIcon'),
  btnStop: $('#btnStop'),
  timeDisplay: $('#timeDisplay'),
  regionInfo: $('#regionInfo'),
  clearRegion: $('#clearRegion'),
  deckModel: $('#deckModel'),
  deckStateLabel: $('#deckStateLabel'),
  btnExport: $('#btnExport'),
  zoomOut: $('#zoomOut'),
  zoomIn: $('#zoomIn'),
  zoomSlider: $('#zoomSlider'),
  timelineScroll: $('#timelineScroll'),
  trackArea: $('#trackArea'),
  rulerCanvas: $('#rulerCanvas'),
  lanes: $('#lanes'),
  regionOverlay: $('#regionOverlay'),
  playhead: $('#playhead'),
  trackHeads: $('#trackHeads'),
  dock: $('#dock'),
  dockTabs: $('#dockTabs'),
  dockTabInspector: $('#dockTabInspector'),
  dockTabMaster: $('#dockTabMaster'),
  inspector: $('#inspector'),
  inspectorBody: $('#inspectorBody'),
  masterPanel: $('#masterPanel'),
  masterBody: $('#masterBody'),
  exportModal: $('#exportModal'),
  exportDialog: $('#exportDialog'),
  exClose: $('#exClose'),
  exportArt: $('#exportArt'),
  exFormat: $('#exFormat'),
  exKbpsRow: $('#exKbpsRow'),
  exKbps: $('#exKbps'),
  exRange: $('#exRange'),
  exRate: $('#exRate'),
  exProgress: $('#exProgress'),
  exBar: $('#exBar'),
  exBarRole: $('#exBarRole'),
  exStatus: $('#exStatus'),
  exGo: $('#exGo'),
  exCancel: $('#exCancel'),
  dropOverlay: $('#dropOverlay'),
  toast: $('#toast'),
  fileInput: $('#fileInput'),
  projectInput: $('#projectInput')
};

const state = {
  project: Project.createProject(),
  assets: new Map(),
  processed: new Map(),
  envelopeCache: new Map(),
  zoom: 60,
  playhead: 0,
  region: null,
  playing: false,
  ctx: null,
  graph: null,
  playStartCtx: 0,
  playStartTime: 0,
  selectedClipId: null,
  selectedTrackId: null,
  saveTimer: 0,
  raf: 0,
  busy: false,
  importing: false,
  processing: false,
  processPromise: null,
  exporting: false,
  exportCanceled: false,
  exportStatusKey: '',
  exportStatusVars: null,
  deckState: 'idle',
  deckErrorFlash: false,
  deckErrorTimer: 0,
  saveStatus: 'saved',
  restoreDone: false,
  undoStack: [],
  redoStack: [],
  lastRestartTimer: 0,
  toastTimer: 0,
  modalLastFocus: null,
  dragDepth: 0,
  resizeTimer: 0,
  sliderUid: 0,
  analyserBuf: null
};

let stage = null;
let moreMenuOpen = false;
let rulerDrag = null;

/* -------------------------------------------------------------------------- */
/* Utility                                                                    */
/* -------------------------------------------------------------------------- */

function toast(message) {
  if (!message) return;
  if (window.ProjectShell && typeof window.ProjectShell.toast === 'function') {
    window.ProjectShell.toast(message);
    return;
  }
  if (!el.toast) return;
  el.toast.textContent = message;
  el.toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2600);
}

function confirmDialog(options) {
  if (window.ProjectShell && typeof window.ProjectShell.confirm === 'function') {
    return window.ProjectShell.confirm(options);
  }
  return Promise.resolve(window.confirm(options.message || options.title || ''));
}

function formatTime(value) {
  const time = Number.isFinite(Number(value)) ? Number(value) : 0;
  const neg = time < 0;
  const a = Math.abs(time);
  const mm = Math.floor(a / 60);
  const ss = Math.floor(a % 60);
  const ms = Math.floor((a % 1) * 1000);
  return `${neg ? '-' : ''}${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function pxPerSec() {
  return state.zoom;
}

function projectSlug() {
  const raw = String(state.project.name || '').trim();
  const ascii = typeof raw.normalize === 'function'
    ? raw.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    : raw;
  const slug = ascii.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return slug || 'audio-project';
}

function iconSvg(name, cls = 'ico') {
  return `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

function cssVar(name, fallback) {
  try {
    const host = el.rulerCanvas || document.body;
    const value = getComputedStyle(host).getPropertyValue(name).trim();
    return value || fallback;
  } catch (err) {
    return fallback;
  }
}

function hexToRgba(hex, alpha) {
  const raw = String(hex || '').replace('#', '');
  let r, g, b;
  if (raw.length === 3) {
    r = parseInt(raw[0] + raw[0], 16);
    g = parseInt(raw[1] + raw[1], 16);
    b = parseInt(raw[2] + raw[2], 16);
  } else if (raw.length >= 6) {
    r = parseInt(raw.slice(0, 2), 16);
    g = parseInt(raw.slice(2, 4), 16);
    b = parseInt(raw.slice(4, 6), 16);
  }
  if (![r, g, b].every(Number.isFinite)) return `rgba(110,231,255,${alpha})`;
  return `rgba(${r},${g},${b},${alpha})`;
}

function metaOfAsset(asset) {
  return {
    id: asset.id,
    name: asset.name,
    mime: asset.mime,
    size: asset.size,
    duration: asset.duration,
    sampleRate: asset.sampleRate,
    channels: asset.channels
  };
}

function isAudioFile(file) {
  if (!file) return false;
  return /^audio\//i.test(file.type || '') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(file.name || '');
}

function setButtonLabel(button, text) {
  const label = button && button.querySelector('span:not(.ae-switch)');
  if (label) label.textContent = text;
}

/* -------------------------------------------------------------------------- */
/* Undo / redo                                                                */
/* -------------------------------------------------------------------------- */

function snapshotState() {
  return JSON.stringify({
    project: state.project,
    selectedClipId: state.selectedClipId,
    selectedTrackId: state.selectedTrackId,
    playhead: state.playhead,
    region: state.region
  });
}

function pushUndo(snapshot) {
  const snap = snapshot || snapshotState();
  if (state.undoStack[state.undoStack.length - 1] === snap) {
    state.redoStack = [];
    updateHistoryButtons();
    return;
  }
  state.undoStack.push(snap);
  if (state.undoStack.length > UNDO_LIMIT) state.undoStack.shift();
  state.redoStack = [];
  updateHistoryButtons();
}

function restoreSnapshot(text) {
  let snap;
  try { snap = JSON.parse(text); } catch (err) { return; }
  if (!snap || !snap.project) return;
  if (state.playing) pause();
  state.project = Project.normalizeProject(snap.project);
  state.selectedClipId = snap.selectedClipId && Project.findClip(state.project, snap.selectedClipId) ? snap.selectedClipId : null;
  state.selectedTrackId = snap.selectedTrackId && state.project.tracks.some(track => track.id === snap.selectedTrackId) ? snap.selectedTrackId : null;
  state.playhead = clamp(Number(snap.playhead) || 0, 0, Math.max(Project.projectDuration(state.project), 0.001));
  state.region = snap.region && Number.isFinite(Number(snap.region.start)) && Number.isFinite(Number(snap.region.end))
    ? { start: Math.max(0, Number(snap.region.start)), end: Math.max(0, Number(snap.region.end)) }
    : null;
  state.processed.clear();
  state.envelopeCache.clear();
  el.snapToggle.checked = state.project.snap !== false;
  el.projectName.value = state.project.name || '';
  el.timeDisplay.textContent = formatTime(state.playhead);
  updateEmptyState();
  renderAll();
  syncDeck();
  autosave();
}

function undo() {
  if (state.exporting) return;
  if (!state.undoStack.length) { toast(t('nothingToUndo')); return; }
  const current = snapshotState();
  const prev = state.undoStack.pop();
  state.redoStack.push(current);
  restoreSnapshot(prev);
  updateUi();
}

function redo() {
  if (state.exporting) return;
  if (!state.redoStack.length) { toast(t('nothingToRedo')); return; }
  const current = snapshotState();
  const next = state.redoStack.pop();
  state.undoStack.push(current);
  restoreSnapshot(next);
  updateUi();
}

function updateHistoryButtons() {
  if (el.btnUndo) el.btnUndo.disabled = !state.undoStack.length || state.exporting;
  if (el.btnRedo) el.btnRedo.disabled = !state.redoStack.length || state.exporting;
}

/* -------------------------------------------------------------------------- */
/* UI status                                                                  */
/* -------------------------------------------------------------------------- */

function setSaveState(status) {
  state.saveStatus = status === 'saving' || status === 'error' ? status : 'saved';
  if (!el.autosaveStatus) return;
  el.autosaveStatus.dataset.state = state.saveStatus;
  el.autosaveStatus.textContent = t(state.saveStatus === 'saving' ? 'saving' : state.saveStatus === 'error' ? 'saveError' : 'saved');
}

function updateProjectStats() {
  if (!el.projectStats) return;
  const tracks = state.project.tracks.length;
  const clips = state.project.tracks.reduce((n, track) => n + track.clips.length, 0);
  const duration = formatTime(Project.projectDuration(state.project));
  const trackWord = tracks === 1 ? t('trackSingular') : t('tracksLabel');
  const clipWord = clips === 1 ? t('clipSingular') : t('clipsLabel');
  el.projectStats.textContent = `${tracks} ${trackWord} · ${clips} ${clipWord} · ${duration}`;
}

function updateTimeDisplay() {
  if (el.timeDisplay) el.timeDisplay.textContent = formatTime(Math.max(0, state.playhead));
}

function updateRegionInfo() {
  if (!el.regionInfo) return;
  if (state.region) {
    const start = Math.max(0, Math.min(state.region.start, state.region.end));
    const end = Math.max(state.region.start, state.region.end);
    el.regionInfo.textContent = t('regionSelected', {
      start: formatTime(start),
      end: formatTime(end),
      dur: formatTime(Math.max(0, end - start))
    });
    el.regionInfo.dataset.active = 'true';
    if (el.clearRegion) el.clearRegion.hidden = false;
  } else {
    el.regionInfo.textContent = t('regionNone');
    el.regionInfo.dataset.active = 'false';
    if (el.clearRegion) el.clearRegion.hidden = true;
  }
}

function updateZoomUi() {
  if (!el.zoomSlider) return;
  el.zoomSlider.value = String(state.zoom);
  const min = Number(el.zoomSlider.min) || 8;
  const max = Number(el.zoomSlider.max) || 220;
  const pct = ((state.zoom - min) / (max - min)) * 100;
  el.zoomSlider.style.setProperty('--pct', `${pct}%`);
}

function syncDeck() {
  const next = state.exporting || state.processing
    ? 'rendering'
    : state.deckErrorFlash
      ? 'error'
      : state.playing
        ? 'playing'
        : 'idle';
  state.deckState = next;
  stage?.setState(next);
  if (el.deckModel) {
    const src = stillFor(next);
    if (el.deckModel.getAttribute('src') !== src) el.deckModel.setAttribute('src', src);
  }
  if (el.deckStateLabel) {
    el.deckStateLabel.textContent = t(next === 'error' ? 'deckError' : next === 'rendering' ? 'deckRendering' : next === 'playing' ? 'deckPlaying' : 'deckIdle');
  }
  if (el.app) {
    const empty = state.project.tracks.length === 0;
    el.app.dataset.state = empty ? 'empty' : next;
  }
}

function flashDeckError() {
  state.deckErrorFlash = true;
  clearTimeout(state.deckErrorTimer);
  syncDeck();
  state.deckErrorTimer = setTimeout(() => {
    state.deckErrorFlash = false;
    syncDeck();
  }, 2000);
}

function updatePlayUi() {
  if (!el.btnPlay) return;
  el.btnPlay.setAttribute('aria-pressed', String(state.playing));
  if (el.playIcon) el.playIcon.setAttribute('href', state.playing ? '#i-pause' : '#i-play');
}

function updateUi() {
  updatePlayUi();
  updateZoomUi();
  updateHistoryButtons();
  if (el.snapToggle) el.snapToggle.checked = state.project.snap !== false;
  const blocked = state.exporting;
  if (el.btnPlay) el.btnPlay.disabled = state.processing || state.exporting;
  if (el.btnStop) el.btnStop.disabled = state.processing || state.exporting;
  if (el.btnImport) el.btnImport.disabled = blocked;
  if (el.emptyImportBtn) el.emptyImportBtn.disabled = blocked;
  if (el.btnAddTrack) el.btnAddTrack.disabled = blocked;
  if (el.btnNew) el.btnNew.disabled = blocked;
  if (el.btnOpen) el.btnOpen.disabled = blocked;
  if (el.emptyOpenBtn) el.emptyOpenBtn.disabled = blocked;
  if (el.btnSplit) el.btnSplit.disabled = blocked;
  if (el.btnExport) el.btnExport.disabled = blocked;
  if (el.btnExportProject) el.btnExportProject.disabled = blocked;
  updateProjectStats();
  updateRegionInfo();
}

function updateEmptyState() {
  const empty = state.project.tracks.length === 0;
  if (el.emptyState) el.emptyState.hidden = !empty;
  if (el.editor) el.editor.hidden = empty;
  if (el.app) el.app.dataset.state = empty ? 'empty' : state.deckState;
  stage?.setActive(empty && !document.hidden);
  if (!empty) stage?.setEnergy(0);
}

function updateDocumentTitle() {
  const name = String(state.project.name || '').trim();
  document.title = name ? `${name} — Audio Editor` : 'Audio Editor — Prism Studio · Luca Gandolfi';
}

/* -------------------------------------------------------------------------- */
/* Geometry / timeline rendering                                              */
/* -------------------------------------------------------------------------- */

function contentWidth() {
  const viewWidth = el.timelineScroll ? el.timelineScroll.clientWidth : 0;
  return Math.max(viewWidth || 600, (Project.projectDuration(state.project) + 4) * pxPerSec() + 40);
}

function eventTime(event) {
  const rect = el.rulerCanvas.getBoundingClientRect();
  return Math.max(0, (event.clientX - rect.left) / pxPerSec());
}

function clampPlayhead(time) {
  return clamp(Number(time) || 0, 0, Math.max(Project.projectDuration(state.project), 0.001));
}

function renderAll() {
  updateEmptyState();
  const w = contentWidth();
  if (el.trackArea) el.trackArea.style.width = `${w}px`;
  renderTrackHeads();
  renderLanes(w);
  renderRuler(w);
  updateOverlays();
  renderInspector();
  renderMaster();
  updateUi();
}

function renderTrackHeads() {
  if (!el.trackHeads) return;
  el.trackHeads.replaceChildren();
  const spacer = document.createElement('div');
  spacer.className = 'th-spacer';
  el.trackHeads.append(spacer);

  if (!state.project.tracks.length) {
    const empty = document.createElement('div');
    empty.className = 'th-empty';
    empty.textContent = t('trackEmpty');
    el.trackHeads.append(empty);
    return;
  }

  for (const track of state.project.tracks) {
    const head = document.createElement('div');
    head.className = 'track-head' + (state.selectedTrackId === track.id ? ' selected' : '') + (Project.effectiveMuted(track, state.project) ? ' is-dimmed' : '');
    head.dataset.track = track.id;

    const nameWrap = document.createElement('div');
    nameWrap.className = 'th-name';
    const color = document.createElement('span');
    color.className = 'th-color';
    color.style.background = track.color;
    color.style.color = track.color;
    const input = document.createElement('input');
    input.value = track.name;
    input.spellcheck = false;
    input.setAttribute('aria-label', `${t('trackNameLabel')}: ${track.name}`);
    input.addEventListener('pointerdown', event => event.stopPropagation());
    input.addEventListener('click', event => event.stopPropagation());
    input.addEventListener('change', () => {
      const next = input.value.trim().slice(0, 80) || t('trackDefault', { n: state.project.tracks.indexOf(track) + 1 });
      if (next === track.name) { input.value = track.name; return; }
      const snap = snapshotState();
      track.name = next;
      input.value = next;
      pushUndo(snap);
      autosave();
      if (state.selectedTrackId === track.id) renderInspector();
    });
    nameWrap.append(color, input);
    head.append(nameWrap);

    const row = document.createElement('div');
    row.className = 'th-row';
    const mute = document.createElement('button');
    mute.type = 'button';
    mute.className = 'th-btn';
    mute.textContent = t('muteShort');
    mute.title = t('mute');
    mute.setAttribute('aria-label', `${t('mute')}: ${track.name}`);
    mute.setAttribute('aria-pressed', String(Boolean(track.muted)));
    mute.addEventListener('pointerdown', event => event.stopPropagation());
    mute.addEventListener('click', event => {
      event.stopPropagation();
      const snap = snapshotState();
      track.muted = !track.muted;
      pushUndo(snap);
      liveApplyAll();
      autosave();
      renderAll();
    });
    const solo = document.createElement('button');
    solo.type = 'button';
    solo.className = 'th-btn th-btn--solo';
    solo.textContent = t('soloShort');
    solo.title = t('solo');
    solo.setAttribute('aria-label', `${t('solo')}: ${track.name}`);
    solo.setAttribute('aria-pressed', String(Boolean(track.solo)));
    solo.addEventListener('pointerdown', event => event.stopPropagation());
    solo.addEventListener('click', event => {
      event.stopPropagation();
      const snap = snapshotState();
      track.solo = !track.solo;
      pushUndo(snap);
      liveApplyAll();
      autosave();
      renderAll();
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'th-btn th-btn--del';
    del.innerHTML = iconSvg('trash');
    del.title = t('deleteTrack');
    del.setAttribute('aria-label', `${t('deleteTrack')}: ${track.name}`);
    del.addEventListener('pointerdown', event => event.stopPropagation());
    del.addEventListener('click', event => {
      event.stopPropagation();
      deleteTrackWithConfirm(track.id);
    });
    row.append(mute, solo, del);
    head.append(row);

    head.addEventListener('click', () => {
      state.selectedTrackId = track.id;
      state.selectedClipId = null;
      renderAll();
    });
    el.trackHeads.append(head);
  }
  el.trackHeads.scrollTop = el.timelineScroll ? el.timelineScroll.scrollTop : 0;
}

function getEnvelope(asset) {
  let env = state.envelopeCache.get(asset.id);
  if (env) return env;
  const channel = asset.buffer.getChannelData(0);
  const RES = 8192;
  const peaks = new Float32Array(RES);
  const per = channel.length / RES;
  for (let b = 0; b < RES; b++) {
    const s = Math.floor(b * per);
    const e = Math.min(channel.length, Math.ceil((b + 1) * per));
    let m = 0;
    for (let i = s; i < e; i++) {
      const v = Math.abs(channel[i]);
      if (v > m) m = v;
    }
    peaks[b] = m;
  }
  env = { peaks, per };
  state.envelopeCache.set(asset.id, env);
  return env;
}

function computePeaksForClip(asset, from, to, buckets) {
  const channel = asset.buffer.getChannelData(0);
  const len = Math.max(1, to - from);
  if (len <= 260000) return Waveform.computePeaks(channel, from, to, buckets);
  const env = getEnvelope(asset);
  const peaks = new Float32Array(buckets);
  for (let b = 0; b < buckets; b++) {
    const s = from + (b / buckets) * len;
    const e = from + ((b + 1) / buckets) * len;
    const i0 = Math.max(0, Math.floor(s / env.per));
    const i1 = Math.min(env.peaks.length - 1, Math.max(i0, Math.floor((e - 1) / env.per)));
    let m = 0;
    for (let i = i0; i <= i1; i++) if (env.peaks[i] > m) m = env.peaks[i];
    peaks[b] = m;
  }
  return peaks;
}

function drawClipWave(canvas, clip, asset, color) {
  const elClip = canvas ? canvas.parentElement : null;
  const cssW = Math.max(8, Math.round(elClip?.clientWidth || (Project.clipEffectiveDuration(clip) * pxPerSec()) || 8));
  const cssH = Math.max(18, Math.round(elClip?.clientHeight || 64));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  if (!asset) return;
  const rate = asset.buffer.sampleRate;
  const from = Math.max(0, Math.floor(clip.trimStart * rate));
  const to = Math.min(asset.buffer.length, Math.ceil(clip.trimEnd * rate));
  if (to <= from) return;
  const buckets = Math.max(2, Math.round(cssW / 2));
  const peaks = computePeaksForClip(asset, from, to, buckets);
  Waveform.renderWaveform(ctx, peaks, {
    x: 0,
    y: 0,
    w: cssW,
    h: cssH,
    color: color || '#6ee7ff',
    bg: 'rgba(5,9,26,.22)'
  });
}

function refreshClipVisual(clip) {
  if (!clip) return;
  const track = Project.findTrackByClip(state.project, clip.id);
  if (!track) return;
  const clipEl = el.lanes.querySelector(`[data-clip="${clip.id}"]`);
  if (!clipEl) return;
  const dur = Project.clipEffectiveDuration(clip);
  clipEl.style.left = `${clip.offset * pxPerSec()}px`;
  clipEl.style.width = `${Math.max(8, dur * pxPerSec())}px`;
  const canvas = clipEl.querySelector('canvas');
  if (canvas) drawClipWave(canvas, clip, state.assets.get(clip.assetId), track.color);
}

function renderLanes(w) {
  if (!el.lanes) return;
  el.lanes.replaceChildren();
  if (!state.project.tracks.length) {
    const empty = document.createElement('div');
    empty.className = 'lane lane--empty';
    empty.style.width = `${w}px`;
    empty.textContent = t('laneEmpty');
    el.lanes.append(empty);
    return;
  }
  for (const track of state.project.tracks) {
    const lane = document.createElement('div');
    lane.className = 'lane' + (Project.effectiveMuted(track, state.project) ? ' is-dimmed' : '');
    lane.dataset.track = track.id;
    lane.style.width = `${w}px`;
    el.lanes.append(lane);
    for (const clip of track.clips) lane.append(makeClipEl(track, clip));
  }
}

function makeClipEl(track, clip) {
  const elClip = document.createElement('div');
  elClip.className = 'clip' + (state.selectedClipId === clip.id ? ' selected' : '');
  elClip.dataset.clip = clip.id;
  elClip.style.setProperty('--clip-color', track.color);
  elClip.style.left = `${clip.offset * pxPerSec()}px`;
  elClip.style.width = `${Math.max(8, Project.clipEffectiveDuration(clip) * pxPerSec())}px`;
  elClip.style.borderColor = track.color;
  elClip.style.background = `linear-gradient(180deg, ${hexToRgba(track.color, 0.46)}, ${hexToRgba(track.color, 0.14)}), rgba(5,9,26,.56)`;

  const lane = el.lanes.querySelector(`.lane[data-track="${track.id}"]`);
  if (lane) lane.append(elClip);

  const canvas = document.createElement('canvas');
  elClip.append(canvas);
  const label = document.createElement('div');
  label.className = 'clip-label';
  label.textContent = clip.name;
  elClip.append(label);

  const edgeL = document.createElement('div');
  edgeL.className = 'edge left';
  edgeL.dataset.edge = 'left';
  const edgeR = document.createElement('div');
  edgeR.className = 'edge right';
  edgeR.dataset.edge = 'right';
  elClip.append(edgeL, edgeR);

  drawClipWave(canvas, clip, state.assets.get(clip.assetId), track.color);
  bindClipPointer(elClip, clip, track, canvas);
  return elClip;
}

function selectClipUi(clip, track, clipEl) {
  state.selectedClipId = clip.id;
  state.selectedTrackId = track.id;
  for (const node of $$('.clip.selected', el.lanes)) node.classList.remove('selected');
  if (clipEl) clipEl.classList.add('selected');
  for (const node of $$('.track-head.selected', el.trackHeads)) node.classList.remove('selected');
  const head = el.trackHeads.querySelector(`.track-head[data-track="${track.id}"]`);
  if (head) head.classList.add('selected');
}

function bindClipPointer(elClip, clip, track, canvas) {
  let mode = null;
  let pointerId = null;
  let sx = 0;
  let sOffset = 0;
  let sTrimStart = 0;
  let sTrimEnd = 0;
  let moved = false;
  let snapBefore = '';

  const onDown = (event, nextMode) => {
    if (event.button > 0) return;
    event.stopPropagation();
    selectClipUi(clip, track, elClip);
    mode = nextMode;
    pointerId = event.pointerId;
    sx = event.clientX;
    sOffset = clip.offset;
    sTrimStart = clip.trimStart;
    sTrimEnd = clip.trimEnd;
    moved = false;
    snapBefore = snapshotState();
    try { elClip.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    elClip.style.cursor = mode === 'move' ? 'grabbing' : 'ew-resize';
  };

  elClip.addEventListener('pointerdown', event => {
    const edge = event.target && event.target.dataset ? event.target.dataset.edge : '';
    if (edge === 'left') onDown(event, 'trim-l');
    else if (edge === 'right') onDown(event, 'trim-r');
    else onDown(event, 'move');
  });

  elClip.addEventListener('pointermove', event => {
    if (!mode || event.pointerId !== pointerId) return;
    const dxPx = event.clientX - sx;
    if (!moved && Math.abs(dxPx) < 2) return;
    if (!moved) {
      moved = true;
      pushUndo(snapBefore);
    }
    const dx = dxPx / pxPerSec();
    const tempo = clip.tempo || 1;
    const grid = state.project.grid || Project.DEFAULT_GRID;
    const snap = state.project.snap !== false;

    if (mode === 'move') {
      let off = Math.max(0, sOffset + dx);
      if (snap) off = Math.max(0, Project.snapValue(off, grid));
      clip.offset = off;
      elClip.style.left = `${off * pxPerSec()}px`;
    } else if (mode === 'trim-l') {
      const asset = state.assets.get(clip.assetId);
      const maxDur = asset ? asset.duration : sTrimEnd + 999;
      const minSource = Project.MIN_CLIP * tempo;
      let candidateOffset = Math.max(0, sOffset + dx);
      if (snap) candidateOffset = Math.max(0, Project.snapValue(candidateOffset, grid));
      let newTrimStart = sTrimStart + (candidateOffset - sOffset) * tempo;
      const minTrimStart = Math.max(0, sTrimStart - sOffset * tempo);
      newTrimStart = clamp(newTrimStart, minTrimStart, Math.max(minTrimStart, sTrimEnd - minSource));
      const newOffset = Math.max(0, sOffset + (newTrimStart - sTrimStart) / tempo);
      clip.trimStart = newTrimStart;
      clip.trimEnd = Math.min(sTrimEnd, maxDur);
      clip.offset = newOffset;
      const width = Math.max(8, Project.clipEffectiveDuration(clip) * pxPerSec());
      elClip.style.left = `${newOffset * pxPerSec()}px`;
      elClip.style.width = `${width}px`;
      drawClipWave(canvas, clip, asset, track.color);
    } else if (mode === 'trim-r') {
      const asset = state.assets.get(clip.assetId);
      const maxDur = asset ? asset.duration : sTrimEnd + 999;
      const minSource = Project.MIN_CLIP * tempo;
      let newTrimEnd = sTrimEnd + dx * tempo;
      if (snap) {
        const candidateDur = (newTrimEnd - sTrimStart) / tempo;
        const snappedRight = Project.snapValue(sOffset + candidateDur, grid);
        newTrimEnd = sTrimStart + (snappedRight - sOffset) * tempo;
      }
      newTrimEnd = clamp(newTrimEnd, sTrimStart + minSource, maxDur);
      clip.trimEnd = newTrimEnd;
      const width = Math.max(8, Project.clipEffectiveDuration(clip) * pxPerSec());
      elClip.style.width = `${width}px`;
      drawClipWave(canvas, clip, asset, track.color);
    }
  });

  const finish = event => {
    if (!mode) return;
    if (event && event.pointerId !== undefined && event.pointerId !== pointerId) return;
    const wasMoved = moved;
    mode = null;
    pointerId = null;
    moved = false;
    elClip.style.cursor = '';
    if (wasMoved) {
      state.processed.delete(clip.id);
      autosave();
      renderInspector();
      updateOverlays();
      restartLiveIfNeeded();
      updateProjectStats();
    } else {
      renderInspector();
      renderTrackHeads();
    }
  };

  elClip.addEventListener('pointerup', finish);
  elClip.addEventListener('pointercancel', finish);
  elClip.addEventListener('lostpointercapture', finish);
}

function renderRuler(w) {
  if (!el.rulerCanvas) return;
  el.rulerCanvas.width = Math.max(1, Math.round(w));
  el.rulerCanvas.height = RULER_H;
  const ctx = el.rulerCanvas.getContext('2d');
  if (!ctx) return;
  const bg = cssVar('--ae-ruler-bg', 'rgba(7,11,32,.78)');
  const line = cssVar('--ae-ruler-line', 'rgba(150,185,255,.34)');
  const text = cssVar('--ae-ruler-text', '#a9b9da');
  const regionColor = cssVar('--ae-ruler-region', 'rgba(110,231,255,.16)');

  ctx.clearRect(0, 0, w, RULER_H);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, RULER_H);

  const zoom = pxPerSec();
  const steps = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800];
  let step = steps[steps.length - 1];
  for (const s of steps) {
    if (s * zoom >= 70) { step = s; break; }
  }
  const minor = step / 5;
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.fillStyle = text;
  ctx.font = '600 10px ui-monospace, "SF Mono", Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const end = w / zoom;
  for (let time = 0; time <= end; time += minor) {
    const x = Math.round(time * zoom) + 0.5;
    const big = Math.abs((time / step) - Math.round(time / step)) < 1e-6;
    ctx.beginPath();
    ctx.moveTo(x, big ? RULER_H - 10 : RULER_H - 4);
    ctx.lineTo(x, RULER_H);
    ctx.stroke();
    if (big) ctx.fillText(formatTime(time), x + 4, 4);
  }

  if (state.region) {
    const start = Math.max(0, Math.min(state.region.start, state.region.end));
    const finish = Math.max(state.region.start, state.region.end);
    ctx.fillStyle = regionColor;
    ctx.fillRect(start * zoom, 0, Math.max(2, (finish - start) * zoom), RULER_H);
  }
}

function updateOverlays() {
  if (el.playhead) el.playhead.style.left = `${Math.max(0, state.playhead) * pxPerSec()}px`;
  if (el.regionOverlay) {
    if (state.region) {
      const start = Math.max(0, Math.min(state.region.start, state.region.end));
      const end = Math.max(state.region.start, state.region.end);
      el.regionOverlay.classList.add('on');
      el.regionOverlay.style.left = `${start * pxPerSec()}px`;
      el.regionOverlay.style.width = `${Math.max(2, (end - start) * pxPerSec())}px`;
    } else {
      el.regionOverlay.classList.remove('on');
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Ruler interaction                                                          */
/* -------------------------------------------------------------------------- */

function bindRuler() {
  const canvas = el.rulerCanvas;
  if (!canvas) return;
  canvas.addEventListener('pointerdown', event => {
    if (event.button > 0) return;
    try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    rulerDrag = { t0: Math.max(0, eventTime(event)), moved: false, pointerId: event.pointerId };
  });
  canvas.addEventListener('pointermove', event => {
    if (!rulerDrag || event.pointerId !== rulerDrag.pointerId) return;
    const time = Math.max(0, eventTime(event));
    if (!rulerDrag.moved && Math.abs(time - rulerDrag.t0) * pxPerSec() > 4) rulerDrag.moved = true;
    if (rulerDrag.moved) {
      state.region = { start: Math.min(rulerDrag.t0, time), end: Math.max(rulerDrag.t0, time) };
      updateOverlays();
      updateRegionInfo();
    }
  });
  const finish = event => {
    if (!rulerDrag) return;
    if (event && event.pointerId !== undefined && event.pointerId !== rulerDrag.pointerId) return;
    const drag = rulerDrag;
    rulerDrag = null;
    try { canvas.releasePointerCapture(drag.pointerId); } catch (err) { /* ignore */ }
    if (!drag.moved) {
      const time = clampPlayhead(drag.t0);
      if (state.playing) {
        seekPlayback(time);
      } else {
        state.playhead = time;
        updateTimeDisplay();
        updateOverlays();
      }
      updateRegionInfo();
    } else {
      renderRuler(contentWidth());
      updateOverlays();
      updateRegionInfo();
      updateUi();
    }
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);
  canvas.addEventListener('dblclick', () => {
    state.region = null;
    renderRuler(contentWidth());
    updateOverlays();
    updateRegionInfo();
    updateUi();
  });
}

/* -------------------------------------------------------------------------- */
/* Audio context / playback                                                   */
/* -------------------------------------------------------------------------- */

function getCtx() {
  if (!state.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error(t('audioUnsupported'));
    state.ctx = new AC();
  }
  return state.ctx;
}

function collectProcessJobs() {
  const jobs = [];
  for (const track of state.project.tracks) {
    for (const clip of track.clips) {
      const needs = Math.abs((clip.tempo || 1) - 1) > 1e-6 || Math.abs(clip.pitch || 0) > 1e-6;
      if (needs && !state.processed.has(clip.id)) jobs.push(clip);
      if (!needs && state.processed.has(clip.id)) state.processed.delete(clip.id);
    }
  }
  return jobs;
}

async function ensureProcessed() {
  let jobs = collectProcessJobs();
  if (!jobs.length) return;
  if (state.processPromise) {
    try { await state.processPromise; } catch (err) { /* handled by owner */ }
    jobs = collectProcessJobs();
    if (!jobs.length) return;
  }
  state.processing = true;
  updateUi();
  syncDeck();
  const run = (async () => {
    try {
      if (window.__soundTouchReady) await window.__soundTouchReady;
      if (!window.SoundTouch) throw new Error('SoundTouch non disponibile');
      const ctx = getCtx();
      for (const clip of jobs) {
        const asset = state.assets.get(clip.assetId);
        if (!asset) continue;
        try {
          const out = await AudioEngine.processTempoPitch(ctx, asset.buffer, clip.tempo, clip.pitch);
          state.processed.set(clip.id, out);
        } catch (err) {
          console.warn('tempo/pitch failed', err);
          toast(t('tempoFailed', { msg: err && err.message ? err.message : String(err) }));
        }
      }
    } finally {
      state.processing = false;
      state.processPromise = null;
      updateUi();
      syncDeck();
    }
  })();
  state.processPromise = run;
  await run;
}

function buildLive() {
  const ctx = getCtx();
  if (ctx.state === 'suspended') ctx.resume();
  const g = AudioEngine.buildGraph(ctx, state.project, state.assets, state.processed);
  for (const track of state.project.tracks) AudioEngine.applyTrackParams(g, state.project, track.id);
  AudioEngine.applyMasterParams(g, state.project);
  AudioEngine.scheduleClips(g, state.project, state.playhead, Project);
  state.graph = g;
}

function stopLive() {
  if (state.graph) {
    for (const id in state.graph.clips) {
      try { state.graph.clips[id].source.stop(); } catch (err) { /* already stopped */ }
    }
    state.graph = null;
  }
}

async function play() {
  if (state.playing) { pause(); return; }
  if (state.processing || state.exporting || state.importing) return;
  try {
    await ensureProcessed();
    const ctx = getCtx();
    if (ctx.state === 'suspended') await ctx.resume();
    const duration = Project.projectDuration(state.project);
    if (duration <= 0) {
      toast(t('addAudioFirst'));
      return;
    }
    stopLive();
    if (state.playhead >= duration - 0.0005) state.playhead = 0;
    const startTime = state.playhead;
    state.playStartTime = startTime;
    state.playStartCtx = ctx.currentTime;
    buildLive();
    state.playing = true;
    cancelAnimationFrame(state.raf);
    updateTimeDisplay();
    updateUi();
    syncDeck();
    tick();
  } catch (err) {
    console.error('play failed', err);
    toast(t('audioUnsupported'));
  }
}

function pause() {
  if (!state.playing) return;
  stopLive();
  state.playing = false;
  cancelAnimationFrame(state.raf);
  stage?.setEnergy(0);
  updateTimeDisplay();
  updateOverlays();
  updateUi();
  syncDeck();
}

function stop() {
  pause();
  state.playhead = 0;
  updateTimeDisplay();
  updateOverlays();
  updateUi();
  syncDeck();
}

function seekPlayback(time) {
  state.playhead = clampPlayhead(time);
  updateTimeDisplay();
  updateOverlays();
  if (state.playing) {
    stopLive();
    state.playStartTime = state.playhead;
    state.playStartCtx = getCtx().currentTime;
    buildLive();
    tick();
  }
}

function tick() {
  if (!state.playing) return;
  const ctx = getCtx();
  const elapsed = ctx.currentTime - state.playStartCtx;
  state.playhead = state.playStartTime + elapsed;
  const duration = Project.projectDuration(state.project);
  if (state.playhead >= duration) {
    state.playhead = duration;
    updateTimeDisplay();
    updateOverlays();
    pause();
    return;
  }
  updateTimeDisplay();
  updateOverlays();
  const analyser = state.graph?.nodes?.analyser;
  if (analyser && stage?.setEnergy) {
    if (!state.analyserBuf || state.analyserBuf.length !== analyser.frequencyBinCount) {
      state.analyserBuf = new Uint8Array(analyser.frequencyBinCount);
    }
    try {
      analyser.getByteFrequencyData(state.analyserBuf);
      const n = Math.min(28, state.analyserBuf.length);
      let sum = 0;
      for (let i = 0; i < n; i++) sum += state.analyserBuf[i];
      const level = Math.min(1, (sum / (n * 255)) * 1.45);
      stage.setEnergy(level);
    } catch (err) { /* analyser may be unavailable */ }
  }
  state.raf = requestAnimationFrame(tick);
}

function liveApplyAll() {
  if (!state.graph) return;
  for (const track of state.project.tracks) AudioEngine.applyTrackParams(state.graph, state.project, track.id);
  AudioEngine.applyMasterParams(state.graph, state.project);
}

function liveApplyMaster() {
  if (state.graph) AudioEngine.applyMasterParams(state.graph, state.project);
}

function restartLiveIfNeeded() {
  if (!state.playing) return;
  const wasPlaying = state.playing;
  pause();
  if (wasPlaying) play();
}

function scheduleLiveRestart(delay = 180) {
  clearTimeout(state.lastRestartTimer);
  if (!state.playing) return;
  state.lastRestartTimer = setTimeout(() => { restartLiveIfNeeded(); }, delay);
}

/* -------------------------------------------------------------------------- */
/* Model operations                                                           */
/* -------------------------------------------------------------------------- */

function addTrack() {
  if (state.exporting) return;
  const snap = snapshotState();
  const track = Project.createTrack(state.project, t('trackDefault', { n: state.project.tracks.length + 1 }));
  state.selectedTrackId = track.id;
  state.selectedClipId = null;
  pushUndo(snap);
  updateEmptyState();
  renderAll();
  syncDeck();
  autosave();
  toast(t('trackAdded'));
}

async function deleteTrackWithConfirm(trackId) {
  const track = state.project.tracks.find(item => item.id === trackId);
  if (!track) return;
  const ok = await confirmDialog({
    title: t('deleteTrackTitle'),
    message: t('deleteTrackConfirm', { name: track.name }),
    confirmText: t('confirmDelete'),
    cancelText: t('cancelDialog')
  });
  if (!ok) return;
  deleteTrack(trackId);
}

function deleteTrack(trackId) {
  const track = state.project.tracks.find(item => item.id === trackId);
  if (!track) return;
  const wasPlaying = state.playing;
  if (wasPlaying) pause();
  const snap = snapshotState();
  pushUndo(snap);
  for (const clip of track.clips) state.processed.delete(clip.id);
  state.project.tracks = state.project.tracks.filter(item => item.id !== trackId);
  if (state.selectedTrackId === trackId) state.selectedTrackId = null;
  if (state.selectedClipId && !Project.findClip(state.project, state.selectedClipId)) state.selectedClipId = null;
  renderAll();
  syncDeck();
  autosave();
  if (wasPlaying) restartLiveIfNeeded();
  toast(t('trackDeleted'));
}

function splitAtPlayhead() {
  if (!state.selectedClipId) { toast(t('selectClipFirst')); return; }
  const clip = Project.findClip(state.project, state.selectedClipId);
  if (!clip) { toast(t('selectClipFirst')); return; }
  const tempo = clip.tempo || 1;
  const sourcePos = clip.trimStart + (state.playhead - clip.offset) * tempo;
  if (sourcePos - clip.trimStart < Project.MIN_CLIP || clip.trimEnd - sourcePos < Project.MIN_CLIP) {
    toast(t('playheadNotOverClip'));
    return;
  }
  const track = Project.findTrackByClip(state.project, clip.id);
  if (!track) return;
  const snap = snapshotState();
  pushUndo(snap);
  const right = Project.splitClip(state.project, clip.id, state.playhead);
  if (!right) { toast(t('playheadNotOverClip')); return; }
  Project.addClip(state.project, track.id, right);
  state.selectedClipId = right.id;
  state.processed.delete(clip.id);
  state.processed.delete(right.id);
  renderAll();
  autosave();
  restartLiveIfNeeded();
  toast(t('clipSplit'));
}

function duplicateClip(clip, track) {
  const snap = snapshotState();
  pushUndo(snap);
  const copy = JSON.parse(JSON.stringify(clip));
  state.project.counters.clip = (state.project.counters.clip || 0) + 1;
  copy.id = `clip_${state.project.counters.clip}`;
  copy.offset = clip.offset + Project.clipEffectiveDuration(clip) + 0.1;
  if (track) Project.addClip(state.project, track.id, copy);
  state.selectedClipId = copy.id;
  state.selectedTrackId = track ? track.id : state.selectedTrackId;
  renderAll();
  autosave();
  restartLiveIfNeeded();
  toast(t('clipDuplicated'));
}

function deleteClip(clipId) {
  const clip = Project.findClip(state.project, clipId);
  if (!clip) return;
  const snap = snapshotState();
  pushUndo(snap);
  state.processed.delete(clipId);
  Project.removeClip(state.project, clipId);
  state.selectedClipId = null;
  renderAll();
  autosave();
  restartLiveIfNeeded();
  toast(t('clipDeleted'));
}

function deleteSelection() {
  if (state.selectedClipId) {
    deleteClip(state.selectedClipId);
    return;
  }
  if (state.selectedTrackId) {
    deleteTrackWithConfirm(state.selectedTrackId);
  }
}

/* -------------------------------------------------------------------------- */
/* Import                                                                     */
/* -------------------------------------------------------------------------- */

async function importFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length || state.importing || state.exporting) return;
  state.importing = true;
  updateUi();
  try {
    let ctx;
    try {
      ctx = getCtx();
      if (ctx.state === 'suspended') await ctx.resume();
    } catch (err) {
      toast(t('audioUnsupported'));
      return;
    }
    const beforeSnap = snapshotState();
    let added = 0;
    let failed = 0;
    let skipped = 0;

    for (const file of files) {
      if (!isAudioFile(file)) {
        skipped += 1;
        toast(t('importUnsupported', { name: file.name || 'file' }));
        continue;
      }
      if (file.size > MAX_IMPORT_BYTES) {
        skipped += 1;
        toast(t('fileTooLarge', { name: file.name || 'file', mb: Math.round(MAX_IMPORT_BYTES / (1024 * 1024)) }));
        continue;
      }
      let buffer;
      try {
        const bytes = await file.arrayBuffer();
        buffer = await ctx.decodeAudioData(bytes);
      } catch (err) {
        failed += 1;
        toast(t('importFailed', { name: file.name || 'file' }));
        continue;
      }
      if (!buffer || !Number.isFinite(buffer.duration) || buffer.duration <= 0) {
        failed += 1;
        toast(t('importFailed', { name: file.name || 'file' }));
        continue;
      }
      const id = 'asset_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
      const asset = {
        id,
        name: file.name,
        mime: file.type || 'audio/*',
        size: file.size,
        duration: buffer.duration,
        sampleRate: buffer.sampleRate,
        channels: buffer.numberOfChannels,
        buffer,
        blob: file
      };
      state.assets.set(id, asset);
      try { await Store.saveAsset(id, file); } catch (err) { /* IndexedDB may be unavailable */ }

      let target = state.project.tracks.find(track => track.id === state.selectedTrackId)
        || state.project.tracks[state.project.tracks.length - 1];
      if (!target) {
        target = Project.createTrack(state.project, t('trackDefault', { n: state.project.tracks.length + 1 }));
        state.selectedTrackId = target.id;
      }
      const offset = Math.max(Project.trackDuration(target), state.playhead);
      const clip = Project.defaultClip(state.project, id, {
        name: file.name.replace(/\.[^.]+$/, '') || file.name,
        offset,
        trimStart: 0,
        trimEnd: buffer.duration
      });
      Project.addClip(state.project, target.id, clip);
      state.selectedClipId = clip.id;
      state.selectedTrackId = target.id;
      added += 1;
    }

    if (added > 0) {
      if (state.playing) pause();
      pushUndo(beforeSnap);
      updateEmptyState();
      renderAll();
      syncDeck();
      autosave();
      if (failed > 0 || skipped > 0) {
        toast(t('importedPartial', { ok: added, failed: failed + skipped }));
      } else {
        toast(added === 1 ? t('importedOne') : t('importedMany', { n: added }));
      }
    }
  } finally {
    state.importing = false;
    updateUi();
  }
}

/* Deterministic three-track demo mix; keeps the empty state one click away from a real session. */
async function loadDemo() {
  if (state.importing || state.exporting) return;
  let ctx;
  try {
    ctx = getCtx();
    if (ctx.state === 'suspended') await ctx.resume();
  } catch (err) {
    toast(t('audioUnsupported'));
    return;
  }
  state.importing = true;
  updateUi();
  try {
    if (state.playing) pause();
    clearTimeout(state.saveTimer);
    state.saveTimer = 0;
    const mix = createDemoMix();
    const project = Project.createProject();
    project.name = t('demoProjectName');
    const assets = new Map();
    let firstTrackId = null;
    for (const spec of mix) {
      const frames = spec.channels[0].length;
      const buffer = ctx.createBuffer(spec.channels.length, frames, DEMO_SAMPLE_RATE);
      for (let c = 0; c < spec.channels.length; c++) buffer.copyToChannel(spec.channels[c], c);
      const blob = Wav.encodeWavBlob(spec.channels, buffer.sampleRate, 16, 'audio/wav');
      const id = 'asset_demo_' + spec.id;
      const asset = {
        id, name: spec.name + '.wav', mime: 'audio/wav', size: blob.size,
        duration: buffer.duration, sampleRate: buffer.sampleRate,
        channels: buffer.numberOfChannels, buffer, blob
      };
      assets.set(id, asset);
      try { await Store.saveAsset(id, blob); } catch (err) { /* storage may be unavailable */ }
      const track = Project.createTrack(project, spec.name);
      Object.assign(track, {
        volume: spec.volume, pan: spec.pan, low: spec.low, mid: spec.mid, high: spec.high,
        hp: spec.hp, lp: spec.lp, reverb: spec.reverb, color: spec.color
      });
      if (!firstTrackId) firstTrackId = track.id;
      const clip = Project.defaultClip(project, id, {
        name: spec.name, offset: 0, trimStart: 0, trimEnd: buffer.duration,
        fadeIn: spec.fadeIn, fadeOut: spec.fadeOut
      });
      Project.addClip(project, track.id, clip);
    }
    state.project = project;
    state.assets = assets;
    state.processed = new Map();
    state.envelopeCache = new Map();
    state.selectedClipId = null;
    state.selectedTrackId = firstTrackId;
    state.playhead = 0;
    state.region = null;
    state.undoStack = [];
    state.redoStack = [];
    el.projectName.value = project.name;
    el.snapToggle.checked = project.snap;
    el.timeDisplay.textContent = formatTime(0);
    try { await Store.pruneAssets([...assets.keys()]); } catch (err) { /* ignore */ }
    try { await Store.saveProject(Project.serialize(project, [...assets.values()].map(metaOfAsset))); setSaveState('saved'); } catch (err) { setSaveState('error'); }
    updateEmptyState();
    renderAll();
    syncDeck();
    updateDocumentTitle();
    toast(t('demoLoaded'));
  } catch (err) {
    console.error('demo failed', err);
    toast(t('demoFailed'));
  } finally {
    state.importing = false;
    updateUi();
  }
}

/* -------------------------------------------------------------------------- */
/* Inspector & Master                                                         */
/* -------------------------------------------------------------------------- */

function sliderRow(label, min, max, step, value, fmt, onChange, opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'ctrl-grid';
  const id = `ae_rng_${++state.sliderUid}`;
  const l = document.createElement('label');
  l.textContent = label;
  l.htmlFor = id;
  const input = document.createElement('input');
  input.type = 'range';
  input.id = id;
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  const out = document.createElement('span');
  out.className = 'val';
  out.textContent = fmt(Number(value));
  const updateFill = () => {
    const current = Number(input.value);
    const pct = ((current - min) / (max - min || 1)) * 100;
    input.style.setProperty('--pct', `${clamp(pct, 0, 100)}%`);
  };
  updateFill();
  let undoPushed = false;
  input.addEventListener('pointerdown', () => { undoPushed = false; });
  input.addEventListener('input', () => {
    if (!undoPushed) {
      pushUndo();
      undoPushed = true;
    }
    const next = parseFloat(input.value);
    out.textContent = fmt(next);
    updateFill();
    onChange(next);
  });
  input.addEventListener('change', () => {
    undoPushed = false;
    if (typeof opts.onReshape === 'function') opts.onReshape();
    autosave();
  });
  wrap.append(l, input, out);
  return wrap;
}

function renderInspector() {
  if (!el.inspectorBody) return;
  el.inspectorBody.replaceChildren();
  const clip = state.selectedClipId ? Project.findClip(state.project, state.selectedClipId) : null;
  const track = clip ? Project.findTrackByClip(state.project, clip.id) : (state.selectedTrackId ? state.project.tracks.find(item => item.id === state.selectedTrackId) : null);
  if (clip) {
    buildClipInspector(clip, track);
  } else if (track) {
    buildTrackInspector(track);
  } else {
    const empty = document.createElement('p');
    empty.className = 'ae-empty-hint';
    empty.textContent = t('inspectorEmpty');
    el.inspectorBody.append(empty);
  }
}

function itemHead(iconName, text) {
  const head = document.createElement('div');
  head.className = 'ae-item-head';
  head.innerHTML = iconSvg(iconName);
  const h = document.createElement('h3');
  h.textContent = text;
  head.append(h);
  return head;
}

function buildClipInspector(clip, track) {
  const body = el.inspectorBody;
  body.append(itemHead('music', t('clipHeading', { name: clip.name })));

  const sec1 = document.createElement('div');
  sec1.className = 'section-label';
  sec1.textContent = t('levelsFades');
  body.append(sec1);

  body.append(sliderRow(t('volume'), 0, 2, 0.01, clip.volume, v => t('volumeMultiplier', { n: v.toFixed(2) }), v => {
    clip.volume = v;
    autosave();
    scheduleLiveRestart();
  }));
  body.append(sliderRow(t('fadeIn'), 0, 20, 0.1, clip.fadeIn, v => t('fadeUnit', { n: v.toFixed(1) }), v => {
    clip.fadeIn = v;
    autosave();
    scheduleLiveRestart();
  }));
  body.append(sliderRow(t('fadeOut'), 0, 20, 0.1, clip.fadeOut, v => t('fadeUnit', { n: v.toFixed(1) }), v => {
    clip.fadeOut = v;
    autosave();
    scheduleLiveRestart();
  }));

  const sec2 = document.createElement('div');
  sec2.className = 'section-label';
  sec2.textContent = t('timePitch');
  body.append(sec2);

  body.append(sliderRow(t('tempo'), 0.5, 2, 0.01, clip.tempo, v => t('volumeMultiplier', { n: v.toFixed(2) }), v => {
    clip.tempo = v;
    state.processed.delete(clip.id);
    refreshClipVisual(clip);
    autosave();
    scheduleLiveRestart(220);
  }));
  body.append(sliderRow(t('pitch'), -12, 12, 1, clip.pitch, v => `${v > 0 ? '+' : ''}${t('semitones', { n: v })}`, v => {
    clip.pitch = v;
    state.processed.delete(clip.id);
    autosave();
    scheduleLiveRestart(220);
  }));

  const asset = state.assets.get(clip.assetId);
  const info = document.createElement('p');
  info.className = 'ae-trim-info';
  const source = asset ? ` · ${t('sourceDuration', { n: asset.duration.toFixed(1) })}` : '';
  info.textContent = `${t('trimInfo', { start: clip.trimStart.toFixed(2), end: clip.trimEnd.toFixed(2) })}${source}`;
  body.append(info);

  const row = document.createElement('div');
  row.className = 'btn-row';
  const dup = document.createElement('button');
  dup.type = 'button';
  dup.className = 'ae-btn ae-btn--sm';
  dup.innerHTML = `${iconSvg('duplicate')}<span>${t('duplicate')}</span>`;
  dup.addEventListener('click', () => duplicateClip(clip, track));
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'ae-btn ae-btn--sm ae-btn--danger';
  del.innerHTML = `${iconSvg('trash')}<span>${t('delete')}</span>`;
  del.addEventListener('click', () => deleteClip(clip.id));
  row.append(dup, del);
  body.append(row);
}

function buildTrackInspector(track) {
  const body = el.inspectorBody;
  body.append(itemHead('sliders', t('trackHeading', { name: track.name })));

  body.append(sliderRow(t('volume'), 0, 2, 0.01, track.volume, v => t('volumeMultiplier', { n: v.toFixed(2) }), v => {
    track.volume = v;
    liveApplyAll();
    autosave();
  }));
  body.append(sliderRow(t('pan'), -1, 1, 0.01, track.pan, v => (Math.abs(v) < 0.005 ? t('panCenter') : v < 0 ? t('panLeft', { n: Math.round(-v * 100) }) : t('panRight', { n: Math.round(v * 100) })), v => {
    track.pan = v;
    liveApplyAll();
    autosave();
  }));

  const sec = document.createElement('div');
  sec.className = 'section-label';
  sec.textContent = t('eq');
  body.append(sec);
  for (const [key, label] of [['low', 'bass'], ['mid', 'mid'], ['high', 'treble']]) {
    body.append(sliderRow(t(label), -12, 12, 0.5, track[key], v => t('decibels', { n: v.toFixed(1) }), v => {
      track[key] = v;
      liveApplyAll();
      autosave();
    }));
  }

  const sec2 = document.createElement('div');
  sec2.className = 'section-label';
  sec2.textContent = t('filtersSpace');
  body.append(sec2);
  body.append(sliderRow(t('highPass'), 20, 20000, 10, track.hp, v => (v >= 1000 ? `${(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`), v => {
    track.hp = v;
    liveApplyAll();
    autosave();
  }));
  body.append(sliderRow(t('lowPass'), 100, 20000, 100, track.lp, v => (v >= 1000 ? `${(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`), v => {
    track.lp = v;
    liveApplyAll();
    autosave();
  }));
  body.append(sliderRow(t('reverbSend'), 0, 1, 0.01, track.reverb, v => t('percent', { n: Math.round(v * 100) }), v => {
    track.reverb = v;
    liveApplyAll();
    autosave();
  }));

  const row = document.createElement('div');
  row.className = 'btn-row';
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'ae-btn ae-btn--sm ae-btn--danger';
  del.innerHTML = `${iconSvg('trash')}<span>${t('deleteTrack')}</span>`;
  del.addEventListener('click', () => deleteTrackWithConfirm(track.id));
  row.append(del);
  body.append(row);
}

function renderMaster() {
  if (!el.masterBody) return;
  el.masterBody.replaceChildren();
  const m = state.project.master;
  el.masterBody.append(sliderRow(t('masterVolume'), 0, 2, 0.01, m.volume, v => t('percent', { n: Math.round(v * 100) }), v => {
    m.volume = v;
    liveApplyMaster();
    autosave();
  }));

  const sec = document.createElement('div');
  sec.className = 'section-label';
  sec.textContent = t('masterEq');
  el.masterBody.append(sec);
  for (const [key, label] of [['low', 'bass'], ['mid', 'mid'], ['high', 'treble']]) {
    el.masterBody.append(sliderRow(t(label), -12, 12, 0.5, m[key], v => t('decibels', { n: v.toFixed(1) }), v => {
      m[key] = v;
      liveApplyMaster();
      autosave();
    }));
  }

  const sec2 = document.createElement('div');
  sec2.className = 'section-label';
  sec2.textContent = t('reverb');
  el.masterBody.append(sec2);
  el.masterBody.append(sliderRow(t('wetMix'), 0, 1, 0.01, m.reverbWet, v => t('percent', { n: Math.round(v * 100) }), v => {
    m.reverbWet = v;
    liveApplyMaster();
    autosave();
  }));
  el.masterBody.append(sliderRow(t('roomSize'), 0.3, 5, 0.1, m.reverbDecay, v => t('secondsUnit', { n: v.toFixed(1) }), v => {
    m.reverbDecay = v;
    liveApplyMaster();
    autosave();
  }));

  const sec3 = document.createElement('div');
  sec3.className = 'section-label';
  sec3.textContent = t('compressor');
  el.masterBody.append(sec3);
  el.masterBody.append(sliderRow(t('threshold'), -48, 0, 1, m.compThreshold, v => t('decibels', { n: Math.round(v) }), v => {
    m.compThreshold = v;
    liveApplyMaster();
    autosave();
  }));
  el.masterBody.append(sliderRow(t('ratio'), 1, 20, 0.5, m.compRatio, v => `${v.toFixed(1)}:1`, v => {
    m.compRatio = v;
    liveApplyMaster();
    autosave();
  }));
}

/* -------------------------------------------------------------------------- */
/* Persistence                                                                */
/* -------------------------------------------------------------------------- */

function autosave() {
  if (!state.restoreDone) return;
  clearTimeout(state.saveTimer);
  setSaveState('saving');
  state.saveTimer = setTimeout(() => {
    state.saveTimer = 0;
    saveProjectNow();
  }, 420);
}

async function saveProjectNow() {
  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
    state.saveTimer = 0;
  }
  setSaveState('saving');
  try {
    const payload = Project.serialize(state.project, [...state.assets.values()].map(metaOfAsset));
    await Store.saveProject(payload);
    setSaveState('saved');
    return true;
  } catch (err) {
    console.warn('autosave failed', err);
    setSaveState('error');
    return false;
  }
}

function flushSave() {
  if (!state.restoreDone) return;
  saveProjectNow();
}

async function restore() {
  try {
    const saved = await Store.loadProject();
    if (!saved || !saved.project) {
      state.restoreDone = true;
      return false;
    }
    const project = Project.normalizeProject(saved.project);
    const assets = new Map();
    let missing = 0;
    for (const meta of (saved.assets || [])) {
      const blob = await Store.getAsset(meta.id);
      if (!blob) { missing += 1; continue; }
      try {
        const ctx = getCtx();
        const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
        assets.set(meta.id, { ...meta, buffer, blob });
      } catch (err) {
        missing += 1;
      }
    }
    const used = new Set(project.tracks.flatMap(track => track.clips.map(clip => clip.assetId)));
    for (const id of [...assets.keys()]) if (!used.has(id)) assets.delete(id);
    state.project = project;
    state.assets = assets;
    state.processed = new Map();
    state.envelopeCache = new Map();
    state.selectedClipId = null;
    state.selectedTrackId = null;
    state.playhead = 0;
    state.region = null;
    state.undoStack = [];
    state.redoStack = [];
    el.projectName.value = project.name || '';
    el.snapToggle.checked = project.snap !== false;
    el.timeDisplay.textContent = formatTime(0);
    Store.pruneAssets(used).catch(() => {});
    state.restoreDone = true;
    if (project.tracks.length > 0) toast(missing ? t('assetsMissing') : t('projectRestored'));
    return project.tracks.length > 0;
  } catch (err) {
    console.warn('restore failed', err);
    state.restoreDone = true;
    return false;
  }
}

async function buildProjectFile() {
  const payload = Project.serialize(state.project, [...state.assets.values()].map(metaOfAsset));
  const audio = {};
  for (const asset of state.assets.values()) {
    if (!asset.blob) continue;
    const bytes = new Uint8Array(await asset.blob.arrayBuffer());
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    audio[asset.id] = btoa(binary);
  }
  payload.audio = audio;
  return JSON.stringify(payload, null, 2);
}

async function openProjectFile(file) {
  if (!file || state.exporting) return;
  let json;
  try {
    json = JSON.parse(await file.text());
  } catch (err) {
    toast(t('invalidProject'));
    return;
  }
  let data;
  try {
    data = Project.deserialize(json);
  } catch (err) {
    toast(t('invalidProject'));
    return;
  }
  if (state.playing) pause();
  stopLive();
  let ctx;
  try { ctx = getCtx(); } catch (err) { toast(t('audioUnsupported')); return; }
  const project = Project.normalizeProject(data.project);
  const assets = new Map();
  let failed = 0;
  for (const meta of data.assets || []) {
    const b64 = data.audio && data.audio[meta.id];
    if (!b64) { failed += 1; continue; }
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: meta.mime || 'audio/wav' });
      const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
      const asset = {
        id: meta.id,
        name: meta.name || 'Audio',
        mime: meta.mime || blob.type || 'audio/*',
        size: meta.size || blob.size,
        duration: buffer.duration,
        sampleRate: buffer.sampleRate,
        channels: buffer.numberOfChannels,
        buffer,
        blob
      };
      assets.set(meta.id, asset);
      try { await Store.saveAsset(meta.id, blob); } catch (err) { /* ignore */ }
    } catch (err) {
      failed += 1;
      toast(t('assetFailed', { name: meta.name || meta.id }));
    }
  }
  const used = new Set(project.tracks.flatMap(track => track.clips.map(clip => clip.assetId)));
  for (const id of [...assets.keys()]) if (!used.has(id)) assets.delete(id);
  state.project = project;
  state.assets = assets;
  state.processed = new Map();
  state.envelopeCache = new Map();
  state.selectedClipId = null;
  state.selectedTrackId = null;
  state.region = null;
  state.playhead = 0;
  state.undoStack = [];
  state.redoStack = [];
  Store.pruneAssets(used).catch(() => {});
  el.projectName.value = state.project.name || '';
  el.snapToggle.checked = state.project.snap !== false;
  el.timeDisplay.textContent = formatTime(0);
  updateEmptyState();
  renderAll();
  syncDeck();
  autosave();
  updateDocumentTitle();
  toast(failed ? t('assetsMissing') : t('projectOpened'));
}

async function newProject() {
  const ok = await confirmDialog({
    title: t('newConfirmTitle'),
    message: t('newConfirmText'),
    confirmText: t('newConfirm'),
    cancelText: t('cancelDialog')
  });
  if (!ok) return;
  clearTimeout(state.saveTimer);
  state.saveTimer = 0;
  pause();
  stopLive();
  state.project = Project.createProject();
  state.assets = new Map();
  state.processed = new Map();
  state.envelopeCache = new Map();
  state.selectedClipId = null;
  state.selectedTrackId = null;
  state.playhead = 0;
  state.region = null;
  state.undoStack = [];
  state.redoStack = [];
  el.projectName.value = '';
  el.snapToggle.checked = state.project.snap;
  el.timeDisplay.textContent = formatTime(0);
  updateEmptyState();
  renderAll();
  syncDeck();
  Store.clearAll().catch(() => {});
  setSaveState('saved');
  updateDocumentTitle();
  toast(t('projectNew'));
}

function download(blob, filename) {
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* -------------------------------------------------------------------------- */
/* Export modal & render                                                      */
/* -------------------------------------------------------------------------- */

function setExportProgress(progress, key, vars) {
  const value = clamp(Number(progress) || 0, 0, 1);
  const percent = Math.round(value * 100);
  if (el.exBar) el.exBar.style.width = `${percent}%`;
  if (el.exBarRole) el.exBarRole.setAttribute('aria-valuenow', String(percent));
  if (key) {
    state.exportStatusKey = key;
    state.exportStatusVars = vars || null;
    if (el.exStatus) el.exStatus.textContent = t(key, vars);
  }
}

function updateExportKbpsVisibility() {
  if (el.exKbpsRow) el.exKbpsRow.hidden = !el.exFormat || el.exFormat.value !== 'mp3';
}

function setCancelLabel(exporting) {
  if (!el.exCancel) return;
  el.exCancel.dataset.i18n = exporting ? 'cancelExport' : 'cancel';
  el.exCancel.textContent = t(exporting ? 'cancelExport' : 'cancel');
}

function openExportModal() {
  if (Project.projectDuration(state.project) <= 0) { toast(t('exportEmpty')); return; }
  if (state.processing) { toast(t('processing')); return; }
  if (state.exporting) return;
  state.modalLastFocus = document.activeElement;
  if (el.exRange && !state.region && el.exRange.value === 'region') el.exRange.value = 'all';
  if (el.exProgress) el.exProgress.hidden = true;
  if (el.exGo) el.exGo.disabled = false;
  setCancelLabel(false);
  setExportProgress(0, 'exporting');
  updateExportKbpsVisibility();
  if (el.exportArt) el.exportArt.setAttribute('src', stillFor('rendering'));
  el.exportModal.hidden = false;
  document.body.classList.add('modal-open');
  setTimeout(() => { if (el.exGo) el.exGo.focus(); }, 20);
}

function closeExportModal(force = false) {
  if (!el.exportModal || el.exportModal.hidden) return;
  if (state.exporting && !force) {
    state.exportCanceled = true;
  }
  el.exportModal.hidden = true;
  document.body.classList.remove('modal-open');
  if (state.modalLastFocus && typeof state.modalLastFocus.focus === 'function') {
    try { state.modalLastFocus.focus(); } catch (err) { /* ignore */ }
  }
}

function trapModalFocus(event) {
  if (!el.exportModal || el.exportModal.hidden || event.key !== 'Tab') return;
  const focusable = $$('a[href], button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled)', el.exportDialog)
    .filter(node => node.offsetParent !== null && typeof node.focus === 'function');
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

async function doExport() {
  if (state.exporting) return;
  const total = Project.projectDuration(state.project);
  if (total <= 0) { toast(t('exportEmpty')); return; }
  const useRegion = el.exRange.value === 'region';
  if (useRegion && !state.region) { toast(t('exportNoRegion')); return; }
  const format = el.exFormat.value;
  const rate = parseInt(el.exRate.value, 10) || 44100;
  const region = useRegion ? { ...state.region } : null;

  state.exporting = true;
  state.exportCanceled = false;
  state.exportStatusKey = '';
  state.exportStatusVars = null;
  if (el.exProgress) el.exProgress.hidden = false;
  if (el.exGo) el.exGo.disabled = true;
  setCancelLabel(true);
  setExportProgress(0.02, 'exportRendering', { n: 2 });
  syncDeck();
  updateUi();

  try {
    await ensureProcessed();
    if (state.exportCanceled) throw new Error('cancelled');
    const sliced = await AudioEngine.exportRegion(state.project, state.assets, state.processed, {
      region,
      sampleRate: rate,
      onRender: progress => {
        const p = clamp(progress, 0, 1);
        setExportProgress(0.05 + p * 0.5, 'exportRendering', { n: Math.round(p * 100) });
      }
    }, Project);
    if (state.exportCanceled) throw new Error('cancelled');

    let blob;
    let ext;
    if (format === 'wav16' || format === 'wav24') {
      setExportProgress(0.86, 'exportEncoding');
      blob = Wav.encodeWavBlob(sliced.channels, sliced.sampleRate, format === 'wav24' ? 24 : 16);
      ext = '.wav';
    } else {
      const kbps = parseInt(el.exKbps.value, 10) || 192;
      setExportProgress(0.55, 'exportEncodingMp3', { n: 0 });
      const result = await Mp3.encodeMp3Async(sliced.channels, sliced.sampleRate, kbps, progress => {
        const p = clamp(progress, 0, 1);
        setExportProgress(0.55 + p * 0.45, 'exportEncodingMp3', { n: Math.round(p * 100) });
      }, { isCancelled: () => state.exportCanceled });
      blob = result.blob;
      ext = '.mp3';
    }
    if (state.exportCanceled) throw new Error('cancelled');
    setExportProgress(1, 'exportDone');
    download(blob, `${projectSlug()}${useRegion ? '-selection' : ''}${ext}`);
    setTimeout(() => {
      if (!state.exporting && el.exportModal && !el.exportModal.hidden) closeExportModal(true);
    }, 700);
  } catch (error) {
    if (state.exportCanceled || (error && error.message === 'cancelled')) {
      toast(t('exportCanceled'));
    } else {
      console.error('export failed', error);
      toast(t('exportFailed', { msg: error && error.message ? error.message : 'error' }));
      flashDeckError();
    }
  } finally {
    state.exporting = false;
    if (el.exGo) el.exGo.disabled = false;
    setCancelLabel(false);
    syncDeck();
    updateUi();
    setTimeout(() => {
      if (!state.exporting && el.exProgress) el.exProgress.hidden = true;
    }, 1600);
  }
}

/* -------------------------------------------------------------------------- */
/* Language                                                                   */
/* -------------------------------------------------------------------------- */

function updateLanguage() {
  applyStatic(document);
  if (state.exporting) {
    setCancelLabel(true);
    if (state.exportStatusKey && el.exStatus) el.exStatus.textContent = t(state.exportStatusKey, state.exportStatusVars);
  } else {
    setCancelLabel(false);
  }
  setSaveState(state.saveStatus);
  renderAll();
  syncDeck();
  updateDocumentTitle();
}

/* -------------------------------------------------------------------------- */
/* More menu / dock tabs / drop                                               */
/* -------------------------------------------------------------------------- */

function setMoreMenu(open) {
  moreMenuOpen = !!open;
  if (el.head) el.head.dataset.menu = moreMenuOpen ? 'open' : 'closed';
  if (el.moreToggle) el.moreToggle.setAttribute('aria-expanded', String(moreMenuOpen));
}

function setDockTab(tab) {
  const next = tab === 'master' ? 'master' : 'inspector';
  if (el.dock) el.dock.dataset.tab = next;
  if (el.dockTabInspector) el.dockTabInspector.setAttribute('aria-selected', String(next === 'inspector'));
  if (el.dockTabMaster) el.dockTabMaster.setAttribute('aria-selected', String(next === 'master'));
}

function setDropOverlay(show) {
  if (el.dropOverlay) el.dropOverlay.hidden = !show;
  if (el.dropZone) el.dropZone.classList.toggle('is-drag', show);
}

function hasFiles(event) {
  const dt = event.dataTransfer;
  if (!dt) return false;
  if (dt.types) {
    for (const type of dt.types) if (type === 'Files') return true;
  }
  return !!(dt.files && dt.files.length);
}

/* -------------------------------------------------------------------------- */
/* Events                                                                     */
/* -------------------------------------------------------------------------- */

function bindEvents() {
  if (el.moreToggle) {
    el.moreToggle.addEventListener('click', event => {
      event.stopPropagation();
      setMoreMenu(!moreMenuOpen);
    });
  }
  document.addEventListener('pointerdown', event => {
    if (!moreMenuOpen) return;
    if (el.head && !el.head.contains(event.target)) setMoreMenu(false);
  });
  if (el.mainToolbar) {
    el.mainToolbar.addEventListener('click', event => {
      if (event.target.closest('button')) setMoreMenu(false);
    });
  }

  $('#btnPlay').addEventListener('click', () => { play(); });
  $('#btnStop').addEventListener('click', () => { stop(); });
  $('#btnSplit').addEventListener('click', () => { splitAtPlayhead(); });
  $('#btnAddTrack').addEventListener('click', () => { addTrack(); });
  $('#btnUndo').addEventListener('click', () => { undo(); });
  $('#btnRedo').addEventListener('click', () => { redo(); });
  $('#btnImport').addEventListener('click', () => el.fileInput.click());
  if (el.emptyImportBtn) el.emptyImportBtn.addEventListener('click', () => el.fileInput.click());
  if (el.emptyDemoBtn) el.emptyDemoBtn.addEventListener('click', () => { loadDemo(); });

  el.fileInput.addEventListener('change', () => {
    const files = Array.from(el.fileInput.files || []);
    el.fileInput.value = '';
    if (files.length) importFiles(files);
  });

  const openPicker = () => el.projectInput.click();
  $('#btnOpen').addEventListener('click', openPicker);
  if (el.emptyOpenBtn) el.emptyOpenBtn.addEventListener('click', openPicker);
  el.projectInput.addEventListener('change', () => {
    const file = el.projectInput.files && el.projectInput.files[0];
    el.projectInput.value = '';
    if (file) openProjectFile(file);
  });

  $('#btnNew').addEventListener('click', () => { newProject(); });
  $('#btnSave').addEventListener('click', async () => {
    const ok = await saveProjectNow();
    if (ok) toast(t('saved'));
  });
  $('#btnExportProject').addEventListener('click', async () => {
    try {
      const text = await buildProjectFile();
      download(new Blob([text], { type: 'application/json' }), `${projectSlug()}.project.json`);
      toast(t('projectExported'));
    } catch (err) {
      console.error(err);
      toast(t('exportFailed', { msg: err && err.message ? err.message : 'error' }));
    }
  });

  el.snapToggle.addEventListener('change', () => {
    const next = el.snapToggle.checked;
    if (next === (state.project.snap !== false)) return;
    const snap = snapshotState();
    state.project.snap = next;
    pushUndo(snap);
    autosave();
  });

  el.zoomSlider.addEventListener('input', () => {
    setZoom(parseInt(el.zoomSlider.value, 10));
  });
  $('#zoomOut').addEventListener('click', () => setZoom(state.zoom - 12));
  $('#zoomIn').addEventListener('click', () => setZoom(state.zoom + 12));

  $('#btnExport').addEventListener('click', openExportModal);
  $('#exCancel').addEventListener('click', () => closeExportModal());
  $('#exClose').addEventListener('click', () => closeExportModal());
  $('#exGo').addEventListener('click', () => doExport());
  el.exFormat.addEventListener('change', updateExportKbpsVisibility);
  el.exportModal.addEventListener('click', event => {
    if (event.target === el.exportModal) closeExportModal();
  });
  document.addEventListener('keydown', event => {
    if (!el.exportModal.hidden && event.key === 'Escape') {
      event.preventDefault();
      closeExportModal();
      return;
    }
    if (!el.exportModal.hidden) trapModalFocus(event);
  });

  el.clearRegion.addEventListener('click', () => {
    state.region = null;
    renderRuler(contentWidth());
    updateOverlays();
    updateRegionInfo();
    updateUi();
  });

  if (el.dockTabInspector) el.dockTabInspector.addEventListener('click', () => setDockTab('inspector'));
  if (el.dockTabMaster) el.dockTabMaster.addEventListener('click', () => setDockTab('master'));

  bindRuler();

  el.timelineScroll.addEventListener('scroll', () => {
    updateOverlays();
    if (el.trackHeads) el.trackHeads.scrollTop = el.timelineScroll.scrollTop;
  }, { passive: true });

  el.projectName.addEventListener('change', () => {
    const next = el.projectName.value.trim().slice(0, 80);
    if (next === (state.project.name || '')) { el.projectName.value = next; return; }
    const snap = snapshotState();
    state.project.name = next;
    el.projectName.value = next;
    pushUndo(snap);
    autosave();
    updateDocumentTitle();
  });
  el.projectName.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); el.projectName.blur(); }
  });

  window.addEventListener('project:langchange', () => { updateLanguage(); });
  window.addEventListener('ae:langchange', () => { updateLanguage(); });

  window.addEventListener('dragover', event => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  });
  window.addEventListener('dragenter', event => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    state.dragDepth += 1;
    setDropOverlay(true);
  });
  window.addEventListener('dragleave', event => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    state.dragDepth = Math.max(0, state.dragDepth - 1);
    if (state.dragDepth === 0) setDropOverlay(false);
  });
  window.addEventListener('drop', event => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    state.dragDepth = 0;
    setDropOverlay(false);
    const all = Array.from(event.dataTransfer.files || []);
    const audio = all.filter(isAudioFile);
    if (audio.length) importFiles(audio);
    else if (all.length) toast(t('importUnsupported', { name: all[0].name || 'file' }));
  });

  window.addEventListener('keydown', event => {
    const target = event.target || {};
    const tag = (target.tagName || '').toUpperCase();
    const isText = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    if (event.key === 'Escape') {
      if (!el.exportModal.hidden) return;
      if (moreMenuOpen) { setMoreMenu(false); return; }
      if (state.selectedClipId || state.selectedTrackId) {
        state.selectedClipId = null;
        state.selectedTrackId = null;
        renderAll();
      }
      return;
    }
    if (isText) return;
    const mod = event.metaKey || event.ctrlKey;
    const key = String(event.key || '').toLowerCase();
    if (mod && key === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (mod && key === 'y') { event.preventDefault(); redo(); return; }
    if (mod && key === 's') { event.preventDefault(); saveProjectNow(); return; }
    if (tag === 'BUTTON' || tag === 'A') {
      if (event.code === 'Space') return;
    }
    if (event.code === 'Space') { event.preventDefault(); play(); }
    else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); deleteSelection(); }
    else if (key === 's' && !mod) { splitAtPlayhead(); }
    else if (event.key === 'Home') { event.preventDefault(); seekPlayback(0); }
    else if (event.key === 'End') { event.preventDefault(); seekPlayback(Project.projectDuration(state.project)); }
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const step = event.shiftKey ? 1 : (state.project.grid || Project.DEFAULT_GRID);
      seekPlayback(state.playhead + (event.key === 'ArrowRight' ? step : -step));
    }
  });

  window.addEventListener('resize', () => {
    clearTimeout(state.resizeTimer);
    state.resizeTimer = setTimeout(() => { renderAll(); }, 160);
  });

  window.addEventListener('pagehide', flushSave);
  window.addEventListener('beforeunload', () => {
    flushSave();
    stopLive();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushSave();
  });
}

function setZoom(next) {
  const value = clamp(Math.round(Number(next) || 60), 8, 220);
  if (value === state.zoom) return;
  state.zoom = value;
  el.zoomSlider.value = String(value);
  const min = Number(el.zoomSlider.min) || 8;
  const max = Number(el.zoomSlider.max) || 220;
  el.zoomSlider.style.setProperty('--pct', `${((value - min) / (max - min)) * 100}%`);
  renderAll();
}

/* -------------------------------------------------------------------------- */
/* Init                                                                       */
/* -------------------------------------------------------------------------- */

async function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : '';
  initLang(shellLang || detectLang());
  applyStatic(document);
  updateExportKbpsVisibility();
  bindEvents();
  initGlass(document);
  stage = createStage(el.emptyStage, { reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });

  el.projectName.value = state.project.name || '';
  updateZoomUi();
  syncDeck();
  setSaveState('saved');

  await restore();
  updateEmptyState();
  renderAll();
  updateUi();
  syncDeck();
  updateDocumentTitle();
  el.timeDisplay.textContent = formatTime(state.playhead);
  requestAnimationFrame(() => updateOverlays());

  window.__audioEditor = {
    getState: () => ({
      project: JSON.parse(JSON.stringify(state.project)),
      playing: state.playing,
      playhead: state.playhead,
      region: state.region,
      selectedClipId: state.selectedClipId,
      selectedTrackId: state.selectedTrackId,
      exporting: state.exporting,
      processing: state.processing,
      importing: state.importing,
      deckState: state.deckState,
      saveStatus: state.saveStatus,
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      zoom: state.zoom,
      assets: [...state.assets.values()].map(metaOfAsset)
    }),
    getAudioState: () => ({
      playing: state.playing,
      playhead: state.playhead,
      ctxState: state.ctx ? state.ctx.state : 'none',
      graph: Boolean(state.graph)
    }),
    stage: () => stage,
    loadDemo,
    importFiles,
    play,
    pause,
    stop,
    splitAtPlayhead,
    addTrack,
    deleteTrack,
    duplicateClip,
    deleteClip,
    undo,
    redo,
    setZoom,
    openExportModal,
    closeExportModal,
    doExport,
    saveProjectNow,
    buildProjectFile,
    openProjectFile,
    getLang
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
