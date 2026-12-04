(() => {
  "use strict";

  const STORAGE_KEYS = {
    lang: "campo_fiorito_lang",
    sound: "campo_fiorito_sound",
    tutorialSeen: "campo_fiorito_tutorial_v1"
  };

  const SIZES = {
    small: { rows: 8, cols: 8, brambles: 10, it: "Piccolo 8×8", en: "Small 8×8" },
    medium: { rows: 10, cols: 10, brambles: 16, it: "Medio 10×10", en: "Medium 10×10" },
    large: { rows: 12, cols: 12, brambles: 24, it: "Grande 12×12", en: "Large 12×12" }
  };

  const I18N = {
    it: {
      title: "Campo Fiorito",
      subtitle: "Erbario & Prato Cozy",
      modeClassic: "Prato Classico",
      modeGarden: "Giardino Fiorito",
      brambles: "Rovi",
      blooms: "Fiori",
      combo: "Rugiada",
      time: "Tempo",
      restart: "Nuovo",
      toolFlag: "Segna Rovo",
      toolWater: "Annaffiatoio",
      toolLadybug: "Coccinella",
      herbarium: "Erbario del Prato",
      playAgain: "Gioca ancora",
      tutTitle: "Benvenuto in Campo Fiorito",
      tutStart: "Inizia a coltivare",
      hintDefaultClassic: "Tocca l'erba per far sbocciare i fiori. Tasto destro o 🚩 per segnare i rovi.",
      hintDefaultGarden: "Coltiva il giardino! Concatena fioriture per la Rugiada o usa 🚿 e 🐞.",
      hintFlagOn: "Modalità Segna Rovo attiva: tocca una zolla per piantare un paletto.",
      hintWaterOn: "Annaffiatoio pronto: scegli una casella per far sbocciare in sicurezza un'area 3×3.",
      hintBonusWater: "💧 Rugiada generosa! +1 carica Annaffiatoio.",
      hintBonusLadybug: "🐞 La coccinella è tornata! +1 carica Coccinella.",
      hintLadybugUsed: "🐞 La coccinella ha trovato una zolla sicura!",
      winTitle: "Prato in pieno fiore!",
      winClassicDesc: (t) => `Hai svelato tutto il prato in ${t}.`,
      winGardenDesc: (t, score) => `Giardino completato in ${t} con ${score} gocce di rugiada!`,
      lossTitle: "Oh no, un rovo spinoso!",
      lossDesc: "Un'ape dormiente tra i rovi si è svegliata. Riprova con un nuovo prato!",
      flowers: {
        daisy: "Margherita",
        tulip: "Tulipano",
        lavender: "Lavanda",
        poppy: "Papavero",
        sunflower: "Girasole",
        forgetmenot: "Nontiscordardimé"
      },
      tutSteps: [
        ["🌼", "Tocca una zolla d'erba per far sbocciare i fiori. I numeri indicano quanti rovi si nascondono nelle 8 caselle vicine."],
        ["🚩", "Usa il tasto destro (o il pulsante Segna Rovo / pressione lunga su touch) per segnalare i rovi nascosti."],
        ["🚿", "In Giardino Fiorito, l'Annaffiatoio fa fiorire un'area 3×3 in totale sicurezza e segna eventuali rovi."],
        ["🐞", "La Coccinella trova una casella sicura per te, mentre le fioriture consecutive aumentano il moltiplicatore Rugiada!"]
      ]
    },
    en: {
      title: "Campo Fiorito",
      subtitle: "Cozy Botanical Meadow",
      modeClassic: "Classic Meadow",
      modeGarden: "Elaborated Garden",
      brambles: "Brambles",
      blooms: "Blooms",
      combo: "Dewdrop",
      time: "Time",
      restart: "New",
      toolFlag: "Flag Bramble",
      toolWater: "Watering Can",
      toolLadybug: "Ladybug Hint",
      herbarium: "Meadow Herbarium",
      playAgain: "Play again",
      tutTitle: "Welcome to Campo Fiorito",
      tutStart: "Start gardening",
      hintDefaultClassic: "Tap grass to bloom wildflowers. Right-click or use 🚩 to mark hidden brambles.",
      hintDefaultGarden: "Tend your garden! Chain safe blooms for Dewdrops or use 🚿 & 🐞.",
      hintFlagOn: "Flag mode active: tap any covered tile to place or remove a wooden stake.",
      hintWaterOn: "Watering Can ready: tap any tile to safely bloom a 3×3 patch.",
      hintBonusWater: "💧 Generous dew! +1 Watering Can charge.",
      hintBonusLadybug: "🐞 A ladybug arrived! +1 Ladybug Hint.",
      hintLadybugUsed: "🐞 The ladybug fluttered to a safe tile!",
      winTitle: "Meadow in full bloom!",
      winClassicDesc: (t) => `You uncovered the whole meadow in ${t}.`,
      winGardenDesc: (t, score) => `Garden completed in ${t} with ${score} dewdrop points!`,
      lossTitle: "Tangled in thorny brambles!",
      lossDesc: "A sleeping bee in the brambles woke up. Plant a fresh meadow!",
      flowers: {
        daisy: "Daisy",
        tulip: "Tulip",
        lavender: "Lavender",
        poppy: "Poppy",
        sunflower: "Sunflower",
        forgetmenot: "Forget-Me-Not"
      },
      tutSteps: [
        ["🌼", "Tap grass tiles to bloom wildflowers. Numbers show how many thorny brambles hide in the 8 surrounding tiles."],
        ["🚩", "Right-click (or toggle Flag / long-press on touch) to mark hidden brambles with a garden stake."],
        ["🚿", "In Elaborated Garden, the Watering Can safely blooms a 3×3 area and marks any brambles inside."],
        ["🐞", "Ladybug Hint reveals a guaranteed safe tile, while consecutive safe blooms build your Dewdrop multiplier!"]
      ]
    }
  };

  /* ===== Hand-Crafted Botanical SVG Illustrations ===== */
  const FLOWER_TYPES = ["daisy", "tulip", "lavender", "poppy", "sunflower", "forgetmenot"];

  const SVGS = {
    grassTuft: `
      <svg class="grass-tuft" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M14 31 C13 23, 10 17, 7 13 M20 32 C20 22, 20 14, 21 9 M26 31 C28 24, 31 19, 34 15"
              stroke="#3f5d32" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      </svg>`,
    flagMarker: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M18 40 L18 11" stroke="#5a3d28" stroke-width="3.6" stroke-linecap="round"/>
        <ellipse cx="18" cy="40" rx="8" ry="2.6" fill="#4f6d3d" opacity="0.45"/>
        <path d="M19 12 L38 18.5 L19 25 Z" fill="#d95d4c" stroke="#8a2e22" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="25" cy="18.5" r="2.2" fill="#fff3df"/>
      </svg>`,
    brambleBee: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M10 35 C12 20, 22 12, 36 14 M13 15 C24 14, 34 24, 37 36 M8 25 C19 29, 30 27, 40 21"
              stroke="#5c3e32" stroke-width="2.8" stroke-linecap="round" fill="none"/>
        <path d="M16 18 L13 14 M28 15 L31 11 M33 27 L38 28 M16 32 L12 36"
              stroke="#5c3e32" stroke-width="2" stroke-linecap="round"/>
        <g transform="translate(24 25) rotate(-12)">
          <ellipse cx="-3" cy="-6" rx="4.5" ry="3" fill="#fffaf0" opacity="0.85" stroke="#8c7a6b" stroke-width="1"/>
          <ellipse cx="3" cy="-6" rx="4.5" ry="3" fill="#fffaf0" opacity="0.85" stroke="#8c7a6b" stroke-width="1"/>
          <ellipse cx="0" cy="0" rx="8.5" ry="6" fill="#f0b63a" stroke="#4a3423" stroke-width="1.6"/>
          <path d="M-2 -5.5 L-2 5.5 M2.5 -5.2 L2.5 5.2" stroke="#4a3423" stroke-width="2.2"/>
          <circle cx="-5" cy="-1" r="1" fill="#4a3423"/>
        </g>
      </svg>`,
    cornerSprig: `
      <svg class="corner-sprig" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 19 C9 13, 14 9, 19 6" stroke="#5c8248" stroke-width="2" stroke-linecap="round" fill="none"/>
        <path d="M12 13 C11 8, 14 5, 18 5 C17 9, 15 12, 12 13 Z" fill="#7aa362"/>
      </svg>`,
    daisy: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 42 C24 34, 24 28, 24 22" stroke="#4e7a3f" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M24 35 C18 33, 15 30, 14 27 C18 28, 21 30, 24 33 Z" fill="#689854"/>
        <g transform="translate(24 19)">
          <g fill="#fffdf7" stroke="#d9ccb4" stroke-width="1">
            <ellipse cx="0" cy="-9" rx="3.2" ry="6.2" transform="rotate(0)"/>
            <ellipse cx="0" cy="-9" rx="3.2" ry="6.2" transform="rotate(45)"/>
            <ellipse cx="0" cy="-9" rx="3.2" ry="6.2" transform="rotate(90)"/>
            <ellipse cx="0" cy="-9" rx="3.2" ry="6.2" transform="rotate(135)"/>
            <ellipse cx="0" cy="-9" rx="3.2" ry="6.2" transform="rotate(180)"/>
            <ellipse cx="0" cy="-9" rx="3.2" ry="6.2" transform="rotate(225)"/>
            <ellipse cx="0" cy="-9" rx="3.2" ry="6.2" transform="rotate(270)"/>
            <ellipse cx="0" cy="-9" rx="3.2" ry="6.2" transform="rotate(315)"/>
          </g>
          <circle cx="0" cy="0" r="4.8" fill="#f3b437" stroke="#c8861d" stroke-width="1.2"/>
        </g>
      </svg>`,
    tulip: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 42 L24 23" stroke="#4e7a3f" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M24 38 C17 35, 14 29, 14 23 C18 26, 22 31, 24 36 Z" fill="#63934f"/>
        <path d="M24 38 C31 35, 34 29, 34 23 C30 26, 26 31, 24 36 Z" fill="#76a860"/>
        <path d="M16 14 C16 23, 19 27, 24 27 C29 27, 32 23, 32 14 C29 16, 27 12, 24 9 C21 12, 19 16, 16 14 Z"
              fill="#e46b68" stroke="#a63f3d" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M20 13 C22 18, 22 23, 24 26 C26 23, 26 18, 28 13" fill="none" stroke="#f7a89f" stroke-width="1.2" opacity="0.8"/>
      </svg>`,
    lavender: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 42 L24 14 M19 41 L16 21 M29 41 L32 21" stroke="#58804a" stroke-width="2.2" stroke-linecap="round"/>
        <g fill="#8c6bb1" stroke="#624685" stroke-width="0.9">
          <ellipse cx="24" cy="12" rx="3" ry="3.8"/>
          <ellipse cx="21" cy="17" rx="2.8" ry="3.4"/>
          <ellipse cx="27" cy="17" rx="2.8" ry="3.4"/>
          <ellipse cx="21.5" cy="23" rx="2.8" ry="3.2"/>
          <ellipse cx="26.5" cy="23" rx="2.8" ry="3.2"/>
          <ellipse cx="16" cy="20" rx="2.4" ry="3"/>
          <ellipse cx="17" cy="25" rx="2.4" ry="2.8"/>
          <ellipse cx="32" cy="20" rx="2.4" ry="3"/>
          <ellipse cx="31" cy="25" rx="2.4" ry="2.8"/>
        </g>
      </svg>`,
    poppy: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 42 C24 34, 23 28, 24 22" stroke="#4d773e" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M24 35 C29 33, 33 30, 34 26 C30 27, 26 30, 24 33 Z" fill="#689854"/>
        <g transform="translate(24 18)">
          <circle cx="-5.5" cy="-3" r="6.5" fill="#de523e" stroke="#9b3021" stroke-width="1.1"/>
          <circle cx="5.5" cy="-3" r="6.5" fill="#e65f4a" stroke="#9b3021" stroke-width="1.1"/>
          <circle cx="-4" cy="4.5" r="6.2" fill="#d94935" stroke="#9b3021" stroke-width="1.1"/>
          <circle cx="4" cy="4.5" r="6.2" fill="#e45944" stroke="#9b3021" stroke-width="1.1"/>
          <circle cx="0" cy="0.5" r="3.8" fill="#3a2924"/>
          <circle cx="0" cy="0.5" r="1.4" fill="#d8b96a"/>
        </g>
      </svg>`,
    sunflower: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 42 L24 24" stroke="#4d773e" stroke-width="3" stroke-linecap="round"/>
        <path d="M24 36 C18 34, 15 31, 14 28 C18 28, 22 30, 24 34 Z" fill="#689854"/>
        <g transform="translate(24 18)">
          <g fill="#f5be35" stroke="#c78817" stroke-width="0.9">
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(0)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(30)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(60)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(90)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(120)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(150)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(180)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(210)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(240)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(270)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(300)"/>
            <ellipse cx="0" cy="-9.5" rx="2.7" ry="5.4" transform="rotate(330)"/>
          </g>
          <circle cx="0" cy="0" r="6" fill="#684327" stroke="#462c18" stroke-width="1.2"/>
          <circle cx="-1.8" cy="-1.5" r="1" fill="#9c6c42"/>
          <circle cx="2" cy="1.2" r="1" fill="#9c6c42"/>
        </g>
      </svg>`,
    forgetmenot: `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 42 C24 34, 22 29, 18 22 M24 34 C28 29, 30 25, 31 20" stroke="#547f45" stroke-width="2.4" stroke-linecap="round" fill="none"/>
        <g transform="translate(17 18)">
          <circle cx="0" cy="-4.5" r="3.4" fill="#77b5e5"/>
          <circle cx="4.3" cy="-1.4" r="3.4" fill="#77b5e5"/>
          <circle cx="2.7" cy="3.6" r="3.4" fill="#77b5e5"/>
          <circle cx="-2.7" cy="3.6" r="3.4" fill="#77b5e5"/>
          <circle cx="-4.3" cy="-1.4" r="3.4" fill="#77b5e5"/>
          <circle cx="0" cy="0" r="2.2" fill="#f7cf46"/>
        </g>
        <g transform="translate(31 19) scale(0.85)">
          <circle cx="0" cy="-4.5" r="3.4" fill="#8bc2ec"/>
          <circle cx="4.3" cy="-1.4" r="3.4" fill="#8bc2ec"/>
          <circle cx="2.7" cy="3.6" r="3.4" fill="#8bc2ec"/>
          <circle cx="-2.7" cy="3.6" r="3.4" fill="#8bc2ec"/>
          <circle cx="-4.3" cy="-1.4" r="3.4" fill="#8bc2ec"/>
          <circle cx="0" cy="0" r="2.2" fill="#f7cf46"/>
        </g>
      </svg>`
  };

  /* ===== Gentle WebAudio Synthesizer ===== */
  class CozyAudio {
    constructor() {
      this.ctx = null;
      this.enabled = localStorage.getItem(STORAGE_KEYS.sound) !== "false";
      this.scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    }

    ensureContext() {
      if (!this.enabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    }

    playTone(freq, duration = 0.16, type = "sine", gainPeak = 0.08, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    bloom(streak = 0) {
      const idx = Math.min(this.scale.length - 1, Math.floor(streak / 2));
      this.playTone(this.scale[idx], 0.18, "triangle", 0.075);
    }

    flag(placed) {
      this.playTone(placed ? 440 : 349.23, 0.09, "sine", 0.06);
    }

    water() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, 0.22, "sine", 0.065, i * 0.055);
      });
    }

    ladybug() {
      this.playTone(783.99, 0.11, "triangle", 0.07, 0);
      this.playTone(987.77, 0.16, "triangle", 0.07, 0.08);
    }

    win() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.playTone(f, 0.34, "triangle", 0.08, i * 0.08);
      });
    }

    bramble() {
      this.playTone(220, 0.18, "sine", 0.08, 0);
      this.playTone(174.61, 0.28, "sine", 0.07, 0.09);
    }
  }

  /* ===== Game State ===== */
  const audio = new CozyAudio();
  const state = {
    lang: localStorage.getItem(STORAGE_KEYS.lang) ||
      (navigator.language && navigator.language.toLowerCase().startsWith("en") ? "en" : "it"),
    mode: "garden", // "classic" | "garden"
    sizeKey: "small",
    rows: 8,
    cols: 8,
    brambles: 10,
    grid: [],
    started: false,
    over: false,
    won: false,
    flagMode: false,
    waterMode: false,
    waterCharges: 2,
    ladybugCharges: 2,
    nextBonusAt: 150,
    bonusToggle: false,
    streak: 0,
    dewScore: 0,
    elapsedSeconds: 0,
    timerId: null,
    bannerNote: ""
  };

  /* ===== DOM Refs ===== */
  const els = {
    title: document.getElementById("app-title"),
    subtitle: document.getElementById("app-subtitle"),
    btnLang: document.getElementById("btn-lang"),
    btnSound: document.getElementById("btn-sound"),
    btnHelp: document.getElementById("btn-help"),
    modeClassic: document.getElementById("mode-classic"),
    modeGarden: document.getElementById("mode-garden"),
    sizeBtns: Array.from(document.querySelectorAll(".size-btn")),
    lblBrambles: document.getElementById("lbl-brambles"),
    lblBlooms: document.getElementById("lbl-blooms"),
    lblCombo: document.getElementById("lbl-combo"),
    lblTime: document.getElementById("lbl-time"),
    lblRestart: document.getElementById("lbl-restart"),
    statBrambles: document.getElementById("stat-brambles"),
    statBlooms: document.getElementById("stat-blooms"),
    statCombo: document.getElementById("stat-combo"),
    statTime: document.getElementById("stat-time"),
    btnRestart: document.getElementById("btn-restart"),
    toolFlag: document.getElementById("tool-flag"),
    toolWater: document.getElementById("tool-water"),
    toolLadybug: document.getElementById("tool-ladybug"),
    lblToolFlag: document.getElementById("lbl-tool-flag"),
    lblToolWater: document.getElementById("lbl-tool-water"),
    lblToolLadybug: document.getElementById("lbl-tool-ladybug"),
    badgeWater: document.getElementById("badge-water"),
    badgeLadybug: document.getElementById("badge-ladybug"),
    statusBanner: document.getElementById("status-banner"),
    board: document.getElementById("meadow-board"),
    resultCard: document.getElementById("result-card"),
    resultEmoji: document.getElementById("result-emoji"),
    resultTitle: document.getElementById("result-title"),
    resultDesc: document.getElementById("result-desc"),
    btnPlayAgain: document.getElementById("btn-play-again"),
    lblHerbarium: document.getElementById("lbl-herbarium"),
    herbariumGrid: document.getElementById("herbarium-grid"),
    tutorialModal: document.getElementById("tutorial-modal"),
    tutTitle: document.getElementById("tut-title"),
    tutBody: document.getElementById("tut-body"),
    btnCloseTut: document.getElementById("btn-close-tut"),
    btnStartPlaying: document.getElementById("btn-start-playing"),
    gardenOnlyEls: Array.from(document.querySelectorAll(".garden-only"))
  };

  /* ===== Helpers ===== */
  function t() {
    return I18N[state.lang] || I18N.it;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function neighbors(r, c) {
    const out = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
          out.push(state.grid[nr][nc]);
        }
      }
    }
    return out;
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startTimer() {
    if (state.timerId) return;
    state.timerId = setInterval(() => {
      state.elapsedSeconds += 1;
      els.statTime.textContent = formatTime(state.elapsedSeconds);
    }, 1000);
  }

  /* ===== Board Setup ===== */
  function initGame() {
    stopTimer();
    const cfg = SIZES[state.sizeKey];
    state.rows = cfg.rows;
    state.cols = cfg.cols;
    state.brambles = cfg.brambles;
    state.started = false;
    state.over = false;
    state.won = false;
    state.flagMode = false;
    state.waterMode = false;
    state.waterCharges = 2;
    state.ladybugCharges = 2;
    state.nextBonusAt = 150;
    state.bonusToggle = false;
    state.streak = 0;
    state.dewScore = 0;
    state.elapsedSeconds = 0;
    state.bannerNote = "";

    state.grid = [];
    for (let r = 0; r < state.rows; r++) {
      const row = [];
      for (let c = 0; c < state.cols; c++) {
        const flowerIdx = (r * 7 + c * 11 + (r ^ c)) % FLOWER_TYPES.length;
        row.push({
          r,
          c,
          isBramble: false,
          revealed: false,
          flagged: false,
          brambleHit: false,
          brambleSafe: false,
          adjacent: 0,
          flower: FLOWER_TYPES[flowerIdx],
          spark: false
        });
      }
      state.grid.push(row);
    }

    els.resultCard.classList.add("hidden");
    renderBoard();
    updateUI();
  }

  function placeBrambles(safeR, safeC) {
    const forbidden = new Set([`${safeR},${safeC}`]);
    for (const n of neighbors(safeR, safeC)) {
      forbidden.add(`${n.r},${n.c}`);
    }

    const candidates = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (!forbidden.has(`${r},${c}`)) {
          candidates.push(state.grid[r][c]);
        }
      }
    }

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    for (let i = 0; i < state.brambles && i < candidates.length; i++) {
      candidates[i].isBramble = true;
    }

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const tile = state.grid[r][c];
        tile.adjacent = neighbors(r, c).filter((n) => n.isBramble).length;
      }
    }

    state.started = true;
    startTimer();
  }

  /* ===== Gameplay Actions ===== */
  function multiplier() {
    return Math.min(5, 1 + Math.floor(state.streak / 4));
  }

  function awardDew(count) {
    if (state.mode !== "garden" || count <= 0) return;
    for (let i = 0; i < count; i++) {
      state.streak += 1;
      state.dewScore += 10 * multiplier();
    }
    if (state.dewScore >= state.nextBonusAt) {
      state.nextBonusAt += 150;
      state.bonusToggle = !state.bonusToggle;
      if (state.bonusToggle) {
        state.waterCharges = Math.min(4, state.waterCharges + 1);
        state.bannerNote = t().hintBonusWater;
      } else {
        state.ladybugCharges = Math.min(4, state.ladybugCharges + 1);
        state.bannerNote = t().hintBonusLadybug;
      }
    }
  }

  function floodReveal(startTile) {
    const queue = [startTile];
    let newlyRevealed = 0;
    const seen = new Set([`${startTile.r},${startTile.c}`]);

    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.revealed || cur.flagged || cur.isBramble) continue;
      cur.revealed = true;
      newlyRevealed += 1;

      if (cur.adjacent === 0) {
        for (const nb of neighbors(cur.r, cur.c)) {
          const key = `${nb.r},${nb.c}`;
          if (!seen.has(key) && !nb.revealed && !nb.flagged && !nb.isBramble) {
            seen.add(key);
            queue.push(nb);
          }
        }
      }
    }

    if (newlyRevealed > 0) {
      awardDew(newlyRevealed);
      audio.bloom(state.streak);
    }
    return newlyRevealed;
  }

  function triggerLoss(hitTile) {
    state.over = true;
    state.won = false;
    state.streak = 0;
    hitTile.brambleHit = true;
    hitTile.revealed = true;
    stopTimer();

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.grid[r][c];
        if (cell.isBramble && !cell.flagged) {
          cell.revealed = true;
        }
      }
    }

    audio.bramble();
    renderBoard();
    updateUI();
    showResult(false);
  }

  function checkWin() {
    let safeRevealed = 0;
    const totalSafe = state.rows * state.cols - state.brambles;

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.grid[r][c];
        if (!cell.isBramble && cell.revealed) safeRevealed += 1;
      }
    }

    if (safeRevealed >= totalSafe) {
      state.over = true;
      state.won = true;
      stopTimer();
      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          const cell = state.grid[r][c];
          if (cell.isBramble) cell.flagged = true;
        }
      }
      audio.win();
      renderBoard();
      updateUI();
      showResult(true);
      return true;
    }
    return false;
  }

  function toggleFlag(tile) {
    if (state.over || tile.revealed) return;
    tile.flagged = !tile.flagged;
    audio.flag(tile.flagged);
    renderTile(tile);
    updateUI();
  }

  function useWateringCan(centerTile) {
    if (state.over || state.waterCharges <= 0) return;
    if (!state.started) placeBrambles(centerTile.r, centerTile.c);

    state.waterCharges -= 1;
    state.waterMode = false;
    state.bannerNote = "";

    const patch = [centerTile, ...neighbors(centerTile.r, centerTile.c)];
    let totalNew = 0;

    for (const cell of patch) {
      if (cell.isBramble) {
        if (!cell.flagged) {
          cell.flagged = true;
          cell.brambleSafe = true;
        }
      } else if (!cell.revealed) {
        cell.flagged = false;
        totalNew += floodReveal(cell);
      }
    }

    audio.water();
    renderBoard();
    updateUI();
    checkWin();
  }

  function useLadybugHint() {
    if (state.over || state.mode !== "garden" || state.ladybugCharges <= 0) return;

    if (!state.started) {
      const midR = Math.floor(state.rows / 2);
      const midC = Math.floor(state.cols / 2);
      placeBrambles(midR, midC);
    }

    const safeTiles = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.grid[r][c];
        if (!cell.isBramble && !cell.revealed && !cell.flagged) {
          safeTiles.push(cell);
        }
      }
    }
    if (safeTiles.length === 0) return;

    // Prefer a 0-neighbor clearing or a tile bordering already-revealed tiles
    const zeroTiles = safeTiles.filter((c) => c.adjacent === 0);
    const frontierTiles = safeTiles.filter((c) => neighbors(c.r, c.c).some((n) => n.revealed));
    const pool = zeroTiles.length ? zeroTiles : (frontierTiles.length ? frontierTiles : safeTiles);
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    state.ladybugCharges -= 1;
    state.waterMode = false;
    state.flagMode = false;
    chosen.spark = true;
    state.bannerNote = t().hintLadybugUsed;

    floodReveal(chosen);
    audio.ladybug();
    renderBoard();
    updateUI();
    checkWin();
  }

  function handlePrimaryTileClick(tile) {
    if (state.over) return;

    if (state.mode === "garden" && state.waterMode) {
      useWateringCan(tile);
      return;
    }

    if (state.flagMode) {
      toggleFlag(tile);
      return;
    }

    if (tile.flagged) return;

    if (!state.started) {
      placeBrambles(tile.r, tile.c);
    }

    if (tile.revealed) {
      // Chord-click: if adjacent flags match number, reveal remaining neighbors
      if (tile.adjacent > 0) {
        const nbs = neighbors(tile.r, tile.c);
        const flaggedCount = nbs.filter((n) => n.flagged).length;
        if (flaggedCount === tile.adjacent) {
          for (const nb of nbs) {
            if (!nb.revealed && !nb.flagged) {
              if (nb.isBramble) {
                triggerLoss(nb);
                return;
              }
              floodReveal(nb);
            }
          }
          renderBoard();
          updateUI();
          checkWin();
        }
      }
      return;
    }

    if (tile.isBramble) {
      triggerLoss(tile);
      return;
    }

    floodReveal(tile);
    renderBoard();
    updateUI();
    checkWin();
  }

  /* ===== Rendering ===== */
  function tileMarkup(tile) {
    if (tile.revealed) {
      if (tile.isBramble) {
        return SVGS.brambleBee;
      }
      if (tile.adjacent === 0) {
        return SVGS[tile.flower] || SVGS.daisy;
      }
      return `<span class="tile-num num-${tile.adjacent}">${tile.adjacent}</span>${SVGS.cornerSprig}`;
    }
    if (tile.flagged) {
      return SVGS.flagMarker;
    }
    return SVGS.grassTuft;
  }

  function tileClasses(tile) {
    const classes = ["tile"];
    const alt = (tile.r + tile.c) % 2 === 1;
    if (alt) classes.push("alt");

    if (tile.revealed) {
      classes.push("revealed");
      if (tile.brambleHit) classes.push("bramble-hit");
      else if (tile.adjacent > 0 && !tile.isBramble) classes.push("has-number");
    } else if (tile.flagged) {
      classes.push("flagged");
      if (tile.brambleSafe) classes.push("bramble-safe");
    } else {
      classes.push("covered");
    }

    if (tile.spark) classes.push("ladybug-spark");
    return classes.join(" ");
  }

  function renderTile(tile) {
    const btn = els.board.querySelector(`[data-r="${tile.r}"][data-c="${tile.c}"]`);
    if (!btn) return;
    btn.className = tileClasses(tile);
    btn.innerHTML = tileMarkup(tile);
  }

  function previewWaterArea(centerTile, active) {
    const targets = [centerTile, ...neighbors(centerTile.r, centerTile.c)];
    for (const tCell of targets) {
      const el = els.board.querySelector(`[data-r="${tCell.r}"][data-c="${tCell.c}"]`);
      if (el) el.classList.toggle("water-preview", active);
    }
  }

  function renderBoard() {
    els.board.style.setProperty("--cols", String(state.cols));
    els.board.innerHTML = "";
    const frag = document.createDocumentFragment();

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const tile = state.grid[r][c];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = tileClasses(tile);
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.setAttribute("role", "gridcell");
        btn.setAttribute("aria-label", `Row ${r + 1} Col ${c + 1}`);
        btn.innerHTML = tileMarkup(tile);

        let longPressTimer = null;
        let longPressFired = false;

        btn.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "touch" && !tile.revealed && !state.over) {
            longPressFired = false;
            longPressTimer = setTimeout(() => {
              longPressFired = true;
              toggleFlag(tile);
            }, 420);
          }
        });

        const clearLongPress = () => {
          if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
          }
        };

        btn.addEventListener("pointerup", clearLongPress);
        btn.addEventListener("pointercancel", clearLongPress);
        btn.addEventListener("pointerleave", () => {
          clearLongPress();
          if (state.waterMode) previewWaterArea(tile, false);
        });

        btn.addEventListener("pointerenter", () => {
          if (state.waterMode && !state.over) previewWaterArea(tile, true);
        });

        btn.addEventListener("click", () => {
          if (longPressFired) {
            longPressFired = false;
            return;
          }
          handlePrimaryTileClick(tile);
        });

        btn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          toggleFlag(tile);
        });

        frag.appendChild(btn);
      }
    }

    els.board.appendChild(frag);
  }

  function showResult(won) {
    const tr = t();
    const timeStr = formatTime(state.elapsedSeconds);
    els.resultCard.classList.remove("hidden");
    if (won) {
      els.resultEmoji.textContent = "💐";
      els.resultTitle.textContent = tr.winTitle;
      els.resultDesc.textContent =
        state.mode === "garden"
          ? tr.winGardenDesc(timeStr, state.dewScore)
          : tr.winClassicDesc(timeStr);
    } else {
      els.resultEmoji.textContent = "🐝";
      els.resultTitle.textContent = tr.lossTitle;
      els.resultDesc.textContent = tr.lossDesc;
    }
  }

  function renderHerbarium() {
    const tr = t();
    els.herbariumGrid.innerHTML = FLOWER_TYPES.map(
      (key) => `
        <div class="herb-item">
          ${SVGS[key]}
          <span>${tr.flowers[key]}</span>
        </div>`
    ).join("");
  }

  function renderTutorial() {
    const tr = t();
    els.tutTitle.textContent = tr.tutTitle;
    els.btnStartPlaying.textContent = tr.tutStart;
    els.tutBody.innerHTML = tr.tutSteps
      .map(
        ([ico, text]) => `
        <div class="tut-step">
          <span class="tut-ico" aria-hidden="true">${ico}</span>
          <span>${text}</span>
        </div>`
      )
      .join("");
  }

  function updateUI() {
    const tr = t();
    const isGarden = state.mode === "garden";

    document.documentElement.lang = state.lang;
    els.title.textContent = tr.title;
    els.subtitle.textContent = tr.subtitle;
    els.btnLang.textContent = state.lang.toUpperCase();
    els.btnSound.textContent = audio.enabled ? "🔊" : "🔇";
    els.btnSound.setAttribute("aria-pressed", String(audio.enabled));

    els.modeClassic.textContent = tr.modeClassic;
    els.modeGarden.textContent = tr.modeGarden;
    els.modeClassic.classList.toggle("active", !isGarden);
    els.modeGarden.classList.toggle("active", isGarden);

    els.sizeBtns.forEach((btn) => {
      const sk = btn.dataset.size;
      btn.textContent = SIZES[sk][state.lang];
      btn.classList.toggle("active", sk === state.sizeKey);
    });

    els.gardenOnlyEls.forEach((el) => el.classList.toggle("hidden", !isGarden));

    // Stats
    let flaggedCount = 0;
    let revealedSafe = 0;
    const totalSafe = state.rows * state.cols - state.brambles;
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.grid[r][c];
        if (cell.flagged) flaggedCount += 1;
        if (!cell.isBramble && cell.revealed) revealedSafe += 1;
      }
    }

    els.lblBrambles.textContent = tr.brambles;
    els.lblBlooms.textContent = tr.blooms;
    els.lblCombo.textContent = tr.combo;
    els.lblTime.textContent = tr.time;
    els.lblRestart.textContent = tr.restart;

    els.statBrambles.textContent = String(Math.max(0, state.brambles - flaggedCount));
    els.statBlooms.textContent = `${revealedSafe}/${totalSafe}`;
    els.statCombo.textContent = `${state.dewScore} · x${multiplier()}`;
    els.statTime.textContent = formatTime(state.elapsedSeconds);

    // Tools
    els.lblToolFlag.textContent = tr.toolFlag;
    els.lblToolWater.textContent = tr.toolWater;
    els.lblToolLadybug.textContent = tr.toolLadybug;

    els.toolFlag.setAttribute("aria-pressed", String(state.flagMode));
    els.toolWater.setAttribute("aria-pressed", String(state.waterMode));
    els.toolWater.classList.toggle("water-active", state.waterMode);

    els.badgeWater.textContent = String(state.waterCharges);
    els.badgeLadybug.textContent = String(state.ladybugCharges);
    els.toolWater.disabled = state.over || state.waterCharges <= 0;
    els.toolLadybug.disabled = state.over || state.ladybugCharges <= 0;

    // Status Banner
    if (state.bannerNote) {
      els.statusBanner.textContent = state.bannerNote;
    } else if (state.waterMode) {
      els.statusBanner.textContent = tr.hintWaterOn;
    } else if (state.flagMode) {
      els.statusBanner.textContent = tr.hintFlagOn;
    } else {
      els.statusBanner.textContent = isGarden ? tr.hintDefaultGarden : tr.hintDefaultClassic;
    }

    els.lblHerbarium.textContent = tr.herbarium;
    els.btnPlayAgain.textContent = tr.playAgain;

    renderHerbarium();
    renderTutorial();
  }

  /* ===== Event Wiring ===== */
  els.btnLang.addEventListener("click", () => {
    state.lang = state.lang === "it" ? "en" : "it";
    localStorage.setItem(STORAGE_KEYS.lang, state.lang);
    updateUI();
  });

  els.btnSound.addEventListener("click", () => {
    audio.enabled = !audio.enabled;
    localStorage.setItem(STORAGE_KEYS.sound, String(audio.enabled));
    if (audio.enabled) audio.flag(true);
    updateUI();
  });

  els.modeClassic.addEventListener("click", () => {
    if (state.mode === "classic") return;
    state.mode = "classic";
    initGame();
  });

  els.modeGarden.addEventListener("click", () => {
    if (state.mode === "garden") return;
    state.mode = "garden";
    initGame();
  });

  els.sizeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const sk = btn.dataset.size;
      if (sk && SIZES[sk] && state.sizeKey !== sk) {
        state.sizeKey = sk;
        initGame();
      }
    });
  });

  els.btnRestart.addEventListener("click", initGame);
  els.btnPlayAgain.addEventListener("click", initGame);

  els.toolFlag.addEventListener("click", () => {
    state.flagMode = !state.flagMode;
    if (state.flagMode) state.waterMode = false;
    state.bannerNote = "";
    updateUI();
  });

  els.toolWater.addEventListener("click", () => {
    if (state.waterCharges <= 0 || state.over) return;
    state.waterMode = !state.waterMode;
    if (state.waterMode) state.flagMode = false;
    state.bannerNote = "";
    updateUI();
  });

  els.toolLadybug.addEventListener("click", useLadybugHint);

  function openTutorial() {
    els.tutorialModal.classList.remove("hidden");
  }

  function closeTutorial() {
    els.tutorialModal.classList.add("hidden");
    localStorage.setItem(STORAGE_KEYS.tutorialSeen, "1");
  }

  els.btnHelp.addEventListener("click", openTutorial);
  els.btnCloseTut.addEventListener("click", closeTutorial);
  els.btnStartPlaying.addEventListener("click", closeTutorial);
  els.tutorialModal.addEventListener("click", (e) => {
    if (e.target === els.tutorialModal) closeTutorial();
  });

  /* ===== Boot & PWA Registration ===== */
  initGame();
  if (!localStorage.getItem(STORAGE_KEYS.tutorialSeen)) {
    openTutorial();
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();
