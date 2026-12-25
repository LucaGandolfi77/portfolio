/* The save file and everything that changes it. No DOM, so it can be tested in Node. */
import { UPGRADES, CREW_COST, ACHIEVEMENTS } from '../data/meta.js';
import { ENEMY_TYPES, ISLANDS } from '../data/islands.js';
import { cleanProgress } from '../story/sim.js';
import { sanitizeCoach } from '../game/coach.js';

export const DEFAULT_SAVE = {
  v: 2, crew: 'marla', island: 'shoals', voyage: 300, runs: 0, doubloons: 0, bestTime: 0, bestKills: 0, totalKills: 0,
  mode: 'voyage', story: null, difficulty: 'normal', warRuns: 0, warWins: 0, coach: [],
  upgrades: {}, unlocked: [], bestiary: {}, wins: {}, winners: {}, achievements: {},
  settings: { sfx: true, music: true, numbers: true, shake: true },
};

const count = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const table = (v, keys, max = Infinity) => {
  const out = {};
  for (const k of keys) { const n = Math.min(max, count(v?.[k])); if (n) out[k] = n; }
  return out;
};

/* turns anything read from storage (older, partial or damaged) into a valid save */
export function migrate(raw) {
  const s = { ...DEFAULT_SAVE, ...(raw && typeof raw === 'object' ? raw : {}) };
  for (const k of ['runs', 'doubloons', 'bestTime', 'bestKills', 'totalKills', 'warRuns', 'warWins']) s[k] = count(s[k]);
  s.v = 2;
  s.upgrades = {};
  for (const u of UPGRADES) { const n = Math.min(u.max, count(raw?.upgrades?.[u.id])); if (n) s.upgrades[u.id] = n; }
  const had = Array.isArray(raw?.unlocked) ? raw.unlocked : [];
  s.unlocked = Object.keys(CREW_COST).filter(id => !CREW_COST[id] || had.includes(id));
  s.bestiary = table(raw?.bestiary, ENEMY_TYPES);
  s.wins = table(raw?.wins, Object.keys(ISLANDS));
  s.winners = table(raw?.winners, Object.keys(CREW_COST));
  s.achievements = table(raw?.achievements, ACHIEVEMENTS.map(a => a.id), 1);
  s.coach = sanitizeCoach(raw?.coach);
  s.settings = {};
  for (const [k, v] of Object.entries(DEFAULT_SAVE.settings)) s.settings[k] = typeof raw?.settings?.[k] === 'boolean' ? raw.settings[k] : v;
  if (!s.unlocked.includes(s.crew)) s.crew = 'marla';
  if (!Object.hasOwn(ISLANDS, s.island)) s.island = 'shoals';
  if (s.voyage !== 600) s.voyage = 300;
  if (s.mode !== 'war' && s.mode !== 'story') s.mode = 'voyage';
  s.story = cleanProgress(raw?.story);
  if (!['easy', 'normal', 'hard'].includes(s.difficulty)) s.difficulty = 'normal';
  return s;
}

/* the stat bonuses the bought upgrades give a run */
export function bonuses(save) {
  const out = {};
  for (const u of UPGRADES) { const n = save.upgrades[u.id] || 0; if (n) out[u.stat] = u.per * n; }
  return out;
}

export const upgradeCost = (save, u) => ((save.upgrades[u.id] || 0) >= u.max ? 0 : u.base * ((save.upgrades[u.id] || 0) + 1));

/* pays out any newly earned achievement and returns their ids */
export function checkAchievements(save, run = null) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (save.achievements[a.id] || !a.goal(save, run, ENEMY_TYPES)) continue;
    save.achievements[a.id] = 1;
    save.doubloons += a.reward;
    fresh.push(a.id);
  }
  return fresh;
}

export function buyUpgrade(save, id) {
  const u = UPGRADES.find(x => x.id === id);
  const cost = u ? upgradeCost(save, u) : 0;
  if (!cost || save.doubloons < cost) return false;
  save.doubloons -= cost;
  save.upgrades[id] = (save.upgrades[id] || 0) + 1;
  return true;
}

export function unlockCrew(save, id) {
  const cost = CREW_COST[id];
  if (!cost || save.unlocked.includes(id) || save.doubloons < cost) return false;
  save.doubloons -= cost;
  save.unlocked.push(id);
  return true;
}

/* run: { crew, island, duration, t, kills, level, reward, won, evolved, tally: {type: kills} } */
export function applyRun(save, run) {
  save.runs++;
  save.doubloons += run.reward;
  save.totalKills += run.kills;
  save.bestTime = Math.max(save.bestTime, Math.floor(run.t));
  save.bestKills = Math.max(save.bestKills, run.kills);
  for (const [type, n] of Object.entries(run.tally)) if (n) save.bestiary[type] = (save.bestiary[type] || 0) + n;
  if (run.won) {
    save.wins[run.island] = (save.wins[run.island] || 0) + 1;
    save.winners[run.crew] = (save.winners[run.crew] || 0) + 1;
  }
  return checkAchievements(save, run);
}

/* war: { won, reward } from a Tide War */
export function applyWar(save, war) {
  save.warRuns++;
  if (war.won) save.warWins++;
  save.doubloons += war.reward;
  return checkAchievements(save);
}
