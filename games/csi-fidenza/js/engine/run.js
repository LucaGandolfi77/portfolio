/* Voci di Nebbia — motore di un'indagine.
   Logica pura: nessun DOM, nessun rendering. Lo stato è un oggetto JSON
   serializzabile così com'è (salvataggi, test, validatore).

   Un caso è fatto di "azioni" uniformi:
     search  — sopralluogo in un punto della scena
     test    — analisi di laboratorio su campioni raccolti
     ask     — domanda a una persona (stile: gentle | direct | evidence | rumour)
     special — azioni di squadra (es. decreto di perquisizione)
   Ogni azione ha un costo in minuti, dei requisiti e dei risultati. */

export const DIFFICULTIES = ['easy', 'normal', 'hard'];
export const SLOTS = ['means', 'opportunity', 'motive'];
export const TRUST_MAX = 3;

const STYLE_DEFAULTS = {
  gentle: { trustMin: 1, trust: 0, buzz: 0 },
  direct: { trustMin: 1, trust: -1, buzz: 0 },
  evidence: { trustMin: 0, trust: 1, buzz: 0 },
  rumour: { trustMin: 1, trust: -1, buzz: 1 },
};

/** Regole che cambiano con la difficoltà (oltre alle ore del caso). */
export const DIFF_RULES = {
  easy: { hintCost: 0, hints: true, directExtraLoss: 0, showStatusHints: true },
  normal: { hintCost: 30, hints: true, directExtraLoss: 0, showStatusHints: false },
  hard: { hintCost: 0, hints: false, directExtraLoss: 1, showStatusHints: false },
};

export function styleOf(action) {
  return STYLE_DEFAULTS[action.style] || STYLE_DEFAULTS.gentle;
}

/** Fiducia minima richiesta da un'azione. */
export function trustMinOf(action) {
  if (action.type !== 'ask') return 0;
  const n = action.needs?.trust;
  return typeof n === 'number' ? n : styleOf(action).trustMin;
}

export function newRun(cd, opts = {}) {
  const diff = DIFFICULTIES.includes(opts.difficulty) ? opts.difficulty : 'normal';
  const town = opts.town || {};
  const trust = {};
  for (const [pid, p] of Object.entries(cd.people)) {
    if (p.team) continue;
    const carried = town[pid]?.trust;
    trust[pid] = clampTrust(typeof carried === 'number' ? carried : (p.trust ?? 2));
  }
  const budget = cd.hours[diff] * 60;
  return {
    v: 1,
    caseId: cd.id,
    diff,
    budget,
    timeLeft: budget,
    clock: cd.start ?? 8 * 60,
    buzz: 0,
    samples: {},
    facts: {},
    rumours: {},
    done: {},
    lost: {},
    trust,
    town: clone(town),
    hintsUsed: 0,
    attempts: 0,
    extended: false,
    outcome: null,
    log: [],
    tutorial: {},
  };
}

export function clone(o) { return JSON.parse(JSON.stringify(o)); }
function clampTrust(n) { return Math.max(0, Math.min(TRUST_MAX, n)); }

/** Una carta (campione/fatto/voce) è perduta per il chiacchiericcio? */
function isLost(cd, s, kind, id) {
  const def = cd[kind]?.[id];
  return !!(def && typeof def.fragile === 'number' && s.buzz >= def.fragile && !has(s, kind, id));
}

export function has(s, kind, id) { return !!s[kind]?.[id]; }

/** Requisiti soddisfatti (senza contare il tempo)? */
export function meets(cd, s, a) {
  if (s.outcome) return false;
  if (a.once !== false && s.done[a.id]) return false;
  const n = a.needs || {};
  for (const id of n.samples || []) if (!s.samples[id]) return false;
  for (const id of n.facts || []) if (!s.facts[id]) return false;
  for (const id of n.rumours || []) if (!s.rumours[id]) return false;
  for (const id of n.done || []) if (!s.done[id]) return false;
  if (n.anyFacts && !n.anyFacts.some((id) => s.facts[id])) return false;
  if (n.anyDone && !n.anyDone.some((id) => s.done[id])) return false;
  if (n.notDone && n.notDone.some((id) => s.done[id])) return false;
  if (typeof n.buzzMax === 'number' && s.buzz > n.buzzMax) return false;
  if (n.town) {
    for (const [pid, min] of Object.entries(n.town)) {
      if ((s.town[pid]?.trust ?? -1) < min) return false;
    }
  }
  if (a.type === 'ask' && a.who && s.trust[a.who] !== undefined) {
    if (s.trust[a.who] < trustMinOf(a)) return false;
  }
  // un'azione che darebbe solo cose ormai perdute non ha più senso
  const g = a.gives || {};
  const all = [...(g.samples || []).map((i) => ['samples', i]), ...(g.facts || []).map((i) => ['facts', i]), ...(g.rumours || []).map((i) => ['rumours', i])];
  if (all.length && all.every(([k, i]) => isLost(cd, s, k, i))) return false;
  return true;
}

/** Azioni visibili e disponibili adesso (tempo compreso). */
export function available(cd, s) {
  return cd.actions.filter((a) => meets(cd, s, a) && costOf(cd, s, a) <= s.timeLeft);
}

/** Azioni che esistono per il giocatore ma sono bloccate dalla sola fiducia. */
export function lockedByTrust(cd, s) {
  return cd.actions.filter((a) => {
    if (a.type !== 'ask' || s.done[a.id] || s.outcome) return false;
    const t = s.trust[a.who];
    if (t === undefined || t >= trustMinOf(a)) return false;
    return meets(cd, { ...s, trust: { ...s.trust, [a.who]: TRUST_MAX } }, a);
  });
}

export function costOf(cd, s, a) {
  return a.cost ?? (a.type === 'search' ? 60 : a.type === 'test' ? 90 : 30);
}

/** Esegue un'azione. Restituisce gli eventi prodotti. Muta lo stato. */
export function perform(cd, s, actionId) {
  const a = cd.actions.find((x) => x.id === actionId);
  if (!a) throw new Error(`unknown action ${actionId}`);
  if (!meets(cd, s, a)) throw new Error(`action not available: ${actionId}`);
  const cost = costOf(cd, s, a);
  if (cost > s.timeLeft) throw new Error(`not enough time: ${actionId}`);
  const ev = [];
  s.timeLeft -= cost;
  s.clock += cost;
  s.done[a.id] = true;
  const g = a.gives || {};
  for (const id of g.samples || []) if (!s.samples[id] && !isLost(cd, s, 'samples', id)) { s.samples[id] = true; ev.push({ type: 'sample', id }); }
  for (const id of g.rumours || []) if (!s.rumours[id] && !isLost(cd, s, 'rumours', id)) { s.rumours[id] = true; ev.push({ type: 'rumour', id }); }
  for (const id of g.facts || []) if (!s.facts[id] && !isLost(cd, s, 'facts', id)) {
    s.facts[id] = true; ev.push({ type: 'fact', id });
    const f = cd.facts[id];
    for (const r of f.confirms || []) ev.push({ type: 'confirm', id: r, heard: !!s.rumours[r] });
    for (const r of f.refutes || []) ev.push({ type: 'refute', id: r, heard: !!s.rumours[r] });
  }
  // fiducia e chiacchiericcio
  if (a.type === 'ask' && a.who && s.trust[a.who] !== undefined) {
    let d = typeof a.trust === 'number' ? a.trust : styleOf(a).trust;
    if (a.style === 'direct' && d < 0) d -= DIFF_RULES[s.diff].directExtraLoss;
    if (d) {
      const before = s.trust[a.who];
      s.trust[a.who] = clampTrust(before + d);
      if (s.trust[a.who] !== before) ev.push({ type: 'trust', who: a.who, delta: s.trust[a.who] - before, value: s.trust[a.who] });
    }
  }
  for (const [pid, d] of Object.entries(a.trustOthers || {})) {
    if (s.trust[pid] === undefined) continue;
    const before = s.trust[pid];
    s.trust[pid] = clampTrust(before + d);
    if (s.trust[pid] !== before) ev.push({ type: 'trust', who: pid, delta: s.trust[pid] - before, value: s.trust[pid] });
  }
  const buzz = typeof a.buzz === 'number' ? a.buzz : styleOf(a).buzz;
  if (a.type === 'ask' && buzz) {
    s.buzz += buzz;
    ev.push({ type: 'buzz', value: s.buzz });
    for (const kind of ['samples', 'facts', 'rumours']) {
      for (const [id, def] of Object.entries(cd[kind] || {})) {
        if (typeof def.fragile === 'number' && s.buzz >= def.fragile && !s[kind][id] && !s.lost[id]) {
          s.lost[id] = true; ev.push({ type: 'lost', kind, id });
        }
      }
    }
  }
  s.log.push(a.id);
  return ev;
}

/** Stato di una voce per il giocatore. */
export function rumourStatus(cd, s, rid) {
  for (const fid of Object.keys(s.facts)) {
    const f = cd.facts[fid];
    if (f?.refutes?.includes(rid)) return 'refuted';
    if (f?.confirms?.includes(rid)) return 'confirmed';
  }
  return 'open';
}

/** Fatti utilizzabili in un riquadro della bacheca. */
export function factsForSlot(cd, s, slot) {
  return Object.keys(s.facts).filter((id) => (cd.facts[id].slots || []).includes(slot));
}

/** Suggerimento progressivo. Restituisce il testo o null. */
export function hint(cd, s) {
  const rules = DIFF_RULES[s.diff];
  if (!rules.hints || s.outcome) return null;
  const list = cd.hints || [];
  // il primo suggerimento la cui condizione "until" non è ancora soddisfatta
  const h = list.find((x) => !hintSatisfied(x, s)) || list[list.length - 1];
  if (!h) return null;
  if (rules.hintCost > s.timeLeft) return null;
  s.timeLeft -= rules.hintCost;
  s.clock += rules.hintCost;
  s.hintsUsed++;
  return h;
}

export function hintSatisfied(x, s) {
  if (x.untilAny) return x.untilAny.some((fid) => s.facts[fid]);
  if (x.until) return x.until.every((fid) => s.facts[fid]);
  return false;
}

/** Valuta un'accusa. pick = { culprit, means, opportunity, motive } (id di fatti). */
export function judge(cd, s, pick) {
  const sol = cd.solution;
  const r = { culprit: pick.culprit === sol.culprit };
  for (const slot of SLOTS) {
    const fid = pick[slot];
    r[slot] = !!fid && !!s.facts[fid] && sol[slot].includes(fid);
  }
  r.correct = r.culprit && SLOTS.every((k) => r[k]);
  return r;
}

/** Accusa: aggiorna lo stato e restituisce il verdetto con le conseguenze. */
export function accuse(cd, s, pick) {
  const v = judge(cd, s, pick);
  s.attempts++;
  if (v.correct) {
    s.outcome = 'solved';
    v.stars = stars(cd, s);
  } else if (pick.culprit !== cd.solution.culprit) {
    v.wrongPerson = pick.culprit;
    v.retry = true;
  } else {
    v.retry = true; // persona giusta ma prove sbagliate: niente innocenti segnati
  }
  return v;
}

/** Dopo un'accusa sbagliata il caso si riapre con meno tempo. */
export function reopen(cd, s) {
  const lose = Math.max(60, Math.round(s.timeLeft / 2 / 30) * 30);
  s.timeLeft = Math.max(cd.reopenMin ?? 120, s.timeLeft - lose);
  return s.timeLeft;
}

/** Proroga unica quando il tempo finisce. */
export function extend(cd, s) {
  if (s.extended) return 0;
  s.extended = true;
  const add = (cd.extension ?? 3) * 60;
  s.timeLeft += add;
  return add;
}

export function outOfTime(cd, s) {
  return !s.outcome && available(cd, s).length === 0;
}

export function stars(cd, s) {
  let n = 1;
  if (s.attempts <= 1) n++;
  const rumours = Object.keys(cd.rumours);
  const resolved = rumours.filter((r) => rumourStatus(cd, s, r) !== 'open').length;
  if (resolved >= Math.ceil(rumours.length * 0.75) && s.buzz < 2) n++;
  return n;
}

/** Fiducia da portare nei casi successivi. */
export function townAfter(cd, s, wrongPeople = []) {
  const town = clone(s.town || {});
  for (const [pid, t] of Object.entries(s.trust)) {
    if (cd.people[pid]?.team) continue;
    town[pid] = { ...(town[pid] || {}), trust: t };
  }
  for (const pid of wrongPeople) town[pid] = { ...(town[pid] || {}), trust: 0, scarred: true };
  return town;
}
