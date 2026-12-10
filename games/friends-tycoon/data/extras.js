/* EXTRAS — Combo di Coppia, Sponsor dell'Impero, Stili Arredo 3D, Dilemmi Interattivi. */
'use strict';

const SYNERGIES = [
  {
    id: 're_tavola', pair: ['dario', 'tubo'], emoji: '🍖',
    name: 'Re della Tavola',
    desc: '+30% ❤️ quando organizzano cibo o feste insieme.',
    cats: ['casa'], acts: ['pizza', 'cena', 'grigliata', 'festa'],
    happyMul: 1.30, repMul: 1.10
  },
  {
    id: 'coppia_oro', pair: ['coppe', 'franci'], emoji: '💘',
    name: 'Coppia d\'Oro',
    desc: '+25% ❤️ e +25% ⭐ in qualsiasi attività insieme!',
    happyMul: 1.25, repMul: 1.25
  },
  {
    id: 'notte_infinita', pair: ['tommy', 'ricca'], emoji: '🎸',
    name: 'Notte Infinita',
    desc: '+20% ⭐ e -30% consumo energia per tutto il gruppo.',
    repMul: 1.20, energyMul: 0.70
  },
  {
    id: 'algoritmo', pair: ['ruben', 'gando'], emoji: '💻',
    name: 'Algoritmo del Divertimento',
    desc: 'Ottimizzano tutto: +€35 cashback e +15% ❤️.',
    happyMul: 1.15, moneyBonus: 35
  },
  {
    id: 'fuga_improvvisa', pair: ['luca', 'pietro'], emoji: '✈️',
    name: 'Fuga Improvvisa',
    desc: '+35% ❤️ e +20% ⭐ nei viaggi!',
    cats: ['viaggio'],
    happyMul: 1.35, repMul: 1.20
  },
  {
    id: 'vip_locale', pair: ['doris', 'fede'], emoji: '🥂',
    name: 'VIP del Locale',
    desc: '+30% ⭐ nelle serate fuori casa!',
    cats: ['fuori'],
    happyMul: 1.15, repMul: 1.30
  },
  {
    id: 'caos_peloso', pair: ['armandino', 'marci'], emoji: '🐹',
    name: 'Caos Peloso',
    desc: '+20% ❤️ e Armandino trova +€25 sotto il divano!',
    happyMul: 1.20, moneyBonus: 25
  }
];

const SPONSORS = [
  {
    id: 'pizzeria_enzo', emoji: '🍕', name: 'Pizzeria Da Enzo',
    repReq: 35, dailyIncome: 55,
    perk: 'Pizza e Cena costano il 20% in meno.',
    perkType: 'foodDiscount', perkVal: 0.20
  },
  {
    id: 'birrificio_quartiere', emoji: '🍺', name: 'Birrificio Artigianale',
    repReq: 110, dailyIncome: 120,
    perk: '+15% ❤️ su Aperitivi, Feste e Karaoke.',
    perkType: 'partyHappy', perkVal: 0.15
  },
  {
    id: 'felpe_ricca', emoji: '🧥', name: 'Felpe di Ricca™',
    repReq: 220, dailyIncome: 230,
    perk: '+15% ⭐ Reputazione su tutte le attività.',
    perkType: 'repBoost', perkVal: 0.15
  },
  {
    id: 'energy_armandino', emoji: '⚡', name: 'Armandino Energy',
    repReq: 380, dailyIncome: 390,
    perk: '+10 ⚡ energia extra ogni giorno a tutti gli amici.',
    perkType: 'dailyEnergy', perkVal: 10
  },
  {
    id: 'festival_nazionale', emoji: '🎪', name: 'Impero Fest Sponsor',
    repReq: 650, dailyIncome: 750,
    perk: '+25% ❤️ su tutte le attività e +10 Hype extra!',
    perkType: 'megaHappy', perkVal: 0.25
  }
];

const THEME_ITEMS = [
  { id: 'pastello', name: 'Midnight Rose', emoji: '🌙', price: 0, comfort: 0, desc: 'Vetro scuro, riflessi magenta e luce calda serale.' },
  { id: 'loft', name: 'Obsidian Loft', emoji: '🖤', price: 450, comfort: 2, desc: 'Legno scuro, ambra e atmosfera urbana (+2 comfort).' },
  { id: 'tropicale', name: 'Laguna Notturna', emoji: '🌊', price: 1100, comfort: 4, desc: 'Acqua turchese e luci oceaniche rilassanti (+4 comfort).' },
  { id: 'cyber', name: 'Cyber Liquid', emoji: '⚡', price: 2400, comfort: 6, desc: 'Neon ciano, viola elettrico e vibrazioni club (+6 comfort).' },
  { id: 'reale', name: 'Velluto Reale', emoji: '👑', price: 5000, comfort: 10, desc: 'Oro, velluto prugna e lusso da Impero (+10 comfort).' }
];

const DILEMMAS = [
  {
    id: 'vicino_bussa', emoji: '🚪',
    title: 'Il vicino bussa alla porta!',
    text: 'È in pigiama e vi guarda storto per il volume della musica. Come gestite la situazione?',
    choices: [
      { label: '🍕 Offrigli pizza e birra (-€15)', money: -15, happy: 28, rep: 8, hype: 15, outcome: 'Il vicino si siede sul divano e non se ne va più! Nuovo fan numero uno.' },
      { label: '🎤 Invitalo al karaoke!', money: 0, happy: 35, rep: 12, hype: 22, risk: 0.35, failMoney: -40, failHappy: -10, outcome: 'Canta meglio di tutti voi! Serata epica!', failOutcome: 'Stacca il contatore della luce e chiama l\'amministratore (-€40 multa).' },
      { label: '🤫 Abbassa un filo il volume', money: 0, happy: 6, rep: 2, hype: 5, outcome: 'Pace diplomatica. Si continua in modalità stealth.' }
    ]
  },
  {
    id: 'armandino_evaso', emoji: '🐹',
    title: 'Allarme rosso: Armandino è scappato!',
    text: 'La gabbietta è aperta e si sentono zampette velocissime dietro il divano.',
    choices: [
      { label: '🧀 Esca gourmet di formaggio (-€10)', money: -10, happy: 24, rep: 4, hype: 14, outcome: 'Armandino esce subito, mangia e vi porta una moneta trovata sotto il mobile! (+€20)', extraMoney: 20 },
      { label: '🔦 Caccia di squadra al buio!', money: 0, happy: 30, rep: 7, hype: 18, energy: -4, outcome: 'Inseguimento leggendario: alla fine stava dormendo nella felpa di Ricca!' }
    ]
  },
  {
    id: 'influencer_tag', emoji: '📱',
    title: 'Un locale vi chiede una storia!',
    text: 'Le vostre serate stanno diventando famose in città. Vi offrono un piccolo cachet per un video!',
    choices: [
      { label: '🎬 Giriamo un reel assurdo!', money: 75, happy: 20, rep: 14, hype: 20, outcome: 'Il video esplode di visualizzazioni! +€75 e fama alle stelle!' },
      { label: '🥂 Chiediamo un giro gratis per tutti', money: 30, happy: 36, rep: 8, energy: 10, hype: 16, outcome: 'Drink e stuzzichini a volontà: tutti ricaricati e felicissimi!' }
    ]
  },
  {
    id: 'sfida_tavolo', emoji: '🎲',
    title: 'Sfida improvvisa tra amici!',
    text: 'Qualcuno lancia una scommessa goliardica su chi riesce a tenere in equilibrio una pizza su una mano.',
    choices: [
      { label: '🔥 Accetto la sfida! (rischio)', money: 60, happy: 32, rep: 10, hype: 24, risk: 0.4, failMoney: -25, failHappy: 8, outcome: 'Equilibrio da circo! Applausi e cassa comune più ricca!', failOutcome: 'La pizza atterra sul tappeto… almeno fa ridere tutti!' },
      { label: '📸 Filmo tutto da spettatore', money: 0, happy: 16, rep: 6, hype: 10, outcome: 'Meme assicurato per i prossimi 5 anni del gruppo.' }
    ]
  },
  {
    id: 'consegna_sbagliata', emoji: '📦',
    title: 'Pacco misterioso sul pianerottolo!',
    text: 'Il corriere ha lasciato una scatola piena di gadget da festa con scritto "Per i più rumorosi del palazzo".',
    choices: [
      { label: '🎉 Apriamo subito e festeggiamo!', money: 0, happy: 30, rep: 8, hype: 28, outcome: 'Occhiali LED, coriandoli e casse bluetooth! L\'Hype schizza alle stelle!' },
      { label: '💰 Rivendiamo i doppioni online', money: 95, happy: 10, rep: 3, hype: 6, outcome: 'Ruben piazza tutto in 4 minuti: +€95 puliti in cassa!' }
    ]
  }
];
