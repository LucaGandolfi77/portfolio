// All tunable content lives here: the simulation reads it, never hard-codes it.

export const TICK = 1 / 30;

export const RULES = {
  islandR: 9.5,          // pylons can be placed inside this radius
  spawnR: 13,            // enemies appear on this ring
  beaconR: 1.1,          // reaching this radius hits the beacon
  calmR: 2.6,            // the beacon's light grounds lightning: no pylons or wires inside
  linkRange: 5.6,
  linkWidth: 0.42,
  linkDps: 9,
  cageAmp: 1.5,          // damage multiplier for enemies inside a cage
  cageSlow: 0.5,
  cageDps: 3,
  cageCharge: 0.35,      // charge per second per cage that holds at least one enemy
  idleCageCharge: 0.08,  // trickle per second per empty cage
  maxCharge: 10,
  strikeCost: 3,
  strikeR: 1.5,
  strikeDmg: 30,
  strikeDelay: 0.35,
  overchargeCost: 2,
  overchargeTime: 4,
  pylonSpeed: 16,
  pylonCooldown: 2.2,
  thunderR: 1.7,
  thunderDmg: 14,
  pylonMinGap: 0.9,
  prepTime: 4,
  startCharge: 3,
};

// Enemy archetypes. `tags` drive behaviour in sim.js.
export const ENEMIES = {
  veil:     { hp: 14, speed: 1.25, dmg: 1, charge: 0.6, r: 0.35, tags: [] },
  insulated:{ hp: 34, speed: 0.95, dmg: 2, charge: 1.2, r: 0.45, tags: ['insulated'] },
  leaper:   { hp: 18, speed: 1.05, dmg: 1, charge: 0.9, r: 0.35, tags: ['leaper'], hopEvery: 2.4, hopTime: 0.65, hopDist: 2.6 },
  leech:    { hp: 22, speed: 1.5, dmg: 1, charge: 1.0, r: 0.35, tags: ['leech'], drinkTime: 7 },
  gemmule:  { hp: 20, speed: 1.1, dmg: 1, charge: 0.8, r: 0.4, tags: ['splits'], splitInto: 'spore', splitCount: 2 },
  spore:    { hp: 7, speed: 1.6, dmg: 1, charge: 0.3, r: 0.25, tags: [] },
  mist:     { hp: 26, speed: 0.7, dmg: 2, charge: 1.4, r: 0.5, tags: ['mist', 'insulated'], mistR: 1.7 },
  // Bosses
  bell:     { hp: 300, speed: 0.42, dmg: 8, siege: 2, charge: 6, r: 1.2, tags: ['boss', 'armored'], armor: 0.25, pulseEvery: 7.5, pulseR: 3.6, pulseTime: 3 },
  serpent:  { hp: 80, speed: 1.15, dmg: 2, charge: 0.8, r: 0.5, tags: ['boss', 'segment'], segments: 9, gap: 0.75 },
  silencer: { hp: 480, speed: 0.3, dmg: 12, siege: 2.5, charge: 10, r: 1.3, tags: ['boss', 'armored', 'thief'], armor: 0.4, phases: [0.66, 0.33] },
};

// Glyphs: drafted between waves; they last until the end of the night.
export const GLYPHS = {
  chain:      { tier: 0 },  // link hits jump to one nearby enemy at 50%
  prism:      { tier: 0 },  // cages fire bolts at an enemy inside
  rumble:     { tier: 0 },  // thunder x2 damage, +40% radius
  quickstep:  { tier: 0 },  // pylon cooldown -60%, faster flight
  capacitor:  { tier: 0 },  // strike costs 1 less, radius +30%
  ember:      { tier: 0 },  // kills give +0.5 charge
  longwire:   { tier: 1 },  // link range +22%
  lantern:    { tier: 1 },  // beacon shoots nearest enemy
  anchor:     { tier: 1 },  // no leech attach, immune to bell pulse
  grounding:  { tier: 2 },  // links hurt insulated at 50%
  magnet:     { tier: 2 },  // links pull nearby enemies onto them
  overload:   { tier: 2 },  // overcharge lasts 2x and thunders on start
  spare:      { tier: 2 },  // +1 pylon for the night
};

export const DIFFICULTIES = {
  breeze:    { hp: 0.7, speed: 0.9, count: 0.8, beacon: 30, sparks: 0.8 },
  wind:      { hp: 1.0, speed: 1.0, count: 1.0, beacon: 20, sparks: 1.0 },
  tempest:   { hp: 1.3, speed: 1.08, count: 1.2, beacon: 18, sparks: 1.3 },
  maelstrom: { hp: 1.65, speed: 1.16, count: 1.4, beacon: 14, sparks: 1.7 },
};

// g(type, count, gateDeg, interval, delay)
const g = (type, count, gate, interval = 0.9, delay = 0) => ({ type, count, gate, interval, delay });

export const ISLANDS = [
  { id: 'reef',   rocks: [[5.5, 4.5], [-6, -3.5]], tint: 0 },
  { id: 'bells',  rocks: [[0, 6.2], [5.8, -3], [-5.8, -3]], tint: 1 },
  { id: 'shoal',  rocks: [[3, 3], [-3.5, 3.5], [0, -6.5], [6.6, -1]], tint: 2 },
  { id: 'last',   rocks: [[4, -4], [-4, 4], [6.5, 3], [-6.5, -3]], tint: 3 },
];

// Twelve nights. Each wave is a list of groups; gates are angles in degrees.
export const NIGHTS = [
  { island: 0, tutorial: true, waves: [
    [g('veil', 4, 90, 1.4)],
    [g('veil', 6, 90, 1.1)],
    [g('veil', 5, 60, 1.0), g('veil', 4, 120, 1.0, 3)],
  ] },
  { island: 0, waves: [
    [g('veil', 7, 0, 0.9)],
    [g('veil', 6, 180, 0.8), g('veil', 4, 210, 0.9, 4)],
    [g('veil', 8, 90, 0.7), g('veil', 8, 270, 0.7, 7)],
  ] },
  { island: 0, waves: [
    [g('insulated', 2, 45, 2.5), g('veil', 6, 45, 0.8, 1)],
    [g('veil', 8, 200, 0.7), g('insulated', 3, 200, 2.2, 3)],
    [g('insulated', 4, 315, 1.8), g('veil', 10, 135, 0.6, 2)],
  ] },
  { island: 1, waves: [
    [g('leaper', 5, 270, 1.4)],
    [g('veil', 8, 30, 0.6), g('leaper', 5, 150, 1.2, 3)],
    [g('leaper', 8, 90, 1.0), g('insulated', 3, 90, 2.2, 4)],
    [g('veil', 10, 0, 0.5), g('leaper', 6, 180, 1.0, 2), g('insulated', 3, 270, 2.5, 6)],
  ] },
  { island: 1, waves: [
    [g('leech', 3, 120, 2.2), g('veil', 6, 120, 0.8, 1)],
    [g('leech', 5, 300, 1.6), g('leaper', 4, 60, 1.4, 3)],
    [g('veil', 12, 200, 0.5), g('leech', 5, 20, 1.5, 4), g('insulated', 3, 200, 2, 6)],
  ] },
  { island: 1, boss: 'bell', waves: [
    [g('veil', 10, 90, 0.6), g('leech', 3, 270, 2, 3)],
    [g('bell', 1, 90, 1), g('veil', 8, 270, 1.4, 8), g('leaper', 4, 0, 2.2, 20)],
  ] },
  { island: 2, waves: [
    [g('gemmule', 4, 180, 1.8)],
    [g('gemmule', 6, 60, 1.4), g('veil', 8, 300, 0.7, 4)],
    [g('gemmule', 8, 240, 1.0), g('leech', 4, 60, 1.8, 5), g('insulated', 3, 240, 2.4, 3)],
  ] },
  { island: 2, waves: [
    [g('mist', 2, 0, 3), g('veil', 8, 0, 0.6, 2)],
    [g('mist', 3, 135, 2.5), g('gemmule', 5, 225, 1.3, 2)],
    [g('mist', 3, 270, 2.2), g('leaper', 8, 90, 1.0, 3), g('veil', 10, 270, 0.5, 5)],
  ] },
  { island: 2, boss: 'serpent', waves: [
    [g('gemmule', 6, 30, 1.2), g('mist', 2, 210, 3, 2)],
    [g('serpent', 1, 0, 1), g('veil', 10, 180, 0.8, 8), g('leech', 4, 90, 2, 14)],
  ] },
  { island: 3, waves: [
    [g('veil', 12, 0, 0.45), g('insulated', 4, 120, 1.8, 2), g('leaper', 6, 240, 1.1, 4)],
    [g('leech', 6, 60, 1.4), g('mist', 3, 180, 2.4, 2), g('gemmule', 6, 300, 1.2, 4)],
    [g('insulated', 6, 90, 1.4), g('leaper', 8, 270, 0.9, 2), g('veil', 14, 0, 0.4, 5), g('mist', 2, 180, 3, 8)],
  ] },
  { island: 3, waves: [
    [g('gemmule', 8, 45, 1.0), g('leech', 5, 225, 1.4, 3)],
    [g('mist', 4, 315, 2), g('insulated', 6, 135, 1.5, 2), g('veil', 16, 315, 0.35, 4)],
    [g('leaper', 10, 0, 0.8), g('leech', 6, 120, 1.2, 2), g('gemmule', 8, 240, 1.0, 4), g('insulated', 4, 0, 2, 8)],
  ] },
  { island: 3, boss: 'silencer', finale: true, waves: [
    [g('veil', 14, 90, 0.5), g('mist', 3, 270, 2.5, 3), g('leech', 4, 0, 2, 6)],
    [g('silencer', 1, 270, 1), g('veil', 8, 90, 1.4, 10), g('leaper', 4, 0, 2, 20), g('insulated', 3, 180, 3, 28)],
  ] },
];

// Sparks shop: permanent upgrades between nights.
export const SHOP = [
  { id: 'pylon4', cost: 6, needs: null },
  { id: 'heart1', cost: 4, needs: null },
  { id: 'charge1', cost: 5, needs: null },
  { id: 'reroll', cost: 5, needs: null },
  { id: 'pylon5', cost: 14, needs: 'pylon4' },
  { id: 'heart2', cost: 9, needs: 'heart1' },
  { id: 'charge2', cost: 10, needs: 'charge1' },
  { id: 'pylon6', cost: 24, needs: 'pylon5' },
];

export function pylonCount(perks) {
  return 3 + (perks.includes('pylon4') ? 1 : 0) + (perks.includes('pylon5') ? 1 : 0) + (perks.includes('pylon6') ? 1 : 0);
}
