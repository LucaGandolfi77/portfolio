(() => {
  "use strict";

  /* ==================== I18N ==================== */
  const I18N = {
    it: {
      "nav.town": "Città",
      "town.subtitle": "Benvenuti a Purble Town!",
      "town.badge": "Edizione 3D Blender • Offline PWA",
      "town.welcome": "Scegli una casa a Purble Town",
      "town.desc": "Prepara torte 3D in pasticceria, scopri il Purble nascosto dietro la tenda, allena la memoria o lanciati nel Time Rush!",
      "town.stars": "Stelle Totali",
      "unlocks.title": "Sblocchi 3D",
      "unlocks.desc": "Guadagna Stelle ★ completando partite e Time Rush per sbloccare nuove forme, ingredienti e accessori 3D!",
      "unlocks.unlocked": "Sbloccato",
      "unlocks.needStars": "Serve {n}★",
      "unlocks.new": "🎉 Nuovi contenuti 3D sbloccati:",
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
      "cakes.opt.star": "Stella",
      "cakes.opt.hexagon": "Esagono",
      "cakes.opt.vanilla": "Vaniglia",
      "cakes.opt.chocolate": "Cioccolato",
      "cakes.opt.strawberry": "Fragola",
      "cakes.opt.matcha": "Matcha",
      "cakes.opt.redvelvet": "Red Velvet",
      "cakes.opt.cream": "Panna",
      "cakes.opt.pink": "Rosa",
      "cakes.opt.choco": "Cioccolato",
      "cakes.opt.caramel": "Caramello",
      "cakes.opt.blueberry": "Mirtillo",
      "cakes.opt.stars": "Stelline",
      "cakes.opt.berries": "Frutti",
      "cakes.opt.sprinkles": "Codette",
      "cakes.opt.chocochips": "Gocce Choco",
      "cakes.opt.pearls": "Perle",
      "cakes.opt.cherry": "Ciliegia",
      "cakes.opt.candle": "Candela",
      "cakes.opt.flower": "Fiorellino",
      "cakes.opt.macaron": "Macaron",
      "cakes.opt.crown_top": "Corona Oro",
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
      "rush.toggle": "Time Rush",
      "rush.title": "Time Rush Blitz",
      "rush.tag": "Sfida Arcade",
      "rush.desc": "75 secondi non-stop tra torte, Purble Shop lampo e coppie! Accumula combo e secondi bonus.",
      "rush.combo": "Combo",
      "rush.cleared": "Sfide",
      "rush.prompt": "Veloce! Completa più sfide possibili prima che scada il tempo!",
      "rush.bonusTime": "⚡ +{s}s bonus!",
      "rush.penaltyTime": "💥 -{s}s!",
      "rush.over": "Tempo scaduto nel Time Rush!",
      "rush.blitzShopTitle": "Purble Lampo! Trova i tratti giusti!",
      "rush.blitzPairsTitle": "Coppie Lampo! Abbina le 3 coppie!",
      "rush.blitzCakeTitle": "Torta Lampo! Ripeti l'ordine!",
      "best": "Record",
      "tut.town.title": "Benvenuto a Purble Place 3D",
      "tut.town.body": "<p>Esplora le 4 modalità di <strong>Purble Town</strong> con grafica 3D renderizzata in Blender:</p><ul><li><strong>Comfy Cakes:</strong> prepara le torte seguendo la scheda ordine.</li><li><strong>Purble Shop:</strong> scopri la faccia nascosta dietro la tenda.</li><li><strong>Purble Pairs:</strong> trova tutte le coppie prima dello scadere del tempo.</li><li><strong>⚡ Time Rush:</strong> attiva il pulsante Time Rush in alto per sfide a tempo su ogni gioco, o gioca a <strong>Time Rush Blitz</strong>!</li></ul><p>Raccogli Stelle ★ per sbloccare nuove forme, gusti e accessori 3D!</p>",
      "tut.cakes.title": "Come giocare a Comfy Cakes",
      "tut.cakes.body": "<p>Guarda la <strong>Scheda Ordine</strong> e riproduci la torta 3D esatta usando le 5 stazioni. In modalità <strong>⚡ Time Rush</strong> hai 60s totali e ottieni +7s per ogni torta perfetta!</p>",
      "tut.shop.title": "Come giocare a Purble Shop",
      "tut.shop.body": "<p>Un Purble segreto è nascosto dietro la tenda viola. Scegli Cappello, Occhi, Naso e Bocca e premi Controlla. In modalità <strong>⚡ Time Rush</strong> ogni Purble risolto aggiunge +12s!</p>",
      "tut.pairs.title": "Come giocare a Purble Pairs",
      "tut.pairs.body": "<p>Gira due carte alla volta per trovare le coppie uguali. Orologio = +12s, Occhio = sbirciata magica! In <strong>⚡ Time Rush</strong> ogni tabellone completato genera subito nuove carte e +15s!</p>",
      "tut.rush.title": "Come giocare a Time Rush Blitz",
      "tut.rush.body": "<p>Hai <strong>75 secondi</strong> per completare in sequenza rapida mini-sfide di Torte, Coppie e Purble Shop! Ogni successo aumenta il moltiplicatore <strong>Combo (fino a x5)</strong> e aggiunge secondi extra.</p>"
    },
    en: {
      "nav.town": "Town",
      "town.subtitle": "Welcome to Purble Town!",
      "town.badge": "Blender 3D Edition • Offline PWA",
      "town.welcome": "Pick a house in Purble Town",
      "town.desc": "Bake 3D cakes in the bakery, deduce the hidden Purble, train your memory, or race the clock in Time Rush!",
      "town.stars": "Total Stars",
      "unlocks.title": "3D Unlocks",
      "unlocks.desc": "Earn Stars ★ by completing rounds and Time Rush to unlock new 3D shapes, flavors, and accessories!",
      "unlocks.unlocked": "Unlocked",
      "unlocks.needStars": "Needs {n}★",
      "unlocks.new": "🎉 New 3D contents unlocked:",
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
      "cakes.opt.star": "Star",
      "cakes.opt.hexagon": "Hexagon",
      "cakes.opt.vanilla": "Vanilla",
      "cakes.opt.chocolate": "Chocolate",
      "cakes.opt.strawberry": "Strawberry",
      "cakes.opt.matcha": "Matcha",
      "cakes.opt.redvelvet": "Red Velvet",
      "cakes.opt.cream": "Cream",
      "cakes.opt.pink": "Pink",
      "cakes.opt.choco": "Choco",
      "cakes.opt.caramel": "Caramel",
      "cakes.opt.blueberry": "Blueberry",
      "cakes.opt.stars": "Stars",
      "cakes.opt.berries": "Berries",
      "cakes.opt.sprinkles": "Sprinkles",
      "cakes.opt.chocochips": "Choco Chips",
      "cakes.opt.pearls": "Sugar Pearls",
      "cakes.opt.cherry": "Cherry",
      "cakes.opt.candle": "Candle",
      "cakes.opt.flower": "Flower",
      "cakes.opt.macaron": "Macaron",
      "cakes.opt.crown_top": "Gold Crown",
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
      "rush.toggle": "Time Rush",
      "rush.title": "Time Rush Blitz",
      "rush.tag": "Arcade Blitz",
      "rush.desc": "75 non-stop seconds across cakes, quick Purble Shop, and pairs! Build combos and earn bonus time.",
      "rush.combo": "Combo",
      "rush.cleared": "Cleared",
      "rush.prompt": "Hurry! Clear as many challenges as you can before time runs out!",
      "rush.bonusTime": "⚡ +{s}s bonus!",
      "rush.penaltyTime": "💥 -{s}s!",
      "rush.over": "Time's up in Time Rush!",
      "rush.blitzShopTitle": "Quick Purble! Match the hidden traits!",
      "rush.blitzPairsTitle": "Quick Pairs! Match all 3 pairs!",
      "rush.blitzCakeTitle": "Quick Cake! Match the order!",
      "best": "Best",
      "tut.town.title": "Welcome to Purble Place 3D",
      "tut.town.body": "<p>Explore 4 modes in <strong>Purble Town</strong> with Blender-rendered 3D graphics:</p><ul><li><strong>Comfy Cakes:</strong> bake 3D cakes matching the order card.</li><li><strong>Purble Shop:</strong> deduce the hidden face behind the curtain.</li><li><strong>Purble Pairs:</strong> match all pairs before time runs out.</li><li><strong>⚡ Time Rush:</strong> toggle Time Rush in the top bar for timed arcade runs on any game, or play <strong>Time Rush Blitz</strong>!</li></ul><p>Collect Stars ★ to unlock new 3D shapes, flavors, and accessories!</p>",
      "tut.cakes.title": "How to play Comfy Cakes",
      "tut.cakes.body": "<p>Look at the <strong>Order Card</strong> and build the exact 3D cake using the 5 stations. In <strong>⚡ Time Rush</strong> mode you get 60s total and +7s per perfect cake!</p>",
      "tut.shop.title": "How to play Purble Shop",
      "tut.shop.body": "<p>A secret Purble is hiding behind the purple curtain. Pick Hat, Eyes, Nose, and Mouth and click Check. In <strong>⚡ Time Rush</strong> every solved Purble adds +12s!</p>",
      "tut.pairs.title": "How to play Purble Pairs",
      "tut.pairs.body": "<p>Flip two cards at a time to match all pairs. Clock = +12s, Eye = Sneak Peek! In <strong>⚡ Time Rush</strong> clearing a board immediately deals a new one with +15s!</p>",
      "tut.rush.title": "How to play Time Rush Blitz",
      "tut.rush.body": "<p>You have <strong>75 seconds</strong> to clear rapid-fire Cake, Pairs, and Purble Shop challenges! Each clear boosts your <strong>Combo (up to x5)</strong> and adds bonus seconds.</p>"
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
        this.tone(f, 0.16, "triangle", 0.13, i * 0.065);
      });
    }

    playError() {
      this.tone(220, 0.16, "sawtooth", 0.08, 0);
      this.tone(175, 0.2, "sawtooth", 0.08, 0.12);
    }

    playTick() {
      this.tone(880, 0.05, "sine", 0.06);
    }

    playShopClue(exact, warm, improved) {
      if (exact === 4) {
        this.playSuccess();
        return;
      }
      if (exact >= 2 || (improved && exact + warm >= 2)) {
        this.tone(587.33, 0.14, "sine", 0.14, 0);
        this.tone(739.99, 0.14, "sine", 0.14, 0.09);
        this.tone(880.0, 0.22, "triangle", 0.14, 0.18);
      } else if (exact >= 1 || warm >= 2) {
        this.tone(523.25, 0.14, "sine", 0.12, 0);
        this.tone(659.25, 0.18, "sine", 0.12, 0.1);
      } else {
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
    rushBest: 0,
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
    diff: "beginner",
    rushMode: false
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

  /* ==================== UNLOCKS & DATA ==================== */
  const CAKES_STATIONS = [
    {
      key: "shape",
      labelKey: "cakes.st.shape",
      options: [
        { id: "circle", labelKey: "cakes.opt.circle", color: "#d8b4fe", unlockStars: 0 },
        { id: "square", labelKey: "cakes.opt.square", color: "#93c5fd", unlockStars: 0 },
        { id: "heart", labelKey: "cakes.opt.heart", color: "#fda4af", unlockStars: 0 },
        { id: "star", labelKey: "cakes.opt.star", color: "#fde047", unlockStars: 2 },
        { id: "hexagon", labelKey: "cakes.opt.hexagon", color: "#6ee7b7", unlockStars: 5 }
      ]
    },
    {
      key: "batter",
      labelKey: "cakes.st.batter",
      options: [
        { id: "vanilla", labelKey: "cakes.opt.vanilla", color: "#f6d38b", unlockStars: 0 },
        { id: "chocolate", labelKey: "cakes.opt.chocolate", color: "#7c4a2d", unlockStars: 0 },
        { id: "strawberry", labelKey: "cakes.opt.strawberry", color: "#f48fb1", unlockStars: 0 },
        { id: "matcha", labelKey: "cakes.opt.matcha", color: "#84cc7e", unlockStars: 3 },
        { id: "redvelvet", labelKey: "cakes.opt.redvelvet", color: "#b91c3c", unlockStars: 6 }
      ]
    },
    {
      key: "icing",
      labelKey: "cakes.st.icing",
      options: [
        { id: "cream", labelKey: "cakes.opt.cream", color: "#fff8f0", unlockStars: 0 },
        { id: "pink", labelKey: "cakes.opt.pink", color: "#ff85b3", unlockStars: 0 },
        { id: "choco", labelKey: "cakes.opt.choco", color: "#5c3317", unlockStars: 0 },
        { id: "caramel", labelKey: "cakes.opt.caramel", color: "#e08a24", unlockStars: 3 },
        { id: "blueberry", labelKey: "cakes.opt.blueberry", color: "#7c6cf0", unlockStars: 6 }
      ]
    },
    {
      key: "topping",
      labelKey: "cakes.st.topping",
      options: [
        { id: "stars", labelKey: "cakes.opt.stars", color: "#fbbf24", unlockStars: 0 },
        { id: "berries", labelKey: "cakes.opt.berries", color: "#e11d48", unlockStars: 0 },
        { id: "sprinkles", labelKey: "cakes.opt.sprinkles", color: "#38bdf8", unlockStars: 0 },
        { id: "chocochips", labelKey: "cakes.opt.chocochips", color: "#3b1d0e", unlockStars: 4 },
        { id: "pearls", labelKey: "cakes.opt.pearls", color: "#e2e8f0", unlockStars: 7 }
      ]
    },
    {
      key: "garnish",
      labelKey: "cakes.st.garnish",
      options: [
        { id: "cherry", labelKey: "cakes.opt.cherry", color: "#ef4444", unlockStars: 0 },
        { id: "candle", labelKey: "cakes.opt.candle", color: "#f59e0b", unlockStars: 0 },
        { id: "flower", labelKey: "cakes.opt.flower", color: "#ec4899", unlockStars: 0 },
        { id: "macaron", labelKey: "cakes.opt.macaron", color: "#38bdf8", unlockStars: 4 },
        { id: "crown_top", labelKey: "cakes.opt.crown_top", color: "#fbbf24", unlockStars: 8 }
      ]
    }
  ];

  const SHOP_FEATURES = [
    {
      key: "hat",
      labelKey: "shop.cat.hat",
      options: [
        { id: "crown", family: "royal", unlockStars: 0 },
        { id: "beret", family: "cozy", unlockStars: 0 },
        { id: "cap", family: "sport", unlockStars: 0 },
        { id: "bow", family: "cozy", unlockStars: 0 },
        { id: "wizard", family: "royal", unlockStars: 0 },
        { id: "chef", family: "cozy", unlockStars: 2 },
        { id: "astro", family: "sport", unlockStars: 5 }
      ]
    },
    {
      key: "eyes",
      labelKey: "shop.cat.eyes",
      options: [
        { id: "classic", family: "round", unlockStars: 0 },
        { id: "starry", family: "bright", unlockStars: 0 },
        { id: "glasses", family: "round", unlockStars: 0 },
        { id: "wink", family: "bright", unlockStars: 0 },
        { id: "sleepy", family: "calm", unlockStars: 0 },
        { id: "heart_eyes", family: "bright", unlockStars: 3 },
        { id: "cyber", family: "calm", unlockStars: 6 }
      ]
    },
    {
      key: "nose",
      labelKey: "shop.cat.nose",
      options: [
        { id: "button", family: "small", unlockStars: 0 },
        { id: "round", family: "round", unlockStars: 0 },
        { id: "carrot", family: "long", unlockStars: 0 },
        { id: "heart", family: "small", unlockStars: 0 },
        { id: "clown", family: "round", unlockStars: 0 },
        { id: "star_nose", family: "small", unlockStars: 4 }
      ]
    },
    {
      key: "mouth",
      labelKey: "shop.cat.mouth",
      options: [
        { id: "smile", family: "happy", unlockStars: 0 },
        { id: "grin", family: "happy", unlockStars: 0 },
        { id: "mustache", family: "fancy", unlockStars: 0 },
        { id: "tongue", family: "playful", unlockStars: 0 },
        { id: "surprised", family: "playful", unlockStars: 0 },
        { id: "whistle", family: "playful", unlockStars: 4 },
        { id: "royal_beard", family: "fancy", unlockStars: 7 }
      ]
    }
  ];

  const PAIRS_ICONS = [
    { id: "cake", label: "Cake", unlockStars: 0 },
    { id: "purble", label: "Purble", unlockStars: 0 },
    { id: "crown", label: "Crown", unlockStars: 0 },
    { id: "cherry", label: "Cherry", unlockStars: 0 },
    { id: "star", label: "Star", unlockStars: 0 },
    { id: "cupcake", label: "Cupcake", unlockStars: 0 },
    { id: "donut", label: "Donut", unlockStars: 0 },
    { id: "cookie", label: "Cookie", unlockStars: 0 },
    { id: "candy", label: "Candy", unlockStars: 0 },
    { id: "flower", label: "Flower", unlockStars: 0 },
    { id: "diamond", label: "Diamond", unlockStars: 2 },
    { id: "moon", label: "Moon", unlockStars: 4 },
    { id: "trophy", label: "Trophy", unlockStars: 6 },
    { id: "rainbow", label: "Rainbow", unlockStars: 8 }
  ];

  const SPECIAL_TILES = {
    clock: { id: "clock", label: "+12s", bonus: "clock" },
    peek: { id: "peek", label: "Peek", bonus: "peek" }
  };

  function isUnlocked(item, stars = state.stats.stars) {
    return stars >= (item.unlockStars || 0);
  }

  function getAllUnlockables() {
    const list = [];
    CAKES_STATIONS.forEach((st) => {
      st.options.forEach((o) => {
        if (o.unlockStars > 0) {
          let thumb = `assets/3d/cake_base_${o.id}_vanilla.png`;
          if (st.key === "batter") thumb = `assets/3d/cake_base_circle_${o.id}.png`;
          if (st.key === "icing") thumb = `assets/3d/cake_icing_circle_${o.id}.png`;
          if (st.key === "topping") thumb = `assets/3d/cake_topping_${o.id}.png`;
          if (st.key === "garnish") thumb = `assets/3d/cake_garnish_${o.id}.png`;
          list.push({
            game: "cakes",
            name: t(o.labelKey),
            unlockStars: o.unlockStars,
            thumb
          });
        }
      });
    });
    SHOP_FEATURES.forEach((cat) => {
      cat.options.forEach((o) => {
        if (o.unlockStars > 0) {
          list.push({
            game: "shop",
            name: `${t(cat.labelKey)}: ${o.id.replace("_", " ")}`,
            unlockStars: o.unlockStars,
            thumb: `assets/3d/shop_btn_${cat.key}_${o.id}.png`
          });
        }
      });
    });
    PAIRS_ICONS.forEach((p) => {
      if (p.unlockStars > 0) {
        list.push({
          game: "pairs",
          name: p.label,
          unlockStars: p.unlockStars,
          thumb: `assets/3d/pair_${p.id}.png`
        });
      }
    });
    return list;
  }

  function updateUnlocksBadges() {
    const all = getAllUnlockables();
    const unlockedCount = all.filter((u) => isUnlocked(u)).length;
    const text = `${unlockedCount}/${all.length}`;
    const b1 = document.getElementById("unlocks-badge");
    const b2 = document.getElementById("town-unlocks-val");
    if (b1) b1.textContent = text;
    if (b2) b2.textContent = `🎁 ${text}`;
  }

  function awardStars(amount) {
    const prev = state.stats.stars;
    state.stats.stars += amount;
    saveStats(state.stats);
    updateTownStats();
    const newly = getAllUnlockables().filter((u) => u.unlockStars > prev && u.unlockStars <= state.stats.stars);
    return newly;
  }

  function formatUnlockNotice(newly) {
    if (!newly || !newly.length) return "";
    return `<p class="feedback-banner is-good">${t("unlocks.new")} <strong>${newly.map((u) => u.name).join(", ")}</strong></p>`;
  }

  function openUnlocksModal() {
    const all = getAllUnlockables();
    const groups = [
      { key: "cakes", title: t("cakes.title") },
      { key: "shop", title: t("shop.title") },
      { key: "pairs", title: t("pairs.title") }
    ];
    let html = `<p>${t("unlocks.desc")}</p><p><strong>${t("town.stars")}: ★ ${state.stats.stars}</strong></p>`;
    groups.forEach((g) => {
      const items = all.filter((u) => u.game === g.key);
      html += `<div class="unlocks-section"><h4>${g.title}</h4><div class="unlocks-grid">`;
      items.forEach((u) => {
        const ok = isUnlocked(u);
        html += `
          <div class="unlock-card ${ok ? "" : "locked"}">
            <img src="${u.thumb}" alt="" />
            <span>${u.name}</span>
            <span class="unlock-req">${ok ? "✅ " + t("unlocks.unlocked") : "🔒 " + t("unlocks.needStars", { n: u.unlockStars })}</span>
          </div>
        `;
      });
      html += `</div></div>`;
    });
    showModal(t("unlocks.title"), html);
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
    if (state.activeView === "rush") renderRushHUD();
  }

  function updateTownStats() {
    const bestLabel = t("best");
    document.getElementById("total-stars").textContent = `★ ${state.stats.stars}`;
    document.getElementById("best-cakes").textContent = `${bestLabel}: ${state.stats.cakesBest}`;
    document.getElementById("best-shop").textContent = `${bestLabel}: ${state.stats.shopBest}`;
    document.getElementById("best-pairs").textContent = `${bestLabel}: ${state.stats.pairsBest}`;
    const rushBestEl = document.getElementById("best-rush");
    if (rushBestEl) rushBestEl.textContent = `${bestLabel}: ${state.stats.rushBest}`;
    updateUnlocksBadges();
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
      pairs: ["tut.pairs.title", "tut.pairs.body"],
      rush: ["tut.rush.title", "tut.rush.body"]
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
    if (shopState.timerId) {
      clearInterval(shopState.timerId);
      shopState.timerId = null;
    }
    if (rushState.timerId) {
      clearInterval(rushState.timerId);
      rushState.timerId = null;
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
        titleEl.textContent = t("cakes.title") + (state.rushMode ? " ⚡" : "");
        subEl.textContent = t("cakes.tag");
        startCakesGame();
      } else if (viewName === "shop") {
        titleEl.textContent = t("shop.title") + (state.rushMode ? " ⚡" : "");
        subEl.textContent = t("shop.tag");
        startShopGame();
      } else if (viewName === "pairs") {
        titleEl.textContent = t("pairs.title") + (state.rushMode ? " ⚡" : "");
        subEl.textContent = t("pairs.tag");
        startPairsGame();
      } else if (viewName === "rush") {
        titleEl.textContent = t("rush.title");
        subEl.textContent = t("rush.tag");
        startRushBlitz();
      }
    }
  }

  function randomPick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /* ==================== 1. COMFY CAKES (BLENDER 3D) ==================== */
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

  function renderCake3D(cake) {
    const shape = cake.shape;
    const batter = cake.batter || "vanilla";
    const layers = [`<img src="assets/3d/cake_platter.png" class="stack-3d-layer" alt="" />`];

    if (shape) {
      layers.push(`<img src="assets/3d/cake_base_${shape}_${batter}.png" class="stack-3d-layer" alt="" />`);
      if (cake.icing) {
        layers.push(`<img src="assets/3d/cake_icing_${shape}_${cake.icing}.png" class="stack-3d-layer" alt="" />`);
      }
      if (cake.topping) {
        layers.push(`<img src="assets/3d/cake_topping_${cake.topping}.png" class="stack-3d-layer" alt="" />`);
      }
      if (cake.garnish) {
        layers.push(`<img src="assets/3d/cake_garnish_${cake.garnish}.png" class="stack-3d-layer" alt="" />`);
      }
    } else {
      layers.push(`<div class="stack-3d-placeholder">1. ${t("cakes.st.shape")}?</div>`);
    }

    return `<div class="stack-3d">${layers.join("")}</div>`;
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
    cakesState.totalOrders = state.rushMode ? "∞" : diffCfg.orders;
    cakesState.mistakes = 0;
    cakesState.maxMistakes = 3;

    if (state.rushMode) {
      cakesState.timeLeft = 60;
      const timerBadge = document.getElementById("cakes-timer-badge");
      timerBadge.classList.remove("hidden");
      timerBadge.textContent = `⚡ ${cakesState.timeLeft}s`;
      cakesState.timerId = setInterval(() => {
        cakesState.timeLeft--;
        timerBadge.textContent = `⚡ ${Math.max(0, cakesState.timeLeft)}s`;
        timerBadge.classList.toggle("rush-urgent", cakesState.timeLeft <= 10);
        if (cakesState.timeLeft <= 5 && cakesState.timeLeft > 0) audio.playTick();
        if (cakesState.timeLeft <= 0) {
          endCakesRush();
        }
      }, 1000);
    }

    nextCakeOrder();
  }

  function endCakesRush() {
    clearTimers();
    audio.playError();
    const starsEarned = Math.max(1, Math.floor(cakesState.score / 500));
    const newly = cakesState.score > 0 ? awardStars(starsEarned) : [];
    if (cakesState.score > state.stats.cakesBest) {
      state.stats.cakesBest = cakesState.score;
      saveStats(state.stats);
    }
    showModal(
      `${t("cakes.title")} ⚡`,
      `<p>${t("rush.over")}</p><p><strong>${t("hud.score")}: ${cakesState.score}</strong></p>${formatUnlockNotice(newly)}`,
      [
        { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
        { label: t("action.playAgain"), cls: "btn-primary", onClick: startCakesGame }
      ]
    );
  }

  function nextCakeOrder() {
    if (!state.rushMode && cakesState.timerId) {
      clearInterval(cakesState.timerId);
      cakesState.timerId = null;
    }

    const target = {};
    CAKES_STATIONS.forEach((st) => {
      const avail = st.options.filter((o) => isUnlocked(o));
      target[st.key] = randomPick(avail).id;
    });
    cakesState.target = target;
    cakesState.current = {
      shape: null,
      batter: null,
      icing: null,
      topping: null,
      garnish: null
    };

    const timerBadge = document.getElementById("cakes-timer-badge");
    if (!state.rushMode) {
      const timeLimit = state.diff === "beginner" ? 0 : state.diff === "intermediate" ? 35 : 24;
      cakesState.timeLeft = timeLimit;
      timerBadge.classList.remove("rush-urgent");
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
    }

    setFeedback("cakes-feedback", t("cakes.ready"));
    renderCakesUI();
  }

  function renderCakesUI() {
    document.getElementById("cakes-score").textContent = cakesState.score;
    document.getElementById("cakes-streak").textContent = cakesState.streak;
    document.getElementById("cakes-order-num").textContent = state.rushMode
      ? `${cakesState.orderIndex} ⚡`
      : `${cakesState.orderIndex} / ${cakesState.totalOrders}`;
    const heartsLeft = Math.max(0, cakesState.maxMistakes - cakesState.mistakes);
    document.getElementById("cakes-hearts").textContent = state.rushMode
      ? "⚡ -5s"
      : "❤️".repeat(heartsLeft) + "🤍".repeat(cakesState.mistakes);

    document.getElementById("cakes-target-svg").innerHTML = renderCake3D(cakesState.target);
    document.getElementById("cakes-live-svg").innerHTML = renderCake3D(cakesState.current);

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
        const unlocked = isUnlocked(opt);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
          "option-btn" +
          (cakesState.current[st.key] === opt.id ? " selected" : "") +
          (unlocked ? "" : " locked");
        btn.disabled = !unlocked;
        btn.innerHTML = `<span class="swatch" style="background:${opt.color}"></span><span>${t(opt.labelKey)}</span>${unlocked ? "" : `<span class="lock-tag">🔒 ${opt.unlockStars}★</span>`}`;
        if (unlocked) {
          btn.addEventListener("click", () => {
            cakesState.current[st.key] = opt.id;
            audio.playPop();
            const liveBox = document.getElementById("cakes-live-svg");
            liveBox.classList.add("bump");
            setTimeout(() => liveBox.classList.remove("bump"), 160);
            renderCakesUI();
          });
        }
        optsDiv.appendChild(btn);
      });
      card.appendChild(optsDiv);
      stationsEl.appendChild(card);
    });
  }

  function handleCakeMistake(msg) {
    cakesState.streak = 0;
    audio.playError();

    if (state.rushMode) {
      cakesState.timeLeft = Math.max(1, cakesState.timeLeft - 5);
      setFeedback("cakes-feedback", `${msg} (${t("rush.penaltyTime", { s: 5 })})`, "bad");
      renderCakesUI();
      return;
    }

    cakesState.mistakes++;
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

    if (!state.rushMode && cakesState.timerId) {
      clearInterval(cakesState.timerId);
      cakesState.timerId = null;
    }
    cakesState.streak++;
    const mult = state.rushMode ? Math.min(5, cakesState.streak) : 1;
    const bonus = (100 + cakesState.streak * 25 + (state.rushMode ? 0 : cakesState.timeLeft * 3)) * mult;
    cakesState.score += bonus;
    audio.playSuccess();

    if (state.rushMode) {
      cakesState.timeLeft += 7;
      cakesState.orderIndex++;
      setFeedback("cakes-feedback", `${t("cakes.perfect")} +${bonus} (${t("rush.bonusTime", { s: 7 })})`, "good");
      nextCakeOrder();
      return;
    }

    setFeedback("cakes-feedback", `${t("cakes.perfect")} +${bonus}`, "good");

    if (cakesState.orderIndex >= cakesState.totalOrders) {
      const starsEarned = state.diff === "advanced" ? 3 : state.diff === "intermediate" ? 2 : 1;
      if (cakesState.score > state.stats.cakesBest) {
        state.stats.cakesBest = cakesState.score;
      }
      const newly = awardStars(starsEarned);
      renderCakesUI();
      showModal(
        t("cakes.title"),
        `<p>${t("cakes.shiftDone")}</p><p><strong>${t("hud.score")}: ${cakesState.score}</strong></p>${formatUnlockNotice(newly)}`,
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

  /* ==================== 2. PURBLE SHOP (BLENDER 3D) ==================== */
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
    revealed: false,
    timeLeft: 0,
    timerId: null
  };

  function renderPurble3D(face) {
    return `
      <div class="stack-3d">
        <img src="assets/3d/purble_body.png" class="stack-3d-layer" alt="" />
        <img src="assets/3d/shop_hat_${face.hat}.png" class="stack-3d-layer" alt="" />
        <img src="assets/3d/shop_eyes_${face.eyes}.png" class="stack-3d-layer" alt="" />
        <img src="assets/3d/shop_nose_${face.nose}.png" class="stack-3d-layer" alt="" />
        <img src="assets/3d/shop_mouth_${face.mouth}.png" class="stack-3d-layer" alt="" />
      </div>
    `;
  }

  function startShopGame() {
    clearTimers();
    shopState.score = 0;
    shopState.round = 1;
    if (state.rushMode) {
      shopState.timeLeft = 60;
      shopState.timerId = setInterval(() => {
        shopState.timeLeft--;
        const guessesEl = document.getElementById("shop-guesses");
        if (guessesEl) guessesEl.textContent = `⚡ ${Math.max(0, shopState.timeLeft)}s`;
        if (shopState.timeLeft <= 5 && shopState.timeLeft > 0) audio.playTick();
        if (shopState.timeLeft <= 0) {
          clearTimers();
          audio.playError();
          const starsEarned = Math.max(1, Math.floor(shopState.score / 500));
          const newly = shopState.score > 0 ? awardStars(starsEarned) : [];
          if (shopState.score > state.stats.shopBest) {
            state.stats.shopBest = shopState.score;
            saveStats(state.stats);
          }
          showModal(
            `${t("shop.title")} ⚡`,
            `<p>${t("rush.over")}</p><p><strong>${t("hud.score")}: ${shopState.score}</strong></p>${formatUnlockNotice(newly)}`,
            [
              { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
              { label: t("action.playAgain"), cls: "btn-primary", onClick: startShopGame }
            ]
          );
        }
      }, 1000);
    }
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
      const avail = cat.options.filter((o) => isUnlocked(o));
      secret[cat.key] = randomPick(avail).id;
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
    document.getElementById("shop-guesses").textContent = state.rushMode
      ? `⚡ ${Math.max(0, shopState.timeLeft)}s`
      : `${shopState.guessesUsed} / ${shopState.maxGuesses}`;
    document.getElementById("shop-warmth-fill").style.width = `${shopState.warmth}%`;

    const curtain = document.getElementById("shop-curtain");
    curtain.classList.toggle("revealed", shopState.revealed);
    document.getElementById("shop-secret-svg").innerHTML = renderPurble3D(shopState.secret);
    document.getElementById("shop-player-svg").innerHTML = renderPurble3D(shopState.guess);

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

    const pickersEl = document.getElementById("shop-pickers");
    pickersEl.innerHTML = "";
    SHOP_FEATURES.forEach((cat) => {
      const card = document.createElement("div");
      card.className = "picker-card";
      card.innerHTML = `<h4>${t(cat.labelKey)}</h4>`;
      const grid = document.createElement("div");
      grid.className = "picker-grid";
      cat.options.forEach((opt) => {
        const unlocked = isUnlocked(opt);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
          "trait-btn" +
          (shopState.guess[cat.key] === opt.id ? " selected" : "") +
          (unlocked ? "" : " locked");
        btn.disabled = !unlocked;
        btn.title = unlocked ? opt.id : `${opt.id} (${opt.unlockStars}★)`;
        btn.innerHTML = `<img src="assets/3d/shop_btn_${cat.key}_${opt.id}.png" alt="" />${unlocked ? "" : `<span class="lock-tag">${opt.unlockStars}★</span>`}`;
        if (unlocked) {
          btn.addEventListener("click", () => {
            if (shopState.revealed) return;
            shopState.guess[cat.key] = opt.id;
            audio.playPop();
            renderShopUI();
          });
        }
        grid.appendChild(btn);
      });
      card.appendChild(grid);
      pickersEl.appendChild(card);
    });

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
      const pts = 200 + Math.max(0, shopState.maxGuesses - shopState.guessesUsed) * 50;
      shopState.score += pts;

      if (state.rushMode) {
        shopState.timeLeft += 12;
        shopState.round++;
        setFeedback("shop-feedback", `${t("shop.fb.win")} +${pts} (${t("rush.bonusTime", { s: 12 })})`, "good");
        renderShopUI();
        setTimeout(nextShopRound, 900);
        return;
      }

      if (shopState.score > state.stats.shopBest) {
        state.stats.shopBest = shopState.score;
      }
      const newly = awardStars(1);
      setFeedback("shop-feedback", `${t("shop.fb.win")} +${pts}`, "good");
      renderShopUI();
      setTimeout(() => {
        showModal(
          t("shop.title"),
          `<p>${t("shop.fb.win")}</p><p><strong>${t("hud.score")}: ${shopState.score}</strong></p>${formatUnlockNotice(newly)}`,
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

    if (!state.rushMode && shopState.guessesUsed >= shopState.maxGuesses) {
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

  /* ==================== 3. PURBLE PAIRS (BLENDER 3D) ==================== */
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

  function dealPairsBoard() {
    const cfg = {
      beginner: { cols: 4, normalPairs: 4, specials: ["clock", "peek"], time: 65 },
      intermediate: { cols: 4, normalPairs: 6, specials: ["clock", "peek"], time: 75 },
      advanced: { cols: 6, normalPairs: 10, specials: ["clock", "peek"], time: 95 }
    }[state.diff];

    pairsState.cols = cfg.cols;
    pairsState.matchedPairs = 0;
    pairsState.flipped = [];
    pairsState.lock = false;

    const avail = PAIRS_ICONS.filter((p) => isUnlocked(p));
    const chosen = shuffle(avail).slice(0, cfg.normalPairs);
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
    renderPairsGrid();
    renderPairsHUD();
    return cfg.time;
  }

  function startPairsGame() {
    clearTimers();
    pairsState.score = 0;
    pairsState.moves = 0;
    const baseTime = dealPairsBoard();
    pairsState.timeLeft = state.rushMode ? 50 : baseTime;
    setFeedback("pairs-feedback", t("pairs.prompt"));
    renderPairsHUD();

    pairsState.timerId = setInterval(() => {
      pairsState.timeLeft--;
      renderPairsHUD();
      if (pairsState.timeLeft <= 5 && pairsState.timeLeft > 0) audio.playTick();
      if (pairsState.timeLeft <= 0) {
        clearTimers();
        audio.playError();
        setFeedback("pairs-feedback", t("pairs.lose"), "bad");
        const newly =
          state.rushMode && pairsState.score > 0
            ? awardStars(Math.max(1, Math.floor(pairsState.score / 600)))
            : [];
        if (state.rushMode && pairsState.score > state.stats.pairsBest) {
          state.stats.pairsBest = pairsState.score;
          saveStats(state.stats);
        }
        showModal(
          t("pairs.title") + (state.rushMode ? " ⚡" : ""),
          `<p>${state.rushMode ? t("rush.over") : t("pairs.lose")}</p><p><strong>${t("hud.score")}: ${pairsState.score}</strong></p>${formatUnlockNotice(newly)}`,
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
    const timeEl = document.getElementById("pairs-time");
    timeEl.textContent = `${Math.max(0, pairsState.timeLeft)}s`;
    timeEl.classList.toggle("rush-urgent", pairsState.timeLeft <= 10);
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
            <img src="assets/3d/pair_${card.id}.png" class="pair-3d-img" alt="" />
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
        if (state.rushMode) {
          pairsState.timeLeft += 15;
          pairsState.score += 200;
          audio.playSuccess();
          setFeedback("pairs-feedback", `${t("pairs.win")} (${t("rush.bonusTime", { s: 15 })})`, "good");
          setTimeout(dealPairsBoard, 550);
          return;
        }

        clearTimers();
        const timeBonus = pairsState.timeLeft * 10;
        pairsState.score += timeBonus;
        const starsEarned = state.diff === "advanced" ? 3 : state.diff === "intermediate" ? 2 : 1;
        if (pairsState.score > state.stats.pairsBest) {
          state.stats.pairsBest = pairsState.score;
        }
        const newly = awardStars(starsEarned);
        renderPairsHUD();
        audio.playSuccess();
        setFeedback("pairs-feedback", `${t("pairs.win")} +${timeBonus}`, "good");
        setTimeout(() => {
          showModal(
            t("pairs.title"),
            `<p>${t("pairs.win")}</p><p><strong>${t("hud.score")}: ${pairsState.score}</strong></p>${formatUnlockNotice(newly)}`,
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
      }, 680);
      renderPairsHUD();
    }
  }

  /* ==================== 4. TIME RUSH BLITZ ==================== */
  const rushState = {
    score: 0,
    timeLeft: 75,
    maxTime: 75,
    combo: 1,
    cleared: 0,
    modeIdx: 0,
    timerId: null,
    mini: {}
  };

  function startRushBlitz() {
    clearTimers();
    rushState.score = 0;
    rushState.timeLeft = 75;
    rushState.maxTime = 75;
    rushState.combo = 1;
    rushState.cleared = 0;
    rushState.modeIdx = 0;
    setFeedback("rush-feedback", t("rush.prompt"));
    renderRushHUD();
    nextRushChallenge();

    rushState.timerId = setInterval(() => {
      rushState.timeLeft--;
      renderRushHUD();
      if (rushState.timeLeft <= 7 && rushState.timeLeft > 0) audio.playTick();
      if (rushState.timeLeft <= 0) {
        clearTimers();
        audio.playError();
        const starsEarned = rushState.cleared >= 2 ? Math.max(1, Math.floor(rushState.score / 600)) : 0;
        const newly = starsEarned > 0 ? awardStars(starsEarned) : [];
        if (rushState.score > state.stats.rushBest) {
          state.stats.rushBest = rushState.score;
          saveStats(state.stats);
        }
        showModal(
          t("rush.title"),
          `<p>${t("rush.over")}</p><p><strong>${t("hud.score")}: ${rushState.score}</strong> • ${t("rush.cleared")}: ${rushState.cleared}</p>${formatUnlockNotice(newly)}`,
          [
            { label: t("action.town"), cls: "btn-secondary", onClick: () => switchView("town") },
            { label: t("action.playAgain"), cls: "btn-primary", onClick: startRushBlitz }
          ]
        );
      }
    }, 1000);
  }

  function renderRushHUD() {
    document.getElementById("rush-score").textContent = rushState.score;
    const timeEl = document.getElementById("rush-time");
    timeEl.textContent = `${Math.max(0, rushState.timeLeft)}s`;
    timeEl.classList.toggle("rush-urgent", rushState.timeLeft <= 12);
    document.getElementById("rush-combo").textContent = `x${rushState.combo}`;
    document.getElementById("rush-cleared").textContent = rushState.cleared;
    const pct = Math.max(0, Math.min(100, (rushState.timeLeft / rushState.maxTime) * 100));
    document.getElementById("rush-timer-bar").style.width = `${pct}%`;
  }

  function rushWinChallenge(bonusSecs, basePts) {
    const pts = basePts * rushState.combo;
    rushState.score += pts;
    rushState.cleared++;
    rushState.combo = Math.min(5, rushState.combo + 1);
    rushState.timeLeft = Math.min(rushState.maxTime, rushState.timeLeft + bonusSecs);
    audio.playSuccess();
    setFeedback("rush-feedback", `+${pts} (${t("rush.bonusTime", { s: bonusSecs })})`, "good");
    renderRushHUD();
    rushState.modeIdx = (rushState.modeIdx + 1) % 3;
    setTimeout(nextRushChallenge, 320);
  }

  function nextRushChallenge() {
    const mode = rushState.modeIdx;
    if (mode === 0) initRushCake();
    else if (mode === 1) initRushPairs();
    else initRushShop();
  }

  function initRushCake() {
    const target = {};
    CAKES_STATIONS.forEach((st) => {
      target[st.key] = randomPick(st.options.filter((o) => isUnlocked(o))).id;
    });
    // Pre-fill shape & batter so player rapidly picks icing, topping, garnish
    const current = { shape: target.shape, batter: target.batter, icing: null, topping: null, garnish: null };
    rushState.mini = { type: "cake", target, current };
    renderRushCake();
  }

  function renderRushCake() {
    const { target, current } = rushState.mini;
    const stage = document.getElementById("rush-stage");
    stage.innerHTML = `
      <div class="rush-mini-header">
        <span>🎂 ${t("rush.blitzCakeTitle")}</span>
        <button id="rush-cake-send" class="btn btn-success" type="button">${t("cakes.send")}</button>
      </div>
      <div class="cakes-layout">
        <div class="order-card-panel">
          <div class="cake-preview-box target-box">${renderCake3D(target)}</div>
        </div>
        <div class="conveyor-panel">
          <div class="conveyor-stage">
            <div class="cake-preview-box live-box">${renderCake3D(current)}</div>
            <div class="conveyor-belt"><div class="belt-stripes"></div></div>
          </div>
        </div>
        <div id="rush-cake-stations" class="stations-grid"></div>
      </div>
    `;

    const stEl = document.getElementById("rush-cake-stations");
    CAKES_STATIONS.slice(2).forEach((st, i) => {
      const card = document.createElement("div");
      card.className = "station-card";
      card.innerHTML = `<div class="station-title"><span class="station-num">${i + 3}</span>${t(st.labelKey)}</div>`;
      const opts = document.createElement("div");
      opts.className = "station-options";
      st.options.filter((o) => isUnlocked(o)).forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-btn" + (current[st.key] === opt.id ? " selected" : "");
        btn.innerHTML = `<span class="swatch" style="background:${opt.color}"></span><span>${t(opt.labelKey)}</span>`;
        btn.addEventListener("click", () => {
          current[st.key] = opt.id;
          audio.playPop();
          renderRushCake();
        });
        opts.appendChild(btn);
      });
      card.appendChild(opts);
      stEl.appendChild(card);
    });

    document.getElementById("rush-cake-send").addEventListener("click", () => {
      const ok = CAKES_STATIONS.every((st) => current[st.key] === target[st.key]);
      if (ok) {
        rushWinChallenge(8, 120);
      } else {
        rushState.combo = 1;
        rushState.timeLeft = Math.max(1, rushState.timeLeft - 4);
        audio.playError();
        setFeedback("rush-feedback", t("rush.penaltyTime", { s: 4 }), "bad");
        renderRushHUD();
      }
    });
  }

  function initRushPairs() {
    const avail = PAIRS_ICONS.filter((p) => isUnlocked(p));
    const chosen = shuffle(avail).slice(0, 3);
    const cards = shuffle([...chosen, ...chosen]).map((item, idx) => ({
      uid: idx,
      ...item,
      flipped: false,
      matched: false
    }));
    rushState.mini = { type: "pairs", cards, flipped: [], lock: false, matched: 0 };
    renderRushPairs();
  }

  function renderRushPairs() {
    const stage = document.getElementById("rush-stage");
    stage.innerHTML = `
      <div class="rush-mini-header"><span>🃏 ${t("rush.blitzPairsTitle")}</span><span>${rushState.mini.matched} / 3</span></div>
      <div id="rush-pairs-grid" class="pairs-grid" style="grid-template-columns: repeat(3, 1fr); max-width: 460px;"></div>
    `;
    const grid = document.getElementById("rush-pairs-grid");
    rushState.mini.cards.forEach((card, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pair-card" + (card.flipped ? " flipped" : "") + (card.matched ? " matched" : "");
      btn.innerHTML = `
        <div class="pair-card-inner">
          <div class="pair-face pair-back">★</div>
          <div class="pair-face pair-front">
            <img src="assets/3d/pair_${card.id}.png" class="pair-3d-img" alt="" />
            <span class="pair-label">${card.label}</span>
          </div>
        </div>
      `;
      btn.addEventListener("click", () => {
        const m = rushState.mini;
        if (m.lock || card.flipped || card.matched) return;
        card.flipped = true;
        m.flipped.push(idx);
        audio.playFlip();
        renderRushPairs();
        if (m.flipped.length < 2) return;
        const [a, b] = m.flipped;
        if (m.cards[a].id === m.cards[b].id) {
          m.cards[a].matched = true;
          m.cards[b].matched = true;
          m.matched++;
          m.flipped = [];
          audio.playMatch();
          renderRushPairs();
          if (m.matched >= 3) rushWinChallenge(9, 130);
        } else {
          m.lock = true;
          setTimeout(() => {
            m.cards[a].flipped = false;
            m.cards[b].flipped = false;
            m.flipped = [];
            m.lock = false;
            renderRushPairs();
          }, 520);
        }
      });
      grid.appendChild(btn);
    });
  }

  function initRushShop() {
    // Quick Purble Match: show target Purble, match hat & eyes!
    const secret = {};
    SHOP_FEATURES.forEach((cat) => {
      secret[cat.key] = randomPick(cat.options.filter((o) => isUnlocked(o))).id;
    });
    const guess = { ...secret, hat: SHOP_FEATURES[0].options[0].id, eyes: SHOP_FEATURES[1].options[0].id };
    if (guess.hat === secret.hat) guess.hat = SHOP_FEATURES[0].options[1].id;
    rushState.mini = { type: "shop", secret, guess };
    renderRushShop();
  }

  function renderRushShop() {
    const { secret, guess } = rushState.mini;
    const stage = document.getElementById("rush-stage");
    stage.innerHTML = `
      <div class="rush-mini-header">
        <span>🎭 ${t("rush.blitzShopTitle")}</span>
        <button id="rush-shop-check" class="btn btn-success" type="button">${t("shop.check")}</button>
      </div>
      <div class="rush-shop-grid">
        <div class="guess-box">
          <div class="curtain-header">${t("shop.mystery")}</div>
          <div class="purble-avatar">${renderPurble3D(secret)}</div>
        </div>
        <div>
          <div class="guess-box" style="margin-bottom:10px;">
            <div class="curtain-header">${t("shop.yourGuess")}</div>
            <div class="purble-avatar">${renderPurble3D(guess)}</div>
          </div>
          <div id="rush-shop-pickers" class="shop-pickers" style="grid-template-columns: repeat(2, 1fr);"></div>
        </div>
      </div>
    `;

    const pEl = document.getElementById("rush-shop-pickers");
    SHOP_FEATURES.slice(0, 2).forEach((cat) => {
      const card = document.createElement("div");
      card.className = "picker-card";
      card.innerHTML = `<h4>${t(cat.labelKey)}</h4>`;
      const grid = document.createElement("div");
      grid.className = "picker-grid";
      cat.options.filter((o) => isUnlocked(o)).forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "trait-btn" + (guess[cat.key] === opt.id ? " selected" : "");
        btn.innerHTML = `<img src="assets/3d/shop_btn_${cat.key}_${opt.id}.png" alt="" />`;
        btn.addEventListener("click", () => {
          guess[cat.key] = opt.id;
          audio.playPop();
          renderRushShop();
        });
        grid.appendChild(btn);
      });
      card.appendChild(grid);
      pEl.appendChild(card);
    });

    document.getElementById("rush-shop-check").addEventListener("click", () => {
      if (guess.hat === secret.hat && guess.eyes === secret.eyes) {
        rushWinChallenge(8, 120);
      } else {
        rushState.combo = 1;
        rushState.timeLeft = Math.max(1, rushState.timeLeft - 4);
        audio.playError();
        setFeedback("rush-feedback", t("rush.penaltyTime", { s: 4 }), "bad");
        renderRushHUD();
      }
    });
  }

  /* ==================== INIT & EVENTS ==================== */
  function init() {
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

    const rushToggle = document.getElementById("btn-rush-toggle");
    if (rushToggle) {
      rushToggle.addEventListener("click", () => {
        state.rushMode = !state.rushMode;
        rushToggle.classList.toggle("active", state.rushMode);
        rushToggle.setAttribute("aria-pressed", String(state.rushMode));
        audio.playPop();
        if (state.activeView === "cakes" || state.activeView === "shop" || state.activeView === "pairs") {
          switchView(state.activeView);
        }
      });
    }

    document.getElementById("btn-unlocks")?.addEventListener("click", () => {
      audio.playPop();
      openUnlocksModal();
    });
    document.getElementById("town-unlocks-chip")?.addEventListener("click", () => {
      audio.playPop();
      openUnlocksModal();
    });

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

    document.getElementById("cakes-reset-btn").addEventListener("click", () => {
      cakesState.current = { shape: null, batter: null, icing: null, topping: null, garnish: null };
      audio.playPop();
      renderCakesUI();
    });
    document.getElementById("cakes-send-btn").addEventListener("click", submitCakeOrder);
    document.getElementById("shop-check-btn").addEventListener("click", checkShopGuess);

    document.getElementById("modal-close").addEventListener("click", closeModal);
    document.getElementById("modal-backdrop").addEventListener("click", (e) => {
      if (e.target === e.currentTarget) closeModal();
    });

    applyI18n();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
