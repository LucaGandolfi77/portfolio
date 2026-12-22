/* Vetralia — numeri di gioco. Unità: metri, secondi, punti vita. */

export const STEP = 1 / 60;

export const RULES = {
  goal: 8,            // ingranaggi per completare il carillon
  time: 180,          // durata massima di una partita
  carryMax: 2,
  carrySlow: 0.08,    // rallentamento per ogni ingranaggio portato
  placeTime: 0.9,     // tempo per montare un ingranaggio
  stealTime: 1.1,     // tempo per rubarne uno
  baseRadius: 1.9,
  respawn: 4,
  spawnShield: 1.5,
  ejectEvery: 26,     // la fornace sputa una coppia di ingranaggi
  freeMax: 6,         // ingranaggi liberi in campo
  healDelay: 4,
  healRate: 0.12,
  fullCharge: 170     // danno da infliggere per caricare la Mossa
};

export const SPRING = {
  max: 100,
  moveCost: 3.2,      // al secondo, correndo
  idleGain: 5,        // al secondo, da fermi
  windGain: 48,       // al secondo, girando la chiave
  windDelay: 0.2,
  jam: 0.35,          // un colpo subito blocca la chiave per un attimo
  low: 25,
  emptySpeed: 0.55
};

export const HEROES = {
  ottavia: {
    id: 'ottavia', role: 'defender', hp: 165, speed: 3.7, radius: 0.5,
    attack: { kind: 'fan', cost: 18, cooldown: 0.78, range: 5.8, speed: 14, damage: 10.8, count: 5, spread: 0.6, radius: 0.16 },
    full: { kind: 'shield', duration: 5, absorb: 190, arc: 1.25, reach: 1.25 }
  },
  soffiotto: {
    id: 'soffiotto', role: 'thrower', hp: 105, speed: 3.9, radius: 0.42,
    attack: { kind: 'lob', cost: 23, cooldown: 1.15, range: 7.5, speed: 9, damage: 22, blast: 1.35, pool: 2.2, poolDps: 7 },
    full: { kind: 'rain', range: 8.5, radius: 2.8, drops: 9, every: 0.22, damage: 22, blast: 1.2 }
  },
  silfo: {
    id: 'silfo', role: 'scout', hp: 84, speed: 4.5, radius: 0.38,
    attack: { kind: 'twin', cost: 12, cooldown: 0.5, range: 7.4, speed: 16, damage: 10.5, count: 2, spread: 0, radius: 0.15 },
    full: { kind: 'shift', distance: 6, damage: 30, width: 0.9 }
  },
  ghisa: {
    id: 'ghisa', role: 'healer', hp: 125, speed: 3.7, radius: 0.46,
    attack: { kind: 'steam', cost: 9, cooldown: 0.36, range: 4.8, arc: 0.45, damage: 8.5, heal: 7 },
    full: { kind: 'rewind', heal: 35 }
  },
  cardano: {
    id: 'cardano', role: 'marksman', hp: 100, speed: 4.2, radius: 0.4,
    attack: { kind: 'bounce', cost: 21, cooldown: 1.05, range: 11, speed: 22, damage: 32, count: 1, spread: 0, radius: 0.17, bounces: 1 },
    full: { kind: 'mirror', duration: 7, reach: 1.7, radius: 1.05 }
  },
  pinna: {
    id: 'pinna', role: 'disruptor', hp: 118, speed: 4.1, radius: 0.42,
    attack: { kind: 'bubble', cost: 15, cooldown: 0.66, range: 7, speed: 9, damage: 20, count: 1, spread: 0, radius: 0.36, slow: 1.6 },
    full: { kind: 'tide', range: 7.5, radius: 3, duration: 6, dps: 9 }
  }
};
export const HERO_IDS = Object.keys(HEROES);
export const SLOW = 0.6;   // velocità di chi è rallentato

/* Ogni squadra ha un automa per linea: davanti, in mezzo, a distanza. */
export const LINES = [['ottavia', 'ghisa'], ['soffiotto', 'pinna'], ['silfo', 'cardano']];

/* Abilità dei bot. `aim` errore in radianti, `lead` anticipo del bersaglio,
   `think` pausa fra due decisioni, `react` ritardo prima di sparare. */
export const LEVELS = {
  apprentice: { id: 'apprentice', aim: 0.3, lead: 0.1, think: 0.75, react: 0.7, fire: 0.5, full: 0.25, damage: 0.75 },
  veteran: { id: 'veteran', aim: 0.13, lead: 0.6, think: 0.42, react: 0.32, fire: 0.8, full: 0.6, damage: 0.95 },
  legend: { id: 'legend', aim: 0.045, lead: 0.95, think: 0.22, react: 0.12, fire: 1, full: 1, damage: 1.08 }
};
export const LEVEL_IDS = Object.keys(LEVELS);
