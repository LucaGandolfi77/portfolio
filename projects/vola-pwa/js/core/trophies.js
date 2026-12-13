/* Trophies. `totals` are lifetime numbers (saved), `run` is the current/last run (see score.js). */
export const TROPHIES = [
  { id: 'first',    icon: '🕊️', name: 'PRIMO VOLO',          desc: 'Vola per 30 secondi in totale',        test: (t) => t.time >= 30 },
  { id: 'rings5',   icon: '⭕', name: 'CACCIATORE',           desc: 'Raccogli 5 anelli',                    test: (t) => t.rings >= 5 },
  { id: 'rings20',  icon: '👑', name: 'MAESTRO DEGLI ANELLI', desc: 'Raccogli 20 anelli',                   test: (t) => t.rings >= 20 },
  { id: 'dive5',    icon: '⬇️', name: 'PICCHIATORE',          desc: 'Esegui 5 picchiate',                   test: (t) => t.dives >= 5 },
  { id: 'alt',      icon: '🏔️', name: 'ALTA QUOTA',           desc: 'Raggiungi 170 m di quota',             test: (t) => t.maxAlt >= 170 },
  { id: 'explorer', icon: '🧭', name: 'ESPLORATORE',          desc: 'Percorri 3000 m in totale',            test: (t) => t.dist >= 3000 },
  { id: 'survive',  icon: '💪', name: 'SOPRAVVISSUTO',        desc: 'Vola 90 s in una partita',             test: (t) => t.bestRunTime >= 90 },
  { id: 'runs',     icon: '🔁', name: 'PERSEVERANTE',         desc: 'Gioca 5 partite',                      test: (t) => t.runs >= 5 },
  { id: 'thermal',  icon: '🌀', name: 'CAVALCATA D\'ARIA',    desc: 'Passa 30 s dentro le termiche',        test: (t) => t.thermalT >= 30 },
  { id: 'skim',     icon: '🌾', name: 'RADENTE',              desc: 'Prendi 3 anelli sfiorando il suolo',   test: (t) => t.skims >= 3 },
  { id: 'level5',   icon: '⭐', name: 'ASSO DEL CIELO',       desc: 'Arriva al livello 5',                  test: (t) => t.bestLevel >= 5 },
];

export const emptyTotals = () => ({ time: 0, rings: 0, dives: 0, dist: 0, maxAlt: 0, runs: 0, bestRunTime: 0, thermalT: 0, skims: 0, bestLevel: 1 });

/** Folds a finished (or in-progress delta) run into the lifetime totals. `delta` holds only what is new since the last fold. */
export function foldRun(totals, delta, run) {
  totals.time += delta.time || 0; totals.rings += delta.rings || 0; totals.dives += delta.dives || 0; totals.dist += delta.dist || 0;
  totals.thermalT += delta.thermalT || 0; totals.skims += delta.skims || 0;
  totals.maxAlt = Math.max(totals.maxAlt, run.maxAlt || 0);
  totals.bestRunTime = Math.max(totals.bestRunTime, run.time || 0);
  totals.bestLevel = Math.max(totals.bestLevel, run.level || 1);
  return totals;
}

/** Returns the trophies newly earned (and adds their ids to `unlocked`, a Set). */
export function newTrophies(totals, unlocked) {
  const out = [];
  for (const t of TROPHIES) if (!unlocked.has(t.id) && t.test(totals)) { unlocked.add(t.id); out.push(t); }
  return out;
}
