/* Miraggio Hotel — oggetti: guardaroba, mobili, regali. Solo dati. */

export const PALETTE = {
  skin: ['#ffe0bd', '#f2c9a0', '#eab98a', '#c68b59', '#8d5a2b', '#5c3a1e'],
  hair: ['#4a2a14', '#2b1b0e', '#d9a441', '#c0392b', '#8e44ad', '#2c3e50', '#7f8c8d', '#ecf0f1', '#ff5d9e', '#3ddc97'],
  top: ['#ff5d9e', '#5b3bd6', '#00c9b7', '#ff8f3c', '#3ddc97', '#e84f8a', '#4ea8ff', '#ffd166', '#ffffff', '#37474f'],
  pants: ['#3a2a8f', '#1f3b73', '#7b2d8b', '#c2185b', '#0b7285', '#37474f', '#6d4c41', '#e8e2d0']
};

/* Tagli: il nome è lo strato della sprite sheet (assets/v2/chars). */
export const HAIRS = [
  { id: 'short', layer: 'hair_short', name: 'Corto', cost: 0 },
  { id: 'long', layer: 'hair_long', name: 'Lungo', cost: 30 },
  { id: 'curly', layer: 'hair_curly', name: 'Ricci', cost: 45 },
  { id: 'puff', layer: 'hair_puff', name: 'Fiocco', cost: 60 }
];

export const ACCS = [
  { id: 'none', layer: null, name: 'Niente', cost: 0 },
  { id: 'glasses', layer: 'acc_glasses', name: 'Occhiali tondi', cost: 35 },
  { id: 'bowtie', layer: 'acc_bowtie', name: 'Papillon', cost: 40 },
  { id: 'cap', layer: 'acc_cap', name: 'Cappellino', cost: 50 },
  { id: 'monocle', layer: 'acc_monocle', name: 'Monocolo', cost: 70 },
  { id: 'headphones', layer: 'acc_headphones', name: 'Cuffie', cost: 80 },
  { id: 'visor', layer: 'acc_visor', name: 'Visiera da tennis', cost: 90 },
  { id: 'hat', layer: 'acc_hat', name: 'Cappello da cuoco', cost: 110, unlock: 'wish:sergio_cucina' },
  { id: 'bunny_ears', layer: 'acc_bunny_ears', name: 'Orecchie da coniglio', cost: 120 },
  { id: 'santa_hat', layer: 'acc_santa_hat', name: 'Berretto d\'inverno', cost: 90, season: 12 },
  { id: 'crown', layer: 'acc_crown', name: 'Coroncina di Bibi', cost: 200, unlock: 'hearts:guest2:4' }
];

/* Mobili della camera. foot = impronta in caselle. love = ospiti che vengono a trovarti se c'è. */
export const FURNITURE = [
  { id: 'pianta', name: 'Pianta fortunata', cost: 30, foot: [1, 1], love: ['nina'], legacy: '🪴' },
  { id: 'divano', name: 'Divano delle idee', cost: 90, foot: [2, 1], sit: true, love: ['pino'], legacy: '🛋️' },
  { id: 'pianola', name: 'Pianola', cost: 160, foot: [2, 1], love: ['guest2', 'max'], legacy: '🎹' },
  { id: 'quadro', name: 'Quadro del faro', cost: 60, foot: [1, 1], wall: true, love: ['stella'], legacy: '🖼️' },
  { id: 'sveglia', name: 'Sveglia gentile', cost: 40, foot: [1, 1], love: ['guest1'], legacy: '⏰' },
  { id: 'orsetto', name: 'Orsetto', cost: 35, foot: [1, 1], love: ['guest2'], legacy: '🧸' },
  { id: 'cabinato', name: 'Cabinato arcade', cost: 140, foot: [1, 1], love: ['leo'], legacy: '🕹️' },
  { id: 'tavolino', name: 'Tavolino con dolci', cost: 50, foot: [1, 1], love: ['sergio', 'tino'], legacy: '🍩' },
  { id: 'lampada', name: 'Lampada dei sogni', cost: 70, foot: [1, 1], light: true, love: ['stella', 'guest1'], legacy: '💡' },
  { id: 'vasca', name: 'Vasca a idromassaggio', cost: 130, foot: [2, 2], love: ['rigo'], legacy: '🛁' },
  { id: 'poltrona', name: 'Poltrona di velluto', cost: 80, foot: [1, 1], sit: true, love: ['lola'] },
  { id: 'giradischi', name: 'Giradischi', cost: 120, foot: [1, 1], love: ['max'] },
  { id: 'mappamondo', name: 'Mappamondo luminoso', cost: 110, foot: [1, 1], light: true, love: ['stella', 'pino'] },
  { id: 'tappeto', name: 'Tappeto a onde', cost: 45, foot: [2, 2], flat: true, love: ['lola'] },
  { id: 'letto', name: 'Letto a baldacchino', cost: 0, foot: [2, 2], fixed: true }
];

/* Regali: si comprano al Bar (e in Cucina quando riapre). */
export const GIFTS = [
  { id: 'caffe', name: 'Caffè in tazzina', cost: 6, shop: 'bar' },
  { id: 'spremuta', name: 'Spremuta d\'arancia', cost: 8, shop: 'bar' },
  { id: 'patatine', name: 'Cono di patatine', cost: 7, shop: 'bar' },
  { id: 'cornetto', name: 'Cornetto caldo', cost: 9, shop: 'cucina' },
  { id: 'pasta', name: 'Pasta di mezzanotte', cost: 14, shop: 'cucina' },
  { id: 'fiore', name: 'Margherita di campo', cost: 5, shop: 'giardino' },
  { id: 'vinile', name: 'Vinile raro', cost: 22, shop: 'bar' },
  { id: 'quaderno', name: 'Quaderno a quadretti', cost: 12, shop: 'bar' },
  { id: 'cuscino', name: 'Cuscino a margherita', cost: 18, shop: 'bar' },
  { id: 'bolle', name: 'Barattolo di bolle', cost: 10, shop: 'bar' }
];

export const byId = (list, id) => list.find((x) => x.id === id) || null;

/* Mappa emoji 0.1.0 -> id mobile (codici stanza e salvataggi vecchi). */
export const LEGACY_FURNITURE = Object.fromEntries(FURNITURE.filter((f) => f.legacy).map((f) => [f.legacy, f.id]));
/* emoji di mobili non in negozio 0.1.0 (mercato ombra, template) -> equivalente più vicino */
Object.assign(LEGACY_FURNITURE, {
  '🔮': 'mappamondo', '🌳': 'pianta', '🌴': 'pianta', '🌻': 'pianta', '🌷': 'pianta', '🪑': 'poltrona',
  '🛏️': 'letto', '📺': 'cabinato', '🎸': 'giradischi', '🎵': 'giradischi', '🕯️': 'lampada', '🪩': 'giradischi',
  '🧳': 'orsetto', '📚': 'quadro', '🖌️': 'quadro', '🍕': 'tavolino', '🍰': 'tavolino', '☕': 'tavolino'
});

export function legacyFurnitureId(emoji) {
  if (typeof emoji !== 'string') return null;
  if (LEGACY_FURNITURE[emoji]) return LEGACY_FURNITURE[emoji];
  const bare = emoji.replace(/\uFE0F/g, '');
  for (const [k, v] of Object.entries(LEGACY_FURNITURE)) if (k.replace(/\uFE0F/g, '') === bare) return v;
  return null;
}
