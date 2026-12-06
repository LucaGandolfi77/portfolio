/* Brawl Arena roster. All brawlers are original characters.
   Numbers are tuned for short 3v3 matches: HP and damage are in the thousands,
   ranges are in arena units. Each kit is data-driven so the simulation stays
   testable without Three.js. */

export const BRAWLERS = {
  rocco: {
    id: 'rocco', name: 'Rocco', role: 'Tank', color: '#f2b84b', accent: '#e87a3a',
    icon: 'icons/brawler-rocco.png',
    hp: 5600, speed: 3.15, radius: 0.48,
    attack: {
      type: 'spread', count: 5, spread: 0.55, damage: 270, range: 5.2, speed: 15,
      cooldown: 0.68, reload: 1.55, ammo: 3, radius: 0.14, color: '#ffd36a',
      label: 'Doppietta', hint: 'Cinque pallini a corto raggio. Devastante da vicino.'
    },
    super: {
      type: 'dash', damage: 950, distance: 5.8, radius: 1.55, knockback: 1.5,
      color: '#ffb347', label: 'Sfondamento', hint: 'Carica in avanti, danneggia e respinge.'
    },
    gadget: { type: 'secondWind', heal: 0.38, shield: 0.28, charges: 2, label: 'Second Wind', hint: 'Cura e scudo temporaneo.' },
    star: { type: 'momentum', speed: 0.18, label: 'Momentum', hint: 'Più veloce a vita piena.' },
    desc: 'Il picchiatore del cantiere. Tiene la linea e apre la strada con una carica brutale.'
  },
  vex: {
    id: 'vex', name: 'Vex', role: 'Assassin', color: '#b06cff', accent: '#6c3ac8',
    icon: 'icons/brawler-vex.png',
    hp: 3500, speed: 3.85, radius: 0.4,
    attack: {
      type: 'burst', count: 3, spread: 0.18, damage: 250, range: 6.4, speed: 20,
      cooldown: 0.48, reload: 1.25, ammo: 3, radius: 0.11, color: '#d6a6ff',
      label: 'Artigli', hint: 'Raffica rapida a tre colpi.'
    },
    super: {
      type: 'shadowDash', damage: 900, distance: 6.4, radius: 1.35, knockback: 0.6,
      color: '#c084ff', label: 'Shadow Step', hint: 'Scatta attraverso i nemici e colpiscili.'
    },
    gadget: { type: 'smoke', invis: 2.6, charges: 2, label: 'Smoke Bomb', hint: 'Diventa invisibile per 2,6 secondi.' },
    star: { type: 'predator', bonus: 0.28, label: 'Predator', hint: 'Più danni contro nemici sotto il 50% di vita.' },
    desc: 'Ombra veloce e fragile. Entra, elimina e sparisce prima che la squadra reagisca.'
  },
  lumen: {
    id: 'lumen', name: 'Lumen', role: 'Support', color: '#f6d365', accent: '#f2a93b',
    icon: 'icons/brawler-lumen.png',
    hp: 3900, speed: 3.45, radius: 0.42,
    attack: {
      type: 'beam', damage: 520, heal: 360, range: 7.6, speed: 24,
      cooldown: 0.58, reload: 1.4, ammo: 3, radius: 0.16, color: '#fff0a8',
      label: 'Luce', hint: 'Colpisce i nemici e cura gli alleati attraversati.'
    },
    super: {
      type: 'healZone', duration: 4.5, radius: 2.7, heal: 420, speed: 0.25,
      color: '#ffe680', label: 'Alba', hint: 'Zona che cura e velocizza la squadra.'
    },
    gadget: { type: 'cleanse', shield: 0.32, charges: 2, label: 'Cleanse', hint: 'Rimuove i rallentamenti e dà uno scudo.' },
    star: { type: 'guidingLight', radius: 5, bonus: 0.22, label: 'Guiding Light', hint: 'Gli alleati vicini caricano il super più in fretta.' },
    desc: 'Il faro della squadra. Tiene in vita i compagni e trasforma una ritirata in un contrattacco.'
  },
  mara: {
    id: 'mara', name: 'Mara', role: 'Controller', color: '#5ad1c8', accent: '#2a8a8a',
    icon: 'icons/brawler-mara.png',
    hp: 4500, speed: 3.3, radius: 0.44,
    attack: {
      type: 'lob', damage: 680, range: 7.2, speed: 9, cooldown: 0.86, reload: 1.7,
      ammo: 3, radius: 1.7, color: '#8ff0e8', slow: 0.35, slowTime: 2.2,
      label: 'Marea', hint: 'Bomba ad arco oltre i muri; rallenta l\'area.'
    },
    super: {
      type: 'wave', damage: 850, radius: 5.2, slow: 0.55, slowTime: 3.2,
      color: '#8ff0e8', label: 'Tsunami', hint: 'Onda che danneggia e rallenta tutti.'
    },
    gadget: { type: 'undertow', radius: 4.2, pull: 2.2, charges: 2, label: 'Undertow', hint: 'Trascina i nemici vicini verso di te.' },
    star: { type: 'riptide', bonus: 0.5, label: 'Riptide', hint: 'Rallentamenti più lunghi.' },
    desc: 'Controlla lo spazio con onde e risacche. Rallenta la squadra avversaria fino a fermarla.'
  },
  pip: {
    id: 'pip', name: 'Pip', role: 'Artillery', color: '#ff9f43', accent: '#c85a1a',
    icon: 'icons/brawler-pip.png',
    hp: 3600, speed: 3.6, radius: 0.4,
    attack: {
      type: 'bounce', damage: 620, range: 7.8, speed: 12, cooldown: 0.74, reload: 1.6,
      ammo: 3, radius: 1.5, bounce: 1, color: '#ffb86a',
      label: 'Rimbalzo', hint: 'Granata che rimbalza su un muro e esplode.'
    },
    super: {
      type: 'barrage', damage: 520, radius: 1.55, count: 3, delay: 0.22, color: '#ffcf6a',
      label: 'Barrage', hint: 'Tre esplosioni a raffica sull\'area mirata.'
    },
    gadget: { type: 'overcharge', charges: 2, label: 'Overcharge', hint: 'Il prossimo attacco spara tre granate.' },
    star: { type: 'chainReaction', duration: 2.4, damage: 180, label: 'Chain Reaction', hint: 'Le esplosioni lasciano una zona infuocata.' },
    desc: 'Piccolo, rumoroso e imprevedibile. Fa arrivare le bombe dove gli altri non possono mirare.'
  },
  nyx: {
    id: 'nyx', name: 'Nyx', role: 'Marksman', color: '#7ad7ff', accent: '#3a7ac8',
    icon: 'icons/brawler-nyx.png',
    hp: 3200, speed: 3.35, radius: 0.39,
    attack: {
      type: 'pierce', damage: 940, range: 9.4, speed: 26, cooldown: 0.92, reload: 1.85,
      ammo: 3, radius: 0.12, color: '#a8ecff',
      label: 'Spillo', hint: 'Colpo perforante a lunghissimo raggio.'
    },
    super: {
      type: 'rail', damage: 1450, range: 11, color: '#c8f6ff', label: 'Rail Shot', hint: 'Raggio che attraversa muri e nemici.'
    },
    gadget: { type: 'phase', charges: 2, label: 'Phase Round', hint: 'Il prossimo colpo ignora i muri.' },
    star: { type: 'deadeye', bonus: 0.28, range: 5.5, label: 'Deadeye', hint: 'Più danni contro bersagli lontani.' },
    desc: 'Cecchino paziente e letale. Punisce chi attraversa gli spazi aperti senza copertura.'
  }
};

export const ROSTER = Object.values(BRAWLERS);
export const ROSTER_IDS = ROSTER.map((b) => b.id);

export function byId(id) {
  return BRAWLERS[id] || BRAWLERS.rocco;
}

export function randomBrawler(except = []) {
  const pool = ROSTER_IDS.filter((id) => !except.includes(id));
  return pool[Math.floor(Math.random() * pool.length)] || 'rocco';
}
