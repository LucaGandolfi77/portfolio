// Everything saved on the device. New keys only: the records of the old game
// (tetris_apocalypse_best_*, tetris.meta.v1, tetris.campaign.v1) are left alone,
// because its rules were different and the scores cannot be compared.
// The prefix is the working title; it stays so that no save is lost.
const P = 'vitralume.';
const mem = new Map();
const read = (k, d) => { try { const v = localStorage.getItem(P + k); return v === null ? mem.get(k) ?? d : JSON.parse(v); } catch { return mem.get(k) ?? d; } };
const write = (k, v) => { mem.set(k, v); try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } };

export const DEFAULTS = {
  lang: 'auto', sfx: 0.8, music: 0.5, haptics: true, sens: 1, buttons: false, left: false, marks: 'normal', palette: 'glass',
  motion: 'auto', glass: 'auto', das: 170, arr: 45, tilt: false,
};
const LIMITS = { sfx: [0, 1], music: [0, 1], sens: [0.6, 1.8], das: [80, 400], arr: [0, 150] };
export function loadSettings() {
  const s = { ...DEFAULTS }, r = read('settings.v1', {});
  for (const k of Object.keys(DEFAULTS)) if (r && typeof r[k] === typeof DEFAULTS[k]) s[k] = r[k];
  for (const [k, [a, b]] of Object.entries(LIMITS)) s[k] = Number.isFinite(s[k]) ? Math.min(b, Math.max(a, s[k])) : DEFAULTS[k];
  return s;
}
export const saveSettings = (s) => write('settings.v1', s);

const blank = () => ({ endless: [], calm: { panes: 0, bestPane: 0, chain: 0 }, daily: {}, puzzles: {}, games: 0, panes: 0, tutorial: false });
export function loadRecords() { const r = read('records.v1', null), b = blank(); return r && typeof r === 'object' ? { ...b, ...r, calm: { ...b.calm, ...r.calm } } : b; }
export function saveRecords(r) {
  write('records.v1', r);
  try { localStorage.setItem(P + 'best', String(r.endless[0]?.score || 0)); } catch { /* full or blocked */ }
}
// Returns { rank } for endless, { best } for the others.
export function record(rec, g, now) {
  rec.games++; rec.panes += g.panes;
  if (g.mode === 'endless') {
    const e = { score: g.score, panes: g.panes, chain: g.best, pane: g.bestPane, level: g.level, date: now };
    if (!g.score) return { rank: 0 };
    rec.endless.push(e); rec.endless.sort((a, b) => b.score - a.score); rec.endless.length = Math.min(5, rec.endless.length);
    return { rank: rec.endless.indexOf(e) + 1 };
  }
  if (g.mode === 'daily') {
    const d = rec.daily[g.day] || { best: 0, first: g.score, tries: 0 }; const top = g.score > d.best;
    d.best = Math.max(d.best, g.score); d.tries++; rec.daily[g.day] = d;
    for (const k of Object.keys(rec.daily).sort().slice(0, -60)) delete rec.daily[k];
    return { best: top };
  }
  if (g.mode === 'calm') { const c = rec.calm; c.panes = Math.max(c.panes, g.panes); c.bestPane = Math.max(c.bestPane, g.bestPane); c.chain = Math.max(c.chain, g.best); }
  if (g.mode === 'puzzle' && g.phase === 'won') { const o = rec.puzzles[g.puzzle.id]; const clean = g.undone === 0; rec.puzzles[g.puzzle.id] = { clean: clean || !!o?.clean }; }
  return {};
}
export const loadGame = (mode) => read(`game.${mode}.v1`, null);
export const saveGame = (mode, d) => write(`game.${mode}.v1`, d);
export function dropGame(mode) { mem.delete(`game.${mode}.v1`); try { localStorage.removeItem(`${P}game.${mode}.v1`); } catch { /* blocked */ } }
