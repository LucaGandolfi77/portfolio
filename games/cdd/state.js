/* Cena della Ditta 2026 — persistent scores, medals, outfits, language */

const KEY = 'cdd.save.v2';

export const GAMES = [
  {
    id: 'runner', no: '01', art: 'assets/generated/props/table.webp',
    title: { it: 'NON SALTARE SUI TAVOLI', en: 'DO NOT JUMP ON THE TABLES' },
    desc: {
      it: 'Schiva i tavoli, salta solo gli ostacoli bassi. Se salti su un tavolo, la cena è finita.',
      en: 'Dodge the tables, jump only over low obstacles. Jump on a table and dinner is over.'
    },
    thresholds: [600, 1200, 1800]
  },
  {
    id: 'throw', no: '02', art: 'assets/generated/powerups/plate.webp',
    title: { it: 'USA & GETTA', en: 'USE & THROW' },
    desc: {
      it: 'Lancia i piatti di carta verso i bersagli della trattoria. Dieci piatti, zero scuse.',
      en: 'Throw paper plates at the trattoria targets. Ten plates, no excuses.'
    },
    thresholds: [500, 1100, 1800]
  },
  {
    id: 'raffle', no: '03', art: 'assets/generated/items/ticket.webp',
    title: { it: 'RIFFA', en: 'RAFFLE' },
    desc: {
      it: 'Ferma i tre rulli al momento giusto e fai tris. Premi improbabili, gloria eterna.',
      en: 'Stop the three reels at the right moment for three of a kind. Unlikely prizes, eternal glory.'
    },
    thresholds: [350, 750, 1200]
  },
  {
    id: 'outfit', no: '04', art: 'assets/generated/chars/player_elegant_front.webp',
    title: { it: 'MIGLIOR OUTFIT', en: 'BEST OUTFIT' },
    desc: {
      it: 'Otto situazioni, tre look, una giuria spietata. Vesti bene la cena.',
      en: 'Eight situations, three looks, a ruthless jury. Dress for dinner.'
    },
    thresholds: [420, 620, 820]
  },
  {
    id: 'dj', no: '05', art: 'assets/generated/chars/dj.webp',
    title: { it: 'DJ SET', en: 'DJ SET' },
    desc: {
      it: 'Il finale: segui il beat, riempi la pista e porta la cena fino in fondo.',
      en: 'The finale: follow the beat, fill the floor and take dinner all the way.'
    },
    thresholds: [1200, 2600, 4200]
  }
];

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
    scores: { runner: 0, throw: 0, raffle: 0, outfit: 0, dj: 0 },
    medals: { runner: 0, throw: 0, raffle: 0, outfit: 0, dj: 0 },
    plays: { runner: 0, throw: 0, raffle: 0, outfit: 0, dj: 0 },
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

function normalise(data) {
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
  /* "Sfida della serata": play all five minigames today. Completing it on
   * consecutive days grows the streak (a skipped day resets it to 1). */
  touchDaily(id, now = new Date()) {
    const key = todayKey(now);
    if (!this.data.daily || this.data.daily.date !== key) {
      this.data.daily = { date: key, played: [], done: false };
    }
    const daily = this.data.daily;
    if (!daily.played.includes(id)) daily.played.push(id);
    if (daily.done || !GAMES.every((g) => daily.played.includes(g.id))) return false;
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
    const done = !!(raw && raw.done) && played.length === GAMES.length;
    return {
      date: key,
      played: played.length,
      total: GAMES.length,
      remaining: Math.max(0, GAMES.length - played.length),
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
  allPlayed() {
    return GAMES.every((g) => (this.data.plays[g.id] || 0) > 0);
  },
  earnedMedalsCount() {
    return GAMES.filter((g) => (this.data.medals[g.id] || 0) > 0).length;
  },
  goldMedalsCount() {
    return GAMES.filter((g) => (this.data.medals[g.id] || 0) >= 3).length;
  },
  total() {
    return GAMES.reduce((sum, g) => sum + (this.data.scores[g.id] || 0), 0);
  },
  dinnerRank(lang = 'it') {
    const total = this.total();
    const golds = this.goldMedalsCount();
    const violations = this.data.tableViolations || 0;
    if (golds >= 5) {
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
