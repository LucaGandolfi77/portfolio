/* Voci di Nebbia — validatore e risolutore dei casi.
   Dimostra, per ogni caso:
   - riferimenti coerenti e testi in italiano e inglese;
   - voci false sempre smentibili, voci vere sempre confermabili, nessun fatto
     che confermi e smentisca la stessa voce;
   - soluzione unica: i fatti della soluzione puntano al colpevole, ogni
     innocente ha un fatto che lo scagiona, nessun fatto scagiona il colpevole;
   - risolvibile entro il tempo per ogni difficoltà (percorso più breve);
   - nessun vicolo cieco: da qualunque stato raggiungibile, anche dopo scelte
     sbagliate (domande offensive, voci ripetute, prove fragili perdute),
     le prove necessarie restano ottenibili. */
import { newRun, meets, perform, costOf, clone, judge, SLOTS, DIFFICULTIES, available } from './run.js';

const KINDS = ['samples', 'facts', 'rumours'];

/** Generatore pseudo-casuale con seme (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function solved(cd, s) {
  return SLOTS.every((slot) => cd.solution[slot].some((f) => s.facts[f]));
}

/* ---------- controlli statici ---------- */

function checkText(node, path, errors) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((x, i) => checkText(x, `${path}[${i}]`, errors)); return; }
  if ('it' in node || 'en' in node) {
    for (const l of ['it', 'en']) {
      if (typeof node[l] !== 'string' || !node[l].trim()) errors.push(`${path}: missing ${l} text`);
    }
    return;
  }
  for (const [k, v] of Object.entries(node)) checkText(v, `${path}.${k}`, errors);
}

function staticChecks(cd, errors, warnings) {
  const ids = new Set();
  for (const k of KINDS) for (const id of Object.keys(cd[k] || {})) {
    if (ids.has(id)) errors.push(`duplicate id ${id}`);
    ids.add(id);
  }
  const actionIds = new Set();
  for (const a of cd.actions) {
    if (actionIds.has(a.id)) errors.push(`duplicate action ${a.id}`);
    actionIds.add(a.id);
  }
  const people = cd.people;
  const ref = (kind, id, where) => { if (!cd[kind]?.[id]) errors.push(`${where}: unknown ${kind} ${id}`); };
  for (const a of cd.actions) {
    const w = `action ${a.id}`;
    if (!['search', 'test', 'ask', 'special'].includes(a.type)) errors.push(`${w}: bad type`);
    if (a.type === 'ask') {
      if (!people[a.who]) errors.push(`${w}: unknown person ${a.who}`);
      if (!a.q || !a.a) errors.push(`${w}: ask needs q and a`);
      if (!['gentle', 'direct', 'evidence', 'rumour'].includes(a.style)) errors.push(`${w}: bad style`);
    } else if (!a.label || !a.t) errors.push(`${w}: needs label and t`);
    if (a.type === 'search' && !a.spot) errors.push(`${w}: search needs a scene spot`);
    if (a.type === 'test' && !['cast', 'micro', 'chroma', 'light'].includes(a.kind)) errors.push(`${w}: bad test kind`);
    if (a.type === 'test' && !a.how) warnings.push(`${w}: no "how it really works" note`);
    const n = a.needs || {};
    (n.samples || []).forEach((id) => ref('samples', id, w));
    (n.facts || []).concat(n.anyFacts || []).forEach((id) => ref('facts', id, w));
    (n.rumours || []).forEach((id) => ref('rumours', id, w));
    (n.done || []).concat(n.anyDone || [], n.notDone || []).forEach((id) => { if (!actionIds.has(id) && !cd.actions.find((x) => x.id === id)) errors.push(`${w}: unknown action ${id}`); });
    const g = a.gives || {};
    for (const k of KINDS) (g[k] || []).forEach((id) => ref(k, id, w));
  }
  for (const [fid, f] of Object.entries(cd.facts)) {
    for (const r of (f.confirms || []).concat(f.refutes || [])) ref('rumours', r, `fact ${fid}`);
    for (const p of (f.points || []).concat(f.clears || [])) if (!people[p]) errors.push(`fact ${fid}: unknown person ${p}`);
    for (const sl of f.slots || []) if (!SLOTS.includes(sl)) errors.push(`fact ${fid}: bad slot ${sl}`);
    const both = (f.confirms || []).filter((r) => (f.refutes || []).includes(r));
    if (both.length) errors.push(`fact ${fid} both confirms and refutes ${both}`);
  }
  // voci: niente contraddizioni, ogni voce risolvibile nel verso giusto
  for (const [rid, r] of Object.entries(cd.rumours)) {
    const conf = Object.entries(cd.facts).filter(([, f]) => (f.confirms || []).includes(rid)).map(([id]) => id);
    const ref2 = Object.entries(cd.facts).filter(([, f]) => (f.refutes || []).includes(rid)).map(([id]) => id);
    if (conf.length && ref2.length) errors.push(`rumour ${rid}: confirmed by ${conf} and refuted by ${ref2} (contradiction)`);
    if (r.truth && !conf.length) errors.push(`rumour ${rid} is true but no fact confirms it`);
    if (!r.truth && !ref2.length) errors.push(`rumour ${rid} is false but no fact refutes it`);
    if (r.from && !people[r.from]) errors.push(`rumour ${rid}: unknown source ${r.from}`);
  }
  // soluzione
  const sol = cd.solution;
  const suspects = Object.keys(people).filter((p) => people[p].suspect);
  if (!people[sol.culprit]?.suspect) errors.push(`solution culprit ${sol.culprit} is not a suspect`);
  for (const slot of SLOTS) {
    if (!sol[slot]?.length) errors.push(`solution has no ${slot} facts`);
    for (const fid of sol[slot] || []) {
      const f = cd.facts[fid];
      if (!f) { errors.push(`solution ${slot}: unknown fact ${fid}`); continue; }
      if (!(f.slots || []).includes(slot)) errors.push(`solution fact ${fid} is not tagged ${slot}`);
      if (!(f.points || []).includes(sol.culprit)) errors.push(`solution fact ${fid} does not point to the culprit`);
    }
  }
  for (const [fid, f] of Object.entries(cd.facts)) {
    if ((f.clears || []).includes(sol.culprit)) errors.push(`fact ${fid} clears the culprit (contradiction)`);
    // un fatto con un riquadro che punta solo a un innocente renderebbe la soluzione ambigua
    for (const sl of f.slots || []) {
      if (!sol[sl]?.includes(fid) && (f.points || []).length && !(f.points || []).includes(sol.culprit)) {
        warnings.push(`fact ${fid} (${sl}) points only to innocents`);
      }
    }
  }
  for (const p of suspects) {
    if (p === sol.culprit) continue;
    if (!Object.values(cd.facts).some((f) => (f.clears || []).includes(p))) errors.push(`innocent ${p} has no clearing fact`);
    if (!cd.wrong?.[p]) errors.push(`innocent ${p} has no wrong-accusation text`);
  }
  if (!cd.hints?.length) errors.push('no hints');
  for (const d of DIFFICULTIES) if (!(cd.hours?.[d] > 0)) errors.push(`no hours for ${d}`);
  checkText({ title: cd.title, tagline: cd.tagline, people: cd.people, intro: cd.intro, samples: cd.samples, rumours: cd.rumours, facts: cd.facts, actions: cd.actions, hints: cd.hints, tutorialSteps: cd.tutorialSteps, wrong: cd.wrong, resolve: cd.resolve, epilogue: cd.epilogue }, cd.id, errors);
}

/* ---------- ricerca ---------- */

/** Azioni utili a ottenere la soluzione (chiusura all'indietro). */
export function relevantActions(cd) {
  const needItems = new Set(SLOTS.flatMap((s) => cd.solution[s]));
  const needActions = new Set();
  let grew = true;
  while (grew) {
    grew = false;
    for (const a of cd.actions) {
      if (needActions.has(a.id)) continue;
      const g = a.gives || {};
      const gives = KINDS.flatMap((k) => g[k] || []);
      const isNeeded = gives.some((id) => needItems.has(id)) || [...needActions].some((nid) => {
        const b = cd.actions.find((x) => x.id === nid);
        return (b.needs?.done || []).concat(b.needs?.anyDone || []).includes(a.id);
      });
      if (!isNeeded) continue;
      needActions.add(a.id); grew = true;
      const n = a.needs || {};
      for (const id of [...(n.samples || []), ...(n.facts || []), ...(n.anyFacts || []), ...(n.rumours || [])]) needItems.add(id);
    }
  }
  // domande con prova: servono a riaprire chi si è chiuso
  const whos = new Set(cd.actions.filter((a) => needActions.has(a.id) && a.type === 'ask').map((a) => a.who));
  for (const a of cd.actions) if (a.type === 'ask' && a.style === 'evidence' && whos.has(a.who)) needActions.add(a.id);
  return cd.actions.filter((a) => needActions.has(a.id));
}

function keyOf(s) {
  return Object.keys(s.done).sort().join(',') + '|' + JSON.stringify(s.trust) + '|' + s.buzz;
}

/** Percorso più breve (in minuti) verso una soluzione completa. */
export function solve(cd, start, opts = {}) {
  const rel = relevantActions(cd);
  const s0 = clone(start);
  s0.timeLeft = opts.unlimited ? 1e9 : s0.timeLeft;
  const heap = [[0, s0, []]];
  const seen = new Map();
  let expanded = 0;
  while (heap.length) {
    heap.sort((a, b) => a[0] - b[0]);
    const [cost, s, path] = heap.shift();
    if (solved(cd, s)) return { cost, path, expanded };
    const k = keyOf(s);
    if (seen.has(k) && seen.get(k) <= cost) continue;
    seen.set(k, cost);
    if (++expanded > (opts.limit || 20000)) return null;
    for (const a of rel) {
      if (!meets(cd, s, a)) continue;
      const c = costOf(cd, s, a);
      if (c > s.timeLeft) continue;
      const n = clone(s);
      perform(cd, n, a.id);
      heap.push([cost + c, n, [...path, a.id]]);
    }
  }
  return null;
}

const STYLE_ORDER = { evidence: 0, gentle: 1, undefined: 1, direct: 3, rumour: 4 };

/** Chiusura monotona: esegue tutto ciò che si può, senza limiti di tempo,
    preferendo le azioni che non rovinano la fiducia. */
export function closure(cd, start) {
  const s = clone(start);
  s.timeLeft = 1e9;
  s.outcome = null;
  for (let guard = 0; guard < 500; guard++) {
    const avail = cd.actions.filter((a) => meets(cd, s, a));
    if (!avail.length) break;
    avail.sort((a, b) => (STYLE_ORDER[a.style] ?? 2) - (STYLE_ORDER[b.style] ?? 2));
    perform(cd, s, avail[0].id);
  }
  return s;
}

/** Validazione completa di un caso. */
export function validateCase(cd, opts = {}) {
  const errors = [];
  const warnings = [];
  staticChecks(cd, errors, warnings);
  const stats = {};
  if (errors.length) return { ok: false, errors, warnings, stats };

  // tutto ciò che è scritto deve essere raggiungibile
  // (chi torna da un caso precedente conta come ben disposto: alcune scorciatoie dipendono dalla memoria del paese)
  const warm = {};
  for (const p of Object.keys(cd.people)) if (cd.people[p].recurring) warm[p] = { trust: 3 };
  const all = closure(cd, newRun(cd, { difficulty: 'easy', town: warm }));
  const everDone = new Set(Object.keys(all.done));
  for (const k of KINDS) for (const id of Object.keys(cd[k])) if (!all[k][id]) {
    (cd.facts[id] && SLOTS.some((sl) => cd.solution[sl].includes(id)) ? errors : warnings).push(`${k} ${id} is never obtainable`);
  }
  if (!solved(cd, all)) errors.push('full exploration does not reach a solution');

  // percorso più breve per ogni difficoltà
  for (const d of DIFFICULTIES) {
    const r = solve(cd, newRun(cd, { difficulty: d }));
    if (!r) { errors.push(`not solvable within ${d} budget`); continue; }
    stats[d] = { minMinutes: r.cost, budget: cd.hours[d] * 60, path: r.path };
    if (d === 'hard' && r.cost > cd.hours[d] * 60 * 0.8) warnings.push(`hard budget leaves under 20% slack (${r.cost}/${cd.hours[d] * 60})`);
  }
  // anche con tutte le prove fragili perdute
  const worst = newRun(cd, { difficulty: 'normal' });
  worst.buzz = 99;
  for (const k of KINDS) for (const [id, def] of Object.entries(cd[k])) if (typeof def.fragile === 'number') worst.lost[id] = true;
  if (!solve(cd, worst, { unlimited: true })) errors.push('not solvable once fragile evidence is lost');

  // memoria del paese: chi torna da un caso precedente può arrivare già offeso
  const recurring = Object.keys(cd.people).filter((p) => cd.people[p].recurring);
  if (recurring.length) {
    const cold = {};
    for (const p of recurring) cold[p] = { trust: 0, scarred: true };
    for (const d of DIFFICULTIES) {
      if (!solve(cd, newRun(cd, { difficulty: d, town: cold }))) errors.push(`not solvable within ${d} budget when returning people start at trust 0`);
    }
  }

  // vicoli ciechi: passeggiate casuali con scelte anche pessime
  const walks = opts.walks ?? 400;
  const rand = rng(opts.seed ?? 1234);
  let states = 0;
  for (let w = 0; w < walks; w++) {
    const d = DIFFICULTIES[w % 3];
    const s = newRun(cd, { difficulty: d });
    const nasty = rand() < 0.5; // metà delle partite preferisce domande offensive e voci
    for (let step = 0; step < 60; step++) {
      const av = available(cd, s);
      if (!av.length) break;
      let pool = av;
      if (nasty) {
        const bad = av.filter((a) => a.style === 'rumour' || a.style === 'direct');
        if (bad.length && rand() < 0.7) pool = bad;
      }
      const a = pool[Math.floor(rand() * pool.length)];
      perform(cd, s, a.id);
      everDone.add(a.id);
      states++;
      if (w % 4 === 0 || step % 3 === 0) {
        const c = closure(cd, s);
        if (!solved(cd, c)) {
          errors.push(`dead end after: ${s.log.join(' > ')}`);
          return { ok: false, errors, warnings, stats };
        }
      }
      if (rand() < 0.04) break;
    }
    // l'accusa è sempre possibile e quella giusta viene riconosciuta
    const c = closure(cd, s);
    const pick = { culprit: cd.solution.culprit };
    for (const slot of SLOTS) pick[slot] = cd.solution[slot].find((f) => c.facts[f]);
    if (!judge(cd, c, pick).correct) errors.push('correct accusation not recognised');
  }
  for (const a of cd.actions) if (!everDone.has(a.id)) warnings.push(`action ${a.id} is never reachable`);
  stats.walks = walks;
  stats.states = states;
  return { ok: errors.length === 0, errors, warnings, stats };
}

/** Partita automatica: segue il percorso più breve e accusa. */
export function autoplay(cd, difficulty = 'normal', town) {
  const s = newRun(cd, { difficulty, town });
  const r = solve(cd, s);
  if (!r) return { ok: false, s };
  for (const id of r.path) perform(cd, s, id);
  const pick = { culprit: cd.solution.culprit };
  for (const slot of SLOTS) pick[slot] = cd.solution[slot].find((f) => s.facts[f]);
  return { ok: judge(cd, s, pick).correct, s, pick, path: r.path };
}
