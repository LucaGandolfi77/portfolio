/** The part of town that can be ridden, and the few things written by hand on top of the map. Metres: x east, z south. */
export const REGION = {
  x0: -1600, x1: 640, z0: -640, z1: 520,
  duomoSquare: [-302, -24, -295, -30, -288, -12, -291, 16, -276, 17.5, -278, 22, -283, 23, -320, 16.5, -321, 14, -309, -10],
};
export const SURF = { lot: 0, setts: 1, cobble: 2, asphalt: 3, slab: 4, gravel: 5, wood: 6, field: 7, water: 8, walk: 9, grass: 10 };
/** Vibration of each surface (0 smooth, 1 rough), grip and how much it slows the bike. */
export const FEEL = [
  { r: 0.3, drag: 1.2 }, { r: 0.42, drag: 1.05 }, { r: 0.75, drag: 1.3 }, { r: 0.06, drag: 1 }, { r: 0.05, drag: 1 }, { r: 0.35, drag: 1.35 },
  { r: 0.3, drag: 1.05 }, { r: 0.8, drag: 2.6 }, { r: 0, drag: 4 }, { r: 0.08, drag: 1 }, { r: 0.45, drag: 1.8 },
];
/** Roughly the town inside the old walls: paved with stone, no kerbs. Drawn by hand on the map. */
export const ZONE_CENTRE = [-352, -8, -334, -52, -322, -84, -262, -118, -205, -128, -120, -118, -60, -116, -10, -104, 60, -100, 105, -62, 160, -20, 250, 18, 330, 62, 420, 104, 452, 150, 430, 196, 330, 172, 190, 180, 100, 176, 0, 166, -60, 168, -120, 190, -160, 232, -225, 228, -282, 200, -318, 160, -340, 96, -350, 40];
/** Blocks whose height is only a default (7.5 m) in the source: estimated from the neighbours. */
export const HEIGHT_GUESS = { 1507694002: 11, 2428446: 11, 2428456: 9, 2428451: 11, 2428464: 11, 2428450: 14, 2428452: 11, 2428453: 13, 2428463: 14 };
/** Streets that really pass under a building. */
export const PASSAGES = ['652879045', '652879044', '652879047'];
/** Sunken ground: the remains of the Roman bridge in front of the gate, crossed by the footbridge. Depth estimated. */
export const DIGS = [{
  poly: [-321, -56, -311, -53.6, -303.4, -56.2, -297, -70, -314.5, -76], depth: 2.1,
  bridges: [{ p: [-306.4, -51.5, -315.7, -69.1, -318.6, -79.5], w: 2.6 }],
}];
export const RIVER = { depth: 3.4, bank: 9 };   // estimated: no terrain model in the data
export const PORTA = { p: [-307.9, -43.4, -300.3, -46.2, -302.5, -52.3, -310.2, -49.5], gap: 3.9 };
