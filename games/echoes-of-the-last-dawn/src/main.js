import { createScene } from "./scene.js";
import { preloadAllModels } from "./assets3d.js";
import SaveSys from "./save.js";
import AudioSys from "./audio.js";
import { createCombat } from "./combat.js";
import { $, showScreen, narrate, showChoice, showEnding, skipNarration } from "./ui.js";
import {
  INTRO_BEATS, INTERLUDE_BEATS, CUSTODE_INTRO,
  TOWER_BEATS_1, TOWER_BEATS_2, TOWER_BEATS_3, TOWER_BEATS_4,
  RENZO_BEATS, NINO_BEATS, ARGO_BEATS, ARALDO_BEATS,
  ADELE_BEATS, CERA_BEATS, NOTTURNO_BEATS, SIBILLA_BEATS,
  MID_BEATS, MEMORY_SHARDS, CHOICE_TEXT, CHOICES, ENDINGS
} from "./story.js";
import { L, setLang, getLang } from "./lang.js";
import { initTouch, preventDoubleTapZoom } from "./touch.js";

/* ═══════════════ STATE & ZONES ═══════════════ */
let gameState = null;
let playStartTime = 0;
let isPaused = false;
let nearestTarget = null;
let lastBossKey = null;

const ZONES = [
  {
    id: "soglia",
    theme: "soglia",
    player: { x: 0, z: 3.2 },
    shard: { id: "shard_soglia", pos: { x: 7.4, z: 3.6 } },
    figures: [
      { kind: "npc", key: "renzo", type: "renzo", name: "Renzo", pos: { x: 5.8, z: -0.8 } },
      { kind: "npc", key: "adele", type: "adele", name: "Adele", pos: { x: -4.8, z: 3.8 } },
      { kind: "enemy", type: "echo", nameIt: "L'Eco del Guardiano", nameEn: "The Guardian's Echo", pos: { x: -7.5, z: -5.2 } }
    ],
    bannerKey: "zona1"
  },
  {
    id: "sala",
    theme: "sala",
    player: { x: 0, z: 3.2 },
    shard: { id: "shard_sala", pos: { x: -7.2, z: 2.2 } },
    figures: [
      { kind: "npc", key: "nino", type: "nino", name: "Nino", pos: { x: 6.0, z: -0.8 } },
      { kind: "npc", key: "cera", type: "cera", name: "Cera", pos: { x: -4.6, z: 4.0 } },
      { kind: "enemy", type: "dimenticata", nameIt: "La Dimenticata", nameEn: "The Forgotten One", pos: { x: -7.5, z: -5.2 } }
    ],
    bannerKey: "zona2"
  },
  {
    id: "galleria",
    theme: "galleria",
    player: { x: 0, z: 3.2 },
    shard: { id: "shard_galleria", pos: { x: 7.2, z: 3.4 } },
    figures: [
      { kind: "npc", key: "argo", type: "argo", name: "Argo", pos: { x: 5.8, z: -0.6 } },
      { kind: "enemy", type: "velma", nameIt: "La Maestra del Chiaroscuro", nameEn: "The Chiaroscuro Master", pos: { x: -7.5, z: -5.2 } }
    ],
    bannerKey: "zona3"
  },
  {
    id: "cripta",
    theme: "cripta",
    player: { x: 0, z: 3.2 },
    shard: { id: "shard_cripta", pos: { x: 6.8, z: 3.8 } },
    figures: [
      { kind: "npc", key: "araldo", type: "araldo", name: "Araldo", pos: { x: 5.8, z: -0.8 } },
      { kind: "npc", key: "notturno", type: "notturno", name: "Notturno", pos: { x: -4.6, z: 4.0 } },
      { kind: "enemy", type: "giudice", nameIt: "Il Giudice di Bronzo", nameEn: "The Bronze Judge", pos: { x: -7.5, z: -5.2 } }
    ],
    bannerKey: "zona4"
  },
  {
    id: "vetta",
    theme: "vetta",
    player: { x: -1.8, z: 3.2 },
    shard: { id: "shard_vetta", pos: { x: -6.8, z: 3.2 } },
    figures: [
      { kind: "npc", key: "sibilla", type: "sibilla", name: "Sibilla", pos: { x: 4.8, z: -0.6 } },
      { kind: "enemy", type: "custode", nameIt: "Il Custode del Rintocco", nameEn: "The Keeper of the Toll", pos: { x: -6.8, z: -5.5 } }
    ],
    bannerKey: "zona5"
  }
];

const ZONE_AFTER = {
  echo: { beats: [INTERLUDE_BEATS, TOWER_BEATS_1], next: 1 },
  dimenticata: { beats: [TOWER_BEATS_2], next: 2 },
  velma: { beats: [TOWER_BEATS_3], next: 3 },
  giudice: { beats: [CUSTODE_INTRO, TOWER_BEATS_4], next: 4 }
};

const NPC_DIALOGUES = {
  renzo: { beats: RENZO_BEATS, flag: "renzo" },
  adele: { beats: ADELE_BEATS, flag: "adele" },
  nino: { beats: NINO_BEATS, flag: "nino" },
  cera: { beats: CERA_BEATS, flag: "cera" },
  argo: { beats: ARGO_BEATS, flag: "argo" },
  araldo: { beats: ARALDO_BEATS, flag: "araldo" },
  notturno: { beats: NOTTURNO_BEATS, flag: "notturno" },
  sibilla: { beats: SIBILLA_BEATS, flag: "sibilla" }
};

let scene = null;
let combat = null;
let currentEnemyKey = null;
let zoneIndex = 0;
let exploring = false;
let last = performance.now();
const flags = {};

const keys = new Set();
let touchInput = { x: 0, z: 0 };
const isTouch = (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || "ontouchstart" in window;

/* ═══════════════ INPUT ═══════════════ */

function onKeyDown(e) {
  if (e.code === "Escape") {
    if (exploring || combat) {
      e.preventDefault();
      togglePause();
    }
    return;
  }
  if (isPaused) return;

  if (combat) {
    if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      combat.onPrimary();
      return;
    }
    if (e.code === "Tab") {
      e.preventDefault();
      combat.cycleHero();
      return;
    }
    if (e.code === "KeyR") {
      e.preventDefault();
      combat.triggerUnison();
      return;
    }
    if (e.code === "Digit1" || e.code === "Numpad1") { combat.onSkillHotkey(0); return; }
    if (e.code === "Digit2" || e.code === "Numpad2") { combat.onSkillHotkey(1); return; }
    if (e.code === "Digit3" || e.code === "Numpad3") { combat.onSkillHotkey(2); return; }
    if (e.code === "Digit4" || e.code === "Numpad4") { combat.onSkillHotkey(3); return; }
  }

  if (exploring && (e.code === "KeyE" || e.code === "Space" || e.code === "Enter")) {
    if (nearestTarget) {
      e.preventDefault();
      handleTrigger(nearestTarget.key);
      return;
    }
  }

  if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"].includes(e.code)) {
    e.preventDefault();
    keys.add(e.code);
  }
}

function onKeyUp(e) { keys.delete(e.code); }

function getInput() {
  let ix = 0, iz = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) iz += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) iz -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
  ix += touchInput.x;
  iz += touchInput.z;
  const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
  return { x: ix, z: iz, sprint };
}

/* ═══════════════ MAIN LOOP ═══════════════ */

function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!isPaused) {
    if (exploring && scene) {
      scene.updatePlayer(dt, getInput(), () => AudioSys.footstep());
      updateExplorationProximity();
      drawMinimap();
    }
    if (combat) combat.update(dt);
    if (scene) scene.update(dt);
  }
  requestAnimationFrame(loop);
}

function updateExplorationProximity() {
  const p = scene.getPlayerPos();
  if (!p) return;

  let best = null, bestD = 3.1;
  for (const trg of scene.getTriggers()) {
    if (trg.kind === "npc" && trg.spoken) continue;
    const d = Math.hypot(p.x - trg.pos.x, p.z - trg.pos.z);

    // Auto-collect crystal shard on close touch
    if (trg.kind === "shard" && d < 1.55) {
      handleTrigger(trg.key);
      return;
    }
    // Auto-trigger boss if player walks directly into them
    if (trg.kind === "enemy" && d < 1.55) {
      handleTrigger(trg.key);
      return;
    }
    if (d < bestD) { bestD = d; best = trg; }
  }

  nearestTarget = best;
  const pill = $("interact-prompt");
  if (best) {
    const prefix = best.kind === "npc" ? L().interactNpc
      : best.kind === "shard" ? L().interactShard
      : L().interactEnemy;
    const keyHint = isTouch ? "" : "[E] ";
    pill.textContent = `${keyHint}${prefix} ${best.label}`;
    pill.classList.add("show");
  } else {
    pill.classList.remove("show");
  }
}

function drawMinimap() {
  const cv = $("minimap-canvas");
  if (!cv || !scene) return;
  const ctx = cv.getContext("2d");
  const w = cv.width, h = cv.height;
  const cx = w / 2, cy = h / 2, scale = 3.6;
  ctx.clearRect(0, 0, w, h);

  // Subtle radar rings
  ctx.strokeStyle = "rgba(216,178,92,0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();

  const p = scene.getPlayerPos();
  if (!p) return;

  for (const trg of scene.getTriggers()) {
    if (trg.kind === "npc" && trg.spoken) continue;
    const dx = (trg.pos.x - p.x) * scale;
    const dz = (trg.pos.z - p.z) * scale;
    const dist = Math.hypot(dx, dz);
    const maxR = 52;
    const mx = cx + (dist > maxR ? (dx / dist) * maxR : dx);
    const my = cy + (dist > maxR ? (dz / dist) * maxR : dz);

    if (trg.kind === "enemy") {
      ctx.fillStyle = "#e04c42";
      ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (trg.kind === "shard") {
      ctx.fillStyle = "#7ae6e4";
      ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3.5, -3.5, 7, 7); ctx.restore();
    } else {
      ctx.fillStyle = "#f6da8a";
      ctx.beginPath(); ctx.arc(mx, my, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Player center dot
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
}

function flashBanner(msg, ms = 1600) {
  const b = $("phase-banner");
  b.textContent = msg;
  b.classList.add("show");
  clearTimeout(b._b2);
  b._b2 = setTimeout(() => b.classList.remove("show"), ms);
}

function updateZoneHeader() {
  const zone = ZONES[zoneIndex];
  if (!zone) return;
  $("zone-title").textContent = L()[zone.bannerKey];
  const npcTotal = zone.figures.filter((f) => f.kind === "npc").length;
  const npcDone = zone.figures.filter((f) => f.kind === "npc" && flags[f.key]).length;
  const shardGot = zone.shard && flags[zone.shard.id] ? 1 : 0;
  $("zone-stats").textContent = `NPC ${npcDone}/${npcTotal}  ·  ✦ ${shardGot}/1`;
}

function setExploring(on) {
  exploring = on;
  document.body.classList.toggle("exploring", on);
  $("joy").classList.toggle("show", on && isTouch);
  if (!on) {
    nearestTarget = null;
    $("interact-prompt").classList.remove("show");
  }
  const hint = $("turn-hint");
  if (on) {
    hint.textContent = L().exploreHint;
    hint.classList.add("show");
    updateZoneHeader();
  } else {
    hint.classList.remove("show");
  }
}

/* ═══════════════ ZONES, NPCS, SHARDS & BATTLE ═══════════════ */

async function startZone(index) {
  zoneIndex = index;
  const zone = ZONES[index];
  const isEn = getLang() === "en";

  const enemyFig = zone.figures.find((f) => f.kind === "enemy");
  currentEnemyKey = enemyFig.type;
  showScreen("game-screen");
  scene.resize();
  scene.setMode("explore");
  scene.applyTheme(zone.theme);
  scene.clearCharacters();
  scene.addPlayer(zone.player);

  for (const f of zone.figures) {
    if (f.kind === "npc") {
      scene.addNpc(f.key, f.pos, f.type, !!flags[f.key], f.name);
    } else {
      scene.addEnemyFigure(f.type, f.pos, isEn ? f.nameEn : f.nameIt);
    }
  }

  if (zone.shard && !flags[zone.shard.id]) {
    const label = isEn ? "Memory Shard" : "Frammento di Memoria";
    scene.addShard(zone.shard.id, zone.shard.pos, label);
  }

  scene.updatePlayer(0.001, { x: 0, z: 0 });
  setExploring(true);
  flashBanner(L()[zone.bannerKey], 2400);
  AudioSys.playTheme(zone.theme, false);
  saveGame();
}

async function handleTrigger(key) {
  if (!exploring) return;
  if (key === "enemy") {
    await triggerBattle();
    return;
  }
  if (key.startsWith("shard:")) {
    await collectMemoryShard(key.slice(6));
    return;
  }
  await interactNpc(key);
}

async function collectMemoryShard(shardId) {
  const cfg = MEMORY_SHARDS[shardId];
  if (!cfg || flags[shardId]) return;
  setExploring(false);
  AudioSys.shardPickup();
  scene.collectShard(shardId);
  flags[shardId] = true;
  flags[cfg.bonusKey] = true;
  if (gameState) {
    gameState.flags[shardId] = true;
    gameState.flags[cfg.bonusKey] = true;
  }
  await narrate(cfg.beats);
  flashBanner(`✦ ${getLang() === "en" ? cfg.bonusTextEn : cfg.bonusText}`, 2400);
  setExploring(true);
  saveGame();
}

async function interactNpc(key) {
  const cfg = NPC_DIALOGUES[key];
  if (!cfg || flags[cfg.flag]) return;
  setExploring(false);
  AudioSys.menuClick();
  await narrate(cfg.beats);
  flags[cfg.flag] = true;
  if (gameState) {
    gameState.flags[cfg.flag] = true;
    if (!gameState.npcMet.includes(cfg.flag)) gameState.npcMet.push(cfg.flag);
  }
  scene.markNpcSpoken(key);
  AudioSys.bellToll(330);
  setExploring(true);
  saveGame();
}

async function triggerBattle() {
  setExploring(false);
  AudioSys.bellToll(200);
  flashBanner(currentEnemyKey === "echo" ? L().echoApproaches : L().enemyApproaches, 1200);
  await sleep(950);
  if (exploring) return;
  beginBattle(currentEnemyKey);
}

function beginBattle(key) {
  currentEnemyKey = key;
  lastBossKey = key;
  showScreen("game-screen");
  scene.resize();
  scene.setMode("battle");
  AudioSys.playTheme(ZONES[zoneIndex]?.theme || "soglia", true);
  combat = createCombat({
    scene,
    enemyKey: key,
    bonus: flags,
    lang: getLang(),
    onWin,
    onDefeat,
    onMidFight: () => narrate(MID_BEATS[key] || [])
  });
}

async function onWin() {
  AudioSys.victory();
  AudioSys.stopMusic();
  await sleep(800);
  combat = null;
  if (gameState && !gameState.bossesDefeated.includes(currentEnemyKey)) {
    gameState.bossesDefeated.push(currentEnemyKey);
  }
  saveGame();
  const step = ZONE_AFTER[currentEnemyKey];
  if (step) {
    for (const beats of step.beats) await narrate(beats);
    startZone(step.next);
  } else {
    $("choice-speaker").textContent = L().choiceSpeaker;
    const key = await showChoice(CHOICE_TEXT, CHOICES);
    if (gameState) gameState.choicesMade.finale = key;
    const ending = ENDINGS[key];
    AudioSys.bellToll(165);
    $("retry-boss-btn").style.display = "none";
    showEnding(ending);
  }
}

async function onDefeat() {
  AudioSys.defeat();
  AudioSys.stopMusic();
  combat = null;
  await sleep(600);
  $("retry-boss-btn").style.display = "";
  showEnding(ENDINGS.defeat);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ═══════════════ PAUSE, AUDIO & LANGUAGE ═══════════════ */

function togglePause(forceState) {
  isPaused = typeof forceState === "boolean" ? forceState : !isPaused;
  $("pause-modal").classList.toggle("open", isPaused);
  if (combat) combat.setPaused(isPaused);
  AudioSys.menuClick();
}

function toggleMute() {
  AudioSys.ensure();
  AudioSys.setMuted(!AudioSys.isMuted());
  updateAudioLabels();
  if (gameState) gameState.muted = AudioSys.isMuted();
}

function updateAudioLabels() {
  const muted = AudioSys.isMuted();
  const txt = muted ? L().menuSpenti : L().menuSuoni;
  $("mute-btn").textContent = txt;
  $("pause-mute-btn").textContent = txt;
  $("hud-mute-btn").textContent = muted ? "🔇" : "🔊";
}

function toggleLanguage() {
  const next = getLang() === "it" ? "en" : "it";
  setLang(next);
  localStorage.setItem("echoes_lang", next);
  AudioSys.menuClick();
  updateUI();
  if (exploring) updateZoneHeader();
}

function returnToTitle() {
  togglePause(false);
  combat = null;
  setExploring(false);
  AudioSys.stopMusic();
  scene.setupTitleDiorama();
  if (SaveSys.hasAnySave()) $("continue-btn").style.display = "";
  showScreen("start-screen");
}

/* ═══════════════ JOYSTICK & BOOT ═══════════════ */

function initJoystick() {
  const base = $("joy-base"), knob = $("joy-knob");
  const R = 44;
  let active = false;
  const set = (dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchInput.x = dx / R;
    touchInput.z = -dy / R;
  };
  const reset = () => {
    active = false;
    knob.style.transform = "translate(0,0)";
    touchInput = { x: 0, z: 0 };
  };
  base.addEventListener("pointerdown", (e) => {
    active = true;
    base.setPointerCapture(e.pointerId);
    set(e.offsetX - R, e.offsetY - R);
  });
  base.addEventListener("pointermove", (e) => { if (active) set(e.offsetX - R, e.offsetY - R); });
  base.addEventListener("pointerup", reset);
  base.addEventListener("pointercancel", reset);
}

function updateUI() {
  const loc = L();
  $("play-btn").textContent = loc.playBtn;
  $("continue-btn").textContent = loc.continueBtn;
  $("lang-btn").textContent = loc.langBtn;
  $("pause-lang-btn").textContent = loc.langBtn;
  $("pause-title").textContent = loc.pauseTitle;
  $("resume-btn").textContent = loc.resumeBtn;
  $("pause-title-btn").textContent = loc.returnTitle;
  $("controls-hint").textContent = loc.controlsHint;
  $("retry-boss-btn").textContent = loc.retryBoss;
  $("restart-btn").textContent = loc.returnTitle;
  $("essence-lbl").textContent = loc.essenz;
  $("resonance-lbl").textContent = loc.resonance;
  $("parry-prompt").textContent = loc.parry;
  $("parry-btn").textContent = loc.parry;
  $("parry-hint").textContent = isTouch ? loc.parryTouchHint : loc.parryHint;
  document.querySelector(".title-kicker").textContent = loc.subtitle;
  document.querySelector(".title-sub").textContent = loc.desc;
  document.querySelector(".title-hint").textContent = loc.titleHint;
  updateAudioLabels();
}

function initGameState(overrides) {
  gameState = SaveSys.newGame(overrides);
  playStartTime = Date.now();
  Object.keys(flags).forEach((k) => delete flags[k]);
}

function saveGame() {
  if (!gameState) return;
  gameState.totalPlayTime += Date.now() - playStartTime;
  playStartTime = Date.now();
  gameState.zoneIndex = zoneIndex;
  gameState.flags = Object.assign({}, flags);
  SaveSys.autoSave(gameState);
}

async function startGame() {
  AudioSys.ensure();
  AudioSys.resume();
  AudioSys.menuClick();
  AudioSys.bellToll(220);
  initGameState({});
  showScreen("game-screen");
  scene.resize();
  await narrate(INTRO_BEATS);
  gameState.introSeen = true;
  saveGame();
  startZone(0);
}

async function continueGame() {
  AudioSys.ensure();
  AudioSys.resume();
  AudioSys.menuClick();
  const saved = SaveSys.loadAuto();
  if (!saved) { startGame(); return; }
  gameState = saved;
  playStartTime = Date.now();
  Object.keys(flags).forEach((k) => delete flags[k]);
  Object.assign(flags, gameState.flags || {});
  AudioSys.setMuted(!!gameState.muted);
  updateAudioLabels();
  showScreen("game-screen");
  scene.resize();
  startZone(gameState.zoneIndex || 0);
}

function boot() {
  showScreen("start-screen");
  if (SaveSys.hasAnySave()) $("continue-btn").style.display = "";

  const savedLang = localStorage.getItem("echoes_lang") || "it";
  setLang(savedLang);
  updateUI();

  $("play-btn").addEventListener("click", startGame);
  $("continue-btn").addEventListener("click", continueGame);
  $("narr-skip").addEventListener("click", skipNarration);
  $("restart-btn").addEventListener("click", returnToTitle);
  $("retry-boss-btn").addEventListener("click", () => {
    AudioSys.ensure();
    AudioSys.resume();
    AudioSys.menuClick();
    if (lastBossKey) beginBattle(lastBossKey);
    else startZone(zoneIndex);
  });
  $("parry-btn").addEventListener("click", () => { if (combat) combat.onPrimary(); });
  $("mute-btn").addEventListener("click", toggleMute);
  $("hud-mute-btn").addEventListener("click", toggleMute);
  $("pause-mute-btn").addEventListener("click", toggleMute);
  $("lang-btn").addEventListener("click", toggleLanguage);
  $("pause-lang-btn").addEventListener("click", toggleLanguage);
  $("hud-pause-btn").addEventListener("click", () => togglePause(true));
  $("resume-btn").addEventListener("click", () => togglePause(false));
  $("pause-title-btn").addEventListener("click", returnToTitle);
  $("interact-prompt").addEventListener("click", () => {
    if (exploring && nearestTarget) handleTrigger(nearestTarget.key);
  });

  initTouch();
  preventDoubleTapZoom();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("resize", () => scene && scene.resize());
  initJoystick();

  const container = $("three-container");
  scene = createScene(container);
  scene.setupTitleDiorama();

  const note = $("load-note");
  preloadAllModels((done, total) => {
    note.textContent = `${L().loadNote} ${Math.round((done / total) * 100)}%`;
  }).then(() => {
    note.style.display = "none";
  });

  scene.resize();
  scene.update(0);
  requestAnimationFrame(loop);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

boot();
