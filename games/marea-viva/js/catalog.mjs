export const CATALOG = [
  {
    id: 'marea-viva', name: 'Marea Viva', eyebrow: 'VINCITE A GRAPPOLO', mark: '≈', art: 'sea', accent: '#55d9e9',
    tagline: 'Il fondale si anima a ogni cascata.', volatility: 'Dolce', game: 'original',
    feature: 'Tre perle aprono Alta marea, con dieci giri gratis e moltiplicatore crescente.',
    bonusFrequencyOverride: 143, symbols: 36, minBet: 100, colors: ['#0c5974', '#52d9e9']
  },
  {
    id: 'oro-di-ra', name: "L'Oro di Ra", eyebrow: 'LINEE · 5×3', mark: '𓂀', art: 'sand', accent: '#ffd36e',
    tagline: 'Apri la camera del faraone.', volatility: 'Alta', game: 'lines', cols: 5, rows: 3,
    feature: 'Tre scarabei attivano otto giri gratis. I Wild dorati restano sui rulli.', featureSymbol: 'scarab', trigger: 3, freeAward: 8,
    symbols: [
      { id: 'scarab', mark: '𓆣', name: 'Scarabeo', weight: 5, pay: 1.1, feature: true },
      { id: 'eye', mark: '◉', name: 'Occhio', weight: 10, pay: 1.4 }, { id: 'cobra', mark: 'ϟ', name: 'Cobra', weight: 13, pay: 1 },
      { id: 'sun', mark: '☼', name: 'Sole', weight: 16, pay: .8 }, { id: 'urn', mark: '♜', name: 'Anfora', weight: 20, pay: .55 },
      { id: 'gem', mark: '◆', name: 'Lapislazzuli', weight: 19, pay: .35 }, { id: 'wild', mark: '✦', name: 'Wild', weight: 17, pay: 1.8, wild: true }
    ]
  },
  {
    id: 'neon-rush', name: 'Neon Rush', eyebrow: 'MODALITÀ WAYS · 5×4', mark: 'ϟ', art: 'neon', accent: '#d578ff',
    tagline: 'Connetti i simboli e carica l’Overdrive.', volatility: 'Media', game: 'ways', cols: 5, rows: 4,
    feature: 'Tre impulsi attivano dieci giri Overdrive. Le scariche ampliano le combinazioni.', featureSymbol: 'pulse', trigger: 3, freeAward: 10,
    symbols: [
      { id: 'pulse', mark: 'ϟ', name: 'Impulso', weight: 3, pay: 1.3, feature: true }, { id: 'wild', mark: '✧', name: 'Wild', weight: 8, pay: 1.8, wild: true },
      { id: 'chip', mark: '▦', name: 'Chip', weight: 12, pay: 1.2 }, { id: 'visor', mark: '◒', name: 'Visore', weight: 16, pay: .9 },
      { id: 'star', mark: '✦', name: 'Stella', weight: 18, pay: .7 }, { id: 'hex', mark: '⬡', name: 'Esagono', weight: 20, pay: .48 },
      { id: 'dot', mark: '●', name: 'Pixel', weight: 23, pay: .3 }
    ]
  },
  {
    id: 'dragon-peak', name: 'Dragon Peak', eyebrow: 'MODALITÀ WAYS · 6×3', mark: '⌁', art: 'dragon', accent: '#ff795e',
    tagline: 'Le uova si schiudono sopra la lava.', volatility: 'Estrema', game: 'ways', cols: 6, rows: 3,
    feature: 'Tre uova attivano sei giri del drago. Ogni Wild infuocato può moltiplicare la vincita.', featureSymbol: 'egg', trigger: 3, freeAward: 6,
    symbols: [
      { id: 'egg', mark: '◉', name: 'Uovo', weight: 3, pay: 1.2, feature: true }, { id: 'wild', mark: '♨', name: 'Drago Wild', weight: 5, pay: 2, wild: true },
      { id: 'crown', mark: '♛', name: 'Corona', weight: 9, pay: 1.6 }, { id: 'claw', mark: '⌁', name: 'Artiglio', weight: 13, pay: 1.1 },
      { id: 'ruby', mark: '◆', name: 'Rubino', weight: 18, pay: .8 }, { id: 'coin', mark: '◈', name: 'Moneta', weight: 22, pay: .55 },
      { id: 'ash', mark: '✣', name: 'Cenere', weight: 30, pay: .28 }
    ]
  },
  {
    id: 'candy-blast', name: 'Candy Blast', eyebrow: 'GRAPPOLI · 7×7', mark: '✿', art: 'candy', accent: '#ff8cb4',
    tagline: 'Esplosioni dolci, cascate a catena.', volatility: 'Bassa', game: 'cluster', cols: 7, rows: 7, minCluster: 5,
    feature: 'Tre caramelle stella avviano dieci giri Sugar Storm. Le bombe spazzano via i vicini.', featureSymbol: 'star-candy', trigger: 3, freeAward: 10,
    symbols: [
      { id: 'star-candy', mark: '✦', name: 'Stella', weight: 2, pay: 1.2, feature: true }, { id: 'bomb', mark: '✹', name: 'Bomba', weight: 5, pay: 1.5, bomb: true },
      { id: 'lolly', mark: '✿', name: 'Lecca-lecca', weight: 13, pay: .95 }, { id: 'jelly', mark: '◉', name: 'Gelatina', weight: 17, pay: .75 },
      { id: 'donut', mark: '◎', name: 'Ciambella', weight: 18, pay: .6 }, { id: 'gum', mark: '⬟', name: 'Gomma', weight: 20, pay: .45 },
      { id: 'drop', mark: '◆', name: 'Goccia', weight: 25, pay: .3 }
    ]
  },
  {
    id: 'wild-west', name: 'Wild West', eyebrow: 'HOLD & WIN · 5×3', mark: '✶', art: 'west', accent: '#edb777',
    tagline: 'Il treno arriva con la dinamite.', volatility: 'Media', game: 'hold', cols: 5, rows: 3,
    feature: 'Sei monete avviano tre respin. Ogni moneta bloccata ripristina i respin.', featureSymbol: 'coin', trigger: 6, freeAward: 0,
    symbols: [
      { id: 'coin', mark: '◉', name: 'Moneta', weight: 10, pay: 1, feature: true }, { id: 'wild', mark: '✶', name: 'Revolver Wild', weight: 7, pay: 1.8, wild: true },
      { id: 'train', mark: '▰', name: 'Treno', weight: 10, pay: 1.3 }, { id: 'hat', mark: '⌂', name: 'Cappello', weight: 14, pay: .9 },
      { id: 'boot', mark: '⌑', name: 'Stivale', weight: 18, pay: .65 }, { id: 'dynamite', mark: '╱', name: 'Dinamite', weight: 18, pay: .45 },
      { id: 'badge', mark: '✦', name: 'Stella', weight: 23, pay: .3 }
    ]
  },
  {
    id: 'cosmic-collapse', name: 'Cosmic Collapse', eyebrow: 'GRAVITÀ VARIABILE · 6×6', mark: '◌', art: 'cosmic', accent: '#9b9cff',
    tagline: 'Piega la gravità e scatena la supernova.', volatility: 'Estrema', game: 'cluster', cols: 6, rows: 6, minCluster: 4,
    feature: 'Tre buchi neri innescano otto giri Supernova con gravità e moltiplicatore variabili.', featureSymbol: 'hole', trigger: 3, freeAward: 8,
    symbols: [
      { id: 'hole', mark: '◉', name: 'Buco nero', weight: 2, pay: 1.1, feature: true }, { id: 'wild', mark: '✧', name: 'Nebulosa Wild', weight: 5, pay: 1.8, wild: true },
      { id: 'planet', mark: '◍', name: 'Pianeta', weight: 12, pay: 1.1 }, { id: 'comet', mark: '☄', name: 'Cometa', weight: 15, pay: .85 },
      { id: 'moon', mark: '◐', name: 'Luna', weight: 18, pay: .65 }, { id: 'star', mark: '✦', name: 'Stella', weight: 20, pay: .48 },
      { id: 'dust', mark: '·', name: 'Polvere', weight: 28, pay: .28 }
    ]
  },
  {
    id: 'krakens-treasure', name: "Kraken's Treasure", eyebrow: 'GRAPPOLI + ROTTE · 5×5', mark: '⌘', art: 'kraken', accent: '#6be1c4',
    tagline: 'Trova la mappa prima che salga la marea.', volatility: 'Alta', game: 'cluster', cols: 5, rows: 5, minCluster: 4,
    feature: 'Tre mappe aprono una scelta tra rotta sicura, bilanciata e rischiosa.', featureSymbol: 'map', trigger: 3, freeAward: 0,
    symbols: [
      { id: 'map', mark: '⌖', name: 'Mappa', weight: 2, pay: 1.2, feature: true }, { id: 'wild', mark: '⌘', name: 'Tentacolo Wild', weight: 6, pay: 1.8, wild: true },
      { id: 'chest', mark: '▣', name: 'Forziere', weight: 12, pay: 1.4 }, { id: 'compass', mark: '✥', name: 'Bussola', weight: 14, pay: 1 },
      { id: 'pearl', mark: '◉', name: 'Perla', weight: 18, pay: .8 }, { id: 'anchor', mark: '⌑', name: 'Ancora', weight: 20, pay: .55 },
      { id: 'shell', mark: '◈', name: 'Conchiglia', weight: 28, pay: .32 }
    ]
  },
  {
    id: 'blood-moon', name: 'Blood Moon', eyebrow: 'TRASFORMAZIONI · 5×4', mark: '☾', art: 'blood', accent: '#f16c82',
    tagline: 'La luna rossa risveglia i vampiri.', volatility: 'Alta', game: 'ways', cols: 5, rows: 4,
    feature: 'Tre lune rosse avviano otto notti gratis. Ogni luna può trasformare un pipistrello o un lupo in Wild vampiro.',
    bonusName: 'CACCIA DI SANGUE', featureSymbol: 'moon-red', trigger: 3, freeAward: 8, transformFrom: ['bat', 'wolf'], transformTo: 'vampire',
    symbols: [
      { id: 'moon-red', mark: '☾', name: 'Luna rossa', weight: 2, pay: 1.2, feature: true }, { id: 'vampire', mark: '♜', name: 'Vampiro Wild', weight: 7, pay: 2, wild: true },
      { id: 'bat', mark: '⌁', name: 'Pipistrello', weight: 16, pay: 1 }, { id: 'wolf', mark: '⌑', name: 'Lupo', weight: 15, pay: .9 },
      { id: 'cloak', mark: '◈', name: 'Mantello', weight: 17, pay: .72 }, { id: 'rose', mark: '✿', name: 'Rosa nera', weight: 18, pay: .5 },
      { id: 'crypt', mark: '▰', name: 'Cripta', weight: 25, pay: .3 }
    ]
  },
  {
    id: 'jurassic-gold', name: 'Jurassic Gold', eyebrow: 'UOVA MISTERIOSE · 6×4', mark: '◉', art: 'jungle', accent: '#d6c65e',
    tagline: 'Ogni uovo nasconde un dinosauro o un tesoro.', volatility: 'Estrema', game: 'ways', cols: 6, rows: 4,
    feature: 'Tre uova misteriose aprono sei giri gratis. Ogni uovo si schiude in un simbolo premio.',
    bonusName: 'SCHIUSA MISTERIOSA', featureSymbol: 'egg', trigger: 3, freeAward: 6, mysteryIds: ['wild', 'trex', 'trike', 'amber'],
    symbols: [
      { id: 'egg', mark: '◉', name: 'Uovo misterioso', weight: 2, pay: 1, feature: true }, { id: 'wild', mark: '♜', name: 'Raptor Wild', weight: 4, pay: 2, wild: true },
      { id: 'trex', mark: '⌁', name: 'T-Rex', weight: 8, pay: 1.8 }, { id: 'trike', mark: '♢', name: 'Triceratopo', weight: 12, pay: 1.3 },
      { id: 'amber', mark: '◆', name: 'Ambra', weight: 20, pay: .9 }, { id: 'fossil', mark: '▧', name: 'Fossile', weight: 18, pay: .65 },
      { id: 'fern', mark: '❋', name: 'Felce', weight: 36, pay: .3 }
    ]
  },
  {
    id: 'frozen-kingdom', name: 'Frozen Kingdom', eyebrow: 'VALANGHE · 6×5', mark: '❄', art: 'frozen', accent: '#8ddcff',
    tagline: 'Rompi il ghiaccio e scatena la valanga.', volatility: 'Media', game: 'cluster', cols: 6, rows: 5, minCluster: 4, freezeChance: .14,
    feature: 'Tre cristalli attivano sette giri Aurora. I simboli congelati restano fermi finché una cascata vicina non li libera.',
    bonusName: 'AURORA BOREALE', featureSymbol: 'crystal', trigger: 3, freeAward: 7,
    symbols: [
      { id: 'crystal', mark: '✧', name: 'Cristallo aurora', weight: 3, pay: 1.2, feature: true }, { id: 'ice-wild', mark: '❄', name: 'Spirito di ghiaccio', weight: 6, pay: 1.8, wild: true },
      { id: 'crown', mark: '♛', name: 'Corona', weight: 9, pay: 1.4 }, { id: 'wolf', mark: '⌑', name: 'Lupo bianco', weight: 12, pay: 1.1 },
      { id: 'sapphire', mark: '◆', name: 'Zaffiro', weight: 15, pay: .82 }, { id: 'snowflake', mark: '❋', name: 'Fiocco', weight: 20, pay: .55 },
      { id: 'pine', mark: '♠', name: 'Abete', weight: 35, pay: .3 }
    ]
  },
  {
    id: 'turbo-jackpot', name: 'Turbo Jackpot', eyebrow: 'CAMBIO MARCIA · 5×3', mark: '≫', art: 'turbo', accent: '#ffb34e',
    tagline: 'Scegli la marcia: controllo o velocità.', volatility: 'Variabile', game: 'lines', cols: 5, rows: 3,
    feature: 'Tre simboli Nitro avviano otto giri Pit Stop. La marcia cambia sia il moltiplicatore sia la probabilità del bonus.',
    bonusName: 'PIT STOP JACKPOT', featureSymbol: 'nitro', trigger: 3, freeAward: 8, gearFactors: [.7, 1, 1.5], gearPayouts: [.75, 1, 1.65],
    symbols: [
      { id: 'nitro', mark: 'ϟ', name: 'Nitro', weight: 3, pay: 1.3, feature: true }, { id: 'wild', mark: '✦', name: 'Pilota Wild', weight: 6, pay: 1.8, wild: true },
      { id: 'car', mark: '▰', name: 'Auto da corsa', weight: 10, pay: 1.5 }, { id: 'trophy', mark: '♛', name: 'Coppa', weight: 13, pay: 1.1 },
      { id: 'flag', mark: '⚑', name: 'Bandiera', weight: 15, pay: .85 }, { id: 'tire', mark: '◉', name: 'Pneumatico', weight: 18, pay: .6 },
      { id: 'bolt', mark: 'ϟ', name: 'Bullone', weight: 20, pay: .42 }, { id: 'road', mark: '═', name: 'Asfalto', weight: 15, pay: .3 }
    ]
  },
  {
    id: 'arcane-academy', name: 'Arcane Academy', eyebrow: 'FORMULE ALCHEMICHE · 5×5', mark: '✧', art: 'arcane', accent: '#c4a0ff',
    tagline: 'Combina le rune e prepara la formula perfetta.', volatility: 'Alta', game: 'alchemy', cols: 5, rows: 5,
    feature: 'Tre grimori attivano otto esami gratis. Le formule elementali complete pagano subito il loro valore.',
    bonusName: 'ESAME DI ALCHEMIA', featureSymbol: 'spellbook', trigger: 3, freeAward: 8,
    alchemyRecipes: [
      { name: 'Pietra filosofale', needs: ['fire', 'water', 'earth'], pay: 4 },
      { name: 'Nebbia lunare', needs: ['water', 'air', 'moon'], pay: 3 },
      { name: 'Tempesta astrale', needs: ['fire', 'air', 'crystal'], pay: 2.5 }
    ],
    symbols: [
      { id: 'spellbook', mark: '▤', name: 'Grimorio', weight: 3, pay: 1, feature: true }, { id: 'wild', mark: '✧', name: 'Pozione Wild', weight: 5, pay: 1.8, wild: true },
      { id: 'fire', mark: '♨', name: 'Runa fuoco', weight: 14, pay: .8 }, { id: 'water', mark: '◉', name: 'Runa acqua', weight: 14, pay: .8 },
      { id: 'earth', mark: '◆', name: 'Runa terra', weight: 14, pay: .8 }, { id: 'air', mark: '〰', name: 'Runa aria', weight: 14, pay: .8 },
      { id: 'moon', mark: '☾', name: 'Pietra lunare', weight: 13, pay: .55 }, { id: 'crystal', mark: '◇', name: 'Cristallo', weight: 23, pay: .3 }
    ]
  },
  {
    id: 'pizza-mania', name: 'Pizza Mania', eyebrow: 'RICETTE · 5×4', mark: '◉', art: 'pizza', accent: '#ff805b',
    tagline: 'Raccogli gli ingredienti e completa la ricetta.', volatility: 'Dolce', game: 'recipe', cols: 5, rows: 4,
    feature: 'Tre gettoni chef avviano sette servizi gratis. Completa le ricette Margherita, Funghi o Diavola con gli ingredienti estratti.',
    bonusName: 'FORNO APERTO', featureSymbol: 'ticket', trigger: 3, freeAward: 7,
    recipes: [
      { name: 'Margherita', needs: ['dough', 'tomato', 'cheese', 'basil'], pay: 3.5 },
      { name: 'Funghi', needs: ['dough', 'cheese', 'mushroom', 'olive'], pay: 4 },
      { name: 'Diavola', needs: ['dough', 'tomato', 'cheese', 'olive'], pay: 3 }
    ],
    symbols: [
      { id: 'ticket', mark: '♨', name: 'Gettone chef', weight: 4, pay: 1, feature: true }, { id: 'chef', mark: '✦', name: 'Chef Wild', weight: 5, pay: 1.6, wild: true },
      { id: 'dough', mark: '◯', name: 'Impasto', weight: 20, pay: .45, ingredient: true }, { id: 'tomato', mark: '◉', name: 'Pomodoro', weight: 15, pay: .55, ingredient: true },
      { id: 'cheese', mark: '✧', name: 'Mozzarella', weight: 17, pay: .6, ingredient: true }, { id: 'basil', mark: '❋', name: 'Basilico', weight: 10, pay: .8, ingredient: true },
      { id: 'mushroom', mark: '⌒', name: 'Funghi', weight: 12, pay: .7, ingredient: true }, { id: 'olive', mark: '◍', name: 'Olive', weight: 17, pay: .4, ingredient: true }
    ]
  },
  {
    id:'valle-vento', name:'La Valle del Vento', art:'wind', mark:'✉', accent:'#ffcf80',
    eyebrow:'POSTA AEREA · 5×5', tagline:'Consegna le lettere con Leda e la volpe Nubi.',
    volatility:'Media', game:'cluster', cols:5, rows:5, minCluster:4, drawn:true,
    feature:'Tre lettere aprono sette giri di Corrente ascendente. I simboli salgono e il moltiplicatore cresce di 0,5 a cascata.',
    bonusName:'CORRENTE ASCENDENTE', featureSymbol:'mail', trigger:3, freeAward:7,
    symbols:[
      {id:'mail',name:'Lettera',weight:2.5,feature:true},
      {id:'fox',name:'Nubi Wild',weight:5,pay:1.6,wild:true},
      {id:'pilot',name:'Leda',weight:10,pay:1.3},
      {id:'leaf',name:'Foglia',weight:18,pay:.56},
      {id:'bell',name:'Campana',weight:14,pay:.85},
      {id:'boat',name:'Veliero',weight:20,pay:.46},
      {id:'flower',name:'Fiore',weight:30.5,pay:.28}
    ]
  },
  {
    id:'manga-rush', name:'Manga Rush', art:'ink', mark:'✎', accent:'#f6f2e7',
    eyebrow:'TAVOLE · 5×3', tagline:'Sfoglia il taccuino di Rei e del gatto Macchia.',
    volatility:'Alta', game:'lines', cols:5, rows:3, drawn:true,
    feature:'Tre tavole aprono nove pagine gratis. Ogni pagina paga entrambe le direzioni di lettura.',
    bonusName:'DOPPIA PAGINA', featureSymbol:'page', trigger:3, freeAward:9,
    symbols:[
      {id:'page',name:'Tavola',weight:4,feature:true},
      {id:'rei',name:'Rei Wild',weight:7,pay:1.8,wild:true},
      {id:'cat',name:'Macchia',weight:10,pay:1.5},
      {id:'eye',name:'Sguardo',weight:13,pay:1.1},
      {id:'nib',name:'Pennino',weight:19,pay:.77},
      {id:'bubble',name:'Fumetto',weight:21,pay:.55},
      {id:'impact',name:'Impatto',weight:26,pay:.36}
    ]
  }
];

export const slotById = (id) => CATALOG.find((slot) => slot.id === id) || CATALOG[0];

export function bonusFrequency(slot, gear = 2) {
  if (Number.isFinite(slot.bonusFrequencyOverride)) return slot.bonusFrequencyOverride;
  if (!slot.featureSymbol || !slot.symbols) return null;
  const feature = slot.symbols.find((symbol) => symbol.id === slot.featureSymbol);
  const gearFactor = slot.gearFactors?.[gear - 1] || 1;
  const effectiveWeight = (symbol) => symbol.weight * (slot.id === 'turbo-jackpot' && symbol.feature ? gearFactor : 1);
  const total = slot.symbols.reduce((sum, symbol) => sum + effectiveWeight(symbol), 0);
  const tiles = slot.cols * slot.rows;
  const p = effectiveWeight(feature) / total;
  const threshold = slot.trigger;
  let probability = 0;
  for (let count = threshold; count <= tiles; count++) {
    probability += binomial(tiles, count) * p ** count * (1 - p) ** (tiles - count);
  }
  return probability > 0 ? Math.max(1, Math.round(1 / probability)) : null;
}

function binomial(n, k) {
  let value = 1;
  for (let i = 1; i <= k; i++) value = value * (n - (k - i)) / i;
  return value;
}
