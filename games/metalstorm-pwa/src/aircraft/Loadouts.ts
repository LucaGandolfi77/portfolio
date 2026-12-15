import { LoadoutId } from '../types/game';

export interface LoadoutSpec {
  id: LoadoutId;
  name: string;
  short: string;
  desc: string;
}

export const LOADOUT_LIST: LoadoutSpec[] = [
  {
    id: 'balanced',
    name: 'BALANCED',
    short: 'BAL',
    desc: 'Standard missiles, airframe and cannon.'
  },
  {
    id: 'interceptor',
    name: 'INTERCEPTOR',
    short: 'INT',
    desc: '+2 missiles and +20% missile range, slightly reduced agility.'
  },
  {
    id: 'strike',
    name: 'STRIKE',
    short: 'STK',
    desc: '+25% armor, +1 flare, slightly reduced agility.'
  },
  {
    id: 'gunner',
    name: 'GUNNER',
    short: 'GUN',
    desc: '+40% cannon damage and faster cooling, -2 missiles.'
  }
];

export function getLoadoutSpec(id: LoadoutId): LoadoutSpec {
  return LOADOUT_LIST.find((loadout) => loadout.id === id) ?? LOADOUT_LIST[0];
}
