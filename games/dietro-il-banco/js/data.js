/* ============================================================
   Dietro il Banco — bottles, glasses, recipes, evenings (pure)
   ------------------------------------------------------------
   Doses in centilitres. `top` ingredients go into the glass at
   the end, after straining (soda, sparkling wine).
   ============================================================ */

const B = (id, it, en, liquid, shape, label, rate = 2.5) => ({ id, it, en, liquid, shape, label, rate });

/** The back bar, left to right: top shelf first, then the lower one. */
export const BOTTLES = [
  B('vermouth-rosso', 'Vermouth rosso', 'Red vermouth', '#7a1f24', 'round', '#efe0bd'),
  B('vermouth-bianco', 'Vermouth bianco', 'White vermouth', '#efe2b0', 'round', '#c9a45a'),
  B('bourbon', 'Bourbon', 'Bourbon', '#b8641f', 'square', '#1e1a16'),
  B('bitter', 'Bitter rosso', 'Red bitter', '#d4142a', 'slim', '#f4ead2'),
  B('gin', 'Gin', 'Gin', '#e6f2f0', 'tall', '#2f6f73'),
  B('vodka', 'Vodka', 'Vodka', '#f1f3f5', 'frost', '#c8202c'),
  B('triple-sec', 'Triple sec', 'Triple sec', '#f6c77a', 'squat', '#e8741c'),
  B('spumante', 'Spumante', 'Sparkling wine', '#f2e3a0', 'sparkling', '#d9c27a', 5),
  B('champagne', 'Champagne', 'Champagne', '#f5e6a2', 'sparkling', '#141414', 5),
  B('soda', 'Soda', 'Soda', '#e4f3f8', 'siphon', '#9cc6d6', 5),
  B('limone', 'Succo di limone', 'Lemon juice', '#f2ea86', 'juice', '#f4d63a', 2),
  B('zucchero', 'Zucchero liquido', 'Sugar syrup', '#f5efe0', 'syrup', '#ffffff', 1.5),
  B('lime', 'Succo di lime', 'Lime juice', '#c6e277', 'juice', '#6cbf3a', 2),
];
export const BOTTLE = Object.fromEntries(BOTTLES.map((b) => [b.id, b]));
export const SHELF = { top: BOTTLES.slice(0, 7).map((b) => b.id), low: BOTTLES.slice(7).map((b) => b.id) };

export const GLASSES = [
  { id: 'tumbler-basso', cap: 30, it: 'Tumbler basso', en: 'Rocks glass' },
  { id: 'tumbler-alto', cap: 36, it: 'Tumbler alto', en: 'Highball' },
  { id: 'coppetta', cap: 18, it: 'Coppetta', en: 'Coupe' },
  { id: 'flute', cap: 20, it: 'Flûte', en: 'Flute' },
  { id: 'calice', cap: 45, it: 'Calice', en: 'Wine glass' },
];
export const GLASS = Object.fromEntries(GLASSES.map((g) => [g.id, g]));

/** Where the mixing happens. `glass` means built straight in the glass. */
export const TOOLS = [
  { id: 'glass', method: 'build', it: 'Diretto', en: 'Built' },
  { id: 'mixing', method: 'stir', it: 'Mixing glass', en: 'Mixing glass' },
  { id: 'shaker', method: 'shake', it: 'Shaker', en: 'Shaker' },
];
export const TOOL_FOR = { build: 'glass', stir: 'mixing', shake: 'shaker' };
/** Seconds of holding for a full meter; the good band of the meter. */
export const WORK = { stir: { full: 6, band: [0.5, 1.3] }, shake: { full: 4, band: [0.5, 1.3] } };

export const GARNISHES = [
  { id: 'arancia', icon: '🍊', it: 'Fetta d’arancia', en: 'Orange slice' },
  { id: 'limone', icon: '🍋', it: 'Scorza di limone', en: 'Lemon twist' },
  { id: 'lime', icon: '🟢', it: 'Spicchio di lime', en: 'Lime wedge' },
  { id: 'oliva', icon: '🫒', it: 'Oliva', en: 'Olive' },
  { id: 'ciliegina', icon: '🍒', it: 'Ciliegina', en: 'Cherry' },
];
export const GARNISH = Object.fromEntries(GARNISHES.map((g) => [g.id, g]));

const R = (id, it, en, method, glass, ice, parts, top = [], garnish = null, note = null) => ({ id, it, en, method, glass, ice, parts, top, garnish, note });

export const RECIPES = [
  // Aperitivo italiano
  R('bitter-soda', 'Bitter e soda', 'Bitter and soda', 'build', 'tumbler-basso', true, [['bitter', 5]], [['soda', 10]], 'arancia'),
  R('mito', 'Mi-To', 'Mi-To', 'build', 'tumbler-basso', true, [['bitter', 3], ['vermouth-rosso', 3]], [], 'limone', { it: 'Milano-Torino: il bitter di Milano, il vermouth di Torino.', en: 'Milano-Torino: Milan’s bitter, Turin’s vermouth.' }),
  R('americano', 'Americano', 'Americano', 'build', 'tumbler-basso', true, [['bitter', 3], ['vermouth-rosso', 3]], [['soda', 4]], 'arancia'),
  R('negroni', 'Negroni', 'Negroni', 'build', 'tumbler-basso', true, [['gin', 3], ['bitter', 3], ['vermouth-rosso', 3]], [], 'arancia'),
  R('sbagliato', 'Negroni sbagliato', 'Negroni sbagliato', 'build', 'tumbler-basso', true, [['bitter', 3], ['vermouth-rosso', 3]], [['spumante', 3]], 'arancia', { it: 'Spumante al posto del gin: lo sbaglio più famoso di Milano.', en: 'Sparkling wine instead of gin: Milan’s most famous mistake.' }),
  R('spritz-bitter', 'Spritz al bitter', 'Bitter spritz', 'build', 'calice', true, [['bitter', 6]], [['spumante', 9], ['soda', 3]], 'arancia'),
  // Il mixing glass
  R('martini', 'Martini', 'Martini', 'stir', 'coppetta', false, [['gin', 6], ['vermouth-bianco', 1]], [], 'oliva'),
  R('vodka-martini', 'Vodka martini', 'Vodka martini', 'stir', 'coppetta', false, [['vodka', 6], ['vermouth-bianco', 1]], [], 'limone'),
  R('gin-it', 'Gin & It', 'Gin & It', 'stir', 'coppetta', false, [['gin', 4.5], ['vermouth-rosso', 3]], [], 'ciliegina', { it: 'It sta per italiano: il vermouth.', en: '“It” stands for Italian: the vermouth.' }),
  R('manhattan', 'Manhattan', 'Manhattan', 'stir', 'coppetta', false, [['bourbon', 5], ['vermouth-rosso', 2]], [], 'ciliegina'),
  R('boulevardier', 'Boulevardier', 'Boulevardier', 'stir', 'tumbler-basso', true, [['bourbon', 4.5], ['bitter', 3], ['vermouth-rosso', 3]], [], 'arancia'),
  R('cardinale', 'Cardinale', 'Cardinale', 'stir', 'coppetta', false, [['gin', 4], ['bitter', 2], ['vermouth-bianco', 2]], [], 'limone'),
  // Sour e shaker
  R('whiskey-sour', 'Whiskey sour', 'Whiskey sour', 'shake', 'tumbler-basso', true, [['bourbon', 4.5], ['limone', 2.5], ['zucchero', 2]], [], 'ciliegina'),
  R('gin-sour', 'Gin sour', 'Gin sour', 'shake', 'tumbler-basso', true, [['gin', 4.5], ['limone', 2.5], ['zucchero', 2]], [], 'limone'),
  R('gimlet', 'Gimlet', 'Gimlet', 'shake', 'coppetta', false, [['gin', 6], ['lime', 2], ['zucchero', 1.5]], [], 'lime'),
  R('white-lady', 'White Lady', 'White Lady', 'shake', 'coppetta', false, [['gin', 4], ['triple-sec', 3], ['limone', 2]], []),
  R('kamikaze', 'Kamikaze', 'Kamikaze', 'shake', 'coppetta', false, [['vodka', 3], ['triple-sec', 3], ['lime', 3]], [], 'lime'),
  R('lemon-drop', 'Lemon drop', 'Lemon drop', 'shake', 'coppetta', false, [['vodka', 4], ['triple-sec', 2], ['limone', 2], ['zucchero', 1]], [], 'limone'),
  // Lunghi e frizzanti
  R('tom-collins', 'Tom Collins', 'Tom Collins', 'build', 'tumbler-alto', true, [['gin', 4.5], ['limone', 3], ['zucchero', 1.5]], [['soda', 6]], 'limone'),
  R('john-collins', 'John Collins', 'John Collins', 'build', 'tumbler-alto', true, [['bourbon', 4.5], ['limone', 3], ['zucchero', 1.5]], [['soda', 6]], 'ciliegina'),
  R('vodka-collins', 'Vodka Collins', 'Vodka Collins', 'build', 'tumbler-alto', true, [['vodka', 4.5], ['limone', 3], ['zucchero', 1.5]], [['soda', 6]], 'limone'),
  R('gin-fizz', 'Gin fizz', 'Gin fizz', 'shake', 'tumbler-alto', false, [['gin', 4.5], ['limone', 3], ['zucchero', 1]], [['soda', 8]], 'limone', { it: 'Si shakera senza soda; la soda va nel bicchiere alla fine.', en: 'Shake without the soda; the soda goes into the glass at the end.' }),
  R('gin-rickey', 'Gin rickey', 'Gin rickey', 'build', 'tumbler-alto', true, [['gin', 4.5], ['lime', 1.5]], [['soda', 10]], 'lime'),
  // Bollicine
  R('french-75', 'French 75', 'French 75', 'shake', 'flute', false, [['gin', 3], ['limone', 1.5], ['zucchero', 1.5]], [['champagne', 6]], 'limone'),
  R('french-76', 'French 76', 'French 76', 'shake', 'flute', false, [['vodka', 3], ['limone', 1.5], ['zucchero', 1.5]], [['champagne', 6]], 'limone'),
  R('french-95', 'French 95', 'French 95', 'shake', 'flute', false, [['bourbon', 3], ['limone', 1.5], ['zucchero', 1.5]], [['champagne', 6]], 'arancia'),
];
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

/**
 * Evenings. guided: the next step glows. doses: the ticket shows the
 * centilitres and the jigger marks them. patience: seconds a customer waits
 * (0 = forever). orders: drinks in the evening.
 */
export const LEVELS = [
  { id: 1, it: 'Aperitivo italiano', en: 'Italian aperitivo', recipes: ['bitter-soda', 'mito', 'americano', 'negroni', 'sbagliato', 'spritz-bitter'], guided: true, doses: true, patience: 0, orders: 6 },
  { id: 2, it: 'Il mixing glass', en: 'The mixing glass', recipes: ['martini', 'vodka-martini', 'gin-it', 'manhattan', 'boulevardier', 'cardinale'], guided: false, doses: true, patience: 0, orders: 6 },
  { id: 3, it: 'Sour e shaker', en: 'Sours and the shaker', recipes: ['whiskey-sour', 'gin-sour', 'gimlet', 'white-lady', 'kamikaze', 'lemon-drop'], guided: false, doses: false, patience: 110, orders: 6 },
  { id: 4, it: 'Lunghi e frizzanti', en: 'Long and fizzy', recipes: ['tom-collins', 'john-collins', 'vodka-collins', 'gin-fizz', 'gin-rickey', 'americano'], guided: false, doses: false, patience: 100, orders: 6 },
  { id: 5, it: 'Bollicine, gran finale', en: 'Bubbles, grand finale', recipes: ['french-75', 'french-76', 'french-95', 'sbagliato', 'white-lady', 'manhattan', 'negroni', 'gin-fizz'], guided: false, doses: false, patience: 80, orders: 8 },
];
export const LEVEL = Object.fromEntries(LEVELS.map((l) => [l.id, l]));

export const CUSTOMERS = [
  { name: 'Signora Ada', it: 'Buonasera! Per me un {drink}, grazie.', en: 'Good evening! A {drink} for me, please.' },
  { name: 'Ottavio', it: 'Un {drink}, come lo fai tu.', en: 'A {drink}, the way you make it.' },
  { name: 'Marta e Lia', it: 'Un {drink}, e due cannucce. Scherzo.', en: 'A {drink}, and two straws. Kidding.' },
  { name: 'Il professore', it: 'Mi prepari un {drink}? Senza fretta.', en: 'Would you make me a {drink}? No hurry.' },
  { name: 'Gianni del mercato', it: 'Oh, capo! Un {drink} che stasera ho chiuso bene.', en: 'Hey, chief! A {drink}, tonight went well.' },
  { name: 'Una turista', it: 'Ehm… {drink}, per favore?', en: 'Um… {drink}, please?' },
  { name: 'Rocco', it: 'Il solito. Cioè: {drink}.', en: 'The usual. Meaning: {drink}.' },
  { name: 'Benedetta', it: 'Un {drink}, ma fatto bene.', en: 'A {drink}, but done properly.' },
];
