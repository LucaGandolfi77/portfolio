/* Soundscape Studio 3D — Liquid Glass UI, mixer board, presets, timer and modals */
import { LAYERS, PRESETS, TIMER_DURATIONS, STR } from './config.js';
import {
  activeLayerIds, clamp, formatTimer, getLayer, timerProgress
} from './model.js';
import { t, applyStatic, getLang } from './i18n.js';
import { iconSvg } from './icons.js';

const $ = (id) => document.getElementById(id);
const LAYER_BY_ID = Object.fromEntries(LAYERS.map((l) => [l.id, l]));
const PRESET_BY_ID = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
const RING_CIRC = 2 * Math.PI * 50;

let H = {};
let modalOpen = false;
let modalTrigger = null;
let toastTimer = 0;
let layerEls = {};
let presetEls = {};
let durationEls = {};

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function layerName(layer) {
  return getLang() === 'it' ? layer.it : layer.en;
}

function layerDesc(layer) {
  return getLang() === 'it' ? layer.descIt : layer.descEn;
}

function presetName(preset) {
  return getLang() === 'it' ? preset.nameIt : preset.nameEn;
}

function presetDesc(preset) {
  return getLang() === 'it' ? preset.descIt : preset.descEn;
}

function setFill(input, pct) {
  if (input) input.style.setProperty('--fill', `${clamp(pct, 0, 100)}%`);
}

export function toast(msg) {
  const node = $('toast');
  const label = $('toastMsg');
  if (!node || !label) return;
  label.textContent = msg;
  node.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('is-on'), 2400);
}

/* ------------------------------------------------------------------ modal */

function focusable(container) {
  return Array.from(container.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((node) => node.getClientRects().length > 0);
}

function trapFocus(ev, container) {
  const items = focusable(container);
  if (!items.length) { ev.preventDefault(); return; }
  const first = items[0];
  const last = items[items.length - 1];
  const cur = document.activeElement;
  if (ev.shiftKey && (cur === first || !container.contains(cur))) {
    ev.preventDefault();
    last.focus();
  } else if (!ev.shiftKey && cur === last) {
    ev.preventDefault();
    first.focus();
  }
}

export function isModalOpen() {
  return modalOpen;
}

export function closeModal(restore = true) {
  const modal = $('modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  modalOpen = false;
  const target = modalTrigger;
  modalTrigger = null;
  if (restore && target && document.contains(target) && typeof target.focus === 'function') {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
}

export function openModal({ title, body, actions = [], onMount = null }) {
  const modal = $('modal');
  if (!modal) return;
  if (!modalOpen) modalTrigger = document.activeElement;
  modalOpen = true;
  $('modalTitle').textContent = title;
  const bodyEl = $('modalBody');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else {
    bodyEl.replaceChildren();
    if (body instanceof Node) bodyEl.appendChild(body);
  }
  const bar = $('modalActions');
  bar.replaceChildren();
  actions.forEach((action) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ss-btn ' + (action.danger ? 'ss-btn--danger' : action.primary ? 'ss-btn--primary' : 'ss-btn--ghost');
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      let shouldClose = true;
      if (typeof action.onClick === 'function') {
        const result = action.onClick();
        if (result === false) shouldClose = false;
      }
      if (shouldClose) closeModal();
    });
    bar.appendChild(btn);
  });
  modal.hidden = false;
  const target = modal.querySelector('.ss-btn--primary') || modal.querySelector('button:not([disabled])');
  if (target) {
    try { target.focus(); } catch (err) { /* ignore */ }
  }
  if (typeof onMount === 'function') onMount(bodyEl, modal.querySelector('.ss-modal__box'));
}

export function openTutorial() {
  const body = `
    <p class="ss-modal__lead">${esc(t('tutorialText'))}</p>
    <div class="ss-tut">
      <div class="ss-tut__step">
        <span class="ss-tut__num">${iconSvg('layers')}</span>
        <div><h3>${esc(t('tutorialStep1Title'))}</h3><p>${esc(t('tutorialStep1Text'))}</p></div>
      </div>
      <div class="ss-tut__step">
        <span class="ss-tut__num">${iconSvg('cube')}</span>
        <div><h3>${esc(t('tutorialStep2Title'))}</h3><p>${esc(t('tutorialStep2Text'))}</p></div>
      </div>
      <div class="ss-tut__step">
        <span class="ss-tut__num">${iconSvg('timer')}</span>
        <div><h3>${esc(t('tutorialStep3Title'))}</h3><p>${esc(t('tutorialStep3Text'))}</p></div>
      </div>
    </div>
    <div class="ss-keys">
      <h4>${esc(t('shortcutsTitle'))}</h4>
      <ul>
        <li><kbd>Space</kbd><span>${esc(t('shortcutPlay'))}</span></li>
        <li><kbd>S</kbd><span>${esc(t('shortcutStop'))}</span></li>
        <li><kbd>T</kbd><span>${esc(t('shortcutTimer'))}</span></li>
        <li><kbd>Home</kbd><span>${esc(t('shortcutReset'))}</span></li>
      </ul>
    </div>`;
  openModal({ title: t('tutorial'), body, actions: [{ label: t('ok'), primary: true }] });
}

export function openSaveMix({ settings, onSave }) {
  const active = activeLayerIds(settings.layers);
  const chips = active.map((id) => {
    const layer = LAYER_BY_ID[id];
    return `<span style="--dot:${layer.color}">${esc(layerName(layer))} · ${Math.round(settings.layers[id].volume * 100)}%</span>`;
  }).join('');
  const body = `
    <p class="ss-modal__lead">${esc(t('saveMixLead'))}</p>
    <div class="ss-mixform">
      <label for="mixNameInput">${esc(t('mixName'))}</label>
      <input id="mixNameInput" class="ss-input" type="text" maxlength="40" autocomplete="off" placeholder="${esc(t('mixNamePlaceholder'))}">
      <p id="mixNameError" class="ss-micro" hidden></p>
      <div class="ss-mixform__meta">${chips}</div>
    </div>`;
  openModal({
    title: t('saveMixTitle'),
    body,
    actions: [
      { label: t('cancel'), primary: false },
      {
        label: t('save'),
        primary: true,
        onClick: () => {
          const input = $('mixNameInput');
          const error = $('mixNameError');
          const name = input ? input.value.trim() : '';
          if (!name) {
            if (error) {
              error.hidden = false;
              error.textContent = t('nameRequired');
              error.style.color = 'var(--ss-red)';
            }
            if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
            return false;
          }
          const ok = onSave(name);
          return Boolean(ok);
        }
      }
    ],
    onMount: (bodyEl) => {
      const input = bodyEl.querySelector('#mixNameInput');
      if (input) {
        input.addEventListener('input', () => {
          const error = bodyEl.querySelector('#mixNameError');
          if (error) error.hidden = true;
          input.removeAttribute('aria-invalid');
        });
        input.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            const primary = document.querySelector('#modalActions .ss-btn--primary');
            if (primary) primary.click();
          }
        });
        input.focus();
      }
    }
  });
}

export function openConfirmDelete(mix, onConfirm) {
  const body = `<p class="ss-confirm-text">${esc(t('confirmDeleteMixText', { name: mix.name }))}</p>`;
  openModal({
    title: t('confirmDeleteMix'),
    body,
    actions: [
      { label: t('cancel'), primary: false },
      {
        label: t('confirmDelete'),
        danger: true,
        onClick: () => { onConfirm(); }
      }
    ]
  });
}

/* ------------------------------------------------------------------ builders */

function buildLayers() {
  const grid = $('layerGrid');
  if (!grid) return;
  grid.replaceChildren();
  layerEls = {};
  LAYERS.forEach((layer) => {
    const card = document.createElement('article');
    card.className = 'ss-layer';
    card.dataset.layer = layer.id;
    card.style.setProperty('--lc', layer.color);

    const top = document.createElement('div');
    top.className = 'ss-layer__top';
    const ico = document.createElement('span');
    ico.className = 'ss-layer__ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = iconSvg(layer.icon);

    const text = document.createElement('div');
    text.className = 'ss-layer__text';
    const nameEl = document.createElement('strong');
    const descEl = document.createElement('small');
    text.append(nameEl, descEl);

    const switchBtn = document.createElement('button');
    switchBtn.type = 'button';
    switchBtn.className = 'ss-switch';
    switchBtn.setAttribute('role', 'switch');
    switchBtn.setAttribute('aria-checked', 'false');
    switchBtn.addEventListener('click', () => H.toggleLayer?.(layer.id));
    top.append(ico, text, switchBtn);

    const bottom = document.createElement('div');
    bottom.className = 'ss-layer__bottom';
    const volWrap = document.createElement('div');
    volWrap.className = 'ss-layer__vol';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'ss-range';
    slider.min = '0';
    slider.max = '1';
    slider.step = '0.01';
    slider.dataset.volume = layer.id;
    slider.style.setProperty('--rc', layer.color);
    slider.addEventListener('input', () => H.setLayerVolume?.(layer.id, Number(slider.value)));
    volWrap.appendChild(slider);
    const out = document.createElement('output');
    out.className = 'ss-layer__out';
    const bars = document.createElement('span');
    bars.className = 'ss-bars';
    bars.setAttribute('aria-hidden', 'true');
    bars.innerHTML = '<i></i><i></i><i></i>';
    bottom.append(volWrap, out, bars);

    card.append(top, bottom);
    grid.appendChild(card);
    layerEls[layer.id] = { card, nameEl, descEl, switchBtn, slider, out };
  });
}

function buildPresets() {
  const grid = $('presetGrid');
  if (!grid) return;
  grid.replaceChildren();
  presetEls = {};
  PRESETS.forEach((preset) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ss-preset';
    btn.dataset.preset = preset.id;
    btn.style.setProperty('--lc', preset.color);
    btn.setAttribute('aria-pressed', 'false');

    const head = document.createElement('span');
    head.className = 'ss-preset__head';
    const ico = document.createElement('span');
    ico.className = 'ss-preset__ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = iconSvg(preset.icon);
    const nameEl = document.createElement('strong');
    head.append(ico, nameEl);

    const descEl = document.createElement('small');
    const dots = document.createElement('span');
    dots.className = 'ss-preset__dots';
    dots.setAttribute('aria-hidden', 'true');
    Object.keys(preset.layers).forEach((id) => {
      const dot = document.createElement('i');
      dot.style.setProperty('--dot', LAYER_BY_ID[id] ? LAYER_BY_ID[id].color : '#67e8f9');
      dots.appendChild(dot);
    });
    btn.append(head, descEl, dots);
    btn.addEventListener('click', () => H.applyPreset?.(preset.id));
    grid.appendChild(btn);
    presetEls[preset.id] = { btn, nameEl, descEl };
  });
}

function buildDurations() {
  const box = $('durationPills');
  if (!box) return;
  box.replaceChildren();
  durationEls = {};
  TIMER_DURATIONS.forEach((minutes) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ss-duration';
    btn.dataset.minutes = String(minutes);
    btn.addEventListener('click', () => H.setTimerMinutes?.(minutes));
    box.appendChild(btn);
    durationEls[minutes] = btn;
  });
}

function refreshStaticTexts() {
  LAYERS.forEach((layer) => {
    const el = layerEls[layer.id];
    if (!el) return;
    const name = layerName(layer);
    el.nameEl.textContent = name;
    el.descEl.textContent = layerDesc(layer);
    el.switchBtn.setAttribute('aria-label', t('toggleLayer', { name }));
    el.switchBtn.title = t('toggleLayer', { name });
    el.slider.setAttribute('aria-label', `${t('layerVolume')} — ${name}`);
    el.slider.title = `${t('layerVolume')} — ${name}`;
  });
  PRESETS.forEach((preset) => {
    const el = presetEls[preset.id];
    if (!el) return;
    const name = presetName(preset);
    el.nameEl.textContent = name;
    el.descEl.textContent = presetDesc(preset);
    el.btn.setAttribute('aria-label', t('loadPreset', { name }));
    el.btn.title = t('loadPreset', { name });
  });
  TIMER_DURATIONS.forEach((minutes) => {
    const btn = durationEls[minutes];
    if (btn) btn.textContent = t('timerMinutes', { n: minutes });
  });
}

/* ------------------------------------------------------------------ render */

function renderMixes(mixes) {
  const box = $('mixesList');
  const count = $('mixCount');
  if (count) count.lastChild.textContent = String(mixes.length);
  if (!box) return;
  box.replaceChildren();
  if (!mixes.length) {
    const empty = document.createElement('div');
    empty.className = 'ss-empty';
    empty.innerHTML = `<p class="ss-micro">${esc(t('noMixes'))}</p>`;
    box.appendChild(empty);
    return;
  }
  mixes.forEach((mix) => {
    const active = activeLayerIds(mix.layers);
    const row = document.createElement('div');
    row.className = 'ss-mix';
    row.dataset.mix = mix.id;

    const dots = document.createElement('span');
    dots.className = 'ss-mix__dots';
    dots.setAttribute('aria-hidden', 'true');
    active.slice(0, 4).forEach((id) => {
      const dot = document.createElement('i');
      dot.style.setProperty('--dot', LAYER_BY_ID[id] ? LAYER_BY_ID[id].color : '#67e8f9');
      dots.appendChild(dot);
    });
    const text = document.createElement('div');
    text.className = 'ss-mix__text';
    const strong = document.createElement('strong');
    strong.textContent = mix.name;
    const small = document.createElement('small');
    small.textContent = `${t('activeLayers', { n: active.length })} · ${Math.round(mix.master * 100)}%`;
    text.append(strong, small);

    const actions = document.createElement('div');
    actions.className = 'ss-mix__actions';
    const load = document.createElement('button');
    load.type = 'button';
    load.className = 'ss-icon-btn ss-icon-btn--sm ss-mix__load';
    load.setAttribute('aria-label', t('loadPreset', { name: mix.name }));
    load.title = t('loadPreset', { name: mix.name });
    load.innerHTML = iconSvg('play');
    load.addEventListener('click', () => H.applyMix?.(mix.id));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'ss-icon-btn ss-icon-btn--sm ss-mix__del';
    del.setAttribute('aria-label', `${t('deleteMix')} — ${mix.name}`);
    del.title = t('deleteMix');
    del.innerHTML = iconSvg('trash');
    del.addEventListener('click', () => H.deleteMix?.(mix.id));
    actions.append(load, del);

    row.append(dots, text, actions);
    box.appendChild(row);
  });
}

export function render(state) {
  if (!state) return;
  const { settings, mixes = [], playing = false, status = 'ready', activeIds = [], timer, presetId = null } = state;

  const pill = $('statusPill');
  if (pill) {
    const key = { playing: 'statusPlaying', paused: 'statusPaused', stopped: 'statusStopped', ready: 'statusReady' }[status] || 'statusReady';
    pill.dataset.status = status;
    const txt = $('statusText');
    if (txt) txt.textContent = t(key);
    const count = $('activeCount');
    if (count) count.textContent = t('activeLayers', { n: activeIds.length });
  }

  const playingCls = playing ? ' is-playing' : '';
  LAYERS.forEach((layer) => {
    const el = layerEls[layer.id];
    if (!el) return;
    const entry = settings.layers[layer.id];
    el.card.classList.toggle('is-on', Boolean(entry.on));
    el.card.classList.toggle('is-playing', Boolean(entry.on && playing));
    el.switchBtn.setAttribute('aria-checked', String(Boolean(entry.on)));
    el.slider.value = String(entry.volume);
    setFill(el.slider, entry.volume * 100);
    el.out.textContent = `${Math.round(entry.volume * 100)}%`;
  });

  PRESETS.forEach((preset) => {
    const el = presetEls[preset.id];
    if (!el) return;
    const on = presetId === preset.id;
    el.btn.classList.toggle('is-on', on);
    el.btn.setAttribute('aria-pressed', String(on));
  });

  const playBtn = $('playBtn');
  const playLabel = $('playLabel');
  const playIcon = $('playIconUse');
  if (playLabel) {
    playLabel.textContent = t(playing ? 'pause' : 'play');
    playLabel.dataset.i18n = playing ? 'pause' : 'play';
  }
  if (playIcon) playIcon.setAttribute('href', playing ? '#i-pause' : '#i-play');
  if (playBtn) playBtn.setAttribute('aria-label', t(playing ? 'pause' : 'play'));

  // sliders
  const master = $('masterSlider');
  if (master) {
    master.value = String(settings.master);
    setFill(master, settings.master * 100);
    const out = $('masterVal');
    if (out) out.textContent = `${Math.round(settings.master * 100)}%`;
  }
  const bass = $('bassSlider');
  if (bass) {
    bass.value = String(settings.bass);
    setFill(bass, ((settings.bass + 12) / 24) * 100);
    const out = $('bassVal');
    if (out) out.textContent = `${settings.bass > 0 ? '+' : ''}${settings.bass} dB`;
  }
  const treble = $('trebleSlider');
  if (treble) {
    treble.value = String(settings.treble);
    setFill(treble, ((settings.treble + 12) / 24) * 100);
    const out = $('trebleVal');
    if (out) out.textContent = `${settings.treble > 0 ? '+' : ''}${settings.treble} dB`;
  }
  const pan = $('panSlider');
  if (pan) {
    pan.value = String(settings.pan);
    setFill(pan, ((settings.pan + 1) / 2) * 100);
    const out = $('panVal');
    if (out) {
      const key = settings.pan < -0.33 ? 'panLeft' : settings.pan > 0.33 ? 'panRight' : 'panCenter';
      out.textContent = t(key);
    }
  }

  renderTimer(timer);

  renderMixes(mixes);
}

export function renderTimer(timer) {
  if (!timer) return;
  const display = $('timerDisplay');
  if (display) display.textContent = timer.status === 'done' ? t('timerDone') : formatTimer(timer.remainingMs);
  const ring = $('timerRing');
  const wrap = ring ? ring.closest('.ss-timer__ring') : null;
  if (ring) {
    const p = timerProgress(timer);
    ring.style.strokeDashoffset = String(timer.status === 'done' ? 0 : RING_CIRC * p);
  }
  if (wrap) wrap.dataset.state = timer.status;
  const statusEl = $('timerStatus');
  if (statusEl) {
    const key = { idle: 'timerReady', running: 'timerRunning', paused: 'timerPaused', done: 'timerComplete' }[timer.status] || 'timerReady';
    statusEl.textContent = t(key);
  }
  const startLabel = $('timerStartLabel');
  const iconUse = $('timerIconUse');
  const startBtn = $('timerStartBtn');
  if (startLabel) {
    let key = 'timerStart';
    if (timer.status === 'running') key = 'timerPause';
    else if (timer.status === 'paused') key = 'timerResume';
    startLabel.textContent = t(key);
    startLabel.dataset.i18n = key;
    if (iconUse) iconUse.setAttribute('href', timer.status === 'running' ? '#i-pause' : '#i-play');
    if (startBtn) startBtn.setAttribute('aria-label', t(key));
  }
  TIMER_DURATIONS.forEach((minutes) => {
    const btn = durationEls[minutes];
    if (!btn) return;
    btn.classList.toggle('is-on', timer.minutes === minutes);
    btn.setAttribute('aria-pressed', String(timer.minutes === minutes));
  });
}

export function renderLevel(level) {
  const bar = $('levelMeter');
  if (bar) bar.style.transform = `scaleX(${clamp(Number(level) || 0.04, 0.04, 1).toFixed(3)})`;
}

export function refreshLanguage(state) {
  refreshStaticTexts();
  applyStatic(document);
  if (state) render(state);
}

export function initUI(handlers) {
  H = handlers;
  buildLayers();
  buildPresets();
  buildDurations();
  refreshStaticTexts();

  $('tutorialBtn')?.addEventListener('click', () => H.tutorial?.());
  $('playBtn')?.addEventListener('click', () => H.play?.());
  $('stopBtn')?.addEventListener('click', () => H.stop?.());
  $('saveMixBtn')?.addEventListener('click', () => H.saveMix?.());
  $('zoomIn')?.addEventListener('click', () => H.zoomIn?.());
  $('zoomOut')?.addEventListener('click', () => H.zoomOut?.());
  $('resetView')?.addEventListener('click', () => H.resetView?.());
  $('timerStartBtn')?.addEventListener('click', () => H.timerStart?.());
  $('timerResetBtn')?.addEventListener('click', () => H.timerReset?.());
  $('masterSlider')?.addEventListener('input', (ev) => H.setMaster?.(Number(ev.target.value)));
  $('bassSlider')?.addEventListener('input', (ev) => H.setBass?.(Number(ev.target.value)));
  $('trebleSlider')?.addEventListener('input', (ev) => H.setTreble?.(Number(ev.target.value)));
  $('panSlider')?.addEventListener('input', (ev) => H.setPan?.(Number(ev.target.value)));
  $('modalClose')?.addEventListener('click', () => closeModal());
  $('modal')?.addEventListener('click', (ev) => {
    if (ev.target === $('modal')) closeModal();
  });

  document.addEventListener('keydown', (ev) => {
    const modal = $('modal');
    if (modal && !modal.hidden) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeModal(); return; }
      if (ev.key === 'Tab') {
        const box = modal.querySelector('.ss-modal__box');
        if (box) trapFocus(ev, box);
      }
      return;
    }
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const isButton = tag === 'BUTTON' || tag === 'A';
    if (ev.code === 'Space' && !isButton) {
      ev.preventDefault();
      H.play?.();
      return;
    }
    const k = String(ev.key || '').toLowerCase();
    if (k === 's') { ev.preventDefault(); H.stop?.(); }
    else if (k === 't') { ev.preventDefault(); H.timerStart?.(); }
    else if (ev.key === 'Home') { ev.preventDefault(); H.resetView?.(); }
  });
}

export const ui = {
  initUI,
  render,
  renderTimer,
  renderLevel,
  refreshLanguage,
  toast,
  openTutorial,
  openSaveMix,
  openConfirmDelete,
  openModal,
  closeModal,
  isModalOpen,
  esc
};
