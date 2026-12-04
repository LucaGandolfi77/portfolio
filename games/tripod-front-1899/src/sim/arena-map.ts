export const ARENA_WIDTH = 18;
export const ARENA_HEIGHT = 32;

export const RIVER_Y_MIN = 14.5;
export const RIVER_Y_MAX = 17.5;
export const RIVER_Y_CENTER = 16.0;

export const BRIDGE_LEFT_X = 4.5;
export const BRIDGE_RIGHT_X = 13.5;
export const BRIDGE_HALF_WIDTH = 1.45;
export const BRIDGE_MAX_HP = 900;
export const BRIDGE_REBUILD_SEC = 15;

export const RELAY_X = 9.0;
export const RELAY_Y = 16.0;
export const RELAY_RADIUS = 2.4;

export interface BuildingSlot {
  id: string;
  role: 'bastion_left' | 'bastion_right' | 'citadel';
  team: 'player' | 'enemy';
  x: number;
  y: number;
  hp: number;
  range: number;
  damage: number;
  attackInterval: number;
  radius: number;
}

export const INITIAL_BUILDINGS: BuildingSlot[] = [
  // Player (Bottom, y < 14.5)
  {
    id: 'p_bastion_l',
    role: 'bastion_left',
    team: 'player',
    x: 4.5,
    y: 6.5,
    hp: 1600,
    range: 6.2,
    damage: 65,
    attackInterval: 1.0,
    radius: 1.25,
  },
  {
    id: 'p_bastion_r',
    role: 'bastion_right',
    team: 'player',
    x: 13.5,
    y: 6.5,
    hp: 1600,
    range: 6.2,
    damage: 65,
    attackInterval: 1.0,
    radius: 1.25,
  },
  {
    id: 'p_citadel',
    role: 'citadel',
    team: 'player',
    x: 9.0,
    y: 2.8,
    hp: 2900,
    range: 7.2,
    damage: 92,
    attackInterval: 0.95,
    radius: 1.65,
  },
  // Enemy (Top, y > 17.5)
  {
    id: 'e_bastion_l',
    role: 'bastion_left',
    team: 'enemy',
    x: 4.5,
    y: 25.5,
    hp: 1600,
    range: 6.2,
    damage: 65,
    attackInterval: 1.0,
    radius: 1.25,
  },
  {
    id: 'e_bastion_r',
    role: 'bastion_right',
    team: 'enemy',
    x: 13.5,
    y: 25.5,
    hp: 1600,
    range: 6.2,
    damage: 65,
    attackInterval: 1.0,
    radius: 1.25,
  },
  {
    id: 'e_citadel',
    role: 'citadel',
    team: 'enemy',
    x: 9.0,
    y: 29.2,
    hp: 2900,
    range: 7.2,
    damage: 92,
    attackInterval: 0.95,
    radius: 1.65,
  },
];

export function isInRiver(y: number): boolean {
  return y >= RIVER_Y_MIN && y <= RIVER_Y_MAX;
}

export function clampArena(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(0.8, Math.min(ARENA_WIDTH - 0.8, x)),
    y: Math.max(0.8, Math.min(ARENA_HEIGHT - 0.8, y)),
  };
}
