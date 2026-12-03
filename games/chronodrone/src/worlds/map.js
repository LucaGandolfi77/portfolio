/* The Chrono Map: the fifteen worlds of the plan. Only the hub is built; the rest are announced. */
export const WORLDS = [
  ['hangar', 'Hangar 2089', 'Hangar 2089', 0], ['giza', 'Giza Dawn', 'Alba a Giza', 3],
  ['colosseum', 'Colosseum Games', 'Giochi al Colosseo', 6], ['fjord', 'Fjord of the Ravens', 'Fiordo dei corvi', 9],
  ['kyoto', 'Kyoto Lanterns', 'Lanterne di Kyoto', 12], ['workshop', 'Workshop of Wonders', 'Bottega delle meraviglie', 15],
  ['steam', 'Iron & Steam', 'Ferro e vapore', 18], ['jade', 'Jungle of Jade', 'Giungla di giada', 21],
  ['neon', 'Neon Rain', 'Pioggia al neon', 24], ['shard', 'Shard Archipelago', 'Arcipelago dei frammenti', 27],
  ['abyss', 'Abyssal Bloom', 'Fioritura abissale', 30], ['selene', 'Selene Base', 'Base Selene', 33],
  ['paper', 'Paper World', 'Mondo di carta', 36], ['dino', 'Dino Valley', 'Valle dei dinosauri', 39],
  ['fracture', 'The Fracture', 'La frattura', 45]
].map(([id, en, it, shards]) => ({ id, name: { en, it }, shards, built: ['hangar', 'giza', 'colosseum', 'fjord', 'kyoto'].includes(id) }));
