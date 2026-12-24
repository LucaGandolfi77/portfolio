/* Invented opponents (coaches) and invented Shadow League teams. All names are original. */

export const COACHES = [
  { id: 'cartone', name: 'Coach Cartone', emoji: '📦', color: '#b08a5a', minArena: -1,
    style: { save: 4, roles: { jolly: 1 }, tactics: 0, deep: 0.5 },
    deck: ['ricky', 'zeno', 'teo', 'lia', 'nina', 'gigi', 'rita', 'contropiede'], tutorial: true,
    quote: { it: 'Sono fatto di cartone. Fai pure.', en: "I'm made of cardboard. Go ahead." } },
  { id: 'ines', name: 'Nonna Ines', emoji: '🧶', color: '#c0392b', minArena: 0,
    style: { save: 6, roles: { mastino: 1.4, pivot: 1.1 }, tactics: 0.3, deep: 0.9 },
    deck: ['teo', 'dado', 'gigi', 'rita', 'ricky', 'lia', 'nina', 'contropiede'],
    quote: { it: 'Da qui non passa nessuno, tesoro.', en: 'Nobody gets past me, dear.' } },
  { id: 'rocco', name: 'Rocco Razzo', emoji: '🚀', color: '#e67e22', minArena: 0,
    style: { save: 3, roles: { fulmine: 1.5, jolly: 0.6 }, tactics: 0.5, deep: 0.1 },
    deck: ['zeno', 'ricky', 'rita', 'lia', 'teo', 'nina', 'gigi', 'contropiede'],
    quote: { it: 'Veloce! Più veloce!', en: 'Fast! Faster!' } },
  { id: 'iris', name: 'Iris Arco', emoji: '🏹', color: '#16a085', minArena: 1,
    style: { save: 5, roles: { cecchino: 1.6, regista: 1 }, tactics: 0.4, deep: 0.4 },
    deck: ['nina', 'otto', 'lia', 'rita', 'ricky', 'gigi', 'teo', 'blocco'],
    quote: { it: 'Da lontano si vede meglio.', en: 'Everything looks better from far away.' } },
  { id: 'mole', name: 'Dottor Mole', emoji: '🩺', color: '#8e44ad', minArena: 1,
    style: { save: 7, roles: { pivot: 1.7, regista: 0.8 }, tactics: 0.4, deep: 0.6, lob: true },
    deck: ['gigi', 'bruno', 'lia', 'teo', 'ricky', 'rita', 'nina', 'alzata'],
    quote: { it: 'Diagnosi: troppi rimbalzi per voi.', en: 'Diagnosis: too many rebounds for you.' } },
  { id: 'brezza', name: 'Le Gemelle Brezza', emoji: '🌬️', color: '#2980b9', minArena: 2,
    style: { save: 4, roles: { fulmine: 1.4, mastino: 1 }, tactics: 0.6, deep: 0.2 },
    deck: ['zeno', 'pia', 'dado', 'vera', 'ricky', 'nina', 'contropiede', 'pressing'],
    quote: { it: 'Due venti, un canestro.', en: 'Two winds, one hoop.' } },
  { id: 'ottavio', name: 'Maestro Ottavio', emoji: '🎼', color: '#27ae60', minArena: 2,
    style: { save: 5, roles: { regista: 1, jolly: 1, cecchino: 0.8, pivot: 0.8 }, tactics: 0.5, deep: 0.5 },
    deck: ['tano', 'ugo', 'otto', 'bruno', 'rita', 'teo', 'blocco', 'timeout'],
    quote: { it: 'Ogni passaggio è una nota.', en: 'Every pass is a note.' } },
  { id: 'ruggine', name: 'Capitan Ruggine', emoji: '⚓', color: '#7f8c8d', minArena: 3,
    style: { save: 6, roles: { mastino: 1.5, pivot: 1 }, tactics: 0.8, deep: 0.3 },
    deck: ['vera', 'dado', 'bruno', 'ugo', 'teo', 'otto', 'pressing', 'timeout'],
    quote: { it: 'Pressione alta, ciurma!', en: 'High pressure, crew!' } },
  { id: 'lampo', name: 'Zia Lampo', emoji: '🌩️', color: '#f1c40f', minArena: 4,
    style: { save: 5, roles: { fulmine: 1.2, cecchino: 1.1, regista: 1 }, tactics: 0.9, deep: 0.3, lob: true },
    deck: ['lupo', 'ada', 'tano', 'roccia', 'pia', 'blocco', 'alzata', 'contropiede'],
    quote: { it: 'Non mi vedrai arrivare.', en: "You won't see me coming." } },
  { id: 'aurora', name: 'La Custode Aurora', emoji: '🌅', color: '#e84393', minArena: 5,
    style: { save: 6, roles: { jolly: 1.2, pivot: 1, cecchino: 1, regista: 1 }, tactics: 0.7, deep: 0.5, lob: true },
    deck: ['sole', 'roccia', 'ada', 'lupo', 'tano', 'vera', 'alzata', 'pressing'],
    quote: { it: 'Benvenuto all\'alba del campo.', en: 'Welcome to the dawn of the court.' } }
];

export const COACH_BY_ID = Object.fromEntries(COACHES.map(c => [c.id, c]));

/* Shadow League: 8 invented clubs. Simulated by the same match engine. */
export const LEAGUE_TEAMS = [
  { id: 'gabbiani', name: 'Gabbiani del Molo', short: 'GAB', color: '#5dade2', coach: 'iris', level: 3 },
  { id: 'volpi', name: 'Volpi di Ferro', short: 'VOL', color: '#d35400', coach: 'rocco', level: 3 },
  { id: 'lucciole', name: 'Lucciole Notturne', short: 'LUC', color: '#f4d03f', coach: 'brezza', level: 3 },
  { id: 'trivelle', name: 'Trivelle di Collina', short: 'TRI', color: '#7d6608', coach: 'mole', level: 3 },
  { id: 'aironi', name: 'Aironi Pigri', short: 'AIR', color: '#a3e4d7', coach: 'ottavio', level: 2 },
  { id: 'cometa', name: 'Cometa Fiume', short: 'COM', color: '#bb8fce', coach: 'lampo', level: 3 },
  { id: 'ghiri', name: 'Ghiri Insonni', short: 'GHI', color: '#839192', coach: 'ines', level: 4 },
  { id: 'fornai', name: 'Fornai Volanti', short: 'FOR', color: '#f0b27a', coach: 'ruggine', level: 2 }
];
