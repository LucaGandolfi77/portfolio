/* Daily Detention: one seeded five-floor run per real calendar day, the same layout for everybody. Pure rules; main.js plays it. */
import { hashStr, makeRng } from './rng.js';
import { DUNGEONS } from './data/dungeons.js';

export const MODS = {
  crowded:  { enemies: 2 },
  veterans: { lvl: 3 },
  plunder:  { chests: 2 },
  calm:     { enemies: -2, lvl: -1 },
  packs:    { size: 1 },
};
const KITS = ['gym', 'cafe', 'aud', 'field', 'tower', 'hall'];
const BOSSES = ['bleacher_brute', 'sloppy_giant', 'stagehand_golem', 'scoreboard_spectre', 'prefect_clock'];
const PRIZES = ['firstaid', 'sub', 'cocoa', 'mixtape', 'pie', 'bracelet', 'sticker', 'sportdrink'];
const pad = (n) => String(n).padStart(2, '0');
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const yesterdayOf = (date) => { const [y, m, dd] = date.split('-').map(Number), d = new Date(y, m - 1, dd - 1); return todayStr(d); };

/** Everything that depends on the date. `level` is the party's average level (the run scales to it). */
export function dailyConfig(date, level = 5) {
  const seed = hashStr('daily:' + date), rng = makeRng(seed), src = DUNGEONS[rng.pick(KITS)];
  const modId = rng.pick(Object.keys(MODS)), mod = MODS[modId];
  const pool = src.enemies.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = rng.int(0, i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const kit = src.kit || KITS.find((k) => DUNGEONS[k] === src);
  return { date, seed, modId, mods: { ...mod }, kit, palette: { ...src.palette }, enemies: pool.slice(0, 3), elite: rng.pick(BOSSES), boss: rng.pick(BOSSES), lvl: Math.max(3, Math.round(level) - 1 + (mod.lvl || 0)), prize: rng.pick(PRIZES) };
}
/** Rewrites the shared 'daily' dungeon entry with today's config. */
export function applyDaily(cfg) { Object.assign(DUNGEONS.daily, { kit: cfg.kit, palette: cfg.palette, enemies: cfg.enemies, elite: cfg.elite, boss: cfg.boss, lvl: cfg.lvl, mods: cfg.mods }); return DUNGEONS.daily; }

export const dailyOf = (s) => (s.daily = s.daily || { date: null, won: false, best: 0, streak: 0, lastWin: null, log: [] });
export const dailyDone = (s, date) => !!s.daily && s.daily.won && s.daily.date === date;
/** Record a finished run (won = the last floor's boss fell). Pays once per day; the streak counts consecutive days with a win. */
export function recordDaily(s, cfg, { floors, won, battles = 0 }, out = []) {
  const d = dailyOf(s); let pay = null;
  d.log.push({ date: cfg.date, mod: cfg.modId, floors, won, battles }); if (d.log.length > 14) d.log.shift();
  d.best = Math.max(d.best, floors);
  if (won && !(d.date === cfg.date && d.won)) {
    d.streak = d.lastWin === yesterdayOf(cfg.date) ? d.streak + 1 : 1; d.lastWin = cfg.date; d.date = cfg.date; d.won = true;
    const money = 70 + 10 * Math.min(d.streak, 5); s.money += money; out.push({ t: 'money', n: money });
    s.items[cfg.prize] = (s.items[cfg.prize] || 0) + 1; out.push({ t: 'item', id: cfg.prize, n: 1 });
    if (d.streak % 7 === 0) { s.items.pin = (s.items.pin || 0) + 1; out.push({ t: 'item', id: 'pin', n: 1 }); }
    pay = { money, prize: cfg.prize, streak: d.streak };
  } else if (!d.won || d.date !== cfg.date) { d.date = cfg.date; d.won = false; }
  return pay;
}
