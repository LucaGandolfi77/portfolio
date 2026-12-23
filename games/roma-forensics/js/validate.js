/* Proves that a case is complete, reachable, solvable and fair. Used by the tests and tools/validate.mjs.
   Claims, so contradictions are checked and not just asserted:
     { who, where, from, to, all: true }  continuously there (an alibi)
     { who, where, from, to }             seen there at some moment of the interval
     { thing, value }                     a property; two different values cannot both be true */
import * as E from './engine.js';
export function clash(a, b) {
  if (!a || !b) return false;
  if (a.thing || b.thing) return !!a.thing && a.thing === b.thing && a.value !== b.value;
  if (a.who !== b.who) return false;
  if (a.where === b.where) return !!a.never !== !!b.never && a.from <= b.to && b.from <= a.to;
  if (a.never || b.never) return false;
  if (a.all && b.all) return a.from < b.to && b.from < a.to;
  if (!a.all && !b.all) return false;
  const [x, y] = a.all ? [a, b] : [b, a]; return y.from >= x.from && y.to <= x.to;
}
const two = (t) => t && ['it', 'en'].every((l) => typeof t[l] === 'string' && t[l].trim());
export function validate(c, { walks = 25, labTypes = null } = {}) {
  const bad = [], err = (m) => bad.push(`${c.id}: ${m}`), F = c.facts, W = c.words, T = c.talk;
  const facts = (where, ids) => { for (const f of ids || []) if (!F[f]) err(`${where} -> unknown fact ${f}`); };
  const words = (where, ids) => { for (const w of ids || []) if (!W[w]) err(`${where} -> unknown word ${w}`); };
  for (const k of ['title', 'film', 'place', 'brief']) if (!two(c[k])) err(`${k} needs it+en`);
  for (const p of c.suspects) if (!c.people[p]) err(`suspect ${p} unknown`);
  for (const f of c.finds) {
    if (!two(f.name) || !two(f.desc)) err(`find ${f.id} text`); facts(`find ${f.id}`, [...(f.gives || []), ...(f.needs || []), ...(f.detail?.gives || [])]); words(`find ${f.id}`, f.words);
    if (!f.noise && !f.gives && !f.detail && !f.words && !c.labs.some((l) => [].concat(l.find).includes(f.id))) err(`find ${f.id} leads nowhere and is not marked noise`);
    if (f.nature && !(f.natureBy || []).length) err(`find ${f.id}: no fact tells real from staged`); facts(`find ${f.id} natureBy`, f.natureBy);
  }
  for (const l of c.labs) { facts(`lab ${l.id}`, [...(l.gives || []), ...(l.needs || [])]); for (const x of [].concat(l.find)) if (!c.finds.some((f) => f.id === x)) err(`lab ${l.id}: unknown find ${x}`); if (!two(l.name)) err(`lab ${l.id} name`); if (labTypes) { const m = labTypes[l.type]?.valid?.(l.params); if (!labTypes[l.type]) err(`lab ${l.id}: unknown type ${l.type}`); else if (m) err(`lab ${l.id}: ${m}`); } }
  for (const [id, f] of Object.entries(F)) { if (!two(f)) err(`fact ${id} text`); words(`fact ${id}`, f.words); for (const x of f.excludes || []) if (!c.suspects.includes(x)) err(`fact ${id} excludes ${x}`); }
  for (const [id, w] of Object.entries(W)) { if (!two(w)) err(`word ${id} text`); if (!w.kind) err(`word ${id} kind`); }
  for (const [id, t] of Object.entries(T)) {
    if (!c.people[t.who]) err(`line ${id}: unknown speaker ${t.who}`); if (!two(t)) err(`line ${id} text`); if (!two(t.q)) err(`line ${id} topic`); facts(`line ${id}`, [...(t.gives || []), ...(t.needs || []), ...(t.unless || []), ...(t.contradictedBy || []), ...(t.breakGives || [])]); words(`line ${id}`, t.words);
    for (const r of t.reveals || []) if (!T[r]?.hidden) err(`line ${id} reveals ${r}, which must be hidden`);
    if (t.lie) { if (!(t.contradictedBy || []).length) err(`lie ${id} cannot be stopped`); if (!two(t.broken)) err(`lie ${id} has no reaction`); if (!t.claim) err(`lie ${id} needs a claim`); for (const f of t.contradictedBy || []) if (F[f] && !clash(t.claim, F[f].claim)) err(`lie ${id} and fact ${f} do not actually clash`); }
    else if (t.contradictedBy) err(`line ${id} can be stopped but is not a lie`);
    if (t.hidden && !Object.values(T).some((x) => (x.reveals || []).includes(id))) err(`hidden line ${id} never revealed`);
    if (!t.lie && t.claim) for (const [fid, f] of Object.entries(F)) if (clash(t.claim, f.claim) && !f.untrue) err(`honest line ${id} clashes with ${fid}`);
  }
  const claims = Object.entries(F).filter(([, f]) => f.claim && !f.untrue);
  claims.forEach(([a, x], i) => claims.slice(i + 1).forEach(([b, y]) => { if (clash(x.claim, y.claim)) err(`facts ${a} and ${b} contradict each other`); }));
  let differ = false;
  for (const p of c.script.pages) {
    if (!two(p.text) || !two(p.hint)) err(`page ${p.id} text/hint`); facts(`page ${p.id}`, p.proof); if (!p.proof?.length) err(`page ${p.id} has no proof`);
    for (const [b, q] of Object.entries(p.blanks)) { words(`page ${p.id}.${b}`, [].concat(q.answer, q.staged ?? [])); for (const w of [].concat(q.answer, q.staged ?? [])) if (W[w] && W[w].kind !== q.kind) err(`page ${p.id}.${b}: ${w} is not a ${q.kind}`); if (q.staged && q.staged !== q.answer) differ = true; for (const l of ['it', 'en']) if (!p.text[l].includes(`{${b}}`)) err(`page ${p.id}.${b} missing in ${l} text`); }
  }
  if (!differ) err('the staged version equals the true one');
  // every past the player can arrive with
  const keys = [...new Set((c.pastFacts || []).map((p) => p.case))], pasts = []; for (let m = 0; m < 1 << keys.length; m++) pasts.push(Object.fromEntries(keys.map((k, i) => [k, { result: m & (1 << i) ? 'true' : 'staged' }])));
  for (const past of pasts) {
    const tag = JSON.stringify(past), s = E.createState(c, { difficulty: 'hard', past }); E.exhaust(c, s);
    for (const f of c.finds) if (!s.finds.includes(f.id)) err(`find ${f.id} unreachable ${tag}`);
    for (const l of c.labs) if (!s.labs.includes(l.id)) err(`lab ${l.id} unreachable ${tag}`);
    for (const [id, t] of Object.entries(T)) if (!s.heard.includes(id) && !t.unless && !(t.needs || []).some((f) => (c.pastFacts || []).some((p) => p.fact === f))) err(`line ${id} unreachable ${tag}`);
    for (const id of Object.keys(F)) if (!s.facts.includes(id) && !(c.pastFacts || []).some((p) => p.fact === id)) err(`fact ${id} unreachable ${tag}`);
    for (const id of Object.keys(W)) if (!s.words.includes(id)) err(`word ${id} unreachable ${tag}`);
    for (const p of c.script.pages) for (const [b, q] of Object.entries(p.blanks)) { const n = s.words.filter((w) => W[w].kind === q.kind).length; if (n < 3) err(`page ${p.id}.${b}: only ${n} words to choose from`); }
    const culprits = new Set(c.script.pages.flatMap((p) => Object.values(p.blanks).filter((q) => q.kind === 'person').map((q) => [].concat(q.answer)[0].replace(/^w_/, ''))));
    for (const x of c.suspects) { const out = s.facts.some((f) => (F[f].excludes || []).includes(x)); if (!culprits.has(x) && !out) err(`${x} is never cleared by any fact`); if (culprits.has(x) && x === c.culprit && out) err(`a fact clears the culprit ${x}`); }
    const w = structuredClone(s); if (E.solve(c, s).result !== 'true') err(`solution rejected ${tag}`); if (E.solve(c, w, true).result !== 'staged') err(`staged version not accepted ${tag}`);
  }
  // random order never leads to a dead end, and hints always reach the solution
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < walks; i++) { const s = E.createState(c, { difficulty: 'hard' }); for (let k = 0; k < 900; k++) { const a = E.nextActions(c, s); if (!a.length) break; const r = E.apply(c, s, a[Math.floor(rnd() * a.length)]); if (!r.ok) { err(`random walk stuck on ${JSON.stringify(a[0])}`); break; } } if (E.solve(c, s).result !== 'true') { err('random order reaches a dead end'); break; } }
  { const s = E.createState(c, { difficulty: 'easy' }); let k = 0; for (; k < 400; k++) { const h = E.hint(c, s); if (h.type === 'submit') break; if (h.type === 'page') s.script[h.id] = E.solution(c, s)[h.id]; else if (h.type === 'stamp') s.stamps[h.id] = c.finds.find((f) => f.id === h.id).nature; else E.apply(c, s, h); } for (const f of c.finds) if (f.nature && !s.finds.includes(f.id)) E.examine(c, s, f.id), s.stamps[f.id] = f.nature; if (k >= 400 || E.submit(c, s).result !== 'true') err(`following every hint does not solve the case (${k} hints)`); }
  return bad;
}
