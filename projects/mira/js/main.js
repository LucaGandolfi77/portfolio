/**
 * main.js — MIRA's camera shell.
 *
 * A full-screen camera with a swipeable effect carousel around a centred
 * shutter. One camera stream, one render loop. Each effect declares the
 * model packs it needs (lenses.js → packsFor); js/models.js downloads a pack
 * only when an effect that needs it is actually selected, shows progress,
 * can be cancelled and keeps it cached for offline use. Effects that share a
 * pack share the download and the detector.
 */

import {
  M68, CHAINS, faceMetrics, faceBox, boxToScreen, lmToScreen, setMirror, faceFrame, LandmarkFilter
} from './metrics.js';
import {
  CATEGORIES, LENSES, findLens, carouselLenses, packsFor, trackingFor, lookOf
} from './lenses.js';
import { applyLens, reactionOf, lensFilter } from './effects.js';
import { drawStickers, hitSticker, dragSticker, normalizeOffsets } from './props.js';
import { ReactionSystem } from './reactions.js';
import { findLook } from './looks.js';
import { LookEngine } from './look-engine.js';
import { SnackAttack } from './game.js';
import {
  SKIN_POINTS, HAIR_POINTS, averageColor, classifySeason, smileScore, smileLabel, describePose
} from './scan.js';
import { parseRecipe, recipeUrl, stackTitle, effectFrom } from './stack.js';
import { ModelManager, PACKS, FILES, formatBytes } from './models.js';
import { createFace, createHands, createSegmenter } from './vision.js';
import { PropRenderer, propPose } from './mesh3d.js';
import { FunFX } from './fun.js';
import { GestureLayer, clampZoom } from './gestures.js';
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
const MAX_GALLERY = 12;
const ITEMS = carouselLenses();
const FUN_SOURCE = new Set(['bobble', 'nose', 'jelly']);
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const FACE_GRACE_MS = 260;
const TEST_HOOKS = typeof window !== 'undefined' && (window.__MIRA_TEST__ || /[?&]debug=1\b/.test(location.search));

const S = {
  lens: 'none',
  lookIntensity: 1,
  offsets: {},
  mirror: true,
  facing: 'user',
  grid: false,
  timer: 0,
  flash: false,
  zoom: 1,
  theme: 'auto',
  browserTab: 'effects',
  browserCategory: 'props3d',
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
  faceList: [],
  faceLostAt: 0,
  metricsOverride: null,
  lastMetrics: null,
  lastBS: null,
  lastMatrix: null,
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
  wiping: false,
  load: null,
  lastGoodLens: 'none',
  shot: null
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
const models = new ModelManager();
const funfx = new FunFX();
let props3d = null;

let VW = 0, VH = 0, drawW = 0, drawH = 0, offX = 0, offY = 0;
let faceLandmarker = null;
let handLandmarker = null;
let portraitSegmenter = null;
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
const personCanvas = document.createElement('canvas');
const personCtx = personCanvas.getContext('2d');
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

function toast(message, tone) {
  const node = document.createElement('div');
  node.className = 'toast glass';
  if (tone === 'var(--gold)' || tone === 'warn') node.classList.add('warn');
  if (tone === 'var(--red)' || tone === 'err') node.classList.add('err');
  node.textContent = message;
  const holder = $('toasts');
  holder.appendChild(node);
  while (holder.children.length > 3) holder.firstChild.remove();
  setTimeout(() => {
    node.style.opacity = '0';
    setTimeout(() => node.remove(), 400);
  }, 2600);
}

let hintTimer = 0;
function showHint(text, { big = false, ms = 2200 } = {}) {
  const node = $('hint');
  if (!text) { node.classList.remove('show'); return; }
  node.textContent = text;
  node.classList.toggle('big', big);
  node.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => node.classList.remove('show'), ms);
}

/* ── reused building blocks (camera, scan, game, hands, neural) ── */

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

function updateLensFilter() {
  const filter = lensFilter(findLens(S.lens));
  video.style.filter = filter;
  lookCanvas.style.filter = filter;
}

function showError(message) {
  $('errMsg').textContent = message;
  $('err').classList.add('on');
}

/**
 * True when the video has a decoded frame with a size. While the camera is
 * switching the element briefly reports 0 x 0, and a 0 x 0 frame puts the
 * MediaPipe graphs into a permanent error state ("ROI width and height must
 * be > 0"), so tracking never came back after a flip. Detectors only run on
 * frames that pass this check.
 */
function videoFrameReady() {
  return !S.switchingCamera && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
}

async function startCamera(silent = false) {
  S.switchingCamera = true;
  try {
    return await openCameraStream(silent);
  } finally {
    S.switchingCamera = false;
    S.lastDetect = 0;
  }
}

async function openCameraStream(silent) {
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
        width: { ideal: 1920 },
        height: { ideal: 1080 }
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
  applyMirror();
  resetTracking();
  showHint(S.facing === 'user' ? 'Front camera' : 'Rear camera', { ms: 1200 });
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
  if (!S.portraitReady || portraitBusy || !videoFrameReady()) return;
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
    lookEngine.setStyle(lookOf(findLens(S.lens)), false);
    lookEngine.setIntensity(findLens(S.lens).kind === 'filter' ? S.lookIntensity : 1);
    return true;
  } catch (error) {
    console.error('[MIRA] WebGL look engine failed', error);
    S.lookReady = false;
    lookCanvas.classList.remove('ready');
    return false;
  }
}

function baseSource() {
  return S.lookReady ? lookCanvas : video;
}

function drawSourceToOrig() {
  const source = baseSource();
  if (!source) return;
  if (source === video && video.readyState < 2) return;
  octx.clearRect(0, 0, orig.width, orig.height);
  const L = layout();
  octx.save();
  octx.filter = lensFilter(findLens(S.lens));
  if (viewMirrored()) {
    octx.translate(orig.width, 0);
    octx.scale(-1, 1);
  }
  octx.drawImage(source, L.offX, L.offY, L.drawW, L.drawH);
  octx.restore();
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

function loadGallery() {
  const list = loadJSON(GALLERY_KEY, []);
  return Array.isArray(list) ? list.filter((item) => item && item.data) : [];
}

function saveGallery(list) {
  return saveJSON(GALLERY_KEY, list.slice(0, MAX_GALLERY));
}

function thumbnail(canvas, maxWidth = 720) {
  const ratio = Math.min(1, maxWidth / canvas.width);
  const thumb = document.createElement('canvas');
  thumb.width = Math.max(1, Math.round(canvas.width * ratio));
  thumb.height = Math.max(1, Math.round(canvas.height * ratio));
  thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return thumb;
}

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
  $('btnPlay').textContent = game.over ? 'Play again' : game.running ? 'Restart' : 'Start';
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

function handleGameEvents(events) {
  for (const event of events) {
    if (event.type === 'catch') {
      const L = layout();
      let anchor = null;
      if (S.gameInput === 'hand' && S.lastHands && S.lastHands.length) {
        const hand = primaryHand(S.lastHands).hand;
        const tip = handPoint(hand, 8, viewMirrored());
        if (tip) anchor = { cx: L.offX + tip.x * L.drawW, cy: L.offY + tip.y * L.drawH };
      } else if (S.lastLM) {
        const mouth = SnackAttack.mouthFromLandmarks(S.lastLM, viewMirrored());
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
    const tip = handPoint(hand, 8, viewMirrored());
    if (tip) target = { x: L.offX + tip.x * L.drawW, y: L.offY + tip.y * L.drawH, r: L.drawW * 0.06 };
  } else if (S.gameInput !== 'hand' && S.lastLM) {
    const mouth = SnackAttack.mouthFromLandmarks(S.lastLM, viewMirrored());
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
  const tipScreen = handLandmarkToScreen(hand, 8, layout(), viewMirrored());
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
    const pa = handLandmarkToScreen(hand, a, L, viewMirrored());
    const pb = handLandmarkToScreen(hand, b, L, viewMirrored());
    if (!pa || !pb) continue;
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  for (const index of [0, 4, 8, 12, 16, 20]) {
    const point = handLandmarkToScreen(hand, index, L, viewMirrored());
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
      const mapped = handLandmarkToScreen(lm, i, L, viewMirrored());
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
        const mapped = handLandmarkToScreen(lm, i, L, viewMirrored());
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

const lmFilters = [new LandmarkFilter(), new LandmarkFilter()];
let faceSlots = []; // previous centre/size per filter slot
let primarySlot = 0;

function faceSize(lm) { return Math.hypot(lm[234].x - lm[454].x, lm[234].y - lm[454].y); }

function clearFaces() {
  S.lastLM = null;
  S.lastMetrics = null;
  S.lastBS = null;
  S.lastMatrix = null;
  S.faceList = [];
  faceSlots = [];
  lmFilters.forEach((filter) => filter.reset());
  if (props3d) props3d.reset();
}

/**
 * Take a FaceLandmarker result. Each face keeps its own One-Euro filter slot
 * (matched to the nearest face of the previous frame), so two faces never
 * swap smoothing state. The primary face (used by stateful effects) is the
 * biggest, with hysteresis so it does not flicker between similar faces.
 * A face lost for less than FACE_GRACE_MS keeps its last pose (no blink).
 */
function ingest(result, now = performance.now()) {
  const faces = ((result && result.faceLandmarks) || []).slice(0, 2);
  S.faces = faces.length;
  if (!faces.length) {
    if (!S.faceLostAt) S.faceLostAt = now;
    if (now - S.faceLostAt > FACE_GRACE_MS) clearFaces();
    return;
  }
  S.faceLostAt = 0;
  const centres = faces.map((lm) => ({ x: (lm[234].x + lm[454].x) / 2, y: (lm[234].y + lm[454].y) / 2, size: faceSize(lm) }));
  // greedy nearest-slot matching
  const slotOf = new Array(faces.length).fill(-1);
  const used = new Set();
  centres.forEach((c, i) => {
    let best = -1, bestD = Infinity;
    faceSlots.forEach((prev, slot) => {
      if (!prev || used.has(slot)) return;
      const d = Math.hypot(prev.x - c.x, prev.y - c.y);
      if (d < bestD && d < Math.max(prev.size, c.size) * 1.5) { best = slot; bestD = d; }
    });
    if (best >= 0) { slotOf[i] = best; used.add(best); }
  });
  slotOf.forEach((slot, i) => {
    if (slot >= 0) return;
    const free = [0, 1].find((n) => !used.has(n));
    slotOf[i] = free; used.add(free);
    lmFilters[free].reset();
  });
  const nextSlots = [];
  slotOf.forEach((slot, i) => { nextSlots[slot] = centres[i]; });
  [0, 1].forEach((slot) => { if (!used.has(slot)) lmFilters[slot].reset(); });
  faceSlots = nextSlots;

  let biggest = 0;
  for (let i = 1; i < faces.length; i += 1) if (centres[i].size > centres[biggest].size) biggest = i;
  const keep = slotOf.indexOf(primarySlot);
  const primary = keep >= 0 && centres[keep].size >= centres[biggest].size * 0.85 ? keep : biggest;
  primarySlot = slotOf[primary];

  const t = now / 1000;
  S.faceList = faces.map((raw, i) => {
    const categories = result.faceBlendshapes && result.faceBlendshapes[i] ? result.faceBlendshapes[i].categories : null;
    const matrix = result.facialTransformationMatrixes && result.facialTransformationMatrixes[i]
      ? result.facialTransformationMatrixes[i].data : null;
    const metrics = faceMetrics(raw, categories, matrix, VW && VH ? VW / VH : 1);
    if (S.metricsOverride) Object.assign(metrics, S.metricsOverride);
    return { lm: lmFilters[slotOf[i]].filter(raw, t), raw, metrics, matrix, categories, primary: i === primary };
  });
  const main = S.faceList[primary];
  S.lastLM = main.lm;
  S.lastBS = main.categories;
  S.lastMetrics = main.metrics;
  S.lastMatrix = main.matrix;
  if (main.metrics.blink > 0.55 && performance.now() - S.lastBlink > 350) {
    S.blinkCount += 1;
    S.lastBlink = performance.now();
  }
  trackFrame();
}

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
  openSheet('shareModal');
  setTimeout(() => { $('shareInput').focus(); $('shareInput').select(); }, 50);
}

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
  openSheet('neuralModal');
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

/* ── settings / recipe ───────────────────────────────────────── */

function readSettings() {
  const saved = loadJSON(SETTINGS_KEY, {});
  // 0.6.0 stored a lens, a look and stickers; keep the one effect that wins.
  S.lens = effectFrom({ lens: saved.lens, look: saved.look, stickers: saved.stickers });
  S.lookIntensity = Math.max(0, Math.min(1, Number(saved.lookIntensity ?? 1)));
  S.mirror = saved.mirror !== false;
  S.facing = saved.facing === 'environment' ? 'environment' : 'user';
  S.grid = !!saved.grid;
  S.timer = [0, 3, 10].includes(Number(saved.timer)) ? Number(saved.timer) : (saved.timer === true ? 3 : 0);
  S.flash = !!saved.flash;
  S.theme = ['auto', 'light', 'dark'].includes(saved.theme) ? saved.theme : 'auto';
  S.airColor = AIR_COLORS.includes(saved.airColor) ? saved.airColor : AIR_COLORS[0];
  S.airSize = Math.max(2, Math.min(16, Number(saved.airSize) || 6));
  S.nailPreset = PRESETS.some((preset) => preset.id === saved.nailPreset) ? saved.nailPreset : 'neon';
  S.puppetCharacter = CHARACTERS.some((character) => character.id === saved.puppetCharacter) ? saved.puppetCharacter : 'sock';
  S.gameInput = saved.gameInput === 'hand' ? 'hand' : 'mouth';
  S.offsets = normalizeOffsets(saved.offsets);

  const params = new URLSearchParams(location.search);
  const recipeKeys = ['lens', 'look', 'stickers', 'mirror', 'intensity'];
  if (recipeKeys.some((key) => params.has(key))) {
    const recipe = parseRecipe(params);
    S.lens = recipe.lens;
    S.lookIntensity = recipe.intensity;
    S.mirror = recipe.mirror;
  }
  const lens = findLens(S.lens);
  if (CATEGORIES.some((c) => c.id === lens.category) && lens.id !== 'none') S.browserCategory = lens.category;
  setMirror(viewMirrored());
}

function saveSettings() {
  saveJSON(SETTINGS_KEY, {
    lens: S.lens,
    lookIntensity: S.lookIntensity,
    mirror: S.mirror,
    facing: S.facing,
    grid: S.grid,
    timer: S.timer,
    flash: S.flash,
    theme: S.theme,
    airColor: S.airColor,
    airSize: S.airSize,
    nailPreset: S.nailPreset,
    puppetCharacter: S.puppetCharacter,
    gameInput: S.gameInput,
    offsets: S.offsets
  });
}

function currentRecipe() {
  return { lens: S.lens, intensity: S.lookIntensity, mirror: S.mirror };
}

function shareUrl() {
  return recipeUrl(location.href.split('?')[0], currentRecipe());
}

/* ── canvas / camera ─────────────────────────────────────────── */

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  fx.width = Math.round(innerWidth * dpr);
  fx.height = Math.round(innerHeight * dpr);
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  handCanvas.width = Math.round(innerWidth * dpr);
  handCanvas.height = Math.round(innerHeight * dpr);
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  portraitCanvas.width = Math.max(1, Math.round(innerWidth));
  portraitCanvas.height = Math.max(1, Math.round(innerHeight));
  personCanvas.width = Math.max(1, Math.round(innerWidth / 2));
  personCanvas.height = Math.max(1, Math.round(innerHeight / 2));
  blurCanvas.width = Math.max(1, Math.round(innerWidth / 10));
  blurCanvas.height = Math.max(1, Math.round(innerHeight / 10));
  nailRenderer.resize(innerWidth, innerHeight, dpr);
  orig.width = Math.round(innerWidth);
  orig.height = Math.round(innerHeight);
  octx.setTransform(1, 0, 0, 1, 0, 0);
  computeLayout();
  scrollToIndex(indexOfLens(S.lens), false);
}

function computeLayout() {
  if (!VW) return;
  const cw = innerWidth, ch = innerHeight;
  const scale = Math.max(cw / VW, ch / VH) * S.zoom;
  drawW = VW * scale;
  drawH = VH * scale;
  offX = (cw - drawW) / 2;
  offY = (ch - drawH) / 2;
}

function setZoom(value, announce = true) {
  S.zoom = clampZoom(value);
  document.documentElement.style.setProperty('--zoom', S.zoom.toFixed(3));
  computeLayout();
  const pill = $('zoomPill');
  pill.textContent = S.zoom.toFixed(1) + '×';
  pill.hidden = S.zoom <= 1.01;
  if (announce && S.zoom <= 1.01) pill.hidden = true;
}

/**
 * The view is mirrored only for the front camera (and only if the user keeps
 * "Mirror selfie view" on). The rear camera always shows the scene as it is.
 */
function viewMirrored() {
  return S.mirror && S.facing !== 'environment';
}

function applyMirror() {
  const mirrored = viewMirrored();
  video.classList.toggle('mirrored', mirrored);
  lookCanvas.classList.toggle('mirrored', mirrored);
  setMirror(mirrored);
  $('chkMirror').checked = S.mirror;
}

function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
  document.querySelectorAll('[data-theme-set]').forEach((button) => {
    const on = button.dataset.themeSet === S.theme;
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function syncToolRail() {
  const flash = $('btnFlash');
  flash.classList.toggle('on', S.flash);
  flash.setAttribute('aria-pressed', S.flash ? 'true' : 'false');
  flash.setAttribute('aria-label', S.flash ? 'Flash on' : 'Flash off');
  flash.querySelector('use').setAttribute('href', S.flash ? '#i-flash' : '#i-flash-off');
  const timer = $('btnTimer');
  timer.classList.toggle('on', S.timer > 0);
  timer.setAttribute('aria-label', S.timer ? 'Timer ' + S.timer + ' seconds' : 'Timer off');
  $('timerBadge').hidden = !S.timer;
  $('timerBadge').textContent = S.timer + 's';
  const grid = $('btnGrid');
  grid.classList.toggle('on', S.grid);
  grid.setAttribute('aria-pressed', S.grid ? 'true' : 'false');
  $('gridOverlay').classList.toggle('on', S.grid);
}

/* ── model packs: on-demand download, progress, cancel ───────── */

const creating = {};

function packReady(id) {
  if (id === 'face') return !!faceLandmarker;
  if (id === 'hands') return !!handLandmarker;
  if (id === 'segment') return !!portraitSegmenter;
  if (id === 'props') return !!(props3d && props3d.ready);
  return false;
}

function instantiate(id, files) {
  if (packReady(id)) return Promise.resolve(true);
  if (creating[id]) return creating[id];
  creating[id] = (async () => {
    if (id === 'face') {
      faceLandmarker = await createFace(files);
      S.modelReady = true;
    } else if (id === 'hands') {
      handLandmarker = await createHands(files);
      S.handReady = true;
      S.handLoading = false;
      S.handError = false;
    } else if (id === 'segment') {
      portraitSegmenter = await createSegmenter(files);
      S.portraitReady = true;
      S.portraitLoading = false;
      S.portraitError = false;
    } else if (id === 'props') {
      const pack = JSON.parse(new TextDecoder().decode(files.props));
      const renderer = new PropRenderer();
      if (!renderer.gl) throw new Error('WebGL is not available for 3D props');
      renderer.load(pack);
      props3d = renderer;
    }
    return true;
  })().finally(() => { delete creating[id]; });
  return creating[id];
}

function currentPacks(lens = findLens(S.lens)) {
  return packsFor(lens, { handGame: isHandGame() });
}

function packLabel(ids) {
  const names = ids.map((id) => PACKS[id].label);
  if (ids.some((id) => PACKS[id].deps.includes('engine')) && models.missingBytes(['engine']) > 0) names.unshift('AI engine');
  return names.join(' + ');
}

function renderLoad(progress, stage) {
  const pill = $('loadPill');
  const ring = $('loadRing');
  const pct = progress.total ? progress.loaded / progress.total : 0;
  pill.hidden = false;
  pill.classList.toggle('indeterminate', !!stage);
  ring.style.setProperty('--p', Math.round(pct * 100) + '%');
  $('shutterProgress').style.setProperty('--p', Math.round(pct * 100) + '%');
  $('btnShutter').classList.add('loading');
  if (stage) {
    $('loadDetail').textContent = stage;
  } else {
    $('loadDetail').textContent = formatBytes(progress.loaded) + ' of ' + formatBytes(progress.total) + ' · ' + Math.round(pct * 100) + '%';
  }
}

function hideLoad() {
  $('loadPill').hidden = true;
  $('loadPill').classList.remove('ask', 'indeterminate');
  $('btnShutter').classList.remove('loading');
  $('loadCancel').textContent = 'Cancel';
}

/**
 * Make sure the selected effect's packs are ready. `auto` is true when the
 * user picked the effect (carousel, browser, keyboard). A restored or shared
 * effect whose packs are not cached asks first instead of downloading.
 */
let loadToken = 0;
async function ensureEffect({ auto = true } = {}) {
  if (!S.running) return;
  const lens = findLens(S.lens);
  const missing = currentPacks(lens).filter((id) => !packReady(id));
  if (!missing.length) {
    if (S.load) dropLoad();
    S.lastGoodLens = S.lens;
    updateEffectLabel();
    return;
  }
  if (S.load && S.load.lensId === lens.id && S.load.packs.join() === missing.join()) return;
  const bytes = models.missingBytes(missing);
  if (!auto && bytes > 0) {
    if (S.load) dropLoad();
    askLoad(lens, missing, bytes);
    return;
  }
  const previous = S.load;
  const token = ++loadToken;
  const title = packLabel(missing);
  const job = models.request(missing, {
    onProgress: (progress) => { if (token === loadToken) renderLoad(progress); }
  });
  S.load = { packs: missing, job, token, lensId: lens.id, fallback: S.lastGoodLens };
  if (previous) previous.job.cancel();
  $('loadTitle').textContent = bytes > 0 ? 'Downloading ' + title : 'Starting ' + title;
  $('loadCancel').hidden = false;
  if (missing.includes('hands')) { S.handLoading = true; S.handError = false; updateHandStatus(); }
  if (missing.includes('segment')) { S.portraitLoading = true; S.portraitError = false; }
  renderLoad(job.progress(), bytes > 0 ? '' : 'Loading from this device…');
  try {
    const files = await job.promise;
    if (token !== loadToken) return;
    renderLoad(job.progress(), 'Starting on this device…');
    for (const id of missing) await instantiate(id, files);
    if (token !== loadToken) return;
    S.load = null;
    hideLoad();
    S.lastGoodLens = S.lens;
    S.lastDetect = 0;
    updateHandTray();
    refreshBadges();
    updateEffectLabel();
    if (lens.hint) showHint(lens.hint);
    if (bytes > 0) toast(title + ' ready · saved for offline use');
  } catch (error) {
    if (token !== loadToken) return;
    S.load = null;
    hideLoad();
    S.handLoading = false;
    S.portraitLoading = false;
    if (error && error.name === 'AbortError') return;
    console.error('[MIRA] model pack failed', error);
    if (missing.includes('hands')) S.handError = true;
    if (missing.includes('segment')) S.portraitError = true;
    updateHandStatus();
    toast(title + ' could not load — check the connection and pick the effect again', 'err');
    selectLens(S.lastGoodLens || 'none', { auto: false });
  }
}

function askLoad(lens, missing, bytes) {
  loadToken += 1;
  S.load = { packs: missing, job: null, token: loadToken, lensId: lens.id, fallback: 'none', ask: true };
  $('loadTitle').textContent = lens.name + ' needs ' + packLabel(missing);
  $('loadDetail').textContent = formatBytes(bytes) + ' download · kept for offline use';
  $('loadPill').hidden = false;
  $('loadPill').classList.add('ask');
  $('loadRing').style.setProperty('--p', '0%');
  $('loadCancel').textContent = 'Download';
}

/** Drop the current download silently (the user moved to another effect). */
function dropLoad() {
  if (!S.load) return;
  loadToken += 1;
  if (S.load.job) S.load.job.cancel();
  S.load = null;
  S.handLoading = false;
  S.portraitLoading = false;
  hideLoad();
}

/** Cancel button (or Download, when the pill is asking). */
function onLoadButton() {
  if (!S.load) return;
  if (S.load.ask) {
    S.load = null;
    hideLoad();
    ensureEffect({ auto: true });
    return;
  }
  const back = S.load.fallback || 'none';
  dropLoad();
  toast('Download cancelled');
  selectLens(back, { auto: false });
}

function refreshBadges() {
  [...$('carousel').children].forEach((button) => {
    const lens = findLens(button.dataset.id);
    const missing = models.missingBytes(packsFor(lens)) > 0;
    const badge = button.querySelector('.badge');
    if (badge) badge.hidden = !missing;
  });
  renderPackList();
}

function renderPackList() {
  const list = $('packList');
  if (!list) return;
  list.innerHTML = '';
  for (const id of ['engine', 'face', 'hands', 'segment', 'props']) {
    const keys = models.keysFor([id]).filter((key) => !PACKS[id].deps.length || !models.keysFor(PACKS[id].deps).includes(key));
    const size = keys.reduce((sum, key) => sum + FILES[key].bytes, 0);
    const have = keys.every((key) => models.cached.has(key) || models.bytes.has(key));
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = PACKS[id].label + ' · ' + formatBytes(size);
    const state = document.createElement('b');
    state.textContent = have ? 'On device' : 'Not downloaded';
    li.append(name, state);
    list.appendChild(li);
  }
}

/* ── look engine and tracking ────────────────────────────────── */

function trackingNow() {
  return trackingFor(findLens(S.lens), { handGame: isHandGame() });
}

function trackingOf(lens = findLens(S.lens)) {
  return trackingFor(lens);
}

function modeOf(lens = findLens(S.lens)) {
  return lens.mode || 'lens';
}

function isHandGame() {
  return modeOf() === 'play' && S.gameInput === 'hand';
}

function needsSource(lens) {
  if (!lens) return false;
  if (lens.id === 'giant') return true;
  if (lens.kind === 'fun') return FUN_SOURCE.has(lens.params.fun);
  const p = lens.params || {};
  return !!(p.fish || p.swirl || p.chroma || p.pixel || p.kaleido || p.glitch ||
    p.melt || p.xray || p.crt || p.polaroid || p.bit8 || p.stretchX || p.squash || p.triple);
}

/* ── carousel ────────────────────────────────────────────────── */

let commitTimer = 0;
let lastCentered = -1;

function indexOfLens(id) {
  const index = ITEMS.findIndex((lens) => lens.id === id);
  return index < 0 ? 0 : index;
}

function itemPitch() {
  const holder = $('carousel');
  const a = holder.children[0], b = holder.children[1];
  return a && b ? (b.offsetLeft - a.offsetLeft) || 70 : 70;
}

function centerIndex() {
  const holder = $('carousel');
  return Math.max(0, Math.min(ITEMS.length - 1, Math.round(holder.scrollLeft / itemPitch())));
}

function scrollToIndex(index, smooth = true) {
  const holder = $('carousel');
  if (!holder || !holder.children.length) return;
  scrollTarget = index;
  scrollTargetAt = performance.now();
  holder.scrollTo({ left: index * itemPitch(), behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
  markCenter(index);
}

function markCenter(index) {
  if (index === lastCentered) return;
  const holder = $('carousel');
  const previous = holder.children[lastCentered];
  if (previous) { previous.classList.remove('center'); previous.setAttribute('aria-selected', 'false'); }
  const current = holder.children[index];
  if (current) { current.classList.add('center'); current.setAttribute('aria-selected', 'true'); holder.setAttribute('aria-activedescendant', current.id); }
  lastCentered = index;
  updateEffectLabel(ITEMS[index]);
}

function updateEffectLabel(lens = findLens(S.lens)) {
  $('effectName').textContent = lens.name;
  const bytes = models.missingBytes(packsFor(lens));
  const meta = $('effectMeta');
  if (lens.id === 'none') meta.textContent = 'Swipe to pick an effect';
  else if (bytes > 0) meta.textContent = '↓ ' + formatBytes(bytes) + ' on first use';
  else meta.textContent = lens.hint || '';
}

// While a programmatic scroll is on its way to `scrollTarget`, the effects it
// slides past are only highlighted, never selected (slow frames can pause the
// scroll long enough to trip the commit timer).
let scrollTarget = -1;
let scrollTargetAt = 0;

function commitCarousel() {
  const index = centerIndex();
  if (scrollTarget >= 0) {
    if (index !== scrollTarget && performance.now() - scrollTargetAt < 1500) return;
    scrollTarget = -1;
  }
  markCenter(index);
  const lens = ITEMS[index];
  if (lens && lens.id !== S.lens) selectLens(lens.id, { auto: true, fromCarousel: true });
}

function buildCarousel() {
  const holder = $('carousel');
  holder.innerHTML = '';
  ITEMS.forEach((lens, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'fx-' + lens.id;
    button.className = 'fx-item' + (lens.id === 'none' ? ' none' : '');
    button.dataset.id = lens.id;
    button.tabIndex = -1;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', 'false');
    button.setAttribute('aria-label', lens.name);
    if (lens.thumb) {
      const img = document.createElement('img');
      img.src = lens.thumb;
      img.alt = '';
      img.decoding = 'async';
      img.loading = index < 12 ? 'eager' : 'lazy';
      button.appendChild(img);
    } else {
      button.append(lens.emoji);
    }
    if (lens.kind === 'filter') {
      button.classList.add('filter');
      button.style.setProperty('--fx-swatch', lens.gradient);
    }
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.hidden = true;
    badge.title = 'Downloads a model on first use';
    badge.innerHTML = '<svg aria-hidden="true"><use href="#i-save"/></svg>';
    button.appendChild(badge);
    button.addEventListener('click', () => {
      if (index === centerIndex() && lens.id === S.lens) { shutter(); return; }
      // A tap picks that effect straight away: the effects the carousel
      // slides past on the way are never selected, so they download nothing.
      if (lens.id !== S.lens) selectLens(lens.id, { auto: true, fromCarousel: true });
      scrollToIndex(index, true);
    });
    holder.appendChild(button);
  });
}

function stepEffect(direction) {
  const index = Math.max(0, Math.min(ITEMS.length - 1, centerIndex() + direction));
  scrollToIndex(index, true);
  clearTimeout(commitTimer);
  commitTimer = setTimeout(commitCarousel, reducedMotion() ? 30 : 380);
}

function bindCarousel() {
  const holder = $('carousel');
  holder.addEventListener('scroll', () => {
    markCenter(centerIndex());
    clearTimeout(commitTimer);
    commitTimer = setTimeout(commitCarousel, 170);
  }, { passive: true });
  if ('onscrollend' in holder) {
    holder.addEventListener('scrollend', () => { clearTimeout(commitTimer); commitCarousel(); });
  }
  const manual = () => { scrollTarget = -1; };
  holder.addEventListener('pointerdown', manual, { passive: true });
  holder.addEventListener('touchstart', manual, { passive: true });
  holder.addEventListener('wheel', (event) => {
    manual();
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      holder.scrollLeft += event.deltaY;
      event.preventDefault();
    }
  }, { passive: false });
  holder.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      stepEffect(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      scrollToIndex(event.key === 'Home' ? 0 : ITEMS.length - 1, true);
    }
  });
  $('fxPrev').addEventListener('click', () => stepEffect(-1));
  $('fxNext').addEventListener('click', () => stepEffect(1));

  // The shutter sits on top of the carousel: a horizontal drag that starts on
  // it scrolls the effects, a tap takes the photo.
  const shutterBtn = $('btnShutter');
  let drag = null;
  shutterBtn.addEventListener('pointerdown', (event) => {
    drag = { x: event.clientX, scroll: holder.scrollLeft, moved: false, id: event.pointerId };
    shutterBtn.classList.add('pressed');
    try { shutterBtn.setPointerCapture(event.pointerId); } catch (error) { /* ignore */ }
  });
  shutterBtn.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 8) {
      drag.moved = true;
      holder.style.scrollSnapType = 'none';
      shutterBtn.classList.remove('pressed');
    }
    if (drag.moved) holder.scrollLeft = drag.scroll - dx;
  });
  const end = () => {
    if (!drag) return;
    shutterBtn.classList.remove('pressed');
    if (drag.moved) {
      holder.style.scrollSnapType = '';
      scrollToIndex(centerIndex(), true);
      shutterBtn.dataset.dragged = '1';
      setTimeout(() => { delete shutterBtn.dataset.dragged; }, 50);
    }
    drag = null;
  };
  shutterBtn.addEventListener('pointerup', end);
  shutterBtn.addEventListener('pointercancel', end);
  shutterBtn.addEventListener('click', () => {
    if (shutterBtn.dataset.dragged) return;
    shutter();
  });
}

/* ── effect browser (effects, filters, stickers) ─────────────── */

function buildBrowserCategories() {
  const holder = $('catRow');
  holder.innerHTML = '';
  CATEGORIES.filter((category) => category.id !== 'basic').forEach((category) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cat-pill' + (category.id === S.browserCategory ? ' on' : '');
    button.dataset.category = category.id;
    button.textContent = category.emoji + ' ' + category.label;
    button.setAttribute('aria-pressed', category.id === S.browserCategory ? 'true' : 'false');
    button.addEventListener('click', () => {
      S.browserCategory = category.id;
      buildBrowserCategories();
      buildBrowserGrid();
    });
    holder.appendChild(button);
  });
}

function buildBrowserGrid() {
  const holder = $('fxGrid');
  holder.innerHTML = '';
  const list = [findLens('none'), ...LENSES.filter((lens) => lens.category === S.browserCategory)];
  list.forEach((lens) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fx-tile' + (lens.id === S.lens ? ' on' : '') + (lens.kind === 'filter' ? ' filter' : '') + (lens.id === 'none' ? ' none' : '');
    button.dataset.id = lens.id;
    button.setAttribute('aria-pressed', lens.id === S.lens ? 'true' : 'false');
    const face = document.createElement('span');
    face.className = 'fx-face';
    if (lens.kind === 'filter') face.style.setProperty('--fx-swatch', lens.gradient);
    if (lens.thumb) {
      const img = document.createElement('img');
      img.src = lens.thumb;
      img.alt = '';
      face.appendChild(img);
    } else face.textContent = lens.id === 'none' ? '' : lens.emoji;
    const name = document.createElement('span');
    name.textContent = lens.name;
    const meta = document.createElement('small');
    const bytes = models.missingBytes(packsFor(lens));
    meta.textContent = bytes > 0 ? '↓ ' + formatBytes(bytes) : (lens.fresh ? 'New' : '');
    button.append(face, name, meta);
    button.addEventListener('click', () => {
      closeSheet('browser');
      selectLens(lens.id, { auto: true });
    });
    holder.appendChild(button);
  });
}

function openBrowser(category) {
  const lens = findLens(S.lens);
  if (category) S.browserCategory = category;
  else if (lens.id !== 'none' && CATEGORIES.some((c) => c.id === lens.category)) S.browserCategory = lens.category;
  buildBrowserCategories();
  buildBrowserGrid();
  openSheet('browser');
  const pill = $('catRow').querySelector('.cat-pill.on');
  if (pill && pill.scrollIntoView) pill.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/* ── sheets and modals ───────────────────────────────────────── */

const openers = new Map();

function openSheet(id) {
  const node = $(id);
  openers.set(id, document.activeElement);
  node.hidden = false;
  const focusable = node.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])');
  if (focusable) setTimeout(() => focusable.focus({ preventScroll: true }), 30);
}

function closeSheet(id) {
  const node = $(id);
  if (!node || node.hidden) return;
  node.hidden = true;
  if (id === 'preview') closePreview(true);
  const opener = openers.get(id);
  if (opener && opener.focus) opener.focus({ preventScroll: true });
}

function topSheet() {
  return ['preview', 'shareModal', 'neuralModal', 'aboutModal', 'galleryModal', 'menuSheet', 'browser']
    .find((id) => $(id) && !$(id).hidden) || null;
}

/* ── hands tray ──────────────────────────────────────────────── */

function updateHandTray() {
  const hands = trackingOf() === 'hands';
  const lensId = findLens(S.lens).id;
  const nails = lensId === 'nails';
  const puppet = lensId === 'puppet';
  const filter = findLens(S.lens).kind === 'filter';
  $('tray').classList.toggle('on', hands || filter);
  $('filterTray').classList.toggle('on', filter);
  $('handTray').classList.toggle('on', hands);
  $('handTray').classList.toggle('nails', nails);
  $('handTray').classList.toggle('puppet', puppet);
  $('portraitTray').classList.remove('on');
  if (!hands) return;
  $('handSize').value = String(S.airSize);
  $('handSizeVal').textContent = String(S.airSize);
  $('handHint').textContent = nails ? 'Show the back of your hand'
    : puppet ? 'Pinch to talk · peace sign to switch'
      : 'Index finger draws · pinch to lift';
  const undo = $('btnAirUndo');
  if (undo) undo.disabled = air.isEmpty();
  syncHandColor();
  syncNailPresets();
  syncPuppetCast();
  updateHandStatus();
}

function updatePortraitTray() { /* status lives in the load pill and the hint */ }

/* ── selection ───────────────────────────────────────────────── */

function updateStackUI() {
  const lens = findLens(S.lens);
  const title = stackTitle(currentRecipe());
  $('stackTitle').textContent = title;
  $('stackPill').title = 'Share this effect link: ' + title;
  $('filterName').textContent = lens.kind === 'filter' ? lens.name : 'Filters';
  $('btnFilters').classList.toggle('on', lens.kind === 'filter');
  updateEffectLabel();
}

function updateModeUI() {
  const mode = modeOf();
  $('scanPanel').classList.toggle('on', mode === 'scan' && S.running);
  $('gamePanel').classList.toggle('on', mode === 'play' && S.running);
  document.body.dataset.mode = mode;
  if (mode === 'play') { ensureGame(); updateGameHud(); updateGameInputUI(); }
}

function resetTracking() {
  clearFaces();
  S.faces = 0;
  S.faceLostAt = 0;
  S.lastHands = null;
  S.lastHandedness = null;
  S.lastAirTip = null;
  if (S.airActive) air.end();
  S.airActive = false;
  S.lastDetect = 0;
  funfx.reset();
}

/**
 * Remove and release everything the previous effect left behind: colour
 * filter, CSS filter, particles, trails, 3D pose, drawings, rigs, the game,
 * the scan result, the portrait mask, sticker drags and any hint. Called on
 * every effect change, so exactly one effect is ever on screen.
 */
function teardownEffect(previous, next) {
  if (previous.kind === 'filter' && next.kind !== 'filter' && S.lookReady) lookEngine.setStyle('none', false);
  video.style.filter = 'none';
  lookCanvas.style.filter = 'none';
  fctx.clearRect(0, 0, innerWidth, innerHeight);
  hctx.clearRect(0, 0, innerWidth, innerHeight);
  reactions.clear();
  funfx.reset();
  if (props3d) props3d.reset();
  if (S.airActive) air.end();
  S.airActive = false;
  air.clear();
  S.lastAirTip = null;
  S.puppetRigs = [];
  S.puppetGestures = [];
  nailRenderer.clear();
  if (S.game) { S.game.running = false; S.game = null; }
  S.palette = null;
  $('paletteResult').innerHTML = '';
  $('btnStyleCard').disabled = true;
  portraitMask = null;
  portraitMaskW = 0;
  portraitMaskH = 0;
  S.portraitCoverage = 0;
  maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  portraitCtx.clearRect(0, 0, portraitCanvas.width, portraitCanvas.height);
  personCtx.clearRect(0, 0, personCanvas.width, personCanvas.height);
  stickerDrag.end();
  showHint('');
}

/** Apply the parts of the new effect that are not drawn per frame. */
function setupEffect(lens) {
  if (S.lookReady) {
    lookEngine.setStyle(lookOf(lens), lens.kind === 'filter');
    lookEngine.setIntensity(lens.kind === 'filter' ? S.lookIntensity : 1);
    lookEngine.setSplit(1);
  }
  updateLensFilter();
}

function selectLens(id, { auto = true, fromCarousel = false } = {}) {
  const previous = findLens(S.lens);
  const next = findLens(id);
  const previousTracking = trackingNow();
  if (previous.id !== next.id) teardownEffect(previous, next);
  S.lens = next.id;
  if (previousTracking !== trackingNow()) resetTracking();
  setupEffect(next);
  updateStackUI();
  updateHandTray();
  updateFilterTray();
  updateModeUI();
  saveSettings();
  if (!fromCarousel) scrollToIndex(indexOfLens(S.lens), true);
  else markCenter(indexOfLens(S.lens));
  const missing = currentPacks(next).filter((packId) => !packReady(packId));
  if (!missing.length && next.hint && S.running && next.id !== 'none') showHint(next.hint);
  ensureEffect({ auto });
}

function updateFilterTray() {
  const lens = findLens(S.lens);
  if (lens.kind !== 'filter') return;
  $('filterTrayName').textContent = lens.emoji + ' ' + lens.name;
  $('filterTrayNote').textContent = lens.hint || '';
  $('lookIntensity').value = String(Math.round(S.lookIntensity * 100));
  $('lookIntensityVal').textContent = Math.round(S.lookIntensity * 100) + '%';
}

function setIntensity(value, announce = false) {
  S.lookIntensity = Math.max(0, Math.min(1, Number(value) / 100));
  $('lookIntensity').value = String(Math.round(S.lookIntensity * 100));
  $('lookIntensityVal').textContent = Math.round(S.lookIntensity * 100) + '%';
  if (S.lookReady && findLens(S.lens).kind === 'filter') lookEngine.setIntensity(S.lookIntensity);
  saveSettings();
  if (announce) toast('Filter intensity ' + Math.round(S.lookIntensity * 100) + '%');
}

/* ── capture: timer, flash, preview, save and share ──────────── */

function videoTrack() {
  const stream = video.srcObject;
  return stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
}

function torchSupported() {
  const track = videoTrack();
  try { return !!(track && track.getCapabilities && track.getCapabilities().torch); } catch (error) { return false; }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Fire the flash. Returns a function that turns it off. */
async function fireFlash() {
  if (S.facing === 'environment' && torchSupported()) {
    const track = videoTrack();
    try {
      await track.applyConstraints({ advanced: [{ torch: true }] });
      await wait(320);
      return () => track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {});
    } catch (error) { /* fall through to the screen flash */ }
  }
  const node = $('flashOverlay');
  node.classList.add('on');
  await wait(260);
  return () => setTimeout(() => node.classList.remove('on'), 60);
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
  if (viewMirrored()) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, L.offX * k, L.offY * k, L.drawW * k, L.drawH * k);
  ctx.restore();
  ctx.drawImage(fx, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(handCanvas, 0, 0, canvas.width, canvas.height);
  const size = Math.round(canvas.height * 0.018);
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,.78)';
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = size * 0.6;
  ctx.fillText('MIRA', Math.round(canvas.width * 0.04), canvas.height - Math.round(size * 1.6));
  return canvas;
}

async function captureNow() {
  if (!S.running || S.capturing) return;
  S.capturing = true;
  let flashOff = null;
  try {
    if (S.flash) flashOff = await fireFlash();
    const canvas = composeCanvas(1.5);
    if (flashOff) flashOff();
    if (!canvas) { toast('Camera is not ready yet', 'warn'); return; }
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) { toast('Could not encode the photo', 'err'); return; }
    const kb = Math.round(blob.size / 1024);
    $('shotQuality').textContent = `Last shot: ${kb} KB · ${canvas.width}×${canvas.height} JPEG · camera ${VW}×${VH}`;
    openPreview({
      blob,
      url: URL.createObjectURL(blob),
      thumb: thumbnail(canvas, 720).toDataURL('image/jpeg', 0.66),
      label: stackTitle(currentRecipe()),
      t: Date.now(),
      saved: false,
      galleryId: null
    });
  } finally {
    setTimeout(() => { S.capturing = false; }, 300);
  }
}

function shutter() {
  if (!S.running) { toast('Enable the camera first', 'warn'); return; }
  if (S.capturing || $('countdown').classList.contains('on')) return;
  if (!S.timer) { captureNow(); return; }
  let count = S.timer;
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
  }, 1000);
}

function openPreview(shot) {
  if (S.shot && S.shot.url && S.shot !== shot) URL.revokeObjectURL(S.shot.url);
  S.shot = shot;
  $('previewImg').src = shot.url || shot.thumb;
  $('previewMeta').textContent = shot.label + ' · ' + formatTime(new Date(shot.t));
  $('previewDelete').hidden = !shot.galleryId;
  $('previewSave').querySelector('span').textContent = shot.galleryId ? 'Download' : 'Save';
  const canShare = !!(navigator.share);
  $('previewShare').hidden = !canShare;
  openSheet('preview');
  updateReceipt();
}

function closePreview(fromSheet = false) {
  const shot = S.shot;
  S.shot = null;
  if (shot && shot.url) setTimeout(() => URL.revokeObjectURL(shot.url), 1000);
  if (!fromSheet) closeSheet('preview');
}

async function shotBlob(shot) {
  if (shot.blob) return shot.blob;
  const response = await fetch(shot.thumb);
  return response.blob();
}

async function savePreview() {
  const shot = S.shot;
  if (!shot) return;
  const name = 'mira-' + shot.t + '.jpg';
  download(shot.url || shot.thumb, name);
  if (!shot.galleryId && !shot.saved) {
    const id = addToGallery(shot.thumb, shot.label, 'photo');
    shot.saved = true;
    if (id) shot.galleryId = id;
    $('previewDelete').hidden = !shot.galleryId;
    toast('Saved to your photos and downloaded');
  } else {
    toast('Downloaded');
  }
}

async function sharePreview() {
  const shot = S.shot;
  if (!shot) return;
  try {
    const blob = await shotBlob(shot);
    const file = new File([blob], 'mira-' + shot.t + '.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'MIRA', text: shot.label });
    } else if (navigator.share) {
      await navigator.share({ title: 'MIRA', text: shot.label + ' — made with MIRA', url: shareUrl() });
    } else {
      await savePreview();
      return;
    }
    toast('Shared');
  } catch (error) {
    if (error && error.name === 'AbortError') return;
    toast('Sharing did not work here — use Save instead', 'warn');
  }
}

function deletePreview() {
  const shot = S.shot;
  if (!shot || !shot.galleryId) return;
  saveGallery(loadGallery().filter((entry) => entry.id !== shot.galleryId));
  renderGallery();
  updateReceipt();
  closeSheet('preview');
  toast('Photo deleted');
}

function renderGallery() {
  const grid = $('galleryGrid');
  grid.innerHTML = '';
  const list = loadGallery();
  const thumb = $('galleryThumb');
  if (list.length) { thumb.src = list[0].data; thumb.hidden = false; } else { thumb.hidden = true; thumb.removeAttribute('src'); }
  if (!list.length) {
    const note = document.createElement('p');
    note.className = 'empty-note';
    note.textContent = 'No photos yet — tap the shutter, then Save.';
    grid.appendChild(note);
    return;
  }
  list.forEach((item) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'gallery-item';
    card.setAttribute('aria-label', 'Open photo: ' + (item.label || 'MIRA') + ', ' + new Date(item.t).toLocaleString());
    const img = document.createElement('img');
    img.src = item.data;
    img.alt = '';
    card.appendChild(img);
    card.addEventListener('click', () => {
      closeSheet('galleryModal');
      openPreview({ thumb: item.data, url: null, blob: null, label: item.label || 'MIRA', t: item.t, saved: true, galleryId: item.id });
    });
    grid.appendChild(card);
  });
}

function openGallery() {
  renderGallery();
  openSheet('galleryModal');
}

function addToGallery(data, label, type = 'photo') {
  const list = loadGallery();
  const id = Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  list.unshift({ id, t: Date.now(), data, label, type });
  if (!saveGallery(list)) {
    list.pop();
    if (!saveGallery(list)) {
      toast('Local photos are full — delete one first', 'warn');
      return null;
    }
  }
  renderGallery();
  updateReceipt();
  return id;
}

/* ── Snack Attack (mode) ─────────────────────────────────────── */

function setGameInput(input) {
  S.gameInput = input === 'hand' ? 'hand' : 'mouth';
  if (S.game && S.game.running) S.game.running = false;
  resetTracking();
  updateGameInputUI();
  updateGameHud();
  updateHandTray();
  saveSettings();
  ensureEffect({ auto: true });
}

function startGame() {
  if (!S.running) { toast('Enable the camera first', 'warn'); return; }
  const ready = S.gameInput === 'hand' ? S.handReady : S.modelReady;
  if (!ready) {
    ensureEffect({ auto: true });
    toast((S.gameInput === 'hand' ? 'Hand' : 'Face') + ' model is loading — tap Start again in a moment', 'warn');
    return;
  }
  ensureGame();
  S.game.start();
  updateGameHud();
  showHint(S.gameInput === 'hand' ? 'Pinch to catch the fruit' : 'Catch the fruit with your mouth');
}

/* ── portrait scenes ─────────────────────────────────────────── */

function drawPersonCutout() {
  // video ∩ mask, at half resolution, for Ghost Echo
  const w = personCanvas.width, h = personCanvas.height;
  const L = layout();
  const k = w / Math.max(1, innerWidth);
  personCtx.globalCompositeOperation = 'source-over';
  personCtx.clearRect(0, 0, w, h);
  personCtx.save();
  if (viewMirrored()) { personCtx.translate(w, 0); personCtx.scale(-1, 1); }
  personCtx.drawImage(video, L.offX * k, L.offY * k, L.drawW * k, L.drawH * k);
  personCtx.globalCompositeOperation = 'destination-in';
  personCtx.drawImage(maskCanvas, L.offX * k, L.offY * k, L.drawW * k, L.drawH * k);
  personCtx.restore();
  personCtx.globalCompositeOperation = 'source-over';
  return personCanvas;
}

function drawPortraitOverlay(ctx, now) {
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
      if (viewMirrored()) { blurCtx.translate(bw, 0); blurCtx.scale(-1, 1); }
      blurCtx.drawImage(video, L.offX * k, L.offY * k, L.drawW * k, L.drawH * k);
      blurCtx.restore();
      p.drawImage(blurCanvas, 0, 0, w, h);
    }
  } else if (mode === 'echo') {
    if (video.readyState >= 2) funfx.pushEcho(drawPersonCutout(), now);
    funfx.drawEcho(p, w, h);
  } else if (mode === 'space' || mode === 'comic') {
    funfx.drawScene(p, mode, w, h, now / 1000);
    p.save();
    p.globalAlpha = mode === 'comic' ? 0.95 : 0.5;
    p.shadowColor = mode === 'comic' ? '#ffffff' : '#7de9ff';
    p.shadowBlur = Math.max(10, w * (mode === 'comic' ? 0.02 : 0.035));
    if (viewMirrored()) { p.translate(w, 0); p.scale(-1, 1); }
    p.drawImage(maskCanvas, L.offX, L.offY, L.drawW, L.drawH);
    p.restore();
  } else {
    drawAuraBackground(p, w, h);
    p.save();
    p.globalCompositeOperation = 'lighter';
    p.globalAlpha = 0.55;
    p.shadowColor = '#3ee6ff';
    p.shadowBlur = Math.max(12, w * 0.045);
    if (viewMirrored()) { p.translate(w, 0); p.scale(-1, 1); }
    p.drawImage(maskCanvas, L.offX, L.offY, L.drawW, L.drawH);
    p.restore();
  }

  p.save();
  p.globalCompositeOperation = 'destination-out';
  if (viewMirrored()) { p.translate(w, 0); p.scale(-1, 1); }
  p.drawImage(maskCanvas, L.offX, L.offY, L.drawW, L.drawH);
  p.restore();

  ctx.drawImage(portraitCanvas, 0, 0, innerWidth, innerHeight);
}

/* ── overlay rendering ───────────────────────────────────────── */

function drawProp(ctx, lens, now) {
  if (!props3d || !props3d.ready || !S.lastLM || !S.lastMatrix) return;
  const pose = propPose(S.lastLM, layout(), S.lastMatrix, viewMirrored(), props3d.faceWidth);
  if (!pose) return;
  props3d.track(pose);
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const canvas = props3d.render(lens.params.prop, {
    w: innerWidth, h: innerHeight, dpr, mirror: viewMirrored(), time: now / 1000,
    jaw: S.lastMetrics ? S.lastMetrics.jawOpen : 0
  });
  if (canvas) ctx.drawImage(canvas, 0, 0, innerWidth, innerHeight);
}

/** Effects drawn on every tracked face (no per-face state). */
const PER_FACE_KINDS = new Set(['warp', 'overlay', 'sticker']);

function renderOverlay(now, dt) {
  fctx.clearRect(0, 0, innerWidth, innerHeight);
  hctx.clearRect(0, 0, innerWidth, innerHeight);
  const lens = findLens(S.lens);
  const handGame = isHandGame();
  const tracking = trackingNow();
  const L = layout();
  const face = tracking === 'face' && S.lastLM;
  if (face && needsSource(lens)) drawSourceToOrig();

  if (face && PER_FACE_KINDS.has(lens.kind)) {
    for (const item of S.faceList) {
      try {
        if (lens.kind === 'sticker') drawStickers(fctx, item.lm, L, new Set([lens.params.sticker]), S.offsets);
        else applyLens(fctx, orig, region, item.lm, L, lens, item.metrics, now);
      } catch (error) { /* one effect must never break the loop */ }
    }
  }
  if (lens.kind === 'fun') {
    if (face) {
      try {
        funfx.drawFace(fctx, lens.params.fun, {
          lm: S.lastLM, layout: L, metrics: S.lastMetrics, orig, dt, time: now / 1000, reduced: reducedMotion()
        });
      } catch (error) { /* keep the loop alive */ }
    } else funfx.drawParticles(fctx, dt);
  }
  if (face && lens.kind === 'prop3d') {
    try { drawProp(fctx, lens, now); } catch (error) { /* keep the loop alive */ }
  }
  if (lens.kind === 'reaction') {
    if (face) {
      const F = faceFrame(S.lastLM, L);
      const reaction = reactionOf(lens);
      const mouth = F.at(0, ((F.P(13).x - F.x) * F.vx + (F.P(13).y - F.y) * F.vy) / F.W + 0.04);
      const anchor = reaction === 'fire'
        ? { cx: mouth.x, cy: mouth.y, w: F.W * 0.35, h: F.W * 0.12 }
        : reaction === 'sparkles' ? { cx: F.x, cy: F.y, w: F.W * 1.1, h: F.W * 0.3 }
          : { cx: F.x, cy: F.y, w: F.W, h: F.H };
      reactions.update(S.lastMetrics, reaction, anchor, S.lastMetrics.pose.roll);
      if (reaction === 'rainbow') {
        const head = F.at(0, -0.35);
        reactions.drawTiltRainbow(fctx, { cx: head.x, cy: head.y, w: F.W }, F.angle, F.angle);
      }
    }
    reactions.draw(fctx);
  }

  if (tracking === 'hands') {
    if (lens.id === 'nails' && !handGame) drawNails(fctx);
    else if (lens.id === 'puppet' && !handGame) drawPuppetLens(fctx);
    else drawHandOverlay(fctx, hctx, lens.id === 'airdraw' && !handGame);
  } else if (tracking === 'portrait') {
    drawPortraitOverlay(fctx, now);
  }
  if (face && modeOf() === 'scan') drawMesh(fctx, S.lastLM);
  if (S.game && S.game.running) drawGame(fctx);
  // the sparkle burst of a caught fruit lives in the reaction system too
  if (lens.kind !== 'reaction' && S.game) reactions.draw(fctx);
}

/* ── gestures and sticker dragging ───────────────────────────── */

const stickerDrag = {
  id: null, x: 0, y: 0,
  end() {
    if (!this.id) return;
    this.id = null;
    $('touch').classList.remove('dragging');
    saveSettings();
  }
};

function bindGestures() {
  const touch = $('touch');
  new GestureLayer(touch, {
    claim: (event) => {
      const lens = findLens(S.lens);
      if (lens.kind !== 'sticker' || !S.faceList.length) return false;
      const item = S.faceList.find((f) => hitSticker(event.clientX, event.clientY, f.lm, layout(), [lens.params.sticker], S.offsets));
      if (!item) return false;
      stickerDrag.id = lens.params.sticker;
      stickerDrag.lm = item.lm;
      stickerDrag.x = event.clientX;
      stickerDrag.y = event.clientY;
      try { touch.setPointerCapture(event.pointerId); } catch (error) { /* ignore */ }
      touch.classList.add('dragging');
      return true;
    },
    swipe: (dir) => {
      if (dir === 'left' || dir === 'right') stepEffect(dir === 'left' ? 1 : -1);
      else if (dir === 'up') openBrowser();
    },
    doubleTap: () => { if (S.running) flipCamera(); },
    zoom: (value) => setZoom(value),
    zoomValue: () => S.zoom
  });
  touch.addEventListener('pointermove', (event) => {
    if (!stickerDrag.id || !S.lastLM) return;
    const F = faceFrame(S.lastLM, layout());
    if (!F) return;
    dragSticker(S.offsets, stickerDrag.id, event.clientX - stickerDrag.x, event.clientY - stickerDrag.y, F);
    stickerDrag.x = event.clientX;
    stickerDrag.y = event.clientY;
  });
  touch.addEventListener('pointerup', () => stickerDrag.end());
  touch.addEventListener('pointercancel', () => stickerDrag.end());
  touch.addEventListener('wheel', (event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    setZoom(S.zoom * (event.deltaY < 0 ? 1.06 : 0.94));
  }, { passive: false });
}

/* ── event binding ───────────────────────────────────────────── */

function bindUI() {
  $('btnStart').addEventListener('click', startAll);
  $('errRetry').addEventListener('click', () => location.reload());
  $('loadCancel').addEventListener('click', onLoadButton);

  $('btnFlip').addEventListener('click', flipCamera);
  $('btnFlash').addEventListener('click', () => {
    S.flash = !S.flash;
    syncToolRail();
    saveSettings();
    const where = S.facing === 'environment' && torchSupported() ? 'torch' : 'screen flash';
    showHint(S.flash ? 'Flash on · ' + where : 'Flash off', { ms: 1200 });
  });
  $('btnTimer').addEventListener('click', () => {
    S.timer = S.timer === 0 ? 3 : S.timer === 3 ? 10 : 0;
    syncToolRail();
    saveSettings();
    showHint(S.timer ? 'Timer ' + S.timer + ' s' : 'Timer off', { ms: 1200 });
  });
  $('btnGrid').addEventListener('click', () => {
    S.grid = !S.grid;
    syncToolRail();
    saveSettings();
  });
  $('btnMore').addEventListener('click', () => { renderPackList(); updateReceipt(); openSheet('menuSheet'); });

  $('chkMirror').addEventListener('change', (event) => {
    S.mirror = event.target.checked;
    applyMirror();
    if (props3d) props3d.reset();
    saveSettings();
  });
  document.querySelectorAll('[data-theme-set]').forEach((button) => {
    button.addEventListener('click', () => { S.theme = button.dataset.themeSet; applyTheme(); saveSettings(); });
  });

  $('handSize').addEventListener('input', (event) => {
    S.airSize = Math.max(2, Math.min(16, Number(event.target.value) || 6));
    $('handSizeVal').textContent = String(S.airSize);
    if (S.airActive) { air.end(); S.airActive = false; }
    saveSettings();
  });
  $('btnAirUndo').addEventListener('click', () => {
    S.airActive = false;
    if (air.undo()) toast('Stroke removed');
    updateHandTray();
  });
  $('btnAirClear').addEventListener('click', () => {
    S.airActive = false;
    if (air.clear()) toast('Drawing cleared');
    updateHandTray();
  });

  $('lookIntensity').addEventListener('input', (event) => setIntensity(event.target.value));
  const compare = $('btnCompare');
  compare.addEventListener('pointerdown', () => { if (S.lookReady) lookEngine.setSplit(0.5); });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    compare.addEventListener(type, () => { if (S.lookReady) lookEngine.setSplit(1); });
  }

  $('btnGallery').addEventListener('click', openGallery);
  $('btnBrowse').addEventListener('click', () => openBrowser());
  $('btnFilters').addEventListener('click', () => openBrowser('filters'));
  $('stackPill').addEventListener('click', openShare);
  $('btnShare').addEventListener('click', () => { closeSheet('menuSheet'); openShare(); });
  $('btnCopyShare').addEventListener('click', async () => {
    if (await copyText($('shareInput').value)) closeSheet('shareModal');
  });

  $('previewClose').addEventListener('click', () => closeSheet('preview'));
  $('previewSave').addEventListener('click', savePreview);
  $('previewShare').addEventListener('click', sharePreview);
  $('previewDelete').addEventListener('click', deletePreview);

  $('btnAnalyze').addEventListener('click', analyzePalette);
  $('btnStyleCard').addEventListener('click', saveStyleCard);
  $('btnNeural').addEventListener('click', () => { closeSheet('menuSheet'); openNeural(); });
  $('btnNeuralDownload').addEventListener('click', downloadNeural);
  $('btnNeuralSave').addEventListener('click', saveNeural);

  $('btnPlay').addEventListener('click', startGame);
  $('inputMouth').addEventListener('click', () => setGameInput('mouth'));
  $('inputHand').addEventListener('click', () => setGameInput('hand'));

  $('btnAbout').addEventListener('click', () => { closeSheet('menuSheet'); updateReceipt(); openSheet('aboutModal'); });
  $('btnClearModels').addEventListener('click', async () => {
    await models.clear();
    refreshBadges();
    updateEffectLabel();
    toast('Downloaded models removed from this device');
  });
  $('btnWipe').addEventListener('click', async () => {
    if (!S.wiping) {
      S.wiping = true;
      $('btnWipe').textContent = 'Tap again to wipe';
      setTimeout(() => { S.wiping = false; $('btnWipe').textContent = 'Wipe local data'; }, 4000);
      return;
    }
    try {
      Object.keys(localStorage).filter((key) => key.startsWith('pf.mira.')).forEach((key) => localStorage.removeItem(key));
    } catch (error) { /* private mode: nothing to wipe */ }
    await models.clear();
    location.reload();
  });

  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => closeSheet(button.dataset.close));
  });
  document.querySelectorAll('.sheet, .modal').forEach((node) => {
    node.addEventListener('click', (event) => { if (event.target === node) closeSheet(node.id); });
  });

  addEventListener('resize', resize);
  addEventListener('keydown', (event) => {
    const target = event.target;
    if (target && /input|textarea|select/i.test(target.tagName)) return;
    const sheet = topSheet();
    if (event.key === 'Escape') { if (sheet) closeSheet(sheet); return; }
    if (sheet || $('start').classList.contains('on')) return;
    if (event.key === 'ArrowLeft') stepEffect(-1);
    else if (event.key === 'ArrowRight') stepEffect(1);
    else if (event.key === ' ' || event.key === 'Enter') {
      if (target && target.tagName === 'BUTTON' && target.id !== 'btnShutter') return;
      if (target && target.id === 'btnShutter') return;
      event.preventDefault();
      shutter();
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveSettings(); });
  models.onChange(() => { refreshBadges(); });
  bindCarousel();
  bindGestures();
}

/* ── boot / loop ─────────────────────────────────────────────── */

async function startAll() {
  $('btnStart').disabled = true;
  $('btnStart').textContent = 'Starting camera…';
  const cameraOk = await startCamera();
  $('btnStart').disabled = false;
  $('btnStart').textContent = 'Enable camera';
  if (!cameraOk) return;
  $('start').classList.remove('on');
  initLookEngine();
  $('shotQuality').textContent = `Last shot: — · camera ${VW}×${VH}`;
  resize();
  S.running = true;
  S.fpsAt = performance.now();
  S.lastFrame = 0;
  const stats = S.stats || (S.stats = loadStats());
  stats.sessions += 1;
  saveStats(stats);
  updateReceipt();
  updateModeUI();
  updateHandTray();
  // A restored or shared effect never downloads on its own: if its models
  // are not on this device yet, the pill asks first.
  ensureEffect({ auto: false });
  if (findLens(S.lens).id === 'none') showHint('Swipe to change effect · one effect at a time', { ms: 2600 });
  requestAnimationFrame(loop);
}

function loop(now) {
  requestAnimationFrame(loop);
  if (!S.running) return;
  const dt = S.lastFrame ? Math.min(0.1, (now - S.lastFrame) / 1000) : 0;
  S.lastFrame = now;

  if (S.lookReady) lookEngine.render(video);

  const lens = findLens(S.lens);
  const handGame = isHandGame();
  const tracking = trackingNow();
  if (tracking === 'hands') {
    if (S.handReady && videoFrameReady() && now - S.lastDetect >= 1000 / 30) {
      S.lastDetect = now;
      try {
        ingestHands(handLandmarker.detectForVideo(video, now));
      } catch (error) { /* skip this frame */ }
    }
    if (lens.id === 'airdraw' && !handGame) updateAirDraw();
  } else if (tracking === 'portrait') {
    segmentPortrait(now);
  } else if (tracking === 'face') {
    if (S.modelReady && videoFrameReady() && now - S.lastDetect >= 1000 / 30) {
      S.lastDetect = now;
      try {
        ingest(faceLandmarker.detectForVideo(video, now), now);
      } catch (error) { /* skip this frame */ }
    }
  } else if (S.lastLM) {
    resetTracking();
  }

  if (S.game && S.game.running) {
    if (S.gameInput === 'hand') {
      if (S.lastHands && S.lastHands.length) {
        const hand = primaryHand(S.lastHands).hand;
        const tip = handPoint(hand, 8, viewMirrored());
        const events = S.game.update(dt, tip, isPinching(hand) ? 1 : 0);
        if (events.length) handleGameEvents(events);
      }
    } else if (S.lastLM && S.lastMetrics) {
      const mouth = SnackAttack.mouthFromLandmarks(S.lastLM, viewMirrored());
      const events = S.game.update(dt, mouth, S.lastMetrics.jawOpen);
      if (events.length) handleGameEvents(events);
    }
  }

  renderOverlay(now, dt);

  S.frames += 1;
  if (now - S.fpsAt >= 1000) {
    S.fps = Math.round((S.frames * 1000) / (now - S.fpsAt));
    S.frames = 0;
    S.fpsAt = now;
    $('statusFps').textContent = S.fps + ' fps';
  }
  if (now - S.lastUI > 120) {
    S.lastUI = now;
    document.body.dataset.tracking = tracking;
    document.body.dataset.faces = String(tracking === 'face' ? S.faces : 0);
    if (modeOf() === 'scan') updateScanHud();
    if (tracking === 'hands') updateHandStatus();
    if (modeOf() === 'play') updateGameHud();
  }
}

/* ── init ────────────────────────────────────────────────────── */

readSettings();
applyTheme();
applyMirror();
updateLensFilter();
buildCarousel();
resize();
buildHandColors();
buildNailPresets();
buildPuppetCast();
nailDesign.applyPreset(S.nailPreset);
buildNeuralStyles();
setIntensity(Math.round(S.lookIntensity * 100));
syncToolRail();
updateReceipt();
updateHandTray();
updateGameInputUI();
bindUI();
updateStackUI();
renderGallery();
scrollToIndex(indexOfLens(S.lens), false);
models.probe().then(() => { refreshBadges(); updateEffectLabel(); });

/* ── test hooks (only with ?debug=1 or window.__MIRA_TEST__) ─────── */

if (TEST_HOOKS) {
  const painted = (canvas) => {
    try {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let n = 0;
      for (let i = 3; i < data.length; i += 16) if (data[i] > 8) n += 1;
      return n;
    } catch (error) { return -1; }
  };
  window.__mira = {
    /** Everything an effect could leave behind, in one snapshot. */
    state() {
      const lens = findLens(S.lens);
      return {
        effect: lens.id,
        kind: lens.kind,
        tracking: trackingNow(),
        look: S.lookReady ? lookEngine.style : 'none',
        lookFading: !!(S.lookReady && lookEngine.previous),
        lookIntensity: S.lookReady ? lookEngine.intensity : 1,
        videoFilter: video.style.filter || 'none',
        lookCanvasFilter: lookCanvas.style.filter || 'none',
        funParticles: funfx.particles.length,
        flakes: funfx.flakes.length,
        echoFrames: funfx.echo.length,
        bubble: funfx.bubble,
        reactionParticles: reactions.particles.length,
        propPose: !!(props3d && props3d.pose),
        airStrokes: air.strokes.length + (air.current ? 1 : 0),
        puppetRigs: S.puppetRigs.length,
        game: !!S.game,
        gameRunning: !!(S.game && S.game.running),
        palette: !!S.palette,
        paletteHtml: $('paletteResult').innerHTML.length,
        portraitMask: !!portraitMask,
        trays: {
          tray: $('tray').classList.contains('on'),
          hand: $('handTray').classList.contains('on'),
          filter: $('filterTray').classList.contains('on'),
          scan: $('scanPanel').classList.contains('on'),
          game: $('gamePanel').classList.contains('on')
        },
        faces: S.faces,
        faceList: S.faceList.length,
        stickerDragging: !!stickerDrag.id
      };
    },
    painted() { return { fx: painted(fx), hand: painted(handCanvas) }; },
    layout,
    mirrored: viewMirrored,
    /** Screen points of the primary face (filtered landmarks). */
    face() {
      if (!S.lastLM) return null;
      const F = faceFrame(S.lastLM, layout());
      const pick = [1, 10, 33, 152, 168, 234, 263, 454];
      return {
        frame: { x: F.x, y: F.y, angle: F.angle, W: F.W, H: F.H },
        points: Object.fromEntries(pick.map((i) => [i, F.P(i)])),
        pose: S.lastMetrics && S.lastMetrics.pose,
        matrix: S.lastMatrix ? Array.from(S.lastMatrix) : null,
        faces: S.faceList.map((f) => { const G = faceFrame(f.lm, layout()); return { x: G.x, y: G.y, W: G.W, angle: G.angle, primary: f.primary }; })
      };
    },
    /** Force expression values (smile, jawOpen, brow, earL, earR, blink…) to exercise reactive effects. */
    setMetrics(values) { S.metricsOverride = values || null; },
    select(id) { selectLens(id, { auto: true }); },
    loading() { return !!S.load; }
  };
}
