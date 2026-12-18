/**
 * main.js — Orlog: cozy longhouse, phases, modes, progression and PWA.
 */

import { BOSSES, DEFAULT_SETTINGS, STORAGE_KEY, findBoss, findMode, bossArtId } from './config.js';
import { createMatch, rollDice, resolve, chooseAI, dailySeed } from './engine.js';
import { modeSetup, tournamentOpponents, endlessOpponent, isBossUnlocked, nextBoss, campaignStars } from './modes.js';
import { emptyProgress, normalizeProgress, awardStars, buyTalent, toggleRelic, updateStreak, talentSummary } from './progression.js';
import { shareResult } from './share.js';
import { createAudio } from './audio.js';
import {
  renderModes, renderDice, rollAnimation, hitAnimation, updateHUD,
  renderFavors, renderLog, renderLore, renderTalents, toast, showScreen, showOverlay, showDialogue
} from './ui.js';
import { createScene } from './scene.js';
import { t, tx, setLang, currentLang, applyStatic, onLangChange } from './i18n.js';
import { bossLine } from './dialogue.js';

const $ = (id) => document.getElementById(id);

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; }
  catch (e) { return {}; }
}
const stored = load();
const settings = { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
let progress = normalizeProgress(stored.progress || emptyProgress());
const audio = createAudio({ sound: settings.sound, haptics: settings.haptics });
const scene = createScene($('world'), { lite: new URLSearchParams(location.search).get('scene') === 'off' });

const state = {
  mode: settings.mode || 'classic',
  match: null,
  enemyName: 'Challenger',
  enemyBossId: null,
  favor: null,
  aiFavor: null,
  stage: 0,
  modeData: null,
  locked: [],
  hitSpoken: false,
  lastResult: null,
  lastEvents: null
};

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ settings: { ...settings, locale: currentLang() }, progress })); }
  catch (e) {}
}

function modeName(id = state.mode) {
  return t(`modes.${id}.name`) || findMode(id).name;
}

function bossName(boss) {
  return tx(`bosses.${boss.id}.name`, boss.name);
}

function setPhase(phase) {
  if (state.match) state.match.phase = phase;
  $('phaseBadge').textContent = t(`phases.${phase}`) || phase.toUpperCase();
}

function applyStaticText() {
  applyStatic();
  document.documentElement.lang = currentLang();
  const langLabel = currentLang().toUpperCase();
  for (const id of ['langBtn', 'gameLangBtn']) {
    const node = $(id);
    if (node) node.textContent = langLabel;
  }
  const html = (id, key) => {
    const node = $(id);
    if (node) node.innerHTML = t(key);
  };
  html('ruleRoll', 'start.rulesRoll');
  html('ruleFavor', 'start.rulesFavor');
  html('ruleResolve', 'start.rulesResolve');
  html('tutStep1', 'tutorial.step1');
  html('tutStep2', 'tutorial.step2');
  html('tutStep3', 'tutorial.step3');
  html('tutStep4', 'tutorial.step4');
  const loading = $('sceneLoading');
  if (loading) loading.textContent = t('app.loading');
  const aria = (id, key) => {
    const node = $(id);
    if (node) node.setAttribute('aria-label', t(key));
  };
  ['menuBtn:a11y.menu', 'gameLangBtn:a11y.language', 'langBtn:a11y.language', 'gameSoundBtn:a11y.sound',
    'gameShareBtn:a11y.share', 'goShare:a11y.share', 'loreBtn:a11y.lore', 'gameLoreBtn:a11y.lore',
    'talentBtn:a11y.talents', 'tutBtn:a11y.tutorial', 'tutorialClose:a11y.close', 'loreClose:a11y.close',
    'talentClose:a11y.close', 'playBtn:a11y.play', 'tutorialStart:a11y.play', 'goAgain:a11y.again',
    'goMenu:a11y.endMenu'].forEach((pair) => {
    const [id, key] = pair.split(':');
    aria(id, key);
  });
  const favorPanel = $('favorPanel');
  if (favorPanel) favorPanel.setAttribute('aria-label', t('a11y.favors'));
  const resLog = $('resLog');
  if (resLog) resLog.setAttribute('aria-label', t('a11y.log'));
  updateGameCopy();
  renderResult();
}

function updateGameCopy() {
  const match = state.match;
  if (!match) return;
  if (match.phase === 'roll') {
    $('rollInfo').textContent = match.rollsLeft === 3
      ? t('game.rollsLeftInfo', { n: match.rollsLeft })
      : t('game.rollsLeft', { n: match.rollsLeft });
    $('rollBtn').textContent = t('game.rollDice');
  } else if (match.phase === 'godfavor') {
    $('rollInfo').textContent = t('game.chooseFavorInfo');
  } else {
    $('rollInfo').textContent = match.winner ? t('game.duelOver') : t('game.resolving');
  }
  updateHUD(match, state.enemyName);
}

function refreshModes() {
  renderModes(state.mode, (id) => {
    state.mode = id;
    settings.mode = id;
    persist();
    refreshModes();
    toast(modeName(id));
  });
}

function showBossLine(kind) {
  if (!state.enemyBossId) return;
  const line = bossLine(state.enemyBossId, kind);
  if (line) showDialogue(line);
}

function setupOpponent() {
  const setup = modeSetup(state.mode, progress);
  state.modeData = setup;
  const maxHp = state.mode === 'tournament' && state.stage > 0
    ? 15 - state.stage * 2
    : setup.hp;
  let bossId = setup.bossId;
  let enemyName = bossId ? bossName(findBoss(bossId)) : t('game.challenger');
  let enemyHp = maxHp;
  let enemyTokens = setup.tokens;

  if (state.mode === 'endless') {
    const foe = endlessOpponent(state.stage + 1);
    bossId = foe.id;
    enemyName = t('game.wave', { n: state.stage + 1 }) + ' · ' + bossName(findBoss(foe.id));
    enemyHp = foe.hp;
    enemyTokens = foe.tokens;
  } else if (state.mode === 'tournament') {
    const foe = tournamentOpponents()[Math.min(state.stage, 2)];
    bossId = foe.id;
    enemyName = bossName(foe) + ' · ' + (state.stage + 1) + '/3';
    enemyHp = foe.hp;
    enemyTokens = foe.tokens;
  } else if (!bossId || state.mode === 'classic' || state.mode === 'chaos') {
    const boss = BOSSES[Math.floor(Math.random() * BOSSES.length)];
    bossId = boss.id;
    enemyName = bossName(boss);
    enemyHp = boss.hp;
    enemyTokens = boss.tokens;
  }

  state.enemyBossId = bossId;
  state.enemyName = enemyName;
  const portrait = $('enemyPortrait');
  if (portrait) {
    portrait.src = './models/portraits/' + bossArtId(bossId) + '.png';
    portrait.alt = enemyName;
    portrait.hidden = false;
  }
  const match = createMatch({
    mode: state.mode,
    bossId,
    seed: setup.seed,
    hp: enemyHp,
    tokens: setup.tokens,
    enemyTokens,
    relics: progress.relics || [],
    talents: progress.talents || [],
    mutators: setup.mutators
  });
  if (state.mode === 'endless') {
    match.enemy.hp = enemyHp;
    match.enemy.tokens = enemyTokens;
  }
  state.match = match;
  state.favor = null;
  state.aiFavor = null;
  state.locked = [];
  state.lastEvents = null;
  state.hitSpoken = false;
  setPhase('roll');
  $('favorPanel').classList.add('hidden');
  $('resLog').classList.add('hidden');
  $('rollBtn').textContent = t('game.rollDice');
  $('rollBtn').disabled = false;
  $('skipBtn').classList.add('hidden');
  renderDice('playerDice', [], [], false);
  renderDice('aiDice', [], [], false);
  updateHUD(match, state.enemyName);
  showScreen('game');
  scene.setStage('game');
  scene.setBoss(bossId);
  showDialogue('');
  showBossLine('intro');
  $('rollInfo').textContent = t('game.rollsLeftInfo', { n: match.rollsLeft });
}

function startBattle() {
  audio.unlock();
  audio.startAmbience();
  state.stage = 0;
  setupOpponent();
}

function handleRoll() {
  const match = state.match;
  if (!match || match.phase !== 'roll') return;
  if (match.rollsLeft <= 0) return;
  const fresh = rollDice(match, 6);
  match.player.dice = fresh;
  match.locked = fresh.map(() => false);
  match.rollsLeft -= 1;
  rollAnimation('playerDice');
  renderDice('playerDice', fresh, match.locked, true, toggleLock);
  renderDice('aiDice', fresh.map(() => '🎲'), [], false);
  audio.roll();
  scene.onRoll();
  $('rollInfo').textContent = t('game.rollsLeft', { n: match.rollsLeft });
  if (match.rollsLeft === 0) {
    $('rollBtn').disabled = true;
    setTimeout(enterFavorPhase, 450);
  }
}

function toggleLock(index) {
  const match = state.match;
  if (!match || match.phase !== 'roll') return;
  match.locked[index] = !match.locked[index];
  renderDice('playerDice', match.player.dice, match.locked, true, toggleLock);
  audio.lock();
}

function enterFavorPhase() {
  const match = state.match;
  if (!match) return;
  setPhase('godfavor');
  state.aiFavor = chooseAI(match);
  renderFavors(match, chooseFavor);
  $('favorPanel').classList.remove('hidden');
  $('skipBtn').classList.remove('hidden');
  $('rollInfo').textContent = t('game.chooseFavorInfo');
  scene.setPhase('godfavor');
  showBossLine('taunt');
  updateHUD(match, state.enemyName);
}

function chooseFavor(id) {
  const match = state.match;
  if (!match || match.phase !== 'godfavor') return;
  state.favor = id;
  if (match.mutators.includes('mirror') && state.aiFavor === null) state.aiFavor = id;
  audio.favor();
  scene.onFavor(id);
  resolveRound();
}

function skipFavor() {
  state.favor = null;
  resolveRound();
}

function resolveRound() {
  const match = state.match;
  if (!match) return;
  setPhase('resolution');
  const events = resolve(match, { playerFavor: state.favor, aiFavor: state.aiFavor });
  state.lastEvents = events;
  state.hitSpoken = false;
  renderLog(events, { enemy: state.enemyName });
  events.forEach((event) => {
    if (event.type === 'damage') {
      scene.onHit(event.side === 'player' ? 'boss' : 'player');
      if (event.side === 'player' && !state.hitSpoken) { state.hitSpoken = true; showBossLine('hit'); }
    }
  });
  hitAnimation('playerDice', 'player');
  hitAnimation('aiDice', 'enemy');
  if (events.some((event) => event.type === 'damage')) audio.hit();
  if (events.some((event) => event.type === 'heal')) audio.heal();
  renderDice('aiDice', match.enemy.dice, [], false);
  updateHUD(match, state.enemyName);
  $('favorPanel').classList.add('hidden');
  $('skipBtn').classList.add('hidden');
  $('rollInfo').textContent = match.winner ? t('game.duelOver') : t('game.resolving');

  setTimeout(() => {
    if (match.winner) { finish(match.winner === 'player'); return; }
    if (state.mode === 'endless' || state.mode === 'tournament') {
      state.stage += 1;
      if (state.mode === 'tournament' && state.stage >= 3) { finish(true); return; }
      setupOpponent();
      toast(state.mode === 'endless' ? t('game.waveToast', { n: state.stage + 1 }) : t('game.nextChallenger'));
      return;
    }
    match.player.dice = [];
    match.enemy.dice = [];
    match.player.favor = null;
    match.enemy.favor = null;
    match.rollsLeft = 3;
    state.favor = null;
    state.aiFavor = null;
    setPhase('roll');
    renderDice('playerDice', [], [], false);
    renderDice('aiDice', [], [], false);
    $('rollBtn').disabled = false;
    $('rollBtn').textContent = t('game.rollDice');
    $('resLog').classList.add('hidden');
    $('rollInfo').textContent = t('game.roundAgain', { n: match.round });
    updateHUD(match, state.enemyName);
  }, 1600);
}

function renderResult() {
  if (!state.lastResult) return;
  const result = state.lastResult;
  $('goTrophy').textContent = result.won ? '🏆' : '💀';
  $('goTitle').textContent = result.won ? t('result.victory') : t('result.defeat');
  $('goStars').textContent = result.won ? '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars) : '☆☆☆';
  $('goStats').textContent = result.won
    ? t('result.stats', { boss: result.boss, rounds: result.rounds, score: result.score, stars: campaignStars(progress) })
    : t('result.defeatStats', { boss: result.boss, rounds: result.rounds, score: result.score });
}

function finish(won) {
  const match = state.match;
  const bossId = state.enemyBossId || state.mode;
  const rounds = Math.max(1, match.round - 1);
  const score = won ? Math.max(0, match.enemy.hp <= 0 ? match.player.hp * 20 + rounds * 15 : 0) : 0;
  const stars = won ? (score >= 300 ? 3 : score >= 180 ? 2 : 1) : 0;
  progress = awardStars(progress, bossId, stars, score);
  if (state.mode === 'campaign' && won) {
    const next = nextBoss(bossId);
    progress.lastBoss = next || bossId;
  }
  if (state.mode === 'daily') progress = updateStreak(progress, dailySeed());
  state.lastResult = {
    won,
    modeId: state.mode,
    mode: modeName(),
    boss: state.enemyName,
    bossId,
    rounds,
    score,
    combo: match.combo || 1,
    stars
  };
  persist();
  renderResult();
  showScreen('gameover');
  scene.setStage('gameover');
  scene.onFinish(won);
  showBossLine(won ? 'lose' : 'win');
  if (won) audio.win(); else audio.lose();
}

async function share() {
  const result = state.lastResult || {
    won: false, modeId: state.mode, mode: modeName(), boss: state.enemyName, bossId: state.enemyBossId,
    rounds: state.match ? state.match.round : 1, score: 0, combo: 1, stars: 0
  };
  const outcome = await shareResult(result);
  toast(outcome === 'shared' ? t('share.shared') : t('share.saved'));
}

function renderTalentSheet() {
  renderTalents(progress, {
    onTalent: (id) => { progress = buyTalent(progress, id); persist(); renderTalentSheet(); },
    onRelic: (id) => { progress = toggleRelic(progress, id); persist(); renderTalentSheet(); }
  });
}

const TUTORIAL_KEY = 'orlog_tutorial_done_v1';

function openTutorial() {
  showOverlay('tutorialOverlay', true);
}

function closeTutorial() {
  showOverlay('tutorialOverlay', false);
}

function beginAfterTutorial() {
  try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch (e) { /* private mode */ }
  closeTutorial();
  startBattle();
}

function chooseLanguage(next) {
  if (next === currentLang()) return;
  setLang(next);
  settings.locale = next;
  persist();
  applyStaticText();
  refreshModes();
  renderLore();
  renderTalentSheet();
  if (state.match && state.enemyBossId) {
    const foe = findBoss(state.enemyBossId);
    if (state.mode === 'endless') state.enemyName = t('game.wave', { n: state.stage + 1 }) + ' · ' + bossName(foe);
    else if (state.mode === 'tournament') state.enemyName = bossName(foe) + ' · ' + (state.stage + 1) + '/3';
    else state.enemyName = bossName(foe);
  }
  if (state.match) {
    updateHUD(state.match, state.enemyName);
    updateGameCopy();
    if (state.lastEvents) renderLog(state.lastEvents, { enemy: state.enemyName });
  }
  showDialogue('');
}

function bindUI() {
  $('playBtn').addEventListener('click', () => {
    let seen = false;
    try { seen = localStorage.getItem(TUTORIAL_KEY) === '1'; } catch (e) { /* private mode */ }
    if (seen) startBattle();
    else openTutorial();
  });
  $('tutBtn').addEventListener('click', openTutorial);
  $('tutorialClose').addEventListener('click', closeTutorial);
  $('tutorialStart').addEventListener('click', beginAfterTutorial);
  $('menuBtn').addEventListener('click', () => { showScreen('start'); scene.setStage('start'); });
  $('rollBtn').addEventListener('click', handleRoll);
  $('skipBtn').addEventListener('click', skipFavor);
  $('goAgain').addEventListener('click', startBattle);
  $('goMenu').addEventListener('click', () => { showScreen('start'); scene.setStage('start'); });
  $('goShare').addEventListener('click', share);
  $('gameShareBtn').addEventListener('click', share);
  $('loreBtn').addEventListener('click', () => showOverlay('loreOverlay', true));
  $('gameLoreBtn').addEventListener('click', () => showOverlay('loreOverlay', true));
  $('loreClose').addEventListener('click', () => showOverlay('loreOverlay', false));
  $('talentBtn').addEventListener('click', () => { renderTalentSheet(); showOverlay('talentOverlay', true); });
  $('talentClose').addEventListener('click', () => showOverlay('talentOverlay', false));
  $('langBtn').addEventListener('click', () => chooseLanguage(currentLang() === 'it' ? 'en' : 'it'));
  $('gameLangBtn').addEventListener('click', () => chooseLanguage(currentLang() === 'it' ? 'en' : 'it'));
  $('gameSoundBtn').addEventListener('click', () => {
    settings.sound = !settings.sound;
    audio.setSound(settings.sound);
    $('gameSoundBtn').textContent = settings.sound ? '🔊' : '🔇';
    persist();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      ['tutorialOverlay', 'loreOverlay', 'talentOverlay'].forEach((id) => {
        const overlay = $(id);
        if (overlay && !overlay.classList.contains('hidden')) showOverlay(id, false);
      });
    }
    if (event.key === ' ' && state.match && state.match.phase === 'roll') { event.preventDefault(); handleRoll(); }
  });
  onLangChange(() => { applyStaticText(); refreshModes(); renderLore(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then((registration) => {
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) $('updateBar').classList.remove('hidden');
        });
      });
    }).catch(() => {});
  }
  $('updateBtn').addEventListener('click', () => {
    navigator.serviceWorker.getRegistration().then((registration) => { if (registration && registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' }); });
    location.reload();
  });
}

function init() {
  applyStaticText();
  refreshModes();
  bindUI();
  renderLore();
  renderTalentSheet();
  $('gameSoundBtn').textContent = settings.sound ? '🔊' : '🔇';
  scene.setStage('start');
  scene.setBoss('b1');
  showScreen('start');
  talentSummary(progress);
  setTimeout(() => {
    const note = $('sceneLoading');
    if (note) note.classList.add('hidden');
    document.body.classList.add('scene-ready');
  }, 1800);
}

init();
window.__ORLOG__ = {
  state, get progress() { return progress; }, settings, scene,
  startBattle, handleRoll, enterFavorPhase, chooseFavor, skipFavor, finish,
  chooseLanguage
};
