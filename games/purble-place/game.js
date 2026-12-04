(() => {
  "use strict";

  /* ==================== I18N ==================== */
  const I18N = {
    it: {
      "nav.town": "Città",
      "town.subtitle": "Benvenuti a Purble Town!",
      "town.badge": "Tributo Classico • Offline PWA",
      "town.welcome": "Scegli una casa a Purble Town",
      "town.desc": "Prepara torte perfette in pasticceria, indovina il Purble nascosto dietro la tenda o allena la memoria con le coppie magiche.",
      "town.stars": "Stelle Totali",
      "diff.beginner": "Facile",
      "diff.intermediate": "Medio",
      "diff.advanced": "Esperto",
      "action.play": "Gioca",
      "action.playAgain": "Gioca Ancora",
      "action.town": "Torna in Città",
      "hud.score": "Punti",
      "hud.streak": "Serie",
      "hud.order": "Ordine",
      "hud.mistakes": "Errori",
      "hud.round": "Turno",
      "hud.guesses": "Tentativi",
      "hud.time": "Tempo",
      "hud.moves": "Mosse",
      "hud.pairs": "Coppie",
      "cakes.title": "Comfy Cakes",
      "cakes.tag": "Fabbrica di Torte",
      "cakes.desc": "Segui la scheda ordine passo dopo passo: forma, impasto, glassa, decorazioni e guarnizione!",
      "cakes.orderCard": "Scheda Ordine",
      "cakes.ready": "Costruisci la torta seguendo l'ordine!",
      "cakes.reset": "🗑️ Rifai",
      "cakes.send": "🛎️ Invia Ordine!",
      "cakes.st.shape": "Forma",
      "cakes.st.batter": "Impasto",
      "cakes.st.icing": "Glassa",
      "cakes.st.topping": "Decorazione",
      "cakes.st.garnish": "Guarnizione",
      "cakes.opt.circle": "Cerchio",
      "cakes.opt.square": "Quadrato",
      "cakes.opt.heart": "Cuore",
      "cakes.opt.vanilla": "Vaniglia",
      "cakes.opt.chocolate": "Cioccolato",
      "cakes.opt.strawberry": "Fragola",
      "cakes.opt.cream": "Panna",
      "cakes.opt.pink": "Rosa",
      "cakes.opt.choco": "Cioccolato",
      "cakes.opt.stars": "Stelline",
      "cakes.opt.berries": "Frutti",
      "cakes.opt.sprinkles": "Codette",
      "cakes.opt.cherry": "Ciliegia",
      "cakes.opt.candle": "Candela",
      "cakes.opt.flower": "Fiorellino",
      "cakes.perfect": "Perfetto! Torta consegnata!",
      "cakes.incomplete": "Completa tutti i 5 passaggi prima di inviare!",
      "cakes.wrong": "Ops! Controlla: {fields}",
      "cakes.timeout": "Tempo scaduto per questo ordine!",
      "cakes.shiftDone": "Turno Completato! Ottimo lavoro in pasticceria!",
      "cakes.shiftOver": "Troppi errori! La pasticceria chiude per oggi.",
      "shop.title": "Purble Shop",
      "shop.tag": "Indovina la Faccia",
      "shop.desc": "Scegli cappello, occhi, naso e bocca. Ascolta i suoni positivi e segui gli indizi per svelare il Purble!",
      "shop.warmth": "Sintonia",
      "shop.mystery": "Purble Nascosto",
      "shop.yourGuess": "La Tua Scelta",
      "shop.check": "✨ Controlla",
      "shop.prompt": "Scegli cappello, occhi, naso e bocca poi premi Controlla!",
      "shop.history": "Tentativi Precedenti",
      "shop.cat.hat": "Cappello",
      "shop.cat.eyes": "Occhi",
      "shop.cat.nose": "Naso",
      "shop.cat.mouth": "Bocca",
      "shop.clue.exact": "Esatto",
      "shop.clue.warm": "Vicino",
      "shop.clue.miss": "No",
      "shop.fb.win": "Evviva! Hai scoperto il Purble nascosto!",
      "shop.fb.hot": "Suono positivo! Ti stai avvicinando molto!",
      "shop.fb.warm": "Caldo! Qualche tratto è giusto o vicino!",
      "shop.fb.cold": "Freddo... prova a cambiare stile!",
      "shop.fb.lose": "Tentativi esauriti! Ecco chi era dietro la tenda.",
      "pairs.title": "Purble Pairs",
      "pairs.tag": "Coppie",
      "pairs.desc": "Trova tutte le coppie prima che scada il tempo! Usa gli orologi (+tempo) e le tessere Sbirciata.",
      "pairs.prompt": "Trova tutte le coppie! Orologi = +12s, Occhio = sbirciata magica.",
      "pairs.clockBonus": "⏰ +12 secondi bonus!",
      "pairs.peekBonus": "👁️ Sbirciata magica! Tutte le carte svelate!",
      "pairs.win": "Fantastico! Hai trovato tutte le coppie!",
      "pairs.lose": "Tempo scaduto! Riprova per battere il record.",
      "best": "Record",
      "tut.town.title": "Benvenuto a Purble Place",
      "tut.town.body": "<p>Esplora le 3 case di <strong>Purble Town</strong>:</p><ul><li><strong>Comfy Cakes:</strong> prepara le torte seguendo la scheda ordine.</li><li><strong>Purble Shop:</strong> scopri la faccia nascosta dietro la tenda ascoltando i suoni e gli indizi.</li><li><strong>Purble Pairs:</strong> trova tutte le coppie prima dello scadere del tempo.</li></ul><p>Usa il selettore in alto per cambiare difficoltà (Facile, Medio, Esperto) e lingua (IT/EN).</p>",
      "tut.cakes.title": "Come giocare a Comfy Cakes",
      "tut.cakes.body": "<p>Guarda la <strong>Scheda Ordine</strong> a sinistra (o in alto su mobile) e riproduci la torta esatta usando le 5 stazioni:</p><ol><li><strong>Forma</strong> della teglia</li><li><strong>Impasto</strong> della base</li><li><strong>Glassa</strong> superiore</li><li><strong>Decorazione</strong></li><li><strong>Guarnizione</strong> finale</li></ol><p>Premi <strong>Invia Ordine!</strong> quando la tua torta è identica. Hai massimo <strong>3 errori</strong> per turno!</p>",
      "tut.shop.title": "Come giocare a Purble Shop",
      "tut.shop.body": "<p>Un Purble segreto è nascosto dietro la tenda viola.</p><ul><li>Scegli <strong>Cappello, Occhi, Naso e Bocca</strong> e premi <strong>Controlla</strong>.</li><li>🟢 <strong>Esatto:</strong> tratto e posizione perfetti!</li><li>🟡 <strong>Vicino:</strong> stile/colore simile al tratto giusto.</li><li>🔴 <strong>No:</strong> tratto diverso.</li></ul><p>Ascolta i <strong>campanelli positivi</strong> quando ti avvicini alla faccia giusta!</p>",
      "tut.pairs.title": "Come giocare a Purble Pairs",
      "tut.pairs.body": "<p>Gira due carte alla volta per trovare le coppie uguali prima che scada il tempo.</p><ul><li><strong>⏰ Orologio:</strong> abbinando la coppia ottieni <strong>+12 secondi</strong>!</li><li><strong>👁️ Sbirciata:</strong> abbinando la coppia sveli tutte le carte per un attimo!</li></ul>"
    },
    en: {
      "nav.town": "Town",
      "town.subtitle": "Welcome to Purble Town!",
      "town.badge": "Classic Tribute • Offline PWA",
      "town.welcome": "Pick a house in Purble Town",
      "town.desc": "Bake matching cakes in the bakery, deduce the hidden Purble behind the curtain, or train your memory with magic pairs.",
      "town.stars": "Total Stars",
      "diff.beginner": "Beginner",
      "diff.intermediate": "Intermediate",
      "diff.advanced": "Advanced",
      "action.play": "Play",
      "action.playAgain": "Play Again",
      "action.town": "Back to Town",
      "hud.score": "Score",
      "hud.streak": "Streak",
      "hud.order": "Order",
      "hud.mistakes": "Mistakes",
      "hud.round": "Round",
      "hud.guesses": "Guesses",
      "hud.time": "Time",
      "hud.moves": "Moves",
      "hud.pairs": "Pairs",
      "cakes.title": "Comfy Cakes",
      "cakes.tag": "Cake Bakery",
      "cakes.desc": "Follow the order card step by step: pan shape, batter, icing, topping, and garnish!",
      "cakes.orderCard": "Order Card",
      "cakes.ready": "Build the cake to match the order card!",
      "cakes.reset": "🗑️ Reset",
      "cakes.send": "🛎️ Send Order!",
      "cakes.st.shape": "Pan Shape",
      "cakes.st.batter": "Batter",
      "cakes.st.icing": "Icing",
      "cakes.st.topping": "Topping",
      "cakes.st.garnish": "Garnish",
      "cakes.opt.circle": "Circle",
      "cakes.opt.square": "Square",
      "cakes.opt.heart": "Heart",
      "cakes.opt.vanilla": "Vanilla",
      "cakes.opt.chocolate": "Chocolate",
      "cakes.opt.strawberry": "Strawberry",
      "cakes.opt.cream": "Cream",
      "cakes.opt.pink": "Pink",
      "cakes.opt.choco": "Choco",
      "cakes.opt.stars": "Stars",
      "cakes.opt.berries": "Berries",
      "cakes.opt.sprinkles": "Sprinkles",
      "cakes.opt.cherry": "Cherry",
      "cakes.opt.candle": "Candle",
      "cakes.opt.flower": "Flower",
      "cakes.perfect": "Perfect! Order served!",
      "cakes.incomplete": "Complete all 5 steps before sending!",
      "cakes.wrong": "Oops! Check: {fields}",
      "cakes.timeout": "Time's up for this order!",
      "cakes.shiftDone": "Shift Complete! Great baking!",
      "cakes.shiftOver": "Too many mistakes! The bakery is closing.",
      "shop.title": "Purble Shop",
      "shop.tag": "Guess the Face",
      "shop.desc": "Pick hat, eyes, nose, and mouth. Listen for positive chimes and follow clues to reveal the hidden Purble!",
      "shop.warmth": "Closeness",
      "shop.mystery": "Hidden Purble",
      "shop.yourGuess": "Your Choice",
      "shop.check": "✨ Check",
      "shop.prompt": "Pick hat, eyes, nose, and mouth then click Check!",
      "shop.history": "Previous Guesses",
      "shop.cat.hat": "Hat / Hair",
      "shop.cat.eyes": "Eyes",
      "shop.cat.nose": "Nose",
      "shop.cat.mouth": "Mouth",
      "shop.clue.exact": "Exact",
      "shop.clue.warm": "Close",
      "shop.clue.miss": "Miss",
      "shop.fb.win": "Hooray! You found the hidden Purble!",
      "shop.fb.hot": "Positive chime! You're getting very close!",
      "shop.fb.warm": "Getting warm! Some features match or are close!",
      "shop.fb.cold": "Cold... try a different style!",
      "shop.fb.lose": "Out of guesses! Here is who was behind the curtain.",
      "pairs.title": "Purble Pairs",
      "pairs.tag": "Memory Pairs",
      "pairs.desc": "Match all pairs before time runs out! Use Clock (+time) and Sneak Peek bonus tiles.",
      "pairs.prompt": "Match all pairs! Clock = +12s, Eye = Sneak Peek!",
      "pairs.clockBonus": "⏰ +12 bonus seconds!",
      "pairs.peekBonus": "👁️ Sneak Peek! All cards briefly revealed!",
      "pairs.win": "Awesome! You matched every pair!",
      "pairs.lose": "Time's up! Try again to beat your best score.",
      "best": "Best",
      "tut.town.title": "Welcome to Purble Place",
      "tut.town.body": "<p>Explore the 3 houses of <strong>Purble Town</strong>:</p><ul><li><strong>Comfy Cakes:</strong> bake cakes matching the order card.</li><li><strong>Purble Shop:</strong> deduce the hidden face behind the curtain using clues and chimes.</li><li><strong>Purble Pairs:</strong> match all pairs before time runs out.</li></ul><p>Use the top bar to switch difficulty (Beginner, Intermediate, Advanced) and language (IT/EN).</p>",
      "tut.cakes.title": "How to play Comfy Cakes",
      "tut.cakes.body": "<p>Look at the <strong>Order Card</strong> and build the exact cake using the 5 stations:</p><ol><li><strong>Pan Shape</strong></li><li><strong>Batter</strong></li><li><strong>Icing</strong></li><li><strong>Topping</strong></li><li><strong>Garnish</strong></li></ol><p>Click <strong>Send Order!</strong> when your cake matches. You have <strong>3 mistakes</strong> per shift!</p>",
      "tut.shop.title": "How to play Purble Shop",
      "tut.shop.body": "<p>A secret Purble is hiding behind the purple curtain.</p><ul><li>Choose <strong>Hat/Hair, Eyes, Nose, and Mouth</strong> and click <strong>Check</strong>.</li><li>🟢 <strong>Exact:</strong> right feature!</li><li>🟡 <strong>Close:</strong> similar style/color family to the hidden feature.</li><li>🔴 <strong>Miss:</strong> different feature.</li></ul><p>Listen for <strong>positive chimes</strong> as you get closer to the right face!</p>",
      "tut.pairs.title": "How to play Purble Pairs",
      "tut.pairs.body": "<p>Flip two cards at a time to match all pairs before the timer hits zero.</p><ul><li><strong>⏰ Clock:</strong> matching this pair adds <strong>+12 seconds</strong>!</li><li><strong>👁️ Sneak Peek:</strong> matching this pair briefly reveals all remaining cards!</li></ul>"
    }
  };

  /* ==================== AUDIO ENGINE ==================== */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, dur = 0.12, type = "sine", vol = 0.12, delay = 0) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    playPop() {
      this.tone(520, 0.08, "triangle", 0.11);
    }

    playSuccess() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone(f, 0.16, "triangle", 0.13, i * 0.07);
      });
    }

    playError() {
      this.tone(220, 0.16, "sawtooth", 0.08, 0);
      this.tone(175, 0.2, "sawtooth", 0.08, 0.12);
    }

    playShopClue(exact, warm, improved) {
      if (exact === 4) {
        this.playSuccess();
        return;
      }
      if (exact >= 2 || (improved && exact + warm >= 2)) {
        // Distinct positive ascending chime
        this.tone(587.33, 0.14, "sine", 0.14, 0);
        this.tone(739.99, 0.14, "sine", 0.14, 0.09);
        this.tone(880.0, 0.22, "triangle", 0.14, 0.18);
      } else if (exact >= 1 || warm >= 2) {
        // Gentle warm chime
        this.tone(523.25, 0.14, "sine", 0.12, 0);
        this.tone(659.25, 0.18, "sine", 0.12, 0.1);
      } else {
        // Neutral / cold tone
        this.tone(329.63, 0.14, "sine", 0.09, 0);
        this.tone(261.63, 0.18, "sine", 0.08, 0.1);
      }
    }

    playFlip() {
      this.tone(440, 0.06, "sine", 0.07);
    }

    playMatch() {
      this.tone(587.33, 0.11, "triangle", 0.11, 0);
      this.tone(880.0, 0.16, "triangle", 0.11, 0.08);
    }

    playBonus() {
      [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
        this.tone(f, 0.13, "sine", 0.12, i * 0.055);
      });
    }
  }

  /* ==================== STORAGE & STATE ==================== */
  const STORAGE_KEY = "purble_place_tribute_v1";
  const defaultStats = () => ({
    cakesBest: 0,
    shopBest: 0,
    pairsBest: 0,
    stars: 0,
    lang: "it",
    diff: "beginner"
  });

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...defaultStats(), ...JSON.parse(raw) } : defaultStats();
    } catch {
      return defaultStats();
    }
  }

  function saveStats(stats) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Ignore storage quota errors
    }
  }

  const audio = new AudioEngine();
  const state = {
    stats: loadStats(),
    activeView: "town",
    lang: "it",
    diff: "beginner"
  };
  state.lang = state.stats.lang || "it";
  state.diff = state.stats.diff || "beginner";

  function t(key, vars = {}) {
    const dict = I18N[state.lang] || I18N.it;
    let str = dict[key] || I18N.en[key] || key;
    for (const [k, v] of Object.entries(vars)) {
      str = str.replace(`{${k}}`, v);
    }
    return str;
  }

  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key);
    });
    const langBtn = document.getElementById("btn-lang");
    if (langBtn) langBtn.textContent = state.lang.toUpperCase();
    updateTownStats();
    if (state.activeView === "cakes") renderCakesUI();
    if (state.activeView === "shop") renderShopUI();
    if (state.activeView === "pairs") renderPairsHUD();
  }

  function updateTownStats() {
    const bestLabel = t("best");
    document.getElementById("total-stars").textContent = `★ ${state.stats.stars}`;
    document.getElementById("best-cakes").textContent = `${bestLabel}: ${state.stats.cakesBest}`;
    document.getElementById("best-shop").textContent = `${bestLabel}: ${state.stats.shopBest}`;
    document.getElementById("best-pairs").textContent = `${bestLabel}: ${state.stats.pairsBest}`;
  }

  function setFeedback(elId, text, tone = "") {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = "feedback-banner" + (tone ? ` is-${tone}` : "");
    el.textContent = text;
  }

  /* ==================== MODAL ==================== */
  function showModal(title, htmlBody, actions = null) {
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").innerHTML = htmlBody;
    const actEl = document.getElementById("modal-actions");
    actEl.innerHTML = "";
    if (actions && actions.length) {
      actions.forEach((act) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `btn ${act.cls || "btn-primary"}`;
        btn.textContent = act.label;
        btn.addEventListener("click", () => {
          closeModal();
          if (act.onClick) act.onClick();
        });
        actEl.appendChild(btn);
      });
    } else {
      const ok = document.createElement("button");
      ok.type = "button";
      ok.className = "btn btn-primary";
      ok.textContent = "OK";
      ok.addEventListener("click", closeModal);
      actEl.appendChild(ok);
    }
    document.getElementById("modal-backdrop").classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("modal-backdrop").classList.add("hidden");
  }

  function openTutorial() {
    const map = {
      town: ["tut.town.title", "tut.town.body"],
      cakes: ["tut.cakes.title", "tut.cakes.body"],
      shop: ["tut.shop.title", "tut.shop.body"],
      pairs: ["tut.pairs.title", "tut.pairs.body"]
    };
    const [tk, bk] = map[state.activeView] || map.town;
    showModal(t(tk), t(bk));
  }

  /* ==================== NAVIGATION ==================== */
  function clearTimers() {
    if (cakesState.timerId) {
      clearInterval(cakesState.timerId);
      cakesState.timerId = null;
    }
    if (pairsState.timerId) {
      clearInterval(pairsState.timerId);
      pairsState.timerId = null;
    }
  }

  function switchView(viewName) {
    clearTimers();
    state.activeView = viewName;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById(`view-${viewName}`).classList.add("active");

    const homeBtn = document.getElementById("btn-home");
    const titleEl = document.getElementById("header-title");
    const subEl = document.getElementById("header-subtitle");

    if (viewName === "town") {
      homeBtn.classList.add("hidden");
      titleEl.textContent = "Purble Place";
      subEl.setAttribute("data-i18n", "town.subtitle");
      subEl.textContent = t("town.subtitle");
      updateTownStats();
    } else {
      homeBtn.classList.remove("hidden");
      if (viewName === "cakes") {
        titleEl.textContent = t("cakes.title");
        subEl.setAttribute("data-i18n", "cakes.tag");
        subEl.textContent = t("cakes.tag");
        startCakesGame();
      } else if (viewName === "shop") {
        titleEl.textContent = t("shop.title");
        subEl.setAttribute("data-i18n", "shop.tag");
        subEl.textContent = t("shop.tag");
        startShopGame();
      } else if (viewName === "pairs") {
        titleEl.textContent = t("pairs.title");
        subEl.setAttribute("data-i18n", "pairs.tag");
        subEl.textContent = t("pairs.tag");
        startPairsGame();
      }
    }
  }

  /* ==================== 1. COMFY CAKES ==================== */
  const CAKES_STATIONS = [
    {
      key: "shape",
      labelKey: "cakes.st.shape",
      options: [
        { id: "circle", labelKey: "cakes.opt.circle", color: "#d8b4fe" },
        { id: "square", labelKey: "cakes.opt.square", color: "#93c5fd" },
        { id: "heart", labelKey: "cakes.opt.heart", color: "#fda4af" }
      ]
    },
    {
      key: "batter",
      labelKey: "cakes.st.batter",
      options: [
        { id: "vanilla", labelKey: "cakes.opt.vanilla", color: "#f6d38b" },
        { id: "chocolate", labelKey: "cakes.opt.chocolate", color: "#7c4a2d" },
        { id: "strawberry", labelKey: "cakes.opt.strawberry", color: "#f48fb1" }
      ]
    },
    {
      key: "icing",
      labelKey: "cakes.st.icing",
      options: [
        { id: "cream", labelKey: "cakes.opt.cream", color: "#fff8f0" },
        { id: "pink", labelKey: "cakes.opt.pink", color: "#ff85b3" },
        { id: "choco", labelKey: "cakes.opt.choco", color: "#5c3317" }
      ]
    },
    {
      key: "topping",
      labelKey: "cakes.st.topping",
      options: [
        { id: "stars", labelKey: "cakes.opt.stars", color: "#fbbf24" },
        { id: "berries", labelKey: "cakes.opt.berries", color: "#e11d48" },
        { id: "sprinkles", labelKey: "cakes.opt.sprinkles", color: "#38bdf8" }
      ]
    },
    {
      key: "garnish",
      labelKey: "cakes.st.garnish",
      options: [
        { id: "cherry", labelKey: "cakes.opt.cherry", color: "#ef4444" },
        { id: "candle", labelKey: "cakes.opt.candle", color: "#f59e0b" },
        { id: "flower", labelKey: "cakes.opt.flower", color: "#ec4899" }
      ]
    }
  ];

  const cakesState = {
    score: 0,
    streak: 0,
    orderIndex: 1,
    totalOrders: 6,
    mistakes: 0,
    maxMistakes: 3,
    target: {},
    current: {},
    timeLeft: 0,
    timerId: null
  };

  function randomPick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function renderCakeSVG(cake) {
    const batterColors = {
      vanilla: ["#fae1a7", "#e8bd6a"],
      chocolate: ["#8d5534", "#5c331a"],
      strawberry: ["#f9a8c6", "#e46c98"]
    };
    const icingColors = {
      cream: "#fffaf2",
      pink: "#ff87b8",
      choco: "#562f18"
    };

    const shape = cake.shape;
    const batter = cake.batter ? batterColors[cake.batter] : ["#e6ddf5", "#cfc0eb"];
    const icing = cake.icing ? icingColors[cake.icing] : null;

    let bodySvg = "";
    let icingSvg = "";
    let toppingSvg = "";
    let garnishSvg = "";

    if (shape === "circle") {
      bodySvg = `
        <ellipse cx="110" cy="126" rx="58" ry="18" fill="${batter[1]}" stroke="#4f31bd" stroke-width="3"/>
        <rect x="52" y="88" width="116" height="38" fill="${batter[0]}" stroke="#4f31bd" stroke-width="3"/>
        <ellipse cx="110" cy="88" rx="58" ry="18" fill="${batter[0]}" stroke="#4f31bd" stroke-width="3"/>
      `;
      if (icing) {
        icingSvg = `
          <path d="M52 88 C52 72 168 72 168 88 V102 C156 112 146 98 134 108 C122 118 110 100 98 109 C86 118 74 98 64 106 C56 112 52 104 52 102 Z" fill="${icing}" stroke="#4f31bd" stroke-width="2.5"/>
          <ellipse cx="110" cy="86" rx="56" ry="16" fill="${icing}" stroke="#4f31bd" stroke-width="2.5"/>
        `;
      }
    } else if (shape === "square") {
      bodySvg = `
        <polygon points="56,92 110,72 164,92 164,128 110,148 56,128" fill="${batter[1]}" stroke="#4f31bd" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="56,92 110,72 164,92 110,112" fill="${batter[0]}" stroke="#4f31bd" stroke-width="3" stroke-linejoin="round"/>
      `;
      if (icing) {
        icingSvg = `
          <polygon points="55,91 110,70 165,91 110,113" fill="${icing}" stroke="#4f31bd" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M56 92 L110 113 L164 92 V104 C150 114 134 108 110 124 C86 108 70 114 56 104 Z" fill="${icing}" stroke="#4f31bd" stroke-width="2.5"/>
        `;
      }
    } else if (shape === "heart") {
      bodySvg = `
        <path d="M110 144 C70 120 50 98 54 78 C58 62 78 58 94 70 C102 76 108 82 110 86 C112 82 118 76 126 70 C142 58 162 62 166 78 C170 98 150 120 110 144 Z" fill="${batter[1]}" stroke="#4f31bd" stroke-width="3"/>
        <path d="M110 132 C74 112 56 92 60 76 C64 64 80 62 94 72 C102 78 108 84 110 88 C112 84 118 78 126 72 C140 62 156 64 160 76 C164 92 146 112 110 132 Z" fill="${batter[0]}" stroke="#4f31bd" stroke-width="2.5"/>
      `;
      if (icing) {
        icingSvg = `
          <path d="M110 126 C78 108 62 90 66 78 C69 68 83 66 95 75 C103 80 108 85 110 88 C112 85 117 80 125 75 C137 66 151 68 154 78 C158 90 142 108 110 126 Z" fill="${icing}" stroke="#4f31bd" stroke-width="2"/>
        `;
      }
    } else {
      // Empty platter
      bodySvg = `<text x="110" y="106" text-anchor="middle" font-size="14" font-weight="700" fill="#8b7aa8">1. ${t("cakes.st.shape")}?</text>`;
    }

    if (shape && cake.topping === "stars") {
      toppingSvg = `
        <g fill="#fbbf24" stroke="#92400e" stroke-width="1">
          <polygon points="86,80 89,86 95,87 90,91 91,97 86,94 81,97 82,91 77,87 83,86"/>
          <polygon points="134,82 137,88 143,89 138,93 139,99 134,96 129,99 130,93 125,89 131,88"/>
          <polygon points="110,94 113,100 119,101 114,105 115,111 110,108 105,111 106,105 101,101 107,100"/>
        </g>
      `;
    } else if (shape && cake.topping === "berries") {
      toppingSvg = `
        <g stroke="#4f31bd" stroke-width="1.5">
          <circle cx="84" cy="88" r="6" fill="#e11d48"/>
          <circle cx="136" cy="88" r="6" fill="#2563eb"/>
          <circle cx="110" cy="98" r="6" fill="#e11d48"/>
          <circle cx="96" cy="80" r="5" fill="#2563eb"/>
          <circle cx="124" cy="80" r="5" fill="#e11d48"/>
        </g>
      `;
    } else if (shape && cake.topping === "sprinkles") {
      toppingSvg = `
        <g stroke-width="4" stroke-linecap="round">
          <line x1="80" y1="84" x2="88" y2="88" stroke="#ec4899"/>
          <line x1="100" y1="80" x2="108" y2="76" stroke="#38bdf8"/>
          <line x1="126" y1="84" x2="134" y2="88" stroke="#22c55e"/>
          <line x1="94" y1="96" x2="102" y2="100" stroke="#f59e0b"/>
          <line x1="118" y1="96" x2="126" y2="92" stroke="#a855f7"/>
        </g>
      `;
    }

    if (shape && cake.garnish === "cherry") {
      garnishSvg = `
        <path d="M110 66 C114 48 126 42 134 45" fill="none" stroke="#16a34a" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="110" cy="70" r="11" fill="#ef4444" stroke="#4f31bd" stroke-width="2.5"/>
        <circle cx="106" cy="66" r="3" fill="#fecaca"/>
      `;
    } else if (shape && cake.garnish === "candle") {
      garnishSvg = `
        <rect x="104" y="48" width="12" height="32" rx="3" fill="#fef08a" stroke="#4f31bd" stroke-width="2.2"/>
        <line x1="104" y1="58" x2="116" y2="62" stroke="#ec4899" stroke-width="3"/>
        <line x1="104" y1="68" x2="116" y2="72" stroke="#38bdf8" stroke-width="3"/>
        <path d="M110 30 C116 38 116 46 110 47 C104 46 104 38 110 30 Z" fill="#f97316" stroke="#eab308" stroke-width="1.5"/>
      `;
    } else if (shape && cake.garnish === "flower") {
      garnishSvg = `
        <g transform="translate(110,68)">
          <circle cx="0" cy="-10" r="7" fill="#f472b6" stroke="#4f31bd" stroke-width="2"/>
          <circle cx="10" cy="-3" r="7" fill="#f472b6" stroke="#4f31bd" stroke-width="2"/>
          <circle cx="6" cy="8" r="7" fill="#f472b6" stroke="#4f31bd" stroke-width="2"/>
          <circle cx="-6" cy="8" r="7" fill="#f472b6" stroke="#4f31bd" stroke-width="2"/>
          <circle cx="-10" cy="-3" r="7" fill="#f472b6" stroke="#4f31bd" stroke-width="2"/>
          <circle cx="0" cy="0" r="6" fill="#fde047" stroke="#4f31bd" stroke-width="2"/>
        </g>
      `;
    }

    return `
      <svg viewBox="0 0 220 175" width="100%" height="100%" aria-hidden="true">
        <ellipse cx="110" cy="148" rx="82" ry="16" fill="#fff5fb" stroke="#6b4ce6" stroke-width="3"/>
        ${bodySvg}
        ${icingSvg}
        ${toppingSvg}
        ${garnishSvg}
      </svg>
    `;
  }

  function startCakesGame() {
    clearTimers();
    const diffCfg = {
      beginner: { orders: 6, time: 0 },
      intermediate: { orders: 8, time: 35 },
      advanced: { orders: 10, time: 24 }
    }[state.diff];

    cakesState.score = 0;
    cakesState.streak = 0;
    cakesState.orderIndex = 1;
    cakesState.totalOrders = diffCfg.orders;
    cakesState.mistakes = 0;
    cakesState.maxMistakes = 3;
    nextCakeOrder();
  }

  function nextCakeOrder() {
    if (cakesState.timerId) clearInterval(cakesState.timerId);

    const target = {};
    CAKES_STATIONS.forEach((st) => {
      target[st.key] = randomPick(st.options).id;
    });
    cakesState.target = target;
    cakesState.current = {
      shape: null,
      batter: null,
      icing: null,
      topping: null,
      garnish: null
    };

    const timeLimit = state.diff === "beginner" ? 0 : state.diff === "intermediate" ? 35 : 24;
    cakesState.timeLeft = timeLimit;
    const timerBadge = document.getElementById("cakes-timer-badge");
    if (timeLimit > 0) {
      timerBadge.classList.remove("hidden");
      timerBadge.textContent = `⏱️ ${cakesState.timeLeft}s`;
      cakesState.timerId = setInterval(() => {
        cakesState.timeLeft--;
        timerBadge.textContent = `⏱️ ${cakesState.timeLeft}s`;
        if (cakesState.timeLeft <= 0) {
          clearInterval(cakesState.timerId);
          cakesState.timerId = null;
          handleCakeMistake(t("cakes.timeout"));
        }
      }, 1000);
    } else {
      timerBadge.classList.add("hidden");
    }

    setFeedback("cakes-feedback", t("cakes.ready"));
    renderCakesUI();
  }

  function renderCakesUI() {
    document.getElementById("cakes-score").textContent = cakesState.score;
    document.getElementById("cakes-streak").textContent = cakesState.streak;
    document.getElementById("cakes-order-num").textContent = `${cakesState.orderIndex} / ${cakesState.totalOrders}`;
    const heartsLeft = Math.max(0, cakesState.maxMistakes - cakesState.mistakes);
    document.getElementById("cakes-hearts").textContent = "❤️".repeat(heartsLeft) + "🤍".repeat(cakesState.mistakes);

    document.getElementById("cakes-target-svg").innerHTML = renderCakeSVG(cakesState.target);
    document.getElementById("cakes-live-svg").innerHTML = renderCakeSVG(cakesState.current);

    const specsEl = document.getElementById("cakes-order-specs");
    specsEl.innerHTML = "";
    CAKES_STATIONS.forEach((st) => {
      const opt = st.options.find((o) => o.id === cakesState.target[st.key]);
      const li = document.createElement("li");
      li.innerHTML = `<span class="spec-key">${t(st.labelKey)}</span><span class="spec-val">${t(opt.labelKey)}</span>`;
      specsEl.appendChild(li);
    });

    const stationsEl = document.getElementById("cakes-stations");
    stationsEl.innerHTML = "";
    CAKES_STATIONS.forEach((st, idx) => {
      const card = document.createElement("div");
      card.className = "station-card";
      card.innerHTML = `<div class="station-title"><span class="station-num">${idx + 1}</span>${t(st.labelKey)}</div>`;
      const optsDiv = document.createElement("div");
      optsDiv.className = "station-options";
      st.options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-btn" + (cakesState.current[st.key] === opt.id ? " selected" : "");
        btn.innerHTML = `<span class="swatch" style="background:${opt.color}"></span><span>${t(opt.labelKey)}</span>`;
        btn.addEventListener("click", () => {
          cakesState.current[st.key] = opt.id;
          audio.playPop();
          const liveBox = document.getElementById("cakes-live-svg");
          liveBox.classList.add("bump");
          setTimeout(() => liveBox.classList.remove("bump"), 160);
          renderCakesUI();
        });
        optsDiv.appendChild(btn);
      });
      card.appendChild(optsDiv);
      stationsEl.appendChild(card);
    });
  }

  function handleCakeMistake(msg) {
    cakesState.mistakes++;
    cakesState.streak = 0;
    audio.playError();
    setFeedback("cakes-feedback", msg, "bad");
    renderCakesUI();

    if (cakesState.mistakes >= cakesState.maxMistakes) {
      clearTimers();
      if (cakesState.score > state.stats.cakesBest) {
        state.stats.cakesBest = cakesState.score;
        saveStats(state.stats);
      }
      showModal(
        t("cakes.title"),
        `<p>${t("cakes.shiftOver")}</p><p><strong>${t("hud.score")}: ${cakesState.score}</strong></p>`,
        [
          { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
          { label: t("action.playAgain"), cls: "btn-primary", onClick: startCakesGame }
        ]
      );
    } else if (cakesState.timeLeft <= 0 && state.diff !== "beginner") {
      setTimeout(nextCakeOrder, 900);
    }
  }

  function submitCakeOrder() {
    const missing = CAKES_STATIONS.filter((st) => !cakesState.current[st.key]);
    if (missing.length > 0) {
      audio.playError();
      setFeedback("cakes-feedback", t("cakes.incomplete"), "warm");
      return;
    }

    const wrongFields = CAKES_STATIONS.filter((st) => cakesState.current[st.key] !== cakesState.target[st.key]);
    if (wrongFields.length > 0) {
      const names = wrongFields.map((st) => t(st.labelKey)).join(", ");
      handleCakeMistake(t("cakes.wrong", { fields: names }));
      return;
    }

    // Success!
    if (cakesState.timerId) {
      clearInterval(cakesState.timerId);
      cakesState.timerId = null;
    }
    cakesState.streak++;
    const bonus = 100 + cakesState.streak * 25 + cakesState.timeLeft * 3;
    cakesState.score += bonus;
    audio.playSuccess();
    setFeedback("cakes-feedback", `${t("cakes.perfect")} +${bonus}`, "good");

    if (cakesState.orderIndex >= cakesState.totalOrders) {
      state.stats.stars += state.diff === "advanced" ? 3 : state.diff === "intermediate" ? 2 : 1;
      if (cakesState.score > state.stats.cakesBest) {
        state.stats.cakesBest = cakesState.score;
      }
      saveStats(state.stats);
      renderCakesUI();
      showModal(
        t("cakes.title"),
        `<p>${t("cakes.shiftDone")}</p><p><strong>${t("hud.score")}: ${cakesState.score}</strong></p>`,
        [
          { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
          { label: t("action.playAgain"), cls: "btn-primary", onClick: startCakesGame }
        ]
      );
    } else {
      cakesState.orderIndex++;
      setTimeout(nextCakeOrder, 750);
    }
  }

  /* ==================== 2. PURBLE SHOP ==================== */
  const SHOP_FEATURES = [
    {
      key: "hat",
      labelKey: "shop.cat.hat",
      options: [
        { id: "crown", family: "royal", color: "#fbbf24" },
        { id: "beret", family: "cozy", color: "#ef4444" },
        { id: "cap", family: "sport", color: "#3b82f6" },
        { id: "bow", family: "cozy", color: "#ec4899" },
        { id: "wizard", family: "royal", color: "#7c3aed" }
      ]
    },
    {
      key: "eyes",
      labelKey: "shop.cat.eyes",
      options: [
        { id: "classic", family: "round", color: "#1e1b4b" },
        { id: "starry", family: "bright", color: "#f59e0b" },
        { id: "glasses", family: "round", color: "#0ea5e9" },
        { id: "wink", family: "bright", color: "#10b981" },
        { id: "sleepy", family: "calm", color: "#6366f1" }
      ]
    },
    {
      key: "nose",
      labelKey: "shop.cat.nose",
      options: [
        { id: "button", family: "small", color: "#f472b6" },
        { id: "round", family: "round", color: "#fb923c" },
        { id: "carrot", family: "long", color: "#f97316" },
        { id: "heart", family: "small", color: "#e11d48" },
        { id: "clown", family: "round", color: "#ef4444" }
      ]
    },
    {
      key: "mouth",
      labelKey: "shop.cat.mouth",
      options: [
        { id: "smile", family: "happy", color: "#be185d" },
        { id: "grin", family: "happy", color: "#ffffff" },
        { id: "mustache", family: "fancy", color: "#451a03" },
        { id: "tongue", family: "playful", color: "#fb7185" },
        { id: "surprised", family: "playful", color: "#9f1239" }
      ]
    }
  ];

  const shopState = {
    score: 0,
    round: 1,
    guessesUsed: 0,
    maxGuesses: 8,
    secret: {},
    guess: { hat: "crown", eyes: "classic", nose: "button", mouth: "smile" },
    history: [],
    lastExact: 0,
    warmth: 0,
    revealed: false
  };

  function renderFeatureIconSVG(cat, optId) {
    if (cat === "hat") {
      if (optId === "crown") return `<svg viewBox="0 0 64 48"><polygon points="8,40 14,14 26,28 32,10 38,28 50,14 56,40" fill="#fbbf24" stroke="#4f31bd" stroke-width="3" stroke-linejoin="round"/></svg>`;
      if (optId === "beret") return `<svg viewBox="0 0 64 48"><ellipse cx="32" cy="30" rx="24" ry="12" fill="#ef4444" stroke="#4f31bd" stroke-width="3"/><line x1="32" y1="18" x2="34" y2="10" stroke="#4f31bd" stroke-width="3" stroke-linecap="round"/></svg>`;
      if (optId === "cap") return `<svg viewBox="0 0 64 48"><path d="M12 34 C12 18 52 18 52 34 Z" fill="#3b82f6" stroke="#4f31bd" stroke-width="3"/><path d="M10 34 H58" stroke="#1d4ed8" stroke-width="5" stroke-linecap="round"/></svg>`;
      if (optId === "bow") return `<svg viewBox="0 0 64 48"><polygon points="10,16 30,26 10,36" fill="#ec4899" stroke="#4f31bd" stroke-width="2.5"/><polygon points="54,16 34,26 54,36" fill="#ec4899" stroke="#4f31bd" stroke-width="2.5"/><circle cx="32" cy="26" r="6" fill="#f9a8d4" stroke="#4f31bd" stroke-width="2.5"/></svg>`;
      return `<svg viewBox="0 0 64 48"><polygon points="32,4 14,38 50,38" fill="#7c3aed" stroke="#4f31bd" stroke-width="3"/><ellipse cx="32" cy="38" rx="24" ry="6" fill="#6d28d9" stroke="#4f31bd" stroke-width="2.5"/></svg>`;
    }
    if (cat === "eyes") {
      if (optId === "classic") return `<svg viewBox="0 0 64 36"><circle cx="20" cy="18" r="8" fill="#fff" stroke="#4f31bd" stroke-width="2.5"/><circle cx="44" cy="18" r="8" fill="#fff" stroke="#4f31bd" stroke-width="2.5"/><circle cx="21" cy="18" r="4" fill="#1e1b4b"/><circle cx="45" cy="18" r="4" fill="#1e1b4b"/></svg>`;
      if (optId === "starry") return `<svg viewBox="0 0 64 36"><circle cx="20" cy="18" r="8" fill="#fef08a" stroke="#4f31bd" stroke-width="2.5"/><circle cx="44" cy="18" r="8" fill="#fef08a" stroke="#4f31bd" stroke-width="2.5"/><circle cx="20" cy="18" r="3" fill="#b45309"/><circle cx="44" cy="18" r="3" fill="#b45309"/></svg>`;
      if (optId === "glasses") return `<svg viewBox="0 0 64 36"><rect x="8" y="10" width="18" height="14" rx="4" fill="#bae6fd" stroke="#0369a1" stroke-width="2.5"/><rect x="38" y="10" width="18" height="14" rx="4" fill="#bae6fd" stroke="#0369a1" stroke-width="2.5"/><line x1="26" y1="17" x2="38" y2="17" stroke="#0369a1" stroke-width="2.5"/></svg>`;
      if (optId === "wink") return `<svg viewBox="0 0 64 36"><circle cx="20" cy="18" r="8" fill="#fff" stroke="#4f31bd" stroke-width="2.5"/><circle cx="21" cy="18" r="4" fill="#1e1b4b"/><path d="M36 18 Q44 12 52 18" fill="none" stroke="#4f31bd" stroke-width="3.5" stroke-linecap="round"/></svg>`;
      return `<svg viewBox="0 0 64 36"><path d="M12 18 Q20 24 28 18" fill="none" stroke="#4f31bd" stroke-width="3.5" stroke-linecap="round"/><path d="M36 18 Q44 24 52 18" fill="none" stroke="#4f31bd" stroke-width="3.5" stroke-linecap="round"/></svg>`;
    }
    if (cat === "nose") {
      if (optId === "button") return `<svg viewBox="0 0 40 30"><circle cx="20" cy="15" r="6" fill="#f472b6" stroke="#4f31bd" stroke-width="2.5"/></svg>`;
      if (optId === "round") return `<svg viewBox="0 0 40 30"><ellipse cx="20" cy="15" rx="9" ry="7" fill="#fb923c" stroke="#4f31bd" stroke-width="2.5"/></svg>`;
      if (optId === "carrot") return `<svg viewBox="0 0 40 30"><polygon points="16,9 34,15 16,21" fill="#f97316" stroke="#4f31bd" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
      if (optId === "heart") return `<svg viewBox="0 0 40 30"><path d="M20 24 C12 18 10 12 14 9 C17 7 20 10 20 12 C20 10 23 7 26 9 C30 12 28 18 20 24 Z" fill="#e11d48" stroke="#4f31bd" stroke-width="2"/></svg>`;
      return `<svg viewBox="0 0 40 30"><circle cx="20" cy="15" r="9" fill="#ef4444" stroke="#4f31bd" stroke-width="2.5"/></svg>`;
    }
    // mouth
    if (optId === "smile") return `<svg viewBox="0 0 64 30"><path d="M18 10 Q32 24 46 10" fill="none" stroke="#4f31bd" stroke-width="4" stroke-linecap="round"/></svg>`;
    if (optId === "grin") return `<svg viewBox="0 0 64 30"><path d="M16 10 Q32 28 48 10 Z" fill="#fff" stroke="#4f31bd" stroke-width="3"/></svg>`;
    if (optId === "mustache") return `<svg viewBox="0 0 64 30"><path d="M12 18 Q22 8 32 16 Q42 8 52 18 Q42 22 32 18 Q22 22 12 18 Z" fill="#451a03"/></svg>`;
    if (optId === "tongue") return `<svg viewBox="0 0 64 30"><path d="M18 10 Q32 20 46 10" fill="none" stroke="#4f31bd" stroke-width="3.5" stroke-linecap="round"/><path d="M26 14 V22 A6 6 0 0 0 38 22 V14 Z" fill="#fb7185" stroke="#4f31bd" stroke-width="2"/></svg>`;
    return `<svg viewBox="0 0 64 30"><ellipse cx="32" cy="15" rx="8" ry="10" fill="#9f1239" stroke="#4f31bd" stroke-width="2.5"/></svg>`;
  }

  function renderPurbleSVG(face) {
    const hat = renderFeatureIconSVG("hat", face.hat);
    const eyes = renderFeatureIconSVG("eyes", face.eyes);
    const nose = renderFeatureIconSVG("nose", face.nose);
    const mouth = renderFeatureIconSVG("mouth", face.mouth);
    return `
      <svg viewBox="0 0 180 180" width="100%" height="100%" aria-hidden="true">
        <!-- Purble Body/Head -->
        <ellipse cx="90" cy="112" rx="56" ry="52" fill="#a855f7" stroke="#4f31bd" stroke-width="4"/>
        <ellipse cx="90" cy="108" rx="46" ry="42" fill="#c084fc"/>
        <!-- Cheeks -->
        <circle cx="56" cy="114" r="8" fill="#f472b6" opacity="0.55"/>
        <circle cx="124" cy="114" r="8" fill="#f472b6" opacity="0.55"/>
        <!-- Hat -->
        <g transform="translate(52, 22) scale(1.2)">${hat.replace(/<\/?svg[^>]*>/g, "")}</g>
        <!-- Eyes -->
        <g transform="translate(52, 76) scale(1.2)">${eyes.replace(/<\/?svg[^>]*>/g, "")}</g>
        <!-- Nose -->
        <g transform="translate(68, 102) scale(1.1)">${nose.replace(/<\/?svg[^>]*>/g, "")}</g>
        <!-- Mouth -->
        <g transform="translate(52, 122) scale(1.2)">${mouth.replace(/<\/?svg[^>]*>/g, "")}</g>
      </svg>
    `;
  }

  function startShopGame() {
    clearTimers();
    shopState.score = 0;
    shopState.round = 1;
    nextShopRound();
  }

  function nextShopRound() {
    shopState.maxGuesses = state.diff === "beginner" ? 8 : state.diff === "intermediate" ? 6 : 5;
    shopState.guessesUsed = 0;
    shopState.history = [];
    shopState.lastExact = 0;
    shopState.warmth = 0;
    shopState.revealed = false;

    const secret = {};
    SHOP_FEATURES.forEach((cat) => {
      secret[cat.key] = randomPick(cat.options).id;
    });
    shopState.secret = secret;
    shopState.guess = {
      hat: SHOP_FEATURES[0].options[0].id,
      eyes: SHOP_FEATURES[1].options[0].id,
      nose: SHOP_FEATURES[2].options[0].id,
      mouth: SHOP_FEATURES[3].options[0].id
    };

    setFeedback("shop-feedback", t("shop.prompt"));
    renderShopUI();
  }

  function renderShopUI() {
    document.getElementById("shop-score").textContent = shopState.score;
    document.getElementById("shop-round").textContent = shopState.round;
    document.getElementById("shop-guesses").textContent = `${shopState.guessesUsed} / ${shopState.maxGuesses}`;
    document.getElementById("shop-warmth-fill").style.width = `${shopState.warmth}%`;

    const curtain = document.getElementById("shop-curtain");
    curtain.classList.toggle("revealed", shopState.revealed);
    document.getElementById("shop-secret-svg").innerHTML = renderPurbleSVG(shopState.secret);
    document.getElementById("shop-player-svg").innerHTML = renderPurbleSVG(shopState.guess);

    // Latest clues
    const clueSlots = document.getElementById("shop-clue-slots");
    clueSlots.innerHTML = "";
    const latest = shopState.history[0];
    SHOP_FEATURES.forEach((cat) => {
      const badge = document.createElement("span");
      const status = latest ? latest.clues[cat.key] : "";
      badge.className = "clue-badge" + (status ? ` ${status}` : "");
      const icon = status === "exact" ? "🟢" : status === "warm" ? "🟡" : status === "miss" ? "🔴" : "⚪";
      const label = status ? t(`shop.clue.${status}`) : t(cat.labelKey);
      badge.textContent = `${icon} ${label}`;
      clueSlots.appendChild(badge);
    });

    // Pickers
    const pickersEl = document.getElementById("shop-pickers");
    pickersEl.innerHTML = "";
    SHOP_FEATURES.forEach((cat) => {
      const card = document.createElement("div");
      card.className = "picker-card";
      card.innerHTML = `<h4>${t(cat.labelKey)}</h4>`;
      const grid = document.createElement("div");
      grid.className = "picker-grid";
      cat.options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "trait-btn" + (shopState.guess[cat.key] === opt.id ? " selected" : "");
        btn.title = opt.id;
        btn.innerHTML = renderFeatureIconSVG(cat.key, opt.id);
        btn.addEventListener("click", () => {
          if (shopState.revealed) return;
          shopState.guess[cat.key] = opt.id;
          audio.playPop();
          renderShopUI();
        });
        grid.appendChild(btn);
      });
      card.appendChild(grid);
      pickersEl.appendChild(card);
    });

    // History
    const histEl = document.getElementById("shop-history");
    histEl.innerHTML = "";
    shopState.history.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "history-row";
      const badges = SHOP_FEATURES.map((cat) => {
        const st = entry.clues[cat.key];
        const icon = st === "exact" ? "🟢" : st === "warm" ? "🟡" : "🔴";
        return `<span>${icon} ${t(cat.labelKey)}</span>`;
      }).join(" ");
      row.innerHTML = `<strong>#${entry.num}</strong> <div>${badges}</div>`;
      histEl.appendChild(row);
    });
  }

  function checkShopGuess() {
    if (shopState.revealed) return;
    shopState.guessesUsed++;

    const clues = {};
    let exact = 0;
    let warm = 0;

    SHOP_FEATURES.forEach((cat) => {
      const gId = shopState.guess[cat.key];
      const sId = shopState.secret[cat.key];
      if (gId === sId) {
        clues[cat.key] = "exact";
        exact++;
      } else {
        const gOpt = cat.options.find((o) => o.id === gId);
        const sOpt = cat.options.find((o) => o.id === sId);
        if (gOpt && sOpt && gOpt.family === sOpt.family) {
          clues[cat.key] = "warm";
          warm++;
        } else {
          clues[cat.key] = "miss";
        }
      }
    });

    const improved = exact > shopState.lastExact;
    shopState.lastExact = exact;
    shopState.warmth = Math.round(((exact * 2 + warm) / 8) * 100);
    shopState.history.unshift({ num: shopState.guessesUsed, clues });

    audio.playShopClue(exact, warm, improved);

    if (exact === 4) {
      shopState.revealed = true;
      const pts = 200 + (shopState.maxGuesses - shopState.guessesUsed) * 50;
      shopState.score += pts;
      state.stats.stars += 1;
      if (shopState.score > state.stats.shopBest) {
        state.stats.shopBest = shopState.score;
      }
      saveStats(state.stats);
      setFeedback("shop-feedback", `${t("shop.fb.win")} +${pts}`, "good");
      renderShopUI();
      setTimeout(() => {
        showModal(
          t("shop.title"),
          `<p>${t("shop.fb.win")}</p><p><strong>${t("hud.score")}: ${shopState.score}</strong></p>`,
          [
            { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
            {
              label: t("action.playAgain"),
              cls: "btn-primary",
              onClick: () => {
                shopState.round++;
                nextShopRound();
              }
            }
          ]
        );
      }, 950);
      return;
    }

    if (shopState.guessesUsed >= shopState.maxGuesses) {
      shopState.revealed = true;
      setFeedback("shop-feedback", t("shop.fb.lose"), "bad");
      renderShopUI();
      setTimeout(() => {
        showModal(
          t("shop.title"),
          `<p>${t("shop.fb.lose")}</p><p><strong>${t("hud.score")}: ${shopState.score}</strong></p>`,
          [
            { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
            { label: t("action.playAgain"), cls: "btn-primary", onClick: startShopGame }
          ]
        );
      }, 950);
      return;
    }

    if (exact >= 2 || (improved && exact + warm >= 2)) {
      setFeedback("shop-feedback", t("shop.fb.hot"), "good");
    } else if (exact >= 1 || warm >= 2) {
      setFeedback("shop-feedback", t("shop.fb.warm"), "warm");
    } else {
      setFeedback("shop-feedback", t("shop.fb.cold"), "bad");
    }

    renderShopUI();
  }

  /* ==================== 3. PURBLE PAIRS ==================== */
  const PAIRS_ICONS = [
    { id: "cake", emoji: "🎂", label: "Cake" },
    { id: "purble", emoji: "👾", label: "Purble" },
    { id: "crown", emoji: "👑", label: "Crown" },
    { id: "cherry", emoji: "🍒", label: "Cherry" },
    { id: "star", emoji: "⭐", label: "Star" },
    { id: "cupcake", emoji: "🧁", label: "Cupcake" },
    { id: "donut", emoji: "🍩", label: "Donut" },
    { id: "cookie", emoji: "🍪", label: "Cookie" },
    { id: "candy", emoji: "🍬", label: "Candy" },
    { id: "flower", emoji: "🌸", label: "Flower" }
  ];

  const SPECIAL_TILES = {
    clock: { id: "clock", emoji: "⏰", label: "+12s", bonus: "clock" },
    peek: { id: "peek", emoji: "👁️", label: "Peek", bonus: "peek" }
  };

  const pairsState = {
    cards: [],
    flipped: [],
    lock: false,
    score: 0,
    moves: 0,
    matchedPairs: 0,
    totalPairs: 6,
    timeLeft: 60,
    cols: 4,
    timerId: null
  };

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startPairsGame() {
    clearTimers();
    const cfg = {
      beginner: { cols: 4, normalPairs: 4, specials: ["clock", "peek"], time: 65 },
      intermediate: { cols: 4, normalPairs: 6, specials: ["clock", "peek"], time: 75 },
      advanced: { cols: 6, normalPairs: 10, specials: ["clock", "peek"], time: 95 }
    }[state.diff];

    pairsState.cols = cfg.cols;
    pairsState.score = 0;
    pairsState.moves = 0;
    pairsState.matchedPairs = 0;
    pairsState.flipped = [];
    pairsState.lock = false;
    pairsState.timeLeft = cfg.time;

    const chosen = shuffle(PAIRS_ICONS).slice(0, cfg.normalPairs);
    const deckItems = [...chosen, ...cfg.specials.map((k) => SPECIAL_TILES[k])];
    pairsState.totalPairs = deckItems.length;

    const doubled = [...deckItems, ...deckItems].map((item, idx) => ({
      uid: idx,
      ...item,
      flipped: false,
      matched: false,
      peeked: false
    }));
    pairsState.cards = shuffle(doubled);

    setFeedback("pairs-feedback", t("pairs.prompt"));
    renderPairsGrid();
    renderPairsHUD();

    pairsState.timerId = setInterval(() => {
      pairsState.timeLeft--;
      renderPairsHUD();
      if (pairsState.timeLeft <= 0) {
        clearTimers();
        audio.playError();
        setFeedback("pairs-feedback", t("pairs.lose"), "bad");
        showModal(
          t("pairs.title"),
          `<p>${t("pairs.lose")}</p><p><strong>${t("hud.score")}: ${pairsState.score}</strong></p>`,
          [
            { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
            { label: t("action.playAgain"), cls: "btn-primary", onClick: startPairsGame }
          ]
        );
      }
    }, 1000);
  }

  function renderPairsHUD() {
    document.getElementById("pairs-score").textContent = pairsState.score;
    document.getElementById("pairs-time").textContent = `${pairsState.timeLeft}s`;
    document.getElementById("pairs-moves").textContent = pairsState.moves;
    document.getElementById("pairs-found").textContent = `${pairsState.matchedPairs} / ${pairsState.totalPairs}`;
  }

  function renderPairsGrid() {
    const grid = document.getElementById("pairs-grid");
    grid.style.gridTemplateColumns = `repeat(${pairsState.cols}, 1fr)`;
    grid.innerHTML = "";

    pairsState.cards.forEach((card, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "pair-card" +
        (card.flipped ? " flipped" : "") +
        (card.matched ? " matched" : "") +
        (card.peeked ? " peeked" : "") +
        (card.bonus ? " bonus-tile" : "");
      btn.innerHTML = `
        <div class="pair-card-inner">
          <div class="pair-face pair-back">★</div>
          <div class="pair-face pair-front">
            <span class="pair-emoji">${card.emoji}</span>
            <span class="pair-label">${card.label}</span>
          </div>
        </div>
      `;
      btn.addEventListener("click", () => handlePairClick(idx));
      grid.appendChild(btn);
    });
  }

  function handlePairClick(idx) {
    if (pairsState.lock) return;
    const card = pairsState.cards[idx];
    if (card.flipped || card.matched) return;

    card.flipped = true;
    pairsState.flipped.push(idx);
    audio.playFlip();
    renderPairsGrid();

    if (pairsState.flipped.length < 2) return;

    pairsState.moves++;
    const [aIdx, bIdx] = pairsState.flipped;
    const cardA = pairsState.cards[aIdx];
    const cardB = pairsState.cards[bIdx];

    if (cardA.id === cardB.id) {
      cardA.matched = true;
      cardB.matched = true;
      pairsState.matchedPairs++;
      pairsState.flipped = [];
      pairsState.score += 100;

      if (cardA.bonus === "clock") {
        pairsState.timeLeft += 12;
        pairsState.score += 50;
        audio.playBonus();
        setFeedback("pairs-feedback", t("pairs.clockBonus"), "good");
      } else if (cardA.bonus === "peek") {
        pairsState.score += 50;
        audio.playBonus();
        setFeedback("pairs-feedback", t("pairs.peekBonus"), "good");
        pairsState.cards.forEach((c) => {
          if (!c.matched) c.peeked = true;
        });
        renderPairsGrid();
        setTimeout(() => {
          pairsState.cards.forEach((c) => {
            c.peeked = false;
          });
          renderPairsGrid();
        }, 1600);
      } else {
        audio.playMatch();
      }

      renderPairsHUD();
      renderPairsGrid();

      if (pairsState.matchedPairs >= pairsState.totalPairs) {
        clearTimers();
        const timeBonus = pairsState.timeLeft * 10;
        pairsState.score += timeBonus;
        state.stats.stars += state.diff === "advanced" ? 3 : state.diff === "intermediate" ? 2 : 1;
        if (pairsState.score > state.stats.pairsBest) {
          state.stats.pairsBest = pairsState.score;
        }
        saveStats(state.stats);
        renderPairsHUD();
        audio.playSuccess();
        setFeedback("pairs-feedback", `${t("pairs.win")} +${timeBonus}`, "good");
        setTimeout(() => {
          showModal(
            t("pairs.title"),
            `<p>${t("pairs.win")}</p><p><strong>${t("hud.score")}: ${pairsState.score}</strong></p>`,
            [
              { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
              { label: t("action.playAgain"), cls: "btn-primary", onClick: startPairsGame }
            ]
          );
        }, 650);
      }
    } else {
      pairsState.lock = true;
      setTimeout(() => {
        cardA.flipped = false;
        cardB.flipped = false;
        pairsState.flipped = [];
        pairsState.lock = false;
        renderPairsGrid();
      }, 720);
      renderPairsHUD();
    }
  }

  /* ==================== INIT & EVENTS ==================== */
  function init() {
    // Difficulty buttons
    document.querySelectorAll(".diff-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.diff === state.diff);
      btn.addEventListener("click", () => {
        state.diff = btn.dataset.diff;
        state.stats.diff = state.diff;
        saveStats(state.stats);
        document.querySelectorAll(".diff-btn").forEach((b) => b.classList.toggle("active", b === btn));
        if (state.activeView === "cakes") startCakesGame();
        if (state.activeView === "shop") startShopGame();
        if (state.activeView === "pairs") startPairsGame();
      });
    });

    // Town cards & play buttons
    document.querySelectorAll(".play-game-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        audio.playPop();
        switchView(btn.dataset.game);
      });
    });

    document.querySelectorAll(".house-card").forEach((card) => {
      card.addEventListener("click", () => {
        audio.playPop();
        switchView(card.dataset.game);
      });
    });

    // Topbar buttons
    document.getElementById("btn-home").addEventListener("click", () => {
      audio.playPop();
      switchView("town");
    });

    document.getElementById("btn-tutorial").addEventListener("click", () => {
      audio.playPop();
      openTutorial();
    });

    document.getElementById("btn-sound").addEventListener("click", (e) => {
      audio.muted = !audio.muted;
      e.currentTarget.textContent = audio.muted ? "🔇" : "🔊";
    });

    document.getElementById("btn-lang").addEventListener("click", () => {
      state.lang = state.lang === "it" ? "en" : "it";
      state.stats.lang = state.lang;
      saveStats(state.stats);
      applyI18n();
    });

    // Comfy Cakes controls
    document.getElementById("cakes-reset-btn").addEventListener("click", () => {
      cakesState.current = { shape: null, batter: null, icing: null, topping: null, garnish: null };
      audio.playPop();
      renderCakesUI();
    });
    document.getElementById("cakes-send-btn").addEventListener("click", submitCakeOrder);

    // Purble Shop controls
    document.getElementById("shop-check-btn").addEventListener("click", checkShopGuess);

    // Modal close
    document.getElementById("modal-close").addEventListener("click", closeModal);
    document.getElementById("modal-backdrop").addEventListener("click", (e) => {
      if (e.target === e.currentTarget) closeModal();
    });

    applyI18n();

    // Register Service Worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
