/* Three rechargeable abilities per captain (the Ultimate stays separate). Each costs
   mana, has a cooldown and its own Blender model, named after its id.
   `type` picks the behaviour in sim/abilities.js:
     proj    flies towards the target        nova/strike  lands on an area (after `delay`)
     field   stays on the ground (or on you) dash         moves the captain
     buff    changes the captain for a while
   `spin` turns the model (radians per second); `fit` is its size next to the hit radius. */

export const UNLOCK = [1, 3, 6];

export const MANA = {
  marla: { max: 100, regen: 6 }, kenji: { max: 100, regen: 7 }, pip: { max: 130, regen: 8 }, bruno: { max: 110, regen: 6.5 },
  ines: { max: 110, regen: 7 }, otto: { max: 130, regen: 8 }, rhea: { max: 120, regen: 7 }, sable: { max: 140, regen: 8 },
};

export const ABILITIES = {
  marla: [
    { id: 'anchorhook', icon: '🪝', type: 'proj', mana: 30, cd: 7, damage: 45, speed: 16, range: 8, radius: 0.9, pull: true, stun: 0.6 },
    { id: 'ironwake', icon: '🌊', type: 'dash', mana: 35, cd: 9, damage: 50, speed: 18, time: 0.35, radius: 1.6, knock: 10 },
    { id: 'roar', icon: '📣', type: 'buff', mana: 50, cd: 18, time: 6, shield: 60, might: 0.3, nova: { radius: 4, damage: 20, knock: 9, stun: 0.5 } },
  ],
  kenji: [
    { id: 'riptide', icon: '🌙', type: 'proj', mana: 25, cd: 5, damage: 55, speed: 14, range: 10, radius: 1.7, knock: 3 },
    { id: 'flashstep', icon: '💨', type: 'dash', mana: 30, cd: 7, damage: 90, speed: 30, time: 0.22, radius: 1.4 },
    { id: 'bladestorm', icon: '🌀', type: 'field', mana: 55, cd: 16, at: 'self', follow: true, time: 4, radius: 2.8, damage: 22, tick: 0.25, spin: 11 },
  ],
  pip: [
    { id: 'thunderbuoy', icon: '⚡', type: 'strike', mana: 35, cd: 6, damage: 85, radius: 2.4, delay: 0.45, stun: 1, count: 1 },
    { id: 'tailwind', icon: '🍃', type: 'buff', mana: 30, cd: 12, time: 4, speed: 0.55, haste: 0.4, nova: { radius: 3.5, damage: 15, knock: 13 }, spin: 7 },
    { id: 'cyclone', icon: '🌪️', type: 'field', mana: 60, cd: 18, at: 'crowd', time: 4.5, radius: 3.2, damage: 18, tick: 0.3, pull: 5, spin: 9 },
  ],
  bruno: [
    { id: 'skillet', icon: '🍳', type: 'strike', mana: 30, cd: 7, damage: 100, radius: 2.5, delay: 0.5, stun: 1.2, knock: 5, count: 1 },
    { id: 'cauldron', icon: '🍲', type: 'buff', mana: 55, cd: 20, time: 5, heal: 0.3, shield: 35 },
    { id: 'pepper', icon: '🌶️', type: 'field', mana: 40, cd: 12, at: 'crowd', time: 5, radius: 3, damage: 16, tick: 0.35, slow: 0.55, spin: 1.2 },
  ],
  ines: [
    { id: 'greatharpoon', icon: '🔱', type: 'proj', mana: 30, cd: 6, damage: 130, speed: 26, range: 14, radius: 0.8, knock: 5 },
    { id: 'netflip', icon: '🕸️', type: 'dash', mana: 35, cd: 10, damage: 10, speed: 19, time: 0.28, radius: 1, back: true, leave: { time: 3.5, radius: 2.6, damage: 8, tick: 0.4, slow: 0.8 } },
    { id: 'arrowrain', icon: '🏹', type: 'strike', mana: 60, cd: 17, damage: 55, radius: 1.8, delay: 0.5, count: 9, spread: 3.5, every: 0.14 },
  ],
  otto: [
    { id: 'tentacles', icon: '🐙', type: 'strike', mana: 35, cd: 8, damage: 50, radius: 2.8, delay: 0.35, stun: 2, count: 1 },
    { id: 'surgery', icon: '➕', type: 'field', mana: 50, cd: 18, at: 'self', time: 6, radius: 2.8, damage: 8, tick: 0.5, heal: 7, spin: 0.8 },
    { id: 'venom', icon: '🧪', type: 'proj', mana: 40, cd: 10, damage: 40, speed: 12, range: 7, radius: 0.7, stop: true, burst: 2.6, leave: { time: 4, radius: 2.6, damage: 18, tick: 0.35, slow: 0.35 }, spin: 12 },
  ],
  rhea: [
    { id: 'rivets', icon: '🔩', type: 'proj', mana: 25, cd: 5, damage: 36, speed: 20, range: 9, radius: 0.4, count: 5, fan: 0.19, knock: 4, spin: 14 },
    { id: 'barricade', icon: '🚧', type: 'field', mana: 35, cd: 12, at: 'ahead', time: 5, radius: 2.2, damage: 14, tick: 0.3, wall: true },
    { id: 'sentry', icon: '🗼', type: 'field', mana: 60, cd: 20, at: 'ahead', time: 8, radius: 1.2, damage: 34, tick: 0.28, shoot: 11 },
  ],
  sable: [
    { id: 'soullantern', icon: '🏮', type: 'proj', mana: 30, cd: 6, damage: 55, speed: 7, range: 9, radius: 1.1, drain: 1.5, spin: 3 },
    { id: 'veil', icon: '👻', type: 'buff', mana: 40, cd: 14, time: 2.8, ghost: true, speed: 0.4, spin: 2.5 },
    { id: 'gravebloom', icon: '🥀', type: 'strike', mana: 65, cd: 18, damage: 140, radius: 3.4, delay: 0.7, stun: 0.8, count: 1, leave: { time: 4, radius: 3.4, damage: 14, tick: 0.4, slow: 0.5 } },
  ],
};
export const ABILITY_IDS = Object.values(ABILITIES).flat().map(a => a.id);
