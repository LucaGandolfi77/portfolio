/**
 * main.js — MIRA's camera shell.
 *
 * One camera stream, one face model, one render loop. Lenses (Face Lab),
 * looks (RAVE + Camera Tracker), scan (Vision Lab + Armochromy) and Snack
 * Attack all read the same frame and the same landmarks.
 */

import { FaceLandmarker, HandLandmarker, ImageSegmenter, FilesetResolver } from '../../_vision/mediapipe/vision_bundle.js';
import {
  M68, CHAINS, faceMetrics, faceBox, boxToScreen, lmToScreen, setMirror
} from './metrics.js';
import { CATEGORIES, LENSES, STICKERS, findLens, findSticker, lensesFor } from './lenses.js';
import { applyLens, reactionOf, lensFilter } from './effects.js';
import { drawStickers, hitSticker, dragSticker, normalizeOffsets } from './props.js';
import { ReactionSystem } from './reactions.js';
import { LOOKS, findLook } from './looks.js';
import { LookEngine } from './look-engine.js';
import { SnackAttack } from './game.js';
import {
  SKIN_POINTS, HAIR_POINTS, averageColor, classifySeason, smileScore, smileLabel, describePose
} from './scan.js';
import { parseRecipe, buildRecipe, recipeUrl, stackTitle } from './stack.js';
import {
  AirDraw, HAND_CONNECTIONS, handLandmarkToScreen, handPoint, isPinching, primaryHand
} from '../../_vision/hands/hands.js';
import { Design, PRESETS } from '../../_vision/hands/nail-design.js';
import { NailRenderer } from '../../_vision/hands/nail-renderer.js';
import { handFacing } from '../../_vision/hands/nail-geometry.js';
import { CHARACTERS, findCharacter } from '../../_vision/hands/puppet-config.js';
import { createRig, updateRig, handMetrics } from '../../_vision/hands/puppet-rig.js';
import { drawPuppet } from '../../_vision/hands/puppet-render.js';
import { NeuralEngine } from '../../_vision/neural/neural.js';
import { NEURAL_STYLES } from '../../_vision/neural/styles.js';

const $ = (id) => document.getElementById(id);

const SETTINGS_KEY = 'pf.mira.settings_v1';
const GALLERY_KEY = 'pf.mira.gallery_v1';
const STATS_KEY = 'pf.mira.stats_v1';
const BEST_KEY = 'pf.mira.game_v1';
const MAX_GALLERY = 8;

const S = {
  shelf: 'lens',
  category: 'classic',
  lens: 'none',
  look: 'none',
  lookIntensity: 1,
  stickers: new Set(),
  offsets: {},
  mirror: true,
  facing: 'user',
  grid: false,
  timer: false,
  running: false,
  modelReady: false,
  handReady: false,
  handLoading: false,
  handError: false,
  portraitReady: false,
  portraitLoading: false,
  portraitError: false,
  portraitCoverage: 0,
  lookReady: false,
  faces: 0,
  blinkCount: 0,
  lastBlink: 0,
  frames: 0,
  fps: 0,
  fpsAt: 0,
  lastLM: null,
  lastMetrics: null,
  lastBS: null,
  lastHands: null,
  lastHandedness: null,
  lastAirTip: null,
  lastAirPinch: false,
  lastPortrait: 0,
  lastDetect: 0,
  lastUI: 0,
  lastFrame: 0,
  palette: null,
  airColor: '#3ee6ff',
  airSize: 6,
  airActive: false,
  nailPreset: 'neon',
  puppetCharacter: 'sock',
  gameInput: 'mouth',
  puppetRigs: [],
  puppetGestures: [],
  stats: null,
  game: null,
  capturing: false,
  wiping: false
};

const video = $('camera');
const lookCanvas = $('lookCanvas');
const fx = $('fxCanvas');
const fctx = fx.getContext('2d');
const handCanvas = $('handCanvas');
const hctx = handCanvas.getContext('2d');
const orig = document.createElement('canvas');
const octx = orig.getContext('2d');
const region = document.createElement('canvas');
const sample = document.createElement('canvas');
sample.width = 320; sample.height = 240;
const sctx = sample.getContext('2d', { willReadFrequently: true });
const reactions = new ReactionSystem();
const lookEngine = new LookEngine(lookCanvas);

let VW = 0, VH = 0, drawW = 0, drawH = 0, offX = 0, offY = 0;
let faceLandmarker = null;
let handLandmarker = null;
let handPromise = null;
let portraitSegmenter = null;
let portraitPromise = null;
let portraitMask = null;
let portraitMaskW = 0;
let portraitMaskH = 0;
let portraitBusy = false;
const segInput = document.createElement('canvas');
segInput.width = 256; segInput.height = 192;
const segCtx = segInput.getContext('2d', { willReadFrequently: true });
const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
const portraitCanvas = document.createElement('canvas');
const portraitCtx = portraitCanvas.getContext('2d');
const blurCanvas = document.createElement('canvas');
const blurCtx = blurCanvas.getContext('2d');
const air = new AirDraw();
const AIR_COLORS = ['#3ee6ff', '#ff5f9e', '#ffd166', '#52ff9e', '#b28dff', '#ffffff'];
const nailDesign = new Design();
const nailsCanvas = document.createElement('canvas');
const nailRenderer = new NailRenderer(nailsCanvas, nailDesign);
const neural = new NeuralEngine();
let neuralResult = null;
let neuralStyle = 'candy';
let neuralBusy = false;

/* ── tiny helpers ────────────────────────────────────────────── */

function toast(message, color) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.textContent = message;
  if (color) node.style.borderLeftColor = color;
  $('toasts').appendChild(node);
  setTimeout(() => {
    node.style.opacity = '0';
    node.style.transition = 'opacity .35s';
    setTimeout(() => node.remove(), 400);
  }, 2800);
}

function loadJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value == null ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (error) { return false; }
}

function formatTime(date = new Date()) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function download(url, name) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => link.remove(), 300);
}

function layout() {
  return { w: innerWidth, h: innerHeight, drawW, drawH, offX, offY };
}

/* ── settings / recipe ───────────────────────────────────────── */

function readSettings() {
  const saved = loadJSON(SETTINGS_KEY, {});
  S.lens = findLens(saved.lens || 'none').id;
  S.look = findLook(saved.look || 'none').id;
  S.lookIntensity = Math.max(0, Math.min(1, Number(saved.lookIntensity) || 1));
  S.category = CATEGORIES.some((c) => c.id === saved.category) ? saved.category : 'classic';
  S.mirror = saved.mirror !== false;
  S.facing = saved.facing === 'environment' ? 'environment' : 'user';
  S.grid = !!saved.grid;
  S.timer = !!saved.timer;
  S.airColor = AIR_COLORS.includes(saved.airColor) ? saved.airColor : AIR_COLORS[0];
  S.airSize = Math.max(2, Math.min(16, Number(saved.airSize) || 6));
  S.nailPreset = PRESETS.some((preset) => preset.id === saved.nailPreset) ? saved.nailPreset : 'neon';
  S.puppetCharacter = CHARACTERS.some((character) => character.id === saved.puppetCharacter) ? saved.puppetCharacter : 'sock';
  S.gameInput = saved.gameInput === 'hand' ? 'hand' : 'mouth';
  S.shelf = ['lens', 'looks', 'scan', 'play', 'studio'].includes(saved.shelf) ? saved.shelf : 'lens';
  S.stickers = new Set(Array.isArray(saved.stickers) ? saved.stickers.filter((id) => findSticker(id)) : []);
  S.offsets = normalizeOffsets(saved.offsets);

  const params = new URLSearchParams(location.search);
  const recipeKeys = ['lens', 'look', 'stickers', 'mirror', 'intensity'];
  if (recipeKeys.some((key) => params.has(key))) {
    const recipe = parseRecipe(params);
    S.lens = recipe.lens;
    S.look = recipe.look;
    S.lookIntensity = recipe.intensity;
    S.mirror = recipe.mirror;
    S.stickers = new Set(recipe.stickers);
    const lens = findLens(S.lens);
    if (CATEGORIES.some((c) => c.id === lens.category)) S.category = lens.category;
  }
  const selectedLens = findLens(S.lens);
  if (CATEGORIES.some((c) => c.id === selectedLens.category)) S.category = selectedLens.category;
  setMirror(S.mirror);
}

function saveSettings() {
  saveJSON(SETTINGS_KEY, {
    lens: S.lens,
    look: S.look,
    lookIntensity: S.lookIntensity,
    category: S.category,
    mirror: S.mirror,
    facing: S.facing,
    grid: S.grid,
    timer: S.timer,
    airColor: S.airColor,
    airSize: S.airSize,
    nailPreset: S.nailPreset,
    puppetCharacter: S.puppetCharacter,
    gameInput: S.gameInput,
    shelf: S.shelf,
    stickers: [...S.stickers],
    offsets: S.offsets
  });
}

function currentRecipe() {
  return {
    lens: S.lens,
    look: S.look,
    intensity: S.lookIntensity,
    stickers: [...S.stickers],
    mirror: S.mirror
  };
}

function shareUrl() {
  return recipeUrl(location.href.split('?')[0], currentRecipe());
}

/* ── canvas / camera ─────────────────────────────────────────── */

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  fx.width = Math.round(innerWidth * dpr);
  fx.height = Math.round(innerHeight * dpr);
  fx.style.width = innerWidth + 'px';
  fx.style.height = innerHeight + 'px';
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  handCanvas.width = Math.round(innerWidth * dpr);
  handCanvas.height = Math.round(innerHeight * dpr);
  handCanvas.style.width = innerWidth + 'px';
  handCanvas.style.height = innerHeight + 'px';
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  portraitCanvas.width = Math.max(1, Math.round(innerWidth));
  portraitCanvas.height = Math.max(1, Math.round(innerHeight));
  blurCanvas.width = Math.max(1, Math.round(innerWidth / 10));
  blurCanvas.height = Math.max(1, Math.round(innerHeight / 10));
  nailRenderer.resize(innerWidth, innerHeight, dpr);
  // orig uses CSS coordinates: easier face-region math and giant-eye copies.
  orig.width = Math.round(innerWidth);
  orig.height = Math.round(innerHeight);
  octx.setTransform(1, 0, 0, 1, 0, 0);
  computeLayout();
}

function computeLayout() {
  if (!VW) return;
  const cw = innerWidth, ch = innerHeight;
  const scale = Math.max(cw / VW, ch / VH);
  drawW = VW * scale;
  drawH = VH * scale;
  offX = (cw - drawW) / 2;
  offY = (ch - drawH) / 2;
}

function applyMirror() {
  video.classList.toggle('mirrored', S.mirror);
  lookCanvas.classList.toggle('mirrored', S.mirror);
  setMirror(S.mirror);
  $('chkMirror').checked = S.mirror;
  $('btnMirror').classList.toggle('on', S.mirror);
}

function updateLensFilter() {
  const filter = lensFilter(findLens(S.lens));
  video.style.filter = filter;
  lookCanvas.style.filter = filter;
}

function showError(message) {
  $('errMsg').textContent = message;
  $('err').classList.add('on');
}

async function startCamera(silent = false) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (!silent) showError('This browser does not expose a camera API. MIRA needs HTTPS or localhost, plus a browser with getUserMedia support.');
    return false;
  }
  const previous = video.srcObject;
  if (previous && previous.getTracks) previous.getTracks().forEach((track) => track.stop());
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: S.facing,
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });
    video.srcObject = stream;
    await new Promise((resolve) => {
      if (video.readyState >= 1) resolve();
      else {
        video.onloadedmetadata = resolve;
        setTimeout(resolve, 2500);
      }
    });
    await video.play().catch(() => {});
    VW = video.videoWidth || 640;
    VH = video.videoHeight || 480;
    computeLayout();
    applyMirror();
    return true;
  } catch (error) {
    if (previous) {
      video.srcObject = previous;
      await video.play().catch(() => {});
    }
    if (!silent) {
      const name = error && error.name;
      const message = name === 'NotAllowedError'
        ? 'Camera permission denied. Allow access in your browser settings and try again. On iPhone: Settings → Safari → Camera.'
        : name === 'NotFoundError' ? 'No camera found on this device.'
          : name === 'NotReadableError' ? 'The camera is busy in another app or tab.'
            : 'Camera error: ' + ((error && error.message) || error);
      showError(message);
    }
    return false;
  }
}

async function flipCamera() {
  const oldFacing = S.facing;
  S.facing = S.facing === 'user' ? 'environment' : 'user';
  const ok = await startCamera(true);
  if (!ok) {
    S.facing = oldFacing;
    await startCamera(true);
    toast('Could not switch camera', 'var(--red)');
    return;
  }
  saveSettings();
  toast(S.facing === 'user' ? '🤳 Front camera' : '📷 Rear camera');
}

/* ── model / look engine ─────────────────────────────────────── */

async function loadModel() {
  const wasmRoot = new URL('../../_vision/mediapipe/wasm/', import.meta.url).href;
  const modelPath = new URL('../../_vision/models/face_landmarker.task', import.meta.url).href;
  $('loadMsg').textContent = 'Loading the on-device face model…';
  $('statusModel').textContent = 'AI loading…';
  $('statusModel').classList.add('warn');
  try {
    const fileset = await FilesetResolver.forVisionTasks(wasmRoot);
    const options = (delegate) => ({
      baseOptions: { modelAssetPath: modelPath, delegate },
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
      runningMode: 'VIDEO',
      numFaces: 3
    });
    try {
      faceLandmarker = await FaceLandmarker.createFromOptions(fileset, options('GPU'));
    } catch (error) {
      faceLandmarker = await FaceLandmarker.createFromOptions(fileset, options('CPU'));
    }
    S.modelReady = true;
    $('statusModel').textContent = 'AI ready';
    $('statusModel').classList.remove('warn', 'err');
    return true;
  } catch (error) {
    console.error('[MIRA] face model failed', error);
    S.modelReady = false;
    $('statusModel').textContent = 'looks only';
    $('statusModel').classList.remove('warn');
    $('statusModel').classList.add('err');
    return false;
  }
}

async function loadHandModel() {
  if (handLandmarker) return true;
  if (handPromise) return handPromise;
  S.handLoading = true;
  S.handError = false;
  updateHandStatus();
  handPromise = (async () => {
    const wasmRoot = new URL('../../_vision/mediapipe/wasm/', import.meta.url).href;
    const modelPath = new URL('../../_vision/models/hand_landmarker.task', import.meta.url).href;
    try {
      const fileset = await FilesetResolver.forVisionTasks(wasmRoot);
      const options = (delegate) => ({
        baseOptions: { modelAssetPath: modelPath, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      });
      try {
        handLandmarker = await HandLandmarker.createFromOptions(fileset, options('GPU'));
      } catch (error) {
        handLandmarker = await HandLandmarker.createFromOptions(fileset, options('CPU'));
      }
      S.handReady = true;
      S.handLoading = false;
      S.handError = false;
      updateHandStatus();
      if (trackingOf() === 'hands') toast('✋ Hand tracking ready · index finger draws, pinch lifts');
      return true;
    } catch (error) {
      console.error('[MIRA] hand model failed', error);
      S.handReady = false;
      S.handLoading = false;
      S.handError = true;
      updateHandStatus();
      toast('Hand model unavailable — check the connection and try again', 'var(--red)');
      return false;
    } finally {
      handPromise = null;
    }
  })();
  return handPromise;
}

async function loadPortraitModel() {
  if (portraitSegmenter) return true;
  if (portraitPromise) return portraitPromise;
  S.portraitLoading = true;
  S.portraitError = false;
  updatePortraitStatus();
  portraitPromise = (async () => {
    const wasmRoot = new URL('../../_vision/mediapipe/wasm/', import.meta.url).href;
    const modelPath = new URL('../../_vision/models/selfie_segmenter.tflite', import.meta.url).href;
    try {
      const fileset = await FilesetResolver.forVisionTasks(wasmRoot);
      const options = (delegate) => ({
        baseOptions: { modelAssetPath: modelPath, delegate },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true
      });
      try {
        portraitSegmenter = await ImageSegmenter.createFromOptions(fileset, options('GPU'));
      } catch (error) {
        portraitSegmenter = await ImageSegmenter.createFromOptions(fileset, options('CPU'));
      }
      S.portraitReady = true;
      S.portraitLoading = false;
      S.portraitError = false;
      updatePortraitStatus();
      if (trackingOf() === 'portrait') toast('🫧 Portrait model ready · step into frame');
      return true;
    } catch (error) {
      console.error('[MIRA] portrait model failed', error);
      S.portraitReady = false;
      S.portraitLoading = false;
      S.portraitError = true;
      updatePortraitStatus();
      toast('Portrait model unavailable — check the connection and try again', 'var(--red)');
      return false;
    } finally {
      portraitPromise = null;
    }
  })();
  return portraitPromise;
}

function updatePortraitMask(mask) {
  if (!mask) return;
  const w = mask.width;
  const h = mask.height;
  if (!w || !h) return;
  const data = mask.getAsFloat32Array();
  if (!data || !data.length) return;
  if (!portraitMask || portraitMaskW !== w || portraitMaskH !== h) {
    portraitMask = new Float32Array(w * h);
    portraitMaskW = w;
    portraitMaskH = h;
  }
  const blend = 0.5;
  let sum = 0;
  for (let i = 0; i < data.length; i += 1) {
    const value = Math.max(0, Math.min(1, data[i] || 0));
    portraitMask[i] = portraitMask[i] * blend + value * (1 - blend);
    sum += portraitMask[i];
  }
  maskCanvas.width = w;
  maskCanvas.height = h;
  const image = maskCtx.createImageData(w, h);
  for (let i = 0; i < portraitMask.length; i += 1) {
    const alpha = Math.round(portraitMask[i] * 255);
    image.data[i * 4] = 255;
    image.data[i * 4 + 1] = 255;
    image.data[i * 4 + 2] = 255;
    image.data[i * 4 + 3] = alpha;
  }
  maskCtx.putImageData(image, 0, 0);
  S.portraitCoverage = sum / portraitMask.length;
  updatePortraitStatus();
}

function segmentPortrait(now) {
  if (!S.portraitReady || portraitBusy || !video.readyState) return;
  if (now - S.lastPortrait < 1000 / 10) return;
  S.lastPortrait = now;
  portraitBusy = true;
  segCtx.drawImage(video, 0, 0, segInput.width, segInput.height);
  try {
    portraitSegmenter.segment(segInput, (result) => {
      const masks = result && result.confidenceMasks ? result.confidenceMasks : [];
      try {
        if (masks.length) updatePortraitMask(masks[masks.length - 1]);
      } finally {
        masks.forEach((mask) => mask.close && mask.close());
        portraitBusy = false;
      }
    });
  } catch (error) {
    portraitBusy = false;
  }
}

function initLookEngine() {
  try {
    if (!lookEngine.init()) {
      S.lookReady = false;
      lookCanvas.classList.remove('ready');
      return false;
    }
    S.lookReady = true;
    lookCanvas.classList.add('ready');
    lookEngine.setStyle(S.look, false);
    lookEngine.setIntensity(S.lookIntensity);
    return true;
  } catch (error) {
    console.error('[MIRA] WebGL look engine failed', error);
    S.lookReady = false;
    lookCanvas.classList.remove('ready');
    return false;
  }
}

function trackingOf(lens = findLens(S.lens)) {
  if (lens && lens.tracking === 'hands') return 'hands';
  if (lens && lens.tracking === 'portrait') return 'portrait';
  return 'face';
}

function baseSource() {
  return S.lookReady ? lookCanvas : video;
}

function needsSource(lens) {
  if (!lens) return false;
  if (lens.id === 'giant') return true;
  const p = lens.params || {};
  return !!(p.fish || p.swirl || p.chroma || p.pixel || p.kaleido || p.glitch ||
    p.melt || p.xray || p.crt || p.polaroid || p.bit8 || p.stretchX || p.squash || p.triple);
}

function drawSourceToOrig() {
  const source = baseSource();
  if (!source) return;
  if (source === video && video.readyState < 2) return;
  octx.clearRect(0, 0, orig.width, orig.height);
  const L = layout();
  octx.save();
  octx.filter = lensFilter(findLens(S.lens));
  if (S.mirror) {
    octx.translate(orig.width, 0);
    octx.scale(-1, 1);
  }
  octx.drawImage(source, L.offX, L.offY, L.drawW, L.drawH);
  octx.restore();
}

/* ── UI builders ─────────────────────────────────────────────── */

function buildCategories() {
  const holder = $('lensCategories');
  holder.innerHTML = '';
  CATEGORIES.forEach((category) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cat-pill' + (category.id === S.category ? ' on' : '');
    button.textContent = category.emoji + ' ' + category.label;
    button.addEventListener('click', () => {
      S.category = category.id;
      buildCategories();
      buildCarousel();
      saveSettings();
    });
    holder.appendChild(button);
  });
}

function buildCarousel() {
  const holder = $('lensCarousel');
  holder.innerHTML = '';
  lensesFor(S.category).forEach((lens) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lens' + (lens.id === S.lens ? ' on' : '');
    button.title = lens.name;
    const emoji = document.createElement('span');
    emoji.className = 'lens-emoji';
    emoji.textContent = lens.emoji;
    const name = document.createElement('span');
    name.className = 'lens-name';
    name.textContent = lens.name;
    button.append(emoji, name);
    button.addEventListener('click', () => setLens(lens.id, true));
    holder.appendChild(button);
  });
  updateStackUI();
}

function buildStickerTray() {
  const holder = $('stickerTray');
  holder.innerHTML = '';
  STICKERS.forEach((sticker) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sticker' + (S.stickers.has(sticker.id) ? ' on' : '');
    button.title = sticker.name;
    button.textContent = sticker.emoji;
    button.addEventListener('click', () => {
      if (S.stickers.has(sticker.id)) S.stickers.delete(sticker.id);
      else S.stickers.add(sticker.id);
      button.classList.toggle('on', S.stickers.has(sticker.id));
      updateStackUI();
      saveSettings();
    });
    holder.appendChild(button);
  });
}

function syncHandColor() {
  [...$('handColors').children].forEach((button) => {
    button.classList.toggle('on', button.dataset.color === S.airColor);
  });
}

function buildHandColors() {
  const holder = $('handColors');
  holder.innerHTML = '';
  AIR_COLORS.forEach((color) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hand-color' + (color === S.airColor ? ' on' : '');
    button.dataset.color = color;
    button.style.background = color;
    button.style.color = color;
    button.title = color;
    button.setAttribute('aria-label', 'Brush colour ' + color);
    button.addEventListener('click', () => {
      S.airColor = color;
      if (S.airActive) { air.end(); S.airActive = false; }
      syncHandColor();
      updateHandTray();
      saveSettings();
    });
    holder.appendChild(button);
  });
}

function syncNailPresets() {
  [...$('nailPresets').children].forEach((button) => {
    button.classList.toggle('on', button.dataset.preset === S.nailPreset);
  });
}

function buildNailPresets() {
  const holder = $('nailPresets');
  holder.innerHTML = '';
  PRESETS.forEach((preset) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nail-preset' + (preset.id === S.nailPreset ? ' on' : '');
    button.dataset.preset = preset.id;
    button.style.background = `linear-gradient(135deg, ${preset.c1}, ${preset.c2})`;
    button.title = preset.name;
    button.setAttribute('aria-label', 'Nail preset ' + preset.name);
    button.addEventListener('click', () => {
      S.nailPreset = preset.id;
      nailDesign.applyPreset(preset.id);
      syncNailPresets();
      saveSettings();
    });
    holder.appendChild(button);
  });
}

function syncPuppetCast() {
  [...$('puppetCast').children].forEach((button) => {
    button.classList.toggle('on', button.dataset.character === S.puppetCharacter);
  });
}

function buildPuppetCast() {
  const holder = $('puppetCast');
  holder.innerHTML = '';
  CHARACTERS.forEach((character) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'puppet-chip' + (character.id === S.puppetCharacter ? ' on' : '');
    button.dataset.character = character.id;
    button.title = character.name;
    button.setAttribute('aria-label', 'Puppet ' + character.name);
    const emoji = document.createElement('span');
    emoji.className = 'emoji';
    emoji.textContent = character.emoji;
    const name = document.createElement('span');
    name.textContent = character.name;
    button.append(emoji, name);
    button.addEventListener('click', () => {
      S.puppetCharacter = character.id;
      syncPuppetCast();
      saveSettings();
    });
    holder.appendChild(button);
  });
}

function updateHandStatus() {
  const node = $('handStatus');
  if (!node) return;
  const lensId = findLens(S.lens).id;
  const nails = lensId === 'nails';
  const puppet = lensId === 'puppet';
  if (S.handLoading) node.textContent = 'Loading hand model…';
  else if (S.handError) node.textContent = 'Hand model unavailable — tap the lens to retry';
  else if (!S.handReady) node.textContent = 'Hand model not loaded';
  else if (S.lastHands && S.lastHands.length) {
    node.textContent = nails ? 'Hand detected · nails on'
      : puppet ? 'Hand detected · puppet live'
        : 'Hand detected · draw with your index finger';
  } else node.textContent = nails ? 'Nail Art ready · show the back of your hand'
    : puppet ? 'Puppet ready · show your hand'
      : 'Hand model ready · show your hand';
}

function updatePortraitStatus() {
  const node = $('portraitStatus');
  if (!node) return;
  if (S.portraitLoading) node.textContent = 'Loading portrait model…';
  else if (S.portraitError) node.textContent = 'Portrait model unavailable — tap the lens to retry';
  else if (!S.portraitReady) node.textContent = 'Portrait model not loaded';
  else if (S.portraitCoverage > 0.01) node.textContent = 'Person detected · portrait live';
  else node.textContent = 'Portrait ready · step into frame';
}

function updatePortraitTray() {
  const on = trackingOf() === 'portrait';
  $('portraitTray').classList.toggle('on', on);
  if (on) updatePortraitStatus();
}

function updateHandTray() {
  const hands = trackingOf() === 'hands';
  const lensId = findLens(S.lens).id;
  const nails = lensId === 'nails';
  const puppet = lensId === 'puppet';
  $('handTray').classList.toggle('on', hands);
  $('handTray').classList.toggle('nails', nails);
  $('handTray').classList.toggle('puppet', puppet);
  $('stickerTray').classList.toggle('hidden', hands);
  if (!hands) return;
  $('handSize').value = String(S.airSize);
  $('handSizeVal').textContent = String(S.airSize);
  $('handHint').textContent = nails ? 'Show the back of your hand · presets below'
    : puppet ? 'Pinch to talk · peace to switch character'
      : 'Index finger draws · pinch to lift';
  const undo = $('btnAirUndo');
  if (undo) undo.disabled = air.isEmpty();
  syncHandColor();
  syncNailPresets();
  syncPuppetCast();
  updateHandStatus();
}

function buildLooks() {
  const holder = $('lookCarousel');
  holder.innerHTML = '';
  LOOKS.forEach((look) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'look-card' + (look.id === S.look ? ' on' : '');
    button.style.setProperty('--look-gradient', look.gradient);
    button.title = look.note;
    const thumb = document.createElement('span');
    thumb.className = 'look-thumb';
    const icon = document.createElement('span');
    icon.className = 'look-icon';
    icon.textContent = look.icon;
    const name = document.createElement('span');
    name.className = 'look-name';
    name.textContent = look.name;
    const note = document.createElement('span');
    note.className = 'look-note';
    note.textContent = look.note;
    button.append(thumb, icon, name, note);
    button.addEventListener('click', () => setLook(look.id, true));
    holder.appendChild(button);
  });
}

function updateStackUI() {
  const title = stackTitle(currentRecipe());
  $('stackTitle').textContent = title;
  $('stackPill').textContent = title;
  $('stackPill').title = 'Copy this stack link: ' + title;
  [...$('lookCarousel').children].forEach((child, index) => {
    child.classList.toggle('on', LOOKS[index] && LOOKS[index].id === S.look);
  });
  [...$('lensCarousel').children].forEach((child, index) => {
    const lens = lensesFor(S.category)[index];
    child.classList.toggle('on', !!lens && lens.id === S.lens);
  });
}

function setLens(id, announce = false) {
  const previousTracking = trackingOf(findLens(S.lens));
  if (S.airActive) { air.end(); S.airActive = false; }
  S.lens = findLens(id).id;
  const lens = findLens(S.lens);
  const handGame = S.shelf === 'play' && S.gameInput === 'hand';
  const tracking = handGame ? 'hands' : trackingOf(lens);
  if (CATEGORIES.some((category) => category.id === lens.category)) S.category = lens.category;
  if (previousTracking !== tracking) {
    S.lastLM = null;
    S.lastMetrics = null;
    S.lastHands = null;
    S.lastHandedness = null;
    S.lastAirTip = null;
    S.faces = 0;
    if (S.airActive) air.end();
    S.airActive = false;
    S.lastDetect = 0;
  }
  updateLensFilter();
  buildCategories();
  buildCarousel();
  updateStackUI();
  updateHandTray();
  updatePortraitTray();
  saveSettings();
  if (tracking === 'hands') loadHandModel();
  if (tracking === 'portrait') loadPortraitModel();
  if (announce) {
    const pack = tracking === 'hands' && !S.handReady ? ' · loading hand model' : '';
    toast(lens.emoji + ' ' + lens.name + pack);
  }
}

function setLook(id, announce = false) {
  S.look = findLook(id).id;
  if (S.lookReady) lookEngine.setStyle(S.look, true);
  buildLooks();
  updateStackUI();
  saveSettings();
  if (announce) toast(findLook(S.look).icon + ' ' + findLook(S.look).name);
  if (announce && !S.lookReady) toast('WebGL looks are unavailable in this browser', 'var(--gold)');
}

function setIntensity(value, announce = false) {
  S.lookIntensity = Math.max(0, Math.min(1, Number(value) / 100));
  $('lookIntensity').value = String(Math.round(S.lookIntensity * 100));
  $('lookIntensityVal').textContent = Math.round(S.lookIntensity * 100) + '%';
  if (S.lookReady) lookEngine.setIntensity(S.lookIntensity);
  saveSettings();
  if (announce) toast('Look intensity ' + Math.round(S.lookIntensity * 100) + '%');
}

function setShelf(name) {
  if (!['lens', 'looks', 'scan', 'play', 'studio'].includes(name)) return;
  S.shelf = name;
  document.querySelectorAll('.shelf-tab').forEach((tab) => {
    const on = tab.dataset.shelf === name;
    tab.classList.toggle('on', on);
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('.shelf').forEach((panel) => {
    panel.classList.toggle('on', panel.dataset.shelfPanel === name);
  });
  $('scanPanel').classList.toggle('on', name === 'scan' && S.running);
  $('gamePanel').classList.toggle('on', name === 'play' && S.running);
  document.body.dataset.shelf = name;
  if (name !== 'play' && S.game && S.game.running) S.game.running = false;
  if (name === 'studio') updateReceipt();
  saveSettings();
}

function clearStack() {
  S.lens = 'none';
  S.look = 'none';
  S.lookIntensity = 1;
  S.stickers.clear();
  S.category = 'classic';
  if (S.lookReady) {
    lookEngine.setStyle('none', true);
    lookEngine.setIntensity(1);
  }
  S.lastLM = null;
  S.lastMetrics = null;
  S.lastHands = null;
  S.lastHandedness = null;
  S.lastAirTip = null;
  if (S.airActive) air.end();
  S.airActive = false;
  updateLensFilter();
  buildCategories();
  buildCarousel();
  buildStickerTray();
  buildLooks();
  setIntensity(100);
  updateHandTray();
  updatePortraitTray();
  updateStackUI();
  saveSettings();
  toast('Clean camera');
}

/* ── scan / receipt ──────────────────────────────────────────── */

const EMOTION_EMOJI = { happy: '😁', surprised: '😮', angry: '😠', sad: '😢', wink: '😉', neutral: '😐' };

function updateScanHud() {
  const metrics = S.lastMetrics;
  const score = smileScore(metrics);
  $('scanScore').textContent = metrics ? score.score : '—';
  const setBar = (id, value) => {
    const bar = $(id);
    if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, value || 0)) * 100) + '%';
    const label = $(id + 'Val');
    if (label) label.textContent = Math.round(Math.max(0, Math.min(1, value || 0)) * 100) + '%';
  };
  setBar('scanSmile', metrics ? metrics.smile : 0);
  setBar('scanBlink', metrics ? metrics.blink : 0);
  setBar('scanBrow', metrics ? metrics.brow : 0);
  setBar('scanJaw', metrics ? metrics.jawOpen : 0);
  $('scanEmotion').textContent = metrics
    ? (EMOTION_EMOJI[metrics.emotion] || '😐') + ' ' + metrics.emotion
    : '😐 no face';
  $('scanPose').textContent = metrics ? describePose(metrics.pose) : '—';
  $('scanFaces').textContent = S.faces + (S.faces === 1 ? ' face' : ' faces');
}

function paletteHTML(result) {
  if (!result) return '';
  const swatches = result.palette.colors.map((color) => (
    `<span class="swatch" style="background:${color}" title="${color}"></span>`
  )).join('');
  return `
    <div class="season">${result.palette.name}</div>
    <div class="swatches">${swatches}</div>
    <p>${result.palette.desc}</p>
    <div class="detail">
      <span>Undertone <b>${result.warm ? 'Warm' : 'Cool'}</b></span>
      <span>Contrast <b>${result.highContrast ? 'High' : 'Low/Medium'}</b></span>
      <span>Skin <b>${result.skinHex}</b></span>
      <span>Hair <b>${result.hairHex}</b></span>
    </div>`;
}

function analyzePalette() {
  if (!S.lastLM || !S.lastMetrics) {
    toast('Look at the camera first', 'var(--gold)');
    return;
  }
  if (video.readyState < 2) {
    toast('Camera is not ready yet', 'var(--gold)');
    return;
  }
  sctx.drawImage(video, 0, 0, sample.width, sample.height);
  let pixels;
  try { pixels = sctx.getImageData(0, 0, sample.width, sample.height); } catch (error) {
    toast('Could not read this frame', 'var(--red)');
    return;
  }
  const skin = averageColor(pixels.data, sample.width, sample.height, SKIN_POINTS.map((i) => S.lastLM[i]), 3);
  const hair = averageColor(pixels.data, sample.width, sample.height, HAIR_POINTS.map((i) => S.lastLM[i]), 3);
  if (!skin.count || !hair.count) {
    toast('Move a little closer to the camera', 'var(--gold)');
    return;
  }
  S.palette = classifySeason(skin, hair);
  $('paletteResult').innerHTML = paletteHTML(S.palette);
  $('btnStyleCard').disabled = false;
  toast('🎨 ' + S.palette.palette.name + ' palette found');
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(' ');
  let line = '';
  let cursor = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cursor);
  return cursor;
}

function saveStyleCard() {
  if (!S.palette) {
    toast('Analyze your palette first', 'var(--gold)');
    return;
  }
  const width = 1080, height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#070812');
  gradient.addColorStop(0.55, '#15102b');
  gradient.addColorStop(1, '#2a0c22');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(62,230,255,.13)';
  ctx.beginPath(); ctx.arc(860, 130, 330, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,95,158,.1)';
  ctx.beginPath(); ctx.arc(150, 1200, 380, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#3ee6ff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('MIRA · STYLE CARD', 70, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText(S.palette.palette.name.toUpperCase(), 66, 220);

  ctx.fillStyle = 'rgba(238,240,255,.72)';
  ctx.font = '400 28px system-ui, sans-serif';
  wrapText(ctx, S.palette.palette.desc, 70, 300, 760, 40);

  const startY = 470;
  S.palette.palette.colors.forEach((color, index) => {
    const x = 70 + (index % 3) * 300;
    const y = startY + Math.floor(index / 3) * 250;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, 250, 190, 22) : ctx.rect(x, y, 250, 190);
    ctx.fill();
    ctx.fillStyle = 'rgba(7,8,18,.72)';
    ctx.font = '700 18px ui-monospace, monospace';
    ctx.fillText(color.toUpperCase(), x + 18, y + 168);
  });

  const score = smileScore(S.lastMetrics);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px system-ui, sans-serif';
  ctx.fillText('Smile · ' + score.score + ' / 100', 70, 1040);
  ctx.fillStyle = '#3ee6ff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(score.label + ' · ' + (S.palette.warm ? 'warm' : 'cool') + ' undertone', 70, 1082);

  ctx.fillStyle = 'rgba(238,240,255,.5)';
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText('Computed on this device. No photo uploaded.', 70, 1210);
  ctx.fillText(new Date().toLocaleString(), 70, 1248);
  ctx.fillStyle = 'rgba(238,240,255,.35)';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('MIRA — one camera, every lens', 70, 1294);

  const data = canvas.toDataURL('image/jpeg', 0.9);
  download(data, 'mira-style-card-' + Date.now() + '.jpg');
  addToGallery(data, 'Style card · ' + S.palette.palette.name, 'card');
  toast('🎨 Style card saved');
}

/* ── gallery / capture ───────────────────────────────────────── */

function loadGallery() {
  const list = loadJSON(GALLERY_KEY, []);
  return Array.isArray(list) ? list.filter((item) => item && item.data) : [];
}

function saveGallery(list) {
  return saveJSON(GALLERY_KEY, list.slice(0, MAX_GALLERY));
}

function addToGallery(data, label, type = 'photo') {
  const list = loadGallery();
  list.unshift({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), t: Date.now(), data, label, type });
  if (!saveGallery(list)) {
    // Quota reached: drop the oldest item and retry once.
    list.pop();
    if (!saveGallery(list)) {
      toast('Local gallery is full — download a shot and delete one', 'var(--gold)');
      return false;
    }
  }
  updateReceipt();
  return true;
}

function renderGallery() {
  const grid = $('galleryGrid');
  grid.innerHTML = '';
  const list = loadGallery();
  if (!list.length) {
    const note = document.createElement('p');
    note.className = 'empty-note';
    note.textContent = 'No captures yet — press the shutter.';
    grid.appendChild(note);
    return;
  }
  list.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'gallery-item';
    const img = document.createElement('img');
    img.src = item.data;
    img.alt = 'MIRA capture: ' + (item.label || 'photo');
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = (item.label || 'MIRA') + ' · ' + new Date(item.t).toLocaleDateString();
    const actions = document.createElement('div');
    actions.className = 'actions';
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Save';
    save.addEventListener('click', () => download(item.data, 'mira-' + item.id + '.jpg'));
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = 'Delete';
    del.addEventListener('click', () => {
      const current = loadGallery().filter((entry) => entry.id !== item.id);
      saveGallery(current);
      renderGallery();
      updateReceipt();
    });
    actions.append(save, del);
    card.append(img, meta, actions);
    grid.appendChild(card);
  });
}

function openGallery() {
  renderGallery();
  $('galleryModal').classList.add('on');
}

function composeCanvas(scale = 1.5) {
  const source = baseSource();
  if (!source || (source === video && video.readyState < 2)) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(innerWidth * scale);
  canvas.height = Math.round(innerHeight * scale);
  const ctx = canvas.getContext('2d');
  const L = layout();
  const k = canvas.width / innerWidth;
  ctx.save();
  ctx.filter = lensFilter(findLens(S.lens));
  if (S.mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, L.offX * k, L.offY * k, L.drawW * k, L.drawH * k);
  ctx.restore();
  ctx.drawImage(fx, 0, 0, canvas.width, canvas.height);

  const bar = Math.round(canvas.height * 0.075);
  const gradient = ctx.createLinearGradient(0, canvas.height - bar * 2, 0, canvas.height);
  gradient.addColorStop(0, 'rgba(4,5,12,0)');
  gradient.addColorStop(1, 'rgba(4,5,12,.82)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, canvas.height - bar * 2, canvas.width, bar * 2);
  ctx.fillStyle = 'rgba(238,240,255,.92)';
  ctx.font = `700 ${Math.round(canvas.height * 0.021)}px system-ui, sans-serif`;
  const label = stackTitle(currentRecipe()) + ' · ' + formatTime();
  ctx.fillText(label, Math.round(canvas.width * 0.035), canvas.height - Math.round(bar * 0.55));
  ctx.fillStyle = 'rgba(62,230,255,.9)';
  ctx.font = `900 ${Math.round(canvas.height * 0.016)}px system-ui, sans-serif`;
  ctx.fillText('MIRA', Math.round(canvas.width * 0.035), canvas.height - Math.round(bar * 1.35));
  return canvas;
}

function thumbnail(canvas, maxWidth = 720) {
  const ratio = Math.min(1, maxWidth / canvas.width);
  const thumb = document.createElement('canvas');
  thumb.width = Math.max(1, Math.round(canvas.width * ratio));
  thumb.height = Math.max(1, Math.round(canvas.height * ratio));
  thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return thumb;
}

function captureNow() {
  if (!S.running || S.capturing) return;
  S.capturing = true;
  const canvas = composeCanvas(1.5);
  if (!canvas) {
    S.capturing = false;
    toast('Camera is not ready yet', 'var(--gold)');
    return;
  }
  const data = canvas.toDataURL('image/jpeg', 0.82);
  const kb = Math.round((data.length * 0.75) / 1024);
  $('shotQuality').textContent = `Last shot: ${kb} KB · ${canvas.width}×${canvas.height} JPEG · camera ${VW}×${VH}`;
  const label = stackTitle(currentRecipe());
  download(data, 'mira-' + Date.now() + '.jpg');
  addToGallery(thumbnail(canvas, 720).toDataURL('image/jpeg', 0.62), label, 'photo');
  toast('📸 Saved to your gallery');
  setTimeout(() => { S.capturing = false; }, 350);
}

function shutter() {
  if (!S.running) return;
  if (!S.timer) { captureNow(); return; }
  let count = 3;
  const node = $('countdown');
  node.textContent = String(count);
  node.classList.add('on');
  const timer = setInterval(() => {
    count -= 1;
    if (count <= 0) {
      clearInterval(timer);
      node.classList.remove('on');
      captureNow();
      return;
    }
    node.textContent = String(count);
  }, 900);
}

/* ── Snack Attack ────────────────────────────────────────────── */

function loadBest() {
  const saved = loadJSON(BEST_KEY, {});
  return Number(saved.best) || 0;
}

function ensureGame() {
  if (!S.game) S.game = new SnackAttack({ best: loadBest() });
  return S.game;
}

function updateGameHud() {
  const game = S.game;
  if (!game) return;
  $('playScore').textContent = String(game.score);
  $('playBest').textContent = String(game.best);
  $('playLives').textContent = String(game.lives);
  $('playCombo').textContent = String(game.combo);
  const panel = $('gamePanel');
  panel.classList.toggle('over', game.over);
  const hand = S.gameInput === 'hand';
  const hasInput = hand ? !!(S.lastHands && S.lastHands.length) : !!S.lastLM;
  $('playHint').textContent = game.over
    ? 'Game over — score ' + game.score + '. Play again?'
    : hand && S.handLoading ? 'Loading the hand model…'
      : !game.running ? (hand ? 'Pinch to catch the fruit. Keep your hand in frame.' : 'Open your mouth to catch the fruit. Keep your face in frame.')
        : hasInput ? (hand ? 'Pinch to catch fruit. Combos multiply the score.' : 'Catch fruit with your mouth. Combos multiply the score.')
          : (hand ? 'Hand lost — the game is paused until you come back.' : 'Face lost — the game is paused until you come back.');
  $('btnPlay').textContent = game.over ? 'Play again' : game.running ? 'Restart' : 'Start game';
  $('btnPlay2').textContent = game.over ? 'Play again' : game.running ? 'Restart' : 'Start game';
}

function updateGameInputUI() {
  const hand = S.gameInput === 'hand';
  $('inputMouth').classList.toggle('on', !hand);
  $('inputHand').classList.toggle('on', hand);
  $('inputMouth').setAttribute('aria-pressed', hand ? 'false' : 'true');
  $('inputHand').setAttribute('aria-pressed', hand ? 'true' : 'false');
  $('playHint').textContent = hand
    ? 'Pinch your thumb and index under a fruit to catch it.'
    : 'Open your mouth under a fruit to catch it.';
}

function setGameInput(input) {
  S.gameInput = input === 'hand' ? 'hand' : 'mouth';
  if (S.game && S.game.running) S.game.running = false;
  S.lastLM = null;
  S.lastMetrics = null;
  S.lastHands = null;
  S.lastHandedness = null;
  S.lastDetect = 0;
  if (S.gameInput === 'hand') loadHandModel();
  updateGameInputUI();
  updateGameHud();
  saveSettings();
  if (S.gameInput === 'hand') toast('✋ Hand input · pinch to catch');
  else toast('😮 Mouth input · open to catch');
}

function startGame() {
  if (!S.running) { toast('Enable the camera first', 'var(--gold)'); return; }
  if (S.gameInput === 'hand') {
    if (!S.handReady) {
      loadHandModel();
      toast('Hand model loading — tap Start again in a moment', 'var(--gold)');
      return;
    }
  } else {
    if (trackingOf() !== 'face') { toast('Switch to a face lens for mouth mode', 'var(--gold)'); return; }
    if (!S.modelReady) { toast('Face tracking is not available — the game needs it', 'var(--red)'); return; }
  }
  setShelf('play');
  ensureGame();
  S.game.start();
  updateGameHud();
  toast(S.gameInput === 'hand' ? '🍎 Pinch to catch the fruit' : '🍎 Catch the fruit with your mouth');
}

function handleGameEvents(events) {
  for (const event of events) {
    if (event.type === 'catch') {
      const L = layout();
      let anchor = null;
      if (S.gameInput === 'hand' && S.lastHands && S.lastHands.length) {
        const hand = primaryHand(S.lastHands).hand;
        const tip = handPoint(hand, 8, S.mirror);
        if (tip) anchor = { cx: L.offX + tip.x * L.drawW, cy: L.offY + tip.y * L.drawH };
      } else if (S.lastLM) {
        const mouth = SnackAttack.mouthFromLandmarks(S.lastLM, S.mirror);
        anchor = { cx: L.offX + mouth.x * L.drawW, cy: L.offY + mouth.y * L.drawH };
      }
      if (anchor) reactions.spawn('sparkles', { ...anchor, w: L.drawW * 0.12, h: L.drawH * 0.12 }, 4);
    }
    if (event.type === 'over') {
      saveJSON(BEST_KEY, { best: event.best });
      toast('Game over · ' + event.score + ' points · best ' + event.best, 'var(--gold)');
    }
  }
  updateGameHud();
}

function drawGame(ctx) {
  const game = S.game;
  if (!game || !game.running) return;
  const L = layout();
  ctx.save();
  for (const fruit of game.fruits) {
    const x = L.offX + fruit.x * L.drawW;
    const y = L.offY + fruit.y * L.drawH;
    const size = Math.max(22, fruit.size * L.drawW * 1.8);
    ctx.save();
    ctx.translate(x, y + Math.sin(fruit.wobble) * size * 0.12);
    ctx.rotate(Math.sin(fruit.wobble) * 0.16);
    ctx.shadowColor = 'rgba(0,0,0,.5)';
    ctx.shadowBlur = 10;
    ctx.font = size + 'px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fruit.emoji, 0, 0);
    ctx.restore();
  }
  let target = null;
  if (S.gameInput === 'hand' && S.lastHands && S.lastHands.length) {
    const hand = primaryHand(S.lastHands).hand;
    const tip = handPoint(hand, 8, S.mirror);
    if (tip) target = { x: L.offX + tip.x * L.drawW, y: L.offY + tip.y * L.drawH, r: L.drawW * 0.06 };
  } else if (S.gameInput !== 'hand' && S.lastLM) {
    const mouth = SnackAttack.mouthFromLandmarks(S.lastLM, S.mirror);
    if (mouth) target = { x: L.offX + mouth.x * L.drawW, y: L.offY + mouth.y * L.drawH, r: L.drawW * 0.075 };
  }
  if (target) {
    ctx.strokeStyle = 'rgba(255,209,102,.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/* ── mesh / overlay rendering ────────────────────────────────── */

function drawMesh(ctx, lm) {
  const chainColors = {
    jaw: '#3ee6ff', browL: '#b28dff', browR: '#b28dff',
    nose: '#52ff9e', noseL: '#52ff9e', noseSide: '#52ff9e', nose2: '#52ff9e',
    eyeL: '#ff5f9e', eyeR: '#ff5f9e',
    mouthOuter: '#ffd166', mouthInner: '#ffd166'
  };
  ctx.save();
  ctx.lineWidth = 1.2;
  ctx.shadowBlur = 8;
  for (const key of Object.keys(CHAINS)) {
    if (key === 'connectors') continue;
    const chain = CHAINS[key];
    ctx.strokeStyle = chainColors[key] || 'rgba(62,230,255,.5)';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.beginPath();
    chain.forEach((index, i) => {
      const point = lmToScreen(lm, M68[index], layout());
      if (i === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
  }
  for (const index of M68) {
    const point = lmToScreen(lm, index, layout());
    ctx.fillStyle = 'rgba(238,240,255,.9)';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function ingestHands(result) {
  const hands = (result && result.landmarks) || [];
  S.lastHands = hands;
  S.lastHandedness = (result && result.handednesses) || null;
  if (hands.length) trackFrame();
}

function updateAirDraw() {
  const hands = S.lastHands;
  if (!hands || !hands.length) {
    if (S.airActive) { air.end(); S.airActive = false; }
    S.lastAirTip = null;
    return;
  }
  const pick = primaryHand(hands);
  const hand = pick.hand;
  if (!hand) {
    if (S.airActive) { air.end(); S.airActive = false; }
    S.lastAirTip = null;
    return;
  }
  const tipScreen = handLandmarkToScreen(hand, 8, layout(), S.mirror);
  if (!tipScreen) return;
  const tip = { x: tipScreen.x / Math.max(1, innerWidth), y: tipScreen.y / Math.max(1, innerHeight) };
  const pinching = isPinching(hand);
  S.lastAirTip = tipScreen;
  S.lastAirPinch = pinching;
  if (pinching) {
    if (S.airActive) { air.end(); S.airActive = false; }
    return;
  }
  if (!S.airActive) {
    air.begin(tip, S.airColor, S.airSize);
    S.airActive = true;
  } else {
    air.extend(tip);
  }
}

function drawHandSkeleton(ctx, hand, primary = false) {
  const L = layout();
  ctx.save();
  ctx.lineWidth = primary ? 1.6 : 1.1;
  ctx.strokeStyle = primary ? 'rgba(62,230,255,.42)' : 'rgba(178,141,255,.22)';
  ctx.shadowColor = ctx.strokeStyle;
  ctx.shadowBlur = 7;
  for (const [a, b] of HAND_CONNECTIONS) {
    const pa = handLandmarkToScreen(hand, a, L, S.mirror);
    const pb = handLandmarkToScreen(hand, b, L, S.mirror);
    if (!pa || !pb) continue;
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  for (const index of [0, 4, 8, 12, 16, 20]) {
    const point = handLandmarkToScreen(hand, index, L, S.mirror);
    if (!point) continue;
    ctx.fillStyle = primary ? 'rgba(238,240,255,.8)' : 'rgba(178,141,255,.45)';
    ctx.beginPath(); ctx.arc(point.x, point.y, primary ? 2.6 : 1.8, 0, Math.PI * 2); ctx.fill();
  }
  if (primary && S.lastAirTip) {
    ctx.strokeStyle = S.airColor;
    ctx.fillStyle = S.airColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(S.lastAirTip.x, S.lastAirTip.y, S.lastAirPinch ? 9 : 6, 0, Math.PI * 2);
    ctx.stroke();
    if (!S.lastAirPinch) {
      ctx.globalAlpha = 0.65;
      ctx.beginPath(); ctx.arc(S.lastAirTip.x, S.lastAirTip.y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawPuppetLens(ctx) {
  const hands = S.lastHands || [];
  const L = layout();
  if (!hands.length) {
    (S.puppetRigs || []).forEach((rig) => { rig.hasTarget = false; });
    return;
  }
  for (let index = 0; index < Math.min(2, hands.length); index += 1) {
    const lm = hands[index];
    const screen = lm.map((_, i) => {
      const mapped = handLandmarkToScreen(lm, i, L, S.mirror);
      mapped.z = (lm[i].z || 0) * L.drawW;
      return mapped;
    });
    const metrics = handMetrics(screen, 1, 1);
    if (!metrics) continue;
    const rig = S.puppetRigs[index] || (S.puppetRigs[index] = createRig());
    updateRig(rig, { ...metrics, open: metrics.gesture === 'pinch' ? 0.82 : metrics.open }, 1 / 60);
    if (metrics.gesture === 'peace' && S.puppetGestures[index] !== 'peace') {
      const current = CHARACTERS.findIndex((character) => character.id === S.puppetCharacter);
      S.puppetCharacter = CHARACTERS[(current + 1) % CHARACTERS.length].id;
      syncPuppetCast();
      saveSettings();
      toast('🎭 ' + findCharacter(S.puppetCharacter).name);
    }
    S.puppetGestures[index] = metrics.gesture;
    drawPuppet(ctx, findCharacter(S.puppetCharacter), rig, { props: [] });
  }
  for (let index = hands.length; index < (S.puppetRigs || []).length; index += 1) {
    S.puppetRigs[index].hasTarget = false;
  }
}

function drawNails(ctx) {
  const hands = S.lastHands || [];
  const labels = (S.lastHandedness || []).map((handedness, index) => (
    (handedness && handedness[0] && handedness[0].categoryName) || ('hand' + index)
  ));
  const L = layout();
  const data = hands.map((lm, index) => {
    const label = labels[index] || ('hand' + index);
    return {
      label,
      facing: handFacing(lm, [{ categoryName: label }]),
      points: lm.map((point, i) => {
        const mapped = handLandmarkToScreen(lm, i, L, S.mirror);
        mapped.z = (point.z || 0) * L.drawW;
        return mapped;
      })
    };
  });
  nailRenderer.renderHands(data, false);
  ctx.drawImage(nailsCanvas, 0, 0, innerWidth, innerHeight);
}

function drawHandOverlay(airCtx, overlayCtx, withAir = true) {
  if (withAir) air.draw(airCtx, innerWidth, innerHeight);
  overlayCtx.clearRect(0, 0, innerWidth, innerHeight);
  if (!S.lastHands || !S.lastHands.length) return;
  const pick = primaryHand(S.lastHands);
  S.lastHands.forEach((hand, index) => drawHandSkeleton(overlayCtx, hand, index === pick.index));
}

function drawAuraBackground(ctx, w, h) {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#07162f');
  gradient.addColorStop(0.55, '#160b2d');
  gradient.addColorStop(1, '#080714');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const time = performance.now() / 1000;
  const beams = [
    [0.20 + Math.sin(time * 0.31) * 0.05, 'rgba(62,230,255,.34)'],
    [0.55 + Math.sin(time * 0.23 + 2) * 0.07, 'rgba(255,95,158,.24)'],
    [0.82 + Math.sin(time * 0.41 + 4) * 0.04, 'rgba(82,255,158,.22)']
  ];
  for (const [x, color] of beams) {
    const beam = ctx.createLinearGradient(w * x - w * 0.16, 0, w * x + w * 0.16, 0);
    beam.addColorStop(0, 'rgba(0,0,0,0)');
    beam.addColorStop(0.5, color);
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(w * x - w * 0.18, 0, w * 0.36, h);
  }
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, Math.max(w, h) * 0.7);
  glow.addColorStop(0, 'rgba(62,230,255,.10)');
  glow.addColorStop(0.55, 'rgba(178,141,255,.06)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawPortraitOverlay(ctx) {
  if (!S.portraitReady || !portraitMask || S.portraitCoverage < 0.004) return;
  const lens = findLens(S.lens);
  const mode = (lens.params && lens.params.portrait) || 'aura';
  const w = portraitCanvas.width;
  const h = portraitCanvas.height;
  if (!w || !h) return;
  const p = portraitCtx;
  const L = layout();
  p.clearRect(0, 0, w, h);

  if (mode === 'blur') {
    if (video.readyState >= 2) {
      const bw = blurCanvas.width;
      const bh = blurCanvas.height;
      const k = bw / Math.max(1, innerWidth);
      blurCtx.clearRect(0, 0, bw, bh);
      blurCtx.save();
      if (S.mirror) { blurCtx.translate(bw, 0); blurCtx.scale(-1, 1); }
      blurCtx.drawImage(video, L.offX * k, L.offY * k, L.drawW * k, L.drawH * k);
      blurCtx.restore();
      p.drawImage(blurCanvas, 0, 0, w, h);
    }
  } else {
    drawAuraBackground(p, w, h);
    p.save();
    p.globalCompositeOperation = 'lighter';
    p.globalAlpha = 0.55;
    p.shadowColor = '#3ee6ff';
    p.shadowBlur = Math.max(12, w * 0.045);
    if (S.mirror) { p.translate(w, 0); p.scale(-1, 1); }
    p.drawImage(maskCanvas, L.offX, L.offY, L.drawW, L.drawH);
    p.restore();
  }

  p.save();
  p.globalCompositeOperation = 'destination-out';
  if (S.mirror) { p.translate(w, 0); p.scale(-1, 1); }
  p.drawImage(maskCanvas, L.offX, L.offY, L.drawW, L.drawH);
  p.restore();

  ctx.drawImage(portraitCanvas, 0, 0, innerWidth, innerHeight);
}

function renderOverlay(now) {
  fctx.clearRect(0, 0, innerWidth, innerHeight);
  hctx.clearRect(0, 0, innerWidth, innerHeight);
  const lens = findLens(S.lens);
  const handGame = S.shelf === 'play' && S.gameInput === 'hand';
  const tracking = handGame ? 'hands' : trackingOf(lens);
  if (tracking === 'face' && needsSource(lens)) drawSourceToOrig();

  if (tracking === 'face' && S.lastLM && lens.id !== 'none') {
    try {
      applyLens(fctx, orig, region, S.lastLM, layout(), lens, S.lastMetrics, now);
    } catch (error) { /* one effect must never break the loop */ }
  }
  if (tracking === 'face' && S.lastLM) {
    drawStickers(fctx, S.lastLM, layout(), S.stickers, S.offsets);
    const box = boxToScreen(faceBox(S.lastLM), layout());
    reactions.update(S.lastMetrics, reactionOf(lens), box, S.lastMetrics.pose.roll);
    reactions.drawTiltRainbow(fctx, box, S.lastMetrics.pose.roll);
  }
  reactions.draw(fctx);

  if (tracking === 'hands') {
    if (lens.id === 'nails') drawNails(fctx);
    else if (lens.id === 'puppet') drawPuppetLens(fctx);
    else drawHandOverlay(fctx, hctx, lens.id === 'airdraw' && !handGame);
  } else if (tracking === 'portrait') {
    drawPortraitOverlay(fctx);
  }
  if (tracking === 'face' && S.shelf === 'scan' && S.lastLM) drawMesh(fctx, S.lastLM);
  if (S.game && S.game.running) drawGame(fctx);
}

function ingest(result) {
  const faces = (result && result.faceLandmarks) || [];
  S.faces = faces.length;
  if (!faces.length) {
    S.lastLM = null;
    S.lastMetrics = null;
    S.lastBS = null;
    return;
  }
  const sizes = faces.map((lm) => Math.hypot(lm[234].x - lm[454].x, lm[234].y - lm[454].y));
  let primary = 0;
  for (let i = 1; i < sizes.length; i += 1) if (sizes[i] > sizes[primary]) primary = i;
  const lm = faces[primary];
  const categories = result.faceBlendshapes && result.faceBlendshapes[primary]
    ? result.faceBlendshapes[primary].categories : null;
  const matrix = result.facialTransformationMatrixes && result.facialTransformationMatrixes[primary]
    ? result.facialTransformationMatrixes[primary].data : null;
  const metrics = faceMetrics(lm, categories, matrix);
  S.lastLM = lm;
  S.lastBS = categories;
  S.lastMetrics = metrics;
  if (metrics.blink > 0.55 && performance.now() - S.lastBlink > 350) {
    S.blinkCount += 1;
    S.lastBlink = performance.now();
  }
  trackFrame();
}

/* ── stats / privacy ─────────────────────────────────────────── */

function loadStats() {
  return loadJSON(STATS_KEY, { sessions: 0, frames: 0, uploads: 0 });
}

function saveStats(stats) {
  saveJSON(STATS_KEY, stats);
}

function trackFrame() {
  const stats = S.stats || (S.stats = loadStats());
  stats.frames += 1;
  if (stats.frames % 15 === 0) {
    saveStats(stats);
    updateReceipt();
  }
}

function updateReceipt() {
  const stats = S.stats || loadStats();
  const gallery = loadGallery().length;
  const text = `Processing on this device · ${stats.frames} frames scanned · ${gallery} local captures · 0 uploads.`;
  $('privacyReceipt').textContent = text;
  $('aboutReceipt').textContent = text;
}

/* ── share / modal ───────────────────────────────────────────── */

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('🔗 Stack link copied');
    return true;
  } catch (error) {
    return false;
  }
}

async function copyStack() {
  const url = shareUrl();
  const ok = await copyText(url);
  if (!ok) openShare();
}

function openShare() {
  $('shareInput').value = shareUrl();
  $('shareModal').classList.add('on');
  setTimeout(() => { $('shareInput').focus(); $('shareInput').select(); }, 50);
}

function closeModals() {
  document.querySelectorAll('.modal.on').forEach((modal) => modal.classList.remove('on'));
}

/* ── neural render ───────────────────────────────────────────── */

function setNeuralProgress(value, label) {
  $('neuralProgress').style.setProperty('--p', Math.round(Math.max(0, Math.min(1, value)) * 100) + '%');
  $('neuralProgress').querySelector('span').textContent = label;
}

function buildNeuralStyles() {
  const holder = $('neuralStyles');
  holder.innerHTML = '';
  NEURAL_STYLES.forEach((style) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'neural-style' + (style.id === neuralStyle ? ' on' : '');
    button.dataset.style = style.id;
    button.innerHTML = '<span>' + style.emoji + '</span><span>' + style.name + '</span>';
    button.addEventListener('click', () => {
      neuralStyle = style.id;
      [...holder.children].forEach((child) => child.classList.toggle('on', child === button));
      runNeural(style);
    });
    holder.appendChild(button);
  });
}

function openNeural() {
  if (!S.running) { toast('Enable the camera first', 'var(--gold)'); return; }
  neuralResult = null;
  $('neuralCanvas').classList.remove('on');
  $('btnNeuralDownload').disabled = true;
  $('btnNeuralSave').disabled = true;
  setNeuralProgress(0, 'Choose a style to start');
  buildNeuralStyles();
  $('neuralModal').classList.add('on');
}

function neuralSourceFrame() {
  const frame = composeCanvas(1.2);
  if (!frame) return null;
  const size = 320;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const side = Math.min(frame.width, frame.height);
  ctx.drawImage(frame, (frame.width - side) / 2, (frame.height - side) / 2, side, side, 0, 0, size, size);
  return canvas;
}

async function runNeural(style) {
  if (neuralBusy) return;
  const source = neuralSourceFrame();
  if (!source) { toast('Camera is not ready yet', 'var(--gold)'); return; }
  neuralBusy = true;
  $('btnNeuralDownload').disabled = true;
  $('btnNeuralSave').disabled = true;
  $('neuralCanvas').classList.remove('on');
  setNeuralProgress(0.01, 'Loading runtime and model…');
  try {
    const rgba = await neural.stylize(source.getContext('2d').getImageData(0, 0, 320, 320).data, 320, style, (progress) => {
      setNeuralProgress(progress, progress < 0.95 ? 'Downloading model ' + Math.round(progress * 100) + '%' : 'Stylising…');
    });
    const out = $('neuralCanvas');
    out.width = 320;
    out.height = 320;
    out.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), 320, 320), 0, 0);
    out.classList.add('on');
    neuralResult = { data: out.toDataURL('image/png'), style };
    $('btnNeuralDownload').disabled = false;
    $('btnNeuralSave').disabled = false;
    setNeuralProgress(1, style.name + ' · done');
    toast('🧠 ' + style.name + ' neural render ready');
  } catch (error) {
    console.error('[MIRA] neural render failed', error);
    setNeuralProgress(0, 'Neural render failed — check the connection');
    toast('Neural render failed — check the connection', 'var(--red)');
  } finally {
    neuralBusy = false;
  }
}

function downloadNeural() {
  if (!neuralResult) return;
  download(neuralResult.data, 'mira-neural-' + neuralResult.style.id + '.png');
}

function saveNeural() {
  if (!neuralResult) return;
  addToGallery(neuralResult.data, 'Neural · ' + neuralResult.style.name, 'neural');
  toast('🧠 Neural render saved to gallery');
}

/* ── event binding ───────────────────────────────────────────── */

function bindStickerDragging() {
  let dragging = null, startX = 0, startY = 0;
  fx.addEventListener('pointerdown', (event) => {
    if (!S.lastLM || !S.stickers.size || S.shelf !== 'lens') return;
    const id = hitSticker(event.clientX, event.clientY, S.lastLM, layout(), S.stickers, S.offsets);
    if (!id) return;
    dragging = id;
    startX = event.clientX;
    startY = event.clientY;
    fx.setPointerCapture(event.pointerId);
    fx.classList.add('dragging');
  });
  fx.addEventListener('pointermove', (event) => {
    if (!dragging || !S.lastLM) return;
    const box = boxToScreen(faceBox(S.lastLM), layout());
    dragSticker(S.offsets, dragging, event.clientX - startX, event.clientY - startY, box);
    startX = event.clientX;
    startY = event.clientY;
  });
  const end = () => {
    if (dragging) {
      dragging = null;
      fx.classList.remove('dragging');
      saveSettings();
    }
  };
  fx.addEventListener('pointerup', end);
  fx.addEventListener('pointercancel', end);
}

function bindUI() {
  $('btnStart').addEventListener('click', startAll);
  $('errRetry').addEventListener('click', () => location.reload());

  document.querySelectorAll('.shelf-tab').forEach((tab) => {
    tab.addEventListener('click', () => setShelf(tab.dataset.shelf));
  });

  $('btnMirror').addEventListener('click', () => {
    S.mirror = !S.mirror;
    applyMirror();
    saveSettings();
  });
  $('chkMirror').addEventListener('change', (event) => {
    S.mirror = event.target.checked;
    applyMirror();
    saveSettings();
  });
  $('btnFlip').addEventListener('click', flipCamera);
  $('btnFlip2').addEventListener('click', flipCamera);

  $('btnGrid').addEventListener('click', () => {
    S.grid = !S.grid;
    $('gridOverlay').classList.toggle('on', S.grid);
    $('chkGrid').checked = S.grid;
    $('btnGrid').classList.toggle('on', S.grid);
    saveSettings();
  });
  $('chkGrid').addEventListener('change', (event) => {
    S.grid = event.target.checked;
    $('gridOverlay').classList.toggle('on', S.grid);
    $('btnGrid').classList.toggle('on', S.grid);
    saveSettings();
  });

  $('btnTimer').addEventListener('click', () => {
    S.timer = !S.timer;
    $('chkTimer').checked = S.timer;
    $('btnTimer').classList.toggle('on', S.timer);
    saveSettings();
    toast(S.timer ? '⏱ 3-second timer' : '⏱ Timer off');
  });
  $('chkTimer').addEventListener('change', (event) => {
    S.timer = event.target.checked;
    $('btnTimer').classList.toggle('on', S.timer);
    saveSettings();
  });

  $('lensPrev').addEventListener('click', stepLens(-1));
  $('lensNext').addEventListener('click', stepLens(1));
  $('handSize').addEventListener('input', (event) => {
    S.airSize = Math.max(2, Math.min(16, Number(event.target.value) || 6));
    $('handSizeVal').textContent = String(S.airSize);
    if (S.airActive) { air.end(); S.airActive = false; }
    saveSettings();
  });
  $('btnAirUndo').addEventListener('click', () => {
    S.airActive = false;
    if (air.undo()) toast('↩︎ Stroke removed');
    updateHandTray();
  });
  $('btnAirClear').addEventListener('click', () => {
    S.airActive = false;
    if (air.clear()) toast('✍️ Air Draw cleared');
    updateHandTray();
  });

  $('lookIntensity').addEventListener('input', (event) => setIntensity(event.target.value));
  $('btnCompare').addEventListener('pointerdown', () => { if (S.lookReady) lookEngine.setSplit(0.5); });
  $('btnCompare').addEventListener('pointerup', () => { if (S.lookReady) lookEngine.setSplit(1); });
  $('btnCompare').addEventListener('pointercancel', () => { if (S.lookReady) lookEngine.setSplit(1); });
  $('btnCompare').addEventListener('pointerleave', () => { if (S.lookReady) lookEngine.setSplit(1); });

  $('btnShutter').addEventListener('click', shutter);
  $('btnSnap').addEventListener('click', shutter);
  $('btnGallery').addEventListener('click', openGallery);
  $('btnGallery2').addEventListener('click', openGallery);
  $('btnGallerySmall').addEventListener('click', openGallery);
  $('btnClear').addEventListener('click', clearStack);
  $('btnClearStack').addEventListener('click', clearStack);
  $('btnCopyStack').addEventListener('click', copyStack);
  $('stackPill').addEventListener('click', copyStack);
  $('btnShare').addEventListener('click', openShare);
  $('btnCopyShare').addEventListener('click', async () => {
    if (await copyText($('shareInput').value)) $('shareModal').classList.remove('on');
  });

  $('btnAnalyze').addEventListener('click', analyzePalette);
  $('btnStyleCard').addEventListener('click', saveStyleCard);
  $('btnNeural').addEventListener('click', openNeural);
  $('btnNeuralDownload').addEventListener('click', downloadNeural);
  $('btnNeuralSave').addEventListener('click', saveNeural);

  $('btnPlay').addEventListener('click', startGame);
  $('btnPlay2').addEventListener('click', startGame);
  $('inputMouth').addEventListener('click', () => setGameInput('mouth'));
  $('inputHand').addEventListener('click', () => setGameInput('hand'));

  $('btnAbout').addEventListener('click', () => {
    updateReceipt();
    $('aboutModal').classList.add('on');
  });
  $('btnWipe').addEventListener('click', () => {
    if (!S.wiping) {
      S.wiping = true;
      $('btnWipe').textContent = 'Tap again to wipe';
      setTimeout(() => { S.wiping = false; $('btnWipe').textContent = 'Wipe local data'; }, 4000);
      return;
    }
    try {
      Object.keys(localStorage).filter((key) => key.startsWith('pf.mira.')).forEach((key) => localStorage.removeItem(key));
    } catch (error) { /* private mode: nothing to wipe */ }
    location.reload();
  });

  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => button.closest('.modal').classList.remove('on'));
  });
  document.querySelectorAll('.modal').forEach((modal) => {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) modal.classList.remove('on');
    });
  });

  addEventListener('resize', resize);
  addEventListener('keydown', (event) => {
    if (event.target && /input|textarea|select/i.test(event.target.tagName)) return;
    if (event.key === 'Escape') closeModals();
    if (event.key === 'ArrowLeft') stepLens(-1)();
    if (event.key === 'ArrowRight') stepLens(1)();
    if (event.key === ' ' || event.key === 'Enter') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      event.preventDefault();
      shutter();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveSettings();
  });
  bindStickerDragging();
}

function stepLens(direction) {
  return () => {
    const inCategory = lensesFor(S.category);
    const index = inCategory.findIndex((lens) => lens.id === S.lens);
    const next = inCategory[(index + direction + inCategory.length) % inCategory.length];
    if (next) setLens(next.id, true);
  };
}

/* ── boot / loop ─────────────────────────────────────────────── */

async function startAll() {
  $('start').classList.remove('on');
  $('load').classList.add('on');
  $('loadMsg').textContent = 'Starting camera…';
  const cameraOk = await startCamera();
  if (!cameraOk) {
    $('load').classList.remove('on');
    return;
  }
  initLookEngine();
  $('shotQuality').textContent = `Last shot: — · camera ${VW}×${VH}`;
  await loadModel();
  $('load').classList.remove('on');
  resize();
  S.running = true;
  S.fpsAt = performance.now();
  S.lastFrame = 0;
  const stats = S.stats || (S.stats = loadStats());
  stats.sessions += 1;
  saveStats(stats);
  updateReceipt();
  setShelf(S.shelf);
  updateHandTray();
  updatePortraitTray();
  if (trackingOf() === 'hands') {
    loadHandModel();
    toast('✋ Hand lens selected · loading the hand model');
  } else if (trackingOf() === 'portrait') {
    loadPortraitModel();
    toast('🫧 Portrait lens selected · loading the segmenter');
  } else if (S.modelReady) {
    toast('✨ Face tracking live — pick a lens');
  } else {
    toast('Camera is live. Face tracking is unavailable; Looks and Studio still work.', 'var(--gold)');
  }
  requestAnimationFrame(loop);
}

function loop(now) {
  requestAnimationFrame(loop);
  if (!S.running) return;
  const dt = S.lastFrame ? Math.min(0.1, (now - S.lastFrame) / 1000) : 0;
  S.lastFrame = now;

  if (S.lookReady) lookEngine.render(video);

  const lens = findLens(S.lens);
  const handGame = S.shelf === 'play' && S.gameInput === 'hand';
  const baseTracking = trackingOf(lens);
  const tracking = handGame ? 'hands' : baseTracking;
  if (tracking === 'hands') {
    if (S.handReady && now - S.lastDetect >= 1000 / 30) {
      S.lastDetect = now;
      try {
        const result = handLandmarker.detectForVideo(video, now);
        ingestHands(result);
      } catch (error) { /* skip this frame */ }
    }
    if (lens.id === 'airdraw' && !handGame) updateAirDraw();
  } else if (tracking === 'portrait') {
    segmentPortrait(now);
  } else if (S.modelReady && now - S.lastDetect >= 1000 / 30) {
    S.lastDetect = now;
    try {
      const result = faceLandmarker.detectForVideo(video, now);
      ingest(result);
    } catch (error) { /* skip this frame */ }
  }

  if (S.game && S.game.running) {
    if (S.gameInput === 'hand') {
      if (S.lastHands && S.lastHands.length) {
        const hand = primaryHand(S.lastHands).hand;
        const tip = handPoint(hand, 8, S.mirror);
        const events = S.game.update(dt, tip, isPinching(hand) ? 1 : 0);
        if (events.length) handleGameEvents(events);
      }
    } else if (S.lastLM && S.lastMetrics) {
      const mouth = SnackAttack.mouthFromLandmarks(S.lastLM, S.mirror);
      const events = S.game.update(dt, mouth, S.lastMetrics.jawOpen);
      if (events.length) handleGameEvents(events);
    }
  }

  renderOverlay(now);

  S.frames += 1;
  if (now - S.fpsAt >= 1000) {
    S.fps = Math.round((S.frames * 1000) / (now - S.fpsAt));
    S.frames = 0;
    S.fpsAt = now;
    $('statusFps').textContent = S.fps + ' FPS';
  }
  if (now - S.lastUI > 120) {
    S.lastUI = now;
    updateScanHud();
    if (tracking === 'hands') updateHandStatus();
    if (tracking === 'portrait') updatePortraitStatus();
    if (S.shelf === 'play') updateGameHud();
  }
}

function updateBarHeight() {
  const bar = $('bottomBar');
  if (!bar) return;
  const update = () => document.documentElement.style.setProperty('--bar-h', bar.offsetHeight + 'px');
  update();
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(update);
    observer.observe(bar);
  }
}

/* ── init ────────────────────────────────────────────────────── */

readSettings();
applyMirror();
updateLensFilter();
resize();
updateBarHeight();
buildCategories();
buildCarousel();
buildStickerTray();
buildHandColors();
buildNailPresets();
buildPuppetCast();
nailDesign.applyPreset(S.nailPreset);
buildLooks();
buildNeuralStyles();
setIntensity(Math.round(S.lookIntensity * 100));
setShelf(S.shelf);
$('gridOverlay').classList.toggle('on', S.grid);
$('chkGrid').checked = S.grid;
$('btnGrid').classList.toggle('on', S.grid);
$('chkTimer').checked = S.timer;
$('btnTimer').classList.toggle('on', S.timer);
$('statusModel').textContent = 'on-device';
updateReceipt();
updateHandTray();
updateGameInputUI();
bindUI();
updateStackUI();
