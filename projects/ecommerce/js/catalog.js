/* Matcha Gacha — catalog, rarities, chests, upgrades and bilingual strings */

export const RARITIES = [
  { id: 'common', name: { en: 'Common', it: 'Comune' }, color: '#9db39a', glow: 'rgba(157,179,154,.45)' },
  { id: 'rare', name: { en: 'Rare', it: 'Raro' }, color: '#4fa9e8', glow: 'rgba(79,169,232,.45)' },
  { id: 'epic', name: { en: 'Epic', it: 'Epico' }, color: '#a473ff', glow: 'rgba(164,115,255,.5)' },
  { id: 'legendary', name: { en: 'Legendary', it: 'Leggendario' }, color: '#f0b53d', glow: 'rgba(240,181,61,.55)' },
  { id: 'mythic', name: { en: 'Mythic', it: 'Mitico' }, color: '#ff6fa8', glow: 'rgba(255,111,168,.55)' },
  { id: 'chaos', name: { en: 'Chaos', it: 'Caos' }, color: '#b7ff3c', glow: 'rgba(183,255,60,.55)' }
];

const NORMAL_EMOJI = {
  bar: ['🍵', '🥣', '🥢', '🧋', '🫖', '🥐', '🍰', '🍨', '🥤', '🍓', '🍦', '🍃'],
  dolci: ['🥞', '🍡', '🐟', '🍥', '🍮', '🍪', '🍬', '🥧', '🍱', '🍥', '🍧', '🍰'],
  te: ['🥣', '🥢', '🪭', '🫖', '🎋', '🫙', '🧺', '☕', '🫗', '⏳', '🏺', '📦'],
  negozio: ['💡', '🎐', '🪑', '📋', '🧾', '🐱', '🌳', '🎋', '🏮', '🗄️', '🫧', '🔔'],
  arredo: ['🪵', '🛋️', '🛋️', '📜', '🏺', '🧶', '🚪', '🛒', '🪑', '🕯️', '🗄️', '🏮'],
  stile: ['👕', '👜', '📌', '☕', '🧻', '👘', '🧦', '📓', '🔑', '🧢', '🧣', '👘'],
  tech: ['⏱️', '🫖', '⚖️', '💡', '📽️', '🔌', '🔊', '🔌', '🌡️', '📱', '🤖', '🪧'],
  stranezze: ['🥣', '🫖', '🍃', '🐉', '🕰️', '🫙', '🍮', '🥢', '🐈', '🪞', '🍪', '🐸'],
  persone: ['🧑‍🍳', '🧑', '🎨', '👩‍🍳', '✍️', '🧑‍🔬', '🧳', '🎸', '🖌️', '🔬', '💭', '🧑‍🚀'],
  amici: ['🧑‍🤝‍🧑', '🍵', '👭', '🏠', '✉️', '🎮', '🧑‍🍳', '🤖', '👻', '🤫', '🦄', '🌌'],
  collaboratori: ['🏺', '🪚', '🎨', '✍️', '📷', '💻', '🧑‍🍳', '🌿', '🚕', '💂', '🌀', '🤖'],
  aziende: ['☕', '🍨', '📚', '🎨', '📦', '✈️', '🏦', '🦄', '🏢', '🌐', '♾️', '🏭'],
  nazioni: ['🍵', '♨️', '🏝️', '⛩️', '🎋', '👑', '⚛️', '☁️', '🏝️', '☁️', '🪐', '🌙'],
  pianeti: ['🌙', '🍵', '💚', '♨️', '🍩', '🌫️', '🪐', '🛸', '🌀', '🫧', '🔮', '🌍'],
  follia: ['😂', '🤪', '🌀', '🔁', '🤒', '🧩', '🔊', '🤔', '😵', '🍬', '💭', '🤯'],
  universi: ['☕', '🌿', '🌌', '♨️', '💥', '🪞', '🍬', '⚛️', '🎵', '👝', '🔄', '♾️'],
  multiversi: ['🧘', '🌱', '📚', '👑', '🍵', '🌈', '🫧', '🤫', '💭', '👁️', '0️⃣', '🌌']
};

const NORMAL_CATS = [
  {
    id: 'bar', icon: '🍵', color: '#4f9b63', mult: 1,
    name: { en: 'Matcha Bar', it: 'Matcha Bar' },
    items: ['Matcha Latte', 'Uji Ceremonial Bowl', 'Whisk Chasen', 'Boba Matcha', 'Hojicha Latte', 'Matcha Croissant',
      'Matcha Cheesecake', 'Matcha Affogato', 'Iced Matcha Tonic', 'Strawberry Matcha', 'Matcha Soft Serve', 'Koicha Reserve']
  },
  {
    id: 'dolci', icon: '🍡', color: '#e08a9e', mult: 2.2,
    name: { en: 'Sweets', it: 'Dolci' },
    items: ['Dorayaki', 'Mochi Trio', 'Taiyaki', 'Daifuku', 'Castella Cake', 'Matcha Cookie',
      'Warabi Mochi', 'Yuzu Tart', 'Wagashi Set', 'Matcha Roll', 'Anmitsu Bowl', 'Koi Cake']
  },
  {
    id: 'te', icon: '🫖', color: '#5a8f78', mult: 5,
    name: { en: 'Tea & Tools', it: 'Tè & Attrezzi' },
    items: ['Chawan Bowl', 'Chashaku Scoop', 'Bamboo Whisk', 'Tetsubin Kettle', 'Bamboo Tray', 'Tea Caddy',
      'Linen Cloth', 'Ceramic Cup', 'Matcha Sieve', 'Tea Timer', 'Mizusashi Jar', 'Lacquer Box']
  },
  {
    id: 'negozio', icon: '🏮', color: '#d9a441', mult: 12,
    name: { en: 'Shop Corner', it: 'Angolo Negozio' },
    items: ['Pendant Lamp', 'Noren Curtain', 'Wooden Stool', 'Menu Board', 'Cash Register', 'Lucky Cat',
      'Bonsai Tree', 'Bamboo Partition', 'Paper Lantern', 'Display Case', 'Aroma Diffuser', 'Shop Bell']
  },
  {
    id: 'arredo', icon: '🪑', color: '#b78a5a', mult: 28,
    name: { en: 'Furniture', it: 'Arredo' },
    items: ['Low Tea Table', 'Zabuton Cushion', 'Floor Lamp', 'Wall Scroll', 'Ceramic Vase', 'Tatami Rug',
      'Shoji Screen', 'Tea Cart', 'Ceramic Stool', 'Incense Burner', 'Wood Shelf', 'Stone Lantern']
  },
  {
    id: 'stile', icon: '👘', color: '#b66fa3', mult: 65,
    name: { en: 'Lifestyle', it: 'Lifestyle' },
    items: ['Matcha Hoodie', 'Canvas Tote Bag', 'Enamel Pin', 'Ceramic Mug', 'Tea Towel', 'Kimono Robe',
      'Bamboo Socks', 'Softcover Notebook', 'Keychain', 'Matcha Cap', 'Woven Scarf', 'Barista Apron']
  },
  {
    id: 'tech', icon: '🤖', color: '#4f8fd9', mult: 150,
    name: { en: 'Tea Tech', it: 'Tech del Tè' },
    items: ['Tea Timer App', 'Smart Kettle', 'Matcha Scale', 'LED Grow Lamp', 'Mini Projector', 'Wireless Charger',
      'Bluetooth Speaker', 'Smart Plug', 'Digital Thermometer', 'Tablet Stand', 'Robot Vacuum', 'Hologram Sign']
  },
  {
    id: 'stranezze', icon: '🐉', color: '#8b6fd6', mult: 350,
    name: { en: 'Oddities', it: 'Stranezze' },
    items: ['Invisible Teacup', 'Singing Teapot', 'Floating Leaf', 'Tiny Dragon', 'Backwards Clock', 'Moon Jar',
      'Cloud Jelly', 'Quantum Whisk', 'Judging Cat', 'Snack Mirror', 'Endless Biscuit', 'Lucky Frog']
  }
];

const CHAOS_CATS = [
  {
    id: 'persone', icon: '🧑‍🍳', color: '#b7ff3c', mult: 1,
    name: { en: 'People', it: 'Persone' },
    items: ['The Barista', 'Regular Customer', 'Tea Artist', 'Sous Chef', 'Street Poet', 'Basement Inventor',
      'Wandering Nomad', 'Looping Musician', 'Mural Painter', 'Mad Scientist', 'Lucid Dreamer', 'Your Double']
  },
  {
    id: 'amici', icon: '🧑‍🤝‍🧑', color: '#ffb347', mult: 15,
    name: { en: 'Friends', it: 'Amici' },
    items: ['Best Friend', 'Tea Buddy', 'Pen Pal', 'Neighbor', 'Gamer Buddy', 'Robot Friend',
      'Ghost Friend', 'Imaginary Friend', 'Secret Friend', 'Mystery Friend', 'Cosmic Friend', 'Sofa Friend']
  },
  {
    id: 'collaboratori', icon: '🛠️', color: '#4fd6c8', mult: 300,
    name: { en: 'Collaborators', it: 'Collaboratori' },
    items: ['Ceramicist', 'Carpenter', 'Graphic Designer', 'Copywriter', 'Photographer', 'Developer',
      'Pastry Chef', 'Botanist', 'Night Driver', 'Doorman', 'Chaos Theorist', 'AI Assistant']
  },
  {
    id: 'aziende', icon: '🏢', color: '#7aa7ff', mult: 6000,
    name: { en: 'Companies', it: 'Aziende' },
    items: ['Roastery', 'Gelateria', 'Bookshop', 'Design Studio', 'Chest Factory', 'Travel Agency',
      'Matcha Bank', 'Unicorn Startup', 'Mega Corp', 'Cosmic Monopoly', 'Chaos Holding', 'Infinite Factory']
  },
  {
    id: 'nazioni', icon: '🏳️', color: '#ff7ab8', mult: 120000,
    name: { en: 'Nations', it: 'Nazioni' },
    items: ['Republic of Tea', 'Steam Kingdom', 'Matcha Island', 'Duchy of Uji', 'Bamboo Confederation', 'Chaos Empire',
      'Quantum State', 'Floating Nation', 'Endless Archipelago', 'Republic of Clouds', 'Orbit Dominion', 'Dreamland']
  },
  {
    id: 'pianeti', icon: '🪐', color: '#ff9f6b', mult: 2.5e6,
    name: { en: 'Planets', it: 'Pianeti' },
    items: ['Luna Matcha', 'Uji Prime', 'Jade-9', 'Vapor', 'Sweet Crater', 'Green Nebula',
      'Cup Planet', 'Zen Orbital', 'Chaos-01', 'Tea Gas Giant', 'Quantum Globe', 'Endless World']
  },
  {
    id: 'follia', icon: '🌀', color: '#ff5df0', mult: 5e7,
    name: { en: 'Madness', it: 'Follia' },
    items: ['Endless Laugh', 'Daily Chaos', 'Cosmic Disorder', 'Circular Thought', 'Tea Fever', 'Insane Fractal',
      'Echo Without End', 'Existential Dread', 'Violet Vertigo', 'Sugar Panic', 'Lucid Chaos', 'Pure Madness']
  },
  {
    id: 'universi', icon: '🌌', color: '#a78bfa', mult: 1e9,
    name: { en: 'Universes', it: 'Universi' },
    items: ['Cup Universe', 'Green Multiverse', 'Brewed Cosmos', 'Steam Universe', 'Matcha Big Bang', 'Mirror Universe',
      'Sugar Universe', 'Quantum Universe', 'Singing Universe', 'Pocket Universe', 'Upside-down Universe', 'Infinite Universe']
  },
  {
    id: 'multiversi', icon: '♾️', color: '#b7ff3c', mult: 2.5e10,
    name: { en: 'Multiverses', it: 'Multiversi' },
    items: ['Zen Multiverse', 'Garden of Worlds', 'Infinite Library', 'Chaos Council', 'Tea Multiverse', 'Neon Multiverse',
      'Deflated Multiverse', 'Secret Multiverse', 'Dream Multiverse', 'Absolute Multiverse', 'Zero Multiverse', 'Everything']
  }
];

const NORMAL_RARITY_PATTERN = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4];
const CHAOS_RARITY_PATTERN = [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5];
const RARITY_MULT = [1, 3, 11, 45, 190, 900];
const FEATURED_ART = {
  'bar-1': 'chawan',
  'bar-2': 'chasen',
  'bar-3': 'boba',
  'dolci-0': 'dorayaki',
  'te-3': 'teapot',
  'negozio-5': 'luckycat',
  'negozio-6': 'bonsai',
  'negozio-8': 'lantern',
  'pianeti-0': 'planet',
  'multiversi-0': 'multiverse'
};

function variation(index, catIndex) {
  return +(0.86 + ((index * 7 + catIndex * 3) % 9) * 0.035).toFixed(3);
}

export const CATEGORIES = [];
export const ITEMS = [];
export const ITEM_BY_ID = {};

function buildCatalog() {
  NORMAL_CATS.forEach((cat, ci) => {
    const category = { id: cat.id, mode: 'normal', icon: cat.icon, color: cat.color, mult: cat.mult, name: cat.name, items: [] };
    cat.items.forEach((name, i) => {
      const rarity = NORMAL_RARITY_PATTERN[i];
      const factor = variation(i, ci);
      const price = Math.max(5, Math.round(25 * cat.mult * RARITY_MULT[rarity] * factor / 5) * 5);
      const income = Math.max(1, Math.round(price * (0.06 + rarity * 0.009) * 10) / 10);
      const id = cat.id + '-' + i;
      const item = {
        id, cat: cat.id, mode: 'normal', name, emoji: NORMAL_EMOJI[cat.id][i], rarity,
        price, income, chestOnly: rarity >= 3, art: FEATURED_ART[id] || null
      };
      ITEMS.push(item);
      ITEM_BY_ID[id] = item;
      category.items.push(id);
    });
    CATEGORIES.push(category);
  });
  CHAOS_CATS.forEach((cat, ci) => {
    const category = { id: cat.id, mode: 'chaos', icon: cat.icon, color: cat.color, mult: cat.mult, name: cat.name, items: [] };
    cat.items.forEach((name, i) => {
      const rarity = CHAOS_RARITY_PATTERN[i];
      const factor = variation(i, ci + 8);
      const price = Math.max(1000, Math.round(4000 * cat.mult * RARITY_MULT[rarity] * factor));
      const income = Math.max(100, Math.round(price * (0.08 + rarity * 0.008)));
      const id = cat.id + '-' + i;
      const item = {
        id, cat: cat.id, mode: 'chaos', name, emoji: NORMAL_EMOJI[cat.id][i], rarity,
        price, income, chestOnly: rarity >= 4, art: FEATURED_ART[id] || null
      };
      ITEMS.push(item);
      ITEM_BY_ID[id] = item;
      category.items.push(id);
    });
    CATEGORIES.push(category);
  });
}
buildCatalog();

export const NORMAL_CATEGORIES = CATEGORIES.filter(c => c.mode === 'normal');
export const CHAOS_CATEGORIES = CATEGORIES.filter(c => c.mode === 'chaos');
export const NORMAL_ITEMS = ITEMS.filter(i => i.mode === 'normal');
export const CHAOS_ITEMS = ITEMS.filter(i => i.mode === 'chaos');
export const TOTAL_ITEMS = ITEMS.length;
export const NORMAL_TOTAL = NORMAL_ITEMS.length;
export const CHAOS_TOTAL = CHAOS_ITEMS.length;
export const CHAOS_UNLOCK_NORMAL = 12;
export const CHAOS_CATEGORY_STEP = 3;

export const CHESTS = [
  {
    id: 'bamboo', icon: '🎋', tier: 'common', cost: 120, currency: 'coins',
    name: { en: 'Bamboo Chest', it: 'Baule di Bamboo' },
    desc: { en: 'A cheerful starter chest. Mostly common, sometimes rare.', it: 'Baule allegro per iniziare. Quasi sempre comune, a volte raro.' },
    pool: 'normal', minRarity: 0, weights: [0.68, 0.24, 0.065, 0.014, 0.001, 0],
    pity: { newEvery: 15, epicEvery: 10, legendaryEvery: 40 }
  },
  {
    id: 'ceramic', icon: '🏺', tier: 'ceramic', cost: 1500, currency: 'coins',
    name: { en: 'Ceramic Chest', it: 'Baule di Ceramica' },
    desc: { en: 'Glazed and lucky: better odds for rare and epic finds.', it: 'Smalta fortunata: più probabilità di rari ed epici.' },
    pool: 'normal', minRarity: 0, weights: [0.25, 0.44, 0.22, 0.075, 0.014, 0.001],
    pity: { newEvery: 15, epicEvery: 10, legendaryEvery: 35 }
  },
  {
    id: 'jade', icon: '💚', tier: 'jade', cost: 4, currency: 'leaves',
    name: { en: 'Jade Chest', it: 'Baule di Giada' },
    desc: { en: 'No commons inside. Rare, epic and a chance at legendary.', it: 'Niente comuni. Rari, epici e possibilità di leggendari.' },
    pool: 'normal', minRarity: 1, weights: [0, 0.3, 0.45, 0.2, 0.048, 0.002],
    pity: { newEvery: 12, epicEvery: 0, legendaryEvery: 25 }
  },
  {
    id: 'golden', icon: '👑', tier: 'golden', cost: 12, currency: 'leaves',
    name: { en: 'Golden Chest', it: 'Baule d’Oro' },
    desc: { en: 'Epic or better guaranteed. Home of mythic treasures.', it: 'Epico o superiore garantito. Casa dei tesori mitici.' },
    pool: 'normal', minRarity: 2, weights: [0, 0, 0.25, 0.55, 0.18, 0.02],
    pity: { newEvery: 10, epicEvery: 0, legendaryEvery: 20 }
  },
  {
    id: 'chaos', icon: '🌀', tier: 'chaos', cost: 25, currency: 'leaves', chaosOnly: true,
    name: { en: 'Chaos Chest', it: 'Baule del Caos' },
    desc: { en: 'Only CHAOS MODE items. Rare or better, with cosmic odds.', it: 'Solo oggetti CHAOS MODE. Raro o superiore, con probabilità cosmiche.' },
    pool: 'chaos', minRarity: 1, weights: [0, 0.22, 0.36, 0.26, 0.12, 0.04],
    pity: { newEvery: 12, epicEvery: 10, legendaryEvery: 20 }
  }
];
export const CHEST_BY_ID = Object.fromEntries(CHESTS.map(c => [c.id, c]));

export const UPGRADES = [
  { id: 'whisk', icon: '🥢', max: 15, base: 50, mult: 2.1,
    name: { en: 'Golden Whisk', it: 'Frusta d’Oro' }, desc: { en: 'Double tap income per level.', it: 'Raddoppia il guadagno del tap per livello.' } },
  { id: 'brewer', icon: '🔥', max: 25, base: 350, mult: 2.7,
    name: { en: 'Master Brewer', it: 'Maestro Infusore' }, desc: { en: '+30% passive income per level.', it: '+30% reddito passivo per livello.' } },
  { id: 'nightShift', icon: '🌙', max: 6, base: 1200, mult: 3.2,
    name: { en: 'Night Shift', it: 'Turno Notturno' }, desc: { en: '+2h offline earnings cap per level.', it: '+2h di guadagni offline per livello.' } },
  { id: 'aroma', icon: '🌿', max: 10, base: 800, mult: 2.5,
    name: { en: 'Lucky Aroma', it: 'Aroma Fortunato' }, desc: { en: '+20% order rewards per level.', it: '+20% ricompense ordini per livello.' } },
  { id: 'charm', icon: '🏷️', max: 10, base: 2500, mult: 2.4,
    name: { en: 'Shop Charm', it: 'Talismano Negozio' }, desc: { en: '2% shop discount per level.', it: '2% di sconto negozio per livello.' } },
  { id: 'lamp', icon: '🪔', max: 10, base: 5000, mult: 3,
    name: { en: 'Pity Lamp', it: 'Lanterna della Pietà' }, desc: { en: 'New-item pity arrives 1 chest sooner per level.', it: 'La pietà “nuovo” arriva 1 baule prima per livello.' } },
  { id: 'autoWhisk', icon: '🤖', max: 20, base: 2000, mult: 2.6,
    name: { en: 'Auto Whisk', it: 'Frusta Automatica' }, desc: { en: 'Adds 1 automatic tap per second per level.', it: 'Aggiunge 1 tap automatico al secondo per livello.' } },
  { id: 'leafPress', icon: '🍃', max: 5, base: 15000, mult: 3.5,
    name: { en: 'Leaf Press', it: 'Pressa di Foglie' }, desc: { en: '+20% leaves from duplicates per level.', it: '+20% foglie dai duplicati per livello.' } }
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

export const MILESTONES = [
  { id: 'first-steps', metric: 'normal', target: 5, leaves: 3 },
  { id: 'shopkeeper', metric: 'normal', target: 15, leaves: 5 },
  { id: 'curator', metric: 'normal', target: 30, leaves: 8 },
  { id: 'matcha-master', metric: 'normal', target: 60, leaves: 12 },
  { id: 'normal-complete', metric: 'normal', target: NORMAL_TOTAL, leaves: 30 },
  { id: 'chaos-spark', metric: 'chaos', target: 12, leaves: 15 },
  { id: 'chaos-storm', metric: 'chaos', target: 60, leaves: 30 },
  { id: 'everything', metric: 'total', target: TOTAL_ITEMS, leaves: 100 }
];

export const STR = {
  en: {
    skip: 'Skip to content',
    noscriptTitle: 'JavaScript is required',
    noscriptText: 'Matcha Gacha runs locally with JavaScript: coins, chests and chaos need it.',
    title: 'MATCHA GACHA',
    tagline: 'Brew coins, open matcha chests, collect 204 wonders and escalate into CHAOS MODE.',
    kicker: 'Idle shop · gacha chests · chaos',
    footer: 'Local-first idle game · EN/IT · offline PWA',
    navShop: 'Shop', navChests: 'Chests', navCollection: 'Collection', navUpgrades: 'Upgrades', navChaos: 'Chaos',
    coins: 'Coins', leaves: 'Matcha Leaves', perSecond: '/s', collection: 'Collection',
    tapTitle: 'Brew Matcha', tapHint: 'Tap for instant coins', tapButton: 'Prepare Matcha',
    shopTitle: 'Shop', shopSub: 'Buy objects to grow your passive income. Chest-only treasures are marked.',
    search: 'Search objects…', allCategories: 'All', noResults: 'No objects found.',
    buy: 'Buy', owned: 'Owned', chestOnly: 'Chest only', income: 'income', each: 'each',
    offers: 'Daily offers', offersReset: 'Resets in', offerOff: '-{n}%', offerBought: 'Offer grabbed!',
    daily: 'Daily gift', dailyClaim: 'Claim', dailyDone: 'Claimed', dailyStreak: 'Streak {n}',
    dailyToast: 'Daily gift: +{leaves} leaves, +{coins} coins',
    orders: 'Orders', claimOrder: 'Serve', orderNext: 'Next order in {time}', orderEmpty: 'No orders ready',
    orderToast: 'Order served: +{coins} coins, +{leaves} leaves',
    chestsTitle: 'Gacha Chests', chestsSub: 'Open matcha chests for random treasures. Duplicates become leaves and coins. Pity counters are saved.',
    open: 'Open', open10: 'Open ×10', odds: 'Odds', cost: 'Cost', chestLocked: 'Unlock CHAOS MODE to open',
    pityNew: 'Guaranteed new in {n}', pityEpic: 'Epic+ in {n}', pityLegendary: 'Legendary+ in {n}',
    chestOpenToast: '{chest} opened!',
    opening: 'Opening…', tapToOpen: 'Tap the chest', skip: 'Skip',
    newItem: 'NEW!', duplicate: 'Duplicate', duplicateToast: '+{leaves} leaves · +{coins} coins',
    x10Title: '10 pulls', openAgain: 'Open again', close: 'Close',
    notEnoughCoins: 'Not enough coins', notEnoughLeaves: 'Not enough matcha leaves',
    chestChaosLocked: 'Chaos chests need CHAOS MODE',
    collectionTitle: 'Collection', collectionSub: 'Every object you own. Fill every slot to complete the universe.',
    normal: 'Matcha Shop', chaosMode: 'Chaos Mode', ownedOf: '{owned} / {total}',
    missing: '???', locked: 'Locked', found: 'Found', completeAll: 'Collection complete!',
    completeToast: 'You own everything. The multiverse applauds.',
    milestones: 'Milestones', milestoneDone: 'Claimed', milestoneReward: '+{leaves} leaves',
    upgradesTitle: 'Upgrades', upgradesSub: 'Permanent boosts for tapping, income, offline shifts and gacha luck.',
    level: 'Lv {n}', maxLevel: 'MAX', upgrade: 'Upgrade', upgraded: '{name} upgraded!',
    chaosTitle: 'CHAOS MODE', chaosLocked: 'CHAOS MODE locked',
    chaosLockedHint: 'Collect {n} shop objects to tear open the chaos portal. You have {owned}.',
    chaosReady: 'The portal is open. Buy people, friends, companies, planets, madness and entire multiverses.',
    chaosUnlockToast: 'CHAOS MODE unlocked!',
    chaosCategoryLocked: 'Own {n} {prev} objects to unlock',
    categoryLocked: 'Locked category',
    chaosEarn: 'Chaos items generate absurd income and have escalating prices.',
    welcomeTitle: 'Welcome back!', welcomeText: 'Your shop kept brewing while you were away.',
    welcomeEarned: '+{coins} coins', welcomeTime: 'Away for {time}', welcomeCap: 'Offline cap: {time}',
    welcomeCollect: 'Collect', welcomeEmpty: 'Nothing brewed yet — come back later.',
    seconds: '{n}s', minutes: '{n}m', hours: '{n}h',
    resetProgress: 'Reset progress', resetTitle: 'Reset progress',
    resetConfirm: 'Delete the whole save: coins, collection, upgrades and chaos progress?',
    resetDone: 'Progress reset', ok: 'OK', cancel: 'Cancel',
    modeMatcha: 'Matcha theme', modeChaos: 'Chaos theme',
    categoryProgress: '{owned}/{total}', searchCollection: 'Filter collection…'
  },
  it: {
    skip: 'Vai al contenuto',
    noscriptTitle: 'JavaScript richiesto',
    noscriptText: 'Matcha Gacha funziona in locale con JavaScript: monete, bauli e caos ne hanno bisogno.',
    title: 'MATCHA GACHA',
    tagline: 'Prepara monete, apri bauli matcha, colleziona 204 meraviglie e precipita nella CHAOS MODE.',
    kicker: 'Negozio idle · bauli gacha · caos',
    footer: 'Gioco idle locale · IT/EN · PWA offline',
    navShop: 'Negozio', navChests: 'Bauli', navCollection: 'Collezione', navUpgrades: 'Potenziamenti', navChaos: 'Caos',
    coins: 'Monete', leaves: 'Foglie Matcha', perSecond: '/s', collection: 'Collezione',
    tapTitle: 'Prepara Matcha', tapHint: 'Tocca per monete istantanee', tapButton: 'Prepara Matcha',
    shopTitle: 'Negozio', shopSub: 'Compra oggetti per far crescere il reddito passivo. I tesori solo da baule sono segnati.',
    search: 'Cerca oggetti…', allCategories: 'Tutte', noResults: 'Nessun oggetto trovato.',
    buy: 'Compra', owned: 'Posseduto', chestOnly: 'Solo da baule', income: 'reddito', each: 'ciascuno',
    offers: 'Offerte del giorno', offersReset: 'Reset tra', offerOff: '-{n}%', offerBought: 'Offerta presa!',
    daily: 'Regalo giornaliero', dailyClaim: 'Riscuoti', dailyDone: 'Riscattato', dailyStreak: 'Serie {n}',
    dailyToast: 'Regalo giornaliero: +{leaves} foglie, +{coins} monete',
    orders: 'Ordini', claimOrder: 'Servi', orderNext: 'Prossimo ordine tra {time}', orderEmpty: 'Nessun ordine pronto',
    orderToast: 'Ordine servito: +{coins} monete, +{leaves} foglie',
    chestsTitle: 'Bauli Gacha', chestsSub: 'Apri bauli matcha per tesori casuali. I duplicati diventano foglie e monete. I contatori pietà sono salvati.',
    open: 'Apri', open10: 'Apri ×10', odds: 'Probabilità', cost: 'Costo', chestLocked: 'Sblocca la CHAOS MODE per aprire',
    pityNew: 'Nuovo garantito tra {n}', pityEpic: 'Epico+ tra {n}', pityLegendary: 'Leggendario+ tra {n}',
    chestOpenToast: '{chest} aperto!',
    opening: 'Apertura…', tapToOpen: 'Tocca il baule', skip: 'Salta',
    newItem: 'NUOVO!', duplicate: 'Duplicato', duplicateToast: '+{leaves} foglie · +{coins} monete',
    x10Title: '10 aperture', openAgain: 'Apri ancora', close: 'Chiudi',
    notEnoughCoins: 'Monete insufficienti', notEnoughLeaves: 'Foglie matcha insufficienti',
    chestChaosLocked: 'I bauli caos richiedono la CHAOS MODE',
    collectionTitle: 'Collezione', collectionSub: 'Tutti gli oggetti che possiedi. Riempi ogni casella per completare l’universo.',
    normal: 'Negozio Matcha', chaosMode: 'Chaos Mode', ownedOf: '{owned} / {total}',
    missing: '???', locked: 'Bloccato', found: 'Trovato', completeAll: 'Collezione completa!',
    completeToast: 'Possiedi tutto. Il multiverso applaude.',
    milestones: 'Traguardi', milestoneDone: 'Riscattato', milestoneReward: '+{leaves} foglie',
    upgradesTitle: 'Potenziamenti', upgradesSub: 'Boost permanenti per tap, reddito, turni offline e fortuna gacha.',
    level: 'Lv {n}', maxLevel: 'MAX', upgrade: 'Potenzia', upgraded: '{name} potenziato!',
    chaosTitle: 'CHAOS MODE', chaosLocked: 'CHAOS MODE bloccata',
    chaosLockedHint: 'Colleziona {n} oggetti del negozio per squarciare il portale del caos. Ne hai {owned}.',
    chaosReady: 'Il portale è aperto. Compra persone, amici, aziende, pianeti, follia e interi multiversi.',
    chaosUnlockToast: 'CHAOS MODE sbloccata!',
    chaosCategoryLocked: 'Possiedi {n} oggetti in {prev} per sbloccare',
    categoryLocked: 'Categoria bloccata',
    chaosEarn: 'Gli oggetti caos generano redditi assurdi e hanno prezzi in escalation.',
    welcomeTitle: 'Bentornato!', welcomeText: 'Il tuo negozio ha continuato a preparare matcha mentre eri via.',
    welcomeEarned: '+{coins} monete', welcomeTime: 'Assente per {time}', welcomeCap: 'Cap offline: {time}',
    welcomeCollect: 'Riscuoti', welcomeEmpty: 'Ancora niente in infusione — torna più tardi.',
    seconds: '{n}s', minutes: '{n}m', hours: '{n}h',
    resetProgress: 'Azzera progressi', resetTitle: 'Azzera progressi',
    resetConfirm: 'Cancellare tutto il salvataggio: monete, collezione, potenziamenti e progressi caos?',
    resetDone: 'Progressi azzerati', ok: 'OK', cancel: 'Annulla',
    modeMatcha: 'Tema matcha', modeChaos: 'Tema caos',
    categoryProgress: '{owned}/{total}', searchCollection: 'Filtra collezione…'
  }
};
