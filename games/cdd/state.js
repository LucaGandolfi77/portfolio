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
    thresholds: [400, 900, 1500]
  },
  {
    id: 'raffle', no: '03', art: 'assets/generated/items/ticket.webp',
    title: { it: 'RIFFA', en: 'RAFFLE' },
    desc: {
      it: 'Ferma i tre rulli e prova a fare tris. I premi sono improbabili, la gloria è eterna.',
      en: 'Stop the three reels and try for three of a kind. The prizes are unlikely, the glory eternal.'
    },
    thresholds: [300, 700, 1100]
  },
  {
    id: 'outfit', no: '04', art: 'assets/generated/chars/player_elegant_front.webp',
    title: { it: 'MIGLIOR OUTFIT', en: 'BEST OUTFIT' },
    desc: {
      it: 'Otto situazioni, tre look, una giuria spietata. Vesti bene la cena.',
      en: 'Eight situations, three looks, a ruthless jury. Dress for dinner.'
    },
    thresholds: [300, 500, 700]
  },
  {
    id: 'dj', no: '05', art: 'assets/generated/chars/dj.webp',
    title: { it: 'DJ SET', en: 'DJ SET' },
    desc: {
      it: 'Il finale: segui il beat, riempi la pista e porta la cena fino in fondo.',
      en: 'The finale: follow the beat, fill the floor and take dinner all the way.'
    },
    thresholds: [800, 2000, 3500]
  }
];

export const OUTFITS = {
  classic: {
    id: 'classic',
    label: { it: 'Classico', en: 'Classic' },
    desc: { it: 'Maglione a righe, berretto e sciarpa. Parte con uno scudo.', en: 'Striped sweater, beanie and scarf. Starts with a shield.' }
  },
  elegant: {
    id: 'elegant',
    label: { it: 'Elegante', en: 'Elegant' },
    desc: { it: 'Giacca scura e farfallino rosso. +20% punti.', en: 'Dark suit and red bow tie. +20% points.' }
  },
  sweater: {
    id: 'sweater',
    label: { it: 'Brutto Maglione', en: 'Ugly Sweater' },
    desc: { it: 'Verde, rosso, alberelli. Magnete per panettoni più largo.', en: 'Green, red, little trees. Wider panettone magnet.' }
  }
};

const MEDALS = ['—', '🥉', '🥈', '🥇'];

function defaults() {
  return {
    lang: 'it',
    outfit: 'classic',
    scores: { runner: 0, throw: 0, raffle: 0, outfit: 0, dj: 0 },
    medals: { runner: 0, throw: 0, raffle: 0, outfit: 0, dj: 0 },
    plays: { runner: 0, throw: 0, raffle: 0, outfit: 0, dj: 0 },
    tableViolations: 0,
    panettone: 0,
    tickets: 0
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
  return base;
}

export const Save = {
  data: normalise(read()),
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
      // Legacy record key used by the portfolio catalog.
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
  medalLabel(medal) { return MEDALS[medal] || MEDALS[0]; },
  record(id, score, extra = {}) {
    const game = GAMES.find((g) => g.id === id);
    if (!game) return { best: 0, medal: 0, record: false };
    const best = Math.max(this.data.scores[id] || 0, Math.floor(score));
    const isRecord = best > (this.data.scores[id] || 0);
    this.data.scores[id] = best;
    this.data.plays[id] = (this.data.plays[id] || 0) + 1;
    this.data.tableViolations += Number(extra.tableViolations) || 0;
    this.data.panettone += Number(extra.panettone) || 0;
    this.data.tickets += Number(extra.tickets) || 0;
    const medal = Math.max(this.data.medals[id] || 0, this.medalFor(id, best));
    this.data.medals[id] = medal;
    this.save();
    return { best, medal, record: isRecord };
  },
  outfit() { return OUTFITS[this.data.outfit] || OUTFITS.classic; },
  setOutfit(id) {
    if (!OUTFITS[id]) return;
    this.data.outfit = id;
    this.save();
  },
  isDjUnlocked() {
    return ['runner', 'throw', 'raffle', 'outfit'].every((id) => (this.data.plays[id] || 0) > 0);
  },
  allPlayed() {
    return GAMES.every((g) => (this.data.plays[g.id] || 0) > 0);
  },
  total() {
    return GAMES.reduce((sum, g) => sum + (this.data.scores[g.id] || 0), 0);
  },
  reset() {
    this.data = defaults();
    this.save();
  }
};
