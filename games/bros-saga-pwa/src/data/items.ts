import type { ItemDef } from '../game/types';

export const ITEMS: ItemDef[] = [
  { id: 'bun', name: 'EMBER BUN', description: 'Warm forge bun. Restores 30 HP to one mouse.', kind: 'heal', value: 30 },
  { id: 'root', name: 'SPARK ROOT', description: 'Fizzy storm root. Boosts power for the rest of the battle.', kind: 'boost', value: 4 },
  { id: 'rewind', name: 'SECOND WIND', description: 'A re-wound spring. Revives a fainted mouse with half HP.', kind: 'revive', value: 50 },
  { id: 'winding', name: 'WINDING KEY', description: 'A brass wind-up key. Restores 3 LINK in battle.', kind: 'bp', value: 3 }
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<string, ItemDef>;

/** Stock sold at the Cobble Town cog shop. */
export const SHOP_ITEMS: { id: string; price: number }[] = [
  { id: 'bun', price: 8 },
  { id: 'root', price: 10 },
  { id: 'rewind', price: 18 },
  { id: 'winding', price: 12 }
];

export const SHOP_PRICE: Record<string, number> = Object.fromEntries(SHOP_ITEMS.map((s) => [s.id, s.price]));
