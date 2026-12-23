/* Fuori Campo — investigation engine. Pure logic, no DOM: browser, validator and tests share it.
   A case is data (js/cases/*.js). Knowledge only grows, so nothing can be lost; what can be spent is
   "takes" (ciak), burned by reconstructions that do not hold, and a witness's patience. */

export const DIFFICULTY = {
  easy:   { takes: 5, patience: 3, highlight: true,  feedback: 'pages', hintCost: 0 },
  normal: { takes: 3, patience: 2, highlight: true,  feedback: 'count', hintCost: 1 },
  hard:   { takes: 2, patience: 1, highlight: false, feedback: 'none',  hintCost: 1 }
};
export const tr = (t, lang) => t == null ? '' : typeof t === 'string' ? t : (t[lang] ?? t.it ?? t.en ?? '');
const push = (a, v) => { if (v == null || a.includes(v)) return false; a.push(v); return true; };
const all = (have, need) => (need || []).every((x) => have.includes(x));

/** past: { caseId: { result: 'true'|'staged'|'lost' } } from earlier cases; facts can depend on it. */
export function createState(c, { difficulty = 'normal', past = {} } = {}) {
  const d = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  const s = { caseId: c.id, difficulty, takes: d.takes, takesMax: d.takes, finds: [], details: [], labs: [], facts: [], words: [], heard: [], revealed: [], broken: [],
    stamps: {}, patience: {}, script: {}, wrongStops: 0, burned: 0, hints: 0, status: 'open', result: null, seen: [], intro: false, past: Object.fromEntries(Object.entries(past).map(([k, v]) => [k, v.result || v])) };
  for (const w of c.startWords || []) push(s.words, w);
  for (const p of c.pastFacts || []) if (s.past[p.case] === p.result) gain(c, s, [p.fact]);
  return s;
}
/** Adds facts and the words they carry; returns the ids that were new. */
export function gain(c, s, ids) {
  const out = [];
  for (const id of ids || []) {
    const f = c.facts[id]; if (!f || !push(s.facts, id)) continue;
    out.push(id); for (const w of f.words || []) push(s.words, w);
  }
  if (out.length) s.patience = {};          // something new to say: everybody comes back from their break
  return out;
}
export const canFind = (c, s, f) => all(s.facts, f.needs);
export const canLab = (c, s, l) => (Array.isArray(l.find) ? l.find : [l.find]).every((x) => s.finds.includes(x)) && all(s.facts, l.needs) && (!l.detail || s.details.includes(l.detail));
export function canHear(c, s, id) { const t = c.talk[id]; return !!t && (!t.hidden || s.revealed.includes(id)) && all(s.facts, t.needs) && !(t.unless || []).some((f) => s.facts.includes(f)); }

export function examine(c, s, id) {
  const f = c.finds.find((x) => x.id === id);
  if (!f || s.status !== 'open' || !canFind(c, s, f)) return { ok: false };
  const first = push(s.finds, id); for (const w of f.words || []) push(s.words, w);
  return { ok: true, first, find: f, facts: gain(c, s, f.gives) };
}
/** The detail on the back, under, inside: seen only by turning the object over (or reading to the end). */
export function detail(c, s, id) {
  const f = c.finds.find((x) => x.id === id);
  if (!f || !f.detail || !s.finds.includes(id) || s.status !== 'open') return { ok: false };
  const first = push(s.details, id); return { ok: true, first, facts: gain(c, s, f.detail.gives) };
}
export function lab(c, s, id, solved = true) {
  const l = c.labs.find((x) => x.id === id);
  if (!l || s.status !== 'open' || !canLab(c, s, l)) return { ok: false };
  if (!solved) return { ok: false, reason: 'wrong', lab: l };
  const first = push(s.labs, id); return { ok: true, first, lab: l, facts: gain(c, s, l.gives) };
}
export function stamp(c, s, id, v) { if (s.status !== 'open' || !s.finds.includes(id)) return false; if (v) s.stamps[id] = v; else delete s.stamps[id]; return true; }
export function hear(c, s, id) {
  if (s.status !== 'open' || !canHear(c, s, id)) return { ok: false };
  const t = c.talk[id], first = push(s.heard, id); for (const w of t.words || []) push(s.words, w);
  return { ok: true, first, line: t, facts: gain(c, s, t.gives) };
}
export const onBreak = (c, s, who) => (s.patience[who] || 0) >= DIFFICULTY[s.difficulty].patience;
/** «Stop!»: put a fact against something a person said. */
export function stop(c, s, id, fact) {
  const t = c.talk[id];
  if (s.status !== 'open' || !t || !s.heard.includes(id) || !s.facts.includes(fact)) return { ok: false, reason: 'unavailable' };
  if (s.broken.includes(id)) return { ok: true, already: true, line: t, facts: [] };
  if (onBreak(c, s, t.who)) return { ok: false, reason: 'break' };
  if ((t.contradictedBy || []).includes(fact)) {
    push(s.broken, id); for (const r of t.reveals || []) push(s.revealed, r);
    return { ok: true, line: t, facts: gain(c, s, t.breakGives) };
  }
  s.wrongStops++; s.patience[t.who] = (s.patience[t.who] || 0) + 1;
  return { ok: false, reason: 'wrong', onBreak: onBreak(c, s, t.who) };
}

/* ---- the true script ---- */
export const pageOpen = (c, s, p) => all(s.facts, p.needs);
export function fill(c, s, page, slot, value) { if (s.status !== 'open') return; (s.script[page] ||= {})[slot] = value; }
export const keyFinds = (c, s) => c.finds.filter((f) => f.nature && s.finds.includes(f.id));
export function scriptReady(c, s) {
  return c.script.pages.every((p) => s.script[p.id]?.proof && Object.keys(p.blanks).every((b) => s.script[p.id][b])) && c.finds.filter((f) => f.nature && f.key !== false).every((f) => s.stamps[f.id]);
}
export function checkScript(c, s) {
  const pages = {}; let staged = true;
  for (const p of c.script.pages) {
    const v = s.script[p.id] || {}, blanks = {};
    for (const [b, q] of Object.entries(p.blanks)) { blanks[b] = [].concat(q.answer).includes(v[b]); if (![].concat(q.staged ?? q.answer).includes(v[b])) staged = false; }
    pages[p.id] = { blanks, proof: (p.proof || []).includes(v.proof), ok: Object.values(blanks).every(Boolean) && (p.proof || []).includes(v.proof) };
  }
  const stamps = {}; for (const f of c.finds) if (f.nature && f.key !== false) stamps[f.id] = s.stamps[f.id] === f.nature;
  const wrongPages = Object.values(pages).filter((p) => !p.ok).length, wrongStamps = Object.values(stamps).filter((x) => !x).length;
  return { pages, stamps, wrongPages, wrongStamps, correct: !wrongPages && !wrongStamps, staged: staged && wrongPages > 0 };
}
/** Hand the pages to the magistrate. result: 'true', 'staged' (accepted, and wrong), or null with a take burned. */
export function submit(c, s) {
  if (s.status !== 'open' || !scriptReady(c, s)) return { ok: false };
  const r = checkScript(c, s);
  if (r.correct) { s.status = 'closed'; s.result = 'true'; return { ok: true, result: 'true', ...r }; }
  if (r.staged) { s.status = 'closed'; s.result = 'staged'; return { ok: true, result: 'staged', ...r }; }
  s.takes--; s.burned++;
  if (s.takes <= 0) { s.status = 'closed'; s.result = 'lost'; }
  return { ok: true, result: s.result, feedback: DIFFICULTY[s.difficulty].feedback, ...r };
}
/** 3 = "Buona!", 2 = "Riserva", 1 = "Salvata al montaggio". */
export const grade = (s) => s.result !== 'true' ? 0 : Math.max(1, 3 - s.burned - Math.floor((s.wrongStops + s.hints) / 3));

/* ---- solver, used by hints, validator and automated play ---- */
export function nextActions(c, s) {
  const out = [];
  for (const id of s.heard) if (!s.broken.includes(id)) { const f = (c.talk[id].contradictedBy || []).find((x) => s.facts.includes(x)); if (f) out.push({ type: 'stop', id, fact: f }); }
  for (const f of c.finds) if (s.finds.includes(f.id) && f.detail && !s.details.includes(f.id)) out.push({ type: 'detail', id: f.id });
  for (const l of c.labs) if (!s.labs.includes(l.id) && canLab(c, s, l)) out.push({ type: 'lab', id: l.id });
  for (const f of c.finds) if (!s.finds.includes(f.id) && canFind(c, s, f)) out.push({ type: 'examine', id: f.id });
  for (const id of Object.keys(c.talk)) if (!s.heard.includes(id) && canHear(c, s, id)) out.push({ type: 'hear', id });
  return out;
}
export function apply(c, s, a) {
  return { examine: () => examine(c, s, a.id), detail: () => detail(c, s, a.id), lab: () => lab(c, s, a.id), hear: () => hear(c, s, a.id), stop: () => stop(c, s, a.id, a.fact) }[a.type]();
}
export function exhaust(c, s) { const done = []; for (let i = 0; i < 900; i++) { const n = nextActions(c, s)[0]; if (!n) break; apply(c, s, n); done.push(n); } return done; }
export function solution(c, s, staged = false) {
  const o = {}; for (const p of c.script.pages) { o[p.id] = { proof: p.proof.find((f) => s.facts.includes(f)) || null }; for (const [b, q] of Object.entries(p.blanks)) o[p.id][b] = [].concat(staged ? q.staged ?? q.answer : q.answer)[0]; } return o;
}
export function solve(c, s, staged = false) { s.script = solution(c, s, staged); for (const f of c.finds) if (f.nature) s.stamps[f.id] = f.nature; return submit(c, s); }
/** What to do next: an unexplored lead that matters, or the page of the script to think about again. */
export function hint(c, s) {
  const need = new Set(c.script.pages.flatMap((p) => [...p.proof.slice(0, 1), ...Object.values(p.blanks).map((b) => [].concat(b.answer)[0])]));
  const lacking = [...need].filter((x) => !s.facts.includes(x) && !s.words.includes(x)), acts = nextActions(c, s);
  if (lacking.length && acts.length) {
    // the first action whose consequences, followed to the end, are needed for something still missing
    const useful = acts.filter((a) => { const p = structuredClone(s); const skip = JSON.stringify(a); for (let i = 0; i < 900; i++) { const n = nextActions(c, p).find((x) => JSON.stringify(x) !== skip && !(x.type === a.type && x.id === a.id)); if (!n) break; apply(c, p, n); } return lacking.some((x) => !p.facts.includes(x) && !p.words.includes(x)); });
    return { ...(useful[0] || acts[0]) };
  }
  const st = c.finds.find((f) => f.nature && f.key !== false && s.finds.includes(f.id) && s.stamps[f.id] !== f.nature); 
  const r = checkScript(c, s), pg = c.script.pages.find((p) => !r.pages[p.id].ok);
  if (pg) return { type: 'page', id: pg.id };
  if (st) return { type: 'stamp', id: st.id };
  return { type: 'submit' };
}
