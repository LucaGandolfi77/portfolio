/* Hourly Wellness — controller (ES module). */

import {
  BREAK_SECONDS,
  TOTAL_CYCLES,
  STORAGE_KEYS,
  breathingSnapshot,
  orbScale,
  nextReminder,
  countdownParts,
  pad2,
  normalizeSettings,
  normalizeStats,
  emptyStats,
  computeStreak,
  todayBreaks,
  recordBreak,
  weekDays,
  weeklyActiveDays,
  weeklyBreaks,
  totalMinutes
} from './js/wellness-core.js';
import { detectLang, initLang, setLang, getLang, t, applyStatic } from './js/i18n.js';
import { createNotifier, notificationSupport, currentPermission } from './js/notifications.js';

const $ = (id) => document.getElementById(id);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const RING_CIRCUMFERENCE = 2 * Math.PI * 88;
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (e) { return fallback; }
}

function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
}

const state = {
  tab: 'home',
  settings: normalizeSettings(null),
  stats: emptyStats(),
  session: null,
  notifier: null,
  lastCompletion: null,
  installEvent: null,
  activeLayer: null,
  layerReturnFocus: null,
  countdownTimer: 0
};

/* ------------------------------------------------------------------ helpers */

function dateLocale() { return getLang() === 'it' ? 'it-IT' : 'en-GB'; }

function formatTime(parts) {
  const hours = Math.floor(parts.minutes / 60);
  const minutes = parts.minutes % 60;
  if (hours > 0) return `${hours}h ${pad2(minutes)}m`;
  return `${parts.minutes}m ${pad2(parts.seconds)}s`;
}

function formatLastBreak(value) {
  if (!value) return t('never');
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return t('never');
  try {
    return d.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' });
  } catch (e) {
    return d.toLocaleDateString();
  }
}

function formatWeekday(timestamp) {
  try {
    return new Intl.DateTimeFormat(dateLocale(), { weekday: 'short' }).format(new Date(timestamp)).replace(/\./g, '');
  } catch (e) {
    return new Date(timestamp).toLocaleDateString();
  }
}

function formatMinutes(n) {
  return t('minutesValue', { n });
}

function toast(message) {
  const box = $('toasts');
  if (!box || !message) return;
  while (box.children.length >= 3) box.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'hw-toast';
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 320);
  }, 2800);
}

/* -------------------------------------------------------------------- sound */

const Sound = {
  ctx: null,
  ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctx) return null;
    try { this.ctx = new Ctx(); } catch (e) { this.ctx = null; }
    return this.ctx;
  },
  async resume() {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') { try { await ctx.resume(); } catch (e) {} }
    return ctx;
  },
  tone(freq, duration = 0.16, gain = 0.04, delay = 0, type = 'sine') {
    if (!state.settings.sound) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      vol.gain.setValueAtTime(0.0001, start);
      vol.gain.exponentialRampToValueAtTime(gain, start + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(vol).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    } catch (e) { /* audio is optional */ }
  },
  play(kind) {
    if (!state.settings.sound) return;
    this.resume().then(() => {
      if (kind === 'start') { this.tone(523.25, 0.22, 0.035); this.tone(659.25, 0.3, 0.03, 0.16); }
      else if (kind === 'inhale') this.tone(440, 0.12, 0.022, 0, 'sine');
      else if (kind === 'exhale') this.tone(329.63, 0.18, 0.024, 0, 'sine');
      else if (kind === 'complete') { this.tone(523.25, 0.28, 0.04); this.tone(659.25, 0.3, 0.035, 0.16); this.tone(783.99, 0.42, 0.03, 0.32); }
      else if (kind === 'pause') this.tone(392, 0.1, 0.02);
    });
  }
};

/* ------------------------------------------------------------ render: home */

function currentStreak() { return computeStreak(state.stats.log, new Date()); }

function renderHome() {
  const streak = currentStreak();
  const minutes = totalMinutes(state.stats);
  $('today-breaks').textContent = String(todayBreaks(state.stats.log, new Date()));
  $('home-streak').textContent = String(streak);
  $('hero-streak').textContent = String(streak);
  $('home-total-breaks').textContent = String(state.stats.totalBreaks || 0);
  $('home-minutes').textContent = formatMinutes(minutes);
  const label = $('home-orb-label');
  const sub = $('home-orb-sub');
  if (label) label.textContent = t('orbIdleTitle');
  if (sub) sub.textContent = t('orbIdleSub');
  const orb = $('home-orb');
  if (orb) {
    orb.setAttribute('aria-label', t('orbAriaIdle'));
    orb.style.setProperty('--orb-scale', '1');
    orb.style.setProperty('--orb-glow', '0.5');
  }
}

/* ----------------------------------------------------------- render: stats */

function renderStats() {
  const now = new Date();
  const streak = computeStreak(state.stats.log, now);
  $('stat-streak').textContent = String(streak);
  $('stat-total-breaks').textContent = String(state.stats.totalBreaks || 0);
  $('stat-minutes').textContent = formatMinutes(totalMinutes(state.stats));
  $('stat-last-break').textContent = formatLastBreak(state.stats.lastBreak);

  const days = weekDays(state.stats.log, now);
  const grid = $('week-grid');
  if (grid) {
    grid.innerHTML = '';
    for (const day of days) {
      const cell = document.createElement('div');
      cell.className = 'hw-day' + (day.count > 0 ? ' has-breaks' : '') + (day.isToday ? ' is-today' : '');
      const date = new Date(day.date);
      const name = formatWeekday(day.date);
      const label = `${name} ${date.getDate()}: ${day.count > 0 ? t('breakCount', { n: day.count }) : t('never')}`;
      cell.setAttribute('aria-label', label);
      cell.title = label;
      const nameEl = document.createElement('span');
      nameEl.className = 'hw-day__name';
      nameEl.textContent = day.isToday ? t('today') : name;
      const dot = document.createElement('span');
      dot.className = 'hw-day__dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = day.count > 0 ? String(day.count) : '·';
      const count = document.createElement('span');
      count.className = 'hw-day__count';
      count.setAttribute('aria-hidden', 'true');
      count.textContent = day.count > 0 ? t('breakCount', { n: day.count }) : '';
      cell.append(nameEl, dot, count);
      grid.appendChild(cell);
    }
  }
  const active = weeklyActiveDays(days);
  const breaks = weeklyBreaks(days);
  const summary = $('week-summary');
  if (summary) summary.textContent = t('weekSummary', { active, breaks });
  const empty = $('week-empty');
  if (empty) empty.hidden = breaks > 0;
}

/* -------------------------------------------------------- render: settings */

function renderNotifications() {
  const status = currentPermission();
  const statusEl = $('notification-status');
  const enable = $('notifications-enable');
  const test = $('notifications-test');
  const note = $('notification-note');
  const map = { granted: 'statusGranted', denied: 'statusDenied', default: 'statusDefault', unsupported: 'statusUnsupported' };
  if (statusEl) statusEl.textContent = t(map[status] || 'statusDefault');
  if (enable) {
    enable.hidden = status !== 'default';
    enable.disabled = status === 'unsupported';
  }
  if (test) test.hidden = status !== 'granted';
  if (note) {
    if (status === 'denied') { note.textContent = t('reminderDenied'); note.hidden = false; }
    else if (status === 'unsupported') { note.textContent = t('reminderUnsupported'); note.hidden = false; }
    else { note.hidden = true; note.textContent = ''; }
  }
}

function renderReminderCard() {
  const card = $('reminder-card');
  if (!card) return;
  const dismissed = readJSON(STORAGE_KEYS.promptDismissed, false) === true;
  const show = notificationSupport() && currentPermission() === 'default' && !dismissed && !state.session;
  card.hidden = !show;
}

function renderSettings() {
  $$('input[name="frequency"]').forEach((input) => { input.checked = input.value === state.settings.frequency; });
  const sound = $('sound-toggle');
  if (sound) sound.checked = !!state.settings.sound;
  renderNotifications();
  renderReminderCard();
}

/* -------------------------------------------------------------- tabs/render */

function renderTabs() {
  for (const button of $$('#tabs [data-tab]')) {
    const active = button.dataset.tab === state.tab;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    button.classList.toggle('active', active);
  }
  for (const panel of $$('[data-panel]')) {
    panel.hidden = panel.dataset.panel !== state.tab;
  }
}

function renderAll() {
  applyStatic(document);
  renderTabs();
  renderHome();
  renderStats();
  renderSettings();
  updateCountdown();
  if (state.activeLayer === $('completeModal') && state.lastCompletion) renderCompletionCopy();
}

function switchTab(tab, silent = false) {
  if (!['home', 'stats', 'settings'].includes(tab)) return;
  state.tab = tab;
  renderTabs();
  if (tab === 'stats') renderStats();
  if (tab === 'settings') renderSettings();
  if (tab === 'home') { renderHome(); renderReminderCard(); }
  if (!silent) {
    try { history.replaceState(null, '', '#' + tab); } catch (e) {}
  }
}

/* --------------------------------------------------------------- countdown */

function updateCountdown() {
  const off = state.settings.frequency === 'off';
  const now = new Date();
  const next = nextReminder(now, state.settings.frequency);
  const ms = next ? Math.max(0, next.getTime() - now.getTime()) : 0;
  const time = formatTime(countdownParts(ms));
  const hero = $('hero-countdown');
  const chip = $('home-countdown-chip');
  const inSession = !!state.session;
  if (hero) {
    hero.textContent = inSession
      ? (state.session.paused ? t('pausedChip') : t('inSession'))
      : off ? t('remindersOff') : t('nextBreakIn', { time });
  }
  if (chip) chip.textContent = off ? t('remindersOff') : t('nextBreakShort', { time });
}

/* ----------------------------------------------------------------- dialogs */

function focusableIn(layer) {
  return $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', layer)
    .filter((el) => !el.hidden && el.offsetParent !== null);
}

function openLayer(layer, initialFocus, returnFocus) {
  if (!layer) return;
  state.layerReturnFocus = returnFocus || document.activeElement;
  state.activeLayer = layer;
  layer.hidden = false;
  requestAnimationFrame(() => layer.classList.add('on'));
  layer.classList.add('on');
  document.body.classList.add('hw-modal-open');
  const target = typeof initialFocus === 'string' ? $(initialFocus) : initialFocus;
  setTimeout(() => { try { (target || focusableIn(layer)[0])?.focus({ preventScroll: true }); } catch (e) {} }, 30);
}

function closeLayer(layer, restore = true) {
  if (!layer) return;
  layer.classList.remove('on');
  layer.hidden = true;
  if (state.activeLayer === layer) state.activeLayer = null;
  if (!state.activeLayer) {
    document.body.classList.remove('hw-modal-open');
    const back = state.layerReturnFocus;
    state.layerReturnFocus = null;
    if (restore && back && typeof back.focus === 'function') {
      try { back.focus({ preventScroll: true }); } catch (e) {}
    }
  }
}

function bindGlobalKeys() {
  document.addEventListener('keydown', (event) => {
    const layer = state.activeLayer;
    if (!layer) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (layer.id === 'focusOverlay') endSession(true);
      else if (layer.id === 'resetModal') closeLayer(layer);
      else if (layer.id === 'completeModal') closeLayer(layer);
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusableIn(layer);
    if (!items.length) { event.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !layer.contains(document.activeElement))) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !layer.contains(document.activeElement))) {
      event.preventDefault(); first.focus();
    }
  });
}

/* ---------------------------------------------------------- session engine */

function showPausedUi() {
  const paused = !!(state.session && state.session.paused);
  const pauseLabel = $('focus-pause-label');
  const pauseIcon = $('focus-pause-icon');
  if (pauseLabel) pauseLabel.textContent = t(paused ? 'resume' : 'pause');
  if (pauseIcon) pauseIcon.setAttribute('href', paused ? '#i-play' : '#i-pause');
  const cycle = $('focus-cycle');
  if (cycle && paused) cycle.textContent = t('sessionPaused');
  const orb = $('focus-orb');
  if (orb) orb.classList.toggle('is-paused', paused);
}

function renderFocus(snapshot) {
  const layer = $('focusOverlay');
  if (!layer) return;
  const progress = $('focus-orb-progress');
  if (progress) progress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * snapshot.progress);
  const orb = $('focus-orb');
  if (orb) {
    orb.style.setProperty('--orb-scale', reduceMotion ? '1' : orbScale(snapshot).toFixed(3));
    orb.style.setProperty('--orb-glow', (0.38 + 0.3 * (1 - Math.abs(snapshot.phaseProgress - 0.5) * 2)).toFixed(3));
    orb.setAttribute('aria-valuemax', String(BREAK_SECONDS));
    orb.setAttribute('aria-valuenow', String(Math.max(0, Math.ceil(snapshot.remainingSeconds))));
  }
  const phase = $('focus-phase');
  const phaseTime = $('focus-phase-time');
  const remaining = $('focus-remaining');
  const cycle = $('focus-cycle');
  if (phase) phase.textContent = t(snapshot.phase === 'inhale' ? 'orbInhale' : 'orbExhale');
  if (phaseTime) phaseTime.textContent = t('secondsUnit', { n: snapshot.phaseRemainingSeconds });
  if (remaining) {
    const total = Math.max(0, snapshot.remainingSeconds);
    remaining.textContent = t('remainingLabel', { time: `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}` });
  }
  if (cycle) cycle.textContent = t('cycleLabel', { current: snapshot.cycleIndex + 1, total: snapshot.totalCycles });
  const label = $('home-orb-label');
  if (label && layer.hidden) label.textContent = t('orbIdleTitle');
}

function elapsedMs(now = Date.now()) {
  const s = state.session;
  if (!s) return 0;
  const end = s.paused ? s.pausedAt : now;
  return Math.max(0, end - s.startedAt - s.pausedTotal);
}

function clearSessionTimers() {
  const s = state.session;
  if (!s) return;
  if (s.timeoutId) { clearTimeout(s.timeoutId); s.timeoutId = 0; }
  if (s.rafId) { cancelAnimationFrame(s.rafId); s.rafId = 0; }
}

function scheduleCompletion() {
  const s = state.session;
  if (!s || s.paused) return;
  if (s.timeoutId) { clearTimeout(s.timeoutId); s.timeoutId = 0; }
  const remaining = Math.max(0, BREAK_SECONDS * 1000 - elapsedMs(Date.now()));
  s.timeoutId = setTimeout(() => {
    s.timeoutId = 0;
    if (state.session === s && !s.paused) finishSession();
  }, remaining + 40);
}

function sessionFrame() {
  const s = state.session;
  if (!s || !s.active) return;
  if (!s.paused) {
    const snapshot = breathingSnapshot(elapsedMs(Date.now()), BREAK_SECONDS);
    if (snapshot.done) { finishSession(); return; }
    renderFocus(snapshot);
    if (snapshot.phase !== s.lastPhase) {
      s.lastPhase = snapshot.phase;
      Sound.play(snapshot.phase);
    }
  }
  s.rafId = requestAnimationFrame(sessionFrame);
}

function startSession() {
  if (state.session) return;
  Sound.resume();
  Sound.play('start');
  const now = Date.now();
  const session = {
    active: true, paused: false,
    startedAt: now, pausedAt: 0, pausedTotal: 0,
    timeoutId: 0, rafId: 0, lastPhase: ''
  };
  state.session = session;
  const overlay = $('focusOverlay');
  openLayer(overlay, '#focus-pause', $('start-break'));
  renderReminderCard();
  const snapshot = breathingSnapshot(0, BREAK_SECONDS);
  renderFocus(snapshot);
  showPausedUi();
  scheduleCompletion();
  session.rafId = requestAnimationFrame(sessionFrame);
  updateCountdown();
}

function togglePause() {
  const s = state.session;
  if (!s || !s.active) return;
  if (s.paused) {
    s.pausedTotal += Date.now() - s.pausedAt;
    s.paused = false;
    s.pausedAt = 0;
    s.lastPhase = '';
    showPausedUi();
    Sound.play('start');
    scheduleCompletion();
    s.rafId = requestAnimationFrame(sessionFrame);
  } else {
    s.paused = true;
    s.pausedAt = Date.now();
    clearSessionTimers();
    const snapshot = breathingSnapshot(elapsedMs(s.pausedAt), BREAK_SECONDS);
    renderFocus(snapshot);
    showPausedUi();
    Sound.play('pause');
  }
  updateCountdown();
}

function closeFocusOverlay() {
  const overlay = $('focusOverlay');
  if (overlay) {
    overlay.classList.remove('on');
    overlay.hidden = true;
  }
  if (state.activeLayer === overlay) state.activeLayer = null;
  document.body.classList.remove('hw-modal-open');
}

function resetFocusOrb() {
  const orb = $('focus-orb');
  const progress = $('focus-orb-progress');
  if (orb) {
    orb.style.setProperty('--orb-scale', '1');
    orb.style.setProperty('--orb-glow', '0.5');
    orb.classList.remove('is-paused');
    orb.setAttribute('aria-valuenow', String(BREAK_SECONDS));
  }
  if (progress) progress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
  const pauseLabel = $('focus-pause-label');
  const pauseIcon = $('focus-pause-icon');
  if (pauseLabel) pauseLabel.textContent = t('pause');
  if (pauseIcon) pauseIcon.setAttribute('href', '#i-pause');
}

function endSession(early = true) {
  const s = state.session;
  if (!s) return;
  clearSessionTimers();
  state.session = null;
  closeFocusOverlay();
  resetFocusOrb();
  if (early) {
    const back = state.layerReturnFocus;
    state.layerReturnFocus = null;
    if (back && typeof back.focus === 'function') { try { back.focus({ preventScroll: true }); } catch (e) {} }
    toast(t('earlyEndToast'));
  }
  renderReminderCard();
  updateCountdown();
}

function renderCompletionCopy() {
  const info = state.lastCompletion;
  if (!info) return;
  $('complete-text').textContent = t('completedText', { streak: info.streak });
  $('complete-total').textContent = t('completedTotal', { total: info.total });
}

function finishSession() {
  const s = state.session;
  if (!s) return;
  clearSessionTimers();
  state.session = null;
  closeFocusOverlay();
  resetFocusOrb();

  const now = new Date();
  state.stats = recordBreak(state.stats, now);
  writeJSON(STORAGE_KEYS.stats, state.stats);
  state.lastCompletion = { streak: computeStreak(state.stats.log, now), total: state.stats.totalBreaks };
  renderHome();
  renderStats();
  renderReminderCard();
  renderCompletionCopy();
  Sound.play('complete');
  openLayer($('completeModal'), '#complete-done', $('start-break'));
  updateCountdown();
}

/* ------------------------------------------------------------- notifications */

async function enableReminders(trigger) {
  const result = await state.notifier.requestPermission();
  renderNotifications();
  renderReminderCard();
  if (result === 'granted') toast(t('reminderGranted'));
  else if (result === 'unsupported') toast(t('reminderUnsupported'));
  else if (result === 'denied') toast(t('reminderDenied'));
  if (trigger && typeof trigger.focus === 'function') { try { trigger.focus(); } catch (e) {} }
}

function dismissReminderPrompt() {
  writeJSON(STORAGE_KEYS.promptDismissed, true);
  renderReminderCard();
}

/* ------------------------------------------------------------------- reset */

function askReset(trigger) {
  openLayer($('resetModal'), '#reset-cancel', trigger);
}

function confirmReset() {
  state.stats = emptyStats();
  state.lastCompletion = null;
  writeJSON(STORAGE_KEYS.stats, state.stats);
  closeLayer($('resetModal'));
  renderHome();
  renderStats();
  updateCountdown();
  toast(t('resetDone'));
}

/* ---------------------------------------------------------------- install UI */

function initInstall() {
  const banner = $('install-banner');
  if (!banner) return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.installEvent = event;
    if (readJSON(STORAGE_KEYS.installDismissed, false) === true) return;
    banner.hidden = false;
  });
  $('install-btn')?.addEventListener('click', async () => {
    const evt = state.installEvent;
    banner.hidden = true;
    if (!evt) return;
    state.installEvent = null;
    try {
      evt.prompt();
      await evt.userChoice;
    } catch (e) { /* ignore */ }
  });
  $('install-dismiss')?.addEventListener('click', () => {
    writeJSON(STORAGE_KEYS.installDismissed, true);
    banner.hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    banner.hidden = true;
    state.installEvent = null;
  });
}

/* -------------------------------------------------------------------- glass */

function initSheen() {
  if (typeof matchMedia !== 'function' || !matchMedia('(pointer: fine)').matches || reduceMotion) return;
  for (const el of $$('.glass')) {
    let raf = 0;
    let last = null;
    const apply = () => {
      raf = 0;
      if (!last) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      el.style.setProperty('--mx', (((last.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (((last.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
    };
    el.addEventListener('pointermove', (e) => {
      last = e;
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    el.addEventListener('pointerleave', () => {
      last = null;
      el.style.setProperty('--mx', '28%');
      el.style.setProperty('--my', '0%');
    }, { passive: true });
  }
}

/* -------------------------------------------------------------------- events */

function bindTabs() {
  const tabs = $$('#tabs [data-tab]');
  const activate = (button) => { button.focus(); switchTab(button.dataset.tab); };
  for (const button of tabs) {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
    button.addEventListener('keydown', (event) => {
      const index = tabs.indexOf(button);
      let next = null;
      if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
      else if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
      else if (event.key === 'Home') next = tabs[0];
      else if (event.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      event.preventDefault();
      activate(next);
    });
  }
}

function bindEvents() {
  $('start-break')?.addEventListener('click', startSession);
  $('focus-pause')?.addEventListener('click', togglePause);
  $('focus-end')?.addEventListener('click', () => endSession(true));
  $('focus-close')?.addEventListener('click', () => endSession(true));

  $('complete-done')?.addEventListener('click', () => closeLayer($('completeModal')));
  $('complete-view-stats')?.addEventListener('click', () => {
    closeLayer($('completeModal'), false);
    switchTab('stats');
    const back = state.layerReturnFocus;
    state.layerReturnFocus = null;
    if (back && typeof back.focus === 'function') { try { back.focus(); } catch (e) {} }
  });

  $('enable-reminders')?.addEventListener('click', (e) => enableReminders(e.currentTarget));
  $('dismiss-reminders')?.addEventListener('click', dismissReminderPrompt);
  $('notifications-enable')?.addEventListener('click', (e) => enableReminders(e.currentTarget));
  $('notifications-test')?.addEventListener('click', async () => {
    const ok = await state.notifier.sendTest();
    toast(ok ? t('testSent') : t('reminderDenied'));
  });

  $$('input[name="frequency"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.settings.frequency = input.value;
      writeJSON(STORAGE_KEYS.settings, state.settings);
      updateCountdown();
      state.notifier.refresh();
    });
  });

  $('sound-toggle')?.addEventListener('change', (e) => {
    state.settings.sound = !!e.target.checked;
    writeJSON(STORAGE_KEYS.settings, state.settings);
    if (state.settings.sound) Sound.play('start');
  });

  $('reset-stats')?.addEventListener('click', (e) => askReset(e.currentTarget));
  $('reset-stats-settings')?.addEventListener('click', (e) => askReset(e.currentTarget));
  $('reset-cancel')?.addEventListener('click', () => closeLayer($('resetModal')));
  $('reset-confirm')?.addEventListener('click', confirmReset);

  $('resetModal')?.addEventListener('click', (e) => { if (e.target === $('resetModal')) closeLayer($('resetModal')); });
  $('completeModal')?.addEventListener('click', (e) => { if (e.target === $('completeModal')) closeLayer($('completeModal')); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    updateCountdown();
    if (state.session && !state.session.paused) {
      const snap = breathingSnapshot(elapsedMs(Date.now()), BREAK_SECONDS);
      if (snap.done) finishSession();
      else { renderFocus(snap); scheduleCompletion(); }
    }
  });

  window.addEventListener('project:langchange', (event) => {
    setLang((event && event.detail && event.detail.lang) || detectLang());
    renderAll();
    if (state.session) {
      const snap = breathingSnapshot(elapsedMs(Date.now()), BREAK_SECONDS);
      renderFocus(snap);
      showPausedUi();
    }
  });
}

/* ---------------------------------------------------------------------- init */

function init() {
  initLang(detectLang());
  state.settings = normalizeSettings(readJSON(STORAGE_KEYS.settings, null));
  state.stats = normalizeStats(readJSON(STORAGE_KEYS.stats, null), new Date());

  state.notifier = createNotifier({
    getFrequency: () => state.settings.frequency,
    onStatus: () => { renderNotifications(); renderReminderCard(); }
  });

  const initialTab = ['home', 'stats', 'settings'].includes((location.hash || '').slice(1)) ? location.hash.slice(1) : 'home';
  state.tab = initialTab;

  bindTabs();
  bindEvents();
  bindGlobalKeys();
  initInstall();
  initSheen();

  renderAll();
  state.notifier.init();
  if (initialTab !== 'home') switchTab(initialTab, true);
  updateCountdown();
  state.countdownTimer = setInterval(updateCountdown, 1000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
