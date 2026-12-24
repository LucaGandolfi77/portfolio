/* Voci di Nebbia — la campagna: credibilità della squadra, memoria del paese,
   sblocco dei casi, finale. Logica pura. */
import { newRun, accuse, reopen, townAfter, extend, DIFFICULTIES } from './run.js';

export const CREDIBILITY_MAX = 3;

export function newCampaign(caseIds, opts = {}) {
  const cases = {};
  caseIds.forEach((id, i) => { cases[id] = { status: i === 0 ? 'open' : 'locked', stars: 0, attempts: 0 }; });
  return {
    v: 1,
    difficulty: DIFFICULTIES.includes(opts.difficulty) ? opts.difficulty : 'normal',
    credibility: CREDIBILITY_MAX,
    town: {},
    cases,
    order: caseIds,
    wrongs: [],
    threads: {},
    current: null,
    finished: false,
  };
}

export function startCase(camp, cd) {
  const st = camp.cases[cd.id];
  if (!st || st.status === 'locked') throw new Error(`case ${cd.id} is locked`);
  camp.current = newRun(cd, { difficulty: camp.difficulty, town: camp.town });
  return camp.current;
}

function unlockNext(camp, id) {
  const i = camp.order.indexOf(id);
  const next = camp.order[i + 1];
  if (next && camp.cases[next].status === 'locked') camp.cases[next].status = 'open';
  if (!next) camp.finished = true;
}

function recordThreads(camp, cd, s) {
  for (const [id, f] of Object.entries(cd.facts)) if (f.thread && s.facts[id]) camp.threads[id] = true;
  for (const [id, f] of Object.entries(cd.samples)) if (f.thread && s.samples[id]) camp.threads[id] = true;
}

/** Accusa nella campagna. Restituisce il verdetto arricchito con le conseguenze. */
export function campaignAccuse(camp, cd, pick) {
  const s = camp.current;
  const v = accuse(cd, s, pick);
  const st = camp.cases[cd.id];
  st.attempts++;
  if (v.correct) {
    st.status = 'solved';
    st.stars = Math.max(st.stars, v.stars);
    camp.town = townAfter(cd, s);
    recordThreads(camp, cd, s);
    unlockNext(camp, cd.id);
    camp.current = null;
    return v;
  }
  if (v.wrongPerson) {
    camp.credibility = Math.max(0, camp.credibility - 1);
    camp.wrongs.push({ caseId: cd.id, who: v.wrongPerson });
    s.town = { ...s.town, [v.wrongPerson]: { trust: 0, scarred: true } };
    if (s.trust[v.wrongPerson] !== undefined) s.trust[v.wrongPerson] = 0;
    v.credibility = camp.credibility;
  }
  if (camp.credibility <= 0) {
    // la squadra non ha più credito: il caso viene archiviato, la storia va avanti
    st.status = 'archived';
    camp.town = townAfter(cd, s, camp.wrongs.filter((w) => w.caseId === cd.id).map((w) => w.who));
    recordThreads(camp, cd, s);
    unlockNext(camp, cd.id);
    camp.current = null;
    v.archived = true;
    return v;
  }
  v.timeLeft = reopen(cd, s);
  return v;
}

/** Tempo finito: una proroga, poi la PM chiede le conclusioni. */
export function campaignOutOfTime(camp, cd) {
  const add = extend(cd, camp.current);
  return { extended: add > 0, minutes: add };
}

/** Il finale dipende da credibilità, innocenti segnati e filo seguito. */
export function ending(camp) {
  const solved = Object.values(camp.cases).filter((c) => c.status === 'solved').length;
  const scarred = camp.wrongs.length;
  const threads = Object.keys(camp.threads).length;
  let kind = 'bitter';
  if (camp.credibility >= 2 && solved === camp.order.length) kind = 'clear';
  else if (camp.credibility >= 1 && solved >= camp.order.length - 1) kind = 'grey';
  return { kind, solved, scarred, threads, credibility: camp.credibility };
}
