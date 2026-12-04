/*
 * EMICICLO · Controller Principale, Tab Navigation & Modali
 */
import {
  TOPICS,
  createInitialGameState,
  createPartySplit,
  totalSeats
} from "./engine/model.js";
import { getCoalitionSummary, setGroupRole, makeCoalitionDeal } from "./engine/coalition.js";
import { simulateChamberVote, applyVoteOutcome } from "./engine/vote-sim.js";
import { tryLiveCameraSync } from "./engine/live-sync.js";
import { createHemicycleRenderer } from "./ui/hemicycle.js";
import {
  renderAulaPanel,
  renderAlleanzePanel,
  renderDecretiPanel,
  renderDatiPanel
} from "./ui/panels.js";
import { setSoundEnabled, isSoundEnabled, sfxBell, sfxVoteOutcome } from "./audio.js";
import { loadPrefs, savePrefs } from "./storage.js";

const prefs = loadPrefs();
setSoundEnabled(prefs.soundEnabled !== false);

let gameState = createInitialGameState({ mode: "legislatura" });
let activeTab = "aula"; // "aula" | "alleanze" | "decreti" | "dati"
let selectedGroup = null;
let lastVote = null;
let syncStatus = "";
let pendingDealGroupId = null;
let animTimer = null;

const draft = {
  source: "real",
  selectedActId: gameState.acts[0]?.id || "",
  customTitle: "Decreto-Legge Sostegno Imprese e Famiglie",
  customType: "DL",
  customTopic: "economia",
  customDir: 60,
  amendmentIds: [],
  secretVote: false,
  confidenceVote: false
};

function $(id) { return document.getElementById(id); }

let hemicycle = null;

function updateTopBar() {
  const sum = getCoalitionSummary(gameState);
  $("hud-turn").textContent = gameState.mode === "legislatura"
    ? `ATTO ${Math.min(gameState.turn, gameState.maxTurns)}/${gameState.maxTurns}`
    : `TURNO ${gameState.turn}`;
  $("hud-maj").textContent = `${sum.govSeats}/201`;
  $("hud-maj").className = `hud-val ${sum.hasAbsoluteMajority ? "ok" : "warn"}`;
  $("hud-stab").textContent = `${gameState.stability}%`;
  $("hud-stab").className = `hud-val ${gameState.stability >= 45 ? "ok" : "bad"}`;
  $("btn-sound").textContent = isSoundEnabled() ? "🔊" : "🔇";
}

function renderActiveTab() {
  updateTopBar();
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-tab") === activeTab);
  });

  const panel = $("tab-content");
  if (activeTab === "aula") {
    renderAulaPanel(panel, gameState, lastVote, selectedGroup);
  } else if (activeTab === "alleanze") {
    renderAlleanzePanel(panel, gameState);
    wireAlleanzeEvents();
  } else if (activeTab === "decreti") {
    renderDecretiPanel(panel, gameState, draft);
    wireDecretiEvents();
  } else if (activeTab === "dati") {
    renderDatiPanel(panel, gameState, syncStatus);
    wireDatiEvents();
  }
}

function wireAlleanzeEvents() {
  const openBtn = $("btn-open-party-modal");
  if (openBtn) {
    openBtn.addEventListener("click", openPartyModal);
  }

  document.querySelectorAll(".role-switch").forEach((sw) => {
    const gid = sw.getAttribute("data-group");
    sw.querySelectorAll(".role-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const role = btn.getAttribute("data-role");
        const res = setGroupRole(gameState, gid, role, false);
        if (!res.ok && res.needsDeal) {
          pendingDealGroupId = gid;
          const g = gameState.groups.find((x) => x.id === gid);
          $("deal-text").textContent = res.reason;
          $("deal-group-name").textContent = g ? g.name : gid;
          $("deal-modal").classList.remove("hidden");
          return;
        }
        hemicycle.draw(gameState, lastVote, 1);
        renderActiveTab();
      });
    });
  });
}

function wireDecretiEvents() {
  document.querySelectorAll(".seg-btn").forEach((b) => {
    b.addEventListener("click", () => {
      draft.source = b.getAttribute("data-src") || "real";
      renderActiveTab();
    });
  });

  const actSel = $("act-select");
  if (actSel) {
    actSel.addEventListener("change", () => {
      draft.selectedActId = actSel.value;
      renderActiveTab();
    });
  }

  const titleIn = $("custom-act-title");
  if (titleIn) titleIn.addEventListener("input", () => { draft.customTitle = titleIn.value; });
  const typeIn = $("custom-act-type");
  if (typeIn) typeIn.addEventListener("change", () => { draft.customType = typeIn.value; });
  const topicIn = $("custom-act-topic");
  if (topicIn) topicIn.addEventListener("change", () => { draft.customTopic = topicIn.value; });
  const dirIn = $("custom-act-dir");
  if (dirIn) {
    dirIn.addEventListener("input", () => {
      draft.customDir = Number(dirIn.value);
      const lbl = dirIn.previousElementSibling;
      if (lbl) lbl.textContent = `Orientamento sulla materia (${draft.customDir > 0 ? "+" : ""}${draft.customDir})`;
    });
  }

  document.querySelectorAll(".chip-btn").forEach((chip) => {
    chip.addEventListener("click", () => {
      const id = chip.getAttribute("data-amend");
      if (draft.amendmentIds.includes(id)) {
        draft.amendmentIds = draft.amendmentIds.filter((x) => x !== id);
      } else if (draft.amendmentIds.length < 3) {
        draft.amendmentIds.push(id);
      }
      renderActiveTab();
    });
  });

  const chkSec = $("chk-secret");
  if (chkSec) chkSec.addEventListener("change", () => { draft.secretVote = chkSec.checked; renderActiveTab(); });
  const chkConf = $("chk-confidence");
  if (chkConf) chkConf.addEventListener("change", () => { draft.confidenceVote = chkConf.checked; renderActiveTab(); });

  const voteBtn = $("btn-call-vote");
  if (voteBtn) voteBtn.addEventListener("click", executeVote);
}

function wireDatiEvents() {
  const btn = $("btn-live-sync");
  if (btn) {
    btn.addEventListener("click", async () => {
      syncStatus = "Connessione a dati.camera.it/sparql...";
      renderActiveTab();
      const res = await tryLiveCameraSync(5000);
      syncStatus = res.ok
        ? `Aggiornamento riuscito: ${res.groupsCount} gruppi letti da dati.camera.it.`
        : `Endpoint SPARQL non raggiungibile (${res.reason}): attivo snapshot locale verificato.`;
      renderActiveTab();
    });
  }
}

function executeVote() {
  let act;
  if (draft.source === "real") {
    act = gameState.acts.find((a) => a.id === draft.selectedActId) || gameState.acts[0];
  } else {
    const weights = { economia: 0, lavoro: 0, ambiente: 0, istituzioni: 0, diritti: 0 };
    weights[draft.customTopic] = Number((draft.customDir / 100).toFixed(2));
    act = {
      id: `custom-${Date.now()}`,
      type: draft.customType,
      number: "A.C. NUOVO",
      title: draft.customTitle.trim() || "Decreto-Legge Straordinario",
      topic: draft.customTopic,
      topicWeights: weights
    };
  }

  sfxBell();
  lastVote = simulateChamberVote(gameState, act, {
    secretVote: draft.secretVote,
    confidenceVote: draft.confidenceVote,
    amendmentIds: draft.amendmentIds
  });
  applyVoteOutcome(gameState, lastVote);

  prefs.totalVotes++;
  if (gameState.passedCount > prefs.bestPassed) prefs.bestPassed = gameState.passedCount;
  savePrefs(prefs);

  activeTab = "aula";
  renderActiveTab();

  // Animate 400 seats lighting up in ~1.2s
  clearInterval(animTimer);
  let frac = 0.08;
  hemicycle.draw(gameState, lastVote, frac);
  animTimer = setInterval(() => {
    frac += 0.14;
    if (frac >= 1) {
      clearInterval(animTimer);
      hemicycle.draw(gameState, lastVote, 1);
      sfxVoteOutcome(lastVote.passed);
      checkEndLegislature();
    } else {
      hemicycle.draw(gameState, lastVote, frac);
    }
  }, 85);
}

function checkEndLegislature() {
  if (gameState.mode !== "legislatura") return;
  if (gameState.govFallen || gameState.turn > gameState.maxTurns) {
    const won = !gameState.govFallen && gameState.passedCount >= 7;
    $("end-title").textContent = gameState.govFallen
      ? "CRISI DI GOVERNO!"
      : (won ? "LEGISLATURA COMPLETATA! 🏛️" : "FINE LEGISLATURA");
    $("end-sub").textContent = gameState.govFallen
      ? `Il Governo è caduto al turno ${gameState.turn - 1}. Provvedimenti approvati: ${gameState.passedCount}.`
      : `Hai approvato ${gameState.passedCount} provvedimenti su ${gameState.maxTurns} (obiettivo: 7).`;
    $("end-modal").classList.remove("hidden");
  }
}

function openPartyModal() {
  const sel = $("party-source");
  sel.innerHTML = gameState.groups
    .slice()
    .sort((a, b) => b.seats - a.seats)
    .filter((g) => g.seats > 3)
    .map((g) => `<option value="${g.id}">${g.abbr} (${g.seats} seggi)</option>`)
    .join("");
  $("party-modal").classList.remove("hidden");
}

function initModalsAndNav() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.getAttribute("data-tab") || "aula";
      renderActiveTab();
    });
  });

  $("btn-sound").addEventListener("click", () => {
    const next = !isSoundEnabled();
    setSoundEnabled(next);
    prefs.soundEnabled = next;
    savePrefs(prefs);
    updateTopBar();
  });

  $("btn-menu").addEventListener("click", () => {
    $("menu-modal").classList.remove("hidden");
  });

  document.querySelectorAll(".mode-card").forEach((card) => {
    card.addEventListener("click", () => {
      const mode = card.getAttribute("data-mode") || "legislatura";
      document.querySelectorAll(".mode-card").forEach((c) => c.classList.toggle("active", c === card));
      $("btn-start").setAttribute("data-mode", mode);
    });
  });

  const TUTORIAL_KEY = "emiciclo_tutorial_done_v1";
  const TUTORIAL = [
    {
      title: "Your first legislature",
      text: "You have ten acts. Approve at least seven and keep the government's confidence. Every vote changes the chamber: watch the majority and stability bars at the top."
    },
    {
      title: "Build a majority",
      text: "The government needs 201 of 400 seats. Open the Alleanze tab to change a group's role, negotiate deals, or found your own party. The hemicycle is the scoreboard."
    },
    {
      title: "Bring an act to the vote",
      text: "In Decreti, pick a real act or write your own, add up to three amendments, then call the vote. A confidence vote can save a bill — or bring the government down."
    }
  ];
  let tutorialIndex = 0;
  let pendingMode = "legislatura";

  function renderTutorial() {
    const step = TUTORIAL[tutorialIndex];
    $("tut-title").textContent = step.title;
    $("tut-text").textContent = step.text;
    $("tut-step").textContent = `${tutorialIndex + 1} / ${TUTORIAL.length}`;
    $("tut-dots").innerHTML = TUTORIAL.map((_, i) => `<i class="${i === tutorialIndex ? "f" : ""}"></i>`).join("");
    $("btn-tut-next").textContent = tutorialIndex === TUTORIAL.length - 1 ? "Start playing →" : "Next →";
  }

  function openTutorial(mode) {
    pendingMode = mode;
    tutorialIndex = 0;
    renderTutorial();
    $("menu-modal").classList.add("hidden");
    $("tutorial-modal").classList.remove("hidden");
  }

  function finishTutorial() {
    try { localStorage.setItem(TUTORIAL_KEY, "1"); } catch (e) { /* private mode */ }
    $("tutorial-modal").classList.add("hidden");
    startGame(pendingMode);
  }

  function startGame(mode) {
    gameState = createInitialGameState({ mode });
    lastVote = null;
    selectedGroup = null;
    activeTab = "aula";
    $("menu-modal").classList.add("hidden");
    hemicycle.draw(gameState, null, 1);
    renderActiveTab();
  }

  $("btn-tut-next").addEventListener("click", () => {
    if (tutorialIndex >= TUTORIAL.length - 1) return finishTutorial();
    tutorialIndex++;
    renderTutorial();
  });
  $("btn-tut-skip").addEventListener("click", finishTutorial);

  $("btn-start").addEventListener("click", () => {
    const mode = $("btn-start").getAttribute("data-mode") || "legislatura";
    let seen = false;
    try { seen = localStorage.getItem(TUTORIAL_KEY) === "1"; } catch (e) { /* private mode */ }
    if (seen) startGame(mode);
    else openTutorial(mode);
  });

  $("btn-cancel-party").addEventListener("click", () => $("party-modal").classList.add("hidden"));
  $("btn-create-party").addEventListener("click", () => {
    try {
      const newG = createPartySplit(gameState, {
        name: $("party-name").value,
        abbr: $("party-abbr").value,
        color: $("party-color").value,
        seats: Number($("party-seats").value),
        sourceGroupIds: [$("party-source").value],
        role: $("party-role").value,
        topicVector: {
          economia: Number($("ax-economia").value),
          lavoro: Number($("ax-lavoro").value),
          ambiente: Number($("ax-ambiente").value),
          istituzioni: Number($("ax-istituzioni").value),
          diritti: Number($("ax-diritti").value)
        }
      });
      selectedGroup = newG;
      $("party-modal").classList.add("hidden");
      hemicycle.draw(gameState, lastVote, 1);
      renderActiveTab();
    } catch (err) {
      alert(err.message);
    }
  });

  $("btn-cancel-deal").addEventListener("click", () => {
    pendingDealGroupId = null;
    $("deal-modal").classList.add("hidden");
  });
  $("btn-accept-deal").addEventListener("click", () => {
    if (pendingDealGroupId) {
      makeCoalitionDeal(gameState, pendingDealGroupId, $("deal-topic").value);
      pendingDealGroupId = null;
    }
    $("deal-modal").classList.add("hidden");
    hemicycle.draw(gameState, lastVote, 1);
    renderActiveTab();
  });

  $("btn-restart").addEventListener("click", () => {
    $("end-modal").classList.add("hidden");
    $("menu-modal").classList.remove("hidden");
  });
}

function boot() {
  hemicycle = createHemicycleRenderer($("hemicycle-canvas"), (group) => {
    selectedGroup = group;
    hemicycle.draw(gameState, lastVote, 1);
    if (activeTab === "aula") renderActiveTab();
  });

  initModalsAndNav();
  hemicycle.draw(gameState, null, 1);
  renderActiveTab();

  window.addEventListener("resize", () => {
    if (hemicycle) hemicycle.draw(gameState, lastVote, 1);
  });

  // Verify invariant in console
  if (totalSeats(gameState.groups) !== 400) {
    console.warn("Seat count mismatch:", totalSeats(gameState.groups));
  }
}

boot();
