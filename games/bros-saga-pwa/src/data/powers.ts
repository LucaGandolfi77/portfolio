import type { PowerDef } from '../game/types';

export const POWERS: PowerDef[] = [
  { id: 'double_jump', name: 'SPRING JUMP', description: 'Nib bounces again in mid-air to reach higher ledges.', unlockLevel: 1, bp: 0 },
  { id: 'ground_pound', name: 'ANVIL DROP', description: 'Slam down onto switches and enemies from above.', unlockLevel: 2, bp: 2, moveId: 'ultra_hammer' },
  { id: 'fire_dash', name: 'FORGE DASH', description: 'Nib dashes forward in a trail of forge sparks.', unlockLevel: 3, bp: 3, moveId: 'firestorm' },
  { id: 'thunder_dash', name: 'VOLT DASH', description: 'Tock dashes with a crackling arc of static.', unlockLevel: 3, bp: 3, moveId: 'thunderbolt' },
  { id: 'bro_shield', name: 'LINK GUARD', description: 'Both mice brace together and counter the next attack.', unlockLevel: 4, bp: 4, moveId: 'bro_shield' },
  { id: 'hover_spin', name: 'COIL GLIDE', description: 'Tock spins his coil tail to glide across gaps, and unlocks Nib\'s Spring Storm technique.', unlockLevel: 5, bp: 3, moveId: 'spin_jump' }
];

export const POWER_BY_ID = Object.fromEntries(POWERS.map((p) => [p.id, p])) as Record<string, PowerDef>;

export function powersForLevel(level: number): string[] {
  return POWERS.filter((p) => level >= p.unlockLevel).map((p) => p.id);
}
