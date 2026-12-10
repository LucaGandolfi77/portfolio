/**
 * Raven's Progressive Matrices — Main Application Controller
 */

import { buildStandardItems, buildQuickItems, generateProceduralItems, DOMAINS } from './engine.js';
import { renderCellSVG } from './renderer.js';
import { evaluateAssessment, renderBellCurveSVG, formatPercentile } from './scoring.js';
import {
  loadPrefs,
  savePrefs,
  loadHistory,
  saveResultToHistory,
  clearHistory,
  saveActiveSession,
  loadActiveSession,
  clearActiveSession
} from './storage.js';
import { formatDuration, buildSummaryText, renderResultCardBlob } from './share.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const SET_NAMES = {
  1: 'Set I · Foundation',
  2: 'Set II · Relational',
  3: 'Set III · Analytic'
};

const MODE_CONFIG = {
  standard: { label: 'Standard Assessment', durationSec: 30 * 60 },
  quick: { label: 'Quick Screening', durationSec: 15 * 60 },
  practice: { label: 'Practice & Rule Explorer', durationSec: 0 }
};

const $ = (id) => document.getElementById(id);

const state = {
  view: 'home', // 'home' | 'test' | 'results'
  prefs: loadPrefs(),
  mode: 'standard',
  seed: null,
  items: [],
  answers: [],
  flags: [],
  itemTimesMs: [],
  currentIndex: 0,
  itemEnteredAt: 0,
  startedAt: 0,
  remainingSec: 0,
  timerHandle: null,
  lastResult: null,
  reviewFilter: 'all',
  reviewIndex: 0,
  installPrompt: null
};

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', next === 'light' ? '#f3f2ec' : '#0b0f17');
  $('btn-theme').textContent = next === 'light' ? 'Dark Mode' : 'Light Mode';
  state.prefs = savePrefs({ theme: next });
}

function setView(viewName) {
  state.view = viewName;
  $('view-home').classList.toggle('hidden', viewName !== 'home');
  $('view-test').classList.toggle('hidden', viewName !== 'test');
  $('view-results').classList.toggle('hidden', viewName !== 'results');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ==================== HOME VIEW ==================== */

function renderHeroPreview() {
  const container = $('hero-preview');
  const sample = buildStandardItems()[12]; // Item 13: crisp Dual Latin Square
  const html = [];
  for (let i = 0; i < 8; i++) {
    html.push(`<div class="hero-preview-cell">${renderCellSVG(sample.cells[i], `Sample cell ${i + 1}`)}</div>`);
  }
  html.push(`<div class="hero-preview-cell missing">${renderCellSVG({ kind: 'missing' }, 'Missing tile')}</div>`);
  container.innerHTML = html.join('');
}

function renderHistory() {
  const history = loadHistory();
  const container = $('history-container');
  const clearBtn = $('btn-clear-history');

  if (!history.length) {
    clearBtn.classList.add('hidden');
    container.innerHTML = '<p class="empty-state">No assessments completed yet. Your scores and progress stay strictly on this device.</p>';
    return;
  }

  clearBtn.classList.remove('hidden');
  container.innerHTML = `<div class="history-list">${history.slice(0, 6).map((h) => {
    const dt = new Date(h.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const modeTag = h.mode === 'standard' ? '36-Matrix' : h.mode === 'quick' ? '18-Matrix' : 'Practice';
    return `
      <div class="history-row">
        <div>
          <span class="history-iq">IQ ${h.iq}</span>
          <span class="history-meta"> · ${h.band} (${formatPercentile(h.percentile)} pct)</span>
          <div class="history-meta">${modeTag} · ${h.rawScore}/${h.totalItems} (${h.accuracyPct}%) · ${dt}</div>
        </div>
        <span class="meta-pill">${h.ciLow}–${h.ciHigh}</span>
      </div>
    `;
  }).join('')}</div>`;
}

function checkSavedSession() {
  const saved = loadActiveSession();
  const banner = $('resume-banner');
  if (!saved || !Array.isArray(saved.answers) || !saved.mode) {
    banner.classList.add('hidden');
    return;
  }
  const answeredCount = saved.answers.filter((a) => typeof a === 'number').length;
  const total = saved.answers.length;
  $('resume-title').textContent = `Unfinished ${MODE_CONFIG[saved.mode]?.label || 'Assessment'}`;
  $('resume-subtitle').textContent = `${answeredCount} of ${total} answered · Item ${saved.currentIndex + 1} of ${total}`;
  banner.classList.remove('hidden');
}

/* ==================== TEST ENGINE ==================== */

function stopTimer() {
  if (state.timerHandle) {
    clearInterval(state.timerHandle);
    state.timerHandle = null;
  }
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function updateTimerDisplay() {
  const pill = $('test-timer');
  if (state.mode === 'practice') {
    pill.textContent = 'Untimed';
    pill.classList.remove('warning');
    return;
  }
  pill.textContent = formatClock(state.remainingSec);
  pill.classList.toggle('warning', state.remainingSec <= 180);
}

function startTimer() {
  stopTimer();
  updateTimerDisplay();
  if (state.mode === 'practice') return;

  state.timerHandle = setInterval(() => {
    state.remainingSec = Math.max(0, state.remainingSec - 1);
    updateTimerDisplay();
    if (state.remainingSec === 0) {
      stopTimer();
      showToast('Time expired — scoring your assessment now.');
      submitAssessment(true);
    }
  }, 1000);
}

function recordCurrentItemTime() {
  if (state.itemEnteredAt > 0 && state.currentIndex < state.itemTimesMs.length) {
    const delta = Date.now() - state.itemEnteredAt;
    if (delta > 0 && delta < 30 * 60 * 1000) {
      state.itemTimesMs[state.currentIndex] += delta;
    }
  }
  state.itemEnteredAt = Date.now();
}

function persistSession() {
  if (state.view !== 'test') return;
  saveActiveSession({
    mode: state.mode,
    seed: state.seed,
    ageGroup: state.prefs.ageGroup,
    answers: state.answers,
    flags: state.flags,
    itemTimesMs: state.itemTimesMs,
    currentIndex: state.currentIndex,
    remainingSec: state.remainingSec,
    elapsedMs: Date.now() - state.startedAt
  });
}

function startSession(mode, restored = null) {
  state.mode = mode;
  state.seed = restored?.seed ?? (mode === 'practice' ? Date.now() : null);
  if (mode === 'standard') state.items = buildStandardItems();
  else if (mode === 'quick') state.items = buildQuickItems();
  else state.items = generateProceduralItems(state.seed, 12);

  const n = state.items.length;
  state.answers = restored?.answers?.length === n ? restored.answers.slice() : new Array(n).fill(null);
  state.flags = restored?.flags?.length === n ? restored.flags.slice() : new Array(n).fill(false);
  state.itemTimesMs = restored?.itemTimesMs?.length === n ? restored.itemTimesMs.slice() : new Array(n).fill(0);
  state.currentIndex = restored ? Math.min(n - 1, Math.max(0, restored.currentIndex || 0)) : 0;
  state.remainingSec = restored && typeof restored.remainingSec === 'number'
    ? restored.remainingSec
    : MODE_CONFIG[mode].durationSec;
  state.startedAt = Date.now() - (restored?.elapsedMs || 0);
  state.itemEnteredAt = Date.now();

  $('qmap-drawer').classList.add('hidden');
  $('btn-toggle-map').setAttribute('aria-expanded', 'false');

  setView('test');
  renderCurrentItem();
  startTimer();
  persistSession();
}

function renderQuestionMap() {
  const grid = $('qmap-grid');
  const answeredCount = state.answers.filter((a) => typeof a === 'number').length;
  $('qmap-summary').textContent = `${answeredCount} of ${state.items.length} answered`;

  grid.innerHTML = state.items.map((item, idx) => {
    const classes = ['qmap-cell'];
    if (typeof state.answers[idx] === 'number') classes.push('answered');
    if (idx === state.currentIndex) classes.push('current');
    if (state.flags[idx]) classes.push('flagged');
    return `<button type="button" class="${classes.join(' ')}" data-jump-idx="${idx}" aria-label="Jump to item ${idx + 1}">${idx + 1}</button>`;
  }).join('');
}

function renderCurrentItem() {
  const item = state.items[state.currentIndex];
  const total = state.items.length;
  const chosen = state.answers[state.currentIndex];
  const isPractice = state.mode === 'practice';
  const revealed = isPractice && typeof chosen === 'number';

  $('test-set-badge').textContent = isPractice
    ? `Practice · ${DOMAINS[item.domain]?.shortLabel || 'Matrix'}`
    : SET_NAMES[item.set];
  $('test-counter').textContent = `Item ${state.currentIndex + 1} / ${total}`;

  const answeredCount = state.answers.filter((a) => typeof a === 'number').length;
  const pct = Math.round(((state.currentIndex + 1) / total) * 100);
  $('progress-fill').style.width = `${pct}%`;
  $('progress-track').setAttribute('aria-valuenow', String(pct));

  const flagBtn = $('btn-flag');
  const isFlagged = Boolean(state.flags[state.currentIndex]);
  flagBtn.classList.toggle('flagged', isFlagged);
  flagBtn.setAttribute('aria-pressed', String(isFlagged));
  flagBtn.textContent = isFlagged ? '⚑ Flagged' : '⚑ Flag';

  // Render 3x3 matrix
  const matrixEl = $('matrix-grid');
  const cellsHtml = [];
  for (let i = 0; i < 8; i++) {
    cellsHtml.push(`<div class="matrix-cell">${renderCellSVG(item.cells[i], `Row ${Math.floor(i / 3) + 1}, Column ${(i % 3) + 1}`)}</div>`);
  }
  cellsHtml.push(`<div class="matrix-cell missing">${renderCellSVG({ kind: 'missing' }, 'Missing bottom-right matrix tile')}</div>`);
  matrixEl.innerHTML = cellsHtml.join('');

  // Render 8 options (A–H)
  const optsEl = $('options-grid');
  optsEl.innerHTML = item.options.map((opt, idx) => {
    const classes = ['option-btn'];
    if (chosen === idx) classes.push('selected');
    if (revealed) {
      if (idx === item.answerIndex) classes.push('correct');
      else if (chosen === idx && idx !== item.answerIndex) classes.push('wrong');
    }
    return `
      <button type="button" class="${classes.join(' ')}" data-option-idx="${idx}" role="radio" aria-checked="${chosen === idx}" aria-label="Option ${LETTERS[idx]}">
        <span class="option-key">${LETTERS[idx]}</span>
        <span class="option-tile">${renderCellSVG(opt, `Choice ${LETTERS[idx]}`)}</span>
      </button>
    `;
  }).join('');

  // Practice instant feedback
  const fb = $('practice-feedback');
  if (revealed) {
    const isRight = chosen === item.answerIndex;
    fb.className = `practice-feedback ${isRight ? 'ok' : 'bad'}`;
    fb.innerHTML = `
      <strong>${isRight ? '✓ Correct' : `✗ Incorrect — Correct answer is ${LETTERS[item.answerIndex]}`} · ${item.title}</strong>
      <div>${item.explanation}</div>
    `;
  } else {
    fb.className = 'practice-feedback hidden';
    fb.innerHTML = '';
  }

  $('btn-prev').disabled = state.currentIndex === 0;
  const isLast = state.currentIndex === total - 1;
  $('btn-next').classList.toggle('hidden', isLast);
  $('btn-finish').textContent = answeredCount === total
    ? 'Submit Assessment ✓'
    : `Submit (${answeredCount}/${total})`;

  renderQuestionMap();
}

function selectOption(optIdx) {
  if (state.view !== 'test') return;
  if (optIdx < 0 || optIdx > 7) return;
  state.answers[state.currentIndex] = optIdx;
  recordCurrentItemTime();
  renderCurrentItem();
  persistSession();
}

function goToIndex(nextIdx) {
  if (nextIdx < 0 || nextIdx >= state.items.length) return;
  recordCurrentItemTime();
  state.currentIndex = nextIdx;
  renderCurrentItem();
  persistSession();
}

function toggleFlag() {
  state.flags[state.currentIndex] = !state.flags[state.currentIndex];
  renderCurrentItem();
  persistSession();
}

function submitAssessment(force = false) {
  const unanswered = state.answers.filter((a) => typeof a !== 'number').length;
  if (!force && unanswered > 0) {
    const ok = window.confirm(`You have ${unanswered} unanswered ${unanswered === 1 ? 'matrix' : 'matrices'}. Submit and score anyway?`);
    if (!ok) return;
  }

  recordCurrentItemTime();
  stopTimer();
  const totalTimeMs = Math.max(1000, Date.now() - state.startedAt);
  const result = evaluateAssessment({
    items: state.items,
    answers: state.answers,
    itemTimesMs: state.itemTimesMs,
    mode: state.mode,
    ageGroup: state.prefs.ageGroup,
    totalTimeMs
  });

  state.lastResult = result;
  clearActiveSession();
  saveResultToHistory(result);
  renderResults(result);
  setView('results');
}

/* ==================== RESULTS VIEW ==================== */

function renderResults(result) {
  $('res-iq').textContent = String(result.iq);
  const bandEl = $('res-band');
  bandEl.textContent = result.classification.band;
  bandEl.style.color = result.classification.color;
  $('res-summary').textContent = result.classification.summary;

  $('res-percentile').textContent = formatPercentile(result.percentile);
  $('res-ci').textContent = `${result.ciLow} – ${result.ciHigh}`;
  $('res-raw').textContent = `${result.rawScore}/${result.totalItems} (${result.accuracyPct}%)`;
  $('res-time').textContent = `${formatDuration(result.totalTimeMs)} (${result.avgTimeSec}s/item)`;
  $('res-zscore').textContent = `z = ${result.zScore >= 0 ? '+' : ''}${result.zScore} · SEM ±${result.sem}`;
  $('res-age-norm').textContent = result.ageLabel;

  $('res-bell-container').innerHTML = renderBellCurveSVG(result.iq, result.ciLow, result.ciHigh);

  // Domain bars
  $('res-domains').innerHTML = result.domains.map((d) => `
    <div class="domain-row">
      <div class="domain-head">
        <strong>${d.label}</strong>
        <span>${d.correct}/${d.total} (${d.accuracy}%)</span>
      </div>
      <div class="domain-bar">
        <div class="domain-bar-fill" style="width:${d.accuracy}%"></div>
      </div>
    </div>
  `).join('');

  // Set breakdown
  $('res-sets').innerHTML = result.sets.map((s) => `
    <div class="set-card">
      <div>
        <strong>${s.label}</strong>
        <small>${s.correct} of ${s.total} solved</small>
      </div>
      <span class="set-score">${s.accuracy}%</span>
    </div>
  `).join('');

  // Share button visibility
  $('btn-share-result').classList.toggle('hidden', typeof navigator.share !== 'function');

  state.reviewFilter = 'all';
  document.querySelectorAll('[data-review-filter]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.reviewFilter === 'all');
  });
  state.reviewIndex = 0;
  renderReview();
}

function renderReview() {
  const result = state.lastResult;
  if (!result) return;

  const filtered = result.itemResults
    .map((r, i) => ({ ...r, arrIndex: i }))
    .filter((r) => {
      if (state.reviewFilter === 'wrong') return !r.isCorrect;
      if (state.reviewFilter === 'correct') return r.isCorrect;
      return true;
    });

  const strip = $('review-strip');
  const detail = $('review-detail');

  if (!filtered.length) {
    strip.innerHTML = '';
    detail.innerHTML = '<p class="empty-state">No matrices match this filter.</p>';
    return;
  }

  if (!filtered.some((f) => f.arrIndex === state.reviewIndex)) {
    state.reviewIndex = filtered[0].arrIndex;
  }

  strip.innerHTML = filtered.map((r) => {
    const cls = ['review-chip', r.isCorrect ? 'ok' : 'bad'];
    if (r.arrIndex === state.reviewIndex) cls.push('active');
    return `<button type="button" class="${cls.join(' ')}" data-review-idx="${r.arrIndex}">${r.index}</button>`;
  }).join('');

  const item = state.items[state.reviewIndex];
  const res = result.itemResults[state.reviewIndex];

  const miniCells = [];
  for (let i = 0; i < 8; i++) {
    miniCells.push(`<div class="matrix-cell">${renderCellSVG(item.cells[i], `Cell ${i + 1}`)}</div>`);
  }
  miniCells.push(`<div class="matrix-cell missing">${renderCellSVG(item.options[item.answerIndex], 'Solution tile')}</div>`);

  const userTile = typeof res.chosen === 'number'
    ? renderCellSVG(item.options[res.chosen], `Your choice ${LETTERS[res.chosen]}`)
    : renderCellSVG({ kind: 'missing' }, 'Unanswered');

  const userLabel = typeof res.chosen === 'number' ? `Option ${LETTERS[res.chosen]}` : 'Skipped';

  detail.innerHTML = `
    <div class="review-mini-grid">${miniCells.join('')}</div>
    <div>
      <span class="set-badge">${SET_NAMES[item.set]} · ${DOMAINS[item.domain]?.shortLabel || ''}</span>
      <h4 style="margin:10px 0 6px;font-size:1.05rem;">Item ${item.index}: ${item.title}</h4>
      <div class="review-compare">
        <div class="compare-box">
          <div class="compare-tile">${userTile}</div>
          <div>
            <small style="display:block;color:var(--text-dim);">Your Answer</small>
            <strong style="color:${res.isCorrect ? 'var(--ok)' : 'var(--bad)'}">${userLabel} ${res.isCorrect ? '✓' : '✗'}</strong>
          </div>
        </div>
        <div class="compare-box">
          <div class="compare-tile">${renderCellSVG(item.options[item.answerIndex], `Correct option ${LETTERS[item.answerIndex]}`)}</div>
          <div>
            <small style="display:block;color:var(--text-dim);">Correct Solution</small>
            <strong style="color:var(--ok)">Option ${LETTERS[item.answerIndex]}</strong>
          </div>
        </div>
      </div>
      <p style="margin:8px 0 0;color:var(--text-muted);font-size:0.9rem;">${item.explanation}</p>
    </div>
  `;
}

/* ==================== EVENT BINDINGS ==================== */

function bindEvents() {
  $('brand-home').addEventListener('click', (e) => {
    e.preventDefault();
    if (state.view === 'test') {
      persistSession();
      stopTimer();
    }
    checkSavedSession();
    renderHistory();
    setView('home');
  });

  $('btn-theme').addEventListener('click', () => {
    applyTheme(state.prefs.theme === 'light' ? 'dark' : 'light');
  });

  $('age-group').addEventListener('change', (e) => {
    state.prefs = savePrefs({ ageGroup: e.target.value });
  });

  document.querySelectorAll('[data-start-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      startSession(btn.dataset.startMode);
    });
  });

  $('btn-resume').addEventListener('click', () => {
    const saved = loadActiveSession();
    if (saved) startSession(saved.mode, saved);
  });

  $('btn-discard-session').addEventListener('click', () => {
    clearActiveSession();
    checkSavedSession();
    showToast('Saved session discarded.');
  });

  $('btn-clear-history').addEventListener('click', () => {
    if (window.confirm('Clear all locally saved IQ assessment history?')) {
      clearHistory();
      renderHistory();
      showToast('Assessment history cleared.');
    }
  });

  $('btn-exit-test').addEventListener('click', () => {
    recordCurrentItemTime();
    persistSession();
    stopTimer();
    checkSavedSession();
    renderHistory();
    setView('home');
    showToast('Progress saved locally.');
  });

  $('options-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-option-idx]');
    if (!btn) return;
    selectOption(Number(btn.dataset.optionIdx));
  });

  $('btn-prev').addEventListener('click', () => goToIndex(state.currentIndex - 1));
  $('btn-next').addEventListener('click', () => goToIndex(state.currentIndex + 1));
  $('btn-flag').addEventListener('click', toggleFlag);
  $('btn-finish').addEventListener('click', () => submitAssessment(false));

  $('btn-toggle-map').addEventListener('click', () => {
    const drawer = $('qmap-drawer');
    const open = drawer.classList.toggle('hidden') === false;
    $('btn-toggle-map').setAttribute('aria-expanded', String(open));
  });

  $('qmap-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-jump-idx]');
    if (!btn) return;
    goToIndex(Number(btn.dataset.jumpIdx));
  });

  // Results interactions
  $('btn-new-test').addEventListener('click', () => {
    checkSavedSession();
    renderHistory();
    setView('home');
  });

  $('btn-copy-summary').addEventListener('click', async () => {
    if (!state.lastResult) return;
    try {
      await navigator.clipboard.writeText(buildSummaryText(state.lastResult));
      showToast('Summary copied to clipboard.');
    } catch {
      showToast('Clipboard access unavailable.');
    }
  });

  $('btn-download-png').addEventListener('click', async () => {
    if (!state.lastResult) return;
    try {
      const blob = await renderResultCardBlob(state.lastResult);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `raven-iq-${state.lastResult.iq}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Result card PNG downloaded.');
    } catch {
      showToast('Could not generate result image.');
    }
  });

  $('btn-share-result').addEventListener('click', async () => {
    if (!state.lastResult || typeof navigator.share !== 'function') return;
    try {
      const blob = await renderResultCardBlob(state.lastResult);
      const file = new File([blob], `raven-iq-${state.lastResult.iq}.png`, { type: 'image/png' });
      const payload = {
        title: `Raven Matrices — IQ ${state.lastResult.iq}`,
        text: buildSummaryText(state.lastResult)
      };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        payload.files = [file];
      }
      await navigator.share(payload);
    } catch {
      // User canceled share
    }
  });

  document.querySelectorAll('[data-review-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.reviewFilter = btn.dataset.reviewFilter;
      document.querySelectorAll('[data-review-filter]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderReview();
    });
  });

  $('review-strip').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-review-idx]');
    if (!btn) return;
    state.reviewIndex = Number(btn.dataset.reviewIdx);
    renderReview();
  });

  // Keyboard shortcuts during test
  window.addEventListener('keydown', (e) => {
    if (state.view !== 'test') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    const key = e.key.toUpperCase();
    const letterIdx = LETTERS.indexOf(key);
    if (letterIdx !== -1) {
      e.preventDefault();
      selectOption(letterIdx);
      return;
    }
    if (/^[1-8]$/.test(key)) {
      e.preventDefault();
      selectOption(Number(key) - 1);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToIndex(state.currentIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToIndex(state.currentIndex - 1);
    } else if (key === 'F') {
      e.preventDefault();
      toggleFlag();
    }
  });

  // PWA install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.installPrompt = e;
    $('btn-install').classList.remove('hidden');
  });

  $('btn-install').addEventListener('click', async () => {
    if (!state.installPrompt) return;
    state.installPrompt.prompt();
    try {
      await state.installPrompt.userChoice;
    } finally {
      state.installPrompt = null;
      $('btn-install').classList.add('hidden');
    }
  });
}

function init() {
  applyTheme(state.prefs.theme);
  $('age-group').value = state.prefs.ageGroup || '18-29';
  renderHeroPreview();
  checkSavedSession();
  renderHistory();
  bindEvents();
}

init();
