/*
 * SPLIT THE G · First-Person 3D Guinness Challenge Controller
 * -----------------------------------------------------------
 * Hold screen / button / Spacebar (or tilt iPhone with Gyro) to drink in first person.
 * Release / straighten the pint to watch it settle and see if you Split the G!
 */
import {
  PINT,
  createPintState,
  stepPintPhysics,
  fillToStoutY,
  evaluateSplit
} from "./physics.js";
import { initScene, renderScene } from "./scene.js";
import {
  setSoundEnabled,
  isSoundEnabled,
  sfxGulp,
  sfxGlassThud,
  sfxPourFizz,
  sfxSplitWin,
  sfxSplitMiss
} from "./audio.js";

const SAVE_KEY = "split-the-g-save-v1";

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const base = {
      pints: 0,
      splits: 0,
      streak: 0,
      bestStreak: 0,
      bestScore: 0,
      bestMm: null,
      soundEnabled: true
    };
    return raw ? { ...base, ...JSON.parse(raw) } : base;
  } catch {
    return { pints: 0, splits: 0, streak: 0, bestStreak: 0, bestScore: 0, bestMm: null, soundEnabled: true };
  }
}

function writeSave(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {}
}

const save = loadSave();
setSoundEnabled(save.soundEnabled !== false);

const state = {
  mode: "classic",       // "classic" (1 gulp) | "crawl" (3-pint pub crawl)
  phase: "menu",         // "menu" | "ready" | "drinking" | "settling" | "result"
  pint: createPintState(),
  showGuide: false,

  // Controls
  holdingDrink: false,
  gyroEnabled: false,
  gyroTilt01: 0,
  gulpTimer: 0,
  thudPlayed: false,

  // Crawl progression
  crawlRound: 1,
  crawlTotal: 3,
  crawlScores: [],

  lastResult: null
};

function $(id) { return document.getElementById(id); }

function updateStatsUI() {
  $("stat-best").textContent = save.bestMm !== null ? `${save.bestMm.toFixed(1)} mm` : "—";
  $("stat-score").textContent = `${save.bestScore}%`;
  $("stat-streak").textContent = String(save.streak);
  $("stat-pints").textContent = String(save.pints);
  $("hud-streak").textContent = `🔥 ${save.streak}`;
  $("btn-sound").textContent = isSoundEnabled() ? "🔊" : "🔇";
  $("btn-gyro").classList.toggle("active", state.gyroEnabled);
}

function pourFreshPint() {
  const swayAmp = state.mode === "crawl" ? (state.crawlRound - 1) * 0.032 : 0.008;
  const foamVar = state.mode === "crawl" ? PINT.defaultFoam + (Math.random() - 0.5) * 0.025 : PINT.defaultFoam;

  state.pint = createPintState({ foamThickness: foamVar, swayAmp });
  state.phase = "ready";
  state.holdingDrink = false;
  state.gulpTimer = 0;
  state.thudPlayed = false;
  state.lastResult = null;

  sfxPourFizz();

  $("result-card").classList.add("hidden");
  $("drink-dock").classList.remove("hidden");
  $("hud-round").textContent = state.mode === "crawl"
    ? `PINTA ${state.crawlRound}/${state.crawlTotal}`
    : "1 SORSO SECCO";
  $("drink-hint").innerHTML = state.gyroEnabled
    ? "<strong>INCLINA L'IPHONE</strong> per bere · Raddrizzalo per controllare la <strong>G</strong>!"
    : "Tieni premuto per <strong>INCLINARE E BERE</strong> · Rilascia per raddrizzare sulla <strong>G</strong>!";
  $("btn-drink-label").textContent = "TIENI PREMUTO PER BERE";
  $("btn-drink").classList.remove("drinking");
}

function startSession(mode) {
  state.mode = mode || state.mode;
  state.crawlRound = 1;
  state.crawlScores = [];
  $("menu-modal").classList.add("hidden");
  pourFreshPint();
}

function finalizePintResult() {
  state.phase = "result";
  const stoutY = fillToStoutY(state.pint.fill, state.pint.foamThickness);
  const res = evaluateSplit(stoutY, PINT.targetGY);
  state.lastResult = res;

  save.pints++;
  if (res.isSplit) {
    save.splits++;
    save.streak++;
    if (save.streak > save.bestStreak) save.bestStreak = save.streak;
    sfxSplitWin(res.tier === "legendary");
  } else {
    save.streak = 0;
    sfxSplitMiss();
  }
  if (res.score > save.bestScore) save.bestScore = res.score;
  if (save.bestMm === null || res.absMm < save.bestMm) save.bestMm = res.absMm;
  writeSave(save);
  updateStatsUI();

  if (state.mode === "crawl") {
    state.crawlScores.push(res.score);
  }

  // Populate compact result card positioned at the bottom so the 3D "G" stays in full view!
  const sign = res.diffMm > 0 ? "+" : "";
  const dirText = res.absMm <= 0.3 ? "ESATTO SULLA G!" : (res.diffMm > 0 ? "SOPRA LA G" : "SOTTO LA G");

  $("res-badge").textContent = res.title;
  $("res-badge").className = `res-badge tier-${res.tier}`;
  $("res-score").textContent = `${res.score}%`;
  $("res-mm").textContent = `${sign}${res.diffMm.toFixed(1)} mm · ${dirText}`;
  $("res-sub").textContent = res.subtitle;

  if (state.mode === "crawl" && state.crawlRound < state.crawlTotal) {
    $("btn-next-pint").textContent = `🍺 PROSSIMA PINTA (${state.crawlRound + 1}/${state.crawlTotal})`;
  } else if (state.mode === "crawl" && state.crawlRound >= state.crawlTotal) {
    const avg = Math.round(state.crawlScores.reduce((a, b) => a + b, 0) / state.crawlScores.length);
    $("res-sub").textContent = `Pub Crawl completato! Media 3 pinte: ${avg}% · ${res.subtitle}`;
    $("btn-next-pint").textContent = "🍺 NUOVO PUB CRAWL";
  } else {
    $("btn-next-pint").textContent = "🍺 UN'ALTRA PINTA!";
  }

  $("drink-dock").classList.add("hidden");
  $("result-card").classList.remove("hidden");
}

/* Main 60fps loop */
let lastTime = 0;
function loop(now) {
  const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0.016;
  lastTime = now;

  if (state.phase === "ready" || state.phase === "drinking") {
    const tiltInput = state.gyroEnabled
      ? Math.max(state.holdingDrink ? 0.92 : 0, state.gyroTilt01)
      : (state.holdingDrink ? 0.95 : 0);

    if (tiltInput > 0.12 && state.phase === "ready") {
      state.phase = "drinking";
      $("btn-drink").classList.add("drinking");
      $("btn-drink-label").textContent = "STAI BEVENDO... RILASCIA AL MOMENTO GIUSTO!";
    }

    const allowDrink = state.phase === "drinking" || tiltInput > 0.12;
    const step = stepPintPhysics(state.pint, dt, tiltInput, allowDrink);

    // Rhythmic gulping SFX while liquid flows into mouth
    if (step.isFlowing) {
      state.gulpTimer -= dt;
      if (state.gulpTimer <= 0) {
        sfxGulp(state.pint.fill);
        state.gulpTimer = 0.34;
      }
    }

    // Update subtle tilt angle meter
    const deg = Math.round((state.pint.tiltAngle * 180) / Math.PI);
    $("tilt-deg").textContent = `${deg}°`;
    $("tilt-bar-fill").style.width = `${Math.min(100, Math.round((state.pint.tiltAngle / PINT.maxTiltRad) * 100))}%`;

    // Once player has drunk and releases/straightens -> enter settling phase (One-Gulp Rule!)
    if (state.phase === "drinking" && state.pint.hasDrunk && tiltInput < 0.08) {
      state.phase = "settling";
      $("btn-drink").classList.remove("drinking");
      $("btn-drink-label").textContent = "RADDRIZZO LA PINTA...";
    }
    // Safety: if pint is completely emptied while holding
    if (state.phase === "drinking" && state.pint.fill <= 0.025) {
      state.phase = "settling";
      state.holdingDrink = false;
    }
  } else if (state.phase === "settling") {
    stepPintPhysics(state.pint, dt, 0, false);
    if (!state.thudPlayed && state.pint.lift < 0.08) {
      state.thudPlayed = true;
      sfxGlassThud();
    }
    const deg = Math.round((state.pint.tiltAngle * 180) / Math.PI);
    $("tilt-deg").textContent = `${deg}°`;
    $("tilt-bar-fill").style.width = `${Math.min(100, Math.round((state.pint.tiltAngle / PINT.maxTiltRad) * 100))}%`;

    if (state.pint.settledTimer >= 0.42) {
      finalizePintResult();
    }
  } else {
    // Menu or Result idle gentle settle
    stepPintPhysics(state.pint, dt, 0, false);
  }

  renderScene(state, dt);
  requestAnimationFrame(loop);
}

/* Optional iPhone Gyroscope Tilt Control */
async function toggleGyro() {
  if (state.gyroEnabled) {
    state.gyroEnabled = false;
    state.gyroTilt01 = 0;
    updateStatsUI();
    return;
  }
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      const perm = await DeviceOrientationEvent.requestPermission();
      if (perm !== "granted") return;
    }
    state.gyroEnabled = true;
    updateStatsUI();
    if (state.phase === "ready") {
      $("drink-hint").innerHTML = "<strong>INCLINA L'IPHONE</strong> verso di te per bere · Raddrizzalo sulla <strong>G</strong>!";
    }
  } catch {
    state.gyroEnabled = false;
  }
}

function handleOrientation(e) {
  if (!state.gyroEnabled || typeof e.beta !== "number") return;
  // Upright portrait iPhone has beta ~70..90 deg. Tilting top toward face increases beta past 90 (or decreases depending on hold).
  // Map tilt delta cleanly from neutral ~78° toward horizontal/tilted-back drinking motion:
  const tiltDelta = Math.max(0, 78 - e.beta);
  const backDelta = Math.max(0, e.beta - 96);
  const rawDeg = Math.max(tiltDelta, backDelta);
  state.gyroTilt01 = Math.max(0, Math.min(1, (rawDeg - 8) / 52));
}

function initControls() {
  const canvas = $("pint-canvas");
  const drinkBtn = $("btn-drink");

  const startHold = (e) => {
    if (state.phase !== "ready" && state.phase !== "drinking") return;
    if (e && e.cancelable) e.preventDefault();
    state.holdingDrink = true;
  };
  const endHold = () => {
    state.holdingDrink = false;
  };

  drinkBtn.addEventListener("pointerdown", startHold);
  canvas.addEventListener("pointerdown", startHold);
  window.addEventListener("pointerup", endHold);
  window.addEventListener("pointercancel", endHold);

  // Keyboard (Space = hold to drink, R = pour again)
  window.addEventListener("keydown", (e) => {
    if (!$("menu-modal").classList.contains("hidden")) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (state.phase === "ready" || state.phase === "drinking") state.holdingDrink = true;
      else if (state.phase === "result") $("btn-next-pint").click();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") state.holdingDrink = false;
  });

  window.addEventListener("deviceorientation", handleOrientation);

  // Mode cards in menu
  document.querySelectorAll(".mode-card").forEach((card) => {
    card.addEventListener("click", () => {
      state.mode = card.getAttribute("data-mode") || "classic";
      document.querySelectorAll(".mode-card").forEach((c) => c.classList.toggle("active", c === card));
    });
  });

  $("btn-start").addEventListener("click", () => startSession(state.mode));
  $("btn-next-pint").addEventListener("click", () => {
    if (state.mode === "crawl") {
      if (state.crawlRound < state.crawlTotal) {
        state.crawlRound++;
        pourFreshPint();
      } else {
        startSession("crawl");
      }
    } else {
      pourFreshPint();
    }
  });

  $("btn-sound").addEventListener("click", () => {
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    save.soundEnabled = next;
    writeSave(save);
    updateStatsUI();
  });

  $("btn-gyro").addEventListener("click", toggleGyro);

  $("btn-menu").addEventListener("click", () => {
    state.holdingDrink = false;
    updateStatsUI();
    $("menu-modal").classList.remove("hidden");
  });
}

function boot() {
  initScene($("pint-canvas"));
  initControls();
  updateStatsUI();
  requestAnimationFrame(loop);
}

boot();
