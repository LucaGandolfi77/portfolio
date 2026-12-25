/* Case validator: proves a case is solvable, has no dead ends, no contradictory evidence and is fair.
   Usable from Node (tests, tools/validate.mjs) and from the browser console.

   Claims: 'at'    = continuously at a place over [from,to] (an alibi),
           'seen'  = at a place at some moment within [from,to],
           'never' = never at that place,
           'is'    = a property of something (who = the thing, what = the property, value).
   Two claims about the same person conflict when they cannot both be true:
     at/at     with different places and overlapping intervals;
     at/seen   with different places and the seen-window inside the alibi;
     never/*   with a presence at that place;
     is/is     with the same thing and property but different values. */
import { createState, exhaust, theoryFrom, accuse, PILLARS, nextActions, apply } from './engine.js';
import { LAB_TYPES, solveLab } from './labs.js';

export function claimsConflict(a, b) {
  if (!a || !b || a.who !== b.who) return false;
  if (a.kind === 'is' || b.kind === 'is') return a.kind === 'is' && b.kind === 'is' && a.what === b.what && a.value !== b.value;
  if (a.kind === 'never' || b.kind === 'never') {
    const [n, o] = a.kind === 'never' ? [a, b] : [b, a];
    return o.kind !== 'never' && o.where === n.where;
  }
  if (a.where === b.where) return false;
  if (a.kind === 'at' && b.kind === 'at') return a.from < b.to && b.from < a.to;
  if (a.kind === 'seen' && b.kind === 'seen') return false;
  const [at, seen] = a.kind === 'at' ? [a, b] : [b, a];
  return seen.from >= at.from && seen.to <= at.to;
}

const LANGS = ['it', 'en'];
const hasText = (t) => t && LANGS.every((l) => typeof t[l] === 'string' && t[l].trim());

/** Every carry combination the case can be started with (red-notebook facts from earlier cases). */
function carryCombos(c) {
  const from = [...new Set((c.carry || []).map((x) => x.fromCase))];
  const out = [];
  for (let m = 0; m < 1 << from.length; m++) out.push(from.filter((_, i) => m & (1 << i)));
  return out;
}

export function validateCase(c, { walksPerCase = 60 } = {}) {
  const errors = [];
  const err = (m) => errors.push(`${c.id}: ${m}`);
  const facts = c.facts, ev = c.evidence, st = c.statements;

  /* 1. references and texts */
  if (!hasText(c.title) || !hasText(c.brief)) err('title/brief must exist in it+en');
  for (const line of [...c.intro, ...Object.values(c.outro || {}).flat()]) if (!hasText(line)) err(`dialogue line missing a language: ${JSON.stringify(line).slice(0, 60)}`);
  for (const s of c.suspects) if (!c.people[s]) err(`suspect ${s} not in people`);
  if (!c.suspects.includes(c.solution.culprit)) err('culprit is not a suspect');
  for (const it of c.items) {
    if (!hasText(it.name) || !hasText(it.desc)) err(`item ${it.id} text`);
    if (it.evidence && !ev[it.evidence]) err(`item ${it.id} -> unknown evidence ${it.evidence}`);
    for (const f of [...(it.facts || []), ...(it.requires || [])]) if (!facts[f]) err(`item ${it.id} -> unknown fact ${f}`);
    if (!it.noise && !it.evidence && !(it.facts || []).length) err(`item ${it.id} gives nothing but is not marked noise`);
  }
  for (const [id, e] of Object.entries(ev)) { if (!hasText(e.name)) err(`evidence ${id} text`); if (e.surface && !facts[e.surface]) err(`evidence ${id} surface fact missing`); }
  for (const lab of c.labs) {
    const T = LAB_TYPES[lab.type];
    if (!T) { err(`lab ${lab.id}: unknown type ${lab.type}`); continue; }
    if (!ev[lab.input]) err(`lab ${lab.id}: unknown input ${lab.input}`);
    for (const f of lab.gives) if (!facts[f]) err(`lab ${lab.id} -> unknown fact ${f}`);
    if (!T.validate(lab.params)) err(`lab ${lab.id}: params do not single out exactly the intended answer`);
    if (!T.check(lab.params, T.solve(lab.params))) err(`lab ${lab.id}: solver answer rejected`);
  }
  for (const [id, f] of Object.entries(facts)) {
    if (!hasText(f.text)) err(`fact ${id} text`);
    if (f.who && !c.people[f.who]) err(`fact ${id}: unknown person ${f.who}`);
    for (const x of f.excludes || []) if (!c.suspects.includes(x)) err(`fact ${id} excludes non-suspect ${x}`);
    if (f.false && !facts[f.invalidatedBy]) err(`false fact ${id} has no invalidating fact`);
    if (f.claim && f.claim.where && !c.places[f.claim.where]) err(`fact ${id}: unknown place ${f.claim.where}`);
  }
  for (const [id, s] of Object.entries(st)) {
    if (!c.people[s.who]) err(`statement ${id}: unknown speaker`);
    if (!hasText(s)) err(`statement ${id} text`);
    if (s.lie && !(s.contradictedBy || []).length) err(`lie ${id} cannot be contradicted`);
    if (s.lie && !hasText(s.broken)) err(`lie ${id} has no reaction when broken`);
    for (const f of [...(s.contradictedBy || []), ...(s.gives || []), ...(s.requires || []), ...(s.breakGives || [])]) if (!facts[f]) err(`statement ${id} -> unknown fact ${f}`);
    for (const r of s.reveals || []) if (!st[r] || !st[r].hidden) err(`statement ${id} reveals ${r}, which must exist and be hidden`);
    if (s.claim && s.claim.where && !c.places[s.claim.where]) err(`statement ${id}: unknown place ${s.claim.where}`);
  }
  for (const id of Object.keys(st)) if (st[id].hidden && !Object.values(st).some((s) => (s.reveals || []).includes(id))) err(`hidden statement ${id} is never revealed`);
  for (const p of PILLARS) {
    const list = c.solution[p] || [];
    if (!list.length) err(`solution has no fact for ${p}`);
    for (const f of list) { if (!facts[f]) err(`solution ${p}: unknown fact ${f}`); else if (facts[f].false) err(`solution ${p} uses a false fact ${f}`); }
  }
  if (c.planted && !facts[c.planted]?.planted) err('planted fact must be marked planted');

  /* 2. no contradictory evidence among true facts; lies really clash with their contradicting facts */
  const trueFacts = Object.entries(facts).filter(([, f]) => !f.false && f.claim);
  for (let i = 0; i < trueFacts.length; i++) for (let j = i + 1; j < trueFacts.length; j++)
    if (claimsConflict(trueFacts[i][1].claim, trueFacts[j][1].claim)) err(`true facts ${trueFacts[i][0]} and ${trueFacts[j][0]} contradict each other`);
  for (const [id, s] of Object.entries(st)) {
    if (!s.claim) continue;
    for (const [fid, f] of trueFacts) {
      const clash = claimsConflict(s.claim, f.claim);
      if (!s.lie && clash) err(`truthful statement ${id} clashes with true fact ${fid}`);
    }
    for (const fid of s.lie ? s.contradictedBy || [] : []) {
      const f = facts[fid];
      if (f && (f.false || !claimsConflict(s.claim, f.claim))) err(`lie ${id} is "contradicted" by ${fid}, but their claims do not clash`);
    }
  }
  for (const [id, s] of Object.entries(st)) if (s.lie && !s.claim) err(`lie ${id} needs a claim so the contradiction can be checked`);

  /* 3. reachability, solvability and dead ends, for every possible carry */
  let stats = null;
  for (const carry of carryCombos(c)) {
    const s = createState(c, { difficulty: 'hard', carry });
    exhaust(c, s, solveLab);
    const missing = Object.values(c.solution).flat().filter((x) => typeof x === 'string' && facts[x] && !s.facts.includes(x));
    const t = theoryFrom(c, s);
    if (PILLARS.some((p) => !t[p])) err(`not solvable with carry [${carry}]: no reachable fact for ${PILLARS.filter((p) => !t[p])}`);
    for (const x of c.items) if (!s.items.includes(x.id)) err(`item ${x.id} never becomes available (carry [${carry}])`);
    for (const x of c.labs) if (!s.labs.includes(x.id)) err(`lab ${x.id} can never run (carry [${carry}])`);
    for (const id of Object.keys(st)) if (!s.heard.includes(id)) err(`statement ${id} can never be heard (carry [${carry}])`);
    for (const [id, f] of Object.entries(facts)) if (!s.facts.includes(id) && !(c.carry || []).some((cf) => cf.fact === id)) err(`fact ${id} is unreachable`);
    for (const [id, f] of Object.entries(facts)) if (f.false && !s.facts.includes(f.invalidatedBy)) err(`false fact ${id} can never be exposed`);
    /* fairness: each innocent suspect can be ruled out by evidence the player can reach */
    for (const sus of c.suspects) if (sus !== c.solution.culprit && !s.facts.some((f) => (facts[f].excludes || []).includes(sus))) err(`suspect ${sus} is never ruled out by any reachable fact`);
    /* the culprit is never "ruled out" */
    for (const f of s.facts) if ((facts[f].excludes || []).includes(c.solution.culprit)) err(`fact ${f} rules out the culprit`);
    const res = accuse(c, s, t);
    if (!res.correct) err(`auto-solver's accusation failed with carry [${carry}]`);
    if (!missing.length) stats = { facts: Object.keys(facts).length, statements: Object.keys(st).length, items: c.items.length, labs: c.labs.length };
    void missing;
  }

  /* 4. no dead ends: walk many random action orders; after every step the solution must still be
        reachable. Nothing is consumed, so this should always hold; the walk guards against future data
        that gates something behind a one-way choice. Seeded, so failures reproduce. */
  let explored = 0, seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  walks: for (let w = 0; w < walksPerCase; w++) {
    const s = createState(c, { difficulty: 'hard' });
    for (let step = 0; step < 400; step++) {
      const acts = nextActions(c, s);
      if (!acts.length) break;
      apply(c, s, acts[Math.floor(rnd() * acts.length)], solveLab); explored++;
      const probe = structuredClone(s); exhaust(c, probe, solveLab);
      if (PILLARS.some((p) => !theoryFrom(c, probe)[p])) { err(`dead end after: ${s.log.map((l) => l.id).join(' > ')}`); break walks; }
    }
  }

  return { ok: errors.length === 0, errors, explored, stats };
}

export function validateAll(cases) {
  const out = cases.map((c) => validateCase(c));
  const ids = cases.map((c) => c.id);
  const errors = out.flatMap((r) => r.errors);
  if (new Set(ids).size !== ids.length) errors.push('duplicate case ids');
  for (const c of cases) for (const cf of c.carry || []) if (!ids.includes(cf.fromCase)) errors.push(`${c.id}: carry from unknown case ${cf.fromCase}`);
  return { ok: errors.length === 0, errors, results: out };
}
