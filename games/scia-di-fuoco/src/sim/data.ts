export type ShipClassId = 'destroyer' | 'frigate';

export interface ShipClass {
  id: ShipClassId;
  model: string;
  name: string;
  length: number;
  beam: number;
  hp: number;
  maxSpeed: number;      // m/s at Full Ahead
  accel: number;         // m/s²
  turnRate: number;      // rad/s at full rudder and good speed
  rudderRate: number;    // how fast the rudder blade moves (1 = centre to hard over in 1 s)
  gunDamage: number;
  gunReload: number;     // s
  missileDamage: number;
  missileReload: number; // s
  salvo: number;
  flareReload: number;   // s
  ciwsChance: number;    // chance that one close-in burst kills an incoming missile
  turretZ: number;       // turret position along the hull (matches the Blender model)
  deckY: number;
}

export const SHIP_CLASSES: Record<ShipClassId, ShipClass> = {
  destroyer: {
    id: 'destroyer', model: 'destroyer_kaldra', name: 'Kaldra', length: 52, beam: 7.4,
    hp: 1900, maxSpeed: 17, accel: 2.3, turnRate: 0.30, rudderRate: 0.85,
    gunDamage: 70, gunReload: 1.7, missileDamage: 190, missileReload: 10, salvo: 2,
    flareReload: 16, ciwsChance: 0.4, turretZ: 16.4, deckY: 3.2,
  },
  frigate: {
    id: 'frigate', model: 'frigate_venturo', name: 'Venturo', length: 41, beam: 6,
    hp: 1400, maxSpeed: 21, accel: 3.2, turnRate: 0.42, rudderRate: 1.1,
    gunDamage: 52, gunReload: 1.25, missileDamage: 165, missileReload: 8.5, salvo: 2,
    flareReload: 12, ciwsChance: 0.3, turretZ: 12.9, deckY: 2.7,
  },
};

/** Engine order telegraph. Value = fraction of maximum speed. */
export const GEARS = [-0.35, 0, 0.25, 0.5, 1] as const;
export const GEAR_KEYS = ['astern', 'stop', 'quarter', 'half', 'full'] as const;
export const GEAR_STOP = 1;

export interface Island {
  x: number;
  z: number;
  r: number;     // coast radius, also the visual scale on x/z
  h: number;     // height, the visual scale on y
  model: string;
  turn: number;
}

export const ISLANDS: Island[] = [
  { x: 5, z: 10, r: 68, h: 52, model: 'island_a', turn: 0.4 },
  { x: -225, z: 80, r: 50, h: 40, model: 'island_b', turn: 2.1 },
  { x: 228, z: -90, r: 54, h: 36, model: 'island_c', turn: 4.0 },
  { x: 95, z: 225, r: 36, h: 38, model: 'island_d', turn: 1.2 },
];

export const ARENA_RADIUS = 620;
export const MATCH_SECONDS = 300;

export const GRAVITY = 18;
export const SHELL_SPEED = 135;
export const GUN_RANGE = 430;
export const GUN_MIN_RANGE = 45;

export const MISSILE_RANGE = 480;
export const MISSILE_SPEED = 82;
export const MISSILE_TURN = 2.3;
export const MISSILE_BOOST = 0.85;  // s of vertical climb
export const LOCK_CONE = 0.30;      // rad either side of the view direction
export const LOCK_TIME = 1.1;       // s

export const BOT_NAMES = ['Brannock', 'Ilvara', 'Quellan', 'Morvane', 'Sestante', 'Tarvos', 'Nerida', 'Ostrel'];
