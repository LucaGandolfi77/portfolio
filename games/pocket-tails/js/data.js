/* Pocket Tails: static game data (breeds, items, tricks, prices). Pure and shared by the simulation, the UI and the Blender pipeline docs.
   Everything here is original: names, coats, items and tricks are our own. */

/* A breed is a recipe, not a model: the same dog (or cat) rig is bent with morph targets and tinted by a coat pattern.
   morph keys: snout (0 short .. 1 long), drop (0 perky ears .. 1 floppy ears), chonk (-1 slim .. 1 round), fluff (0..1), tall (-1 short legs .. 1 long), curl (tail curl)
   pattern: 0 plain, 1 tabby stripes, 2 patches, 3 points (dark extremities), 4 spots, 5 tuxedo, 6 saddle/mask, 7 brindle freckles */
export const BREEDS = {
  dog: [
    { id: 'honeycrumb', size: 1.0, pattern: 0, coat: { base: '#e9b36a', patch: '#d79445', cream: '#fff0cf' }, morph: { snout: 0.55, drop: 1, chonk: 0.1, fluff: 0.35, tall: 0.1, curl: 0.3 }, pitch: 1.0 },
    { id: 'cloudpuff', size: 0.85, pattern: 0, coat: { base: '#fffaf2', patch: '#f0e3d0', cream: '#ffffff' }, morph: { snout: 0.3, drop: 1, chonk: 0.2, fluff: 1, tall: 0.0, curl: 0.8 }, pitch: 1.25 },
    { id: 'domino', size: 0.95, pattern: 4, coat: { base: '#fdf6ec', patch: '#3a3338', cream: '#ffffff' }, morph: { snout: 0.5, drop: 0.5, chonk: 0.0, fluff: 0.1, tall: 0.15, curl: 0.2 }, pitch: 1.05 },
    { id: 'bramble', size: 0.78, pattern: 6, coat: { base: '#b79c80', patch: '#6d5a4b', cream: '#efe0c8' }, morph: { snout: 0.8, drop: 0, chonk: -0.15, fluff: 0.55, tall: 0.1, curl: 0.5 }, pitch: 1.35 },
    { id: 'mochi', size: 0.95, pattern: 0, coat: { base: '#f3dcc0', patch: '#d8b690', cream: '#fff6e8' }, morph: { snout: 0.0, drop: 0, chonk: 0.9, fluff: 0.0, tall: -0.45, curl: 0.9 }, pitch: 0.8 },
    { id: 'waffle', size: 0.9, pattern: 5, coat: { base: '#f0a35e', patch: '#f0a35e', cream: '#fff4e0' }, morph: { snout: 0.6, drop: 0, chonk: 0.35, fluff: 0.25, tall: -0.9, curl: 0.0 }, pitch: 1.15 },
    { id: 'storm', size: 1.12, pattern: 6, coat: { base: '#9aa3b2', patch: '#555d6b', cream: '#f4f6fa' }, morph: { snout: 0.6, drop: 0, chonk: -0.1, fluff: 0.7, tall: 0.5, curl: 1.0 }, pitch: 0.9 },
    { id: 'cocoa', size: 1.05, pattern: 0, coat: { base: '#8a5a3c', patch: '#6c432b', cream: '#c79a73' }, morph: { snout: 0.5, drop: 1, chonk: 0.3, fluff: 0.0, tall: 0.15, curl: 0.0 }, pitch: 0.85 },
  ],
  cat: [
    { id: 'marmalade', size: 1.0, pattern: 1, coat: { base: '#f2a65a', patch: '#d97d34', cream: '#ffe9c9' }, morph: { snout: 0.3, drop: 0, chonk: 0.2, fluff: 0.2, tall: 0, curl: 0 }, pitch: 1.0 },
    { id: 'tux', size: 1.0, pattern: 5, coat: { base: '#34303a', patch: '#34303a', cream: '#ffffff' }, morph: { snout: 0.3, drop: 0, chonk: 0.1, fluff: 0.1, tall: 0.1, curl: 0 }, pitch: 1.05 },
    { id: 'patches', size: 0.95, pattern: 2, coat: { base: '#fff7ee', patch: '#e9923f', cream: '#3b343c' }, morph: { snout: 0.3, drop: 0, chonk: 0.2, fluff: 0.2, tall: 0, curl: 0 }, pitch: 1.1 },
    { id: 'mist', size: 1.0, pattern: 0, coat: { base: '#a9b4c4', patch: '#8794a8', cream: '#dde3ec' }, morph: { snout: 0.15, drop: 0, chonk: 0.4, fluff: 0.15, tall: -0.1, curl: 0 }, pitch: 0.95 },
    { id: 'sesame', size: 1.0, pattern: 3, coat: { base: '#f3e4cf', patch: '#6f4e3b', cream: '#fff8ec' }, morph: { snout: 0.5, drop: 0, chonk: -0.5, fluff: 0.0, tall: 0.5, curl: 0 }, pitch: 1.2 },
    { id: 'snowdrop', size: 0.95, pattern: 0, coat: { base: '#fffdf8', patch: '#f1e8dc', cream: '#ffffff' }, morph: { snout: 0.0, drop: 0, chonk: 0.5, fluff: 1, tall: -0.2, curl: 0 }, pitch: 1.1 },
    { id: 'midnight', size: 1.0, pattern: 0, coat: { base: '#2c2833', patch: '#241f2b', cream: '#4a4352' }, morph: { snout: 0.3, drop: 0, chonk: 0.0, fluff: 0.05, tall: 0.3, curl: 0 }, pitch: 0.9 },
    { id: 'clover', size: 1.02, pattern: 7, coat: { base: '#c9ccd2', patch: '#7b808c', cream: '#f2f3f6' }, morph: { snout: 0.25, drop: 0.7, chonk: 0.3, fluff: 0.6, tall: 0, curl: 0 }, pitch: 1.0 },
  ],
};
export const breedById = (species, id) => (BREEDS[species] || []).find((b) => b.id === id) || (BREEDS[species] || [])[0];

/* Swatches the player can paint the coat with at the shelter (and with the dye shop later). */
export const SWATCHES = ['#fffaf2', '#f3dcc0', '#e9b36a', '#f2a65a', '#c47d4a', '#8a5a3c', '#a9b4c4', '#6d7585', '#34303a', '#f4b6c8', '#bfe3c9', '#b9d3f5', '#d7c4f2'];

/* ---- Needs ------------------------------------------------------------------------------------------------------------------- */
export const NEEDS = ['hunger', 'thirst', 'clean', 'energy', 'fun'];
/* per hour decay while awake; gentle on purpose: a full pet takes about a day to need anything */
export const DECAY = { hunger: 4.2, thirst: 5.0, clean: 2.4, energy: 3.2, fun: 4.0 };
export const SLEEP_GAIN = 18;          // energy per hour while sleeping
export const WEIGHTS = { hunger: 0.24, thirst: 0.18, clean: 0.16, energy: 0.2, fun: 0.22 };

/* ---- Items ------------------------------------------------------------------------------------------------------------------- */
/* food: { hunger, fun, bond, price } ; the plain kibble and the water bowl are free and endless so nobody is ever stuck */
export const FOODS = {
  kibble: { icon: '🥣', price: 0, hunger: 38, fun: 0, bond: 0.5, free: true },
  biscuit: { icon: '🍪', price: 6, hunger: 24, fun: 8, bond: 1, pack: 4 },
  chicken: { icon: '🍗', price: 14, hunger: 55, fun: 12, bond: 1.5, pack: 3 },
  tuna: { icon: '🐟', price: 14, hunger: 50, fun: 14, bond: 1.5, pack: 3, cat: true },
  cake: { icon: '🧁', price: 30, hunger: 30, fun: 40, bond: 3, pack: 2 },
};
export const WATER = { amount: 45, bond: 0.2 };
export const TREAT = { icon: '🦴', price: 8, pack: 5 };           // clicker treats for training

/* toys: owned forever; kind says who loves it. fun is per play session */
export const TOYS = {
  ball: { icon: '🎾', price: 0, fun: 22, free: true, for: 'both' },
  bone: { icon: '🦴', price: 12, fun: 26, for: 'dog' },
  plush: { icon: '🧸', price: 18, fun: 30, for: 'both' },
  mouse: { icon: '🐭', price: 12, fun: 26, for: 'cat' },
  feather: { icon: '🪶', price: 20, fun: 34, for: 'cat' },
  frisbee: { icon: '🥏', price: 25, fun: 34, for: 'dog' },
  squeaky: { icon: '🐤', price: 16, fun: 28, for: 'both' },
};

/* Dress-up. slot: collar -> neck, hat -> head. id is the glTF node name in items.glb when it exists. */
export const WEAR = {
  collar_red: { slot: 'collar', icon: '🔴', color: '#ff7a8a', price: 0, free: true },
  collar_mint: { slot: 'collar', icon: '🟢', color: '#7fdcb4', price: 10 },
  collar_sky: { slot: 'collar', icon: '🔵', color: '#7fb8ff', price: 10 },
  collar_bell: { slot: 'collar', icon: '🔔', color: '#ffd166', price: 18 },
  collar_star: { slot: 'collar', icon: '⭐', color: '#c9a2ff', price: 24 },
  bandana: { slot: 'collar', icon: '🧣', color: '#ff9f6b', price: 20 },
  hat_party: { slot: 'hat', icon: '🥳', color: '#ff8fb4', price: 22 },
  hat_crown: { slot: 'hat', icon: '👑', color: '#ffd45c', price: 60 },
  hat_bow: { slot: 'hat', icon: '🎀', color: '#ff7aa8', price: 14 },
  hat_flower: { slot: 'hat', icon: '🌼', color: '#ffe066', price: 14 },
  hat_beret: { slot: 'hat', icon: '🎨', color: '#7a8cff', price: 28 },
  hat_glasses: { slot: 'face', icon: '🕶️', color: '#3b3440', price: 30 },
  face_heart: { slot: 'face', icon: '😍', color: '#ff6b8a', price: 28 },
  face_stache: { slot: 'face', icon: '🥸', color: '#5b4033', price: 16 },
  /* seasonal: on sale only in their season (and 15% off on market Sundays); once bought they are yours for good */
  hat_woolly: { slot: 'hat', icon: '🧶', color: '#ff8fa0', price: 18, season: 'winter' },
  collar_scarf: { slot: 'collar', icon: '🧣', color: '#7fb8ff', price: 18, season: 'winter' },
  collar_blossom: { slot: 'collar', icon: '🌸', color: '#ffb3c6', price: 18, season: 'spring' },
  hat_sunny: { slot: 'hat', icon: '👒', color: '#ffe08a', price: 18, season: 'summer' },
  collar_shell: { slot: 'collar', icon: '🐚', color: '#9fe3d6', price: 18, season: 'summer' },
  hat_pumpkin: { slot: 'hat', icon: '🎃', color: '#ff9a3c', price: 20, season: 'halloween' },
  hat_santa: { slot: 'hat', icon: '🎅', color: '#e8554f', price: 20, season: 'xmas' },
  hat_bunny: { slot: 'hat', icon: '🐰', color: '#fff0f4', price: 20, season: 'easter' },
  hat_leaf: { slot: 'hat', icon: '🍁', color: '#f0883e', price: 18, season: 'autumn' },
};

/* Home decoration. Every item belongs to a slot of the room; one item per slot. */
export const SLOTS = ['wall', 'floor', 'rug', 'bed', 'post', 'plant', 'lamp', 'art', 'shelf', 'box'];
export const DECOR = {
  wall_peach: { slot: 'wall', icon: '🍑', price: 0, free: true, color: '#ffd9c7' },
  wall_mint: { slot: 'wall', icon: '🍃', price: 30, color: '#cdeedd' },
  wall_sky: { slot: 'wall', icon: '☁️', price: 30, color: '#cfe4ff' },
  wall_lilac: { slot: 'wall', icon: '🪻', price: 30, color: '#e4d8fb' },
  wall_butter: { slot: 'wall', icon: '🧈', price: 30, color: '#fff0b8' },
  floor_oak: { slot: 'floor', icon: '🪵', price: 0, free: true, color: '#e8c9a0' },
  floor_pine: { slot: 'floor', icon: '🌲', price: 25, color: '#f1dfbd' },
  floor_slate: { slot: 'floor', icon: '🪨', price: 25, color: '#c9ced9' },
  floor_rose: { slot: 'floor', icon: '🌸', price: 25, color: '#f3cdd5' },
  rug_round: { slot: 'rug', icon: '🟠', price: 15, color: '#ff9db1' },
  rug_stripe: { slot: 'rug', icon: '🟦', price: 22, color: '#8cc4ff' },
  rug_leaf: { slot: 'rug', icon: '🟩', price: 22, color: '#8fd9a8' },
  bed_dog: { slot: 'bed', icon: '🛏️', price: 0, free: true, for: 'dog' },
  bed_cat: { slot: 'bed', icon: '🧺', price: 0, free: true, for: 'cat' },
  bed_cloud: { slot: 'bed', icon: '☁️', price: 40, for: 'both' },
  post_sisal: { slot: 'post', icon: '🪵', price: 26 },
  post_tree: { slot: 'post', icon: '🌳', price: 70 },
  plant_fern: { slot: 'plant', icon: '🌿', price: 12 },
  plant_cactus: { slot: 'plant', icon: '🌵', price: 14 },
  lamp_moon: { slot: 'lamp', icon: '🌙', price: 24 },
  art_paws: { slot: 'art', icon: '🖼️', price: 16 },
  art_fish: { slot: 'art', icon: '🐠', price: 16 },
  shelf_books: { slot: 'shelf', icon: '📚', price: 28 },
  box_cardboard: { slot: 'box', icon: '📦', price: 6, for: 'cat' },
  box_tunnel: { slot: 'box', icon: '🚇', price: 20, for: 'both' },
};

/* Everything buyable in one table, with the shop tab it appears in. */
export function catalog() {
  const out = [];
  for (const [id, f] of Object.entries(FOODS)) if (!f.free) out.push({ id, kind: 'food', tab: 'food', price: f.price, icon: f.icon, pack: f.pack });
  out.push({ id: 'treat', kind: 'treat', tab: 'food', price: TREAT.price, icon: TREAT.icon, pack: TREAT.pack });
  for (const [id, f] of Object.entries(TOYS)) if (!f.free) out.push({ id, kind: 'toy', tab: 'toys', price: f.price, icon: f.icon });
  for (const [id, f] of Object.entries(WEAR)) if (!f.free) out.push({ id, kind: 'wear', tab: 'wear', price: f.price, icon: f.icon, season: f.season || null });
  for (const [id, f] of Object.entries(DECOR)) if (!f.free) out.push({ id, kind: 'decor', tab: 'home', price: f.price, icon: f.icon });
  return out;
}
export const freeItems = () => ({
  toys: Object.keys(TOYS).filter((k) => TOYS[k].free),
  wear: Object.keys(WEAR).filter((k) => WEAR[k].free),
  decor: Object.keys(DECOR).filter((k) => DECOR[k].free),
});

/* ---- Tricks ------------------------------------------------------------------------------------------------------------------ */
/* gesture: what the player draws on the screen. bond: bond level needed to start teaching it. */
export const TRICKS = {
  dog: [
    { id: 'sit', gesture: 'up', bond: 1, icon: '⬆️', clip: 'sit' },
    { id: 'paw', gesture: 'right', bond: 1, icon: '🤝', clip: 'paw' },
    { id: 'spin', gesture: 'circle', bond: 2, icon: '🌀', clip: 'spin' },
    { id: 'roll', gesture: 'down', bond: 3, icon: '🔄', clip: 'roll' },
    { id: 'dead', gesture: 'zigzag', bond: 4, icon: '💀', clip: 'dead' },
  ],
  cat: [
    { id: 'sit', gesture: 'down', bond: 1, icon: '⬇️', clip: 'sit' },
    { id: 'highfive', gesture: 'right', bond: 1, icon: '🖐️', clip: 'highfive' },
    { id: 'jump', gesture: 'up', bond: 2, icon: '🦘', clip: 'jump' },
    { id: 'spin', gesture: 'circle', bond: 2, icon: '🌀', clip: 'spin' },
    { id: 'fetch', gesture: 'left', bond: 3, icon: '🧶', clip: 'fetch' },
  ],
};
export const tricksFor = (species) => TRICKS[species] || [];
export const trickByGesture = (species, g) => tricksFor(species).find((t) => t.gesture === g) || null;
/* xp needed for trick levels 1..5 */
export const TRICK_XP = [0, 3, 8, 16, 28, 45];
export const MAX_TRICK_LEVEL = 5;

/* ---- Bond -------------------------------------------------------------------------------------------------------------------- */
export const BOND_LEVELS = [0, 10, 30, 60, 100, 150, 215, 295, 390, 500];   // bond points to reach level 1..10
export const MAX_BOND_LEVEL = BOND_LEVELS.length;

/* ---- Mini-games ---------------------------------------------------------------------------------------------------------------- */
export const GAMES = {
  frisbee: { icon: '🥏', for: 'dog', energy: 10, bond: 3 },
  laser: { icon: '🔴', for: 'cat', energy: 8, bond: 3 },
  agility: { icon: '🏁', for: 'dog', energy: 12, bond: 3 },
  hide: { icon: '🙈', for: 'both', energy: 4, bond: 2 },
  walk: { icon: '🌳', for: 'both', energy: 10, bond: 3 },
  pond: { icon: '🎣', for: 'both', energy: 6, bond: 2 },
  concert: { icon: '🎵', for: 'both', energy: 4, bond: 3 },
  scent: { icon: '🗺️', for: 'both', energy: 8, bond: 2 },
};

/* ---- Names for friendly strangers met on walks ----------------------------------------------------------------------------------- */
export const FRIEND_NAMES = ['Pepper', 'Juniper', 'Nibbles', 'Maple', 'Sunny', 'Tofu', 'Olive', 'Pickle', 'Fig', 'Zuzu', 'Biscotti', 'Clementine'];

export const STARTING_COINS = 60;
export const MAX_PETS = 4;
