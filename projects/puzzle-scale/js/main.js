/* Scale Puzzle — Prisma di Cristallo: bootstrap, orchestration and persistence */
import {
  MODES, MODE_IDS, DIFFICULTY, MAX_LEVEL, ACHIEVEMENTS, SPEED_SECONDS
} from './config.js';
import { detect, initLang, getLang, t } from './i18n.js';
import {
  profile, save, setSettings, setStars, setBest, addStats, recordMode, achievement,
  addXp, rankFor, getDaily, setDaily, resetAll
} from './storage.js';
import { dailySeed, dailyLevel, dateKey, msUntilNextDaily, formatDuration } from './rng.js';
import { Game } from './engine.js';
import { solutionMap, keyOf } from './generator.js';
import { Board } from './render.js';
import * as AUDIO from './audio.js';
import { FX } from './fx.js';
import { ui } from './ui.js';

const $ = id => document.getElementById(id);
const board = new Board($('board'));
const fx = new FX();
const game = new Game();

let sound = profile.settings.sound !== false;
let screen = 'title';
let titleStage = null;
let stageMode = 'still';
let previewT = 0;
let previewDuration = 3;
let previewPromptShown = false;
let hintCell = null;
let hintTimer = 0;
let keyboardNav = false;
let cursor = { r: 0, c: 0 };
let time = 0;
let last = 0;
let hudClock = 0;
let ready = false;
let reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function applyEffects() {
  fx.setReduced(!profile.settings.effects || reducedMotion);
  document.documentElement.classList.toggle('sp-contrast', !!profile.settings.contrast);
}

function syncStage(state) {
  if (titleStage && ['title', 'preview', 'playing', 'victory'].includes(state)) {
    try { titleStage.setState(state); } catch (e) {}
  }
}

function showScreen(next) {
  screen = next;
  $('titleScreen').hidden = next !== 'title';
  $('gameScreen').hidden = next !== 'game';
  document.body.classList.toggle('is-playing', next === 'game');
  if (titleStage) titleStage.setActive(next === 'title');
  if (next === 'game') {
    board.resize();
    requestAnimationFrame(() => board.resize());
  } else {
    ui.boardMessage('');
    ui.announce('');
  }
}

function award(id) {
  return achievement(id);
}

function checkAllModes() {
  if (MODE_IDS.every(id => profile.modesPlayed.indexOf(id) >= 0)) {
    if (award('all-modes')) ui.toast(t('achievements') + ': ' + t('ach_allmodes'));
  }
}

function toastUnlocked(ids) {
  if (!ids.length) return;
  const names = ids.map(id => {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    return a ? t(a.nameKey) : id;
  });
  ui.toast(t('achievements') + ': ' + names.join(' · '), 3200);
}

function handleWin(s) {
  const xpGain = 12 + s.stars * 14 + Math.round(s.score / 25) + (s.mode === 'daily' ? 10 : 0);
  addXp(xpGain);
  const unlocked = [];
  let newRecord = false;

  if (s.mode === 'daily') {
    const result = setDaily({ level: s.level, seed: dailySeed(), stars: s.stars, score: s.score });
    newRecord = result.isNewBest;
    if (award('daily-first')) unlocked.push('daily-first');
    addStats({ wins: 1, score: s.score, moves: s.moves, hits: s.hits, hints: s.hintUsed });
    recordMode('daily', { played: 1, wins: 1, score: s.score, best: s.score });
  } else {
    const prevBest = profile.best[s.mode] || 0;
    newRecord = s.score > prevBest;
    setStars(s.level, s.stars);
    const bestNew = setBest(s.mode, s.score);
    if (bestNew) newRecord = true;
    addStats({ wins: 1, score: s.score, moves: s.moves, hits: s.hits, hints: s.hintUsed });
    recordMode(s.mode, { played: 1, wins: 1, score: s.score, best: s.score });
    if (s.stars === 3 && award('perfect-level')) unlocked.push('perfect-level');
    if (s.maxCombo >= 10 && award('combo-10')) unlocked.push('combo-10');
    if (s.level >= 20 && award('level-20')) unlocked.push('level-20');
    if ((profile.unlocked.indexOf(MAX_LEVEL) >= 0 || s.level >= MAX_LEVEL) && award('summit')) unlocked.push('summit');
  }
  if (s.stars === 3 && unlocked.indexOf('perfect-level') < 0 && !profile.achievements['perfect-level']) {
    if (award('perfect-level')) unlocked.push('perfect-level');
  }
  if (s.maxCombo >= 10 && unlocked.indexOf('combo-10') < 0 && !profile.achievements['combo-10']) {
    if (award('combo-10')) unlocked.push('combo-10');
  }
  AUDIO.sfx.win();
  fx.blink(0.35);
  fx.burst(board.w / 2, board.h / 2, '#ffd166', 26);
  syncStage('victory');
  save();
  ui.setCurrentState(s);
  ui.renderHUD(s);
  ui.renderLevels();
  ui.renderStats();
  ui.renderAchievements();
  ui.renderTitle();
  ui.announce(t('announceWin', { level: s.level, stars: s.stars }));
  toastUnlocked(unlocked);
  ui.showResult(s, 'win', { xpGain, newRecord });
}

function handleEnd(s, reason) {
  const unlocked = [];
  let xpGain = 0;
  let newRecord = false;
  if (reason === 'time' && s.mode === 'speed') {
    xpGain = Math.round(s.score / 40) + s.speedPatterns * 3;
    addXp(xpGain);
    const prevBest = profile.best.speed || 0;
    newRecord = s.score > prevBest;
    setBest('speed', s.score);
    addStats({ played: 1, score: s.score, moves: s.moves, hits: s.hits, misses: s.misses, hints: s.hintUsed });
    recordMode('speed', { played: 1, score: s.score, best: s.score });
    if (s.speedPatterns >= 10 && award('speed-10')) unlocked.push('speed-10');
    AUDIO.sfx.pattern();
    ui.announce(t('announceSpeed', { patterns: s.speedPatterns }));
  } else {
    xpGain = Math.round(s.score / 60);
    if (xpGain > 0) addXp(xpGain);
    const prevBest = profile.best[s.mode] || 0;
    newRecord = s.score > prevBest;
    if (newRecord) setBest(s.mode, s.score);
    addStats({ played: 1, misses: s.misses });
    recordMode(s.mode, { played: 1, best: s.score });
    AUDIO.sfx.lose();
    fx.blink(0.28);
    ui.announce(t('announceLose', { level: s.level }));
  }
  syncStage('title');
  save();
  ui.setCurrentState(s);
  ui.renderHUD(s);
  ui.renderLevels();
  ui.renderStats();
  ui.renderAchievements();
  ui.renderTitle();
  toastUnlocked(unlocked);
  ui.showResult(s, reason, { xpGain, newRecord });
}

game.hooks = {
  onStart: s => {
    previewT = 0;
    previewPromptShown = false;
    previewDuration = Math.max(0.5, DIFFICULTY[s.difficulty].preview || 3);
    hintCell = null;
    clearTimeout(hintTimer);
    ui.setCurrentState(s);
    ui.renderHUD(s);
    ui.renderLevels();
    if (s.sequence && s.sequence[0]) cursor = { r: s.sequence[0].r, c: s.sequence[0].c };
    keyboardNav = false;
    if (s.status === 'preview') {
      ui.boardMessage(t('watch'));
      ui.announce(t('announcePreview', { n: s.length }));
      syncStage('preview');
    } else {
      ui.boardMessage(t('go'), 850);
      ui.announce(t('announceGo'));
      syncStage('playing');
    }
  },
  onPlay: s => {
    ui.boardMessage(t('go'), 900);
    ui.announce(t('announceGo'));
    AUDIO.sfx.go();
    ui.setCurrentState(s);
    ui.renderHUD(s);
    syncStage('playing');
  },
  onHit: d => {
    const p = board.center(d.cell.r, d.cell.c, d.size);
    const perfect = d.quality === 'perfect';
    fx.burst(p.x, p.y, perfect ? '#ffd166' : '#4de8ff', perfect ? 22 : 12);
    fx.ripple(p.x, p.y, perfect ? '#ffd166' : '#4de8ff');
    fx.hit(perfect ? 5 : 2);
    AUDIO.resume();
    if (perfect) AUDIO.sfx.perfect(d.combo); else AUDIO.sfx.hit(d.combo);
    if (hintCell) hintCell = null;
    ui.boardMessage('');
    ui.setCurrentState(game.snapshot());
    ui.renderHUD(game.snapshot());
    ui.announce(t('announceHit', { n: d.progress, total: d.length }));
  },
  onMiss: d => {
    const p = board.center(d.cell.r, d.cell.c, d.size);
    fx.burst(p.x, p.y, '#ff5470', d.soft ? 8 : 14);
    fx.hit(d.soft ? 3 : 8);
    fx.blink(d.soft ? 0.14 : 0.25);
    AUDIO.sfx.miss();
    ui.boardMessage(t('wrong'), 700);
    ui.setCurrentState(game.snapshot());
    ui.renderHUD(game.snapshot());
    ui.announce(t('announceMiss', { lives: d.lives }));
    if (hintCell) hintCell = null;
  },
  onHint: d => {
    hintCell = d.cell;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hintCell = null; }, 1600);
    AUDIO.sfx.hint();
    ui.toast(t('hintUsed'));
    ui.announce(t('announceHint'));
    ui.setCurrentState(game.snapshot());
    ui.renderHUD(game.snapshot());
  },
  onUndo: () => {
    hintCell = null;
    clearTimeout(hintTimer);
    AUDIO.sfx.undo();
    ui.setCurrentState(game.snapshot());
    ui.renderHUD(game.snapshot());
  },
  onSpeed: d => {
    AUDIO.sfx.pattern();
    fx.ripple(board.w / 2, board.h / 2, '#a98bff');
    fx.burst(board.w / 2, board.h / 2, '#ffd166', 18);
    ui.boardMessage(t('patternClear', { n: d.patternIndex }), 700);
    ui.toast(t('patternClear', { n: d.patternIndex }));
    addXp(4);
    const s = game.snapshot();
    ui.setCurrentState(s);
    ui.renderHUD(s);
    ui.renderLevels();
    ui.announce(t('patternClear', { n: d.patternIndex }));
    save();
  },
  onWin: s => handleWin(s),
  onEnd: (s, reason) => handleEnd(s, reason)
};

function playLevel(level, mode = profile.settings.mode, diff = profile.settings.difficulty) {
  if (!MODE_IDS.includes(mode)) mode = 'classic';
  if (!DIFFICULTY[diff]) diff = 'normal';
  let target = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
  let seed = null;
  if (mode === 'daily') {
    target = dailyLevel();
    seed = dailySeed();
  }
  ui.closeModal();
  showScreen('game');
  if (mode !== 'daily') {
    profile.lastLevel = target;
  }
  recordMode(mode, {});
  checkAllModes();
  game.start(target, mode, diff, seed);
  previewT = 0;
  previewDuration = Math.max(0.5, DIFFICULTY[diff].preview || 3);
  hintCell = null;
  clearTimeout(hintTimer);
  board.resize();
  ui.setCurrentState(game.snapshot());
  ui.renderHUD(game.snapshot());
  ui.setPageForLevel(target);
  ui.renderModePicker();
  ui.renderDifficulty();
  ui.renderModeHelp();
  ui.renderTitle();
  save();
  AUDIO.resume();
  AUDIO.startAmbient(mode);
  try { board.canvas.focus({ preventScroll: true }); } catch (e) {}
  return true;
}

function playMain() {
  const mode = MODE_IDS.includes(profile.settings.mode) ? profile.settings.mode : 'classic';
  const level = mode === 'daily' ? dailyLevel() : (profile.lastLevel || 1);
  return playLevel(level, mode, profile.settings.difficulty || 'normal');
}

function playDaily() {
  setSettings({ mode: 'daily' });
  ui.renderModePicker();
  ui.renderModeHelp();
  return playLevel(dailyLevel(), 'daily', profile.settings.difficulty || 'normal');
}

function setMode(mode) {
  if (!MODE_IDS.includes(mode)) return;
  setSettings({ mode });
  const level = mode === 'daily' ? dailyLevel() : (game.mode === 'daily' ? (profile.lastLevel || 1) : (game.level || profile.lastLevel || 1));
  ui.renderModePicker();
  playLevel(level, mode, profile.settings.difficulty || 'normal');
}

function setDifficulty(diff) {
  if (!DIFFICULTY[diff]) return;
  setSettings({ difficulty: diff });
  ui.renderDifficulty();
  if (screen === 'game') {
    const mode = game.mode || profile.settings.mode || 'classic';
    playLevel(mode === 'daily' ? dailyLevel() : (game.level || profile.lastLevel || 1), mode, diff);
  } else {
    ui.renderHUD(game.snapshot());
  }
}

function nextLevel() {
  const s = game.snapshot();
  if (s.status === 'complete') {
    if (s.mode === 'daily') return backToTitle();
    return playLevel(Math.min(MAX_LEVEL, s.level + 1), s.mode, s.difficulty);
  }
  if (s.status === 'gameover') {
    return playLevel(s.level, s.mode, s.difficulty);
  }
  ui.toast(t('continue'));
  return false;
}

function backToTitle() {
  save();
  ui.closeModal();
  clearTimeout(hintTimer);
  hintCell = null;
  game.status = 'menu';
  syncStage('title');
  showScreen('title');
  ui.renderAll();
  save();
  AUDIO.startAmbient('classic');
  return true;
}

function toggleSound() {
  sound = !sound;
  setSettings({ sound });
  AUDIO.setSound(sound);
  if (sound) AUDIO.resume();
  ui.updateSoundButton();
  ui.toast(t(sound ? 'soundOn' : 'soundOff'));
  return sound;
}

function toggleSetting(key) {
  if (key === 'sound') return toggleSound();
  if (key === 'effects') {
    setSettings({ effects: !profile.settings.effects });
    applyEffects();
    return profile.settings.effects;
  }
  if (key === 'contrast') {
    setSettings({ contrast: !profile.settings.contrast });
    applyEffects();
    return profile.settings.contrast;
  }
  return null;
}

function setVolume(value) {
  const volume = Math.max(0, Math.min(1, Number(value) || 0));
  setSettings({ volume });
  AUDIO.setVolume(volume);
}

function resetProgress() {
  resetAll();
  sound = profile.settings.sound !== false;
  AUDIO.init(sound, profile.settings.volume ?? 0.7);
  AUDIO.setSound(sound);
  AUDIO.setVolume(profile.settings.volume ?? 0.7);
  applyEffects();
  ui.renderAll();
  ui.toast(t('resetDone'));
  if (screen === 'game') playLevel(1, 'classic', 'normal');
}

const H = {
  undo: () => { if (game.status === 'playing') game.undo(); },
  hint: () => { if (game.status === 'playing') game.hint(); },
  nextLevel,
  setMode,
  setDifficulty,
  playLevel,
  playMain,
  playDaily,
  backToTitle,
  toggleSound,
  toggleSetting,
  setVolume,
  confirmReset: () => ui.confirmReset(),
  resetProgress
};

function initTitleStage() {
  import('./stage.js').then(({ createTitleStage }) => {
    if (titleStage) return;
    titleStage = createTitleStage({
      stageEl: $('titleStage'),
      artEl: $('titleArt'),
      imgEl: $('titleModel'),
      hintEl: $('titleHint'),
      onMode: mode => {
        stageMode = mode;
        document.documentElement.dataset.stageMode = mode;
      }
    });
    titleStage.setState('title');
    titleStage.setActive(screen === 'title');
    window.dispatchEvent(new CustomEvent('sp:stage-ready'));
  }).catch(() => {
    document.documentElement.dataset.stageMode = 'error';
  });
}

function onBoardPointer(e) {
  AUDIO.resume();
  if (e.button !== undefined && e.button > 0) return;
  if (screen !== 'game') return;
  const s = game.snapshot();
  if (s.status === 'preview') {
    if (previewT >= 0.45) game.beginPlay();
    return;
  }
  if (s.status !== 'playing') return;
  const rect = board.canvas.getBoundingClientRect();
  const cell = board.hitTest(e.clientX - rect.left, e.clientY - rect.top, s.size);
  if (cell) {
    keyboardNav = false;
    game.tap(cell);
  }
}

function onKeyDown(e) {
  if (e.defaultPrevented) return;
  const target = e.target;
  const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;
  if (document.body.classList.contains('modal-open')) return;
  if (screen !== 'game') return;

  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
    e.preventDefault();
    if (game.status === 'playing') game.undo();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const s = game.snapshot();
  if (e.code === 'KeyH') {
    e.preventDefault();
    if (game.status === 'playing') game.hint();
    return;
  }
  if (e.code === 'Escape') {
    if (s.status === 'playing' || s.status === 'preview') backToTitle();
    return;
  }
  if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
    if (s.status === 'preview') {
      if (previewT >= 0.45) game.beginPlay();
      return;
    }
    keyboardNav = true;
    const size = s.size;
    if (e.code === 'ArrowUp') cursor.r = (cursor.r + size - 1) % size;
    else if (e.code === 'ArrowDown') cursor.r = (cursor.r + 1) % size;
    else if (e.code === 'ArrowLeft') cursor.c = (cursor.c + size - 1) % size;
    else cursor.c = (cursor.c + 1) % size;
    board.canvas.focus({ preventScroll: true });
    return;
  }
  if (e.code === 'Enter' || e.code === 'Space') {
    if (s.status === 'playing') {
      e.preventDefault();
      keyboardNav = true;
      game.tap({ r: cursor.r, c: cursor.c });
    } else if (s.status === 'preview' && previewT >= 0.45) {
      e.preventDefault();
      game.beginPlay();
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  const rawDt = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.25, rawDt);
  const fxDt = Math.min(0.05, dt);
  last = now;
  time += dt;
  const modalOpen = document.body.classList.contains('modal-open');
  if (screen === 'game' && !modalOpen) {
    if (game.status === 'preview') {
      previewT += dt / previewDuration;
      if (!previewPromptShown && previewT >= 0.45) {
        ui.boardMessage(t('tapToStart'));
        previewPromptShown = true;
      }
      if (previewT >= 1) game.beginPlay();
    }
    game.tick(dt);
    hudClock += dt;
    if (hudClock >= 0.1 && game.status === 'playing') {
      hudClock = 0;
      ui.renderHUD(game.snapshot());
    }
  }
  fx.update(fxDt);
  if (screen === 'game') {
    const s = game.snapshot();
    board.draw({
      size: s.size,
      status: s.status,
      sequence: s.sequence,
      showPattern: game.mode === 'classic' || game.mode === 'speed',
      completed: s.sequence.slice(0, s.progress).map(keyOf),
      solution: solutionMap({ sequence: s.sequence }),
      previewProgress: previewT,
      hint: hintCell,
      cursor: keyboardNav ? cursor : null,
      time,
      reducedMotion: reducedMotion || !profile.settings.effects,
      highContrast: !!profile.settings.contrast
    }, fx);
  }
}

function getState() {
  const s = game.snapshot();
  return {
    ready,
    screen,
    status: s.status,
    level: s.level,
    mode: s.mode,
    difficulty: s.difficulty,
    size: s.size,
    shape: s.shape,
    sequence: s.sequence.map(c => ({ r: c.r, c: c.c })),
    progress: s.progress,
    length: s.length,
    moves: s.moves,
    hits: s.hits,
    misses: s.misses,
    combo: s.combo,
    maxCombo: s.maxCombo,
    score: s.score,
    lives: s.lives,
    hints: s.hints,
    hintUsed: s.hintUsed,
    elapsed: s.elapsed,
    stars: s.stars,
    speedPatterns: s.speedPatterns,
    previewT,
    cursor: { ...cursor },
    hintCell: hintCell ? { ...hintCell } : null,
    settings: { ...profile.settings },
    lang: getLang(),
    stageMode: $('titleStage') ? $('titleStage').dataset.engine : 'still',
    modalOpen: document.body.classList.contains('modal-open'),
    daily: {
      key: dateKey(),
      level: dailyLevel(),
      seed: dailySeed(),
      record: getDaily()
    },
    profile: {
      xp: profile.xp,
      rank: rankFor().key,
      stars: { ...profile.stars },
      unlocked: profile.unlocked.slice(),
      best: { ...profile.best },
      modesPlayed: profile.modesPlayed.slice(),
      achievements: Object.keys(profile.achievements),
      stats: { ...profile.stats },
      lastLevel: profile.lastLevel
    }
  };
}

function init() {
  const shellLang = window.ProjectShell && typeof ProjectShell.getLang === 'function' ? ProjectShell.getLang() : '';
  initLang(shellLang || detect());
  document.documentElement.lang = getLang();

  AUDIO.init(sound, profile.settings.volume ?? 0.7);
  AUDIO.setSound(sound);
  AUDIO.setVolume(profile.settings.volume ?? 0.7);
  applyEffects();

  ui.initUI(H);
  ui.setPageForLevel(profile.lastLevel || 1);
  ui.renderAll();
  showScreen('title');
  initTitleStage();

  $('board').addEventListener('pointerdown', onBoardPointer);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', () => board.resize());
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => { reducedMotion = !!mq.matches; applyEffects(); };
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onChange);
    else if (typeof mq.addListener === 'function') mq.addListener(onChange);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', save);

  ready = true;
  window.__puzzleScale = {
    get ready() { return ready; },
    getState,
    getCellPoint(r, c) {
      const s = game.snapshot();
      const rect = board.canvas.getBoundingClientRect();
      const p = board.center(r, c, s.size);
      return { x: rect.left + p.x, y: rect.top + p.y };
    },
    startLevel: (level, mode, diff) => playLevel(level, mode, diff),
    playMain,
    playDaily,
    backToTitle,
    nextLevel,
    tap: (r, c) => game.tap({ r, c }),
    skipPreview: () => game.beginPlay(),
    advanceTime: (seconds) => {
      if (screen !== 'game') return;
      game.tick(Math.max(0, Number(seconds) || 0));
    },
    openHow: () => ui.openHow(),
    openSettings: () => ui.openSettings()
  };
  window.dispatchEvent(new Event('sp:ready'));
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
