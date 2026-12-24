/** Colombe's tools. Times in seconds. The charge of the cannetta climbs through the three voices and starts over. */
export const NOTE_FROM = 0.28, NOTE_LEN = 0.52;       // voice = floor((held - NOTE_FROM) / NOTE_LEN) % 3
export const TUNED = 2.6, UNTUNED = 0.55, RAW = 0.5;  // multipliers on part damage: right voice, wrong voice, snap shot

export const ESSENCES = {
  gelo: { push: -1.3, frost: 0.065, color: 0x9fdcff },
  olio: { push: 0, oil: 1.1, color: 0x5b4a2a },
  brace: { push: 1.15, color: 0xff8a3a },
  scintilla: { push: 0.3, spark: 0.11, color: 0xe6d6ff },
};

export const TOOLS = {
  cannetta: { ammo: 'spilli', speed: 68, dmg: 15, cost: 1, recoil: 0.32 },
  mantice: { ammo: 'essenze', range: 8, half: 0.3, rate: 0.12, cost: 1 },
  argano: { ammo: 'fili', speed: 46, range: 28, cost: 1, len: 18 },
  carillon: { ammo: 'carillon', speed: 15, time: 9, noise: 17 },
};

export const MELEE = { dmg: 13, reach: 2, arc: 1.1, wind: 0.2, rec: 0.32, heavy: { dmg: 30, wind: 0.5, rec: 0.55, reach: 2.4 } };
