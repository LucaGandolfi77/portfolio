/* Everything that lasts between voyages: ship upgrades, crew prices, achievements. */

/* level n (from 1) costs base * n; `per` is added to the stat for every level */
export const UPGRADES = [
  { id: 'hull', icon: '🛶', stat: 'maxHp', per: 0.06, max: 5, base: 60 },
  { id: 'sails', icon: '⛵', stat: 'speed', per: 0.03, max: 5, base: 60 },
  { id: 'cannons', icon: '💣', stat: 'might', per: 0.05, max: 5, base: 80 },
  { id: 'plating', icon: '🛡️', stat: 'armor', per: 1, max: 3, base: 150 },
  { id: 'lantern', icon: '🏮', stat: 'area', per: 0.05, max: 4, base: 90 },
  { id: 'bell', icon: '🔔', stat: 'cooldown', per: -0.03, max: 5, base: 100 },
  { id: 'net', icon: '🕸️', stat: 'magnet', per: 0.12, max: 4, base: 50 },
  { id: 'galley', icon: '🍲', stat: 'regen', per: 0.2, max: 3, base: 120 },
  { id: 'hold', icon: '🪙', stat: 'greed', per: 0.1, max: 5, base: 70 },
];

/* 0 = aboard from the start */
export const CREW_COST = { marla: 0, kenji: 0, pip: 0, bruno: 200, ines: 350, otto: 500, rhea: 700, sable: 1000 };

/* `goal(save, run)` -> true once earned; `run` is the summary of the last voyage or null */
export const ACHIEVEMENTS = [
  { id: 'maiden', icon: '🌊', reward: 20, goal: s => s.runs >= 1 },
  { id: 'reaper', icon: '☠️', reward: 40, goal: (s, r) => r?.kills >= 500 },
  { id: 'veteran', icon: '🎖️', reward: 50, goal: (s, r) => r?.level >= 30 },
  { id: 'evolved', icon: '✨', reward: 50, goal: (s, r) => r?.evolved > 0 },
  { id: 'admiral', icon: '🏰', reward: 150, goal: s => s.warWins >= 1 },
  { id: 'giant', icon: '👑', reward: 60, goal: s => Object.keys(s.wins).length >= 1 },
  { id: 'archipelago', icon: '🗺️', reward: 300, goal: s => Object.keys(s.wins).length >= 5 },
  { id: 'longhaul', icon: '🧭', reward: 150, goal: (s, r) => !!r?.won && r.duration >= 600 },
  { id: 'captains', icon: '🏴‍☠️', reward: 150, goal: s => Object.keys(s.winners).length >= 4 },
  { id: 'legion', icon: '⚔️', reward: 150, goal: s => s.totalKills >= 10000 },
  { id: 'shipwright', icon: '🔨', reward: 80, goal: s => Object.values(s.upgrades).reduce((a, b) => a + b, 0) >= 10 },
  { id: 'muster', icon: '🤝', reward: 200, goal: s => s.unlocked.length >= Object.keys(CREW_COST).length },
  { id: 'naturalist', icon: '📖', reward: 200, goal: (s, r, types) => types.every(t => s.bestiary[t] > 0) },
];
