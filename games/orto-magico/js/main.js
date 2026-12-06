/**
 * main.js — Orto Magico: loop idle, modalità, storia, PWA e UI.
 */

import { STORAGE_KEY, ACHIEVEMENTS, findSeed } from './config.js';
import {
  defaultState, normalizeState, createPlot, plant, water, harvest, tick,
  waterAll, harvestAll, buyPlot, buyUpgrade, claimAchievement, applyOffline,
  isSeedUnlocked, seedLockReason
} from './garden.js';
import {
  modeEnv, dailySeed, seasonForDate, weatherForDate,
  timeAttackConfig, dailyConfig, greenhouseConfig, challengeReward, modeGoal
} from './modes.js';
import { updateStreak } from './progress.js';
import { share } from './share.js';
import { createAudio } from './audio.js';
import { renderAll, toast, showOverlay, showTab, openSeedPicker, showStoryMoment } from './ui.js';
import { currentChapter, chapterProgress, completeChapter, isStoryComplete, normalizeStory } from './story.js';

const $ = (id) => document.getElementById(id);

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
    return normalizeState({ ...defaultState(), ...saved });
  } catch (e) { return defaultState(); }
}

let state = loadState();
let env = modeEnv(state);
const audio = createAudio({ enabled: state.sound !== false, haptics: state.haptics !== false });
let lastTick = Date.now();
let lastSave = Date.now();

const view = {
  sessionHarvests: 0,
  sessionMutants: 0,
  timeLeft: timeAttackConfig().duration,
  timeRunning: false,
  duration: timeAttackConfig().duration
};

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) {}
}

function refresh() {
  env = modeEnv(state);
  renderAll(state, env, handlers, view);
}

function updateEnv(partial) {
  state = { ...state, ...partial };
  refresh();
  persist();
}

function resetSession() {
  view.sessionHarvests = 0;
  view.sessionMutants = 0;
  view.timeLeft = timeAttackConfig().duration;
  view.timeRunning = false;
}

const handlers = {
  onMode(id) {
    if (view.timeRunning && id !== 'time') { view.timeRunning = false; toast('Sfida annullata'); }
    resetSession();
    updateEnv({ mode: id });
    toast('Modalità: ' + id.toUpperCase());
    if (id === 'daily') handleDaily();
  },
  onSeason(id) { updateEnv({ season: id, mode: 'seasons' }); audio.plant(); },
  onWeather(id) { updateEnv({ weather: id }); audio.water(); },
  onSpirit(id) {
    const list = state.spirits || [];
    updateEnv({ spirits: list.includes(id) ? list.filter((item) => item !== id) : [...list, id].slice(-2) });
    audio.achieve();
  },
  onPlant(index, seedId) {
    const seed = findSeed(seedId);
    if (!isSeedUnlocked(state, seedId)) { toast('🔒 ' + seedLockReason(state, seedId)); return; }
    if (state.coins < seed.cost) { toast('Monete insufficienti: servono ' + seed.cost + '🪙'); return; }
    if (!plant(state, index, seedId)) { toast('Questo campo non è libero'); return; }
    audio.plant();
    afterAction();
  },
  onPickSeed(index) { openSeedPicker(index); },
  onWater(index) {
    if (!water(state, index)) { toast('Acqua già piena'); return; }
    audio.water();
    afterAction();
  },
  onWaterAll() {
    const count = waterAll(state);
    if (!count) { toast('Tutti i filari sono annaffiati'); return; }
    audio.water();
    toast(`💧 ${count} filar${count === 1 ? 'e' : 'i'} annaffiat${count === 1 ? 'o' : 'i'}`);
    afterAction();
  },
  onHarvest(index) {
    const result = harvest(state, index, env);
    if (!result) { toast('Non è ancora pronta'); return; }
    countHarvest(result);
    audio.harvest();
    toast(`+${result.coins} 🪙 · +${result.gems} 💎`);
    afterAction();
  },
  onHarvestAll() {
    const results = harvestAll(state, env);
    if (!results.length) { toast('Nessuna pianta pronta'); return; }
    const coins = results.reduce((sum, item) => sum + item.coins, 0);
    const gems = results.reduce((sum, item) => sum + item.gems, 0);
    results.forEach(countHarvest);
    audio.harvest();
    toast(`🧺 ${results.length} raccolti · +${coins} 🪙 · +${gems} 💎`);
    afterAction();
  },
  onUpgrade(id) {
    if (!buyUpgrade(state, id)) { toast('Risorse insufficienti'); return; }
    audio.buy();
    toast('Potenziamento attivato!');
    afterAction();
  },
  onClaim(id) {
    if (!claimAchievement(state, id)) return;
    audio.achieve();
    toast('Obiettivo riscattato!');
    afterAction();
  },
  onChallenge() {
    if (state.mode === 'time') startTimeChallenge();
    else if (state.mode === 'daily') {
      resetSession();
      toast(`📅 Raccogli ${dailyConfig().goal} piante per la sfida di oggi`);
      refresh();
    }
  },
  onStory(chapterId, choiceId) {
    const result = completeChapter(state, chapterId, choiceId);
    if (!result) { toast('Obiettivi non ancora completi'); return; }
    audio.achieve();
    toast(`📜 ${result.chapter.title} · +${result.reward.coins}🪙 +${result.reward.gems}💎`, 3200);
    if (result.chapter.final) {
      $('endTitle').textContent = '💚 Il Cuore batte ancora!';
      $('endText').textContent = `Hai concluso ${result.chapter.title}. L’orto resta tuo: ${state.totalHarvests} raccolti, ${Object.keys(state.collection).length} varietà.`;
      showOverlay('endOverlay', true);
    }
    afterAction();
  }
};

function countHarvest(result) {
  view.sessionHarvests += 1;
  if (findSeed(result.seedId).mutant) view.sessionMutants += 1;
}

function afterAction() {
  checkGoals();
  checkModeGoal();
  checkStory();
  refresh();
  persist();
}

function checkGoals() {
  ACHIEVEMENTS.forEach((achievement) => {
    if (state.achievements[achievement.id]) return;
    if ((state[achievement.field] || 0) >= achievement.goal) {
      claimAchievement(state, achievement.id);
      toast(achievement.emoji + ' ' + achievement.name);
      audio.achieve();
    }
  });
}

function grantReward(reward) {
  if (!reward) return;
  state.coins += reward.coins || 0;
  state.gems += reward.gems || 0;
  state.totalCoinsEarned += reward.coins || 0;
}

function checkModeGoal() {
  const goal = modeGoal(state.mode);
  if (!goal) return;
  if (state.mode === 'time') {
    if (view.timeRunning && view.sessionHarvests >= goal) endTimeChallenge(true);
  } else if (state.mode === 'daily') {
    if (String(state.challenge.dailyDone || '') !== String(dailySeed()) && view.sessionHarvests >= goal) completeDaily();
  } else if (state.mode === 'greenhouse') {
    if (view.sessionMutants >= greenhouseConfig().goal) {
      const reward = challengeReward('greenhouse');
      grantReward(reward);
      view.sessionMutants = 0;
      state.challenge.greenhouseWins = (state.challenge.greenhouseWins || 0) + 1;
      audio.achieve();
      toast(`🏡 Serra: +${reward.coins}🪙 +${reward.gems}💎`, 3000);
      persist();
    }
  }
}

function completeDaily() {
  state.challenge.dailyDone = dailySeed();
  state.challenge.dailyBest = Math.max(state.challenge.dailyBest || 0, view.sessionHarvests);
  const reward = challengeReward('daily');
  grantReward(reward);
  audio.achieve();
  $('endTitle').textContent = '📅 Sfida quotidiana completata!';
  $('endText').textContent = `${view.sessionHarvests} raccolti · +${reward.coins}🪙 +${reward.gems}💎 · serie 🔥 ${state.streak?.count || 0}`;
  showOverlay('endOverlay', true);
  persist();
}

function startTimeChallenge() {
  resetSession();
  view.duration = timeAttackConfig().duration;
  view.timeLeft = view.duration;
  view.timeRunning = true;
  audio.plant();
  toast('⏱️ Sfida avviata!');
  refresh();
}

function endTimeChallenge(won) {
  view.timeRunning = false;
  const config = timeAttackConfig();
  if (won) {
    const reward = challengeReward('time');
    grantReward(reward);
    state.challenge.timeWins = (state.challenge.timeWins || 0) + 1;
    state.challenge.timeBest = Math.max(state.challenge.timeBest || 0, view.sessionHarvests);
    $('endTitle').textContent = '🏆 Sfida completata!';
    $('endText').textContent = `${view.sessionHarvests}/${config.goal} raccolti · +${reward.coins}🪙 +${reward.gems}💎 · record ${state.challenge.timeBest}`;
    audio.achieve();
  } else {
    $('endTitle').textContent = '⏱️ Tempo scaduto';
    $('endText').textContent = `${view.sessionHarvests} raccolti su ${config.goal}. I raccolti restano tuoi: riprova quando vuoi.`;
  }
  showOverlay('endOverlay', true);
  persist();
  refresh();
}

function handleDaily() {
  const today = dailySeed();
  if (String(state.streak.last) === String(today)) return;
  state = updateStreak(state, today);
  toast('🔥 Serie giornaliera: ' + state.streak.count);
  persist();
}

function checkStory() {
  const chapter = currentChapter(state);
  if (!chapter) return;
  const progress = chapterProgress(state, chapter);
  const story = normalizeStory(state.story);
  if (progress.ready && !story.readySeen[chapter.id]) {
    story.readySeen = { ...story.readySeen, [chapter.id]: true };
    state.story = story;
    audio.achieve();
    toast(`📜 ${chapter.title}: una scelta ti attende`, 2800);
    setTimeout(() => showStoryMoment(state), 420);
    persist();
  }
}

function gameLoop() {
  const now = Date.now();
  const elapsed = Math.min(5, (now - lastTick) / 1000);
  lastTick = now;
  const events = tick(state, elapsed, env);
  events.forEach((event) => {
    if (event.type === 'harvest') {
      countHarvest(event);
      audio.harvest();
      toast(`🤖 +${event.coins} 🪙`);
    } else if (event.type === 'ready') {
      toast('✨ Una pianta è pronta!', 1400);
    } else if (event.type === 'blight') {
      toast('🌫️ La Bruma ha spento un filare!', 1600);
    }
  });
  if (events.length) {
    checkGoals();
    checkModeGoal();
    checkStory();
    persist();
  }
  if (view.timeRunning) {
    view.timeLeft -= elapsed;
    if (view.timeLeft <= 0) endTimeChallenge(false);
  }
  if (now - lastSave > 15000) { persist(); lastSave = now; }
  renderAll(state, env, handlers, view);
}

function showWelcome() {
  const now = Date.now();
  const elapsed = now - (state.lastTick || now);
  if (elapsed < 20000 || !state.plots.some((plot) => plot.seedId)) { state.lastTick = now; return; }
  const report = applyOffline(state, elapsed, env);
  if (!report.coins && !report.cycles) { persist(); return; }
  $('welcomeText').textContent = `${report.cycles} cicli · +${report.coins}🪙 · +${report.gems}💎 (fino a ${report.capHours}h)`;
  showOverlay('welcomeOverlay', true);
  persist();
}

function bindUI() {
  document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => showTab(tab.dataset.tab)));
  $('newPlotBtn').addEventListener('click', () => {
    if (!buyPlot(state)) { toast('Campi o monete insufficienti'); return; }
    audio.buy(); afterAction();
  });
  $('waterAllBtn').addEventListener('click', () => handlers.onWaterAll());
  $('harvestAllBtn').addEventListener('click', () => handlers.onHarvestAll());
  $('challengeBtn').addEventListener('click', () => handlers.onChallenge());
  $('seedClose').addEventListener('click', () => showOverlay('seedOverlay', false));
  $('storyMomentClose').addEventListener('click', () => showOverlay('storyOverlay', false));
  $('soundToggle').addEventListener('click', () => {
    state.sound = state.sound === false;
    audio.setEnabled(state.sound);
    $('soundToggle').textContent = state.sound ? '🔊' : '🔇';
    persist();
  });
  $('hapticsBtn').addEventListener('click', () => {
    state.haptics = state.haptics === false;
    audio.setHaptics(state.haptics);
    $('hapticsBtn').textContent = state.haptics ? '📳' : '📴';
    persist();
  });
  $('shareBtn').addEventListener('click', async () => {
    toast(await share(state) === 'shared' ? 'Condiviso!' : 'PNG salvato e testo copiato');
  });
  $('welcomeClose').addEventListener('click', () => showOverlay('welcomeOverlay', false));
  $('endClose').addEventListener('click', () => { showOverlay('endOverlay', false); view.timeRunning = false; });
  document.addEventListener('pointerdown', () => audio.unlock(), { once: true });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    navigator.serviceWorker.ready.then((registration) => {
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) $('updateBar').classList.remove('hidden');
        });
      });
      registration.addEventListener('activate', () => location.reload());
    }).catch(() => {});
  }
  $('updateBtn').addEventListener('click', () => {
    navigator.serviceWorker.getRegistration().then((registration) => { if (registration && registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' }); });
    location.reload();
  });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    $('installBtn').classList.remove('hidden');
    $('installBtn').onclick = async () => { await event.prompt(); $('installBtn').classList.add('hidden'); };
  });
  window.addEventListener('beforeunload', persist);
}

function init() {
  if (!state.plots.length) {
    for (let i = 0; i < 4; i += 1) state.plots.push(createPlot(i));
    state.season = seasonForDate().id;
    state.weather = weatherForDate().id;
    persist();
  }
  const story = normalizeStory(state.story);
  if (!story.introSeen) {
    state.story = { ...story, introSeen: true };
    setTimeout(() => toast('📜 La storia dell’orto ti aspetta nel tab Storia', 4000), 1600);
  }
  if (isStoryComplete(state)) toast('💚 La trama è conclusa: l’orto resta tuo');
  bindUI();
  refresh();
  showWelcome();
  setInterval(gameLoop, 1000);
}

init();
window.__ORTO__ = {
  get state() { return state; },
  get env() { return env; },
  get view() { return view; },
  handlers, refresh, gameLoop, resetSession
};
