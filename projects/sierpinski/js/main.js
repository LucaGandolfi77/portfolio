/* Fractal Observatory — bootstrap, demand-driven scheduler, camera input and export */
import { FORMS, PALETTES, PRESETS } from './config.js';
import { detect, initLang, setLang, getLang, t } from './i18n.js';
import { profile, save, setSettings, toggleFavorite, addCustom, resetAll } from './storage.js';
import { build, newChaos, chaosBatch } from './fractal.js';
import { Camera } from './camera.js';
import { Renderer } from './render.js';
import { ui } from './ui.js';

const $ = id => document.getElementById(id);
const cv = $('cv');
const renderer = new Renderer(cv);
const camera = new Camera();

let settings = profile.settings;
let form = FORMS.find(f => f.id === profile.lastForm) || FORMS[0];
let params = { ...form.defaults, ...(profile.params[form.id] || {}) };
let seed = 12345;

function readUrlState() {
  try {
    const u = new URL(location.href);
    const f = u.searchParams.get('f');
    if (f && FORMS.some(x => x.id === f)) {
      form = FORMS.find(x => x.id === f);
      params = { ...form.defaults, ...(profile.params[form.id] || {}) };
    }
    const s = Number(u.searchParams.get('s'));
    if (isFinite(s) && s > 0) seed = Math.floor(s);
    const p = u.searchParams.get('p');
    if (p) {
      const parsed = JSON.parse(atob(p));
      if (parsed && typeof parsed === 'object') {
        const clean = {};
        for (const param of form.params) {
          const value = Number(parsed[param.k]);
          if (isFinite(value)) clean[param.k] = Math.min(param.max, Math.max(param.min, value));
        }
        (form.flags || []).forEach(flag => { if (typeof parsed[flag] === 'boolean') clean[flag] = parsed[flag]; });
        params = { ...params, ...clean };
      }
    }
  } catch (e) { /* ignore malformed URL */ }
}
readUrlState();

const isChaos = () => form.id === 'chaos' || form.id === 'sierpinski';
const QUALITY_CAPS = { auto: 60000, high: 120000, medium: 30000, low: 15000 };
const chaosCap = () => QUALITY_CAPS[settings.quality] || QUALITY_CAPS.auto;

let chaos = newChaos(seed);
let chaosPoints = [];
let chaosVertices = [];
let chaosPaused = false;
let spinOn = !!settings.spin;
const reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reducedMotion = !!(reducedQuery && reducedQuery.matches);

let rafId = 0;
let needsDraw = true;
let lastTs = 0;
let lastInteract = -1e9;
let pointerLive = 0;
let fps = 0, fpsFrames = 0, fpsWindow = 0;
let hudLast = 0;
let reveal = 1;
let previewStart = 0;
let settleTimer = 0, saveTimer = 0, urlTimer = 0;
let pointers = new Map(), lastPinch = null, lastTap = 0, lastTapXY = null;

function palette() { return PALETTES[settings.palette] || PALETTES.neon; }

let geoKey = '', geoVal = null;
function geometry() {
  if (isChaos()) return null;
  const key = form.id + '|' + seed + '|' + JSON.stringify(params);
  if (key !== geoKey) { geoKey = key; geoVal = build(form.id, params, seed); }
  return geoVal;
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { save(); }, 220);
}

function buildShareUrl() {
  const u = new URL(location.href);
  u.searchParams.set('f', form.id);
  u.searchParams.set('s', String(seed));
  u.searchParams.set('p', btoa(JSON.stringify(params)));
  return u.toString();
}

function syncUrl() {
  try { history.replaceState(null, '', buildShareUrl()); } catch (e) { /* ignore */ }
}

function scheduleUrl() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(syncUrl, 320);
}

function requestFrame() {
  if (!rafId && !document.hidden) rafId = requestAnimationFrame(frame);
}

function interact() {
  lastInteract = performance.now();
  needsDraw = true;
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => { needsDraw = true; requestFrame(); }, 170);
  requestFrame();
}

function startReveal() {
  if (!settings.reveal || reducedMotion) { reveal = 1; previewStart = 0; }
  else { previewStart = performance.now(); reveal = 0; }
  needsDraw = true;
  requestFrame();
}

function updateCanvasAria() {
  const name = (form.names && form.names[getLang()]) || form.name;
  cv.setAttribute('aria-label', t('canvasAria', { form: name }));
}

function updatePauseButton() {
  ui.setPauseState(chaosPaused, isChaos());
}

function updateFavState() {
  const btn = $('favBtn');
  if (!btn) return;
  const on = profile.favorites.includes(form.id);
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
}

function resetChaos() {
  chaos = newChaos(seed);
  chaosPoints = [];
  chaosVertices = [];
  chaosPaused = false;
  renderer.resetChaos();
  updatePauseButton();
}

function setForm(id, opts = {}) {
  const next = FORMS.find(f => f.id === id);
  if (!next) return;
  form = next;
  profile.lastForm = form.id;
  params = { ...form.defaults, ...(profile.params[form.id] || {}) };
  if (isChaos()) resetChaos();
  if (isChaos()) geoKey = '';
  else { geoKey = ''; geoVal = null; }
  startReveal();
  scheduleSave();
  scheduleUrl();
  ui.renderForms(form.id);
  ui.renderParams(form, params);
  ui.renderPresets(form.id);
  updateCanvasAria();
  updatePauseButton();
  updateFavState();
  needsDraw = true;
  requestFrame();
}

function applyPreset(id) {
  const p = PRESETS.find(x => x.id === id) || profile.custom.find(x => x.id === id);
  if (!p) {
    const f = FORMS.find(x => x.id === id);
    if (f) setForm(f.id);
    return;
  }
  if (p.form) setForm(p.form);
  params = { ...params, ...(p.params || {}) };
  profile.params[form.id] = { ...params };
  if (isChaos()) resetChaos();
  startReveal();
  scheduleSave();
  scheduleUrl();
  ui.renderParams(form, params);
  ui.renderPresets(id);
  needsDraw = true;
  requestFrame();
}

function setSetting(patch) {
  const prevQuality = settings.quality;
  settings = setSettings(patch, false);
  scheduleSave();
  if ('spin' in patch) spinOn = !!settings.spin;
  if ('reveal' in patch && !settings.reveal) reveal = 1;
  if ('quality' in patch && settings.quality !== prevQuality) {
    renderer.setQuality(settings.quality);
    camera.setViewport(renderer.w, renderer.h);
    updatePauseButton();
  }
  needsDraw = true;
  requestFrame();
}

function randomize() {
  form.params.forEach(p => {
    params[p.k] = p.step >= 1
      ? p.min + Math.floor(Math.random() * (p.max - p.min + 1)) * p.step
      : +(p.min + Math.random() * (p.max - p.min)).toFixed(2);
  });
  profile.params[form.id] = { ...params };
  seed = Math.floor(Math.random() * 1e9) + 1;
  if (isChaos()) resetChaos();
  startReveal();
  scheduleSave();
  scheduleUrl();
  ui.renderParams(form, params);
  updateCanvasAria();
  needsDraw = true;
  requestFrame();
  ui.toast(((form.names && form.names[getLang()]) || form.name) + ' ✨');
}

function savePreset() {
  const id = 'custom-' + Date.now().toString(36);
  const name = ((form.names && form.names[getLang()]) || form.name) + ' ' + Object.values(params).join('-');
  addCustom({ id, name, form: form.id, params: { ...params } });
  ui.renderPresets(id);
  ui.toast(t('presetSaved'));
}

function resetSettings() {
  ui.modal(t('resetTitle'), `<p>${t('resetConfirm')}</p>`, [
    { label: t('cancel') },
    {
      label: t('ok'),
      primary: true,
      fn: () => {
        resetAll();
        settings = profile.settings;
        seed = 12345;
        form = FORMS[0];
        profile.lastForm = form.id;
        params = { ...form.defaults };
        geoKey = ''; geoVal = null;
        resetChaos();
        spinOn = false;
        renderer.setQuality(settings.quality);
        camera.cancelAnim();
        camera.setViewport(renderer.w, renderer.h);
        camera.reset();
        reveal = 1;
        ui.renderForms(form.id);
        ui.renderParams(form, params);
        ui.renderStyle(settings, PALETTES);
        ui.renderPresets(form.id);
        ui.renderFavorites();
        updateCanvasAria();
        updatePauseButton();
        updateFavState();
        scheduleUrl();
        needsDraw = true;
        requestFrame();
        ui.toast(t('resetDone'));
      }
    }
  ]);
}

function toggleSpin() {
  const next = !spinOn;
  setSetting({ spin: next });
  ui.renderStyle(settings, PALETTES);
}

function togglePause() {
  if (!isChaos()) return;
  chaosPaused = !chaosPaused;
  updatePauseButton();
  needsDraw = true;
  requestFrame();
}

function sceneArgs(transient) {
  return {
    w: renderer.w, h: renderer.h, dpr: renderer.dpr, camera,
    palette: palette().fn, glow: settings.glow, blend: settings.blend,
    symmetry: settings.symmetry, bg: settings.bg,
    geometry: geometry(), chaosPoints, chaosVertices, chaosVerts: params.verts || 3,
    quality: settings.quality, reveal, transient
  };
}

function paintNow(transient = false, revealOverride = null) {
  needsDraw = false;
  const args = sceneArgs(transient);
  if (revealOverride != null) args.reveal = revealOverride;
  renderer.draw(args);
}

function refreshHud(now, force = false, idle = false) {
  if (!force && now - hudLast < 250) return;
  hudLast = now;
  const elems = isChaos() ? chaosPoints.length : (geometry() ? geometry().count : 0);
  ui.updateHUD({
    fps: idle ? 0 : fps,
    elems,
    chaos: isChaos(),
    points: chaosPoints.length,
    zoom: camera.zoom,
    rot: camera.rot
  });
}

function frame(now) {
  rafId = 0;
  if (!lastTs) lastTs = now;
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  const hadAnim = !!camera.anim;
  const stillAnim = camera.update(now);
  if (hadAnim) needsDraw = true;

  if (spinOn && !pointerLive && now - lastInteract > 1400) {
    camera.rot += dt * 0.12;
    needsDraw = true;
  }

  if (reveal < 1) {
    reveal = Math.min(1, (now - previewStart) / 900);
    needsDraw = true;
  }

  let chaosActive = false;
  if (isChaos() && !chaosPaused && !document.hidden) {
    const cap = chaosCap();
    if (chaosPoints.length < cap) {
      const speed = Math.max(1, Math.min(3000, params.speed || 600));
      const count = Math.min(speed, cap - chaosPoints.length);
      chaosBatch(chaos, {
        verts: params.verts, pull: params.pull, jitter: params.jitter,
        noRepeat: !!params.noRepeat, rng: Math.random
      }, count, chaosPoints);
      chaosVertices = chaos.vertices || chaosVertices;
      needsDraw = true;
      chaosActive = chaosPoints.length < cap;
    }
  }

  const spinActive = spinOn && !pointerLive;
  const transient = pointerLive > 0 || !!camera.anim || spinActive || reveal < 1 || (now - lastInteract < 140);
  if (needsDraw) {
    needsDraw = false;
    if (isChaos() && chaosPoints.length === 0 && !chaosVertices.length) {
      /* still draw background + any vertices */
    }
    renderer.draw(sceneArgs(transient));
    if (!fpsWindow) fpsWindow = now;
    fpsFrames++;
    if (now - fpsWindow >= 500) {
      fps = Math.round(fpsFrames * 1000 / (now - fpsWindow));
      fpsFrames = 0;
      fpsWindow = now;
    }
  }

  if (now - hudLast >= 250) refreshHud(now);

  const keepRunning = stillAnim || spinActive || reveal < 1 || chaosActive || pointerLive > 0;
  if (keepRunning) {
    requestFrame();
  } else if (!needsDraw) {
    refreshHud(now, true, true);
  }
}

/* ------------------------------------------------------------------ camera input */

function resetCamera() { camera.cancelAnim(); camera.reset(); interact(); }

cv.addEventListener('pointerdown', e => {
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  camera.cancelAnim();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  lastPinch = null;
  pointerLive = pointers.size;
  cv.classList.add('dragging');
  interact();
  const now = Date.now();
  if (now - lastTap < 330 && lastTapXY && Math.hypot(e.clientX - lastTapXY[0], e.clientY - lastTapXY[1]) < 30) {
    resetCamera();
    lastTap = 0;
  } else {
    lastTap = now;
    lastTapXY = [e.clientX, e.clientY];
  }
});

cv.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size === 1) {
    if (e.shiftKey || e.buttons === 2) camera.rotateAt(renderer.w / 2, renderer.h / 2, -dx * 0.006, renderer.w, renderer.h);
    else { camera.panX += dx; camera.panY += dy; }
    interact();
  } else if (pointers.size === 2) {
    const arr = [...pointers.values()];
    const dist = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y);
    const ang = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x);
    const mx = (arr[0].x + arr[1].x) / 2, my = (arr[0].y + arr[1].y) / 2;
    if (lastPinch) {
      camera.zoomAt(mx, my, dist / lastPinch.dist, renderer.w, renderer.h);
      camera.rotateAt(mx, my, ang - lastPinch.ang, renderer.w, renderer.h);
    }
    lastPinch = { dist, ang };
    interact();
  }
});

['pointerup', 'pointercancel'].forEach(ev => cv.addEventListener(ev, e => {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) lastPinch = null;
  pointerLive = pointers.size;
  if (!pointerLive) cv.classList.remove('dragging');
  interact();
}));

cv.addEventListener('contextmenu', e => e.preventDefault());

cv.addEventListener('wheel', e => {
  e.preventDefault();
  camera.cancelAnim();
  camera.zoomAt(e.clientX, e.clientY, Math.pow(1.0016, -e.deltaY), renderer.w, renderer.h);
  interact();
}, { passive: false });

cv.addEventListener('keydown', e => {
  const step = e.shiftKey ? 120 : 40;
  let handled = true;
  if (e.key === 'ArrowLeft') camera.panX += step;
  else if (e.key === 'ArrowRight') camera.panX -= step;
  else if (e.key === 'ArrowUp') camera.panY += step;
  else if (e.key === 'ArrowDown') camera.panY -= step;
  else if (e.key === '+' || e.key === '=') camera.zoomAt(renderer.w / 2, renderer.h / 2, 1.15, renderer.w, renderer.h);
  else if (e.key === '-' || e.key === '_') camera.zoomAt(renderer.w / 2, renderer.h / 2, 1 / 1.15, renderer.w, renderer.h);
  else if (e.key === '[') camera.rot -= 0.1;
  else if (e.key === ']') camera.rot += 0.1;
  else if (e.key === '0') {
    e.preventDefault();
    resetCamera();
    return;
  }
  else handled = false;
  if (handled) {
    e.preventDefault();
    camera.cancelAnim();
    interact();
  }
});

/* ------------------------------------------------------------------ export */

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function exportPng() {
  if (isChaos() && !chaosPoints.length) {
    ui.toast(t('exportEmpty'));
    return;
  }
  paintNow(false, 1);
  const scale = 2;
  const out = document.createElement('canvas');
  out.width = renderer.w * scale;
  out.height = renderer.h * scale;
  const c = out.getContext('2d');
  c.imageSmoothingEnabled = true;
  c.drawImage(renderer.canvas, 0, 0, out.width, out.height);
  out.toBlob(blob => {
    if (!blob) return;
    downloadBlob(blob, `fractal-${form.id}-${Date.now()}.png`);
    ui.toast(t('exportPng'));
  });
}

function exportSvg() {
  if (isChaos()) { exportPng(); return; }
  const g = geometry();
  if (!g) { exportPng(); return; }
  if (g.count > 20000) {
    ui.toast(t('svgTooLarge'));
    return;
  }
  const pal = palette().fn;
  const parts = [];
  if (g.type === 'tris') {
    g.items.forEach((t, i) => {
      parts.push(`<polygon points="${t.map(p => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ')}" fill="${pal(i / Math.max(1, g.items.length) * 8, 8)}"/>`);
    });
  } else if (g.type === 'squares') {
    g.items.forEach((s, i) => {
      parts.push(`<rect x="${s.x.toFixed(3)}" y="${s.y.toFixed(3)}" width="${s.s.toFixed(3)}" height="${s.s.toFixed(3)}" fill="${pal(i / Math.max(1, g.items.length) * 8, 8)}"/>`);
    });
  } else if (g.type === 'segments') {
    g.items.forEach((seg, i) => {
      const raw = seg[2] == null ? i / Math.max(1, g.items.length) : seg[2] / Math.max(1, g.maxDepth || 10);
      parts.push(`<line x1="${seg[0].x.toFixed(3)}" y1="${seg[0].y.toFixed(3)}" x2="${seg[1].x.toFixed(3)}" y2="${seg[1].y.toFixed(3)}" stroke="${pal(Math.max(0, Math.min(1, raw)) * 8, 8)}" stroke-width="0.01" stroke-linecap="round"/>`);
    });
  } else if (g.type === 'path') {
    parts.push(`<path d="${g.points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' ')}${g.closed ? 'Z' : ''}" fill="none" stroke="${pal(4, 8)}" stroke-width="0.01"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.4 -1.4 2.8 2.8">${parts.join('')}</svg>`;
  downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `fractal-${form.id}.svg`);
  ui.toast(t('exportSvg'));
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '-1000px';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

async function copyLink() {
  const url = buildShareUrl();
  try {
    await navigator.clipboard.writeText(url);
    ui.toast(t('copied'));
  } catch (e) {
    ui.toast(fallbackCopy(url) ? t('copied') : t('copyFail'));
  }
}

function toggleSheet() {
  const sheet = $('sheet');
  const handle = $('sheetHandle');
  if (!sheet) return;
  const collapsed = sheet.classList.toggle('collapsed');
  if (handle) handle.setAttribute('aria-expanded', String(!collapsed));
}

/* ------------------------------------------------------------------ wiring & boot */

initLang(detect());
renderer.setQuality(settings.quality);
renderer.resize();
camera.setViewport(renderer.w, renderer.h);
renderer.onResize = () => {
  camera.setViewport(renderer.w, renderer.h);
  needsDraw = true;
  requestFrame();
};

ui.initUI({
  setForm,
  applyPreset,
  onParam: () => {
    profile.params[form.id] = { ...params };
    scheduleSave();
    scheduleUrl();
    interact();
  },
  setPalette: p => setSetting({ palette: p }),
  setSetting,
  settings: () => settings,
  randomize,
  savePreset,
  resetCamera,
  exportPng,
  exportSvg,
  copyLink,
  toggleSheet,
  toggleSpin,
  togglePause,
  resetSettings,
  toggleFavorite: () => {
    const on = toggleFavorite(form.id);
    ui.renderFavorites();
    updateFavState();
    ui.toast(t(on ? 'favoriteAdded' : 'favoriteRemoved'));
  },
  lang: () => setLang(getLang() === 'en' ? 'it' : 'en'),
  renderAll: () => {
    ui.renderForms(form.id);
    ui.renderParams(form, params);
    ui.renderStyle(settings, PALETTES);
    ui.renderPresets(form.id);
    ui.renderFavorites();
    updateCanvasAria();
    updateFavState();
    updatePauseButton();
    refreshHud(performance.now(), true, true);
  }
});

ui.renderForms(form.id);
ui.renderParams(form, params);
ui.renderStyle(settings, PALETTES);
ui.renderPresets(form.id);
ui.renderFavorites();
updateCanvasAria();
updateFavState();
updatePauseButton();
renderer.invalidate();

if (reducedQuery) {
  const onReduced = () => {
    reducedMotion = reducedQuery.matches;
    if (reducedMotion && reveal < 1) { reveal = 1; needsDraw = true; requestFrame(); }
  };
  if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', onReduced);
  else if (reducedQuery.addListener) reducedQuery.addListener(onReduced);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(settleTimer);
  else { lastTs = 0; requestFrame(); }
});

window.addEventListener('fractal:langchange', () => {
  updateCanvasAria();
  refreshHud(performance.now(), true, true);
});

window.__fractalDebug = {
  get draws() { return renderer.drawCount; },
  get quality() { return settings.quality; },
  get fps() { return fps; },
  get chaosPoints() { return chaosPoints.length; },
  get reveal() { return reveal; },
  get lastDrawMs() { return renderer.lastDrawMs; },
  get camera() { return { zoom: camera.zoom, rot: camera.rot, panX: camera.panX, panY: camera.panY }; }
};

needsDraw = true;
requestFrame();
