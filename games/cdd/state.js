/* Cena della Ditta 2026 — persistent scores, medals, outfits, language */

const KEY = 'cdd.save.v2';

/* Single source of truth for the minigames. `core` games form the original
 * dinner (Pagella, rank, DJ unlock); every game can count toward the daily
 * challenge. `controls`: runner | dj | action | hold | none. */
export const GAMES = [
  {
    id: 'runner', no: '01', core: true, art: 'assets/generated/props/table.webp',
    controls: 'runner', music: 'runner',
    title: { it: 'NON SALTARE SUI TAVOLI', en: 'DO NOT JUMP ON THE TABLES' },
    desc: {
      it: 'Schiva i tavoli, salta solo gli ostacoli bassi. Se salti su un tavolo, la cena è finita.',
      en: 'Dodge the tables, jump only over low obstacles. Jump on a table and dinner is over.'
    },
    howto: {
      it: ['Cambia corsia con ◀ ▶ o scorrendo il dito.', 'SALTA solo sopra gli ostacoli bassi.', 'Mai saltare su un tavolo: la cena finisce subito.'],
      en: ['Change lane with ◀ ▶ or by swiping.', 'JUMP only over low obstacles.', 'Never jump on a table: dinner ends at once.']
    },
    keys: { it: '← → corsie · ↑/Spazio salta · X lancia', en: '← → lanes · ↑/Space jump · X throw' },
    thresholds: [600, 1200, 1800]
  },
  {
    id: 'throw', no: '02', core: true, art: 'assets/generated/powerups/plate.webp',
    controls: 'none', music: 'runner',
    title: { it: 'USA & GETTA', en: 'USE & THROW' },
    desc: {
      it: 'Lancia i piatti di carta verso i bersagli della trattoria. Dieci piatti, zero scuse.',
      en: 'Throw paper plates at the trattoria targets. Ten plates, no excuses.'
    },
    howto: {
      it: ['Tocca un bersaglio o trascina per mirare.', 'Colpi di fila = moltiplicatore.', 'Svuota lo scaffale: +2 piatti.'],
      en: ['Tap a target or drag to aim.', 'Hits in a row = multiplier.', 'Clear the shelf: +2 plates.']
    },
    keys: { it: '← → scegli · Spazio lancia', en: '← → pick · Space throw' },
    thresholds: [500, 1100, 1800]
  },
  {
    id: 'raffle', no: '03', core: true, art: 'assets/generated/items/ticket.webp',
    controls: 'action', music: 'hub', actionLabel: { it: 'FERMA', en: 'STOP' },
    title: { it: 'RIFFA', en: 'RAFFLE' },
    desc: {
      it: 'Ferma i tre rulli al momento giusto e fai tris. Premi improbabili, gloria eterna.',
      en: 'Stop the three reels at the right moment for three of a kind. Unlikely prizes, eternal glory.'
    },
    howto: {
      it: ['Premi FERMA per bloccare un rullo alla volta.', 'Tre simboli uguali = tris.', 'Il terzo rullo rallenta: aspetta il momento.'],
      en: ['Press STOP to lock one reel at a time.', 'Three matching symbols = three of a kind.', 'The third reel slows down: wait for it.']
    },
    keys: { it: 'Spazio/Invio ferma', en: 'Space/Enter stop' },
    thresholds: [350, 750, 1200]
  },
  {
    id: 'outfit', no: '04', core: true, art: 'assets/generated/chars/player_elegant_front.webp',
    controls: 'none', music: 'hub',
    title: { it: 'MIGLIOR OUTFIT', en: 'BEST OUTFIT' },
    desc: {
      it: 'Otto situazioni, tre look, una giuria spietata. Vesti bene la cena.',
      en: 'Eight situations, three looks, a ruthless jury. Dress for dinner.'
    },
    howto: {
      it: ['Leggi la situazione e chi ti giudica.', 'Scegli uno dei tre look.', 'Il look perfetto vale di più, e in serie ancora di più.'],
      en: ['Read the situation and who is judging.', 'Pick one of three looks.', 'The perfect look scores most, streaks even more.']
    },
    keys: { it: '1 2 3 scegli', en: '1 2 3 pick' },
    thresholds: [420, 620, 820]
  },
  {
    id: 'dj', no: '05', core: true, final: true, requiresCore: true, art: 'assets/generated/chars/dj.webp',
    controls: 'dj', music: 'dj',
    title: { it: 'DJ SET', en: 'DJ SET' },
    desc: {
      it: 'Il finale: segui il beat, riempi la pista e porta la cena fino in fondo.',
      en: 'The finale: follow the beat, fill the floor and take dinner all the way.'
    },
    howto: {
      it: ['Le note scendono su quattro corsie.', 'Tocca la corsia quando la nota è sulla linea.', 'Serie lunghe accendono la FEVER.'],
      en: ['Notes fall on four lanes.', 'Tap the lane when the note hits the line.', 'Long streaks light up FEVER.']
    },
    keys: { it: '1 2 3 4 o D F J K', en: '1 2 3 4 or D F J K' },
    thresholds: [1200, 2600, 4200]
  },
  {
    id: 'toast', no: '06', core: false, isNew: true, art: 'assets/generated/items/flute.webp',
    controls: 'hold', music: 'hub', actionLabel: { it: 'TIENI PER VERSARE', en: 'HOLD TO POUR' },
    title: { it: 'BRINDISI', en: 'THE TOAST' },
    desc: {
      it: 'Versa lo spumante fino alla riga d\'oro. La schiuma sale: non far traboccare.',
      en: 'Pour the bubbly up to the gold line. The foam rises: do not spill.'
    },
    howto: {
      it: ['Tieni premuto per versare, rilascia per fermarti.', 'La schiuma sale ancora un po\' dopo il rilascio.', 'Più sei vicino alla riga d\'oro, più punti.'],
      en: ['Hold to pour, release to stop.', 'The foam keeps rising a little after release.', 'The closer to the gold line, the more points.']
    },
    keys: { it: 'Tieni premuto Spazio', en: 'Hold Space' },
    thresholds: [1000, 1800, 2700]
  },
  {
    id: 'gifts', no: '07', core: false, isNew: true, art: 'assets/generated/items/gift_gold.webp',
    controls: 'none', music: 'hub',
    title: { it: 'SCAMBIO DI REGALI', en: 'GIFT SWAP' },
    desc: {
      it: 'Memory del Babbo Segreto: ritrova le coppie di regali prima che finisca la festa.',
      en: 'Secret Santa memory: match the gift pairs before the party ends.'
    },
    howto: {
      it: ['Gira due pacchetti alla volta.', 'Due uguali restano scoperti.', 'Coppie di fila e tempo avanzato danno bonus.'],
      en: ['Turn two parcels at a time.', 'Two matching ones stay open.', 'Pairs in a row and spare time give bonuses.']
    },
    keys: { it: 'Frecce muovi · Spazio gira', en: 'Arrows move · Space turn' },
    thresholds: [800, 1400, 1900]
  },
  {
    id: 'photo', no: '08', core: false, isNew: true, art: 'assets/generated/props/camera.webp',
    controls: 'action', music: 'hub', actionLabel: { it: 'SCATTA', en: 'SNAP' },
    title: { it: 'FOTO DI GRUPPO', en: 'GROUP PHOTO' },
    desc: {
      it: 'Scatta quando tutti sorridono. C\'è sempre qualcuno con gli occhi chiusi.',
      en: 'Snap when everyone smiles. Someone always has their eyes shut.'
    },
    howto: {
      it: ['Guarda i colleghi: ★ = pronto a sorridere.', 'Premi SCATTA quando più gente possibile è pronta.', 'Tutti pronti = foto perfetta e bonus.'],
      en: ['Watch the colleagues: ★ = ready to smile.', 'Press SNAP when as many as possible are ready.', 'Everyone ready = perfect photo and bonus.']
    },
    keys: { it: 'Spazio/Invio scatta', en: 'Space/Enter snap' },
    thresholds: [1800, 3000, 4200]
  },
  {
    id: 'tortelli', no: '09', core: false, isNew: true, art: 'assets/generated/props/tray.webp',
    controls: 'none', music: 'runner',
    title: { it: 'TORTELLI AL VOLO', en: 'FLYING TORTELLI' },
    desc: {
      it: 'Dalla cucina piovono piatti: prendi i tortelli col vassoio, schiva le bottiglie.',
      en: 'Dishes rain from the kitchen: catch tortelli on the tray, dodge the bottles.'
    },
    howto: {
      it: ['Trascina il vassoio a destra e sinistra.', 'Prendi tortelli e panettoni; l\'espresso rallenta il tempo.', 'Tre bottiglie prese e il turno finisce.'],
      en: ['Drag the tray left and right.', 'Catch tortelli and panettone; espresso slows time.', 'Catch three bottles and the shift ends.']
    },
    keys: { it: '← → o A D muovi', en: '← → or A D move' },
    thresholds: [1200, 2200, 3200]
  }
];

export const CORE_IDS = GAMES.filter((g) => g.core).map((g) => g.id);
export const DAILY_TARGET = 5;

export function gameById(id) {
  return GAMES.find((g) => g.id === id) || null;
}

export const OUTFITS = {
  classic: {
    id: 'classic',
    label: { it: 'Classico', en: 'Classic' },
    tag: { it: 'Caldo & Casual', en: 'Cozy & Casual' },
    desc: { it: 'Maglione a righe, berretto e sciarpa. Parte con uno scudo.', en: 'Striped sweater, beanie and scarf. Starts with a shield.' }
  },
  elegant: {
    id: 'elegant',
    label: { it: 'Elegante', en: 'Elegant' },
    tag: { it: 'Gala & Stile', en: 'Gala & Sharp' },
    desc: { it: 'Giacca scura e farfallino rosso. +20% punti nel runner.', en: 'Dark suit and red bow tie. +20% points in the runner.' }
  },
  sweater: {
    id: 'sweater',
    label: { it: 'Brutto Maglione', en: 'Ugly Sweater' },
    tag: { it: 'Spirito Natalizio', en: 'Festive Chaos' },
    desc: { it: 'Verde, rosso, alberelli. Magnete per panettoni più largo.', en: 'Green, red, little trees. Wider panettone magnet.' }
  }
};

const MEDALS = ['—', '🥉', '🥈', '🥇'];
const BASE_GAME_IDS = ['runner', 'throw', 'raffle', 'outfit'];

function perGame(value) {
  const out = {};
  for (const g of GAMES) out[g.id] = value;
  return out;
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function defaults() {
  return {
    lang: 'it',
    outfit: 'classic',
    scores: perGame(0),
    medals: perGame(0),
    plays: perGame(0),
    howto: {},
    tableViolations: 0,
    panettone: 0,
    tickets: 0,
    daily: { date: '', played: [], done: false },
    streak: 0,
    bestStreak: 0,
    lastComplete: ''
  };
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

export function normalise(data) {
  const base = defaults();
  if (!data || typeof data !== 'object') return base;
  base.lang = data.lang === 'en' ? 'en' : 'it';
  base.outfit = OUTFITS[data.outfit] ? data.outfit : 'classic';
  for (const game of GAMES) {
    const id = game.id;
    base.scores[id] = Math.max(0, Number(data.scores && data.scores[id]) || 0);
    base.medals[id] = Math.max(0, Math.min(3, Number(data.medals && data.medals[id]) || 0));
    base.plays[id] = Math.max(0, Number(data.plays && data.plays[id]) || 0);
  }
  if (data.howto && typeof data.howto === 'object') {
    for (const game of GAMES) if (data.howto[game.id]) base.howto[game.id] = true;
  }
  base.tableViolations = Math.max(0, Number(data.tableViolations) || 0);
  base.panettone = Math.max(0, Number(data.panettone) || 0);
  base.tickets = Math.max(0, Number(data.tickets) || 0);
  const daily = data.daily && typeof data.daily === 'object' ? data.daily : {};
  const played = Array.isArray(daily.played)
    ? daily.played.filter((id) => GAMES.some((g) => g.id === id))
    : [];
  base.daily = {
    date: typeof daily.date === 'string' ? daily.date : '',
    played: [...new Set(played)],
    done: !!daily.done
  };
  base.streak = Math.max(0, Math.floor(Number(data.streak) || 0));
  base.bestStreak = Math.max(base.streak, Math.max(0, Math.floor(Number(data.bestStreak) || 0)));
  base.lastComplete = typeof data.lastComplete === 'string' ? data.lastComplete : '';
  return base;
}

export const Save = {
  data: normalise(read()),
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
      const total = GAMES.reduce((sum, g) => sum + (this.data.scores[g.id] || 0), 0);
      localStorage.setItem('cddHighScore', String(total));
    } catch (e) { /* noop */ }
  },
  medalFor(id, score) {
    const game = GAMES.find((g) => g.id === id);
    if (!game) return 0;
    let medal = 0;
    for (let i = 0; i < game.thresholds.length; i++) {
      if (score >= game.thresholds[i]) medal = i + 1;
    }
    return medal;
  },
  nextThreshold(id, score) {
    const game = GAMES.find((g) => g.id === id);
    if (!game) return null;
    for (let i = 0; i < game.thresholds.length; i++) {
      if (score < game.thresholds[i]) {
        return { medal: MEDALS[i + 1], target: game.thresholds[i] };
      }
    }
    return null;
  },
  medalLabel(medal) { return MEDALS[medal] || MEDALS[0]; },
  record(id, score, extra = {}, now = new Date()) {
    const game = GAMES.find((g) => g.id === id);
    if (!game) return { best: 0, medal: 0, runMedal: 0, record: false, dailyCompleted: false, streak: this.data.streak || 0 };
    const clean = Math.max(0, Math.floor(score));
    const best = Math.max(this.data.scores[id] || 0, clean);
    const isRecord = clean > (this.data.scores[id] || 0);
    this.data.scores[id] = best;
    this.data.plays[id] = (this.data.plays[id] || 0) + 1;
    this.data.tableViolations += Number(extra.tableViolations) || 0;
    this.data.panettone += Number(extra.panettone) || 0;
    this.data.tickets += Number(extra.tickets) || 0;
    const runMedal = this.medalFor(id, clean);
    const medal = Math.max(this.data.medals[id] || 0, this.medalFor(id, best));
    this.data.medals[id] = medal;
    const dailyCompleted = this.touchDaily(id, now);
    this.save();
    return {
      best, medal, runMedal, record: isRecord,
      dailyCompleted,
      streak: this.data.streak || 0
    };
  },
  /* "Sfida della serata": play DAILY_TARGET different minigames today.
   * Completing it on consecutive days grows the streak (a skipped day resets it to 1). */
  touchDaily(id, now = new Date()) {
    const key = todayKey(now);
    if (!this.data.daily || this.data.daily.date !== key) {
      this.data.daily = { date: key, played: [], done: false };
    }
    const daily = this.data.daily;
    if (!daily.played.includes(id)) daily.played.push(id);
    if (daily.done || daily.played.length < DAILY_TARGET) return false;
    daily.done = true;
    const yesterday = todayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    if (this.data.lastComplete === key) {
      /* already counted today */
    } else if (this.data.lastComplete === yesterday) {
      this.data.streak = (this.data.streak || 0) + 1;
    } else {
      this.data.streak = 1;
    }
    this.data.bestStreak = Math.max(this.data.bestStreak || 0, this.data.streak || 0);
    this.data.lastComplete = key;
    return true;
  },
  dailyProgress(now = new Date()) {
    const key = todayKey(now);
    const raw = this.data.daily && this.data.daily.date === key ? this.data.daily : null;
    const played = raw ? raw.played.filter((id) => GAMES.some((g) => g.id === id)) : [];
    const count = Math.min(DAILY_TARGET, played.length);
    const done = !!(raw && raw.done) && count >= DAILY_TARGET;
    return {
      date: key,
      played: count,
      total: DAILY_TARGET,
      remaining: Math.max(0, DAILY_TARGET - count),
      done,
      streak: this.data.streak || 0,
      bestStreak: this.data.bestStreak || 0
    };
  },
  outfit() { return OUTFITS[this.data.outfit] || OUTFITS.classic; },
  setOutfit(id) {
    if (!OUTFITS[id]) return;
    this.data.outfit = id;
    this.save();
  },
  basePlayedCount() {
    return BASE_GAME_IDS.filter((id) => (this.data.plays[id] || 0) > 0).length;
  },
  isDjUnlocked() {
    return BASE_GAME_IDS.every((id) => (this.data.plays[id] || 0) > 0);
  },
  /* Pagella of the original dinner: the five core games. */
  allPlayed() {
    return CORE_IDS.every((id) => (this.data.plays[id] || 0) > 0);
  },
  playedCount() {
    return GAMES.filter((g) => (this.data.plays[g.id] || 0) > 0).length;
  },
  isLocked(id) {
    const game = gameById(id);
    return !!(game && game.requiresCore && !this.isDjUnlocked());
  },
  seenHowto(id) { return !!(this.data.howto && this.data.howto[id]); },
  markHowto(id) {
    if (!gameById(id)) return;
    this.data.howto = this.data.howto || {};
    this.data.howto[id] = true;
    this.save();
  },
  resetHowto() {
    this.data.howto = {};
    this.save();
  },
  earnedMedalsCount() {
    return GAMES.filter((g) => (this.data.medals[g.id] || 0) > 0).length;
  },
  goldMedalsCount() {
    return GAMES.filter((g) => (this.data.medals[g.id] || 0) >= 3).length;
  },
  coreGoldCount() {
    return CORE_IDS.filter((id) => (this.data.medals[id] || 0) >= 3).length;
  },
  coreTotal() {
    return CORE_IDS.reduce((sum, id) => sum + (this.data.scores[id] || 0), 0);
  },
  total() {
    return GAMES.reduce((sum, g) => sum + (this.data.scores[g.id] || 0), 0);
  },
  dinnerRank(lang = 'it') {
    /* The rank judges the original five-course dinner; extra games add to
     * the grand total but never make a rank harder to reach. */
    const total = this.coreTotal();
    const golds = this.coreGoldCount();
    const violations = this.data.tableViolations || 0;
    if (golds >= CORE_IDS.length) {
      return lang === 'en' ? 'LEGEND OF THE COMPANY DINNER' : 'LEGGENDA DELLA CENA AZIENDALE';
    }
    if (violations >= 3 && total < 4000) {
      return lang === 'en' ? 'CHRONIC TABLE ACROBAT' : 'ACROBATA RECIDIVO DEI TAVOLI';
    }
    if (total >= 7000) {
      return lang === 'en' ? 'EMPLOYEE OF THE YEAR' : "IMPIEGATO DELL'ANNO";
    }
    if (total >= 4500) {
      return lang === 'en' ? 'SOUL OF THE TRATTORIA' : 'ANIMA DELLA TRATTORIA';
    }
    if (total >= 2500) {
      return lang === 'en' ? 'PANETTONE SURVIVOR' : 'SOPRAVVISSUTO AL PANETTONE';
    }
    return lang === 'en' ? 'HONORABLE GUEST' : 'OSPITE ONORARIO';
  },
  reset() {
    const lang = this.data.lang;
    this.data = defaults();
    this.data.lang = lang;
    this.save();
  }
};
