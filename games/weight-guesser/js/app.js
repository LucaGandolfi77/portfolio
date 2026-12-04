/*
 * PESO MASSIMO — il banco.
 *
 * Un unico controller, nessun framework. Le viste sono stringhe HTML costruite
 * intorno a uno stato di sessione piccolo e leggibile; i conti stanno in
 * engine.js, i ricordi in store.js, la carta in ticket.js.
 */

import {
  OBJECTS, CATEGORIES, MODES, ACHIEVEMENTS, STRINGS, WEIGHT_SET, RANKS,
} from './data.js';
import {
  ROUNDS_CLASSIC, ROUNDS_BALANCE, ROUNDS_DUEL, LINEUP_SIZE, LINEUP_ROUNDS,
  evaluateGuess, roundPoints, rankForScore, lineupScore, balanceScore,
  endlessTolerance, duelWinner, dailyObject, localDateKey, ticketNumber,
  formatWeight, formatDelta, formatPercent, pickObjects, seededShuffle,
  valueFromSlider, sliderFromValue, roundWeight, relativeError, clamp,
  prettyRange,
} from './engine.js';
import { createStore } from './store.js';
import { createAudio, haptic } from './audio.js';
import { shareTicket } from './ticket.js';
import { registerServiceWorker, createInstallPrompt, watchConnectivity, isIos, isStandalone } from './pwa.js';

const app = document.getElementById('app');
const views = {
  home: document.getElementById('view-home'),
  menu: document.getElementById('view-menu'),
  play: document.getElementById('view-play'),
  museum: document.getElementById('view-museum'),
};
const modalRoot = document.getElementById('modal-root');
const toastEl = document.getElementById('toast');
const curtain = document.getElementById('curtain');
const playBody = document.getElementById('play-body');

const store = createStore();
const saved = store.get();
const browserLang = (navigator.language || 'it').toLowerCase().startsWith('en') ? 'en' : 'it';
const state = {
  lang: saved.lang || browserLang,
  audioOn: saved.sound !== false,
  view: 'home',
  previousView: 'menu',
  mode: null,
  session: null,
  filter: 'all',
  tutorialQueued: false,
  transitioning: false,
  lastTick: 0,
  install: null,
  online: navigator.onLine !== false,
  lastFocus: null,
};

const audio = createAudio({ enabled: state.audioOn });
let installPrompt = null;
let toastTimer = null;

/* ── lingua e testi ───────────────────────────────────────────── */

function t(key, vars = {}) {
  const table = STRINGS[state.lang] || STRINGS.it;
  let text = table[key] ?? STRINGS.it[key] ?? key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

function nameOf(object) {
  return object.name[state.lang] || object.name.it;
}
function clueOf(object) {
  return object.clue[state.lang] || object.clue.it;
}
function storyOf(object) {
  return object.story[state.lang] || object.story.it;
}
function categoryOf(object) {
  const cat = CATEGORIES[object.category];
  return cat ? (cat[state.lang] || cat.it) : object.category;
}
function modeTitle(id) {
  const mode = MODES.find((item) => item.id === id);
  return mode ? (mode.title[state.lang] || mode.title.it) : id;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}
function formatNumber(value) {
  return new Intl.NumberFormat(state.lang === 'en' ? 'en-GB' : 'it-IT').format(value);
}
function dateLabel(date = new Date()) {
  return new Intl.DateTimeFormat(state.lang === 'en' ? 'en-GB' : 'it-IT', {
    day: '2-digit', month: 'short', year: 'numeric',
  }).format(date);
}
function dailyStreakText(n) {
  const count = Math.max(0, Number(n) || 0);
  if (state.lang === 'en') return `${count}-day streak`;
  return `${count} ${count === 1 ? 'giorno' : 'giorni'} di fila`;
}

function applyLanguage() {
  document.documentElement.lang = state.lang;
  document.title = state.lang === 'en'
    ? 'Maximum Weight — The Impossible Weighing Booth'
    : 'Peso Massimo — Il Gabinetto dei Pesi Impossibili';
  for (const node of document.querySelectorAll('[data-i18n]')) {
    const key = node.getAttribute('data-i18n');
    if (key) node.textContent = t(key);
  }
  const langBtn = document.getElementById('btn-lang');
  if (langBtn) {
    langBtn.textContent = state.lang === 'it' ? 'EN' : 'IT';
    langBtn.setAttribute('aria-label', state.lang === 'it' ? 'Switch to English' : 'Passa all’italiano');
  }
  const soundBtn = document.getElementById('btn-sound');
  if (soundBtn) {
    soundBtn.setAttribute('aria-pressed', String(state.audioOn));
    soundBtn.setAttribute('aria-label', t(state.audioOn ? 'soundOn' : 'soundOff'));
  }
  renderMenu();
  updateCounters();
  if (state.view === 'museum') renderMuseum();
  if (state.view === 'play' && state.session) renderCurrentPlay();
}

/* ── viste e sipario ─────────────────────────────────────────── */

function setView(view, { focus = true } = {}) {
  for (const [name, node] of Object.entries(views)) {
    if (!node) continue;
    node.hidden = name !== view;
  }
  state.view = view;
  app.dataset.view = view;
  updateTopbar();
  window.scrollTo({ top: 0, behavior: 'auto' });
  if (focus) {
    const heading = views[view]?.querySelector('h1, h2');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
  }
}

function updateTopbar() {
  const back = document.getElementById('btn-back');
  const museum = document.getElementById('btn-museum');
  const home = state.view === 'home';
  const inMuseum = state.view === 'museum';
  if (back) {
    back.hidden = home;
    back.setAttribute('aria-label', state.view === 'play' ? t('quit') : t('back'));
  }
  if (museum) museum.hidden = home || inMuseum;
}

function withCurtain(action) {
  if (state.transitioning) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { action(); return; }
  state.transitioning = true;
  curtain.classList.add('is-closing');
  setTimeout(() => {
    action();
    curtain.classList.remove('is-closing');
    curtain.classList.add('is-opening');
    setTimeout(() => {
      curtain.classList.remove('is-opening');
      state.transitioning = false;
    }, 420);
  }, 300);
}

function goHome() {
  if (state.view === 'play' && state.session) {
    askQuit(() => goHome());
    return;
  }
  state.session = null;
  setView('home');
}

function goMenu() {
  if (state.view === 'play' && state.session) {
    askQuit(() => goMenu());
    return;
  }
  state.session = null;
  setView('menu');
}

function openMenu() {
  withCurtain(() => {
    setView('menu');
    renderMenu();
  });
}

function openMuseum() {
  state.previousView = state.view;
  setView('museum');
  renderMuseum();
}

/* ── contatori e menu ───────────────────────────────────────── */

function unlockedCount() {
  return OBJECTS.filter((item) => store.get().museum[item.id]).length;
}

function updateCounters() {
  const count = unlockedCount();
  const total = OBJECTS.length;
  const ratio = total ? (count / total) * 100 : 0;
  for (const id of ['museum-count', 'museum-count-home', 'museum-count-menu', 'museum-count-big']) {
    const node = document.getElementById(id);
    if (node) node.textContent = `${count}/${total}`;
  }
  for (const id of ['museum-progress-menu', 'museum-progress-big']) {
    const node = document.getElementById(id);
    if (node) node.style.width = `${ratio}%`;
  }
  const best = document.getElementById('home-best');
  if (best) best.textContent = `${t('best')} ${formatNumber(store.get().stats.bestScore)}`;
}

function modeIcon(id) {
  const common = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
  const icons = {
    ticket: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v4a2 2 0 0 0 0 2v4H4v-4a2 2 0 0 0 0-2V7z" ${common}/><path d="M9 9h6M9 12h6M9 15h4" ${common}/></svg>`,
    lineup: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h12M8 12h9M8 20h11" ${common}/><circle cx="4" cy="4" r="1.4" fill="currentColor"/><circle cx="4" cy="12" r="1.4" fill="currentColor"/><circle cx="4" cy="20" r="1.4" fill="currentColor"/></svg>`,
    balance: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v16M7 21h10M4 7h16M4 7l-2 5a3 3 0 0 0 6 0L6 7M20 7l-2 5a3 3 0 0 0 6 0l-2-5" ${common}/></svg>`,
    target: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" ${common}/><circle cx="12" cy="12" r="5" ${common}/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>`,
    duel: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l5-5M20 20l-5-5M6 4l12 12M18 4L6 16" ${common}/><path d="M4 8l3-3M20 8l-3-3" ${common}/></svg>`,
    daily: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" ${common}/><path d="M8 3v4M16 3v4M3 10h18" ${common}/><circle cx="12" cy="15" r="2.4" ${common}/></svg>`,
  };
  return icons[id] || icons.ticket;
}

function renderMenu() {
  const grid = document.getElementById('mode-grid');
  if (!grid) return;
  const daily = store.dailyFor(localDateKey());
  grid.innerHTML = MODES.map((mode) => {
    const done = mode.id === 'giornaliera' && daily.played;
    const tagText = mode.tag ? (mode.tag[state.lang] || mode.tag.it) : '';
    return `<button type="button" class="mode-card${mode.id === 'giornaliera' ? ' is-daily' : ''}${done ? ' is-done' : ''}" data-mode="${mode.id}" aria-label="${escapeHtml((mode.title[state.lang] || mode.title.it) + '. ' + (mode.description[state.lang] || mode.description.it))}">
      <span class="mode-card-top">
        <span class="mode-icon">${modeIcon(mode.icon)}</span>
        <span class="mode-tag">${escapeHtml(done ? (state.lang === 'it' ? 'fatto oggi' : 'done today') : tagText)}</span>
      </span>
      <h3>${escapeHtml(mode.title[state.lang] || mode.title.it)}</h3>
      <p>${escapeHtml(mode.description[state.lang] || mode.description.it)}</p>
      <span class="mode-card-bottom">
        <span>${escapeHtml(mode.short[state.lang] || mode.short.it)}</span>
        <span class="arrow" aria-hidden="true">→</span>
      </span>
    </button>`;
  }).join('');
  grid.querySelectorAll('[data-mode]').forEach((button) => {
    button.addEventListener('click', () => startMode(button.dataset.mode));
  });
}

/* ── avvio modalità ─────────────────────────────────────────── */

function startMode(modeId) {
  if (state.transitioning) return;
  withCurtain(() => {
    audio.unlock();
    if (!store.get().settings.tutorialSeen) state.tutorialQueued = true;
    if (modeId === 'banco') startBanco();
    else if (modeId === 'filastrocca') startFilastrocca();
    else if (modeId === 'equilibrio') startEquilibrio();
    else if (modeId === 'precisione') startPrecisione();
    else if (modeId === 'duello') startDuello();
    else if (modeId === 'giornaliera') startGiornaliera();
  });
}

function setPlayHeader({ title, progress = '', score = 0, streak = 0, showStreak = false }) {
  document.getElementById('play-mode').textContent = title;
  document.getElementById('play-progress').textContent = progress;
  document.getElementById('play-score').textContent = formatNumber(score);
  const streakEl = document.getElementById('play-streak');
  if (streakEl) {
    streakEl.hidden = !showStreak;
    const b = streakEl.querySelector('b');
    if (b) b.textContent = formatNumber(streak);
  }
}

function handleSpriteErrors(root = document) {
  root.querySelectorAll('img[data-sprite]').forEach((img) => {
    if (img.dataset.bound) return;
    img.dataset.bound = '1';
    img.addEventListener('error', () => {
      img.classList.add('is-missing');
      const parent = img.parentElement;
      if (parent) parent.classList.add('has-missing-sprite');
      img.alt = '';
    }, { once: true });
  });
}

/* ── SVG della bilancia ─────────────────────────────────────── */

function scaleSVG(kind) {
  const ticks = [];
  for (let i = 0; i <= 20; i += 1) {
    const a = (-70 + (i / 20) * 140) * (Math.PI / 180);
    const inner = i % 5 === 0 ? 58 : 63;
    const x1 = 300 + Math.sin(a) * inner;
    const y1 = 132 - Math.cos(a) * inner;
    const x2 = 300 + Math.sin(a) * 69;
    const y2 = 132 - Math.cos(a) * 69;
    ticks.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#6b4a22" stroke-width="${i % 5 === 0 ? 2.2 : 1.2}" stroke-linecap="round"/>`);
  }
  const labels = [-60, -30, 0, 30, 60].map((deg, index) => {
    const a = deg * (Math.PI / 180);
    const x = 300 + Math.sin(a) * 47;
    const y = 132 - Math.cos(a) * 47;
    return `<text class="dial-num" x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="middle">${index * 5}</text>`;
  }).join('');
  const dial = `
    <g class="dial-group">
      <circle cx="300" cy="132" r="87" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="2"/>
      <circle cx="300" cy="132" r="78" fill="url(#dialGrad)" stroke="#8a5b1c" stroke-width="2"/>
      <circle cx="300" cy="132" r="72" fill="none" stroke="rgba(74,44,24,.25)" stroke-width="1"/>
      ${ticks.join('')}
      ${labels}
      <text x="300" y="190" text-anchor="middle" fill="#6b4a22" font-family="Oswald, sans-serif" font-size="10" letter-spacing="2">KG</text>
      <g class="needle-group">
        <line x1="300" y1="132" x2="300" y2="78" stroke="#7b2828" stroke-width="4" stroke-linecap="round"/>
        <line x1="300" y1="132" x2="300" y2="86" stroke="#c94a3f" stroke-width="1.4" stroke-linecap="round"/>
        <circle cx="300" cy="132" r="10" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.5"/>
        <circle cx="300" cy="132" r="3.2" fill="#3a2417"/>
      </g>
    </g>`;
  const panLeft = `
    <g class="pan-group pan-left">
      <line x1="160" y1="118" x2="160" y2="208" stroke="#7c541e" stroke-width="2"/>
      <path d="M136 208h48l-7 26h-34z" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.5"/>
      <ellipse cx="160" cy="208" rx="26" ry="7" fill="#e8bd68" stroke="#5f3c14" stroke-width="1.2"/>
      <image class="pan-object" href="" x="112" y="138" width="96" height="96" preserveAspectRatio="xMidYMid meet"/>
      <text x="160" y="256" text-anchor="middle" fill="#f2e6cf" font-family="Oswald, sans-serif" font-size="11" letter-spacing="1.5">?</text>
    </g>`;
  const panRight = `
    <g class="pan-group pan-right">
      <line x1="440" y1="118" x2="440" y2="208" stroke="#7c541e" stroke-width="2"/>
      <path d="M416 208h48l-7 26h-34z" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.5"/>
      <ellipse cx="440" cy="208" rx="26" ry="7" fill="#e8bd68" stroke="#5f3c14" stroke-width="1.2"/>
      <g class="pan-weights" opacity="0">
        <ellipse cx="440" cy="204" rx="19" ry="5" fill="#b9853f" stroke="#5f3c14" stroke-width="1"/>
        <ellipse cx="440" cy="198" rx="15" ry="4.5" fill="#d3a24b" stroke="#5f3c14" stroke-width="1"/>
        <ellipse cx="440" cy="193" rx="11" ry="4" fill="#e8bd68" stroke="#5f3c14" stroke-width="1"/>
      </g>
      <text class="pan-total" x="440" y="256" text-anchor="middle" fill="#f2e6cf" font-family="Oswald, sans-serif" font-size="11" letter-spacing="1.5">0 kg</text>
    </g>`;
  if (kind === 'balance') {
    return `<svg class="scale-svg scale-balance" viewBox="0 0 600 300" role="img" aria-label="${escapeHtml(t('balanceHint'))}">
      <defs>
        <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0cd85"/><stop offset=".45" stop-color="#c9973f"/><stop offset="1" stop-color="#7c541e"/></linearGradient>
        <radialGradient id="dialGrad" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fbf1dc"/><stop offset="1" stop-color="#e0c69a"/></radialGradient>
      </defs>
      <ellipse cx="300" cy="286" rx="130" ry="10" fill="rgba(0,0,0,.34)"/>
      <path d="M250 280h100l-8-20h-84z" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.5"/>
      <rect x="292" y="140" width="16" height="122" rx="5" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.4"/>
      <circle cx="300" cy="132" r="12" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.5"/>
      <g class="beam-group">
        <rect x="148" y="114" width="304" height="8" rx="4" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.4"/>
        ${panLeft}${panRight}
      </g>
      <path d="M270 280h60" stroke="#5f3c14" stroke-width="2"/>
    </svg>`;
  }
  return `<svg class="scale-svg scale-dial" viewBox="0 0 600 300" role="img" aria-label="${escapeHtml(t('yourGuess'))}">
    <defs>
      <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0cd85"/><stop offset=".45" stop-color="#c9973f"/><stop offset="1" stop-color="#7c541e"/></linearGradient>
      <radialGradient id="dialGrad" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fbf1dc"/><stop offset="1" stop-color="#e0c69a"/></radialGradient>
    </defs>
    <ellipse cx="300" cy="286" rx="122" ry="9" fill="rgba(0,0,0,.34)"/>
    <path d="M250 280h100l-9-22h-82z" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.5"/>
    <rect x="288" y="212" width="24" height="52" rx="7" fill="url(#brassGrad)" stroke="#5f3c14" stroke-width="1.4"/>
    <circle cx="300" cy="216" r="7" fill="#5f3c14"/>
    ${dial}
  </svg>`;
}

function setNeedle(root, guess, object) {
  const group = root.querySelector('.needle-group');
  if (!group) return;
  const tValue = sliderFromValue(guess, object.range[0], object.range[1]);
  const angle = -70 + tValue * 140;
  group.style.transform = `rotate(${angle.toFixed(2)}deg)`;
}

function setBeam(root, sum, trueWeight) {
  const beam = root.querySelector('.beam-group');
  if (!beam) return;
  const ratio = trueWeight > 0 ? clamp((sum - trueWeight) / trueWeight, -1, 1) : 0;
  const angle = ratio * 9;
  beam.style.transform = `rotate(${angle.toFixed(2)}deg)`;
  const left = root.querySelector('.pan-left');
  const right = root.querySelector('.pan-right');
  if (left) {
    left.style.transformBox = 'view-box';
    left.style.transformOrigin = '160px 208px';
    left.style.transform = `rotate(${(-angle).toFixed(2)}deg)`;
  }
  if (right) {
    right.style.transformBox = 'view-box';
    right.style.transformOrigin = '440px 208px';
    right.style.transform = `rotate(${(-angle).toFixed(2)}deg)`;
  }
  const weights = root.querySelector('.pan-weights');
  if (weights) weights.setAttribute('opacity', sum > 0 ? '1' : '0');
  const total = root.querySelector('.pan-total');
  if (total) total.textContent = sum > 0 ? formatWeight(sum, state.lang) : '0 kg';
}

/* ── tutorial ───────────────────────────────────────────────── */

function maybeShowTutorial() {
  if (!state.tutorialQueued) return;
  state.tutorialQueued = false;
  if (store.get().settings.tutorialSeen) return;
  const body = `
    <p class="lead">${escapeHtml(t('menuLead'))}</p>
    <ol class="tutorial-steps">
      <li><b>1</b><p>${escapeHtml(t('tutorial1'))}</p></li>
      <li><b>2</b><p>${escapeHtml(t('tutorial2'))}</p></li>
      <li><b>3</b><p>${escapeHtml(t('tutorial3'))}</p></li>
    </ol>`;
  openModal({
    title: t('tutorial'),
    body,
    actions: [{ label: t('tutorialGo'), primary: true, close: true, onClick: () => store.markTutorialSeen() }],
    onClose: () => store.markTutorialSeen(),
  });
}

/* ── modal ──────────────────────────────────────────────────── */

let modalState = null;

function openModal({ title = '', body = '', dark = false, actions = [], closable = true, className = '', onClose = null }) {
  closeModal(false);
  state.lastFocus = document.activeElement;
  modalState = { onClose, closable };
  modalRoot.hidden = false;
  document.body.classList.add('modal-open');
  modalRoot.innerHTML = `<div class="modal ${dark ? 'modal-dark' : ''} ${className}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title || 'Finestra')}">
    ${closable ? `<button type="button" class="modal-close" aria-label="${escapeHtml(t('closeModal'))}">×</button>` : ''}
    <div class="modal-body">
      ${title ? `<h2>${escapeHtml(title)}</h2>` : ''}
      ${body}
      ${actions.length ? `<div class="modal-actions">${actions.map((action, index) => `<button type="button" data-action="${index}" class="${action.primary ? 'btn-primary' : 'btn-ghost'}">${escapeHtml(action.label)}</button>`).join('')}</div>` : ''}
    </div>
  </div>`;
  const dialog = modalRoot.querySelector('.modal');
  const closeBtn = modalRoot.querySelector('.modal-close');
  if (closeBtn) closeBtn.addEventListener('click', () => closeModal());
  modalRoot.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', async () => {
      const action = actions[Number(button.dataset.action)];
      if (!action) return;
      button.disabled = true;
      try {
        if (action.onClick) await action.onClick();
        if (action.close !== false) closeModal();
      } finally {
        button.disabled = false;
      }
    });
  });
  modalRoot.onclick = (event) => {
    if (event.target === modalRoot && closable) closeModal();
  };
  if (dialog) {
    const focusTarget = dialog.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }
}

function closeModal(restore = true) {
  if (!modalState) {
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    return;
  }
  const onClose = modalState.onClose;
  modalState = null;
  modalRoot.hidden = true;
  modalRoot.innerHTML = '';
  modalRoot.onclick = null;
  document.body.classList.remove('modal-open');
  if (onClose) onClose();
  if (restore && state.lastFocus && typeof state.lastFocus.focus === 'function') {
    state.lastFocus.focus({ preventScroll: true });
  }
}

function confirmModal({ title, body, confirmLabel, cancelLabel = t('cancel'), onConfirm, danger = false }) {
  openModal({
    title,
    body: `<p class="lead">${escapeHtml(body)}</p>`,
    actions: [
      { label: cancelLabel, close: true },
      {
        label: confirmLabel,
        primary: !danger,
        close: true,
        onClick: onConfirm,
      },
    ],
  });
}

/* ── biglietto DOM ──────────────────────────────────────────── */

function ticketDataFor(object, guess, score, { perfect = false, rank = null, daily = false, streak = 0, mode = 'banco', summaryRows = null } = {}) {
  const rankInfo = rank || rankForScore(score, daily ? 1 : ROUNDS_CLASSIC);
  const hasGuess = typeof guess === 'number' && Number.isFinite(guess);
  return {
    lang: state.lang,
    object,
    sprite: `art/sprites/${object.id}.webp`,
    categoryLabel: categoryOf(object),
    dateLabel: dateLabel(),
    ticketLabel: t('ticket'),
    ticketNumber: ticketNumber(`${object.id}-${guess}-${score}`),
    trueWeightTitle: t('trueWeight'),
    weightLabel: formatWeight(object.weight, state.lang),
    guessTitle: t('yourGuess'),
    guessValueLabel: hasGuess ? formatWeight(guess, state.lang) : '—',
    guessValueNumber: hasGuess ? guess : null,
    scoreTitle: t('score'),
    score,
    rankTitle: t('rank'),
    rankLabel: t(RANKS[rankInfo.index]),
    perfect: perfect || (hasGuess && relativeError(guess, object.weight) <= 0.01),
    perfectStamp: t('perfectStamp'),
    url: 'lucagandolfi77.github.io/portfolio/games/weight-guesser/',
    footer: 'PESO MASSIMO · OFFLINE PWA',
    daily,
    streak,
    mode,
    summaryRows,
  };
}

function ticketHTML(data) {
  const cls = data.perfect ? ' is-perfect' : '';
  const rows = data.summaryRows || [
    [t('yourGuess'), data.guessValueLabel],
    [t('score'), formatNumber(data.score)],
    [t('difference'), data.guessValueNumber == null ? '—' : formatDelta(data.guessValueNumber - data.object.weight, state.lang)],
    [t('rank'), data.rankLabel],
  ];
  return `<article class="ticket${cls}">
    ${data.perfect ? `<span class="ticket-perfect">${escapeHtml(data.perfectStamp)}</span>` : ''}
    <header class="ticket-head">
      <div class="ticket-brand">PESO MASSIMO<span>THE IMPOSSIBLE WEIGHING BOOTH</span></div>
      <div class="ticket-number">${escapeHtml(t('ticket'))}<br>N. ${escapeHtml(data.ticketNumber)}<br>${escapeHtml(data.dateLabel)}</div>
    </header>
    <div class="ticket-object">
      <img data-sprite src="${escapeHtml(data.sprite)}" alt="${escapeHtml(nameOf(data.object))}" width="108" height="108">
      <div>
        <h3>${escapeHtml(nameOf(data.object))}</h3>
        <p>${escapeHtml(data.categoryLabel)}</p>
        <div class="ticket-weight"><b>${escapeHtml(data.weightLabel)}</b><span>${escapeHtml(t('trueWeight'))}</span></div>
      </div>
    </div>
    <div class="ticket-rows">
      ${rows.map(([label, value]) => `<div class="ticket-row"><span>${escapeHtml(label)}</span><b>${escapeHtml(String(value))}</b></div>`).join('')}
    </div>
    <div class="ticket-score">
      <div class="ticket-score-main"><span>${escapeHtml(t('score'))}</span><b>${formatNumber(data.score)}</b></div>
      <div class="ticket-rank"><span>${escapeHtml(t('rank'))}</span><b>${escapeHtml(data.rankLabel)}</b></div>
    </div>
    <p class="ticket-story">${escapeHtml(storyOf(data.object))}</p>
    <footer class="ticket-footer">
      <small>${escapeHtml(data.footer)}</small>
      <small>${data.daily ? escapeHtml(t('dailyTitle')) : escapeHtml(t('ticket'))}</small>
    </footer>
    ${data.daily && data.streak ? `<div class="daily-streak">${escapeHtml(dailyStreakText(data.streak))}</div>` : ''}
  </article>`;
}

function openTicket(data, { actions = [], closable = true } = {}) {
  closeModal(false);
  state.lastFocus = document.activeElement;
  modalState = { onClose: null, closable };
  modalRoot.hidden = false;
  document.body.classList.add('modal-open');
  modalRoot.innerHTML = `<div class="ticket-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('ticket'))}">
    ${closable ? `<button type="button" class="modal-close" aria-label="${escapeHtml(t('closeModal'))}">×</button>` : ''}
    ${ticketHTML(data)}
    <div class="ticket-actions">${actions.map((action, index) => `<button type="button" data-ticket-action="${index}" class="${action.primary ? 'btn-primary' : 'btn-ghost'}">${escapeHtml(action.label)}</button>`).join('')}</div>
  </div>`;
  const closeBtn = modalRoot.querySelector('.modal-close');
  if (closeBtn) closeBtn.addEventListener('click', () => closeModal());
  modalRoot.querySelectorAll('[data-ticket-action]').forEach((button) => {
    button.addEventListener('click', async () => {
      const action = actions[Number(button.dataset.ticketAction)];
      if (!action) return;
      button.disabled = true;
      try {
        if (action.onClick) await action.onClick();
        if (action.close !== false) closeModal();
      } finally {
        button.disabled = false;
      }
    });
  });
  modalRoot.onclick = (event) => {
    if (event.target === modalRoot && closable) closeModal();
  };
  handleSpriteErrors(modalRoot);
}

async function shareCurrentTicket(data) {
  try {
    const result = await shareTicket(data, STRINGS[state.lang] || STRINGS.it);
    if (result.method === 'download') {
      showToast(result.copied ? t('copied') : t('noShare'));
    }
  } catch {
    showToast(t('noShare'));
  }
}

/* ── risultati in linea ─────────────────────────────────────── */

function roundResultHTML({ object, guess, evaluation, rows = [], story = true, nextLabel = null }) {
  const delta = guess - object.weight;
  return `<div class="round-result">
    <article class="round-ticket">
      <div class="round-ticket-head">
        <span>${escapeHtml(t('ticket'))}</span>
        <span>${escapeHtml(categoryOf(object))}</span>
      </div>
      <div class="round-ticket-object">
        <img data-sprite src="art/sprites/${escapeHtml(object.id)}.webp" alt="${escapeHtml(nameOf(object))}" width="140" height="140">
        <div class="round-ticket-copy">
          <h2>${escapeHtml(nameOf(object))}</h2>
          <p class="round-true">${escapeHtml(t('trueWeight'))} <b>${escapeHtml(formatWeight(object.weight, state.lang))}</b></p>
          <p class="round-delta">${escapeHtml(t('yourGuess'))}: ${escapeHtml(formatWeight(guess, state.lang))} · ${escapeHtml(formatDelta(delta, state.lang))}</p>
          ${evaluation ? `<span class="round-label round-${evaluation.label}">${escapeHtml(t(evaluation.label === 'close' ? 'almost' : evaluation.label))}</span>` : ''}
        </div>
      </div>
      <div class="round-rows">
        ${rows.map(([label, value, strong]) => `<div class="round-row${strong ? ' is-strong' : ''}"><span>${escapeHtml(label)}</span><b>${escapeHtml(String(value))}</b></div>`).join('')}
      </div>
      ${story ? `<p class="round-story">${escapeHtml(storyOf(object))}</p>` : ''}
      ${nextLabel ? `<div class="round-actions"><button type="button" class="btn-primary" data-next-round>${escapeHtml(nextLabel)}</button></div>` : ''}
    </article>
  </div>`;
}

function wireRoundResult(root, nextAction) {
  const button = root.querySelector('[data-next-round]');
  if (button && nextAction) button.addEventListener('click', nextAction);
  handleSpriteErrors(root);
}

/* ── banco classico ─────────────────────────────────────────── */

function startBanco() {
  const objects = pickObjects(OBJECTS, ROUNDS_CLASSIC, { seed: Date.now() });
  state.mode = 'banco';
  state.session = {
    type: 'banco',
    objects,
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    perfects: 0,
    guess: null,
  };
  setView('play');
  renderBancoRound();
  maybeShowTutorial();
}

function bancoObject() {
  return state.session.objects[state.session.index];
}

function renderBancoRound() {
  const s = state.session;
  if (!s || s.type !== 'banco') return;
  const object = bancoObject();
  setPlayHeader({
    title: modeTitle('banco'),
    progress: t('roundOf', { n: s.index + 1, total: ROUNDS_CLASSIC }),
    score: s.score,
    streak: s.streak,
    showStreak: s.streak > 0,
  });
  renderGuessRound({
    object,
    mode: 'banco',
    initialGuess: s.guess,
    onGuess: (value) => { s.guess = value; },
    onWeigh: (guess) => weighBanco(guess),
    confirmLabel: t('confirm'),
  });
}

function weighBanco(guess) {
  const s = state.session;
  const object = bancoObject();
  const evaluation = evaluateGuess(guess, object.weight);
  const result = roundPoints(evaluation, s.streak);
  s.score += result.points;
  s.streak = result.nextStreak;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  if (evaluation.perfect) s.perfects += 1;
  store.unlock(object.id);
  store.checkAchievements(OBJECTS);
  updateCounters();
  if (evaluation.perfect) { audio.perfect(); haptic([12, 30, 12]); confetti(); }
  else if (result.good) { audio.coin(); haptic(10); }
  else { audio.fail(); haptic([18, 40, 18]); }
  const rows = [
    [t('yourGuess'), formatWeight(guess, state.lang)],
    [t('difference'), formatDelta(guess - object.weight, state.lang)],
    [t('score'), `+${formatNumber(result.points)}`, true],
    [t('streak'), s.streak],
  ];
  playBody.innerHTML = roundResultHTML({
    object,
    guess,
    evaluation,
    rows,
    nextLabel: s.index + 1 < ROUNDS_CLASSIC ? t('next') : t('finish'),
  });
  setPlayHeader({
    title: modeTitle('banco'),
    progress: t('roundOf', { n: s.index + 1, total: ROUNDS_CLASSIC }),
    score: s.score,
    streak: s.streak,
    showStreak: s.streak > 0,
  });
  wireRoundResult(playBody, () => {
    if (s.index + 1 < ROUNDS_CLASSIC) {
      s.index += 1;
      s.guess = null;
      renderBancoRound();
    } else {
      finishBanco();
    }
  });
}

function finishBanco() {
  const s = state.session;
  const rank = rankForScore(s.score, ROUNDS_CLASSIC);
  const isNew = s.score > (store.get().stats.bestScore || 0);
  const record = store.recordClassic({
    score: s.score,
    rounds: ROUNDS_CLASSIC,
    perfects: s.perfects,
    bestStreak: s.bestStreak,
    objects: OBJECTS,
  });
  const fresh = record.achievements;
  updateCounters();
  const last = s.objects[s.objects.length - 1];
  const data = ticketDataFor(last, null, s.score, {
    rank,
    mode: 'banco',
    summaryRows: [
      [t('total'), `${formatNumber(s.score)} ${t('points')}`],
      [t('perfects'), s.perfects],
      [t('bestStreak'), s.bestStreak],
      [t('rank'), t(RANKS[rank.index])],
    ],
  });
  data.guessTitle = t('perfects');
  data.guessValueLabel = String(s.perfects);
  data.shareText = t('shareSummary', { score: formatNumber(s.score), perfects: s.perfects, rank: t(RANKS[rank.index]) });
  openTicket(data, {
    actions: [
      { label: t('share'), primary: true, close: false, onClick: () => shareCurrentTicket(data) },
      { label: t('museum'), close: true, onClick: () => { closeModal(); openMuseum(); } },
      { label: t('retry'), close: true, onClick: () => startMode('banco') },
      { label: t('menu'), close: true, onClick: () => { state.session = null; goMenu(); } },
    ],
  });
  if (rank.index >= 3) {
    const stamp = modalRoot.querySelector('.ticket-stamp');
    if (stamp) stamp.classList.add('is-visible');
  }
  if (isNew) {
    const footer = modalRoot.querySelector('.ticket-footer');
    if (footer) footer.insertAdjacentHTML('beforebegin', `<div class="ticket-new-record">${escapeHtml(t('newBest'))}</div>`);
  }
  if (fresh.length) showToast(fresh.map((id) => t(ACHIEVEMENTS.find((a) => a.id === id)?.title?.[state.lang] || id)).join(' · '));
  state.session = null;
}

/* ── filastrocca ────────────────────────────────────────────── */

function startFilastrocca() {
  state.mode = 'filastrocca';
  state.session = {
    type: 'filastrocca',
    round: 0,
    total: LINEUP_ROUNDS,
    objects: [],
    order: [],
    selected: null,
    score: 0,
    perfects: 0,
  };
  setView('play');
  startLineupRound();
  maybeShowTutorial();
}

function startLineupRound() {
  const s = state.session;
  if (!s || s.type !== 'filastrocca') return;
  const objects = pickObjects(OBJECTS, LINEUP_SIZE, { seed: Date.now() + s.round * 97 });
  s.objects = objects;
  s.order = seededShuffle(objects, Date.now() + s.round * 53).map((item) => item.id);
  s.selected = null;
  setPlayHeader({
    title: modeTitle('filastrocca'),
    progress: t('roundOf', { n: s.round + 1, total: LINEUP_ROUNDS }),
    score: s.score,
  });
  renderLineup();
  maybeShowTutorial();
}

function lineupById(id) {
  return state.session.objects.find((item) => item.id === id);
}

function renderLineup() {
  const s = state.session;
  if (!s || s.type !== 'filastrocca') return;
  const cards = s.order.map((id, index) => {
    const object = lineupById(id);
    return `<li>
      <button type="button" class="lineup-card${s.selected === id ? ' is-selected' : ''}" data-lineup-id="${escapeHtml(id)}" aria-pressed="${s.selected === id}">
        <span class="lineup-number">${index + 1}</span>
        <span class="lineup-thumb"><img data-sprite src="art/sprites/${escapeHtml(id)}.webp" alt="" width="68" height="68"></span>
        <span class="lineup-copy"><strong>${escapeHtml(nameOf(object))}</strong><small>${escapeHtml(categoryOf(object))} · ${escapeHtml(object.material[state.lang] || object.material.it)}</small></span>
        <span class="lineup-result" aria-hidden="true">${s.selected === id ? '•' : '↕'}</span>
      </button>
    </li>`;
  }).join('');
  playBody.innerHTML = `<section class="lineup-panel">
    <header class="lineup-head">
      <h2>${escapeHtml(modeTitle('filastrocca'))}</h2>
      <p>${escapeHtml(t('sortHint'))}</p>
    </header>
    <ol class="lineup-list">${cards}</ol>
    <div class="lineup-actions">
      <button type="button" class="btn-primary" data-lineup-check>${escapeHtml(t('sortConfirm'))}</button>
    </div>
  </section>`;
  handleSpriteErrors(playBody);
  playBody.querySelectorAll('[data-lineup-id]').forEach((card) => {
    card.addEventListener('click', () => selectLineupCard(card.dataset.lineupId));
  });
  const check = playBody.querySelector('[data-lineup-check]');
  if (check) check.addEventListener('click', checkLineup);
}

function selectLineupCard(id) {
  const s = state.session;
  if (!s || s.type !== 'filastrocca') return;
  audio.tick();
  haptic(6);
  if (!s.selected) {
    s.selected = id;
    renderLineup();
    return;
  }
  if (s.selected === id) {
    s.selected = null;
    renderLineup();
    return;
  }
  const from = s.order.indexOf(s.selected);
  const to = s.order.indexOf(id);
  [s.order[from], s.order[to]] = [s.order[to], s.order[from]];
  s.selected = null;
  audio.flip();
  renderLineup();
}

function checkLineup() {
  const s = state.session;
  if (!s || s.type !== 'filastrocca') return;
  const result = lineupScore(s.order, s.objects);
  s.score += result.points;
  if (result.perfect) s.perfects += 1;
  store.unlockMany(s.objects.map((item) => item.id));
  store.checkAchievements(OBJECTS);
  updateCounters();
  if (result.perfect) { audio.perfect(); confetti(); haptic([12, 30, 12]); }
  else if (result.correct >= 3) audio.coin();
  else audio.fail();
  setPlayHeader({
    title: modeTitle('filastrocca'),
    progress: t('roundOf', { n: s.round + 1, total: LINEUP_ROUNDS }),
    score: s.score,
  });
  const truthCards = result.truth.map((id, index) => {
    const object = lineupById(id);
    const correct = s.order[index] === id;
    return `<li class="lineup-answer ${correct ? 'is-correct' : 'is-wrong'}"><span>${index + 1}</span><img data-sprite src="art/sprites/${escapeHtml(id)}.webp" alt=""><b>${escapeHtml(nameOf(object))}</b><em>${escapeHtml(formatWeight(object.weight, state.lang))}</em></li>`;
  }).join('');
  playBody.innerHTML = `<div class="lineup-result-panel">
    <div class="lineup-result-card">
      <p class="kicker">${escapeHtml(t('sortResult'))}</p>
      <h2>${result.perfect ? escapeHtml(t('sortPerfect')) : `${result.correct}/${result.total}`}</h2>
      <p class="lineup-result-points">+${formatNumber(result.points)} ${escapeHtml(t('points'))}</p>
      <ul class="lineup-answers">${truthCards}</ul>
      <button type="button" class="btn-primary" data-lineup-next>${s.round + 1 < LINEUP_ROUNDS ? escapeHtml(t('next')) : escapeHtml(t('finish'))}</button>
    </div>
  </div>`;
  handleSpriteErrors(playBody);
  const next = playBody.querySelector('[data-lineup-next]');
  if (next) {
    next.addEventListener('click', () => {
      if (s.round + 1 < LINEUP_ROUNDS) {
        s.round += 1;
        startLineupRound();
      } else {
        finishLineup();
      }
    });
  }
}

function finishLineup() {
  const s = state.session;
  const record = store.recordLineup({ score: s.score, perfects: s.perfects, rounds: LINEUP_ROUNDS, objects: OBJECTS });
  const fresh = record.achievements;
  updateCounters();
  const rank = rankForScore(s.score, LINEUP_ROUNDS * 1200);
  const last = s.objects[0];
  const data = ticketDataFor(last, null, s.score, {
    rank,
    mode: 'filastrocca',
    summaryRows: [
      [t('sortPerfect'), `${s.perfects} / ${LINEUP_ROUNDS}`],
      [t('score'), `${formatNumber(s.score)} ${t('points')}`],
      [t('rank'), t(RANKS[rank.index])],
      [t('total'), `${LINEUP_ROUNDS} ${t('round').toLowerCase()}`],
    ],
  });
  data.guessTitle = t('sortPerfect');
  data.guessValueLabel = String(s.perfects);
  data.shareText = t('shareSummary', { score: formatNumber(s.score), perfects: s.perfects, rank: t(RANKS[rank.index]) });
  openTicket(data, {
    actions: [
      { label: t('share'), primary: true, close: false, onClick: () => shareCurrentTicket(data) },
      { label: t('museum'), close: true, onClick: () => { closeModal(); openMuseum(); } },
      { label: t('retry'), close: true, onClick: () => startMode('filastrocca') },
      { label: t('menu'), close: true, onClick: () => { state.session = null; goMenu(); } },
    ],
  });
  if (fresh.length) showToast(fresh.map((id) => t(ACHIEVEMENTS.find((a) => a.id === id)?.title?.[state.lang] || id)).join(' · '));
  state.session = null;
}

/* ── equilibrio ─────────────────────────────────────────────── */

function startEquilibrio() {
  const usable = OBJECTS.filter((item) => item.weight >= 0.5 && item.weight <= 30);
  state.mode = 'equilibrio';
  state.session = {
    type: 'equilibrio',
    objects: pickObjects(usable, ROUNDS_BALANCE, { seed: Date.now() + 7 }),
    index: 0,
    weights: [],
    score: 0,
    perfects: 0,
    usedCounts: [],
  };
  setView('play');
  renderBalanceRound();
  maybeShowTutorial();
}

function balanceObject() {
  return state.session.objects[state.session.index];
}

function balanceSum() {
  return state.session.weights.reduce((sum, value) => sum + value, 0);
}

function renderBalanceRound() {
  const s = state.session;
  if (!s || s.type !== 'equilibrio') return;
  const object = balanceObject();
  const sum = balanceSum();
  const status = sum === 0 ? t('balanceHint') : sum > object.weight * 1.005 ? t('balanceHeavier') : sum < object.weight * 0.995 ? t('balanceLighter') : t('balanceEven');
  const even = Math.abs(sum - object.weight) / object.weight <= 0.005;
  setPlayHeader({
    title: modeTitle('equilibrio'),
    progress: t('roundOf', { n: s.index + 1, total: ROUNDS_BALANCE }),
    score: s.score,
  });
  playBody.innerHTML = `<div class="balance-layout">
    <div class="balance-stage">
      <div class="scale-panel">${scaleSVG('balance')}</div>
      <div class="balance-status${even ? ' is-even' : ''}" aria-live="polite"><strong>${escapeHtml(status)}</strong><span>${escapeHtml(t('balanceUse', { n: s.weights.length }))} · ${escapeHtml(t('yourGuess'))}: ${escapeHtml(formatWeight(sum, state.lang))}</span></div>
      <div class="balance-chips" aria-label="${escapeHtml(t('balanceWeights'))}">${s.weights.map((weight, index) => `<span class="weight-chip">${escapeHtml(formatWeight(weight, state.lang))}<button type="button" data-weight-remove="${index}" aria-label="${escapeHtml(t('balanceRemove') + ' ' + formatWeight(weight, state.lang))}">×</button></span>`).join('')}</div>
    </div>
    <div class="balance-controls">
      <article class="clue-card">
        <p class="clue-eyebrow">${escapeHtml(t('clue'))} <span>${escapeHtml(categoryOf(object))}</span></p>
        <p class="clue-text">${escapeHtml(clueOf(object))}</p>
        <dl class="object-meta">
          <div><dt>${escapeHtml(t('material'))}</dt><dd>${escapeHtml(object.material[state.lang] || object.material.it)}</dd></div>
          <div><dt>${escapeHtml(t('era'))}</dt><dd>${escapeHtml(object.era[state.lang] || object.era.it)}</dd></div>
        </dl>
      </article>
      <div class="balance-readout"><span>${escapeHtml(t('balanceWeights'))}</span><b>${escapeHtml(formatWeight(sum, state.lang))}</b></div>
      <div class="weight-tray" role="group" aria-label="${escapeHtml(t('balanceWeights'))}">
        ${WEIGHT_SET.map((weight) => `<button type="button" class="weight-btn" data-weight-add="${weight}"><b>${formatWeight(weight, state.lang)}</b><small>${escapeHtml(t('balanceAdd'))}</small></button>`).join('')}
      </div>
      <button type="button" class="btn-primary btn-weigh" data-balance-confirm ${s.weights.length ? '' : 'disabled'}>${escapeHtml(t('balanceConfirm'))}</button>
      <p class="fine-print">${escapeHtml(t('balanceHint'))}</p>
    </div>
  </div>`;
  const stage = playBody.querySelector('.balance-stage');
  const svg = playBody.querySelector('.scale-balance');
  if (svg) {
    const image = svg.querySelector('.pan-object');
    if (image) image.setAttribute('href', `art/sprites/${object.id}.webp`);
    setBeam(stage || playBody, sum, object.weight);
  }
  playBody.querySelectorAll('[data-weight-add]').forEach((button) => {
    button.addEventListener('click', () => {
      s.weights.push(Number(button.dataset.weightAdd));
      audio.coin();
      haptic(8);
      renderBalanceRound();
    });
  });
  playBody.querySelectorAll('[data-weight-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      s.weights.splice(Number(button.dataset.weightRemove), 1);
      audio.tick();
      renderBalanceRound();
    });
  });
  const confirm = playBody.querySelector('[data-balance-confirm]');
  if (confirm) confirm.addEventListener('click', () => weighBalance());
  handleSpriteErrors(playBody);
}

function weighBalance() {
  const s = state.session;
  if (!s || s.type !== 'equilibrio' || !s.weights.length) return;
  const object = balanceObject();
  const sum = balanceSum();
  const result = balanceScore(sum, object.weight, s.weights.length);
  s.score += result.points;
  if (result.perfect) s.perfects += 1;
  s.usedCounts.push(s.weights.length);
  store.unlock(object.id);
  store.checkAchievements(OBJECTS);
  updateCounters();
  if (result.perfect) { audio.perfect(); confetti(); haptic([12, 30, 12]); }
  else audio.coin();
  const rows = [
    [t('balanceWeights'), `${s.weights.length} · ${formatWeight(sum, state.lang)}`],
    [t('difference'), formatDelta(sum - object.weight, state.lang)],
    [t('score'), `+${formatNumber(result.points)}`, true],
    [t('accuracy'), formatPercent(result.error, state.lang)],
  ];
  setPlayHeader({
    title: modeTitle('equilibrio'),
    progress: t('roundOf', { n: s.index + 1, total: ROUNDS_BALANCE }),
    score: s.score,
  });
  playBody.innerHTML = roundResultHTML({
    object,
    guess: sum,
    evaluation: evaluateGuess(sum, object.weight),
    rows,
    nextLabel: s.index + 1 < ROUNDS_BALANCE ? t('next') : t('finish'),
  });
  wireRoundResult(playBody, () => {
    if (s.index + 1 < ROUNDS_BALANCE) {
      s.index += 1;
      s.weights = [];
      renderBalanceRound();
    } else {
      finishBalance();
    }
  });
}

function finishBalance() {
  const s = state.session;
  const record = store.recordBalance({ score: s.score, perfect: s.perfects > 0, rounds: ROUNDS_BALANCE, objects: OBJECTS });
  const fresh = record.achievements;
  updateCounters();
  const last = s.objects[s.objects.length - 1];
  const rank = rankForScore(s.score, ROUNDS_BALANCE * 1000);
  const data = ticketDataFor(last, null, s.score, {
    rank,
    mode: 'equilibrio',
    summaryRows: [
      [t('balancePerfect'), `${s.perfects} / ${ROUNDS_BALANCE}`],
      [t('score'), `${formatNumber(s.score)} ${t('points')}`],
      [t('rank'), t(RANKS[rank.index])],
      [t('total'), `${ROUNDS_BALANCE} ${t('round').toLowerCase()}`],
    ],
  });
  data.guessTitle = t('balancePerfect');
  data.guessValueLabel = String(s.perfects);
  data.shareText = t('shareSummary', { score: formatNumber(s.score), perfects: s.perfects, rank: t(RANKS[rank.index]) });
  openTicket(data, {
    actions: [
      { label: t('share'), primary: true, close: false, onClick: () => shareCurrentTicket(data) },
      { label: t('museum'), close: true, onClick: () => { closeModal(); openMuseum(); } },
      { label: t('retry'), close: true, onClick: () => startMode('equilibrio') },
      { label: t('menu'), close: true, onClick: () => { state.session = null; goMenu(); } },
    ],
  });
  if (fresh.length) showToast(fresh.map((id) => t(ACHIEVEMENTS.find((a) => a.id === id)?.title?.[state.lang] || id)).join(' · '));
  state.session = null;
}

/* ── precisione infinita ────────────────────────────────────── */

function startPrecisione() {
  state.mode = 'precisione';
  state.session = {
    type: 'precisione',
    objects: seededShuffle(OBJECTS, Date.now()).concat(seededShuffle(OBJECTS, Date.now() + 31)),
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    perfects: 0,
    over: false,
  };
  setView('play');
  renderPrecisioneRound();
  maybeShowTutorial();
}

function renderPrecisioneRound() {
  const s = state.session;
  if (!s || s.type !== 'precisione') return;
  const object = s.objects[s.index % s.objects.length];
  const tolerance = endlessTolerance(s.index);
  setPlayHeader({
    title: t('endlessTitle'),
    progress: `${t('endlessTolerance')} ${formatPercent(tolerance, state.lang)} · ${t('round')} ${s.index + 1}`,
    score: s.score,
    streak: s.streak,
    showStreak: true,
  });
  renderGuessRound({
    object,
    mode: 'precisione',
    initialGuess: null,
    onWeigh: (guess) => weighPrecisione(guess, object, tolerance),
    confirmLabel: t('confirm'),
    extraTop: `<div class="tolerance-wrap"><div class="tolerance-bar" aria-hidden="true"><i style="width:${Math.max(4, (tolerance / 0.28) * 100)}%"></i></div><span>${escapeHtml(t('endlessTolerance'))}: <b>${formatPercent(tolerance, state.lang)}</b></span></div>`,
    extraNote: `${t('endlessTolerance')}: ${formatPercent(tolerance, state.lang)}`,
  });
}

function weighPrecisione(guess, object, tolerance) {
  const s = state.session;
  const evaluation = evaluateGuess(guess, object.weight);
  const success = evaluation.error <= tolerance;
  if (success) {
    const gained = evaluation.base;
    s.score += gained;
    s.streak += 1;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    if (evaluation.perfect) s.perfects += 1;
    store.unlock(object.id);
    store.checkAchievements(OBJECTS);
    updateCounters();
    if (evaluation.perfect) { audio.perfect(); confetti(); haptic([12, 30, 12]); } else audio.coin();
    setPlayHeader({
      title: t('endlessTitle'),
      progress: `${t('endlessTolerance')} ${formatPercent(tolerance, state.lang)} · ${t('round')} ${s.index + 1}`,
      score: s.score,
      streak: s.streak,
      showStreak: true,
    });
    playBody.innerHTML = roundResultHTML({
      object,
      guess,
      evaluation: { ...evaluation, label: evaluation.perfect ? 'perfect' : 'within' },
      rows: [
        [t('error'), formatPercent(evaluation.error, state.lang)],
        [t('endlessTolerance'), formatPercent(tolerance, state.lang)],
        [t('score'), `+${formatNumber(gained)}`, true],
        [t('streak'), s.streak],
      ],
      nextLabel: t('next'),
    });
    wireRoundResult(playBody, () => {
      s.index += 1;
      renderPrecisioneRound();
    });
  } else {
    s.over = true;
    audio.fail();
    haptic([18, 40, 24]);
    store.recordEndless({ score: s.score, bestStreak: s.bestStreak, rounds: s.index, unlocks: [object.id], objects: OBJECTS });
    store.checkAchievements(OBJECTS);
    updateCounters();
    setPlayHeader({
      title: t('endlessTitle'),
      progress: t('endlessTolerance') + ' ' + formatPercent(tolerance, state.lang),
      score: s.score,
      streak: s.streak,
      showStreak: s.streak > 0,
    });
    playBody.innerHTML = roundResultHTML({
      object,
      guess,
      evaluation,
      rows: [
        [t('error'), formatPercent(evaluation.error, state.lang)],
        [t('endlessTolerance'), formatPercent(tolerance, state.lang)],
        [t('endlessReached', { n: s.index }), ''],
        [t('bestStreak'), s.bestStreak],
      ],
      nextLabel: t('finish'),
    });
    wireRoundResult(playBody, () => finishPrecisione());
  }
}

function finishPrecisione() {
  const s = state.session;
  const fresh = [];
  const best = store.get().stats.endlessBest;
  const last = s.objects[s.index % s.objects.length];
  const rank = rankForScore(s.score, Math.max(1, s.index) * 1500);
  const data = ticketDataFor(last, null, s.score, {
    rank,
    mode: 'precisione',
    summaryRows: [
      [t('endlessReached', { n: s.index }), `${s.index} ${t('round').toLowerCase()}`],
      [t('bestStreak'), s.bestStreak],
      [t('endlessBest'), `${best} ${t('round').toLowerCase()}`],
      [t('score'), `${formatNumber(s.score)} ${t('points')}`],
    ],
  });
  data.guessTitle = t('endlessReached', { n: s.index });
  data.guessValueLabel = String(s.index);
  data.shareText = t('shareSummary', { score: formatNumber(s.score), perfects: s.perfects, rank: t(RANKS[rank.index]) });
  openTicket(data, {
    actions: [
      { label: t('share'), primary: true, close: false, onClick: () => shareCurrentTicket(data) },
      { label: t('retry'), close: true, onClick: () => startMode('precisione') },
      { label: t('menu'), close: true, onClick: () => { state.session = null; goMenu(); } },
    ],
  });
  if (fresh.length) showToast(fresh.map((id) => t(ACHIEVEMENTS.find((a) => a.id === id)?.title?.[state.lang] || id)).join(' · '));
  state.session = null;
}

/* ── duello ─────────────────────────────────────────────────── */

function startDuello() {
  const objects = pickObjects(OBJECTS, ROUNDS_DUEL, { seed: Date.now() + 3 });
  state.mode = 'duello';
  state.session = {
    type: 'duello',
    objects,
    round: 0,
    score: [0, 0],
    phase: 'p1',
    guesses: [null, null],
    currentGuess: null,
  };
  setView('play');
  renderDuelloRound();
  maybeShowTutorial();
}

function duelObject() {
  return state.session.objects[state.session.round];
}

function renderDuelloRound() {
  const s = state.session;
  if (!s || s.type !== 'duello') return;
  if (s.phase === 'pass') {
    renderDuelPass();
    return;
  }
  const object = duelObject();
  const player = s.phase === 'p1' ? 0 : 1;
  setPlayHeader({
    title: t('duelTitle'),
    progress: t('duelRound', { n: s.round + 1 }),
    score: s.score[0] + s.score[1],
  });
  renderGuessRound({
    object,
    mode: 'duello',
    initialGuess: s.currentGuess,
    onGuess: (value) => { s.currentGuess = value; },
    onWeigh: (guess) => takeDuelGuess(guess),
    confirmLabel: t('confirm'),
    extraTop: `<div class="duel-banner"><span class="duel-player p${player + 1}">${escapeHtml(t(`duelP${player + 1}`))}</span><span>${escapeHtml(t('duelTurn', { name: t(`duelP${player + 1}`) }))}</span></div>`,
    extraNote: `${t('duelRound', { n: s.round + 1 })} · ${s.score[0]} — ${s.score[1]}`,
  });
}

function takeDuelGuess(guess) {
  const s = state.session;
  const player = s.phase === 'p1' ? 0 : 1;
  s.guesses[player] = guess;
  s.currentGuess = null;
  audio.confirm();
  haptic(10);
  if (player === 0) {
    s.phase = 'pass';
    renderDuelPass();
  } else {
    s.phase = 'reveal';
    renderDuelReveal();
  }
}

function renderDuelPass() {
  const s = state.session;
  playBody.innerHTML = `<div class="pass-panel">
    <div class="pass-icon">II</div>
    <h2>${escapeHtml(t('duelHide', { name: t('duelP2') }))}</h2>
    <p>${escapeHtml(t('duelHidden', { name: t('duelP1') }))} ${escapeHtml(t('duelRound', { n: s.round + 1 }))}</p>
    <div class="pass-score"><span>${escapeHtml(t('duelP1'))}<b>${s.score[0]}</b></span><span>${escapeHtml(t('duelP2'))}<b>${s.score[1]}</b></span></div>
    <button type="button" class="btn-primary" data-duel-ready>${escapeHtml(t('duelReady', { name: t('duelP2') }))}</button>
  </div>`;
  const ready = playBody.querySelector('[data-duel-ready]');
  if (ready) ready.addEventListener('click', () => {
    s.phase = 'p2';
    s.currentGuess = null;
    renderDuelloRound();
  });
  setPlayHeader({
    title: t('duelTitle'),
    progress: t('duelRound', { n: s.round + 1 }),
    score: s.score[0] + s.score[1],
  });
}

function renderDuelReveal() {
  const s = state.session;
  const object = duelObject();
  const errors = s.guesses.map((guess) => relativeError(guess, object.weight));
  const winner = duelWinner(errors);
  if (winner === 0) s.score[0] += 1;
  else if (winner === 1) s.score[1] += 1;
  else { s.score[0] += 0.5; s.score[1] += 0.5; }
  audio.confirm();
  const winnerText = winner === 'tie' ? t('duelTie') : t('duelWinner', { name: t(`duelP${winner + 1}`) });
  playBody.innerHTML = `<div class="duel-reveal">
    <div class="duel-reveal-head">
      <p class="kicker">${escapeHtml(t('duelReveal'))}</p>
      <h2>${escapeHtml(winnerText)}</h2>
    </div>
    <div class="duel-guess-grid">
      ${[0, 1].map((index) => `<div class="duel-guess-card${winner === index ? ' is-winner' : ''}">
        <span class="duel-player p${index + 1}">${escapeHtml(t(`duelP${index + 1}`))}</span>
        <b>${escapeHtml(formatWeight(s.guesses[index], state.lang))}</b>
        <small>${escapeHtml(t('error'))} ${formatPercent(errors[index], state.lang)}</small>
      </div>`).join('')}
    </div>
    <article class="duel-truth">
      <img data-sprite src="art/sprites/${escapeHtml(object.id)}.webp" alt="">
      <div><span>${escapeHtml(t('trueWeight'))}</span><b>${escapeHtml(formatWeight(object.weight, state.lang))}</b><p>${escapeHtml(nameOf(object))}</p></div>
      <div class="duel-score"><span>${escapeHtml(t('score'))}</span><b>${s.score[0]} — ${s.score[1]}</b></div>
    </article>
    <button type="button" class="btn-primary" data-duel-next>${s.round + 1 < ROUNDS_DUEL ? escapeHtml(t('next')) : escapeHtml(t('finish'))}</button>
  </div>`;
  handleSpriteErrors(playBody);
  const next = playBody.querySelector('[data-duel-next]');
  if (next) next.addEventListener('click', () => {
    if (s.round + 1 < ROUNDS_DUEL) {
      s.round += 1;
      s.phase = 'p1';
      s.guesses = [null, null];
      s.currentGuess = null;
      renderDuelloRound();
    } else {
      finishDuello();
    }
  });
  setPlayHeader({
    title: t('duelTitle'),
    progress: t('duelRound', { n: s.round + 1 }),
    score: s.score[0] + s.score[1],
  });
}

function finishDuello() {
  const s = state.session;
  const winner = s.score[0] === s.score[1] ? 'tie' : s.score[0] > s.score[1] ? 0 : 1;
  const record = store.recordDuel({ won: true, rounds: ROUNDS_DUEL, objects: OBJECTS });
  const fresh = record.achievements;
  updateCounters();
  const last = s.objects[s.objects.length - 1];
  const rank = rankForScore(Math.max(...s.score), ROUNDS_DUEL);
  const data = ticketDataFor(last, null, Math.round(Math.max(...s.score) * 500), {
    rank,
    mode: 'duello',
    summaryRows: [
      [t('duelP1'), s.score[0]],
      [t('duelP2'), s.score[1]],
      [t('score'), winner === 'tie' ? t('duelTie') : t('duelWinner', { name: t(`duelP${winner + 1}`) })],
      [t('rank'), t(RANKS[rank.index])],
    ],
  });
  data.guessTitle = t('duelTitle');
  data.guessValueLabel = `${s.score[0]} — ${s.score[1]}`;
  data.shareText = t('shareDuel', {
    a: s.score[0],
    b: s.score[1],
    winner: winner === 'tie' ? t('duelTie') : t('duelWinner', { name: t(`duelP${winner + 1}`) }),
  });
  openTicket(data, {
    actions: [
      { label: t('share'), primary: true, close: false, onClick: () => shareCurrentTicket(data) },
      { label: t('retry'), close: true, onClick: () => startMode('duello') },
      { label: t('menu'), close: true, onClick: () => { state.session = null; goMenu(); } },
    ],
  });
  if (fresh.length) showToast(fresh.map((id) => t(ACHIEVEMENTS.find((a) => a.id === id)?.title?.[state.lang] || id)).join(' · '));
  state.session = null;
}

/* ── pesatura del giorno ────────────────────────────────────── */

function startGiornaliera() {
  const date = localDateKey();
  const info = store.dailyFor(date);
  const object = dailyObject(OBJECTS, date);
  state.mode = 'giornaliera';
  if (info.played) {
    const stored = OBJECTS.find((item) => item.id === info.objectId) || object;
    const rank = rankForScore(info.score || 0, 1);
    const data = ticketDataFor(stored, info.guess ?? stored.weight, info.score || 0, { rank, daily: true, streak: info.streak, mode: 'giornaliera' });
    openTicket(data, {
      actions: [
        { label: t('dailyShare'), primary: true, close: false, onClick: () => shareCurrentTicket(data) },
        { label: t('museum'), close: true, onClick: () => { closeModal(); openMuseum(); } },
        { label: t('menu'), close: true, onClick: () => { state.session = null; goMenu(); } },
      ],
    });
    setView('play');
    playBody.innerHTML = `<div class="daily-done-panel">
      <div class="daily-done-card">
        <p class="kicker">${escapeHtml(t('dailyTitle'))}</p>
        <h2>${escapeHtml(t('dailyDone'))}</h2>
        <p>${escapeHtml(t('dailyTomorrow'))}</p>
        <div class="daily-streak">${escapeHtml(dailyStreakText(info.streak || 0))}</div>
        <button type="button" class="btn-primary" data-daily-share>${escapeHtml(t('dailyShare'))}</button>
      </div>
    </div>`;
    const share = playBody.querySelector('[data-daily-share]');
    if (share) share.addEventListener('click', () => shareCurrentTicket(data));
    setPlayHeader({ title: t('dailyTitle'), progress: dailyStreakText(info.streak || 0), score: info.score || 0 });
    return;
  }
  state.session = {
    type: 'giornaliera',
    object,
    date,
    guess: null,
    done: false,
  };
  setView('play');
  setPlayHeader({ title: t('dailyTitle'), progress: t('dailySub'), score: 0 });
  renderGuessRound({
    object,
    mode: 'giornaliera',
    initialGuess: null,
    onWeigh: (guess) => weighDaily(guess),
    confirmLabel: t('confirm'),
    extraTop: `<div class="daily-banner">${escapeHtml(t('dailyTitle'))} · ${escapeHtml(t('dailySub'))}</div>`,
    extraNote: t('confirmDaily'),
  });
  maybeShowTutorial();
}

function weighDaily(guess) {
  const s = state.session;
  const object = s.object;
  const evaluation = evaluateGuess(guess, object.weight);
  const score = evaluation.base;
  const result = store.recordDaily({ date: s.date, objectId: object.id, guess, score, objects: OBJECTS });
  s.guess = guess;
  s.done = true;
  updateCounters();
  if (evaluation.perfect) { audio.perfect(); confetti(); haptic([12, 30, 12]); }
  else audio.coin();
  const rank = rankForScore(score, 1);
  const data = ticketDataFor(object, guess, score, { rank, perfect: evaluation.perfect, daily: true, streak: result.streak, mode: 'giornaliera' });
  playBody.innerHTML = `<div class="daily-done-panel">
    <div class="daily-done-card">
      <p class="kicker">${escapeHtml(t('dailyTitle'))}</p>
      <h2>${escapeHtml(nameOf(object))}</h2>
      <p class="daily-done-weight">${escapeHtml(formatWeight(object.weight, state.lang))}</p>
      <p>${escapeHtml(t('yourGuess'))}: ${escapeHtml(formatWeight(guess, state.lang))} · ${escapeHtml(t('score'))}: ${formatNumber(score)}</p>
      <div class="daily-streak">${escapeHtml(dailyStreakText(result.streak || 0))}</div>
      <button type="button" class="btn-primary" data-daily-share>${escapeHtml(t('dailyShare'))}</button>
      <button type="button" class="btn-ghost" data-daily-ticket>${escapeHtml(t('ticket'))}</button>
    </div>
  </div>`;
  const share = () => shareCurrentTicket(data);
  playBody.querySelector('[data-daily-share]')?.addEventListener('click', share);
  playBody.querySelector('[data-daily-ticket]')?.addEventListener('click', () => openTicket(data, {
    actions: [
      { label: t('dailyShare'), primary: true, close: false, onClick: () => shareCurrentTicket(data) },
      { label: t('menu'), close: true, onClick: () => { state.session = null; goMenu(); } },
    ],
  }));
  setPlayHeader({ title: t('dailyTitle'), progress: dailyStreakText(result.streak || 0), score });
  const fresh = result.achievements;
  if (fresh.length) showToast(fresh.map((id) => t(ACHIEVEMENTS.find((a) => a.id === id)?.title?.[state.lang] || id)).join(' · '));
}

/* ── schermata di gioco generica ────────────────────────────── */

function renderGuessRound({ object, mode, initialGuess = null, onGuess = null, onWeigh, confirmLabel, extraTop = '', extraNote = '' }) {
  const min = object.range[0];
  const max = object.range[1];
  const initial = initialGuess ?? valueFromSlider(0.5, min, max);
  const sliderValue = Math.round(sliderFromValue(initial, min, max) * 1000);
  playBody.innerHTML = `<div class="play-grid">
    <section class="stage-panel">
      <div class="stage-spot">
        <img class="object-sprite" data-sprite src="art/sprites/${escapeHtml(object.id)}.webp" alt="${escapeHtml(nameOf(object))}" width="420" height="420">
        <div class="pedestal" aria-hidden="true"></div>
        <div class="object-tag">
          <span class="tag-cat" aria-hidden="true">${escapeHtml(object.category.slice(0, 2).toUpperCase())}</span>
          <span><small>${escapeHtml(t('object'))}</small><strong>${escapeHtml(nameOf(object))}</strong></span>
        </div>
      </div>
    </section>
    <section class="control-panel">
      <article class="clue-card">
        <p class="clue-eyebrow">${escapeHtml(t('clue'))} <span>${escapeHtml(categoryOf(object))}</span></p>
        <p class="clue-text">${escapeHtml(clueOf(object))}</p>
        <dl class="object-meta">
          <div><dt>${escapeHtml(t('material'))}</dt><dd>${escapeHtml(object.material[state.lang] || object.material.it)}</dd></div>
          <div><dt>${escapeHtml(t('era'))}</dt><dd>${escapeHtml(object.era[state.lang] || object.era.it)}</dd></div>
        </dl>
      </article>
      ${extraTop}
      <div class="scale-panel">${scaleSVG('dial')}</div>
      <div class="readout">
        <span class="readout-label">${escapeHtml(t('yourGuess'))}</span>
        <output id="guess-output" aria-live="polite">${escapeHtml(formatWeight(initial, state.lang))}</output>
        <span class="range-hint">${escapeHtml(prettyRange(object.range, state.lang))}</span>
      </div>
      <div class="guess-controls">
        <button type="button" class="stepper" id="guess-minus" aria-label="${escapeHtml(t('balanceRemove'))}">−</button>
        <div class="range-wrap"><input id="guess-range" type="range" min="0" max="1000" value="${sliderValue}" aria-label="${escapeHtml(t('yourGuess'))}" aria-valuetext="${escapeHtml(formatWeight(initial, state.lang))}"></div>
        <button type="button" class="stepper" id="guess-plus" aria-label="${escapeHtml(t('balanceAdd'))}">+</button>
      </div>
      <button type="button" class="btn-primary btn-weigh" id="btn-weigh">${escapeHtml(confirmLabel || t('confirm'))}<span class="btn-sub">${escapeHtml(extraNote || t('yourGuess'))}</span></button>
      <p class="fine-print">${escapeHtml(t('tutorial3'))}</p>
    </section>
  </div>`;
  handleSpriteErrors(playBody);
  const range = playBody.querySelector('#guess-range');
  const output = playBody.querySelector('#guess-output');
  const minus = playBody.querySelector('#guess-minus');
  const plus = playBody.querySelector('#guess-plus');
  const weigh = playBody.querySelector('#btn-weigh');
  let current = initial;
  const update = (value, { silent = false } = {}) => {
    current = roundWeight(clamp(value, min, max));
    const tValue = sliderFromValue(current, min, max);
    if (range) {
      range.value = String(Math.round(tValue * 1000));
      range.setAttribute('aria-valuetext', formatWeight(current, state.lang));
    }
    if (output) output.textContent = formatWeight(current, state.lang);
    if (onGuess) onGuess(current);
    const scalePanel = playBody.querySelector('.scale-panel');
    if (scalePanel) setNeedle(scalePanel, current, object);
    if (!silent) {
      const now = performance.now();
      if (now - state.lastTick > 55) {
        state.lastTick = now;
        audio.tick();
        haptic(4);
      }
    }
  };
  if (range) {
    range.addEventListener('input', () => {
      const value = valueFromSlider(Number(range.value) / 1000, min, max);
      update(value);
    });
  }
  const step = () => Math.max((max - min) / 200, current * 0.005);
  if (minus) minus.addEventListener('click', () => { update(current - step()); audio.tick(); });
  if (plus) plus.addEventListener('click', () => { update(current + step()); audio.tick(); });
  if (weigh) weigh.addEventListener('click', () => {
    audio.confirm();
    haptic(12);
    onWeigh(current);
  });
  update(initial, { silent: true });
}

/* ── museo ──────────────────────────────────────────────────── */

function renderMuseum() {
  const filterRow = document.getElementById('museum-filters');
  const grid = document.getElementById('museum-grid');
  if (!filterRow || !grid) return;
  const cats = ['all', ...Object.keys(CATEGORIES)];
  filterRow.innerHTML = cats.map((key) => {
    const label = key === 'all' ? (state.lang === 'it' ? 'Tutto' : 'All') : (CATEGORIES[key][state.lang] || CATEGORIES[key].it);
    return `<button type="button" class="filter-chip${state.filter === key ? ' is-active' : ''}" data-filter="${key}">${escapeHtml(label)}</button>`;
  }).join('');
  filterRow.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      state.filter = button.dataset.filter;
      renderMuseum();
      audio.tick();
    });
  });
  const list = OBJECTS.filter((item) => state.filter === 'all' || item.category === state.filter);
  grid.innerHTML = list.map((object) => {
    const unlocked = Boolean(store.get().museum[object.id]);
    return `<button type="button" class="museum-card${unlocked ? '' : ' is-locked'}" data-object="${escapeHtml(object.id)}" aria-label="${escapeHtml(unlocked ? nameOf(object) : t('locked'))}">
      <span class="museum-card-img">
        <img data-sprite src="art/sprites/${escapeHtml(object.id)}.webp" alt="" width="180" height="180" loading="lazy">
        ${unlocked ? '' : `<span class="museum-card-lock" aria-hidden="true">?</span>`}
      </span>
      <h3>${escapeHtml(unlocked ? nameOf(object) : t('locked'))}</h3>
      <span class="museum-card-meta"><span>${escapeHtml(categoryOf(object))}</span><b>${unlocked ? escapeHtml(formatWeight(object.weight, state.lang)) : '—'}</b></span>
    </button>`;
  }).join('');
  handleSpriteErrors(grid);
  grid.querySelectorAll('[data-object]').forEach((card) => {
    card.addEventListener('click', () => {
      const object = OBJECTS.find((item) => item.id === card.dataset.object);
      if (!object) return;
      if (!store.get().museum[object.id]) {
        showToast(state.lang === 'it' ? 'Pesa questo oggetto per sbloccarlo.' : 'Weigh this object to unlock it.');
        return;
      }
      openObjectDetail(object);
    });
  });
  renderAchievements();
  renderStats();
  updateCounters();
}

function openObjectDetail(object) {
  openModal({
    title: nameOf(object),
    body: `<div class="object-detail">
      <img data-sprite src="art/sprites/${escapeHtml(object.id)}.webp" alt="${escapeHtml(nameOf(object))}" width="150" height="150">
      <div>
        <p class="detail-weight">${escapeHtml(formatWeight(object.weight, state.lang))}</p>
        <p style="font-size:.8rem;opacity:.6">${escapeHtml(categoryOf(object))}</p>
        <dl class="detail-facts">
          <div><dt>${escapeHtml(t('material'))}</dt><dd>${escapeHtml(object.material[state.lang] || object.material.it)}</dd></div>
          <div><dt>${escapeHtml(t('era'))}</dt><dd>${escapeHtml(object.era[state.lang] || object.era.it)}</dd></div>
        </dl>
      </div>
    </div>
    <p class="detail-story">${escapeHtml(storyOf(object))}</p>`,
    actions: [{ label: t('close'), primary: true }],
  });
  handleSpriteErrors(modalRoot);
}

function renderAchievements() {
  const grid = document.getElementById('achievements-grid');
  if (!grid) return;
  grid.innerHTML = ACHIEVEMENTS.map((achievement) => {
    const unlocked = Boolean(store.get().achievements[achievement.id]);
    return `<div class="achievement${unlocked ? ' is-unlocked' : ''}">
      <span class="achievement-icon" aria-hidden="true">${unlocked ? '✦' : '?'}</span>
      <div><strong>${escapeHtml(achievement.title[state.lang] || achievement.title.it)}</strong><small>${escapeHtml(achievement.desc[state.lang] || achievement.desc.it)}</small></div>
    </div>`;
  }).join('');
}

function renderStats() {
  const grid = document.getElementById('stats-grid');
  if (!grid) return;
  const stats = store.get().stats;
  const cards = [
    [t('gamesPlayed'), stats.rounds],
    [t('perfects'), stats.perfects],
    [t('bestScore'), stats.bestScore],
    [t('bestStreak'), stats.bestStreak],
    [t('dailyBest'), stats.bestDailyStreak],
    [t('endlessBest'), stats.endlessBest],
  ];
  grid.innerHTML = cards.map(([label, value]) => `<div class="stat-card"><span>${escapeHtml(label)}</span><b>${formatNumber(value)}</b></div>`).join('');
}

/* ── condivisione, installazione, toast ─────────────────────── */

function showToast(message, { actionLabel = '', onAction = null, duration = 3200 } = {}) {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.innerHTML = `${escapeHtml(message)}${actionLabel ? ` <button type="button" class="toast-action">${escapeHtml(actionLabel)}</button>` : ''}`;
  toastEl.classList.add('is-visible');
  if (actionLabel && onAction) {
    toastEl.querySelector('.toast-action')?.addEventListener('click', () => {
      toastEl.classList.remove('is-visible');
      onAction();
    }, { once: true });
  }
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), duration);
}

function showInstallUI(canInstall) {
  for (const id of ['btn-install', 'btn-install-home']) {
    const button = document.getElementById(id);
    if (button) button.hidden = !canInstall || isStandalone();
  }
}

function requestInstall() {
  if (isIos() && !isStandalone()) {
    openModal({
      title: t('install'),
      body: `<p class="lead">${escapeHtml(t('installHint'))}</p>
        <ol class="tutorial-steps">
          <li><b>1</b><p>${state.lang === 'it' ? 'Tocca il pulsante Condividi di Safari.' : 'Tap Safari’s Share button.'}</p></li>
          <li><b>2</b><p>${state.lang === 'it' ? 'Scegli «Aggiungi a Home».' : 'Choose “Add to Home Screen”.'}</p></li>
          <li><b>3</b><p>${state.lang === 'it' ? 'Apri Peso Massimo dalla Home: funziona offline.' : 'Open Maximum Weight from your Home Screen: it works offline.'}</p></li>
        </ol>`,
      actions: [{ label: t('close'), primary: true }],
    });
    return;
  }
  if (!installPrompt) return;
  installPrompt.prompt().then((result) => {
    if (result.outcome === 'accepted') showToast(t('installed'));
  }).catch(() => {});
}

/* ── confetti ───────────────────────────────────────────────── */

function confetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  layer.setAttribute('aria-hidden', 'true');
  const colors = ['#e8bd68', '#c9973f', '#f2e6cf', '#9c3d36', '#7c8b6f'];
  for (let i = 0; i < 34; i += 1) {
    const piece = document.createElement('i');
    piece.style.setProperty('--x', `${Math.random() * 100}%`);
    piece.style.setProperty('--d', `${0.7 + Math.random() * 1.2}s`);
    piece.style.setProperty('--r', `${Math.random() * 360}deg`);
    piece.style.setProperty('--c', colors[i % colors.length]);
    piece.style.setProperty('--w', `${5 + Math.random() * 7}px`);
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2200);
}

/* ── uscita ─────────────────────────────────────────────────── */

function askQuit(onConfirm) {
  confirmModal({
    title: t('quit'),
    body: state.lang === 'it' ? 'La pesata in corso non verrà salvata. Uscire comunque?' : 'The current weigh-in will not be saved. Leave anyway?',
    confirmLabel: t('quit'),
    danger: true,
    onConfirm: () => {
      state.session = null;
      state.mode = null;
      onConfirm();
    },
  });
}

function resetProgress() {
  confirmModal({
    title: t('reset'),
    body: t('resetConfirm'),
    confirmLabel: t('yesReset'),
    danger: true,
    onConfirm: () => {
      store.reset();
      state.filter = 'all';
      updateCounters();
      renderMenu();
      renderMuseum();
      showToast(state.lang === 'it' ? 'Il gabinetto è stato azzerato.' : 'The cabinet has been reset.');
    },
  });
}

/* ── impostazioni ───────────────────────────────────────────── */

function openSettings() {
  openModal({
    title: t('settings'),
    body: `<div class="settings-list">
      <div class="settings-row"><div><strong>${escapeHtml(t('language'))}</strong><small>${state.lang === 'it' ? 'Italiano / English' : 'English / Italiano'}</small></div><button type="button" class="btn-ghost" data-setting-lang>${state.lang === 'it' ? 'EN' : 'IT'}</button></div>
      <div class="settings-row"><div><strong>${escapeHtml(t('soundOn'))}</strong><small>${state.lang === 'it' ? 'Carillon e campanelle' : 'Calliope and bells'}</small></div><button type="button" class="btn-ghost" data-setting-sound>${state.audioOn ? 'ON' : 'OFF'}</button></div>
      <div class="settings-row"><div><strong>${escapeHtml(t('reset'))}</strong><small>${escapeHtml(t('resetConfirm'))}</small></div><button type="button" class="btn-ghost" data-setting-reset>${escapeHtml(t('reset'))}</button></div>
    </div>
    <p class="fine-print">${escapeHtml(t('credits'))}</p>`,
    actions: [{ label: t('close'), primary: true }],
  });
  modalRoot.querySelector('[data-setting-lang]')?.addEventListener('click', () => {
    closeModal(false);
    toggleLanguage();
  });
  modalRoot.querySelector('[data-setting-sound]')?.addEventListener('click', () => {
    toggleSound();
    closeModal(false);
    openSettings();
  });
  modalRoot.querySelector('[data-setting-reset]')?.addEventListener('click', () => {
    closeModal(false);
    resetProgress();
  });
}

function toggleLanguage() {
  if (modalState) closeModal(false);
  state.lang = state.lang === 'it' ? 'en' : 'it';
  store.setLang(state.lang);
  applyLanguage();
  showToast(state.lang === 'it' ? 'Italiano' : 'English');
}

function toggleSound() {
  state.audioOn = !state.audioOn;
  store.setSound(state.audioOn);
  audio.setEnabled(state.audioOn);
  if (state.audioOn) audio.unlock();
  applyLanguage();
}

/* ── render della sessione corrente ────────────────────────── */

function renderCurrentPlay() {
  const s = state.session;
  if (!s) return;
  if (s.type === 'banco') renderBancoRound();
  else if (s.type === 'filastrocca') renderLineup();
  else if (s.type === 'equilibrio') renderBalanceRound();
  else if (s.type === 'precisione') renderPrecisioneRound();
  else if (s.type === 'duello') renderDuelloRound();
  else if (s.type === 'giornaliera') {
    if (s.done) startGiornaliera();
    else {
      renderGuessRound({
        object: s.object,
        mode: 'giornaliera',
        initialGuess: s.guess,
        onWeigh: (guess) => weighDaily(guess),
        confirmLabel: t('confirm'),
        extraTop: `<div class="daily-banner">${escapeHtml(t('dailyTitle'))} · ${escapeHtml(t('dailySub'))}</div>`,
        extraNote: t('confirmDaily'),
      });
    }
  }
}

/* ── eventi globali ─────────────────────────────────────────── */

function wireEvents() {
  document.getElementById('btn-enter')?.addEventListener('click', () => { audio.unlock(); openMenu(); });
  document.getElementById('btn-home')?.addEventListener('click', () => goHome());
  document.getElementById('btn-back')?.addEventListener('click', () => {
    if (state.view === 'museum') {
      if (state.previousView === 'home') setView('home');
      else if (state.previousView === 'play' && state.session) setView('play');
      else setView('menu');
    } else if (state.view === 'play') {
      askQuit(() => goMenu());
    } else {
      goHome();
    }
  });
  document.getElementById('btn-museum')?.addEventListener('click', openMuseum);
  document.getElementById('btn-museum-home')?.addEventListener('click', openMuseum);
  document.getElementById('btn-museum-menu')?.addEventListener('click', openMuseum);
  document.getElementById('btn-quit')?.addEventListener('click', () => askQuit(() => goMenu()));
  document.getElementById('btn-sound')?.addEventListener('click', toggleSound);
  document.getElementById('btn-lang')?.addEventListener('click', toggleLanguage);
  document.getElementById('btn-settings')?.addEventListener('click', openSettings);
  document.getElementById('btn-install')?.addEventListener('click', requestInstall);
  document.getElementById('btn-install-home')?.addEventListener('click', requestInstall);
  document.getElementById('btn-reset')?.addEventListener('click', resetProgress);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (modalState) { closeModal(); return; }
      if (state.view === 'play' && state.session) askQuit(() => goMenu());
    }
  });

  modalRoot.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || !modalState) return;
    const focusables = modalRoot.querySelectorAll('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.stopAmbient();
    else if (state.audioOn) audio.startAmbient();
  });

  let online = state.online;
  watchConnectivity(({ online: now }) => {
    if (online === now) return;
    online = now;
    state.online = now;
    showToast(t(now ? 'online' : 'offline'));
  });

  window.addEventListener('beforeunload', () => audio.stopAmbient());
}

/* ── boot ───────────────────────────────────────────────────── */

function parseEntryPoint() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  if (mode && MODES.some((m) => m.id === mode)) {
    setTimeout(() => startMode(mode), 420);
    return;
  }
  if (window.location.hash === '#museo') {
    setTimeout(() => openMuseum(), 420);
  }
}

function init() {
  applyLanguage();
  wireEvents();
  updateCounters();
  showInstallUI(false);

  installPrompt = createInstallPrompt();
  installPrompt.subscribe(({ canInstall }) => showInstallUI(canInstall));
  state.install = installPrompt;

  registerServiceWorker({
    onUpdate: () => showToast(t('updateAvailable'), {
      actionLabel: t('update'),
      onAction: () => window.location.reload(),
      duration: 10000,
    }),
  });

  const firstInteraction = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', firstInteraction);
    window.removeEventListener('keydown', firstInteraction);
  };
  window.addEventListener('pointerdown', firstInteraction, { once: true });
  window.addEventListener('keydown', firstInteraction, { once: true });

  if (state.audioOn) audio.setEnabled(true);
  parseEntryPoint();
}

init();

// Esportati per i test di fumo e per chi vuole curiosare dalla console.
window.PesoMassimo = {
  state,
  store,
  t,
  OBJECTS,
  startMode,
  openMuseum,
  version: '1.0.0',
};
