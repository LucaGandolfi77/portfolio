/** Weapons, spells, upgrades, difficulty: every number the player can feel. */
export const PRESSURE = { rest: 25, red: 75, max: 100, rise: 7, fall: 20, hold: 0.8, min: 18, jam: 2.0, jamHurt: 5, redBonus: 0.35, redHeat: 0.5 };

/** dmg per projectile, rate per second, heat per shot, speed m/s, range m, spread rad */
export const WEAPONS = {
  olga:      { dmg: 17,  rate: 3.4,  heat: 5.6, speed: 30, range: 17, spread: 0.02, n: 1, r: 0.16, kick: 0.5 },
  samovar:   { dmg: 7.4, rate: 1.3,  heat: 14,  speed: 24, range: 8,  spread: 0.46, n: 8, r: 0.18, kick: 1.4, push: 2.2 },
  balalaika: { dmg: 6.1, rate: 10,   heat: 2.4, speed: 32, range: 14, spread: 0.11, n: 1, r: 0.13, kick: 0.25 },
  obelisco:  { dmg: 60,  rate: 0.9,  heat: 18,  speed: 58, range: 24, spread: 0,    n: 1, r: 0.22, kick: 2.0, pierce: 4 },
  uova:      { dmg: 46,  rate: 1.1,  heat: 15,  speed: 13, range: 12, spread: 0.02, n: 1, r: 0.2,  kick: 1.0, blast: 2.3 },
};
/** Every spell leaves a blessing (`bless`) on the shots that follow. */
export const SPELLS = {
  brace:   { dmg: 66, reach: 5.6, cone: 0.62, bless: 'burn' },
  sguardo: { dmg: 16, reach: 11, time: 4.2, bless: 'doubt' },
  gelo:    { dmg: 44, reach: 4.7, time: 2.1, bless: 'chill' },
  fulmine: { dmg: 52, reach: 11, jumps: 5, hop: 5.2, bless: 'arc' },
  cuore:   { heal: 30, reach: 0, bless: 'leech' },
  catena:  { dmg: 34, reach: 9, radius: 5.4, time: 1.5, bless: 'pierce' },
};
export const BLESS = { base: 3.4, perPower: 3.2, dmg: 1.32, heat: 0.8 };

/** level 0..3 for arms and spells; the third step adds something of its own */
export const UP_COST = [40, 80, 140];
export const UP_DMG = 0.14;
export const BODY = {
  salute:  { cost: [50, 90, 140], per: 15 },   // +15 life
  caldaia: { cost: [60, 110], per: 5 },        // the red zone starts earlier
  passo:   { cost: [70, 130], per: 0.15 },     // the dodge comes back sooner
};

/** tell: length of warnings; hurt: weight of blows; heal: what healing gives back; pace: pauses between attacks; grow: extra weight per place */
export const DIFF = {
  facile:   { tell: 1.35, hurt: 0.55, hp: 0.85, speed: 0.92, refusals: 3, tokens: 2, heal: 1.1, pace: 1.15, grow: 0.06 },
  normale:  { tell: 0.95, hurt: 1.2,  hp: 1.0,  speed: 1.0,  refusals: 2, tokens: 3, heal: 0.7, pace: 0.85, grow: 0.12 },
  difficile:{ tell: 0.82, hurt: 1.6, hp: 1.12, speed: 1.08, refusals: 1, tokens: 4, heal: 0.6, pace: 0.7, grow: 0.12 },
  comitato: { tell: 0.72, hurt: 2.0,  hp: 1.2,  speed: 1.14, refusals: 0, tokens: 5, heal: 0.45, pace: 0.55, grow: 0.12 },
};
/** when each thing joins the kit: index of the place whose end grants it (-1 = from the start) */
export const UNLOCK = { olga: -1, samovar: -1, balalaika: 0, obelisco: 1, uova: 2, brace: -1, sguardo: -1, cuore: -1, gelo: 0, fulmine: 1, catena: 2 };
