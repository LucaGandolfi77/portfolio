/* Nebbia e Reperti — investigation engine.
   Pure logic, no DOM: the same code runs in the browser, in the validator and in the tests.
   A case is data (js/cases/*.js). The player's knowledge is a growing set of evidence, facts and
   heard statements; nothing is ever consumed, so the only way to "lose" is to spend credibility on
   wrong contests and wrong accusations. */

export const PILLARS = ['presence', 'means', 'time'];

export const DIFFICULTY = {
  easy:   { cred: 5, contestCost: 0, accuseCost: 2, highlight: true,  feedback: 'pillars' },
  normal: { cred: 3, contestCost: 1, accuseCost: 2, highlight: true,  feedback: 'count' },
  hard:   { cred: 2, contestCost: 1, accuseCost: 2, highlight: false, feedback: 'none' }
};

export function tr(text, lang) {
  if (text == null) return '';
  if (typeof text === 'string') return text;
  return text[lang] ?? text.it ?? text.en ?? '';
}

const uniqPush = (arr, v) => { if (v != null && !arr.includes(v)) { arr.push(v); return true; } return false; };

/** carry: list of case ids whose planted evidence the player exposed earlier (the red notebook). */
export function createState(c, { difficulty = 'normal', carry = [] } = {}) {
  const d = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  const s = {
    caseId: c.id, difficulty, cred: d.cred, credMax: d.cred,
    items: [], evidence: [], facts: [], heard: [], revealed: [], broken: [], labs: [],
    wrongContests: 0, wrongAccusations: 0, hints: 0, exposed: false,
    status: 'open', step: 0, log: []
  };
  for (const cf of c.carry || []) if (carry.includes(cf.fromCase)) gainFact(c, s, cf.fact);
  return s;
}

function gainFact(c, s, id) {
  const f = c.facts[id];
  if (!f || !uniqPush(s.facts, id)) return false;
  if (f.planted) s.exposed = true;
  s.log.push({ k: 'fact', id });
  return true;
}

function gainEvidence(c, s, id) {
  if (!uniqPush(s.evidence, id)) return false;
  const ev = c.evidence[id];
  if (ev && ev.surface) gainFact(c, s, ev.surface);
  s.log.push({ k: 'evidence', id });
  return true;
}

const hasAll = (have, need) => (need || []).every((x) => have.includes(x));

export function itemAvailable(c, s, item) { return hasAll(s.facts, item.requires); }

export function statementAvailable(c, s, id) {
  const st = c.statements[id];
  if (!st) return false;
  if (st.hidden && !s.revealed.includes(id)) return false;
  return hasAll(s.facts, st.requires);
}

export function labAvailable(c, s, lab) {
  return s.evidence.includes(lab.input) && hasAll(s.facts, lab.requires);
}

/** Examine a scene item: evidence items go to the bag, noise items only teach something. */
export function examine(c, s, itemId) {
  const item = c.items.find((i) => i.id === itemId);
  if (!item || s.status !== 'open' || !itemAvailable(c, s, item)) return { ok: false };
  const first = uniqPush(s.items, itemId);
  if (item.evidence) gainEvidence(c, s, item.evidence);
  for (const f of item.facts || []) gainFact(c, s, f);
  return { ok: true, first, item };
}

export function runLab(c, s, labId, answer, check) {
  const lab = c.labs.find((l) => l.id === labId);
  if (!lab || s.status !== 'open' || !labAvailable(c, s, lab)) return { ok: false, reason: 'unavailable' };
  if (s.labs.includes(labId)) return { ok: true, already: true, lab };
  if (check && !check(lab.params, answer)) return { ok: false, reason: 'wrong', lab };
  s.labs.push(labId);
  for (const f of lab.gives) gainFact(c, s, f);
  s.log.push({ k: 'lab', id: labId });
  return { ok: true, lab };
}

export function hear(c, s, stmtId) {
  if (s.status !== 'open' || !statementAvailable(c, s, stmtId)) return { ok: false };
  const st = c.statements[stmtId];
  const first = uniqPush(s.heard, stmtId);
  for (const f of st.gives || []) gainFact(c, s, f);
  return { ok: true, first, st };
}

/** Present a fact against a heard statement. */
export function contest(c, s, stmtId, factId) {
  const st = c.statements[stmtId];
  if (s.status !== 'open' || !st || !s.heard.includes(stmtId) || !s.facts.includes(factId)) return { ok: false, reason: 'unavailable' };
  if (s.broken.includes(stmtId)) return { ok: true, already: true, st };
  if ((st.contradictedBy || []).includes(factId)) {
    s.broken.push(stmtId);
    for (const r of st.reveals || []) uniqPush(s.revealed, r);
    for (const f of st.breakGives || []) gainFact(c, s, f);
    s.log.push({ k: 'contest', id: stmtId, fact: factId });
    return { ok: true, st };
  }
  const cost = DIFFICULTY[s.difficulty].contestCost;
  s.wrongContests++;
  s.cred -= cost;
  if (s.cred <= 0) s.status = 'archived';
  return { ok: false, reason: 'wrong', cost, archived: s.status === 'archived' };
}

/** A fact can hold a pillar for the accused only if it is true, about them and still standing. */
export function factSupports(c, s, factId, pillar, culprit) {
  const sol = c.solution;
  return culprit === sol.culprit && (sol[pillar] || []).includes(factId) && s.facts.includes(factId);
}

export function accuse(c, s, theory) {
  if (s.status !== 'open') return { ok: false, reason: 'closed' };
  const culpritOk = theory.culprit === c.solution.culprit;
  const pillars = {};
  for (const p of PILLARS) pillars[p] = factSupports(c, s, theory[p], p, theory.culprit);
  const correct = culpritOk && PILLARS.every((p) => pillars[p]);
  if (correct) {
    s.status = 'solved';
    s.log.push({ k: 'solved' });
    return { ok: true, correct, culpritOk, pillars };
  }
  s.wrongAccusations++;
  s.cred -= DIFFICULTY[s.difficulty].accuseCost;
  if (s.cred <= 0) s.status = 'archived';
  return { ok: true, correct: false, culpritOk, pillars, archived: s.status === 'archived', feedback: DIFFICULTY[s.difficulty].feedback };
}

/** Stars for the case file: 3 minus mistakes and hints, never below 1 when solved. */
export function grade(s) {
  if (s.status !== 'solved') return 0;
  return Math.max(1, 3 - s.wrongAccusations - Math.floor((s.wrongContests + s.hints) / 2));
}

/* ---------- solver: the canonical order a careful investigator could follow ---------- */

/** Every action reachable from the current state, in a stable order (examine, hear, labs, contests). */
export function nextActions(c, s) {
  const out = [];
  for (const it of c.items) if (!s.items.includes(it.id) && itemAvailable(c, s, it)) out.push({ type: 'examine', id: it.id });
  for (const id of Object.keys(c.statements)) if (!s.heard.includes(id) && statementAvailable(c, s, id)) out.push({ type: 'hear', id });
  for (const lab of c.labs) if (!s.labs.includes(lab.id) && labAvailable(c, s, lab)) out.push({ type: 'lab', id: lab.id });
  for (const id of s.heard) {
    if (s.broken.includes(id)) continue;
    const st = c.statements[id];
    const f = (st.contradictedBy || []).find((x) => s.facts.includes(x));
    if (f) out.push({ type: 'contest', id, fact: f });
  }
  return out;
}

export function apply(c, s, a, labSolve) {
  if (a.type === 'examine') return examine(c, s, a.id);
  if (a.type === 'hear') return hear(c, s, a.id);
  if (a.type === 'lab') { const lab = c.labs.find((l) => l.id === a.id); return runLab(c, s, a.id, labSolve ? labSolve(lab) : undefined); }
  if (a.type === 'contest') return contest(c, s, a.id, a.fact);
  return { ok: false };
}

/** Run every reachable action until nothing new happens. Returns the ordered action list. */
export function exhaust(c, s, labSolve) {
  const done = [];
  for (let guard = 0; guard < 500; guard++) {
    const acts = nextActions(c, s);
    if (!acts.length) break;
    apply(c, s, acts[0], labSolve); done.push(acts[0]);
  }
  return done;
}

export function theoryFrom(c, s) {
  const t = { culprit: c.solution.culprit };
  for (const p of PILLARS) t[p] = (c.solution[p] || []).find((f) => s.facts.includes(f)) || null;
  return t;
}

/** The hint: the first useful thing the player has not done yet, or "ready to accuse". */
export function hint(c, s) {
  const probe = structuredClone(s);
  const theory = theoryFrom(c, probe);
  if (PILLARS.every((p) => theory[p])) return { type: 'accuse' };
  const acts = nextActions(c, probe);
  const order = ['contest', 'lab', 'examine', 'hear'];
  acts.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  return acts[0] || { type: 'none' };
}
