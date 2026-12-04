import { AuraRenderer } from './renderer.js';
import { createSegmenter } from './segmenter.js';
import { maskToAlpha, auraColors, PALETTE_IDS } from './mask.js';
import { STRINGS, pickLang } from './i18n.js';

const KEY = 'aura-camera.v1';
const $ = (id) => document.getElementById(id);
const video = $('video');
const canvas = $('stage');
const text = STRINGS[pickLang(navigator.language)];

const settings = { facing: 'environment', palette: 'lagoon', dots: true, intensity: 1 };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* valori di default */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* modalità privata */ } };

let renderer = null;
let segmenter = null;
let stream = null;
let mirror = false;
let alpha = new Uint8Array(0);
let lastFrame = -1;
let lastSeen = 0;
let wantShot = false;
let running = false;
let busy = false;

document.documentElement.lang = pickLang(navigator.language);
for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = text[el.dataset.i18n];
$('glow').setAttribute('aria-label', text.glow);

function refreshControls() {
  $('btnColor').textContent = `${text.color}: ${text[settings.palette] || text.lagoon}`;
  $('btnDots').setAttribute('aria-pressed', String(settings.dots));
  $('glow').value = settings.intensity;
}

function status(message) {
  $('status').textContent = message || '';
  $('status').hidden = !message;
}

function resize() {
  // Al massimo ~1,2 Mpx: oltre non si nota e il telefono scalda.
  const w = window.innerWidth;
  const h = window.innerHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.2e6 / (w * h)));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
}

function stopCamera() {
  for (const track of stream?.getTracks() || []) track.stop();
  stream = null;
  video.srcObject = null;
}

async function openCamera() {
  stopCamera();
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: settings.facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
    audio: false
  });
  const facing = stream.getVideoTracks()[0].getSettings().facingMode;
  // Le webcam dei computer non dichiarano il verso: si specchiano come un selfie.
  mirror = facing !== 'environment';
  video.srcObject = stream;
  await video.play();
  alpha.fill(0);
  lastFrame = -1;
}

async function start() {
  if (busy) return;
  busy = true;
  $('btnStart').disabled = true;
  $('error').textContent = '';
  let step = 'errGL';
  try {
    renderer ||= new AuraRenderer(canvas);
    step = 'errCamera';
    await openCamera();
    step = 'errModel';
    status(text.loading);
    segmenter ||= await createSegmenter();
    status('');
    $('welcome').hidden = true;
    $('controls').hidden = false;
    lastSeen = performance.now();
    running = true;
  } catch (error) {
    console.warn(error);
    stopCamera();
    status('');
    $('error').textContent = text[error?.name === 'NotAllowedError' ? 'errDenied' : step];
    $('welcome').hidden = false;
    $('controls').hidden = true;
  } finally {
    busy = false;
    $('btnStart').disabled = false;
  }
}

function segment(now) {
  if (video.readyState < 2 || video.currentTime === lastFrame) return;
  lastFrame = video.currentTime;
  segmenter.segmentForVideo(video, now, (result) => {
    const masks = result.confidenceMasks;
    if (!masks?.length) return;
    const mask = masks[masks.length - 1];
    const size = mask.width * mask.height;
    if (alpha.length !== size) alpha = new Uint8Array(size);
    const coverage = maskToAlpha(mask.getAsFloat32Array(), alpha);
    if (coverage > 0.01) lastSeen = now;
    renderer.upload(video, video.videoWidth, video.videoHeight, alpha, mask.width, mask.height);
    for (const m of masks) m.close();
  });
}

function snapshot() {
  canvas.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], `aura-${Date.now()}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), { href: url, download: file.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/jpeg', 0.92);
}

function loop(now) {
  requestAnimationFrame(loop);
  if (!renderer) return;
  if (running && !busy) {
    try { segment(now); }
    catch (error) { console.warn(error); }
    status(now - lastSeen > 2500 ? text.nobody : '');
  }
  const seconds = now / 1000;
  renderer.draw({ seconds, colors: auraColors(settings.palette, seconds), intensity: settings.intensity, mirror, dots: settings.dots });
  // Subito dopo il disegno, prima che il browser svuoti il buffer WebGL.
  if (wantShot) { wantShot = false; snapshot(); }
}

$('btnStart').addEventListener('click', start);
$('btnFlip').addEventListener('click', () => {
  if (busy) return;
  settings.facing = settings.facing === 'user' ? 'environment' : 'user';
  save();
  running = false;
  start();
});
$('btnColor').addEventListener('click', () => {
  settings.palette = PALETTE_IDS[(PALETTE_IDS.indexOf(settings.palette) + 1) % PALETTE_IDS.length];
  save();
  refreshControls();
});
$('btnDots').addEventListener('click', () => { settings.dots = !settings.dots; save(); refreshControls(); });
$('glow').addEventListener('input', (event) => { settings.intensity = Number(event.target.value); save(); });
$('btnShot').addEventListener('click', () => { wantShot = true; });

// In background la camera va spenta; al ritorno si riaccende.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) { running = false; stopCamera(); }
  else if (!document.hidden && !$('controls').hidden && !stream) start();
});
canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); location.reload(); });
window.addEventListener('resize', resize);

resize();
refreshControls();
try { renderer = new AuraRenderer(canvas); }
catch (error) { console.warn(error); $('error').textContent = text.errGL; }
requestAnimationFrame(loop);
