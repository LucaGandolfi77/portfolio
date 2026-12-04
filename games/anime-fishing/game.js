/* ===== Sakura Tide — Anime Fishing =====
   Self-contained offline-ready PWA game. */

(() => {
  "use strict";

  // Register Service Worker for offline PWA support
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  const STORAGE_KEY = "sakura_tide_save_v1";

  // ===== Bilingual Dictionary =====
  const I18N = {
    en: {
      navSpots: "Spots",
      navShop: "Shop",
      navDex: "Fishopedia",
      reelTitle: "REEL IN!",
      reelHint: "Hold Space / Touch",
      catchProgress: "Catch",
      lineTension: "Tension",
      weightLabel: "Weight",
      lengthLabel: "Length",
      rewardLabel: "Reward",
      continueBtn: "Continue",
      spotsTitle: "Fishing Spots",
      shopTitle: "Tackle & Shrine Shop",
      rodsTab: "Rods",
      luresTab: "Lures",
      dexTitle: "Fishopedia",
      tutTitle: "Welcome to Sakura Tide!",
      tut1Title: "Cast & Watch for !",
      tut1Desc: "Press Space or tap to cast your bobber. When the anime ! bubble pops up, tap immediately to hook!",
      tut2Title: "Master the Reel Gauge",
      tut2Desc: "Hold Space or touch to raise the sweet-spot zone. Keep the fish inside without letting Tension hit 100%!",
      tut3Title: "Explore & Collect 24 Spirits",
      tut3Desc: "Earn Yen to upgrade rods & lures, unlock 4 scenic spots, and complete your Fishopedia.",
      tutStartBtn: "Start Fishing!",
      castBtn: "Cast Line",
      waitingBtn: "Waiting...",
      hookBtn: "HOOK NOW!",
      reelBtn: "HOLD TO REEL",
      toastIdle: "Press Space or tap to cast your line!",
      toastCasting: "Casting into the shimmering tide...",
      toastWaiting: "Watch the bobber closely...",
      toastBite: "BITE! Tap or press Space right now!",
      toastTooEarly: "Too early! Wait for the ! bubble.",
      toastMissed: "It slipped away! Try reacting faster.",
      toastSnapped: "The line snapped! Ease up when tension is red.",
      toastReeling: "Hold Space or Touch to keep the fish in the green zone!",
      travelBtn: "Travel Here",
      currentSpot: "Current Spot",
      unlockBtn: "Unlock",
      equipBtn: "Equip",
      equippedBtn: "Equipped",
      buyBtn: "Buy",
      allFilter: "All",
      caughtCount: "Caught",
      unknownFish: "???",
      unknownLore: "Cast your line in this spot to discover this species.",
      bestRank: "Best",
      sweetStat: "Sweet Spot",
      controlStat: "Control",
      speedStat: "Bite Speed",
      luckStat: "Rare Luck",
      rarity: {
        common: "Common",
        uncommon: "Uncommon",
        rare: "Rare",
        mythic: "Mythic"
      }
    },
    it: {
      navSpots: "Luoghi",
      navShop: "Negozio",
      navDex: "Pescipedia",
      reelTitle: "RECUPERA!",
      reelHint: "Tieni Spazio / Tocco",
      catchProgress: "Presa",
      lineTension: "Tensione",
      weightLabel: "Peso",
      lengthLabel: "Lunghezza",
      rewardLabel: "Ricompensa",
      continueBtn: "Continua",
      spotsTitle: "Luoghi di Pesca",
      shopTitle: "Bottega del Pescatore",
      rodsTab: "Canne",
      luresTab: "Esche",
      dexTitle: "Pescipedia",
      tutTitle: "Benvenuto in Sakura Tide!",
      tut1Title: "Lancia e osserva il !",
      tut1Desc: "Premi Spazio o tocca per lanciare. Quando appare la nuvoletta !, tocca subito per ferrare!",
      tut2Title: "Controlla il Mulinello",
      tut2Desc: "Tieni premuto Spazio o il dito per alzare la zona verde. Tieni dentro il pesce senza far salire la Tensione al 100%!",
      tut3Title: "Esplora e Colleziona 24 Spiriti",
      tut3Desc: "Guadagna Yen per potenziare canne ed esche, sblocca 4 scenari e completa la Pescipedia.",
      tutStartBtn: "Inizia a Pescare!",
      castBtn: "Lancia Lenza",
      waitingBtn: "In attesa...",
      hookBtn: "FERRA ORA!",
      reelBtn: "TIENI PER TIRARE",
      toastIdle: "Premi Spazio o tocca per lanciare la lenza!",
      toastCasting: "Lancio tra le onde luminose...",
      toastWaiting: "Osserva attentamente il galleggiante...",
      toastBite: "ABBOCCA! Tocca o premi Spazio subito!",
      toastTooEarly: "Troppo presto! Aspetta la nuvoletta !.",
      toastMissed: "È scappato! Reagisci più velocemente.",
      toastSnapped: "La lenza si è spezzata! Rilascia quando la tensione è rossa.",
      toastReeling: "Tieni premuto per mantenere il pesce nella zona verde!",
      travelBtn: "Vai Qui",
      currentSpot: "Luogo Attuale",
      unlockBtn: "Sblocca",
      equipBtn: "Equipaggia",
      equippedBtn: "Equipaggiato",
      buyBtn: "Acquista",
      allFilter: "Tutti",
      caughtCount: "Presi",
      unknownFish: "???",
      unknownLore: "Pesca in questo luogo per scoprire questa specie.",
      bestRank: "Record",
      sweetStat: "Zona Verde",
      controlStat: "Controllo",
      speedStat: "Velocità",
      luckStat: "Fortuna",
      rarity: {
        common: "Comune",
        uncommon: "Non Comune",
        rare: "Raro",
        mythic: "Mitico"
      }
    }
  };

  // ===== 4 Scenic Spots =====
  const SPOTS = [
    {
      id: "sakura_pier",
      nameEn: "Sakura Pier",
      nameIt: "Molo dei Ciliegi",
      descEn: "A tranquil wooden pier beneath blooming cherry blossoms and a vermilion torii gate.",
      descIt: "Un molo tranquillo sotto i ciliegi in fiore e un portale torii vermiglio.",
      cost: 0,
      skyTop: "#36214d",
      skyMid: "#ff8fb1",
      skyBot: "#ffd6a5",
      waterTop: "#548cb8",
      waterBot: "#1f3a60",
      mountain: "#5c4270",
      accent: "#ffb3c6",
      banner: "linear-gradient(135deg, #36214d, #ff8fb1)"
    },
    {
      id: "bamboo_river",
      nameEn: "Bamboo River",
      nameIt: "Fiume di Bambù",
      descEn: "Misty emerald waters framed by towering bamboo groves and mossy stone lanterns.",
      descIt: "Acque color giada avvolte dalla nebbia, tra alti bambù e lanterne di pietra.",
      cost: 250,
      skyTop: "#1f4037",
      skyMid: "#7ec8a3",
      skyBot: "#f6e7b4",
      waterTop: "#3b8d80",
      waterBot: "#184644",
      mountain: "#2c5e54",
      accent: "#d9f99d",
      banner: "linear-gradient(135deg, #1f4037, #7ec8a3)"
    },
    {
      id: "coral_cove",
      nameEn: "Coral Cove",
      nameIt: "Baia dei Coralli",
      descEn: "Sunlit turquoise tides washing past coastal sea stacks and sparkling coral reefs.",
      descIt: "Maree turchesi baciate dal sole tra faraglioni costieri e coralli scintillanti.",
      cost: 700,
      skyTop: "#1a537d",
      skyMid: "#5cc8ff",
      skyBot: "#ffe5b4",
      waterTop: "#2ec4b6",
      waterBot: "#145374",
      mountain: "#326c88",
      accent: "#ffd166",
      banner: "linear-gradient(135deg, #1a537d, #2ec4b6)"
    },
    {
      id: "starlight_abyss",
      nameEn: "Starlight Abyss",
      nameIt: "Abisso Stellato",
      descEn: "A mystic midnight shrine where aurora ribbons and sea spirits dance beneath the moon.",
      descIt: "Un santuario notturno mistico dove aurore e spiriti marini danzano sotto la luna.",
      cost: 1600,
      skyTop: "#0e0b24",
      skyMid: "#2b1d52",
      skyBot: "#6b3fa0",
      waterTop: "#27235c",
      waterBot: "#0b0920",
      mountain: "#1b143b",
      accent: "#c77dff",
      banner: "linear-gradient(135deg, #0e0b24, #6b3fa0)"
    }
  ];

  // ===== Rods & Lures =====
  const RODS = [
    {
      id: "bamboo_pole",
      nameEn: "Bamboo Pole",
      nameIt: "Canna di Bambù",
      descEn: "A humble, reliable rod carved by the village elder.",
      descIt: "Una canna semplice e affidabile intagliata dall'anziano del villaggio.",
      cost: 0,
      sweetBonus: 0,
      tensionResist: 1.0
    },
    {
      id: "sakura_carbon",
      nameEn: "Sakura Carbon",
      nameIt: "Carbonio Sakura",
      descEn: "Lightweight pink-lacquered rod with a wider sweet spot.",
      descIt: "Canna leggera laccata rosa con zona verde più ampia.",
      cost: 220,
      sweetBonus: 0.06,
      tensionResist: 1.2
    },
    {
      id: "dragon_rod",
      nameEn: "Dragonbone Rod",
      nameIt: "Canna Osso di Drago",
      descEn: "Flexible spirit-wood core that tames fierce river fighters.",
      descIt: "Nucleo flessibile che doma anche i pesci più combattivi.",
      cost: 680,
      sweetBonus: 0.11,
      tensionResist: 1.45
    },
    {
      id: "astral_rod",
      nameEn: "Astral Shrine Rod",
      nameIt: "Canna del Santuario",
      descEn: "Blessed by shrine maidens for effortless mythic catches.",
      descIt: "Benedetta dal santuario per catture mitiche senza sforzo.",
      cost: 1500,
      sweetBonus: 0.16,
      tensionResist: 1.75
    }
  ];

  const LURES = [
    {
      id: "rice_dough",
      nameEn: "Rice Dough",
      nameIt: "Pasta di Riso",
      descEn: "Simple sweet rice bait that attracts local fish.",
      descIt: "Semplice esca di riso dolce che attira i pesci locali.",
      cost: 0,
      biteSpeed: 1.0,
      luck: 0
    },
    {
      id: "sakura_petal",
      nameEn: "Sakura Petal Lure",
      nameIt: "Esca Petalo di Ciliegio",
      descEn: "Fragrant blossom lure that draws uncommon spirits faster.",
      descIt: "Esca profumata che attira spiriti rari più velocemente.",
      cost: 180,
      biteSpeed: 1.2,
      luck: 0.12
    },
    {
      id: "glow_shrimp",
      nameEn: "Glow Shrimp",
      nameIt: "Gambero Luminescente",
      descEn: "Bioluminescent lure irresistible to rare deep swimmers.",
      descIt: "Esca bioluminescente irresistibile per i pesci rari.",
      cost: 520,
      biteSpeed: 1.4,
      luck: 0.25
    },
    {
      id: "starlight_charm",
      nameEn: "Starlight Charm",
      nameIt: "Amuleto Stellare",
      descEn: "Radiant talisman that calls forth mythic sea spirits.",
      descIt: "Talismano radioso che richiama gli spiriti marini mitici.",
      cost: 1200,
      biteSpeed: 1.65,
      luck: 0.42
    }
  ];

  // ===== 24 Anime Fish & Sea Spirits (6 per spot) =====
  const FISH_CATALOG = [
    // 1. Sakura Pier
    {
      id: "petal_medaka", spot: "sakura_pier", rarity: "common", shape: "slim",
      palette: ["#ffb3c6", "#fff0f3", "#ff758f", "#ffe5ec"],
      jp: "花びらメダカ", en: "Petal Medaka", it: "Medaka Petalo",
      loreEn: "A tiny ricefish that schools beneath drifting cherry blossoms.",
      loreIt: "Un piccolo pesce che nuota in branco sotto i petali di ciliegio.",
      baseWeight: 0.18, baseLength: 12, baseYen: 28, difficulty: 0.32
    },
    {
      id: "shrine_crucian", spot: "sakura_pier", rarity: "common", shape: "round",
      palette: ["#f4a261", "#ffe8d6", "#e76f51", "#ffd166"],
      jp: "神社フナ", en: "Shrine Crucian", it: "Carassio del Santuario",
      loreEn: "Plump golden carp often fed rice crackers by travelers.",
      loreIt: "Carpa dorata paffuta spesso nutrita dai viaggiatori.",
      baseWeight: 0.85, baseLength: 26, baseYen: 36, difficulty: 0.38
    },
    {
      id: "torii_koi", spot: "sakura_pier", rarity: "uncommon", shape: "koi",
      palette: ["#ff595e", "#ffffff", "#ffca3a", "#ff924c"],
      jp: "鳥居錦鯉", en: "Torii Koi", it: "Koi del Torii",
      loreEn: "Its vermilion markings mirror the painted shrine gate above.",
      loreIt: "I suoi segni vermigli rispecchiano il portale del santuario.",
      baseWeight: 2.3, baseLength: 48, baseYen: 72, difficulty: 0.48
    },
    {
      id: "ribbon_loach", spot: "sakura_pier", rarity: "uncommon", shape: "slim",
      palette: ["#ff85a1", "#fbb1bd", "#ff477e", "#fff0f3"],
      jp: "リボンどじょう", en: "Ribbon Loach", it: "Cobite Nastro",
      loreEn: "Glides through shallow ripples like a silk festival sash.",
      loreIt: "Scivola tra le onde basse come un nastro di seta.",
      baseWeight: 0.65, baseLength: 32, baseYen: 65, difficulty: 0.45
    },
    {
      id: "dawn_seabream", spot: "sakura_pier", rarity: "rare", shape: "angel",
      palette: ["#ff758f", "#ffd6e0", "#c9184a", "#ffe066"],
      jp: "暁鯛", en: "Dawn Seabream", it: "Orata dell'Alba",
      loreEn: "Said to bring good fortune to anglers who greet the sunrise.",
      loreIt: "Si dice porti fortuna a chi pesca alle prime luci dell'alba.",
      baseWeight: 3.6, baseLength: 56, baseYen: 155, difficulty: 0.64
    },
    {
      id: "sakura_ryu", spot: "sakura_pier", rarity: "mythic", shape: "dragon",
      palette: ["#ff4d8d", "#ffe3ec", "#ffbe3b", "#ffffff"],
      jp: "桜龍魚", en: "Sakura Dragonfish", it: "Pesce Drago Sakura",
      loreEn: "A guardian spirit born when a thousand petals touch the tide.",
      loreIt: "Spirito guardiano nato quando mille petali sfiorano la marea.",
      baseWeight: 7.8, baseLength: 105, baseYen: 420, difficulty: 0.84
    },

    // 2. Bamboo River
    {
      id: "jade_ayu", spot: "bamboo_river", rarity: "common", shape: "slim",
      palette: ["#52b788", "#d8f3dc", "#2d6a4f", "#b7e4c7"],
      jp: "翡翠鮎", en: "Jade Ayu", it: "Ayu di Giada",
      loreEn: "Sweetfish smelling faintly of fresh river moss and melon.",
      loreIt: "Pesce d'acqua dolce dal profumo di muschio e bambù.",
      baseWeight: 0.45, baseLength: 24, baseYen: 52, difficulty: 0.42
    },
    {
      id: "moss_goby", spot: "bamboo_river", rarity: "common", shape: "round",
      palette: ["#74c69d", "#e9f5db", "#40916c", "#ffe66d"],
      jp: "苔ハゼ", en: "Moss Goby", it: "Ghiozzo Muschio",
      loreEn: "Perches on submerged stones watching bamboo leaves drift by.",
      loreIt: "Riposa sulle pietre sommerse osservando le foglie di bambù.",
      baseWeight: 0.35, baseLength: 18, baseYen: 48, difficulty: 0.38
    },
    {
      id: "lantern_catfish", spot: "bamboo_river", rarity: "uncommon", shape: "koi",
      palette: ["#3a5a40", "#a3b18a", "#ffd166", "#dad7cd"],
      jp: "灯籠ナマズ", en: "Lantern Catfish", it: "Pesce Gatto Lanterna",
      loreEn: "Its golden barbels glow softly near riverside stone lanterns.",
      loreIt: "I suoi barbigli dorati brillano vicino alle lanterne di pietra.",
      baseWeight: 4.1, baseLength: 62, baseYen: 110, difficulty: 0.55
    },
    {
      id: "mist_trout", spot: "bamboo_river", rarity: "uncommon", shape: "slim",
      palette: ["#64dfdf", "#e0fbfc", "#4ea8de", "#ff9ebb"],
      jp: "霧ヤマメ", en: "Mist Yamame", it: "Trota della Nebbia",
      loreEn: "A swift mountain trout with pastel parr marks along its flank.",
      loreIt: "Trota veloce con riflessi pastello lungo i fianchi.",
      baseWeight: 1.5, baseLength: 40, baseYen: 105, difficulty: 0.58
    },
    {
      id: "emerald_eel", spot: "bamboo_river", rarity: "rare", shape: "dragon",
      palette: ["#2ec4b6", "#cbf3f0", "#0f766e", "#fde047"],
      jp: "翠ウナギ", en: "Emerald River Spirit", it: "Anguilla Smeraldo",
      loreEn: "Weaves silently between bamboo roots like liquid jade.",
      loreIt: "Serpeggia silenziosa tra le radici come giada liquida.",
      baseWeight: 5.2, baseLength: 88, baseYen: 230, difficulty: 0.72
    },
    {
      id: "kodama_koi", spot: "bamboo_river", rarity: "mythic", shape: "koi",
      palette: ["#80ed99", "#f8ffe5", "#ffd166", "#57cc99"],
      jp: "木霊錦鯉", en: "Kodama Spirit Koi", it: "Koi Spirito Kodama",
      loreEn: "Forest echoes gather around its luminous emerald scales.",
      loreIt: "Gli echi della foresta si radunano attorno alle sue squame.",
      baseWeight: 8.4, baseLength: 96, baseYen: 560, difficulty: 0.88
    },

    // 3. Coral Cove
    {
      id: "clown_anemone", spot: "coral_cove", rarity: "common", shape: "round",
      palette: ["#ff7b00", "#ffffff", "#ff5400", "#241938"],
      jp: "珊瑚クマノミ", en: "Coral Clownfish", it: "Pesce Pagliaccio Corallo",
      loreEn: "A cheerful reef resident that darts between sea anemones.",
      loreIt: "Vivace abitante della barriera che guizza tra gli anemoni.",
      baseWeight: 0.3, baseLength: 15, baseYen: 78, difficulty: 0.48
    },
    {
      id: "azure_damselfish", spot: "coral_cove", rarity: "common", shape: "angel",
      palette: ["#00b4d8", "#caf0f8", "#0077b6", "#ffd166"],
      jp: "瑠璃スズメ", en: "Azure Damselfish", it: "Castagnola Azzurra",
      loreEn: "Sparkles like a sapphire shard in sunlit shallow coves.",
      loreIt: "Brilla come un frammento di zaffiro nelle acque basse.",
      baseWeight: 0.42, baseLength: 19, baseYen: 84, difficulty: 0.5
    },
    {
      id: "peach_angelfish", spot: "coral_cove", rarity: "uncommon", shape: "angel",
      palette: ["#ff9ebb", "#fff0f6", "#ff5d8f", "#ffd166"],
      jp: "桃エンゼル", en: "Peach Angelfish", it: "Pesce Angelo Pesca",
      loreEn: "Graceful ribbon fins trail behind it like a summer kimono.",
      loreIt: "Le sue pinne fluenti ricordano un kimono estivo.",
      baseWeight: 1.2, baseLength: 32, baseYen: 165, difficulty: 0.62
    },
    {
      id: "sunburst_puffer", spot: "coral_cove", rarity: "uncommon", shape: "round",
      palette: ["#ffd166", "#fff8dc", "#f77f00", "#ef476f"],
      jp: "太陽フグ", en: "Sunburst Puffer", it: "Pesce Palla Solare",
      loreEn: "Puffs up indignantly with rosy anime cheeks when hooked.",
      loreIt: "Si gonfia con guance rosate quando abbocca all'amo.",
      baseWeight: 1.9, baseLength: 28, baseYen: 175, difficulty: 0.6
    },
    {
      id: "pearl_jelly", spot: "coral_cove", rarity: "rare", shape: "jelly",
      palette: ["#a0c4ff", "#ffffff", "#bdb2ff", "#ffafcc"],
      jp: "真珠クラゲ", en: "Pearl Jellyfish", it: "Medusa Perla",
      loreEn: "Pulses with pearlescent bells that chime softly in the surf.",
      loreIt: "Pulsa con riflessi perlati che risuonano tra le onde.",
      baseWeight: 2.8, baseLength: 45, baseYen: 340, difficulty: 0.76
    },
    {
      id: "crimson_leviathan", spot: "coral_cove", rarity: "mythic", shape: "dragon",
      palette: ["#ef476f", "#ffe5ec", "#ffd166", "#06d6a0"],
      jp: "紅珊瑚龍", en: "Coral Tide Dragon", it: "Drago dei Coralli",
      loreEn: "Ancient reef sovereign crowned with living crimson coral.",
      loreIt: "Antico sovrano della barriera incoronato di corallo vivo.",
      baseWeight: 12.5, baseLength: 135, baseYen: 780, difficulty: 0.92
    },

    // 4. Starlight Abyss
    {
      id: "nebula_tetra", spot: "starlight_abyss", rarity: "common", shape: "slim",
      palette: ["#7b5cff", "#e0c3fc", "#4cc9f0", "#ff7aa2"],
      jp: "星雲テトラ", en: "Nebula Tetra", it: "Tetra Nebulosa",
      loreEn: "Tiny midnight swimmer carrying a strip of glowing stardust.",
      loreIt: "Piccolo nuotatore notturno con una scia di polvere stellare.",
      baseWeight: 0.25, baseLength: 14, baseYen: 130, difficulty: 0.56
    },
    {
      id: "moon_lanternfish", spot: "starlight_abyss", rarity: "common", shape: "round",
      palette: ["#4361ee", "#dbeafe", "#4cc9f0", "#ffe066"],
      jp: "月光ハダカ", en: "Moon Lanternfish", it: "Pesce Lanterna Lunare",
      loreEn: "Its luminous spots mirror constellations on calm nights.",
      loreIt: "I suoi punti luminosi riflettono le costellazioni.",
      baseWeight: 0.9, baseLength: 25, baseYen: 145, difficulty: 0.6
    },
    {
      id: "aurora_angel", spot: "starlight_abyss", rarity: "uncommon", shape: "angel",
      palette: ["#9d4edd", "#f3e8ff", "#4cc9f0", "#80ffdb"],
      jp: "オーロラ天使", en: "Aurora Angelfish", it: "Pesce Angelo Aurora",
      loreEn: "Shimmering veil-like fins ripple with northern lights.",
      loreIt: "Pinne velate che ondeggiano con i colori dell'aurora.",
      baseWeight: 2.2, baseLength: 42, baseYen: 260, difficulty: 0.72
    },
    {
      id: "astral_jelly", spot: "starlight_abyss", rarity: "uncommon", shape: "jelly",
      palette: ["#c77dff", "#f8edeb", "#7209b7", "#4cc9f0"],
      jp: "星霊クラゲ", en: "Astral Jelly", it: "Medusa Astrale",
      loreEn: "Drifts upward toward the crescent moon like a paper lantern.",
      loreIt: "Fluttua verso la luna crescente come una lanterna volante.",
      baseWeight: 3.1, baseLength: 54, baseYen: 285, difficulty: 0.75
    },
    {
      id: "eclipse_koi", spot: "starlight_abyss", rarity: "rare", shape: "koi",
      palette: ["#241938", "#e0aaff", "#ffbe3b", "#ff7aa2"],
      jp: "月蝕錦鯉", en: "Eclipse Koi", it: "Koi dell'Eclissi",
      loreEn: "Velvet-black scales ringed with a glowing golden crescent.",
      loreIt: "Squame nero velluto bordate da una mezzaluna d'oro.",
      baseWeight: 6.4, baseLength: 78, baseYen: 520, difficulty: 0.85
    },
    {
      id: "celestial_oarfish", spot: "starlight_abyss", rarity: "mythic", shape: "dragon",
      palette: ["#4cc9f0", "#ffffff", "#ff7aa2", "#ffe066"],
      jp: "天の川竜宮", en: "Celestial Star-Serpent", it: "Serpente Stellare Celeste",
      loreEn: "A legendary messenger of the Milky Way that appears once a season.",
      loreIt: "Leggendario messaggero della Via Lattea che appare una volta a stagione.",
      baseWeight: 18.0, baseLength: 210, baseYen: 1250, difficulty: 0.98
    }
  ];

  // ===== Persistent State =====
  const defaultSave = () => ({
    lang: "en",
    muted: false,
    yen: 0,
    spot: "sakura_pier",
    unlockedSpots: ["sakura_pier"],
    rod: "bamboo_pole",
    ownedRods: ["bamboo_pole"],
    lure: "rice_dough",
    ownedLures: ["rice_dough"],
    dex: {}, // { [fishId]: { count, bestRank, maxWeight } }
    tutorialSeen: false
  });

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return { ...defaultSave(), ...parsed };
    } catch {
      return defaultSave();
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {}
  }

  let save = loadSave();

  // ===== Gentle Anime WebAudio Chimes =====
  let audioCtx = null;
  function ensureAudio() {
    if (save.muted) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.18, type = "sine", vol = 0.12, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const SFX = {
    cast() {
      playTone(392, 0.14, "triangle", 0.1, 0);
      playTone(587.33, 0.22, "sine", 0.1, 0.07);
    },
    splash() {
      playTone(293.66, 0.18, "sine", 0.09, 0);
      playTone(440, 0.2, "sine", 0.06, 0.05);
    },
    bite() {
      playTone(783.99, 0.12, "triangle", 0.16, 0);
      playTone(1046.5, 0.24, "sine", 0.16, 0.08);
    },
    snap() {
      playTone(220, 0.15, "sawtooth", 0.09, 0);
      playTone(146.83, 0.28, "triangle", 0.1, 0.1);
    },
    catch(rank) {
      // Japanese Sakura pentatonic fanfare
      const notes = rank === "S"
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => playTone(n, 0.28, "sine", 0.13, i * 0.085));
    },
    buy() {
      playTone(587.33, 0.12, "sine", 0.11, 0);
      playTone(880, 0.22, "sine", 0.12, 0.08);
    }
  };

  // ===== Runtime Game State =====
  const state = {
    phase: "IDLE", // IDLE | CASTING | WAITING | BITE | REELING | CAUGHT
    timer: 0,
    castProgress: 0,
    waitDuration: 2.5,
    biteWindow: 1.5,
    biteTimer: 0,
    holding: false,
    // Reel mechanics (0..1 normalized vertical track, 0 = bottom, 1 = top)
    sweetPos: 0.35,
    sweetVel: 0,
    sweetHeight: 0.28,
    fishPos: 0.45,
    fishTarget: 0.5,
    fishMoveTimer: 0,
    catchProgress: 0.25,
    tension: 0.1,
    activeFish: null,
    // Visuals
    time: 0,
    petals: [],
    ripples: [],
    bobberX: 0,
    bobberY: 0,
    shadowProgress: 0,
    reactionText: "",
    reactionTimer: 0,
    shopTab: "rods",
    dexFilter: "all"
  };

  // ===== DOM References =====
  const canvas = document.getElementById("sceneCanvas");
  const ctx = canvas.getContext("2d");
  const catchFishCanvas = document.getElementById("catchFishCanvas");
  const catchFishCtx = catchFishCanvas.getContext("2d");

  const el = {
    hudSpotName: document.getElementById("hudSpotName"),
    hudYen: document.getElementById("hudYen"),
    hudDex: document.getElementById("hudDex"),
    hudRod: document.getElementById("hudRod"),
    hudLure: document.getElementById("hudLure"),
    reelHud: document.getElementById("reelHud"),
    sweetZone: document.getElementById("sweetZone"),
    fishMarker: document.getElementById("fishMarker"),
    catchPct: document.getElementById("catchPct"),
    catchFill: document.getElementById("catchFill"),
    tensionPct: document.getElementById("tensionPct"),
    tensionFill: document.getElementById("tensionFill"),
    statusToast: document.getElementById("statusToast"),
    actionBtn: document.getElementById("actionBtn"),
    actionGlyph: document.getElementById("actionGlyph"),
    actionLabel: document.getElementById("actionLabel"),
    catchOverlay: document.getElementById("catchOverlay"),
    catchRarity: document.getElementById("catchRarity"),
    catchNew: document.getElementById("catchNew"),
    catchRank: document.getElementById("catchRank"),
    catchAura: document.getElementById("catchAura"),
    catchJp: document.getElementById("catchJp"),
    catchName: document.getElementById("catchName"),
    catchLore: document.getElementById("catchLore"),
    catchWeight: document.getElementById("catchWeight"),
    catchLength: document.getElementById("catchLength"),
    catchReward: document.getElementById("catchReward"),
    spotsModal: document.getElementById("spotsModal"),
    spotsGrid: document.getElementById("spotsGrid"),
    shopModal: document.getElementById("shopModal"),
    shopList: document.getElementById("shopList"),
    fishopediaModal: document.getElementById("fishopediaModal"),
    dexFilters: document.getElementById("dexFilters"),
    dexGrid: document.getElementById("dexGrid"),
    dexModalCount: document.getElementById("dexModalCount"),
    tutorialModal: document.getElementById("tutorialModal"),
    btnLang: document.getElementById("btnLang"),
    btnSound: document.getElementById("btnSound")
  };

  function t(key) {
    return I18N[save.lang][key] ?? I18N.en[key] ?? key;
  }

  function getSpot() {
    return SPOTS.find((s) => s.id === save.spot) || SPOTS[0];
  }

  function getRod() {
    return RODS.find((r) => r.id === save.rod) || RODS[0];
  }

  function getLure() {
    return LURES.find((l) => l.id === save.lure) || LURES[0];
  }

  function isModalOpen() {
    return (
      !el.catchOverlay.classList.contains("hidden") ||
      !el.spotsModal.classList.contains("hidden") ||
      !el.shopModal.classList.contains("hidden") ||
      !el.fishopediaModal.classList.contains("hidden") ||
      !el.tutorialModal.classList.contains("hidden")
    );
  }

  // ===== UI Sync =====
  function syncI18n() {
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (I18N[save.lang][key]) {
        node.textContent = I18N[save.lang][key];
      }
    });
    el.btnLang.textContent = save.lang.toUpperCase();
    el.btnSound.textContent = save.muted ? "🔇" : "🔊";
    syncHud();
    syncActionBar();
  }

  function syncHud() {
    const spot = getSpot();
    const rod = getRod();
    const lure = getLure();
    el.hudSpotName.textContent = save.lang === "it" ? spot.nameIt : spot.nameEn;
    el.hudYen.textContent = save.yen.toLocaleString();
    const caughtCount = Object.keys(save.dex).length;
    el.hudDex.textContent = `${caughtCount}/${FISH_CATALOG.length}`;
    el.hudRod.textContent = save.lang === "it" ? rod.nameIt : rod.nameEn;
    el.hudLure.textContent = save.lang === "it" ? lure.nameIt : lure.nameEn;
  }

  function syncActionBar(customToast) {
    el.actionBtn.classList.remove("bite-urgent", "reeling-mode");
    if (state.phase === "IDLE") {
      el.actionGlyph.textContent = "🎣";
      el.actionLabel.textContent = t("castBtn");
      el.statusToast.textContent = customToast || t("toastIdle");
    } else if (state.phase === "CASTING") {
      el.actionGlyph.textContent = "✨";
      el.actionLabel.textContent = t("waitingBtn");
      el.statusToast.textContent = customToast || t("toastCasting");
    } else if (state.phase === "WAITING") {
      el.actionGlyph.textContent = "〰️";
      el.actionLabel.textContent = t("waitingBtn");
      el.statusToast.textContent = customToast || t("toastWaiting");
    } else if (state.phase === "BITE") {
      el.actionBtn.classList.add("bite-urgent");
      el.actionGlyph.textContent = "❗";
      el.actionLabel.textContent = t("hookBtn");
      el.statusToast.textContent = customToast || t("toastBite");
    } else if (state.phase === "REELING") {
      el.actionBtn.classList.add("reeling-mode");
      el.actionGlyph.textContent = "🌀";
      el.actionLabel.textContent = t("reelBtn");
      el.statusToast.textContent = customToast || t("toastReeling");
    }
  }

  // ===== Fish Selection =====
  function pickFishForSpot() {
    const pool = FISH_CATALOG.filter((f) => f.spot === save.spot);
    const lure = getLure();
    const weights = {
      common: 55,
      uncommon: 28 + lure.luck * 22,
      rare: 13 + lure.luck * 28,
      mythic: 4 + lure.luck * 16
    };
    const weighted = pool.map((f) => ({ fish: f, w: weights[f.rarity] || 10 }));
    const total = weighted.reduce((sum, item) => sum + item.w, 0);
    let r = Math.random() * total;
    for (const item of weighted) {
      r -= item.w;
      if (r <= 0) return item.fish;
    }
    return pool[0];
  }

  // ===== Fishing Actions =====
  function startCast() {
    if (state.phase !== "IDLE") return;
    ensureAudio();
    SFX.cast();
    state.phase = "CASTING";
    state.castProgress = 0;
    state.shadowProgress = 0;
    state.reactionText = "";
    syncActionBar();
  }

  function triggerBite() {
    state.phase = "BITE";
    state.biteTimer = state.biteWindow;
    state.reactionText = "!";
    state.reactionTimer = 1.6;
    SFX.bite();
    state.ripples.push({ x: state.bobberX, y: state.bobberY, r: 6, max: 58, alpha: 1 });
    syncActionBar();
  }

  function startReeling() {
    const fish = pickFishForSpot();
    const rod = getRod();
    state.activeFish = fish;
    state.phase = "REELING";
    state.sweetHeight = Math.min(0.46, 0.25 + rod.sweetBonus);
    state.sweetPos = 0.35;
    state.sweetVel = 0;
    state.fishPos = 0.48;
    state.fishTarget = 0.55;
    state.fishMoveTimer = 0.4;
    state.catchProgress = 0.28;
    state.tension = 0.12;
    state.reactionText = "♪";
    state.reactionTimer = 0.9;
    el.reelHud.classList.remove("hidden");
    syncActionBar();
  }

  function failFishing(toastKey) {
    state.phase = "IDLE";
    state.holding = false;
    state.activeFish = null;
    state.reactionText = "?";
    state.reactionTimer = 1.1;
    el.reelHud.classList.add("hidden");
    syncActionBar(t(toastKey));
  }

  function completeCatch() {
    const fish = state.activeFish;
    state.phase = "CAUGHT";
    state.holding = false;
    el.reelHud.classList.add("hidden");

    // Compute weight, length, rank S/A/B, and Yen reward
    const variance = 0.8 + Math.random() * 0.55; // 0.80 .. 1.35
    const weight = +(fish.baseWeight * variance).toFixed(2);
    const length = Math.round(fish.baseLength * (0.85 + (variance - 0.8) * 0.8));
    let rank = "B";
    if (variance >= 1.2 || state.tension < 0.35) rank = "S";
    else if (variance >= 1.02) rank = "A";

    const rankMult = rank === "S" ? 1.45 : rank === "A" ? 1.2 : 1.0;
    const reward = Math.round(fish.baseYen * rankMult);

    const prev = save.dex[fish.id];
    const isNew = !prev;
    const rankOrder = { B: 1, A: 2, S: 3 };
    save.dex[fish.id] = {
      count: (prev?.count || 0) + 1,
      bestRank: prev && rankOrder[prev.bestRank] > rankOrder[rank] ? prev.bestRank : rank,
      maxWeight: Math.max(prev?.maxWeight || 0, weight)
    };
    save.yen += reward;
    persistSave();
    syncHud();

    SFX.catch(rank);
    showCatchOverlay(fish, weight, length, rank, reward, isNew);
  }

  function showCatchOverlay(fish, weight, length, rank, reward, isNew) {
    el.catchRarity.textContent = I18N[save.lang].rarity[fish.rarity];
    el.catchRarity.className = `rarity-badge ${fish.rarity}`;
    el.catchNew.classList.toggle("hidden", !isNew);
    el.catchRank.textContent = rank;
    el.catchRank.className = `rank-stamp rank-${rank}`;
    el.catchAura.className = `catch-aura ${fish.rarity}`;

    el.catchJp.textContent = fish.jp;
    el.catchName.textContent = save.lang === "it" ? fish.it : fish.en;
    el.catchLore.textContent = save.lang === "it" ? fish.loreIt : fish.loreEn;
    el.catchWeight.textContent = `${weight.toFixed(2)} kg`;
    el.catchLength.textContent = `${length} cm`;
    el.catchReward.textContent = `+¥${reward}`;

    drawAnimeFish(catchFishCtx, catchFishCanvas.width, catchFishCanvas.height, fish, false);
    el.catchOverlay.classList.remove("hidden");
  }

  function closeCatchOverlay() {
    el.catchOverlay.classList.add("hidden");
    state.phase = "IDLE";
    state.activeFish = null;
    syncActionBar();
  }

  // ===== Input Handlers =====
  function handlePrimaryDown() {
    if (isModalOpen()) return;
    if (state.phase === "IDLE") {
      startCast();
    } else if (state.phase === "WAITING") {
      failFishing("toastTooEarly");
    } else if (state.phase === "BITE") {
      startReeling();
    } else if (state.phase === "REELING") {
      state.holding = true;
    }
  }

  function handlePrimaryUp() {
    state.holding = false;
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handlePrimaryDown();
  });
  window.addEventListener("pointerup", handlePrimaryUp);
  window.addEventListener("pointercancel", handlePrimaryUp);

  el.actionBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    handlePrimaryDown();
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      if (!el.catchOverlay.classList.contains("hidden")) {
        e.preventDefault();
        closeCatchOverlay();
        return;
      }
      if (isModalOpen()) return;
      e.preventDefault();
      if (!e.repeat) handlePrimaryDown();
    } else if (e.code === "Escape") {
      closeAllModals();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") {
      handlePrimaryUp();
    }
  });

  // ===== Modals: Spots, Shop, Fishopedia, Tutorial =====
  function closeAllModals() {
    el.spotsModal.classList.add("hidden");
    el.shopModal.classList.add("hidden");
    el.fishopediaModal.classList.add("hidden");
    el.tutorialModal.classList.add("hidden");
  }

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.getAttribute("data-close")).classList.add("hidden");
    });
  });

  function renderSpotsModal() {
    el.spotsGrid.innerHTML = "";
    SPOTS.forEach((spot) => {
      const unlocked = save.unlockedSpots.includes(spot.id);
      const isCurrent = save.spot === spot.id;
      const spotFish = FISH_CATALOG.filter((f) => f.spot === spot.id);
      const caughtHere = spotFish.filter((f) => save.dex[f.id]).length;

      const card = document.createElement("div");
      card.className = `spot-card${isCurrent ? " active" : ""}`;
      card.innerHTML = `
        <div class="spot-banner" style="background:${spot.banner}">
          <span>${save.lang === "it" ? spot.nameIt : spot.nameEn}</span>
        </div>
        <p class="spot-desc">${save.lang === "it" ? spot.descIt : spot.descEn}</p>
        <div class="spot-meta">
          <span>${t("caughtCount")}: ${caughtHere}/${spotFish.length}</span>
          <span>${unlocked ? "✓" : `¥${spot.cost}`}</span>
        </div>
      `;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `shop-btn${isCurrent ? " equipped" : ""}`;
      if (isCurrent) {
        btn.textContent = t("currentSpot");
        btn.disabled = true;
      } else if (unlocked) {
        btn.textContent = t("travelBtn");
        btn.addEventListener("click", () => {
          save.spot = spot.id;
          persistSave();
          syncHud();
          initPetals();
          closeAllModals();
        });
      } else {
        btn.textContent = `${t("unlockBtn")} (¥${spot.cost})`;
        btn.disabled = save.yen < spot.cost;
        btn.addEventListener("click", () => {
          if (save.yen >= spot.cost) {
            save.yen -= spot.cost;
            save.unlockedSpots.push(spot.id);
            save.spot = spot.id;
            SFX.buy();
            persistSave();
            syncHud();
            initPetals();
            renderSpotsModal();
          }
        });
      }
      card.appendChild(btn);
      el.spotsGrid.appendChild(card);
    });
  }

  function renderShopModal() {
    el.shopList.innerHTML = "";
    const isRods = state.shopTab === "rods";
    const items = isRods ? RODS : LURES;
    const owned = isRods ? save.ownedRods : save.ownedLures;
    const equipped = isRods ? save.rod : save.lure;

    items.forEach((item) => {
      const isOwned = owned.includes(item.id);
      const isEquipped = equipped === item.id;
      const statsText = isRods
        ? `${t("sweetStat")} +${Math.round(item.sweetBonus * 100)}% · ${t("controlStat")} x${item.tensionResist}`
        : `${t("speedStat")} x${item.biteSpeed} · ${t("luckStat")} +${Math.round(item.luck * 100)}%`;

      const row = document.createElement("div");
      row.className = "shop-item";
      row.innerHTML = `
        <div class="shop-item-info">
          <h3>${save.lang === "it" ? item.nameIt : item.nameEn}</h3>
          <p>${save.lang === "it" ? item.descIt : item.descEn}</p>
          <div class="shop-stats">${statsText}</div>
        </div>
      `;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `shop-btn${isEquipped ? " equipped" : ""}`;
      if (isEquipped) {
        btn.textContent = t("equippedBtn");
        btn.disabled = true;
      } else if (isOwned) {
        btn.textContent = t("equipBtn");
        btn.addEventListener("click", () => {
          if (isRods) save.rod = item.id;
          else save.lure = item.id;
          SFX.buy();
          persistSave();
          syncHud();
          renderShopModal();
        });
      } else {
        btn.textContent = `${t("buyBtn")} ¥${item.cost}`;
        btn.disabled = save.yen < item.cost;
        btn.addEventListener("click", () => {
          if (save.yen >= item.cost) {
            save.yen -= item.cost;
            if (isRods) {
              save.ownedRods.push(item.id);
              save.rod = item.id;
            } else {
              save.ownedLures.push(item.id);
              save.lure = item.id;
            }
            SFX.buy();
            persistSave();
            syncHud();
            renderShopModal();
          }
        });
      }
      row.appendChild(btn);
      el.shopList.appendChild(row);
    });
  }

  function renderFishopediaModal() {
    const caughtTotal = Object.keys(save.dex).length;
    el.dexModalCount.textContent = `${caughtTotal} / ${FISH_CATALOG.length}`;

    // Filters
    el.dexFilters.innerHTML = "";
    const filterDefs = [{ id: "all", label: t("allFilter") }].concat(
      SPOTS.map((s) => ({ id: s.id, label: save.lang === "it" ? s.nameIt : s.nameEn }))
    );
    filterDefs.forEach((f) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `filter-pill${state.dexFilter === f.id ? " active" : ""}`;
      b.textContent = f.label;
      b.addEventListener("click", () => {
        state.dexFilter = f.id;
        renderFishopediaModal();
      });
      el.dexFilters.appendChild(b);
    });

    // Grid
    el.dexGrid.innerHTML = "";
    const list = state.dexFilter === "all"
      ? FISH_CATALOG
      : FISH_CATALOG.filter((f) => f.spot === state.dexFilter);

    list.forEach((fish) => {
      const record = save.dex[fish.id];
      const card = document.createElement("div");
      card.className = `dex-card${record ? "" : " locked"}`;

      const thumb = document.createElement("canvas");
      thumb.className = "dex-thumb";
      thumb.width = 160;
      thumb.height = 90;
      drawAnimeFish(thumb.getContext("2d"), 160, 90, fish, !record);

      const title = document.createElement("div");
      title.className = "dex-card-name";
      title.textContent = record ? (save.lang === "it" ? fish.it : fish.en) : t("unknownFish");

      const meta = document.createElement("div");
      meta.className = "dex-card-meta";
      meta.innerHTML = record
        ? `<span>${I18N[save.lang].rarity[fish.rarity]}</span><span>${t("bestRank")}: ${record.bestRank} · ${record.maxWeight.toFixed(1)}kg</span>`
        : `<span>${I18N[save.lang].rarity[fish.rarity]}</span><span>—</span>`;

      const lore = document.createElement("div");
      lore.className = "dex-card-lore";
      lore.textContent = record
        ? (save.lang === "it" ? fish.loreIt : fish.loreEn)
        : t("unknownLore");

      card.append(thumb, title, meta, lore);
      el.dexGrid.appendChild(card);
    });
  }

  // Button bindings
  document.getElementById("btnSpots").addEventListener("click", () => {
    renderSpotsModal();
    el.spotsModal.classList.remove("hidden");
  });
  document.getElementById("btnSpotQuick").addEventListener("click", () => {
    renderSpotsModal();
    el.spotsModal.classList.remove("hidden");
  });
  document.getElementById("btnShop").addEventListener("click", () => {
    renderShopModal();
    el.shopModal.classList.remove("hidden");
  });
  document.querySelectorAll("[data-shop-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-shop-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.shopTab = btn.getAttribute("data-shop-tab");
      renderShopModal();
    });
  });
  document.getElementById("btnDex").addEventListener("click", () => {
    renderFishopediaModal();
    el.fishopediaModal.classList.remove("hidden");
  });
  document.getElementById("btnHelp").addEventListener("click", () => {
    el.tutorialModal.classList.remove("hidden");
  });
  document.getElementById("btnTutStart").addEventListener("click", () => {
    save.tutorialSeen = true;
    persistSave();
    el.tutorialModal.classList.add("hidden");
  });
  document.getElementById("btnCatchClose").addEventListener("click", closeCatchOverlay);

  el.btnLang.addEventListener("click", () => {
    save.lang = save.lang === "en" ? "it" : "en";
    persistSave();
    syncI18n();
  });
  el.btnSound.addEventListener("click", () => {
    save.muted = !save.muted;
    persistSave();
    syncI18n();
  });

  // ===== Procedural Cel-Shaded Anime Fish Renderer =====
  function drawAnimeFish(c, w, h, fish, silhouetteOnly) {
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w * 0.5, h * 0.52);
    const scale = Math.min(w / 240, h / 150);
    c.scale(scale, scale);

    const [p1, p2, fin, accent] = silhouetteOnly
      ? ["#3f3356", "#3f3356", "#3f3356", "#3f3356"]
      : fish.palette;
    const ink = "#241938";

    c.lineJoin = "round";
    c.lineCap = "round";
    c.strokeStyle = ink;
    c.lineWidth = 4.5;

    if (fish.shape === "jelly") {
      // Tentacles
      for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.moveTo(i * 12, 10);
        c.quadraticCurveTo(i * 15 + 8, 34, i * 11 - 4, 56);
        c.strokeStyle = silhouetteOnly ? p1 : fin;
        c.lineWidth = 5;
        c.stroke();
      }
      // Bell
      c.beginPath();
      c.arc(0, 8, 44, Math.PI, 0, false);
      c.quadraticCurveTo(44, 22, 0, 18);
      c.quadraticCurveTo(-44, 22, -44, 8);
      c.closePath();
      c.fillStyle = p1;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 4.5;
      c.stroke();
      if (!silhouetteOnly) {
        c.beginPath();
        c.ellipse(-14, -12, 14, 7, -0.4, 0, Math.PI * 2);
        c.fillStyle = p2;
        c.fill();
      }
    } else if (fish.shape === "dragon") {
      // Flowing serpentine body
      c.beginPath();
      c.moveTo(-78, 8);
      c.bezierCurveTo(-40, -34, 10, 32, 52, -10);
      c.bezierCurveTo(72, -28, 92, -6, 100, -18);
      c.bezierCurveTo(88, 12, 66, 16, 48, 22);
      c.bezierCurveTo(8, 52, -38, -4, -78, 8);
      c.closePath();
      c.fillStyle = p1;
      c.fill();
      c.stroke();
      if (!silhouetteOnly) {
        // Mane & whiskers
        c.beginPath();
        c.moveTo(-64, -4);
        c.quadraticCurveTo(-86, -24, -95, -10);
        c.strokeStyle = accent;
        c.lineWidth = 3.5;
        c.stroke();
        c.strokeStyle = ink;
        c.lineWidth = 4.5;
        // Belly highlight
        c.beginPath();
        c.ellipse(-28, 4, 24, 9, -0.2, 0, Math.PI * 2);
        c.fillStyle = p2;
        c.fill();
      }
    } else if (fish.shape === "angel") {
      // Tall diamond angelfish
      c.beginPath();
      c.moveTo(-54, 0);
      c.quadraticCurveTo(-12, -56, 36, -12);
      c.lineTo(68, -26);
      c.lineTo(54, 0);
      c.lineTo(68, 26);
      c.lineTo(36, 12);
      c.quadraticCurveTo(-12, 56, -54, 0);
      c.closePath();
      c.fillStyle = p1;
      c.fill();
      c.stroke();
      if (!silhouetteOnly) {
        c.beginPath();
        c.moveTo(-12, -32);
        c.lineTo(6, 0);
        c.lineTo(-12, 32);
        c.strokeStyle = p2;
        c.lineWidth = 8;
        c.stroke();
        c.strokeStyle = ink;
        c.lineWidth = 4.5;
      }
    } else {
      // Koi, slim, or round
      const rx = fish.shape === "slim" ? 62 : fish.shape === "round" ? 48 : 56;
      const ry = fish.shape === "slim" ? 22 : fish.shape === "round" ? 36 : 30;
      // Dorsal fin
      c.beginPath();
      c.moveTo(-12, -ry + 2);
      c.quadraticCurveTo(6, -ry - 22, 26, -ry + 6);
      c.closePath();
      c.fillStyle = fin;
      c.fill();
      c.stroke();
      // Tail fin
      c.beginPath();
      c.moveTo(rx - 8, 0);
      c.lineTo(rx + 28, -24);
      c.quadraticCurveTo(rx + 18, 0, rx + 28, 24);
      c.closePath();
      c.fillStyle = fin;
      c.fill();
      c.stroke();
      // Main body
      c.beginPath();
      c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      c.fillStyle = p1;
      c.fill();
      c.stroke();

      if (!silhouetteOnly) {
        // Cel-shaded belly / pattern
        c.beginPath();
        c.ellipse(-6, ry * 0.28, rx * 0.65, ry * 0.45, 0, 0, Math.PI * 2);
        c.fillStyle = p2;
        c.fill();
        if (fish.shape === "koi") {
          c.beginPath();
          c.ellipse(12, -ry * 0.35, 16, 10, 0.2, 0, Math.PI * 2);
          c.fillStyle = accent;
          c.fill();
        }
      }
    }

    // Expressive Anime Eye
    if (!silhouetteOnly) {
      const eyeX = fish.shape === "jelly" ? -16 : fish.shape === "dragon" ? -56 : -32;
      const eyeY = fish.shape === "jelly" ? 4 : -6;
      c.beginPath();
      c.arc(eyeX, eyeY, 6.5, 0, Math.PI * 2);
      c.fillStyle = ink;
      c.fill();
      c.beginPath();
      c.arc(eyeX - 2, eyeY - 2, 2.3, 0, Math.PI * 2);
      c.fillStyle = "#ffffff";
      c.fill();
    }

    c.restore();
  }

  // ===== Ambient Particles (Sakura Petals / Fireflies / Starlight) =====
  function initPetals() {
    state.petals = [];
    for (let i = 0; i < 24; i++) {
      state.petals.push({
        x: Math.random() * 1200,
        y: Math.random() * 600,
        vx: 18 + Math.random() * 24,
        vy: 14 + Math.random() * 20,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.2,
        size: 5 + Math.random() * 5
      });
    }
  }

  // ===== Canvas Sizing =====
  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resizeCanvas);

  // ===== Scene Renderer =====
  function drawScene() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;

    const spot = getSpot();
    const horizon = h * 0.56;
    const ink = "#241938";

    // 1. Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
    skyGrad.addColorStop(0, spot.skyTop);
    skyGrad.addColorStop(0.6, spot.skyMid);
    skyGrad.addColorStop(1, spot.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizon + 2);

    // 2. Celestial Body (Sun or Crescent Moon)
    const sunX = w * 0.72;
    const sunY = horizon * 0.52;
    if (spot.id === "starlight_abyss") {
      ctx.fillStyle = "#fff5d6";
      ctx.beginPath();
      ctx.arc(sunX, sunY, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spot.skyMid;
      ctx.beginPath();
      ctx.arc(sunX + 14, sunY - 8, 34, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(255, 245, 228, 0.9)";
      ctx.beginPath();
      ctx.arc(sunX, sunY, 48, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Distant Mt. Fuji / Mountain Silhouette
    ctx.fillStyle = spot.mountain;
    ctx.beginPath();
    ctx.moveTo(w * 0.35, horizon);
    ctx.lineTo(w * 0.64, horizon - 115);
    ctx.lineTo(w * 0.72, horizon - 115);
    ctx.lineTo(w * 1.02, horizon);
    ctx.closePath();
    ctx.fill();

    // Snow cap on Mt Fuji
    ctx.fillStyle = "rgba(255, 250, 252, 0.68)";
    ctx.beginPath();
    ctx.moveTo(w * 0.64, horizon - 115);
    ctx.lineTo(w * 0.72, horizon - 115);
    ctx.lineTo(w * 0.77, horizon - 88);
    ctx.lineTo(w * 0.69, horizon - 96);
    ctx.lineTo(w * 0.64, horizon - 86);
    ctx.lineTo(w * 0.59, horizon - 92);
    ctx.closePath();
    ctx.fill();

    // 4. Spot-specific Landmark (Torii, Bamboo, Sea Stacks, Lanterns)
    if (spot.id === "sakura_pier" || spot.id === "starlight_abyss") {
      // Torii Gate in shallow water
      const tx = w * 0.78;
      const ty = horizon;
      ctx.fillStyle = spot.id === "starlight_abyss" ? "#6d28d9" : "#d62828";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      // Pillars
      ctx.fillRect(tx - 34, ty - 72, 10, 74);
      ctx.strokeRect(tx - 34, ty - 72, 10, 74);
      ctx.fillRect(tx + 24, ty - 72, 10, 74);
      ctx.strokeRect(tx + 24, ty - 72, 10, 74);
      // Crossbeams
      ctx.fillRect(tx - 44, ty - 56, 88, 9);
      ctx.strokeRect(tx - 44, ty - 56, 88, 9);
      ctx.beginPath();
      ctx.moveTo(tx - 54, ty - 78);
      ctx.quadraticCurveTo(tx, ty - 70, tx + 54, ty - 78);
      ctx.lineTo(tx + 48, ty - 66);
      ctx.quadraticCurveTo(tx, ty - 60, tx - 48, ty - 66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (spot.id === "bamboo_river") {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        const bx = w * (0.68 + i * 0.055);
        const sway = Math.sin(state.time * 1.4 + i) * 4;
        ctx.fillStyle = i % 2 === 0 ? "#40916c" : "#52b788";
        ctx.beginPath();
        ctx.moveTo(bx, horizon);
        ctx.lineTo(bx + sway, horizon - 140 - (i % 3) * 25);
        ctx.lineTo(bx + 10 + sway, horizon - 140 - (i % 3) * 25);
        ctx.lineTo(bx + 10, horizon);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (spot.id === "coral_cove") {
      ctx.fillStyle = "#2b5876";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.72, horizon);
      ctx.lineTo(w * 0.76, horizon - 78);
      ctx.lineTo(w * 0.84, horizon - 64);
      ctx.lineTo(w * 0.88, horizon);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 5. Shimmering Cel-Shaded Water
    const waterGrad = ctx.createLinearGradient(0, horizon, 0, h);
    waterGrad.addColorStop(0, spot.waterTop);
    waterGrad.addColorStop(1, spot.waterBot);
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Horizon line
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w, horizon);
    ctx.stroke();

    // Anime Water Highlights
    ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const y = horizon + 18 + i * ((h - horizon) / 8);
      const offset = Math.sin(state.time * 1.6 + i * 1.3) * 18;
      const segW = 48 + i * 14;
      ctx.beginPath();
      ctx.moveTo(w * 0.52 + offset - segW / 2, y);
      ctx.lineTo(w * 0.52 + offset + segW / 2, y);
      ctx.stroke();
    }

    // 6. Wooden Pier (Left Foreground)
    const pierW = Math.min(220, w * 0.34);
    const pierY = horizon + 26;
    ctx.fillStyle = "#8d5b4c";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    // Pier pilings
    ctx.fillRect(pierW * 0.25, pierY + 14, 14, h - pierY);
    ctx.strokeRect(pierW * 0.25, pierY + 14, 14, h - pierY);
    ctx.fillRect(pierW * 0.78, pierY + 14, 14, h - pierY);
    ctx.strokeRect(pierW * 0.78, pierY + 14, 14, h - pierY);
    // Pier deck
    ctx.fillStyle = "#b07d62";
    ctx.fillRect(-4, pierY, pierW, 18);
    ctx.strokeRect(-4, pierY, pierW, 18);

    // 7. Animated Anime Angler on Pier
    const anglerX = pierW * 0.72;
    const anglerY = pierY;
    const breathe = Math.sin(state.time * 2.5) * 1.5;

    // Flowing scarf
    ctx.fillStyle = "#ff5d8f";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(anglerX - 4, anglerY - 46 + breathe);
    const scarfWave = Math.sin(state.time * 5) * 6;
    ctx.quadraticCurveTo(anglerX - 24, anglerY - 48 + scarfWave, anglerX - 42, anglerY - 38 - scarfWave * 0.5);
    ctx.quadraticCurveTo(anglerX - 24, anglerY - 34 + scarfWave, anglerX - 4, anglerY - 38 + breathe);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Coat / Torso
    ctx.fillStyle = "#3a2e5c";
    ctx.beginPath();
    ctx.roundRect(anglerX - 13, anglerY - 44 + breathe, 26, 32, 8);
    ctx.fill();
    ctx.stroke();

    // Legs
    ctx.fillStyle = "#241938";
    ctx.fillRect(anglerX - 9, anglerY - 14, 7, 14);
    ctx.fillRect(anglerX + 2, anglerY - 14, 7, 14);

    // Head + Anime Hair
    ctx.fillStyle = "#ffe5d9";
    ctx.beginPath();
    ctx.arc(anglerX, anglerY - 56 + breathe, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hair
    ctx.fillStyle = "#2b1f44";
    ctx.beginPath();
    ctx.arc(anglerX - 1, anglerY - 59 + breathe, 14, Math.PI * 0.9, Math.PI * 2.15);
    ctx.fill();
    ctx.stroke();

    // Fishing Rod (bends with tension or cast)
    const rodBaseX = anglerX + 10;
    const rodBaseY = anglerY - 32 + breathe;
    const bend = state.phase === "REELING" ? state.tension * 26 : state.phase === "CASTING" ? -18 : 6;
    const rodTipX = rodBaseX + 58;
    const rodTipY = rodBaseY - 48 + bend;

    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rodBaseX, rodBaseY);
    ctx.quadraticCurveTo(rodBaseX + 34, rodBaseY - 34 + bend * 0.4, rodTipX, rodTipY);
    ctx.stroke();

    // Bobber Target Position
    const targetBobX = Math.max(pierW + 50, w * 0.55);
    const targetBobY = horizon + (h - horizon) * 0.36;

    if (state.phase === "IDLE") {
      state.bobberX = rodTipX + 4;
      state.bobberY = rodTipY + 18;
    } else if (state.phase === "CASTING") {
      const p = state.castProgress;
      state.bobberX = rodTipX + (targetBobX - rodTipX) * p;
      state.bobberY = rodTipY + (targetBobY - rodTipY) * p - Math.sin(p * Math.PI) * 90;
    } else {
      const bobOffset = state.phase === "BITE"
        ? Math.sin(state.time * 28) * 6
        : Math.sin(state.time * 3) * 2.5;
      state.bobberX = targetBobX;
      state.bobberY = targetBobY + bobOffset;
    }

    // Fishing Line
    ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    const midX = (rodTipX + state.bobberX) * 0.5;
    const sag = state.phase === "REELING" ? 4 : 24;
    ctx.quadraticCurveTo(midX, Math.max(rodTipY, state.bobberY) + sag, state.bobberX, state.bobberY);
    ctx.stroke();

    // Fish Shadow Approaching Bobber
    if (state.phase === "WAITING" || state.phase === "BITE") {
      const sx = state.bobberX + (1 - state.shadowProgress) * 95;
      const sy = state.bobberY + 14;
      ctx.fillStyle = "rgba(18, 12, 34, 0.36)";
      ctx.beginPath();
      ctx.ellipse(sx, sy, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Water Ripples
    state.ripples.forEach((rip) => {
      ctx.strokeStyle = `rgba(255, 255, 255, ${rip.alpha.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(rip.x, rip.y, rip.r, rip.r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Bobber
    if (state.phase !== "IDLE") {
      ctx.fillStyle = "#ff4d6d";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.bobberX, state.bobberY, 7, Math.PI, 0);
      ctx.fillStyle = "#ff4d6d";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(state.bobberX, state.bobberY, 7, 0, Math.PI);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(state.bobberX, state.bobberY, 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Expressive Anime Reaction Bubble (! / ? / ♪)
    if (state.reactionTimer > 0 && state.reactionText) {
      const bx = anglerX + 18;
      const by = anglerY - 82 + breathe;
      ctx.fillStyle = state.reactionText === "!" ? "#ffe066" : "#ffffff";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx - 16, by - 16, 32, 28, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = state.reactionText === "!" ? "#d62828" : ink;
      ctx.font = "900 18px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(state.reactionText, bx, by - 2);
    }

    // 8. Drifting Sakura Petals / Ambient Motes
    ctx.fillStyle = spot.accent;
    state.petals.forEach((p) => {
      ctx.save();
      ctx.translate(p.x % (w + 40), p.y % (h + 40));
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // ===== Main Update Loop =====
  let lastTs = performance.now();
  function tick(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    state.time += dt;

    // Ambient petals
    state.petals.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    });

    // Ripples
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const r = state.ripples[i];
      r.r += 34 * dt;
      r.alpha -= 0.75 * dt;
      if (r.alpha <= 0 || r.r >= r.max) state.ripples.splice(i, 1);
    }

    if (state.reactionTimer > 0) {
      state.reactionTimer -= dt;
    }

    // Phase logic
    if (state.phase === "CASTING") {
      state.castProgress += dt * 1.9;
      if (state.castProgress >= 1) {
        state.castProgress = 1;
        state.phase = "WAITING";
        const lure = getLure();
        state.waitDuration = (1.5 + Math.random() * 2.2) / lure.biteSpeed;
        state.timer = 0;
        SFX.splash();
        state.ripples.push({ x: state.bobberX, y: state.bobberY, r: 4, max: 44, alpha: 0.9 });
        syncActionBar();
      }
    } else if (state.phase === "WAITING") {
      state.timer += dt;
      state.shadowProgress = Math.min(1, state.timer / state.waitDuration);
      if (Math.random() < dt * 0.9) {
        state.ripples.push({ x: state.bobberX, y: state.bobberY, r: 4, max: 30, alpha: 0.5 });
      }
      if (state.timer >= state.waitDuration) {
        triggerBite();
      }
    } else if (state.phase === "BITE") {
      state.biteTimer -= dt;
      if (state.biteTimer <= 0) {
        failFishing("toastMissed");
      }
    } else if (state.phase === "REELING" && state.activeFish) {
      const fish = state.activeFish;
      const rod = getRod();

      // Sweet-spot physics (0 = bottom, 1 = top)
      const accel = state.holding ? 2.4 : -2.1;
      state.sweetVel = Math.max(-1.4, Math.min(1.4, state.sweetVel + accel * dt));
      state.sweetPos += state.sweetVel * dt;
      if (state.sweetPos < 0) {
        state.sweetPos = 0;
        state.sweetVel = 0;
      } else if (state.sweetPos > 1 - state.sweetHeight) {
        state.sweetPos = 1 - state.sweetHeight;
        state.sweetVel = 0;
      }

      // Fish AI movement
      state.fishMoveTimer -= dt;
      if (state.fishMoveTimer <= 0) {
        state.fishMoveTimer = Math.max(0.25, 0.95 - fish.difficulty * 0.55) + Math.random() * 0.35;
        state.fishTarget = 0.08 + Math.random() * 0.84;
      }
      const fishSpeed = 0.55 + fish.difficulty * 1.1;
      const diff = state.fishTarget - state.fishPos;
      state.fishPos += Math.sign(diff) * Math.min(Math.abs(diff), fishSpeed * dt);

      // Overlap check
      const inSweet =
        state.fishPos >= state.sweetPos - 0.03 &&
        state.fishPos <= state.sweetPos + state.sweetHeight + 0.03;

      if (inSweet) {
        state.catchProgress += (0.28 + (1 - fish.difficulty) * 0.1) * dt;
        state.tension = Math.max(0, state.tension - 0.35 * rod.tensionResist * dt);
      } else {
        state.catchProgress = Math.max(0, state.catchProgress - 0.09 * dt);
        const tensionGain = (0.24 + fish.difficulty * 0.22) / rod.tensionResist;
        state.tension += tensionGain * dt;
      }

      // Update Reel HUD DOM
      const trackH = 190; // CSS track height reference
      el.sweetZone.style.bottom = `${state.sweetPos * 100}%`;
      el.sweetZone.style.height = `${state.sweetHeight * 100}%`;
      el.fishMarker.style.bottom = `calc(${state.fishPos * 100}% - 15px)`;
      const cPct = Math.min(100, Math.round(state.catchProgress * 100));
      const tPct = Math.min(100, Math.round(state.tension * 100));
      el.catchPct.textContent = `${cPct}%`;
      el.catchFill.style.height = `${cPct}%`;
      el.tensionPct.textContent = `${tPct}%`;
      el.tensionFill.style.height = `${tPct}%`;
      void trackH;

      if (state.tension >= 1) {
        SFX.snap();
        failFishing("toastSnapped");
      } else if (state.catchProgress >= 1) {
        completeCatch();
      }
    }

    drawScene();
    requestAnimationFrame(tick);
  }

  // ===== Boot =====
  resizeCanvas();
  initPetals();
  syncI18n();
  if (!save.tutorialSeen) {
    el.tutorialModal.classList.remove("hidden");
  }
  requestAnimationFrame(tick);
})();
