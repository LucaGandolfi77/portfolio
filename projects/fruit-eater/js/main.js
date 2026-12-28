/*
 * Fruit Eater — FaceMesh Arcade (Liquid Glass edition)
 * Local MediaPipe FaceLandmarker + custom 2D fruit emojis (alpha 0.90) + Three.js 3D fruits.
 */

import * as THREE from '../../../games/_vendor/three.module.js';
import { GLTFLoader } from '../../../games/_vendor/three-addons/GLTFLoader.js';
import { FilesetResolver, FaceLandmarker } from '../../_vision/mediapipe/vision_bundle.js';
import { FRUIT_TYPES, TWO_D_ALPHA, loadFruitSprites } from './fruit-sprites.js';
import { drawEmoji2D } from './emoji2d.js';

const WASM_ROOT = new URL('../../_vision/mediapipe/wasm', import.meta.url).href;
const MODEL_URL = new URL('../../_vision/models/face_landmarker.task', import.meta.url).href;
const GLB_URL = new URL('../models/fruits.glb', import.meta.url).href;

const BEST_KEY = 'pf.fruit-eater.best';
const LEGACY_BEST_KEY = 'fruit_eater_best';
const CAMERA_Z = 10;
const CAMERA_FOV = 45;
const MOUTH_RADIUS = 62;
const DETECT_INTERVAL_MS = 34;
const FACE_LOST_MS = 900;

const $ = (id) => document.getElementById(id);
const els = {
  game: $('game'),
  video: $('input_video'),
  outputCanvas: $('output_canvas'),
  threeCanvas: $('three_canvas'),
  scorePill: $('score-pill'),
  scoreBoard: $('score-board'),
  bestBoard: $('best-board'),
  faceState: $('face-state'),
  faceStatus: $('face-status'),
  restartBtn: $('restart-btn'),
  cameraBtn: $('camera-btn'),
  modeBtn: $('mode-btn'),
  modeLabel: $('mode-label'),
  loading: $('loading'),
  loadingSpinner: $('loading-spinner'),
  loadingTitle: $('loading-title'),
  loadingDetail: $('loading-detail'),
  retryBtn: $('retry-btn')
};

const canvasCtx = els.outputCanvas.getContext('2d');

/* ── State ─────────────────────────────────────────────────────────────── */

function loadBestScore() {
  try {
    const current = Number(localStorage.getItem(BEST_KEY) || 0) || 0;
    const legacy = Number(localStorage.getItem(LEGACY_BEST_KEY) || 0) || 0;
    const best = Math.max(current, legacy);
    if (best > current) localStorage.setItem(BEST_KEY, String(best));
    return best;
  } catch {
    return 0;
  }
}

function saveBestScore(value) {
  try { localStorage.setItem(BEST_KEY, String(value)); } catch { /* ignore */ }
}

const state = {
  bestScore: loadBestScore(),
  isFrontCamera: true,
  is3DMode: true,
  modelsReady: false,
  spritesReady: false,
  threeInitialized: false,
  loopRunning: false,
  switching: false,
  booting: false,
  lastDetectAt: 0,
  stream: null,
  faceTracked: false,
  faceLostAt: 0,
  lastFaceStatus: ''
};

let faceLandmarker = null;
let sprites = new Map();
let renderer = null;
let scene = null;
let threeCamera = null;
const fruitTemplates = new Map();

let score = 0;
let fruits = [];
let popups = [];

els.bestBoard.textContent = String(state.bestScore);

/* ── Loading / error card ──────────────────────────────────────────────── */

function showLoading(title, detail, { error = false, retry = false } = {}) {
  els.loading.hidden = false;
  els.loading.classList.toggle('is-error', error);
  els.loadingSpinner.hidden = error;
  els.retryBtn.hidden = !retry;
  els.loadingTitle.textContent = title;
  els.loadingDetail.textContent = detail;
}

function hideLoading() {
  if (!els.loading.hidden && !els.loading.classList.contains('is-error')) els.loading.hidden = true;
}

function describeCameraError(error) {
  const name = (error && error.code) || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera access is needed to catch fruit. Allow the camera in your browser and try again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No usable camera was found on this device.';
  }
  if (name === 'NotReadableError') {
    return 'The camera is busy in another app. Close it and try again.';
  }
  return 'The camera could not start. Check browser permissions and try again.';
}

function showError(title, detail) {
  showLoading(title, detail, { error: true, retry: true });
}

/* ── 3D fruits (Three.js) ──────────────────────────────────────────────── */

function initThree() {
  if (state.threeInitialized) return;
  state.threeInitialized = true;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: els.threeCanvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    scene = new THREE.Scene();
    threeCamera = new THREE.PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.1, 50);
    threeCamera.position.set(0, 0, CAMERA_Z);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334466, 1.35);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.65);
    keyLight.position.set(4, 6, 8);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x8fe9ff, 0.9);
    rimLight.position.set(-5, -3, 4);
    scene.add(rimLight);

    const loader = new GLTFLoader();
    loader.load(
      GLB_URL,
      (gltf) => {
        for (const def of FRUIT_TYPES) {
          const node = gltf.scene.getObjectByName(def.name);
          if (node) fruitTemplates.set(def.name, node);
        }
        state.modelsReady = fruitTemplates.size > 0;
        for (const fruit of fruits) {
          if (!fruit.mesh) fruit.attachMesh();
        }
        if (!state.modelsReady) state.is3DMode = false;
        syncModeUI();
      },
      undefined,
      (err) => {
        console.warn('3D fruits.glb failed, staying in 2D emoji mode:', err);
        state.modelsReady = false;
        state.is3DMode = false;
        syncModeUI();
      }
    );
  } catch (err) {
    console.warn('WebGL unavailable, using 2D emoji mode:', err);
    state.modelsReady = false;
    state.is3DMode = false;
    syncModeUI();
  }
}

function syncThreeViewport(width, height) {
  if (!renderer || !threeCamera || !width || !height) return;
  if (els.threeCanvas.width !== width || els.threeCanvas.height !== height) {
    renderer.setSize(width, height, false);
    threeCamera.aspect = width / height;
    threeCamera.updateProjectionMatrix();
  }
}

function syncModeUI() {
  const threeActive = state.is3DMode && state.modelsReady;
  els.game.dataset.mode = threeActive ? '3d' : '2d';
  els.modeBtn.disabled = !state.modelsReady;
  els.modeBtn.classList.toggle('active-3d', threeActive);
  els.modeBtn.setAttribute('aria-pressed', String(threeActive));
  els.modeLabel.textContent = threeActive ? '3D' : '2D';
  els.modeBtn.title = state.modelsReady
    ? (threeActive ? 'Switch to 2D emojis' : 'Switch to 3D fruits')
    : '3D fruits unavailable — using 2D emojis';
  els.threeCanvas.style.display = threeActive ? 'block' : 'none';
  for (const fruit of fruits) {
    if (fruit.mesh) fruit.mesh.visible = threeActive;
  }
  if (renderer && !threeActive) {
    try { renderer.clear(); } catch { /* ignore */ }
  }
}

/* ── Fruits ────────────────────────────────────────────────────────────── */

class Fruit {
  constructor(width) {
    const def = FRUIT_TYPES[Math.floor(Math.random() * FRUIT_TYPES.length)];
    this.type = def.name;
    this.x = Math.random() * Math.max(60, width - 60) + 30;
    this.y = -58;
    this.size = 68 + Math.random() * 8;
    this.speed = Math.random() * 4 + 3;
    this.eaten = false;
    this.points = 10;
    this.zOffset = (Math.random() - 0.5) * 0.5;
    this.rotX = Math.random() * Math.PI * 2;
    this.rotY = Math.random() * Math.PI * 2;
    this.rotZ = Math.random() * Math.PI * 2;
    this.spinX = (Math.random() - 0.5) * 0.06;
    this.spinY = (Math.random() - 0.5) * 0.08 + 0.02;
    this.spinZ = (Math.random() - 0.5) * 0.04;
    this.swayPhase = Math.random() * Math.PI * 2;
    this.mesh = null;
    this.attachMesh();
  }

  attachMesh() {
    if (!scene || !state.modelsReady) return;
    const template = fruitTemplates.get(this.type);
    if (!template) return;
    this.mesh = template.clone(true);
    this.mesh.visible = state.is3DMode && state.modelsReady;
    scene.add(this.mesh);
  }

  disposeMesh() {
    if (this.mesh && scene) {
      scene.remove(this.mesh);
      this.mesh = null;
    }
  }

  update(width, height) {
    this.y += this.speed;
    this.rotX += this.spinX;
    this.rotY += this.spinY;
    this.rotZ += this.spinZ;

    if (this.mesh && state.is3DMode && state.modelsReady && width > 0 && height > 0) {
      const visibleH = 2 * Math.tan((CAMERA_FOV * Math.PI) / 360) * CAMERA_Z;
      const visibleW = visibleH * (width / height);
      const worldX = (this.x / width - 0.5) * visibleW;
      const worldY = -(this.y / height - 0.5) * visibleH;
      const scale = visibleH * (74 / height);
      this.mesh.position.set(worldX, worldY, this.zOffset);
      this.mesh.rotation.set(this.rotX, this.rotY, this.rotZ);
      this.mesh.scale.setScalar(scale);
    }
  }

  draw2D(ctx, now) {
    const sprite = sprites.get(this.type);
    if (!sprite) return;
    const sway = Math.sin(this.swayPhase + now * 0.0024) * 0.1;
    // drawEmoji2D enforces globalAlpha = 0.90 (10% transparency, never more).
    drawEmoji2D(ctx, sprite, this.x, this.y, this.size, sway);
  }
}

function spawnFruit(width) {
  if (!width) return;
  fruits.push(new Fruit(width));
}

function restartGame() {
  score = 0;
  for (const fruit of fruits) fruit.disposeMesh();
  fruits = [];
  popups = [];
  els.scoreBoard.textContent = '0';
  els.scoreBoard.classList.remove('bump');
}

/* ── Face helpers ──────────────────────────────────────────────────────── */

function setFaceStatus(tracking) {
  const key = tracking ? 'tracking' : 'searching';
  if (state.lastFaceStatus === key) return;
  state.lastFaceStatus = key;
  els.faceState.dataset.state = key;
  els.faceStatus.textContent = tracking ? 'Face detected' : 'Show your face';
}

function drawConnections(ctx, landmarks, connections, width, height, color, lineWidth) {
  if (!connections || !connections.length) return;
  ctx.save();
  ctx.beginPath();
  for (const pair of connections) {
    const start = Array.isArray(pair) ? pair[0] : pair.start;
    const end = Array.isArray(pair) ? pair[1] : pair.end;
    const a = landmarks[start];
    const b = landmarks[end];
    if (!a || !b) continue;
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawMouthTarget(ctx, x, y, now) {
  const pulse = 1 + Math.sin(now * 0.005) * 0.08;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 13 * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 194, 122, .95)';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(255, 194, 122, .8)';
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 4.4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.restore();
}

/* ── Score ─────────────────────────────────────────────────────────────── */

function registerCatch(fruit, width) {
  fruit.eaten = true;
  score += fruit.points;
  els.scoreBoard.textContent = String(score);
  els.scoreBoard.classList.remove('bump');
  // Restart the bump animation.
  void els.scoreBoard.offsetWidth;
  els.scoreBoard.classList.add('bump');
  if (score > state.bestScore) {
    state.bestScore = score;
    els.bestBoard.textContent = String(state.bestScore);
    saveBestScore(state.bestScore);
  }
  popups.push({
    x: Math.max(30, Math.min(width - 30, fruit.x)),
    y: fruit.y - 22,
    text: `+${fruit.points}`,
    alpha: 1,
    vy: 2.2,
    fadeRate: 0.018
  });
}

/* ── Camera + FaceLandmarker ───────────────────────────────────────────── */

async function createFaceLandmarker() {
  const fileset = await FilesetResolver.forVisionTasks(WASM_ROOT);
  const options = {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numFaces: 1,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  };
  try {
    return await FaceLandmarker.createFromOptions(fileset, options);
  } catch {
    return await FaceLandmarker.createFromOptions(fileset, {
      ...options,
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' }
    });
  }
}

function stopCamera() {
  if (state.stream) {
    for (const track of state.stream.getTracks()) track.stop();
    state.stream = null;
  }
}

async function startCamera() {
  stopCamera();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw Object.assign(new Error('camera-unsupported'), { code: 'camera-unsupported' });
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: state.isFrontCamera ? 'user' : 'environment',
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    });
  } catch (error) {
    throw Object.assign(new Error(error && error.message ? error.message : 'camera-failed'), {
      code: error && error.name ? error.name : 'camera-failed'
    });
  }
  state.stream = stream;
  els.video.srcObject = stream;
  await new Promise((resolve) => {
    if (els.video.readyState >= 1) resolve();
    else els.video.addEventListener('loadedmetadata', resolve, { once: true });
  });
  try { await els.video.play(); } catch { /* autoplay is muted; ignore */ }
  const mirror = state.isFrontCamera;
  els.video.classList.toggle('mirrored', mirror);
  els.outputCanvas.classList.toggle('mirrored', mirror);
  els.threeCanvas.classList.toggle('mirrored', mirror);
  state.lastDetectAt = 0;
  state.faceTracked = false;
  state.faceLostAt = 0;
  state.lastFaceStatus = '';
  setFaceStatus(false);
  if (!state.loopRunning) {
    state.loopRunning = true;
    requestAnimationFrame(renderLoop);
  }
}

async function switchCamera() {
  if (state.switching || state.booting) return;
  state.switching = true;
  els.cameraBtn.disabled = true;
  showLoading('Switching camera…', 'Looking for the other side.');
  const previous = state.isFrontCamera;
  state.isFrontCamera = !state.isFrontCamera;
  try {
    await startCamera();
  } catch (error) {
    state.isFrontCamera = previous;
    showError('Camera not available', describeCameraError(error));
  } finally {
    state.switching = false;
    els.cameraBtn.disabled = false;
  }
}

function toggleMode() {
  if (!state.modelsReady) return;
  state.is3DMode = !state.is3DMode;
  syncModeUI();
}

/* ── Main loop ─────────────────────────────────────────────────────────── */

function renderLoop(now) {
  if (!state.loopRunning) return;
  requestAnimationFrame(renderLoop);

  const video = els.video;
  if (!faceLandmarker || video.readyState < 2 || !video.videoWidth) return;
  if (now - state.lastDetectAt < DETECT_INTERVAL_MS) return;
  state.lastDetectAt = now;

  let result;
  try {
    result = faceLandmarker.detectForVideo(video, now);
  } catch {
    return;
  }
  renderFrame(result && result.faceLandmarks ? result.faceLandmarks[0] || null : null, now);
}

function renderFrame(landmarks, now) {
  const w = els.video.videoWidth;
  const h = els.video.videoHeight;
  if (!w || !h) return;

  if (els.outputCanvas.width !== w || els.outputCanvas.height !== h) {
    els.outputCanvas.width = w;
    els.outputCanvas.height = h;
  }
  syncThreeViewport(w, h);

  // First successful camera frame: dismiss loading card (unless an error is shown).
  if (!els.loading.hidden && !els.loading.classList.contains('is-error')) hideLoading();

  const ctx = canvasCtx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(els.video, 0, 0, w, h);

  /* Face feedback */
  let mouthCenter = null;
  if (landmarks) {
    state.faceTracked = true;
    state.faceLostAt = 0;
    setFaceStatus(true);

    drawConnections(ctx, landmarks, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, w, h, 'rgba(255, 255, 255, .34)', 1.6);
    drawConnections(ctx, landmarks, FaceLandmarker.FACE_LANDMARKS_LIPS, w, h, 'rgba(143, 233, 255, .92)', 2.2);

    const upperLip = landmarks[13];
    const lowerLip = landmarks[14];
    if (upperLip && lowerLip) {
      const x = ((upperLip.x + lowerLip.x) / 2) * w;
      const y = ((upperLip.y + lowerLip.y) / 2) * h;
      mouthCenter = { x, y };
      drawMouthTarget(ctx, x, y, now);
    }
  } else {
    if (state.faceTracked && !state.faceLostAt) state.faceLostAt = now;
    if (state.faceTracked && now - state.faceLostAt > FACE_LOST_MS) {
      state.faceTracked = false;
      setFaceStatus(false);
    }
  }

  /* Spawn + update fruits */
  if (Math.random() < 0.03) spawnFruit(w);
  const threeActive = state.is3DMode && state.modelsReady;

  for (let i = fruits.length - 1; i >= 0; i--) {
    const fruit = fruits[i];
    fruit.update(w, h);

    if (!(threeActive && fruit.mesh)) fruit.draw2D(ctx, now);

    if (mouthCenter && !fruit.eaten) {
      const distance = Math.hypot(fruit.x - mouthCenter.x, fruit.y - mouthCenter.y);
      if (distance < MOUTH_RADIUS) registerCatch(fruit, w);
    }

    if (fruit.y > h + 64 || fruit.eaten) {
      fruit.disposeMesh();
      fruits.splice(i, 1);
    }
  }

  /* Three.js 3D overlay */
  if (renderer && scene && threeCamera && threeActive) {
    renderer.render(scene, threeCamera);
  } else if (renderer) {
    renderer.clear();
  }

  /* Score popups (counter-mirrored on the front camera so text stays readable) */
  const mirrored = state.isFrontCamera;
  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.y -= pop.vy;
    pop.alpha -= pop.fadeRate;
    if (pop.alpha <= 0) {
      popups.splice(i, 1);
      continue;
    }
    ctx.save();
    if (mirrored) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.globalAlpha = Math.max(0, pop.alpha);
    ctx.font = '750 44px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8ff3d2';
    ctx.shadowColor = 'rgba(0, 0, 0, .7)';
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 10;
    ctx.fillText(pop.text, mirrored ? w - pop.x : pop.x, pop.y);
    ctx.restore();
  }
}

/* ── Boot ──────────────────────────────────────────────────────────────── */

async function boot() {
  if (state.booting) return;
  state.booting = true;
  showLoading('Starting Fruit Eater…', 'Waking up FaceMesh and the fruit sprites.');
  try {
    if (!state.spritesReady) {
      showLoading('Loading 2D fruit emojis…', 'Painting ten tiny fruit sprites.');
      sprites = await loadFruitSprites(160);
      state.spritesReady = true;
    }
    if (!faceLandmarker) {
      showLoading('Loading FaceMesh…', 'Local face tracking model. Frames never leave this device.');
      faceLandmarker = await createFaceLandmarker();
    }
    // Start 3D fruit loading in parallel; the game works in 2D if it fails.
    initThree();
    showLoading('Starting camera…', 'Allow camera access to catch the falling fruit.');
    await startCamera();
    syncModeUI();
  } catch (error) {
    console.warn('Fruit Eater failed to start:', error);
    if (!state.spritesReady || !faceLandmarker) {
      showError('Could not load Fruit Eater', 'FaceMesh or the fruit sprites could not be loaded. Tap Try again to retry.');
    } else {
      showError('Camera not available', describeCameraError(error));
    }
  } finally {
    state.booting = false;
  }
}

/* ── Events + debug hook ───────────────────────────────────────────────── */

els.restartBtn.addEventListener('click', restartGame);
els.cameraBtn.addEventListener('click', switchCamera);
els.modeBtn.addEventListener('click', toggleMode);
els.retryBtn.addEventListener('click', () => {
  els.retryBtn.hidden = true;
  if (faceLandmarker && state.spritesReady) {
    showLoading('Starting camera…', 'Allow camera access to catch the falling fruit.');
    startCamera().catch((error) => showError('Camera not available', describeCameraError(error)));
  } else {
    boot();
  }
});

window.addEventListener('pagehide', () => {
  state.loopRunning = false;
  stopCamera();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}

window.__fruitEater = {
  getState: () => ({
    mode: state.is3DMode && state.modelsReady ? '3d' : '2d',
    is3DMode: state.is3DMode,
    modelsReady: state.modelsReady,
    spritesReady: state.spritesReady,
    sprites: sprites.size,
    twoDAlpha: TWO_D_ALPHA,
    score,
    best: state.bestScore,
    frontCamera: state.isFrontCamera,
    faceTracked: state.faceTracked,
    loadingHidden: els.loading.hidden,
    loadingError: els.loading.classList.contains('is-error'),
    fruitCount: fruits.length
  })
};

syncModeUI();
boot();
