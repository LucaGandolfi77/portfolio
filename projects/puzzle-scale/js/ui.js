/* Scale Puzzle — panels, HUD, level deck, results and glass modals */
import {
  MODES, DIFFICULTY, ACHIEVEMENTS, RANKS, MAX_LEVEL, MAX_STARS, PAGE_SIZE, PAGES, SPEED_SECONDS
} from './config.js';
import { t, getLang, applyStatic } from './i18n.js';
import { profile, rankFor, getDaily } from './storage.js';
import { dailyLevel, msUntilNextDaily, formatDuration } from './rng.js';

const $ = id => document.getElementById(id);
let H = {};
let currentState = null;
let levelPage = 1;
let toastTimer = 0;
let announceTimer = 0;
let modalState = { open: false, lastFocus: null, dismissible: true, onClose: null };
let bound = false;

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function modeById(id) { return MODES.find(m => m.id === id) || MODES[0]; }

function modeIcon(id, size = 20) {
  const common = `viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  const icons = {
    classic: `<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>`,
    memory: `<path d="M4 8c2.5-2.8 5.5 2.8 8 0s5.5 2.8 8 0"/><path d="M4 13c2.5-2.8 5.5 2.8 8 0s5.5 2.8 8 0"/><circle cx="12" cy="18" r="1.4" fill="currentColor" stroke="none"/>`,
    speed: `<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>`,
    zen: `<path d="M12 20c-4.6-1.8-7.5-5.5-7.5-10.2 3.8 0 6.5 1.8 7.5 4.7 1-2.9 3.7-4.7 7.5-4.7 0 4.7-2.9 8.4-7.5 10.2z"/><path d="M12 14.5V21"/>`,
    daily: `<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/>`
  };
  return `<svg ${common}>${icons[id] || icons.classic}</svg>`;
}

function starMarkup(stars, total = 3) {
  return '★'.repeat(Math.max(0, stars)) + '☆'.repeat(Math.max(0, total - stars));
}

function refreshI18n() {
  applyStatic(document);
  updateSoundButton();
}

export function toast(msg, ms = 2400) {
  const el = $('toast');
  if (!el || !msg) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms);
}

export function announce(msg) {
  const el = $('boardAnnounce');
  if (!el) return;
  el.textContent = '';
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => { el.textContent = String(msg || ''); }, 20);
}

export function boardMessage(text, duration = 0) {
  const el = $('boardMessage');
  if (!el) return;
  clearTimeout(boardMessage._t);
  if (!text) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.textContent = text;
  el.hidden = false;
  if (duration > 0) boardMessage._t = setTimeout(() => { el.hidden = true; }, duration);
}

function autofocusTarget() {
  return $('modal').querySelector('[data-autofocus]') || $('modalActions').querySelector('button') || $('modalClose');
}

export function closeModal(options = {}) {
  if (!modalState.open) return;
  const { fromAction = false } = options;
  const onClose = modalState.onClose;
  const last = modalState.lastFocus;
  modalState.open = false;
  modalState.onClose = null;
  const modal = $('modal');
  modal.hidden = true;
  document.body.classList.remove('modal-open');
  $('modalBody').innerHTML = '';
  $('modalActions').innerHTML = '';
  if (last && document.contains(last) && typeof last.focus === 'function') {
    try { last.focus({ preventScroll: true }); } catch (e) {}
  }
  if (!fromAction && typeof onClose === 'function') onClose();
}

export function modal(opts) {
  const { title = '', html = '', actions = [], onClose = null, dismissible = true, onMount = null } = opts || {};
  modalState.lastFocus = document.activeElement;
  modalState.onClose = onClose;
  modalState.dismissible = dismissible;
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = html;
  const bar = $('modalActions');
  bar.innerHTML = '';
  (actions.length ? actions : [{ label: t('ok'), primary: true }]).forEach((a, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sp-btn ' + (a.primary ? 'sp-btn--primary' : a.ghost === false ? 'sp-btn--soft' : 'sp-btn--ghost');
    b.textContent = a.label;
    if (a.id) b.id = a.id;
    if (a.autofocus || (!actions.some(x => x.autofocus) && a.primary && i === actions.findIndex(x => x.primary))) b.dataset.autofocus = 'true';
    b.addEventListener('click', () => {
      const fn = a.fn;
      closeModal({ fromAction: true });
      if (typeof fn === 'function') fn();
    });
    bar.appendChild(b);
  });
  $('modal').hidden = false;
  document.body.classList.add('modal-open');
  if (typeof onMount === 'function') onMount($('modalBody'), $('modal'));
  const target = autofocusTarget();
  if (target) requestAnimationFrame(() => { try { target.focus({ preventScroll: true }); } catch (e) {} });
  modalState.open = true;
}

function trapFocus(e) {
  if (e.key !== 'Tab') return;
  const box = $('modal').querySelector('.sp-modal__box');
  if (!box) return;
  const focusables = [...box.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter(el => el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0], last = focusables[focusables.length - 1];
  if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) {
    e.preventDefault(); first.focus();
  }
}

export function renderHUD(s = currentState) {
  if (!s) return;
  currentState = s;
  const lang = getLang();
  const mode = modeById(s.mode);
  $('levelLabel').textContent = t('level') + ' ' + s.level;
  $('modeChip').textContent = mode[lang] || mode.en;
  $('diffChip').textContent = t(s.difficulty);
  $('scoreVal').textContent = Math.round(s.score).toLocaleString(lang === 'it' ? 'it-IT' : 'en-US');
  $('comboVal').textContent = '×' + s.combo;
  if (s.mode === 'speed') {
    $('timer').textContent = Math.max(0, Math.ceil(SPEED_SECONDS - s.elapsed)) + 's';
  } else if (s.mode === 'zen') {
    $('timer').textContent = '∞';
  } else {
    $('timer').textContent = Math.floor(s.elapsed / 60).toString().padStart(2, '0') + ':' + Math.floor(s.elapsed % 60).toString().padStart(2, '0');
  }
  const livesEl = $('livesVal');
  livesEl.textContent = s.mode === 'zen' ? '∞' : '♥'.repeat(Math.max(0, s.lives)) + '♡'.repeat(Math.max(0, 3 - s.lives));
  livesEl.setAttribute('aria-label', t('lives'));
  $('sequenceOk').textContent = s.progress + ' / ' + s.length;
  $('movesCount').textContent = s.moves;
  $('hintCount').textContent = s.hints;
  const pct = Math.round(s.progress / Math.max(1, s.length) * 100);
  $('progressFill').style.width = pct + '%';
  $('progressBar').setAttribute('aria-valuenow', String(pct));
  $('undoBtn').disabled = s.status !== 'playing' || s.progress <= 0;
  $('hintBtn').disabled = s.status !== 'playing' || s.hints <= 0;
  $('nextBtn').disabled = !(s.status === 'complete' || s.status === 'gameover');
  $('shapeLabel').textContent = s.shape ? t('shape') + ': ' + t('shape_' + s.shape) : '';

  let objective = t('objectiveReach', { level: s.level });
  if (s.status === 'preview') objective = t('objectivePreview');
  else if (s.status === 'complete') objective = t('objectiveDone');
  else if (s.status === 'gameover') objective = t('objectiveFailed');
  else if (s.status === 'playing'){
    if (s.mode === 'speed') objective = t('objectiveSpeed');
    else if (s.mode === 'zen') objective = t('objectiveZen');
    else if (s.mode === 'daily') objective = t('objectiveDaily', { n: s.length });
  }
  $('objective').textContent = objective;

  let statusKey = 'statusReady';
  if (s.status === 'preview') statusKey = 'statusPreview';
  else if (s.status === 'complete') statusKey = 'statusComplete';
  else if (s.status === 'gameover') statusKey = 'statusGameOver';
  else if (s.status === 'playing') statusKey = s.mode === 'speed' ? 'statusSpeed' : s.mode === 'zen' ? 'statusZen' : 'statusPlaying';
  const statusEl = $('statusLabel');
  statusEl.textContent = t(statusKey);
  statusEl.dataset.state = s.status || 'menu';
}

export function renderModePicker() {
  const box = $('modePicker');
  if (!box) return;
  const lang = getLang();
  box.innerHTML = MODES.map(m => {
    const active = profile.settings.mode === m.id;
    return `<button type="button" class="sp-mode${active ? ' is-active' : ''}" data-mode="${m.id}" aria-pressed="${active}" style="--mode-accent:${m.accent}">
      <span class="sp-mode__icon">${modeIcon(m.id, 18)}</span>
      <span class="sp-mode__body"><b>${esc(m[lang] || m.en)}</b><small>${esc(m.desc[lang] || m.desc.en)}</small></span>
    </button>`;
  }).join('');
  box.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => { if (H.setMode) H.setMode(btn.dataset.mode); });
  });
}

export function renderDifficulty() {
  const box = $('diffPicker');
  if (!box) return;
  box.innerHTML = Object.keys(DIFFICULTY).map(key => {
    const active = profile.settings.difficulty === key;
    return `<button type="button" class="sp-diff${active ? ' is-active' : ''}" data-diff="${key}" aria-pressed="${active}">${esc(t(key))}</button>`;
  }).join('');
  box.querySelectorAll('[data-diff]').forEach(btn => {
    btn.addEventListener('click', () => { if (H.setDifficulty) H.setDifficulty(btn.dataset.diff); });
  });
}

export function renderModeHelp() {
  const el = $('modeHelp');
  if (!el) return;
  const mode = modeById(profile.settings.mode);
  const lang = getLang();
  el.textContent = mode.desc[lang] || mode.desc.en;
}

export function renderLevels() {
  const grid = $('levelGrid');
  if (!grid) return;
  const totalPages = PAGES;
  levelPage = Math.max(1, Math.min(totalPages, levelPage));
  const current = currentState?.level || profile.lastLevel || 1;
  const open = new Set(profile.unlocked);
  const start = (levelPage - 1) * PAGE_SIZE + 1;
  const end = Math.min(MAX_LEVEL, start + PAGE_SIZE - 1);
  let html = '';
  for (let i = start; i <= end; i++) {
    const unlocked = open.has(i);
    const stars = profile.stars[i] || 0;
    const classes = ['sp-level'];
    if (!unlocked) classes.push('is-locked');
    if (i === current) classes.push('is-current');
    if (stars > 0) classes.push('is-done');
    const label = unlocked ? `${t('level')} ${i} · ${starMarkup(stars)}` : `${t('level')} ${i} · ${t('locked')}`;
    html += `<button type="button" class="${classes.join(' ')}" data-level="${i}" ${unlocked ? '' : 'disabled'} aria-label="${esc(label)}">
      <b>${i}</b><small>${unlocked ? starMarkup(stars) : '·'}</small>
    </button>`;
  }
  grid.innerHTML = html;
  grid.querySelectorAll('[data-level]').forEach(btn => {
    btn.addEventListener('click', () => { if (H.playLevel) H.playLevel(Number(btn.dataset.level)); });
  });
  const totalStars = Object.values(profile.stars).reduce((sum, n) => sum + n, 0);
  const starsEl = $('starsTotal');
  if (starsEl) starsEl.textContent = totalStars + '/' + MAX_STARS;
  const label = $('pageLabel');
  if (label) label.textContent = t('pageOf', { page: levelPage, total: totalPages });
  $('pagePrev').disabled = levelPage <= 1;
  $('pageNext').disabled = levelPage >= totalPages;
  const banner = $('dailyBanner');
  if (banner){
    const record = getDaily();
    const remain = formatDuration(msUntilNextDaily());
    banner.textContent = record
      ? `${t('dailyDone')} · ${starMarkup(record.stars)} · ${t('dailyNext', { time: remain })}`
      : `${t('dailyLevel')} ${dailyLevel()} · ${t('dailyNext', { time: remain })}`;
  }
}

export function renderStats() {
  const box = $('statsGrid');
  if (!box) return;
  const s = profile.stats;
  const acc = s.moves ? Math.round(s.hits / s.moves * 100) : 0;
  const cards = [
    [t('totalScore'), s.score.toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-US')],
    [t('levelsDone'), Object.keys(profile.stars).length],
    [t('accuracy'), acc + '%'],
    [t('played'), s.played],
    [t('wins'), s.wins],
    [t('unlocked'), profile.unlocked.length]
  ];
  box.innerHTML = cards.map(([label, value]) => `<div class="sp-stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`).join('');
  const rank = rankFor();
  $('rankChip').textContent = t(rank.key);
  $('xpFill').style.width = Math.round(rank.progress * 100) + '%';
  $('xpBar').setAttribute('aria-valuenow', String(Math.round(rank.progress * 100)));
  $('xpLabel').textContent = t('xp') + ' ' + profile.xp + (rank.next ? ' / ' + rank.next : '');
}

export function renderAchievements() {
  const box = $('achievementGrid');
  if (!box) return;
  box.innerHTML = ACHIEVEMENTS.map(a => {
    const unlocked = !!profile.achievements[a.id];
    return `<div class="sp-achievement${unlocked ? ' is-unlocked' : ''}" title="${esc(t(a.descKey))}">
      <span class="sp-achievement__mark" aria-hidden="true">${unlocked ? '✦' : '·'}</span>
      <span class="sp-achievement__body"><b>${esc(t(a.nameKey))}</b><small>${esc(t(a.descKey))}</small></span>
    </div>`;
  }).join('');
}

export function renderTitle() {
  const hasProgress = (profile.lastLevel || 1) > 1 || (profile.stats && profile.stats.played > 0) || Object.keys(profile.stars).length > 0;
  const label = $('playBtnLabel');
  if (label) label.textContent = hasProgress ? t('continueLevel', { level: profile.lastLevel || 1 }) : t('play');
  const info = $('titleSaveInfo');
  if (info){
    const totalStars = Object.values(profile.stars).reduce((sum, n) => sum + n, 0);
    const rank = rankFor();
    info.textContent = hasProgress
      ? `${totalStars}/${MAX_STARS} ${t('stars')} · ${t('rank')} ${t(rank.key)} · ${t('xp')} ${profile.xp}`
      : t('titleMeta');
  }
  const stats = $('titleStats');
  if (stats){
    const totalStars = Object.values(profile.stars).reduce((sum, n) => sum + n, 0);
    const rank = rankFor();
    const best = Math.max(0, ...Object.values(profile.best));
    const daily = getDaily();
    const cards = [
      [totalStars + '/' + MAX_STARS, t('totalStars')],
      [t(rank.key), t('rank')],
      [best.toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-US'), t('best')],
      [daily ? '★ ' + daily.score : '—', t('daily')]
    ];
    stats.innerHTML = cards.map(([value, name]) => `<div class="sp-title__stat"><b>${esc(value)}</b><span>${esc(name)}</span></div>`).join('');
  }
}

export function updateSoundButton() {
  const btn = $('soundBtn');
  if (!btn) return;
  const on = profile.settings.sound !== false;
  btn.classList.toggle('is-muted', !on);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.title = t(on ? 'soundOn' : 'soundOff');
  btn.setAttribute('aria-label', t('sound') + ': ' + t(on ? 'soundOn' : 'soundOff'));
}

export function setPageForLevel(level) {
  levelPage = Math.max(1, Math.min(PAGES, Math.ceil((Number(level) || 1) / PAGE_SIZE)));
  renderLevels();
}

export function setCurrentState(s) {
  currentState = s;
}

export function renderAll() {
  refreshI18n();
  renderModePicker();
  renderDifficulty();
  renderModeHelp();
  renderLevels();
  renderStats();
  renderAchievements();
  renderTitle();
  if (currentState) renderHUD(currentState);
}

function refreshSettingsControls() {
  document.querySelectorAll('#modalBody [data-setting]').forEach(btn => {
    const key = btn.dataset.setting;
    const on = key === 'sound' ? profile.settings.sound !== false : !!profile.settings[key];
    btn.classList.toggle('is-off', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    const label = btn.querySelector('span:last-child');
    if (label){
      if (key === 'sound') label.textContent = t(on ? 'soundOn' : 'soundOff');
      else if (key === 'effects') label.textContent = t(on ? 'fxOn' : 'fxOff');
      else if (key === 'contrast') label.textContent = t(on ? 'contrastOn' : 'contrastOff');
    }
  });
  const vol = $('settingVolume');
  if (vol && document.activeElement !== vol) vol.value = String(profile.settings.volume ?? 0.7);
}

export function openSettings() {
  const html = `
    <div class="sp-settings">
      <div class="sp-settings__row">
        <span class="sp-settings__label">${esc(t('sound'))}</span>
        <button type="button" class="sp-toggle${profile.settings.sound === false ? ' is-off' : ''}" data-setting="sound" aria-pressed="${profile.settings.sound !== false}">
          <span class="sp-toggle__dot" aria-hidden="true"></span><span>${esc(t(profile.settings.sound !== false ? 'soundOn' : 'soundOff'))}</span>
        </button>
      </div>
      <label class="sp-field">
        <span class="sp-settings__label">${esc(t('volume'))}</span>
        <input id="settingVolume" class="sp-range" type="range" min="0" max="1" step="0.05" value="${Number(profile.settings.volume ?? 0.7)}" aria-label="${esc(t('volume'))}">
      </label>
      <div class="sp-settings__row">
        <span class="sp-settings__label">${esc(t('effects'))}</span>
        <button type="button" class="sp-toggle${profile.settings.effects === false ? ' is-off' : ''}" data-setting="effects" aria-pressed="${profile.settings.effects !== false}">
          <span class="sp-toggle__dot" aria-hidden="true"></span><span>${esc(t(profile.settings.effects === false ? 'fxOff' : 'fxOn'))}</span>
        </button>
      </div>
      <div class="sp-settings__row">
        <span class="sp-settings__label">${esc(t('highContrast'))}</span>
        <button type="button" class="sp-toggle${profile.settings.contrast ? '' : ' is-off'}" data-setting="contrast" aria-pressed="${!!profile.settings.contrast}">
          <span class="sp-toggle__dot" aria-hidden="true"></span><span>${esc(t(profile.settings.contrast ? 'contrastOn' : 'contrastOff'))}</span>
        </button>
      </div>
      <p class="sp-panel__hint">${esc(t('keyboardHelp'))}</p>
    </div>`;
  modal({
    title: t('settings'),
    html,
    actions: [
      { label: t('reset'), fn: () => { if (H.confirmReset) H.confirmReset(); } },
      { label: t('close'), primary: true }
    ],
    onMount: body => {
      body.querySelectorAll('[data-setting]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.setting;
          if (H.toggleSetting) H.toggleSetting(key);
          refreshSettingsControls();
        });
      });
      const vol = body.querySelector('#settingVolume');
      if (vol) vol.addEventListener('input', () => { if (H.setVolume) H.setVolume(Number(vol.value)); });
    }
  });
}

export function openHow() {
  const lang = getLang();
  const list = MODES.map(m => `<li class="sp-how__item"><span class="sp-mode__icon" style="--mode-accent:${m.accent}">${modeIcon(m.id, 18)}</span><span><b>${esc(m[lang] || m.en)}</b><small>${esc(m.desc[lang] || m.desc.en)}</small></span></li>`).join('');
  modal({
    title: t('how'),
    html: `<p class="sp-modal__lead">${esc(t('howText'))}</p><ul class="sp-how">${list}</ul><p class="sp-panel__hint">${esc(t('keyboardHelp'))}</p>`,
    actions: [{ label: t('ok'), primary: true }]
  });
}

export function confirmReset() {
  modal({
    title: t('reset'),
    html: `<p class="sp-modal__lead">${esc(t('resetConfirm'))}</p>`,
    actions: [
      { label: t('cancel') },
      { label: t('ok'), primary: true, fn: () => { if (H.resetProgress) H.resetProgress(); } }
    ]
  });
}

export function showResult(s, reason, extra = {}) {
  const win = s.status === 'complete';
  const speed = s.mode === 'speed';
  const title = win ? t('levelComplete') : speed ? t('speedOver') : t('gameOver');
  const accuracy = s.moves ? Math.round(s.hits / s.moves * 100) : 0;
  const recordBadge = extra.newRecord ? `<span class="sp-result__record">${esc(t('newRecord'))}</span>` : '';
  let body = '';
  if (speed){
    body = `<div class="sp-result">
      <div class="sp-result__hero"><b>${s.speedPatterns}</b><span>${esc(t('patternsCleared'))}</span></div>
      <div class="sp-result__grid">
        <div class="sp-stat"><b>${s.score.toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-US')}</b><span>${esc(t('totalScore'))}</span></div>
        <div class="sp-stat"><b>×${s.maxCombo}</b><span>${esc(t('combo'))}</span></div>
        ${extra.xpGain ? `<div class="sp-stat"><b>+${extra.xpGain}</b><span>${esc(t('xp'))}</span></div>` : ''}
      </div>${recordBadge}
    </div>`;
  } else if (win){
    body = `<div class="sp-result">
      <div class="sp-result__stars" aria-label="${s.stars} / 3">${starMarkup(s.stars)}</div>
      <div class="sp-result__grid">
        <div class="sp-stat"><b>${s.score.toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-US')}</b><span>${esc(t('score'))}</span></div>
        <div class="sp-stat"><b>${accuracy}%</b><span>${esc(t('accuracy'))}</span></div>
        <div class="sp-stat"><b>×${s.maxCombo}</b><span>${esc(t('combo'))}</span></div>
        ${extra.xpGain ? `<div class="sp-stat"><b>+${extra.xpGain}</b><span>${esc(t('xp'))}</span></div>` : ''}
      </div>${recordBadge}
    </div>`;
  } else {
    body = `<div class="sp-result">
      <div class="sp-result__hero sp-result__hero--lose">${reason === 'lives' ? esc(t('noLives')) : esc(t('gameOver'))}</div>
      <div class="sp-result__grid">
        <div class="sp-stat"><b>${s.score.toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-US')}</b><span>${esc(t('score'))}</span></div>
        <div class="sp-stat"><b>${accuracy}%</b><span>${esc(t('accuracy'))}</span></div>
        <div class="sp-stat"><b>${s.level}</b><span>${esc(t('level'))}</span></div>
      </div>
    </div>`;
  }
  const actions = [];
  if (win){
    actions.push({ label: t('retry'), fn: () => { if (H.playLevel) H.playLevel(s.level, s.mode, s.difficulty); } });
    if (s.mode === 'daily'){
      actions.push({ label: t('backToTitle'), primary: true, fn: () => { if (H.backToTitle) H.backToTitle(); } });
    } else {
      actions.push({ label: t('next'), primary: true, fn: () => { if (H.nextLevel) H.nextLevel(); } });
    }
  } else {
    actions.push({ label: t('retry'), fn: () => { if (H.playLevel) H.playLevel(s.level, s.mode, s.difficulty); } });
    actions.push({ label: t('backToTitle'), primary: true, fn: () => { if (H.backToTitle) H.backToTitle(); } });
  }
  modal({ title, html: body, actions });
}

export function initUI(handlers) {
  H = handlers;
  if (bound) return;
  bound = true;
  applyStatic(document);
  $('undoBtn').addEventListener('click', () => H.undo && H.undo());
  $('hintBtn').addEventListener('click', () => H.hint && H.hint());
  $('nextBtn').addEventListener('click', () => H.nextLevel && H.nextLevel());
  $('soundBtn').addEventListener('click', () => H.toggleSound && H.toggleSound());
  $('settingsBtn').addEventListener('click', openSettings);
  $('homeBtn').addEventListener('click', () => H.backToTitle && H.backToTitle());
  $('howBtn').addEventListener('click', openHow);
  $('dailyBtn').addEventListener('click', () => H.playDaily && H.playDaily());
  $('playBtn').addEventListener('click', () => H.playMain && H.playMain());
  $('pagePrev').addEventListener('click', () => {
    levelPage = Math.max(1, levelPage - 1);
    renderLevels();
  });
  $('pageNext').addEventListener('click', () => {
    levelPage = Math.min(PAGES, levelPage + 1);
    renderLevels();
  });
  $('jumpCurrent').addEventListener('click', () => {
    setPageForLevel(currentState?.level || profile.lastLevel || 1);
  });
  $('modalClose').addEventListener('click', () => closeModal());
  $('modal').addEventListener('click', e => {
    if (e.target === $('modal') && modalState.dismissible) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (!modalState.open) return;
    if (e.key === 'Escape'){
      e.preventDefault();
      if (modalState.dismissible) closeModal();
      return;
    }
    trapFocus(e);
  });
  window.addEventListener('puzzle:langchange', () => {
    renderAll();
  });
  renderAll();
}

export const ui = {
  initUI, renderAll, renderHUD, renderLevels, renderStats, renderAchievements, renderTitle,
  renderModePicker, renderDifficulty, renderModeHelp, setPageForLevel, setCurrentState,
  refreshI18n, updateSoundButton, modal, closeModal, toast, announce, boardMessage, openSettings,
  openHow, confirmReset, showResult, esc, trapFocus
};
