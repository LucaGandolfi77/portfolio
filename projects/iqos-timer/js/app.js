/* IQOS Timer — view controller (DOM, persistence, notifications, modals) */

import { initGlass } from './glass.js';
import {
  applyStatic,
  detectLang,
  getLang,
  initLang,
  setLang,
  t
} from './i18n.js';
import {
  DEFAULT_SETTINGS,
  LEGACY_HISTORY_KEY,
  LEGACY_KEY,
  MAX_SLOTS,
  MAX_TOLERANCE,
  MIN_SLOTS,
  STATE_KEY,
  buildTimeline,
  chooseMarkTarget,
  createEntry,
  dayKey,
  entriesForDay,
  fillTemplate,
  formatHM,
  normalizeEntries,
  normalizeSettings,
  parseStoredState,
  serializeBackup,
  serializeState,
  updateEntryTime,
  validateBackup,
  weekAverage,
  weekCounts
} from './timer-logic.js';

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const pad = (n) => String(n).padStart(2, '0');

const state = {
  settings: normalizeSettings({}),
  entries: [],
  lastNotifiedSlot: ''
};

let storageOk = true;
let storageWarned = false;
let undoSnapshot = null;
let modalTrigger = null;
let toastTimer = 0;
let audioCtx = null;
let lastDay = '';
let lastSlotSig = '';
let settingsBusy = false;

const els = {
  app: $('app'),
  nextTime: $('nextTime'),
  countdown: $('countdown'),
  ringState: $('ringState'),
  ringProgress: $('ringProgress'),
  ringMeta: $('ringMeta'),
  markBtn: $('markBtn'),
  confetti: $('confetti'),
  statToday: $('statToday'),
  statLeft: $('statLeft'),
  statSlot: $('statSlot'),
  slots: $('slots'),
  slotRange: $('slotRange'),
  history: $('history'),
  undoBtn: $('undoBtn'),
  clearBtn: $('clearBtn'),
  chart: $('chart'),
  weekAvg: $('weekAvg'),
  settingsBtn: $('settingsBtn'),
  modalBack: $('modalBack'),
  modal: $('modal'),
  toast: $('toast'),
  toastMsg: $('toastMsg'),
  toastBtn: $('toastBtn'),
  importInput: $('importInput')
};

/* ------------------------------------------------------------------ helpers */

function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'on') {
      for (const [event, handler] of Object.entries(value)) node.addEventListener(event, handler);
    } else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function icon(name, className = 'ico') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.appendChild(use);
  return svg;
}

function button(iconName, label, className, attrs = {}) {
  const kids = [];
  if (iconName) kids.push(icon(iconName));
  kids.push(h('span', { text: label }));
  return h('button', { class: className, type: attrs.type || 'button', ...attrs }, kids);
}

function iconButton(iconName, label, className, attrs = {}) {
  return h('button', {
    class: className,
    type: 'button',
    'aria-label': label,
    title: label,
    ...attrs
  }, [icon(iconName)]);
}

function input(id, type, value, attrs = {}) {
  return h('input', { id, class: 'iq-input', type, value: String(value ?? ''), ...attrs });
}

function field(labelText, control, full = false) {
  return h('div', { class: 'iq-field' + (full ? ' iq-field--full' : '') }, [
    h('label', { for: control.id, text: labelText }),
    control
  ]);
}

function switchControl(id, labelText, checked, iconName) {
  const box = h('input', { id, type: 'checkbox' });
  box.checked = Boolean(checked);
  return h('label', { class: 'iq-switch', for: id }, [
    box,
    h('span', { class: 'iq-switch__track', 'aria-hidden': 'true' }),
    icon(iconName),
    h('span', { text: labelText })
  ]);
}

/* ------------------------------------------------------------------ storage */

function loadState() {
  let parsed = parseStoredState(null);
  let migrated = false;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      parsed = parseStoredState(raw);
    } else {
      const legacy = localStorage.getItem(LEGACY_KEY);
      const legacyHistory = localStorage.getItem(LEGACY_HISTORY_KEY);
      if (legacy || legacyHistory) {
        parsed = parseStoredState(legacy, legacyHistory);
        migrated = true;
      }
    }
  } catch (err) {
    storageOk = false;
  }
  state.settings = parsed.settings;
  state.entries = parsed.entries;
  state.lastNotifiedSlot = parsed.lastNotifiedSlot;
  if (migrated) save();
}

function save() {
  const payload = serializeState(state.settings, state.entries, state.lastNotifiedSlot);
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(payload));
  } catch (err) {
    storageOk = false;
    if (!storageWarned) {
      storageWarned = true;
      showToast(t('storageUnavailable'), { duration: 4500 });
    }
  }
}

/* ------------------------------------------------------------------ toast / undo */

function showToast(message, opts = {}) {
  const { undo = false, duration } = opts;
  els.toastMsg.textContent = message;
  const btn = els.toastBtn;
  btn.hidden = !undo;
  if (undo) {
    btn.textContent = t('undo');
    btn.onclick = () => {
      hideToast();
      undoLast();
    };
  } else {
    btn.onclick = null;
  }
  els.toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, duration || (undo ? 5000 : 2200));
}

function hideToast() {
  els.toast.classList.remove('on');
}

function captureUndo() {
  undoSnapshot = {
    settings: { ...state.settings },
    entries: state.entries.map((entry) => ({ ...entry }))
  };
  updateUndoUi();
}

function undoLast() {
  if (!undoSnapshot) return;
  state.settings = normalizeSettings(undoSnapshot.settings);
  state.entries = normalizeEntries(undoSnapshot.entries);
  undoSnapshot = null;
  save();
  renderAll();
  showToast(t('undoDone'));
}

function updateUndoUi() {
  els.undoBtn.disabled = !undoSnapshot;
}

/* ------------------------------------------------------------------ modals */

function focusableInModal() {
  return Array.from(els.modal.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((node) => node.getClientRects().length > 0);
}

function openModal(content, opts = {}) {
  modalTrigger = opts.trigger || document.activeElement;
  const box = els.modal;
  box.replaceChildren();
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'modalTitle');

  const closeBtn = iconButton('close', t('close'), 'iq-icon-btn iq-modal__close');
  closeBtn.addEventListener('click', closeModal);
  box.append(closeBtn, content);

  els.modalBack.hidden = false;
  document.body.classList.add('modal-open');

  const target = box.querySelector('[data-autofocus]')
    || box.querySelector('input:not([type="hidden"]), select, textarea')
    || focusableInModal()[0]
    || closeBtn;
  try { target.focus(); } catch (err) { /* ignore */ }
}

function closeModal() {
  if (els.modalBack.hidden) return;
  els.modalBack.hidden = true;
  document.body.classList.remove('modal-open');
  els.modal.replaceChildren();
  const trigger = modalTrigger;
  modalTrigger = null;
  if (trigger && document.contains(trigger) && typeof trigger.focus === 'function') {
    try { trigger.focus(); } catch (err) { /* ignore */ }
  }
}

function handleModalKeys(event) {
  if (els.modalBack.hidden) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeModal();
    return;
  }
  if (event.key !== 'Tab') return;
  const items = focusableInModal();
  if (!items.length) {
    event.preventDefault();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !els.modal.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

/* ------------------------------------------------------------------ audio */

function ensureAudio() {
  if (!audioCtx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try { audioCtx = new Ctor(); } catch (err) { return null; }
  }
  if (audioCtx.state === 'suspended' && audioCtx.resume) {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function beep(kind) {
  if (!state.settings.sound) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = kind === 'done' ? 880 : 520;
    const t0 = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.07, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.18);
    osc.onended = () => {
      try { osc.disconnect(); gain.disconnect(); } catch (err) { /* ignore */ }
    };
  } catch (err) { /* ignore */ }
}

function burst(target) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  target.classList.remove('flash');
  void target.offsetWidth;
  target.classList.add('flash');
  const box = els.confetti;
  box.replaceChildren();
  const colors = ['var(--iq-cyan)', 'var(--iq-gold)', 'var(--iq-mint)', 'var(--iq-violet)'];
  for (let i = 0; i < 18; i += 1) {
    const bit = document.createElement('i');
    bit.style.background = colors[i % colors.length];
    bit.style.left = `${40 + Math.random() * 20}%`;
    bit.style.setProperty('--dx', `${Math.round(Math.random() * 240 - 120)}px`);
    bit.style.setProperty('--dy', `${Math.round(Math.random() * -160 - 40)}px`);
    bit.style.animationDelay = `${Math.round(Math.random() * 80)}ms`;
    box.appendChild(bit);
  }
  setTimeout(() => box.replaceChildren(), 1000);
}

/* ------------------------------------------------------------------ rendering */

const SLOT_LABEL = {
  done: 'slotDone',
  now: 'slotNow',
  missed: 'slotMissed',
  upcoming: 'slotUpcoming'
};
const STATUS_LABEL = {
  ok: 'statusOk',
  early: 'statusEarly',
  late: 'statusLate'
};

function updateRing(timeline) {
  const next = timeline.next;
  els.nextTime.textContent = formatHM(next.slot);

  if (timeline.state === 'due') {
    els.countdown.textContent = t('countdownNow');
  } else {
    const ms = Math.max(0, timeline.diffMs);
    const hh = Math.floor(ms / 3600000);
    const mm = Math.floor((ms % 3600000) / 60000);
    const ss = Math.floor((ms % 60000) / 1000);
    els.countdown.textContent = fillTemplate(
      t(hh ? 'countdownFormat' : 'countdownFormatShort'),
      { h: hh, m: pad(mm), s: pad(ss) }
    );
  }

  const stateKey = timeline.state === 'due'
    ? 'stateDue'
    : timeline.state === 'urgent'
      ? 'stateUrgent'
      : 'stateWaiting';
  els.ringState.textContent = t(stateKey);
  els.app.dataset.state = timeline.state;

  els.ringProgress.style.strokeDashoffset = (100 - timeline.progressPct).toFixed(2);
  els.ringMeta.textContent = fillTemplate(t('ringMeta'), {
    n: timeline.slotNumber,
    tol: state.settings.tolerance
  });

  els.statToday.textContent = String(timeline.todayCount);
  els.statLeft.textContent = String(timeline.left);
  els.statSlot.textContent = String(timeline.slotNumber);
}

function renderSlots(timeline, force = false) {
  els.slotRange.textContent = fillTemplate(t('slotRange'), {
    start: state.settings.start,
    end: state.settings.end,
    n: state.settings.slots
  });
  const signature = timeline.slots.map((slot) => slot.state).join('|') + '|' + getLang();
  if (!force && signature === lastSlotSig) return;
  lastSlotSig = signature;

  const fragment = document.createDocumentFragment();
  timeline.slots.forEach((slot, index) => {
    const label = fillTemplate(t('slotLabel'), {
      n: index + 1,
      time: formatHM(slot.time),
      state: t(SLOT_LABEL[slot.state] || 'slotUpcoming')
    });
    const cell = h('div', {
      class: 'iq-slot',
      role: 'listitem',
      dataset: { state: slot.state },
      'aria-label': label,
      title: label
    }, [
      h('span', { text: formatHM(slot.time) }),
      h('small', { text: String(index + 1) })
    ]);
    fragment.appendChild(cell);
  });
  els.slots.replaceChildren(fragment);
}

function renderHistory(now = new Date()) {
  const todayKey = dayKey(now);
  const list = entriesForDay(state.entries, todayKey);
  els.history.replaceChildren();

  if (!list.length) {
    els.history.appendChild(h('div', { class: 'iq-empty' }, [
      h('span', { class: 'iq-empty__icon', 'aria-hidden': 'true' }, [icon('calendar')]),
      h('strong', { text: t('historyEmpty') }),
      h('span', { text: t('historyEmptyHint') })
    ]));
    els.clearBtn.hidden = true;
    return;
  }

  els.clearBtn.hidden = false;
  const fragment = document.createDocumentFragment();
  list.forEach((entry, index) => {
    const statusKey = STATUS_LABEL[entry.status] || 'statusOk';
    const rowLabel = fillTemplate(t('historyRowAria'), { time: entry.time, status: t(statusKey) });
    const row = h('div', {
      class: 'iq-hrow',
      role: 'group',
      'aria-label': rowLabel,
      dataset: { id: entry.id }
    }, [
      h('span', { class: 'iq-hrow__num', text: `#${list.length - index}` }),
      h('span', { class: 'iq-hrow__time', text: entry.time }),
      h('span', { class: 'iq-hrow__tag', dataset: { status: entry.status }, text: t(statusKey) }),
      iconButton('edit', t('historyEdit'), 'iq-rowbtn', { dataset: { action: 'edit', id: entry.id } }),
      iconButton('trash', t('historyDelete'), 'iq-rowbtn iq-rowbtn--del', { dataset: { action: 'delete', id: entry.id } })
    ]);
    fragment.appendChild(row);
  });
  els.history.appendChild(fragment);
}

function renderChart(now = new Date()) {
  const days = weekCounts(state.entries, now, 7);
  const max = Math.max(1, ...days.map((day) => day.count));
  const average = weekAverage(state.entries, now).toFixed(1);
  els.weekAvg.textContent = fillTemplate(t('weekAvg'), { n: average });
  els.weekAvg.setAttribute('aria-label', fillTemplate(t('weekAvgLabel'), { n: average }));

  const todayKey = dayKey(now);
  const fragment = document.createDocumentFragment();
  days.forEach((day) => {
    const weekdayIndex = day.date.getDay();
    const shortName = t(`weekday${weekdayIndex}`);
    const longName = t(`day${weekdayIndex}`);
    const column = h('div', {
      class: 'iq-barcol',
      role: 'img',
      'aria-label': fillTemplate(t('weekBarAria'), { day: longName, n: day.count })
    }, [
      h('b', { text: day.count ? String(day.count) : '' }),
      h('div', {
        class: 'iq-bar' + (day.key === todayKey ? ' iq-bar--today' : ''),
        style: `height:${Math.max(4, Math.round((day.count / max) * 84))}px`
      }),
      h('span', { text: shortName })
    ]);
    fragment.appendChild(column);
  });
  els.chart.replaceChildren(fragment);
}

function renderAll() {
  const now = new Date();
  const timeline = buildTimeline(now, state.settings, state.entries);
  lastDay = dayKey(now);
  updateRing(timeline);
  renderSlots(timeline, true);
  renderHistory(now);
  renderChart(now);
  updateUndoUi();
}

/* ------------------------------------------------------------------ actions */

function mark() {
  const now = new Date();
  const target = chooseMarkTarget(now, state.settings, state.entries);
  if (target.allSlotsDone) {
    showToast(t('allSlotsDone'));
    return;
  }
  ensureAudio();
  captureUndo();
  const entry = createEntry(now, target, state.settings.tolerance);
  state.entries.push(entry);
  save();
  beep('done');
  try { if (navigator.vibrate) navigator.vibrate(70); } catch (err) { /* ignore */ }
  burst(els.markBtn);
  renderAll();
  const message = entry.status === 'ok'
    ? t('registeredOk')
    : entry.status === 'early'
      ? t('registeredEarly')
      : t('registeredLate');
  showToast(message, { undo: true });
}

function deleteEntry(id) {
  const index = state.entries.findIndex((entry) => entry.id === id);
  if (index < 0) return;
  captureUndo();
  state.entries.splice(index, 1);
  save();
  renderAll();
  showToast(t('editDeleted'), { undo: true });
}

function clearToday() {
  const today = dayKey(new Date());
  const remaining = state.entries.filter((entry) => dayKey(new Date(entry.ts)) !== today);
  if (remaining.length === state.entries.length) return;
  captureUndo();
  state.entries = remaining;
  save();
  renderAll();
  showToast(t('historyCleared'), { undo: true });
}

/* ------------------------------------------------------------------ modals: edit / confirm / settings */

function openEditModal(id) {
  const entry = state.entries.find((item) => item.id === id);
  if (!entry) return;
  const slotTime = entry.slotTs ? formatHM(new Date(entry.slotTs)) : '—';
  const recordedTime = formatHM(new Date(entry.ts));
  const timeInput = input('editTime', 'time', entry.time, { 'data-autofocus': '', required: true });

  const form = h('form', { novalidate: true }, [
    h('div', { class: 'iq-form-grid' }, [field(t('editTimeLabel'), timeInput, true)]),
    h('div', { class: 'iq-modal__actions' }, [
      button('trash', t('editDelete'), 'iq-btn iq-btn--danger', {
        on: { click: () => { closeModal(); deleteEntry(id); } }
      }),
      button(null, t('cancel'), 'iq-btn', { on: { click: closeModal } }),
      button(null, t('save'), 'iq-btn iq-btn--primary', { type: 'submit' })
    ])
  ]);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const updated = updateEntryTime(entry, timeInput.value, state.settings.tolerance);
    if (!updated) return;
    captureUndo();
    const index = state.entries.findIndex((item) => item.id === id);
    if (index >= 0) state.entries[index] = updated;
    save();
    closeModal();
    renderAll();
    showToast(t('editSaved'));
  });

  openModal(h('div', {}, [
    h('h2', { id: 'modalTitle', text: t('editTitle') }),
    h('p', { class: 'iq-modal__lead', text: fillTemplate(t('editLead'), { slot: slotTime, time: recordedTime }) }),
    form
  ]));
}

function openConfirmModal({ title, text, confirmText, onConfirm }) {
  const content = h('div', {}, [
    h('h2', { id: 'modalTitle', text: title }),
    h('p', { class: 'iq-modal__lead', text }),
    h('div', { class: 'iq-modal__actions' }, [
      button(null, t('cancel'), 'iq-btn', { 'data-autofocus': '', on: { click: closeModal } }),
      button(null, confirmText, 'iq-btn iq-btn--danger', {
        on: { click: () => { closeModal(); onConfirm(); } }
      })
    ])
  ]);
  openModal(content);
}

function openClearModal() {
  openConfirmModal({
    title: t('clearConfirmTitle'),
    text: t('clearConfirmText'),
    confirmText: t('clearConfirmOk'),
    onConfirm: clearToday
  });
}

function notificationSupport() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'default';
}

function triggerImport() {
  els.importInput.value = '';
  els.importInput.click();
}

function exportData() {
  const now = new Date();
  const data = serializeBackup(state.settings, state.entries, now.getTime());
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = h('a', { href: url, download: `iqos-timer-backup-${dayKey(now)}.json` });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(t('backupExported'));
}

async function importFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const result = validateBackup(text);
    if (!result.ok) {
      showToast(t('backupInvalid'), { duration: 3200 });
      return;
    }
    if (!result.data.entries.length) {
      showToast(t('backupEmpty'), { duration: 3200 });
      return;
    }
    captureUndo();
    state.settings = result.data.settings;
    state.entries = result.data.entries;
    save();
    closeModal();
    renderAll();
    showToast(t('backupImported'), { undo: true });
  } catch (err) {
    showToast(t('backupInvalid'), { duration: 3200 });
  }
}

async function saveSettingsFromForm() {
  const startEl = $('setStart');
  const endEl = $('setEnd');
  const slotsEl = $('setSlots');
  const tolEl = $('setTol');
  const soundEl = $('setSound');
  const notifyEl = $('setNotify');
  if (!startEl || !endEl || !slotsEl || !tolEl || !soundEl || !notifyEl) return;
  if (settingsBusy) return;
  settingsBusy = true;
  try {
    const next = normalizeSettings({
      start: startEl.value,
      end: endEl.value,
      slots: slotsEl.value,
      tolerance: tolEl.value,
      sound: soundEl.checked,
      notify: notifyEl.checked
    });
    let note = '';
    if (next.notify) {
      const support = notificationSupport();
      if (support === 'unsupported') {
        next.notify = false;
        note = t('setNotifyUnsupported');
      } else if (support === 'denied') {
        next.notify = false;
        note = t('setNotifyDenied');
      } else if (support === 'default') {
        try {
          const result = await Notification.requestPermission();
          if (result !== 'granted') {
            next.notify = false;
            note = result === 'denied' ? t('setNotifyDenied') : t('setNotifyHint');
          }
        } catch (err) {
          next.notify = false;
          note = t('setNotifyHint');
        }
      }
    }
    state.settings = next;
    save();
    closeModal();
    renderAll();
    showToast(note || t('settingsSaved'), { duration: note ? 4200 : 2200 });
  } finally {
    settingsBusy = false;
  }
}

function openSettingsModal() {
  const s = state.settings;
  const startInput = input('setStart', 'time', s.start, { 'data-autofocus': '' });
  const endInput = input('setEnd', 'time', s.end);
  const slotsInput = input('setSlots', 'number', s.slots, {
    min: MIN_SLOTS, max: MAX_SLOTS, step: 1, inputmode: 'numeric'
  });
  const tolInput = input('setTol', 'number', s.tolerance, {
    min: 0, max: MAX_TOLERANCE, step: 1, inputmode: 'numeric'
  });
  const grid = h('div', { class: 'iq-form-grid' }, [
    field(t('setStart'), startInput),
    field(t('setEnd'), endInput),
    field(t('setSlots'), slotsInput),
    field(t('setTolerance'), tolInput)
  ]);
  const switches = h('div', { class: 'iq-switches' }, [
    switchControl('setSound', t('setSound'), s.sound, 'volume'),
    switchControl('setNotify', t('setNotify'), s.notify, 'bell')
  ]);
  const support = notificationSupport();
  const hintText = support === 'unsupported'
    ? t('setNotifyUnsupported')
    : support === 'denied'
      ? t('setNotifyDenied')
      : t('setNotifyHint');
  const hint = h('p', {
    class: 'iq-modal__hint' + (support === 'default' ? '' : ' iq-modal__hint--warn'),
    text: hintText
  });
  const backupRow = h('div', { class: 'iq-backup-row' }, [
    button('download', t('exportJson'), 'iq-btn', { on: { click: exportData } }),
    button('upload', t('importJson'), 'iq-btn', { on: { click: triggerImport } })
  ]);
  const resetRow = h('div', { class: 'iq-modal__actions iq-modal__actions--split' }, [
    button('undo', t('resetSettings'), 'iq-btn iq-btn--ghost', {
      on: {
        click: () => {
          startInput.value = DEFAULT_SETTINGS.start;
          endInput.value = DEFAULT_SETTINGS.end;
          slotsInput.value = String(DEFAULT_SETTINGS.slots);
          tolInput.value = String(DEFAULT_SETTINGS.tolerance);
          $('setSound').checked = DEFAULT_SETTINGS.sound;
          $('setNotify').checked = DEFAULT_SETTINGS.notify;
        }
      }
    })
  ]);
  const actions = h('div', { class: 'iq-modal__actions' }, [
    button(null, t('cancel'), 'iq-btn', { on: { click: closeModal } }),
    button(null, t('save'), 'iq-btn iq-btn--primary', { type: 'submit' })
  ]);

  const form = h('form', { novalidate: true }, [grid, switches, hint, backupRow, resetRow, actions]);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    saveSettingsFromForm();
  });

  openModal(h('div', {}, [
    h('h2', { id: 'modalTitle', text: t('settingsTitle') }),
    h('p', { class: 'iq-modal__lead', text: t('settingsLead') }),
    form
  ]));
}

/* ------------------------------------------------------------------ notifications & tick */

function checkNotify(timeline) {
  if (!state.settings.notify) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const next = timeline.next;
  if (!next || timeline.state !== 'due') return;
  if (state.lastNotifiedSlot === next.iso) return;
  state.lastNotifiedSlot = next.iso;
  save();
  try {
    new Notification(t('notificationTitle'), {
      body: t('notificationBody'),
      icon: './icons/icon-192.png',
      tag: 'iqos-slot'
    });
  } catch (err) { /* ignore */ }
  beep('done');
}

function tick() {
  const now = new Date();
  if (dayKey(now) !== lastDay) {
    renderAll();
    return;
  }
  const timeline = buildTimeline(now, state.settings, state.entries);
  updateRing(timeline);
  renderSlots(timeline, false);
  checkNotify(timeline);
}

/* ------------------------------------------------------------------ events */

function onKeydown(event) {
  handleModalKeys(event);
  if (els.modalBack.hidden === false) return;
  if (event.code !== 'Space' || event.repeat) return;
  const active = document.activeElement;
  const tag = active ? active.tagName : '';
  if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(tag) || (active && active.isContentEditable)) return;
  event.preventDefault();
  mark();
}

function bindEvents() {
  els.markBtn.addEventListener('click', mark);
  els.undoBtn.addEventListener('click', undoLast);
  els.settingsBtn.addEventListener('click', openSettingsModal);
  els.clearBtn.addEventListener('click', openClearModal);

  els.history.addEventListener('click', (event) => {
    const actionBtn = event.target.closest('button[data-action]');
    if (actionBtn) {
      event.stopPropagation();
      const id = actionBtn.dataset.id;
      if (actionBtn.dataset.action === 'delete') deleteEntry(id);
      else openEditModal(id);
      return;
    }
    const row = event.target.closest('.iq-hrow');
    if (row && row.dataset.id) openEditModal(row.dataset.id);
  });

  els.modalBack.addEventListener('click', (event) => {
    if (event.target === els.modalBack) closeModal();
  });

  els.importInput.addEventListener('change', () => {
    const file = els.importInput.files && els.importInput.files[0];
    els.importInput.value = '';
    importFile(file);
  });

  document.addEventListener('keydown', onKeydown);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderAll();
  });
  window.addEventListener('pagehide', () => {
    if (audioCtx) {
      try { audioCtx.close(); } catch (err) { /* ignore */ }
      audioCtx = null;
    }
  });
  window.addEventListener('project:langchange', (event) => {
    const lang = event && event.detail && event.detail.lang;
    if (lang) setLang(lang);
    applyStatic(document);
    renderAll();
  });
}

/* ------------------------------------------------------------------ init */

function init() {
  const shellLang = window.ProjectShell && typeof window.ProjectShell.getLang === 'function'
    ? window.ProjectShell.getLang()
    : detectLang();
  initLang(shellLang);
  applyStatic(document);

  loadState();
  bindEvents();
  renderAll();
  initGlass(document);

  if (!storageOk && !storageWarned) {
    storageWarned = true;
    showToast(t('storageUnavailable'), { duration: 4500 });
  }

  setInterval(tick, 1000);

  window.__iqos = {
    storageKey: STATE_KEY,
    getState: () => ({
      settings: { ...state.settings },
      entries: state.entries.map((entry) => ({ ...entry })),
      lastNotifiedSlot: state.lastNotifiedSlot
    }),
    getTimeline: () => buildTimeline(new Date(), state.settings, state.entries),
    mark,
    undo: undoLast,
    renderAll,
    openSettings: openSettingsModal
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
