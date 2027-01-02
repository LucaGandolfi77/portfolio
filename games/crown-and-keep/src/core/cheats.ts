/** Cheats, for one's own amusement: they help the player's side only, and mark the match for good. */

/** Switches that stay on until turned off. */
export const CHEATS = ['build', 'train', 'guard', 'power', 'reveal'] as const;
export type CheatId = (typeof CHEATS)[number];

/** Things done once at every press. */
export const DEEDS = ['riches', 'age', 'win'] as const;
export type DeedId = (typeof DEEDS)[number];

export const parseCheats = (value: unknown): CheatId[] => (Array.isArray(value) ? CHEATS.filter((id) => value.includes(id)) : []);
