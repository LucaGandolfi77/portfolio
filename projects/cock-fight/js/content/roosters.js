/* The cast. Every number the fight uses lives here: the simulation only reads data.
   Times are in ticks (60 per second). dmg is Grinta (the "pep" bar), never injury. */

/** Moves every rooster shares; a rooster's `moves` entry overrides fields. */
export const BASE_MOVES = {
  jab:   { kind: 'light', windup: 9,  active: 3, recovery: 11, dmg: 5,  st: 9,  hitstun: 15, push: 0.05 },
  heavy: { kind: 'heavy', windup: 25, active: 4, recovery: 18, dmg: 13, st: 20, hitstun: 28, push: 0.18, breaksGuard: true },
  taunt: { kind: 'taunt', windup: 48, active: 0, recovery: 6,  meter: 30 },
  dodge: { kind: 'dodge', windup: 0,  invulnFrom: 1, invulnTo: 15, recovery: 9, st: 14 },
};

/** Specials: one per rooster, cost a full meter (100). */
export const SPECIALS = {
  flurry:  { kind: 'special', windup: 12, active: 30, recovery: 18, dmg: 4.6, hits: 5, every: 6, st: 0, hitstun: 12, push: 0.04 },
  volley:  { kind: 'special', windup: 14, active: 3, recovery: 16, dmg: 18, st: 0, hitstun: 30, push: 0.15, travel: 10 },
  slam:    { kind: 'special', windup: 22, active: 4, recovery: 22, dmg: 25, st: 0, hitstun: 44, push: 0.3, unblockable: true },
  tornado: { kind: 'special', windup: 6, active: 28, recovery: 16, dmg: 5.5, hits: 4, every: 7, st: 0, hitstun: 12, push: 0.05, invulnFrom: 0, invulnTo: 14 },
  palm:    { kind: 'special', windup: 0, active: 60, recovery: 18, dmg: 0, st: 0, stance: true, reflect: 1.6, hitstun: 50 },
  dive:    { kind: 'special', windup: 16, active: 4, recovery: 20, dmg: 21, st: 0, hitstun: 36, push: 0.3, breaksGuard: true, armor: 99 },
  smoke:   { kind: 'special', windup: 10, active: 3, recovery: 16, dmg: 17, st: 0, hitstun: 34, push: 0.2, unblockable: true, invulnFrom: 0, invulnTo: 10, teleport: true },
  dawn:    { kind: 'special', windup: 22, active: 6, recovery: 20, dmg: 22, st: 0, hitstun: 50, push: 0.25, unblockable: true },
};

const L = (it, en) => ({ it, en });

export const ROOSTERS = [
  { id: 'pepe', name: 'Pepe Crestafiamma', style: L('Pugile equilibrato', 'Balanced boxer'),
    bio: L('Ha imparato a boxare tirando pugni ai sacchi di mangime. Sogna la Coppa da quando era un uovo.', 'Learnt to box punching feed sacks. Has dreamt of the Cup since he was an egg.'),
    colors: { body: '#e8542f', belly: '#ffcf8a', comb: '#d8162e', beak: '#ffb22c', legs: '#f29b28', gear: '#2a5cff', tail: '#3a2a6a' },
    gear: 'gloves', size: 1.0, hp: 100, stamina: 100,
    moves: {}, special: 'flurry', specialName: L('Raffica Petardo', 'Firecracker Flurry'),
    ai: { jab: 1.1, heavy: 1.0, guard: 1.0, taunt: 0.5, dodge: 1.0 } },
  { id: 'duchessa', name: 'Duchessa Plumà', style: L('Schermitrice dal becco lungo', 'Long-beaked fencer'),
    bio: L('Campionessa di fioretto della Valle. Elegante, veloce, ma va giù se la prendi in pieno.', 'Valley fencing champion. Elegant and quick, but drops if you catch her clean.'),
    colors: { body: '#f4f1ea', belly: '#ffffff', comb: '#e23a6e', beak: '#f0b43c', legs: '#e8a83c', gear: '#7a3cf0', tail: '#6c4bd8' },
    gear: 'mask', size: 0.96, hp: 83, stamina: 100,
    moves: { jab: { windup: 8, dmg: 5.2 }, heavy: { windup: 22, dmg: 13 } }, special: 'volley', specialName: L('Volée di Piume', 'Feather Volley'),
    ai: { jab: 1.4, heavy: 0.8, guard: 0.7, taunt: 0.4, dodge: 1.2 } },
  { id: 'bruno', name: 'Bruno Bargiglio', style: L('Lottatore pesante', 'Heavyweight wrestler'),
    bio: L('Solleva balle di fieno a colazione. Lento ad avviarsi, ma i suoi colpi potenti non si fermano.', 'Lifts hay bales for breakfast. Slow to start, but his heavy swings cannot be stopped.'),
    colors: { body: '#7a4a2a', belly: '#d7a06a', comb: '#c8102e', beak: '#e0a030', legs: '#c88a2a', gear: '#1f8a4c', tail: '#2c2c2c' },
    gear: 'belt', size: 1.16, hp: 116, stamina: 92,
    moves: { jab: { windup: 11, dmg: 6 }, heavy: { windup: 28, dmg: 15, armor: 9 } }, special: 'slam', specialName: L('Schianto del Fienile', 'Barn Slam'),
    ai: { jab: 0.8, heavy: 1.5, guard: 1.1, taunt: 0.5, dodge: 0.6 } },
  { id: 'kiki', name: 'Kiki Zampalesta', style: L('Scattista minuscola', 'Tiny speedster'),
    bio: L('Mezzo metro di piume e caffeina. Schiva tutto e ride mentre lo fa.', 'Half a metre of feathers and caffeine. Dodges everything and giggles while doing it.'),
    colors: { body: '#ffd23c', belly: '#fff2b0', comb: '#ff5a3c', beak: '#ff9a2c', legs: '#ff9a2c', gear: '#00b4d8', tail: '#ff7a00' },
    gear: 'band', size: 0.82, hp: 93, stamina: 108,
    moves: { jab: { windup: 8, dmg: 4.9 }, heavy: { windup: 23, dmg: 12 }, dodge: { st: 9, invulnTo: 17 } }, special: 'tornado', specialName: L('Trottola', 'Spinning Top'),
    ai: { jab: 1.3, heavy: 0.7, guard: 0.6, taunt: 0.6, dodge: 1.6 } },
  { id: 'ovidio', name: 'Maestro Ovidio', style: L('Vecchio maestro del contrattacco', 'Old counter master'),
    bio: L('Ha insegnato a mezza Valle a schivare. Parla per proverbi e non spreca mai una mossa.', 'Taught half the Valley to dodge. Speaks in proverbs and never wastes a move.'),
    colors: { body: '#bfc3c9', belly: '#eef0f2', comb: '#b0303c', beak: '#d8b060', legs: '#c8a050', gear: '#c03a2b', tail: '#5a6270' },
    gear: 'robe', size: 0.94, hp: 94, stamina: 100,
    moves: { jab: { dmg: 5 }, dodge: { invulnTo: 16 } }, perfectBonus: 3, special: 'palm', specialName: L('Palmo Calmo', 'Calm Palm'),
    ai: { jab: 0.9, heavy: 0.8, guard: 1.0, taunt: 0.3, dodge: 1.5 } },
  { id: 'rocco', name: 'Rocco Banana', style: L('Showman col ciuffo', 'Pompadour showman'),
    bio: L('Il ciuffo più alto della Valle e un debole per il pubblico. Più lo applaudono, più picchia.', 'The tallest quiff in the Valley and a weakness for crowds. The louder they cheer, the harder he hits.'),
    colors: { body: '#2b2b3a', belly: '#5a5a74', comb: '#ff2e88', beak: '#ffc23c', legs: '#ffb02c', gear: '#ffd700', tail: '#00d1b2' },
    gear: 'cape', size: 1.04, hp: 114, stamina: 106,
    moves: { taunt: { windup: 34, meter: 48 }, heavy: { dmg: 14 } }, special: 'dive', specialName: L('Ciuffo Bomba', 'Quiff Bomb'),
    ai: { jab: 1.0, heavy: 1.1, guard: 0.9, taunt: 1.6, dodge: 0.9 } },
  { id: 'nebbia', name: 'Nebbia', style: L('Ninja delle finte', 'Feinting ninja'),
    bio: L('Nessuno l’ha mai vista arrivare. Il suo colpo potente può trasformarsi in un rapido all’ultimo.', 'Nobody has ever seen her coming. Her heavy swing can turn into a jab at the last moment.'),
    colors: { body: '#3a3f5c', belly: '#6a7092', comb: '#9b5de5', beak: '#c8c8d8', legs: '#8a8aa0', gear: '#14141c', tail: '#14141c' },
    gear: 'hood', size: 0.92, hp: 90, stamina: 100,
    moves: { heavy: { windup: 24, dmg: 12.5, feint: true } }, special: 'smoke', specialName: L('Passo di Fumo', 'Smoke Step'),
    ai: { jab: 1.1, heavy: 1.2, guard: 0.8, taunt: 0.4, dodge: 1.2 } },
  { id: 'corona', name: 'Re Corona', boss: true, style: L('Campione in carica', 'Reigning champion'),
    bio: L('Dieci Coppe dell’Alba di fila. Canta prima del sole, e il sole aspetta.', 'Ten Dawn Cups in a row. He crows before the sun, and the sun waits.'),
    colors: { body: '#c8901e', belly: '#ffe08a', comb: '#e0102a', beak: '#fff0a0', legs: '#e8b030', gear: '#8a1a2a', tail: '#1a6a4a' },
    gear: 'crown', size: 1.1, hp: 106, stamina: 104,
    moves: { jab: { windup: 9, dmg: 5.2 }, heavy: { windup: 24, dmg: 14 } }, special: 'dawn', specialName: L('Canto dell’Alba', 'Dawn Call'),
    ai: { jab: 1.1, heavy: 1.1, guard: 1.0, taunt: 0.5, dodge: 1.2 } },
];

export const PLAYABLE = ROOSTERS.filter((r) => !r.boss);
export const byId = (id) => ROOSTERS.find((r) => r.id === id) || ROOSTERS[0];

/** Training stats. Each level is +2.5% of its effect, capped at 10 levels (+25%). */
export const STATS = ['power', 'speed', 'guard', 'stamina', 'spirit'];
export const STAT_CAP = 10;

/** Equipment that changes how you play (two slots). Prices in Granelli (🌽), earned only by playing. */
export const GEAR = {
  wraps:   { slot: 'a', price: 120, icon: '🥊', name: L('Fasce da boxe', 'Boxing wraps'), desc: L('Rapidi più veloci, potenti più deboli.', 'Faster jabs, weaker heavies.'),
             mod: { jab: { windup: -2 }, heavy: { dmgMul: 0.85 } } },
  helmet:  { slot: 'a', price: 140, icon: '⛑️', name: L('Caschetto imbottito', 'Padded headgear'), desc: L('La guardia costa metà resistenza, schivata più corta.', 'Guard costs half stamina, shorter dodge.'),
             mod: { guardCost: 0.5, dodge: { invulnTo: -4 } } },
  springs: { slot: 'a', price: 130, icon: '👟', name: L('Scarpette a molla', 'Spring sneakers'), desc: L('Schivata più lunga ma più faticosa.', 'Longer dodge, more tiring.'),
             mod: { dodge: { invulnTo: 5, st: 6 } } },
  bell:    { slot: 'a', price: 150, icon: '🔔', name: L('Campanaccio', 'Cowbell'), desc: L('Il potente stordisce a lungo, il rapido è più lento.', 'Heavies stun longer, jabs are slower.'),
             mod: { heavy: { hitstun: 16, dmgMul: 1.08 }, jab: { windup: 2 } } },
  cape:    { slot: 'b', price: 120, icon: '🦸', name: L('Mantella da showman', 'Showman cape'), desc: L('Il taunt riempie il doppio, ma incassi di più.', 'Taunts fill twice as much, but you take more.'),
             mod: { taunt: { meterMul: 2 }, takenMul: 1.1 } },
  feather: { slot: 'b', price: 160, icon: '🪶', name: L('Piuma portafortuna', 'Lucky feather'), desc: L('Contro! più facile da prendere.', 'Easier to land a Counter!'),
             mod: { perfectBonus: 4 } },
  seeds:   { slot: 'b', price: 100, icon: '🌻', name: L('Semi energetici', 'Energy seeds'), desc: L('Resistenza che torna più in fretta, barra speciale più lenta.', 'Faster stamina recovery, slower special meter.'),
             mod: { regenMul: 1.3, meterMul: 0.85 } },
};
