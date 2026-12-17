import type { ItemDef } from '../game/types';

export const ITEMS: ItemDef[] = [
  { id: 'mushroom', name: 'EMBER BUN', description: 'Warm forge bun. Restores 30 HP to one mouse.', kind: 'heal', value: 30 },
  { id: 'pepper', name: 'SPARK ROOT', description: 'Fizzy storm root. Boosts power for the rest of the battle.', kind: 'boost', value: 4 },
  { id: 'oneup', name: 'SECOND WIND', description: 'A re-wound spring. Revives a fainted mouse with half HP.', kind: 'revive', value: 50 }
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<string, ItemDef>;
