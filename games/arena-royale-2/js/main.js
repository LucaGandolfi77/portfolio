/* Arena Royale 2 — bootstrap, main loop, mission bridge and match lifecycle */

import * as THREE from 'three';
import { G, resetRuntime } from './state.js';
import { WEAPONS, DIFFICULTY_IDS, difficultyDef } from './config.js';
import {
  profile, getSound, setSound, getLang, setLang, getDifficulty, setDifficulty,
  applyEventToProfile, recordMissionCompletion, addXp
} from './store.js';
import { discoverSecret } from './secrets.js';
import { initAudio, sfx } from './audio.js';
import { initEffects, updateParticles, updateExplosions, stopConfetti, startConfetti } from './effects.js';
import {
  initThree, resize, buildForest, buildObstacles, buildStormVisuals,
  spawnInitialLoot, spawnSecrets, startSupplyDrop, spawnLoot, spawnPickup
} from './world.js';
import {
  makePlayer, makeBot, updatePlayer, updateBot
} from './entities.js';
import { fireEntity, updateProjectiles, recordMatchResult, damageEntity } from './combat.js';
import { updateStorm, updateStormArrow } from './storm.js';
import {
  initUI, el, showToast, applySoundUI, applyLangUI, updateRecordsUI, updateStreakUI,
  updateHud, updateBotBars, drawMinimap, updateFps, resetHud, showEnd, refreshMenu, refreshPauseInfo
} from './ui.js';
import { initInput, resetInputVisuals } from './input.js';
import { disposeObject } from './dispose.js';
import { loadModels, modelsReady } from './models.js';
import { on, emit } from './events.js';
import { t } from './i18n.js';

const MISSION_EVENT_TYPES = ['kill', 'pickupWeapon', 'crateBreak', 'stormSurvived', 'bossKill', 'win', 'secret'];

let starting = false;
let loopStarted = false;

/* ------------------------------------------------------------------ cleanup */

function disposeAll() {
  for (const list of [G.bots, G.projectiles, G.loot, G.crates, G.rocks, G.barrels, G.secrets]) {
    for (const item of list) {
      const obj = item.grp || item.mesh || item;
      if (obj && (obj.isObject3D || obj.parent)) disposeObject(obj);
    }
    list.length = 0;
  }
  G.bots = []; G.projectiles = []; G.loot = []; G.crates = []; G.rocks = []; G.barrels = []; G.secrets = [];
  for (const p of G.particles) disposeObject(p.mesh);
  G.particles = [];
  for (const ex of G.explosions) disposeObject(ex.mesh);
  G.explosions = [];
  if (G.player) disposeObject(G.player.grp);
  G.player = null;
  if (G.forestMesh) disposeObject(G.forestMesh);
  G.forestMesh = null;
  stopConfetti();
  if (el.botBars) el.botBars.innerHTML = '';
  if (el.damageNumbers) el.damageNumbers.innerHTML = '';
  if (el.killFeed) el.killFeed.innerHTML = '';
}

/* ------------------------------------------------------------------ missions / meta events */

function missionTitle(mission) {
  const lang = getLang();
  return (mission.title && (mission.title[lang] || mission.title.en)) || mission.id;
}

function handleGameEvent(event) {
  if (!event || !event.type) return null;
  if (event.type === 'secret') {
    if (!event.id) return null;
    const res = discoverSecret(profile, event.id);
    if (!res.newly) return null;
    const secret = res.secret;
    showToast(`${secret.icon} ${t(secret.key)} · ${t('secretFound')}`, 2500);
    if (secret.skin) sfx(980, 0.35, 'sine', 0.07);
    refreshMenu();
  }
  const res = applyEventToProfile({ ...event });
  for (const mission of res.completed) {
    const gain = recordMissionCompletion(mission, G.diffId);
    if (Array.isArray(G.matchCompleted)) G.matchCompleted.push(mission);
    showToast(`🎯 ${mission.icon} ${missionTitle(mission)} · +${gain.gained} XP`, 2600);
    startConfetti();
    sfx(880, 0.3, 'square', 0.06);
  }
  if (res.dailyCompleted && res.dailyTemplate) {
    const gain = addXp(res.dailyTemplate.xp);
    G.matchDailyDone = true;
    showToast(`📅 ${t('dailyChallenge')} · +${gain.gained} XP`, 2400);
  }
  refreshMenu();
  return res;
}

for (const type of MISSION_EVENT_TYPES) on(type, handleGameEvent);

/* ------------------------------------------------------------------ match lifecycle */

function spawnBots(diff) {
  let idx = 0;
  const comp = diff.comp || {};
  for (const archId of Object.keys(comp)) {
    const count = comp[archId] || 0;
    for (let n = 0; n < count; n++) G.bots.push(makeBot(idx++, archId));
  }
}

function resetMatch(opts = {}) {
  disposeAll();
  resetRuntime();

  const wanted = opts.difficulty && DIFFICULTY_IDS.includes(opts.difficulty) ? opts.difficulty : getDifficulty();
  if (opts.difficulty && DIFFICULTY_IDS.includes(opts.difficulty)) setDifficulty(opts.difficulty);
  G.diffId = wanted;
  G.diff = difficultyDef(wanted);
  G.models = modelsReady() ? 'glb' : 'fallback';

  buildForest();
  buildObstacles();
  spawnInitialLoot();
  spawnSecrets();
  buildStormVisuals();
  makePlayer();
  spawnBots(G.diff);

  resetHud();
  resetInputVisuals();
  updateRecordsUI();
  updateStreakUI();
  if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
    document.getElementById('crosshair')?.classList.remove('hidden');
  }
  G.phase = 'playing';
  document.body.dataset.phase = 'playing';
  el.hud?.classList.remove('hidden');
  el.startOverlay?.classList.add('hidden');
  el.endOverlay?.classList.add('hidden');
  el.pausedOverlay?.classList.add('hidden');
  G.lastT = performance.now();
  const hasBoss = G.bots.some(b => b.boss);
  showToast(hasBoss ? 'bossIncoming' : 'inArena', hasBoss ? 2600 : 2000);
}

function returnToMenu() {
  G.phase = 'menu';
  document.body.dataset.phase = 'menu';
  el.endOverlay?.classList.add('hidden');
  el.pausedOverlay?.classList.add('hidden');
  el.hud?.classList.add('hidden');
  document.getElementById('crosshair')?.classList.add('hidden');
  stopConfetti();
  refreshMenu();
  el.startOverlay?.classList.remove('hidden');
}

function togglePause() {
  if (G.phase === 'playing') {
    G.phase = 'paused';
    document.body.dataset.phase = 'paused';
    refreshPauseInfo();
    el.pausedOverlay?.classList.remove('hidden');
    G.input.mouseDown = false;
    sfx(480, 0.12, 'sine', 0.05);
  } else if (G.phase === 'paused') {
    G.phase = 'playing';
    document.body.dataset.phase = 'playing';
    el.pausedOverlay?.classList.add('hidden');
    G.lastT = performance.now();
  }
}

function toggleChaos() {
  G.chaosParty = !G.chaosParty;
  document.body.classList.toggle('chaos', G.chaosParty);
  if (G.scene && G.storm) buildStormVisuals();
  showToast(G.chaosParty ? 'chaosOn' : 'chaosOff', 1800);
  if (G.chaosParty) {
    startConfetti();
    sfx(660, 0.3, 'sawtooth', 0.06);
    emit('secret', { id: 'chaos' });
  }
}

async function ensureScene() {
  initAudio();
  if (!G.renderer) initThree(document.getElementById('gameCanvas'));
  if (!modelsReady()) {
    try {
      await loadModels((p) => {
        if (el.status) el.status.textContent = `${t('loadingModels')} ${Math.round(p * 100)}%`;
      });
    } catch (error) {
      console.warn('Arena Royale 2 — using procedural fallback models', error);
    }
  }
}

async function startFromMenu() {
  if (starting) return;
  starting = true;
  el.startBtn.disabled = true;
  initAudio();
  try {
    if (!G.renderer) initThree(document.getElementById('gameCanvas'));
  } catch (error) {
    el.status.textContent = t('webgl');
    starting = false;
    el.startBtn.disabled = false;
    return;
  }
  if (!modelsReady()) {
    el.status.textContent = t('loadingModels');
    try {
      await loadModels((p) => {
        if (el.status) el.status.textContent = `${t('loadingModels')} ${Math.round(p * 100)}%`;
      });
    } catch (error) {
      console.warn('Arena Royale 2 — using procedural fallback models', error);
    }
  }
  G.started = true;
  try {
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  } catch (error) { /* orientation lock is optional */ }
  starting = false;
  el.startBtn.disabled = false;
  if (el.status) el.status.textContent = t('ready');
  if (!loopStarted) {
    loopStarted = true;
    G.lastT = performance.now();
    requestAnimationFrame(loop);
  }
  resetMatch();
}

/* ------------------------------------------------------------------ visuals */

function updateLootVisuals(dt) {
  for (const it of G.loot) {
    it.t += dt;
    if (it.supply && it.readyT > 0) {
      it.fallT = (it.fallT || 0) + dt;
      it.grp.position.y = Math.max(0, 55 - it.fallT * 26);
      it.grp.rotation.y += dt * 4;
    } else {
      it.grp.position.y = (it.baseY || 0.05) + Math.abs(Math.sin(it.t * 2)) * 0.22;
      it.grp.rotation.y += dt * 2;
    }
  }
  updateExplosions(dt);
  updateParticles(dt);
}

function updateAimLine() {
  if (!G.aimLine || !G.player) return;
  const w = WEAPONS[G.player.weapon] || WEAPONS.fists;
  const len = w.melee ? 2 : 4;
  const pts = [
    new THREE.Vector3(G.player.pos.x + G.aimDir.x * 1.1, 0.9, G.player.pos.z + G.aimDir.z * 1.1),
    new THREE.Vector3(G.player.pos.x + G.aimDir.x * (1.1 + len), 0.9, G.player.pos.z + G.aimDir.z * (1.1 + len))
  ];
  G.aimLine.geometry.dispose();
  G.aimLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  G.aimLine.material.color.setHex(G.legendT > 0 ? 0xffd75e : (G.chaosParty ? 0xb7ff3c : 0x78dcff));
}

function updateCamera(dt) {
  if (!G.player || !G.camera) return;
  const target = G.player.pos.clone().add(new THREE.Vector3(0, 26, 15));
  G.camera.position.lerp(target, 1 - Math.exp(-4.5 * dt));
  if (G.shake > 0.001) {
    G.camera.position.x += (Math.random() - 0.5) * G.shake * 0.9;
    G.camera.position.z += (Math.random() - 0.5) * G.shake * 0.9;
    G.shake *= Math.exp(-5.5 * dt);
  }
  G.camera.lookAt(G.player.pos);
}

function monitorPerformance(rawDt) {
  G.fpsAcc += 1 / Math.max(rawDt, 1e-4);
  G.fpsN++;
  G.fpsTimer += rawDt;
  if (G.fpsTimer < 2) return;
  G.fpsAvg = G.fpsAcc / G.fpsN;
  G.fpsAcc = 0; G.fpsN = 0; G.fpsTimer = 0;
  const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  if (G.fpsAvg < 40 && G.targetDpr > 1.2) G.targetDpr = Math.max(1.2, G.targetDpr - 0.25);
  else if (G.fpsAvg > 56 && G.targetDpr < maxDpr) G.targetDpr = Math.min(maxDpr, G.targetDpr + 0.25);
  if (G.targetDpr !== G.curDpr) {
    G.curDpr = G.targetDpr;
    G.renderer.setPixelRatio(G.curDpr);
    resize();
  }
}

/* ------------------------------------------------------------------ main loop */

function simulate(dt, rawDt = null) {
  G.matchTime += dt;
  if (G.legendT > 0) {
    G.legendT -= dt;
    if (G.legendT <= 0) {
      G.legendT = 0;
      showToast('legendOff', 1200);
    }
  }
  updateStorm(dt);
  if (G.phase === 'playing') updatePlayer(dt, fireEntity);
  if (G.phase === 'playing') {
    for (const bot of G.bots) {
      if (bot.alive) updateBot(bot, dt, fireEntity);
    }
  }
  updateProjectiles(dt);
  updateLootVisuals(dt);
  updateAimLine();
  updateStormArrow();
  if (rawDt != null) monitorPerformance(rawDt);
  if (!G.dropActive) {
    G.dropTimer -= dt;
    if (G.dropTimer <= 0) {
      G.dropTimer = Math.max(22, 35 - (G.diff && G.diff.lootBoost ? G.diff.lootBoost * 3 : 0));
      startSupplyDrop();
    }
  }
}

function loop(now) {
  const rawDt = Math.min(1 / 30, Math.max(0, (now - G.lastT) / 1000));
  G.lastT = now;

  if (G.phase === 'playing') {
    const dt = rawDt * G.timeScale;
    G.timeScale += (1 - G.timeScale) * Math.min(1, rawDt * 3);
    simulate(dt, rawDt);
  }

  updateCamera(rawDt);
  if (G.renderer && G.scene && G.camera) G.renderer.render(G.scene, G.camera);

  if (G.phase === 'playing' || G.phase === 'paused') {
    updateHud();
    updateBotBars();
    drawMinimap();
    updateFps();
  }
  requestAnimationFrame(loop);
}

/* ------------------------------------------------------------------ bootstrap */

initUI();
initEffects({ ...el, confettiCanvas: document.getElementById('confettiCanvas') });
if (el.langBtn) el.langBtn.textContent = getLang() === 'it' ? '🇮🇹 IT' : '🇬🇧 EN';
applyLangUI();
applySoundUI();

initInput({
  onPause: togglePause,
  onAudio: initAudio,
  onSecret: (id) => emit('secret', { id }),
  onChaos: toggleChaos
});

el.startBtn?.addEventListener('click', startFromMenu);
el.restartBtn?.addEventListener('click', () => resetMatch());
el.pauseBtn?.addEventListener('click', togglePause);
el.resumeBtn?.addEventListener('click', togglePause);
el.endMenuBtn?.addEventListener('click', returnToMenu);
el.quitBtn?.addEventListener('click', () => {
  if (G.phase !== 'paused') return;
  const place = G.bots.filter(b => b.alive).length + 1;
  G.phase = 'over';
  document.body.dataset.phase = 'over';
  el.pausedOverlay?.classList.add('hidden');
  recordMatchResult({ won: false, place, abandoned: true });
  showEnd({ won: false, place, abandoned: true });
});

el.soundBtn?.addEventListener('click', () => {
  setSound(!getSound());
  applySoundUI();
  if (getSound()) { initAudio(); sfx(500, 0.08, 'square', 0.05); }
});
el.soundBtn2?.addEventListener('click', () => {
  setSound(!getSound());
  applySoundUI();
});
el.langBtn?.addEventListener('click', () => {
  setLang(getLang() === 'it' ? 'en' : 'it');
  applyLangUI();
});

window.addEventListener('resize', () => { if (G.started) resize(); });
window.addEventListener('orientationchange', () => { setTimeout(() => { if (G.started) resize(); }, 120); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.phase === 'playing') togglePause();
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

document.body.dataset.phase = 'menu';
if (el.status) el.status.textContent = t('ready');
if (el.startBtn) el.startBtn.disabled = false;

/* Debug / test hooks (used by the E2E suite; harmless in production). */
window.__ar2 = {
  G,
  modelsReady,
  emit: (type, data = {}) => emit(type, data),
  discover: (id) => emit('secret', { id }),
  startFromMenu,
  async startMatch(opts = {}) {
    try { await ensureScene(); } catch (error) { console.warn(error); }
    G.started = true;
    if (!loopStarted) {
      loopStarted = true;
      G.lastT = performance.now();
      requestAnimationFrame(loop);
    }
    resetMatch(opts);
  },
  spawnPickupAt(kind, dx = 0, dz = 0) {
    if (G.player) spawnPickup(kind, G.player.pos.x + dx, G.player.pos.z + dz, 0);
  },
  giveWeapon(key, leg = false) {
    if (!G.player) return;
    spawnLoot('weapon', key, leg, G.player.pos.x, G.player.pos.z, 0);
  },
  damageBot(index, amount = 50, fromPlayer = true) {
    const bot = G.bots[index];
    if (!bot || !bot.alive) return false;
    damageEntity(bot, amount, fromPlayer, false, false, G.player ? G.player.pos.clone() : null,
      { weaponKey: (G.player && G.player.weapon) || 'ar', longRange: false });
    return true;
  },
  killBot(index = null) {
    const idx = index == null ? G.bots.findIndex(b => b.alive) : index;
    const bot = G.bots[idx];
    if (!bot || !bot.alive) return false;
    damageEntity(bot, 99999, true, false, false, G.player ? G.player.pos.clone() : null,
      { weaponKey: (G.player && G.player.weapon) || 'ar', longRange: false });
    return true;
  },
  killBoss() {
    const boss = G.bots.find(b => b.alive && b.boss);
    if (!boss) return false;
    damageEntity(boss, 99999, true, false, false, G.player ? G.player.pos.clone() : null,
      { weaponKey: (G.player && G.player.weapon) || 'ar', longRange: false });
    return true;
  },
  getProfile: () => profile,
  advance(seconds = 1, step = 1 / 30) {
    const n = Math.max(1, Math.min(2400, Math.round(seconds / step)));
    for (let i = 0; i < n && G.phase === 'playing'; i++) simulate(step, null);
    if (G.player) updateHud();
    return G.phase;
  },
  refreshMenu
};
