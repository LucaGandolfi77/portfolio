/* EN/IT text. A test checks both languages have exactly the same keys. */
export const STRINGS = {
  en: {
    title: 'Neon Paws', subtitle: 'A cat. A neon city. A way home.',
    play: 'Play', settings: 'Settings', back: 'Back', lang: 'Italiano', langAria: 'Cambia lingua: italiano',
    notice: 'An original game inspired by the feel of cat-adventure games. Not affiliated with any other title.',
    loading: 'Waking up the city…', loadError: 'Could not load the game files.',
    'hud.jump': 'Jump', 'hud.meow': 'Meow', 'hud.pause': 'Pause', 'hud.stick': 'Move', 'hud.jumpPrompt': 'Jump',
    'set.quality': 'Quality', 'set.low': 'Low', 'set.medium': 'Medium', 'set.high': 'High',
    'set.sens': 'Camera sensitivity', 'set.invert': 'Invert camera Y', 'set.volume': 'Volume', 'set.reduce': 'Reduce motion',
    'set.on': 'On', 'set.off': 'Off',
    'room.hint': 'Walk with the stick or WASD. Face a ledge and press Jump.',
    'keys': 'WASD move · Shift trot · Space jump · Q meow · drag to look',
    'dev.fps': 'fps', 'dev.calls': 'draws', 'dev.tris': 'tris',
  },
  it: {
    title: 'Neon Paws', subtitle: 'Un gatto. Una città al neon. Una strada per tornare a casa.',
    play: 'Gioca', settings: 'Impostazioni', back: 'Indietro', lang: 'English', langAria: 'Change language: English',
    notice: 'Un gioco originale ispirato all’atmosfera dei giochi d’avventura con un gatto. Non affiliato ad alcun altro titolo.',
    loading: 'Sto svegliando la città…', loadError: 'Impossibile caricare i file del gioco.',
    'hud.jump': 'Salta', 'hud.meow': 'Miao', 'hud.pause': 'Pausa', 'hud.stick': 'Muovi', 'hud.jumpPrompt': 'Salta',
    'set.quality': 'Qualità', 'set.low': 'Bassa', 'set.medium': 'Media', 'set.high': 'Alta',
    'set.sens': 'Sensibilità camera', 'set.invert': 'Inverti camera Y', 'set.volume': 'Volume', 'set.reduce': 'Riduci movimento',
    'set.on': 'Sì', 'set.off': 'No',
    'room.hint': 'Muoviti con lo stick o WASD. Guarda un rialzo e premi Salta.',
    'keys': 'WASD muovi · Maiusc trotto · Spazio salta · Q miao · trascina per guardare',
    'dev.fps': 'fps', 'dev.calls': 'draw', 'dev.tris': 'tri',
  },
};
let lang = 'en';
export function setLang(l) { if (STRINGS[l]) lang = l; }
export function getLang() { return lang; }
export function detectLang(nav = (typeof navigator !== 'undefined' ? navigator : {})) { return String(nav.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en'; }
export const t = (key) => STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
