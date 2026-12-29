/* Morse Studio — panels, reference chart, training, favorites and dialogs */
import { MORSE } from './config.js';
import { stats as morseStats, durationSeconds } from './codec.js';
import { t, applyStatic } from './i18n.js';
import { profile } from './storage.js';

const $ = id => document.getElementById(id);
let H = {};
let trainTab = 'flashcards';
let lastFocus = null;

export function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('on'), 2200);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
export { esc };

export function closeModal() {
  const modal = $('modal');
  if (!modal) return;
  modal.classList.add('hidden');
  if (lastFocus && typeof lastFocus.focus === 'function') {
    lastFocus.focus();
  }
  lastFocus = null;
}

export function modal(title, html, actions) {
  const modalEl = $('modal');
  lastFocus = document.activeElement;
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = html;
  const bar = $('modalActions');
  bar.innerHTML = '';
  (actions || [{ label: t('ok') }]).forEach(a => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ms-btn ' + (a.primary ? 'ms-btn--primary' : 'ms-btn--ghost');
    b.textContent = a.label;
    b.onclick = () => { closeModal(); a.fn?.(); };
    bar.appendChild(b);
  });
  modalEl.classList.remove('hidden');
  const first = bar.querySelector('button') || modalEl.querySelector('.modal-box');
  setTimeout(() => first?.focus?.(), 20);
}

export function counts(inputLen, outputLen) {
  $('inputCount').textContent = inputLen + ' ' + t('chars');
  $('outputCount').textContent = outputLen + ' ' + t('chars');
}

export function status(text) {
  const el = $('statusLabel');
  if (el) el.textContent = text;
}

export function unknownNote(chars) {
  const el = $('unknownNote');
  if (!el) return;
  if (!chars || !chars.length) { el.classList.add('hidden'); return; }
  el.textContent = t('unknown') + ': ' + chars.map(esc).join(' · ');
  el.classList.remove('hidden');
}

export function renderStats(morse) {
  const s = morseStats(morse || '');
  const duration = durationSeconds(morse || '', profile.settings.wpm || 14);
  const set = (id, value) => { const el = $(id); if (el) el.textContent = value; };
  set('statDots', String(s.dots));
  set('statDashes', String(s.dashes));
  set('statUnits', String(s.units));
  set('statDuration', duration > 0 ? (duration < 10 ? duration.toFixed(1) + 's' : Math.round(duration) + 's') : '0s');
}

function refCategory(ch) {
  if (/^[A-Z]$/.test(ch)) return 'letters';
  if (/^[0-9]$/.test(ch)) return 'numbers';
  return 'punctuation';
}

export function renderReference(filter = '', category = 'all') {
  const grid = $('refGrid');
  if (!grid) return;
  const q = filter.trim().toUpperCase();
  const cat = category || $('refCategory')?.value || 'all';
  const items = Object.keys(MORSE).filter(k => {
    if (cat !== 'all' && refCategory(k) !== cat) return false;
    return !q || k === q || MORSE[k].includes(q);
  });
  grid.innerHTML = items.map(ch => `<button type="button" class="ref-item" data-ch="${esc(ch)}" title="${t('clickToPlay')}" aria-label="${esc(ch)} ${esc(MORSE[ch])}">
    <span class="ref-char">${esc(ch)}</span><span class="ref-morse">${MORSE[ch]}</span></button>`).join('');
  const count = $('refCount');
  if (count) count.textContent = String(items.length);
  grid.querySelectorAll('[data-ch]').forEach(el => { el.onclick = () => H.refPlay?.(el.dataset.ch); });
}

export function renderHistory() {
  const panel = $('historyPanel');
  if (!panel) return;
  const list = profile.history;
  const clearBtn = $('clearHistoryBtn');
  if (clearBtn) clearBtn.hidden = list.length === 0;
  panel.innerHTML = list.length ? list.map((h, i) =>
    `<button type="button" class="hist-row" data-i="${i}"><span class="hist-input">${esc(h.input.slice(0, 60) || '—')}</span>
      <span class="hist-output">${esc(h.output.slice(0, 60) || '—')}</span><span class="act" aria-hidden="true">↩</span></button>`).join('')
    : `<div class="ms-empty">${t('empty')}</div>`;
  panel.querySelectorAll('[data-i]').forEach(el => { el.onclick = () => H.restore?.(+el.dataset.i); });
}

export function renderFavorites() {
  const panel = $('favPanel');
  if (!panel) return;
  const list = profile.favorites || [];
  panel.innerHTML = list.length ? list.map((f, i) =>
    `<div class="fav-row">
      <button type="button" class="fav-open" data-fi="${i}" aria-label="${t('restore')} ${esc(f.input.slice(0, 40))}">
        <span class="hist-input">${esc(f.input.slice(0, 60) || '—')}</span>
        <span class="hist-output">${esc(f.output.slice(0, 60) || '—')}</span>
      </button>
      <button type="button" class="fav-remove" data-fr="${i}" aria-label="${t('remove')} ${esc(f.input.slice(0, 40))}" title="${t('remove')}">✕</button>
    </div>`).join('')
    : `<div class="ms-empty">${t('favoritesEmpty')}</div>`;
  panel.querySelectorAll('[data-fi]').forEach(el => { el.onclick = () => H.restoreFavorite?.(+el.dataset.fi); });
  panel.querySelectorAll('[data-fr]').forEach(el => { el.onclick = () => H.removeFavorite?.(+el.dataset.fr); });
}

export function renderTrain(data = {}) {
  const body = $('trainBody');
  if (!body) return;
  document.querySelectorAll('[data-train]').forEach(b => {
    const on = b.dataset.train === trainTab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  if (trainTab === 'flashcards') {
    body.innerHTML = `<div class="train-content">
      <div class="train-prompt">${esc(data.code || '··')}</div>
      <input class="train-input" id="trainGuess" maxlength="1" autocomplete="off" aria-label="${t('guess')}" placeholder="${t('guess')}">
      <button type="button" class="ms-btn ms-btn--primary" id="trainCheck">${t('check')}</button>
      <div class="train-feedback ${data.feedbackClass || ''}" id="trainFeedback" aria-live="polite">${esc(data.feedback || '')}</div>
      <div class="train-stats"><span>${t('score')} <b>${data.score || 0}</b></span>
        <span>${t('streak')} <b>${data.streak || 0}</b></span>
        <span>${t('best')} <b>${profile.records.flashcards || 0}</b></span></div></div>`;
    $('trainCheck').onclick = () => H.checkFlash?.($('trainGuess').value);
    $('trainGuess').onkeydown = e => { if (e.key === 'Enter') H.checkFlash?.($('trainGuess').value); };
    setTimeout(() => $('trainGuess')?.focus?.({ preventScroll: true }), 0);
  } else if (trainTab === 'dictation') {
    body.innerHTML = `<div class="train-content">
      <div class="train-prompt">${esc(data.expected ? '•••••' : '🎧')}</div>
      <button type="button" class="ms-btn ms-btn--primary" id="dictPlay">${t('play')}</button>
      <input class="train-input" id="dictGuess" autocomplete="off" aria-label="${t('dictation')}" placeholder="${t('dictation')}">
      <button type="button" class="ms-btn" id="dictCheck">${t('check')}</button>
      <div class="train-feedback ${data.feedbackClass || ''}" id="trainFeedback" aria-live="polite">${esc(data.feedback || '')}</div>
      <div class="train-stats"><span>${t('score')} <b>${data.score || 0}</b></span>
        <span>${t('best')} <b>${profile.records.dictation || 0}</b></span></div></div>`;
    $('dictPlay').onclick = () => H.playDictation?.();
    $('dictCheck').onclick = () => H.checkDict?.($('dictGuess').value);
  } else {
    body.innerHTML = `<div class="train-content">
      <div class="train-prompt" id="speedPrompt">${esc(data.prompt || '—')}</div>
      <input class="train-input" id="speedGuess" autocomplete="off" aria-label="${t('speed')}" placeholder="${t('speed')}">
      <div class="train-stats"><span>${t('timeLeft')} <b id="speedTime">${data.seconds || 60}s</b></span>
        <span>${t('score')} <b id="speedScore">${data.score || 0}</b></span>
        <span>${t('best')} <b>${profile.records.speed || 0}</b></span></div>
      <button type="button" class="ms-btn ms-btn--primary" id="speedStart">${t('start')}</button></div>`;
    $('speedStart').onclick = () => H.startSpeed?.();
  }
}

export function playToken(index, tokens = []) {
  const el = $('playToken');
  if (!el) return;
  if (index < 0 || !tokens[index] || tokens[index] === '/') {
    el.hidden = true;
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.classList.remove('hidden');
  el.textContent = `SYM ${index + 1} · ${tokens[index]}`;
}

function togglePanels(button, panels) {
  const expanded = button.getAttribute('aria-expanded') === 'true';
  const next = !expanded;
  button.setAttribute('aria-expanded', String(next));
  panels.forEach(el => { if (el) el.classList.toggle('hidden', !next); });
}

export function initUI(handlers) {
  H = handlers;
  applyStatic(document);
  const s = profile.settings;
  $('wpm').value = s.wpm;
  $('wpmVal').textContent = s.wpm;
  $('freq').value = s.freq;
  $('freqVal').textContent = s.freq;
  $('volume').value = Math.round(s.volume * 100);
  $('volumeVal').textContent = Math.round(s.volume * 100);
  $('strict').checked = !!s.strict;
  if ($('waveform')) $('waveform').value = s.waveform || 'sine';

  $('toMorse').onclick = () => H.toMorse?.();
  $('toText').onclick = () => H.toText?.();
  $('swapBtn').onclick = () => H.swap?.();
  $('clearBtn').onclick = () => H.clear?.();
  $('copyInput').onclick = () => H.copy?.($('inputText').value);
  $('copyOutput').onclick = () => H.copy?.($('outputText').value);
  $('importBtn').onclick = () => $('importFile').click();
  $('importFile').onchange = e => H.file?.(e.target.files?.[0]);
  $('dropZone').addEventListener('click', () => $('importFile').click());
  ['dragover', 'dragenter'].forEach(ev => $('dropZone').addEventListener(ev, e => { e.preventDefault(); $('dropZone').classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach(ev => $('dropZone').addEventListener(ev, e => { e.preventDefault(); $('dropZone').classList.remove('dragover'); }));
  $('dropZone').addEventListener('drop', e => H.file?.(e.dataTransfer?.files?.[0]));

  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.onclick = () => H.preset?.(btn.dataset.preset);
  });

  $('favBtn').onclick = () => H.favorite?.();
  $('exportTxt').onclick = () => H.exportTxt?.();
  $('exportWav').onclick = () => H.exportWav?.();
  $('shareBtn').onclick = () => H.share?.();
  $('playBtn').onclick = () => H.play?.();
  $('pauseBtn').onclick = () => H.pause?.();
  $('stopBtn').onclick = () => H.stop?.();

  $('wpm').oninput = e => { $('wpmVal').textContent = e.target.value; H.setting?.({ wpm: +e.target.value }); renderStats($('outputText').value); };
  $('freq').oninput = e => { $('freqVal').textContent = e.target.value; H.setting?.({ freq: +e.target.value }); };
  $('volume').oninput = e => { $('volumeVal').textContent = e.target.value; H.setting?.({ volume: +e.target.value / 100 }); };
  if ($('waveform')) $('waveform').onchange = e => H.setting?.({ waveform: e.target.value });
  $('strict').onchange = e => { H.setting?.({ strict: e.target.checked }); H.autoDecode?.(); };

  $('refToggle').onclick = () => togglePanels($('refToggle'), [$('refTools'), $('refGrid')]);
  $('refSearch').oninput = e => renderReference(e.target.value, $('refCategory')?.value || 'all');
  if ($('refCategory')) $('refCategory').onchange = e => renderReference($('refSearch').value, e.target.value);
  $('histToggle').onclick = () => togglePanels($('histToggle'), [$('historyPanel')]);
  $('trainToggle').onclick = () => togglePanels($('trainToggle'), [$('trainPanel')]);
  $('favToggle').onclick = () => togglePanels($('favToggle'), [$('favPanel')]);
  $('clearHistoryBtn').onclick = () => H.clearHistory?.();
  $('resetProgressBtn').onclick = () => H.resetProgress?.();
  document.querySelectorAll('[data-train]').forEach(b => {
    b.onclick = () => {
      trainTab = b.dataset.train;
      renderTrain(H.trainData?.() || {});
    };
  });

  const modalEl = $('modal');
  modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !modalEl.classList.contains('hidden')) { e.preventDefault(); closeModal(); return; }
    const modalOpen = !modalEl.classList.contains('hidden');
    if (modalOpen) {
      if (e.key === 'Tab') {
        const focusables = [...modalEl.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el => !el.disabled);
        if (focusables.length) {
          const first = focusables[0], last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); H.toMorse?.(); }
    const activeTag = document.activeElement?.tagName;
    const interactive = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(activeTag) || document.activeElement?.isContentEditable;
    if (e.code === 'Space' && !interactive) { e.preventDefault(); H.play?.(); }
  });

  window.addEventListener('morse:langchange', () => {
    applyStatic(document);
    renderReference($('refSearch').value, $('refCategory')?.value || 'all');
    renderHistory();
    renderFavorites();
    renderTrain(H.trainData?.() || {});
    renderStats($('outputText').value);
    counts($('inputText').value.length, $('outputText').value.length);
  });

  renderReference();
  renderHistory();
  renderFavorites();
  renderTrain(H.trainData?.() || {});
  renderStats($('outputText').value);
  counts($('inputText').value.length, $('outputText').value.length);
  $('statusLabel').setAttribute('role', 'status');
  $('statusLabel').setAttribute('aria-live', 'polite');
}

export const ui = {
  initUI, toast, modal, closeModal, counts, status, unknownNote,
  renderReference, renderHistory, renderFavorites, renderStats, renderTrain, playToken,
  get trainTab() { return trainTab; }
};
