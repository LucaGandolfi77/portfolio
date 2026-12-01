/*
 * EMICICLO · Motore di Simulazione Voti & Decreti (400 Seggi)
 * -------------------------------------------------------------
 * Simula il voto nominale o segreto di tutti i 400 deputati sulla base di:
 *   - tasso di presenza reale del gruppo (attendance)
 *   - coesione interna reale (cohesion)
 *   - allineamento tematico tra gruppo e provvedimento + emendamenti
 *   - ruolo nella coalizione, questione di fiducia e voto segreto (franchi tiratori)
 */
import { MAJORITY_THRESHOLD, TOPICS, cosineSim } from "./model.js";

export const AMENDMENTS = [
  { id: "welfare-boost",  label: "+Welfare e Sanità",      delta: { lavoro: 0.35, economia: -0.20 } },
  { id: "tax-cut",        label: "+Taglio Fiscale Imprese", delta: { economia: 0.35, lavoro: -0.15 } },
  { id: "green-clause",   label: "+Clausola Transizione",  delta: { ambiente: 0.40, economia: -0.10 } },
  { id: "security-tight", label: "+Stretta Sicurezza",     delta: { diritti: -0.40, istituzioni: 0.25 } },
  { id: "civil-rights",   label: "+Tutela Diritti Civili", delta: { diritti: 0.40, istituzioni: -0.10 } },
  { id: "federal-auton",  label: "+Autonomia Territori",   delta: { istituzioni: 0.35 } }
];

function createRng(seed) {
  let s = (seed >>> 0) || 133742;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Applica gli emendamenti selezionati ai pesi tematici dell'atto.
 */
export function applyAmendments(baseWeights, amendmentIds = []) {
  const weights = { economia: 0, lavoro: 0, ambiente: 0, istituzioni: 0, diritti: 0, ...baseWeights };
  for (const id of amendmentIds) {
    const am = AMENDMENTS.find((a) => a.id === id);
    if (!am) continue;
    for (const t of TOPICS) {
      if (am.delta[t]) {
        weights[t] = Math.max(-1, Math.min(1, Number((weights[t] + am.delta[t]).toFixed(2))));
      }
    }
  }
  return weights;
}

/**
 * Simula una votazione completa sui 400 seggi della Camera dei Deputati.
 * @param {object} state
 * @param {object} act - { id, type, title, topic, topicWeights, realOutcome? }
 * @param {object} options - { secretVote, confidenceVote, amendmentIds, seed }
 */
export function simulateChamberVote(state, act, options = {}) {
  const secretVote = !!options.secretVote;
  const confidenceVote = !!options.confidenceVote && act.type !== "COST";
  const amendmentIds = confidenceVote ? [] : (options.amendmentIds || []);
  const effectiveWeights = applyAmendments(act.topicWeights, amendmentIds);
  const rng = createRng(options.seed ?? (state.turn * 9973 + Date.now()));

  const seatVotes = []; // length 400: { groupId, abbr, color, vote: "fav"|"con"|"ast"|"abs", rebel: bool }
  const byGroup = [];

  let fav = 0;
  let con = 0;
  let ast = 0;
  let abs = 0;
  let rebels = 0;

  for (const g of state.groups) {
    const role = state.coalition[g.id] || "opp";
    const isGov = role === "gov";
    const isExt = role === "ext";

    // Presenza in Aula (la fiducia porta i gruppi di maggioranza al 96%)
    let att = g.attendance;
    if (confidenceVote && isGov) att = Math.max(att, 0.96);
    else if (act.type === "DL" && isGov) att = Math.min(0.95, att + 0.05);

    // Affinità del gruppo col testo dell'atto (-1 .. +1)
    const sim = cosineSim(g.topicVector, effectiveWeights);

    // Spinta politica da ruolo di coalizione
    let bias = 0;
    if (isGov) {
      bias = confidenceVote ? 1.15 : (secretVote ? 0.35 : 0.62);
    } else if (isExt) {
      bias = 0.18;
    } else {
      bias = confidenceVote ? -0.95 : -0.30;
    }

    // Bonus se l'atto onora una promessa di coalizione per questo gruppo
    const hasDeal = state.deals.some((d) => d.groupId === g.id && d.topic === act.topic);
    if (hasDeal) bias += 0.35;

    const groupScore = sim * 0.65 + bias;
    const expectedLine = groupScore >= 0.12 ? "fav" : (groupScore <= -0.10 ? "con" : "ast");

    // Disciplina di gruppo: crolla nel voto segreto (franchi tiratori!)
    let discipline = g.cohesion;
    if (confidenceVote && isGov) discipline = 0.98;
    else if (secretVote) discipline = Math.max(0.52, g.cohesion - 0.24);

    let gFav = 0, gCon = 0, gAst = 0, gAbs = 0;

    for (let i = 0; i < g.seats; i++) {
      if (rng() > att) {
        abs++;
        gAbs++;
        seatVotes.push({ groupId: g.id, abbr: g.abbr, color: g.color, vote: "abs", rebel: false });
        continue;
      }

      let vote = expectedLine;
      let rebel = false;

      if (rng() > discipline) {
        // Voto dissidente / franco tiratore
        rebel = true;
        rebels++;
        if (expectedLine === "fav") {
          vote = (secretVote || rng() < 0.6) ? "con" : "ast";
        } else if (expectedLine === "con") {
          vote = rng() < 0.5 ? "fav" : "ast";
        } else {
          vote = rng() < 0.5 ? "fav" : "con";
        }
      }

      if (vote === "fav") { fav++; gFav++; }
      else if (vote === "con") { con++; gCon++; }
      else { ast++; gAst++; }

      seatVotes.push({ groupId: g.id, abbr: g.abbr, color: g.color, vote, rebel });
    }

    byGroup.push({
      id: g.id,
      abbr: g.abbr,
      name: g.name,
      color: g.color,
      role,
      seats: g.seats,
      expectedLine,
      fav: gFav,
      con: gCon,
      ast: gAst,
      abs: gAbs
    });
  }

  const present = fav + con + ast;
  const quorumOk = present >= MAJORITY_THRESHOLD;

  // Alla Camera dei Deputati gli astenuti non si computano tra i votanti ai fini della maggioranza semplice (art. 48 Reg. Camera),
  // ma concorrono al numero legale!
  const majorityNeeded = act.type === "COST"
    ? MAJORITY_THRESHOLD
    : Math.floor((fav + con) / 2) + 1;

  const passed = quorumOk && (act.type === "COST" ? fav >= MAJORITY_THRESHOLD : fav > con);

  return {
    actTitle: act.title,
    actType: act.type,
    actNumber: act.number || "CUSTOM",
    topic: act.topic,
    secretVote,
    confidenceVote,
    amendmentIds,
    fav,
    con,
    ast,
    abs,
    present,
    quorumOk,
    majorityNeeded,
    passed,
    rebels,
    govCrisis: confidenceVote && !passed,
    realOutcome: act.realOutcome || null,
    byGroup,
    seatVotes
  };
}

/**
 * Applica gli effetti politici del voto allo stato della legislatura.
 */
export function applyVoteOutcome(state, result) {
  if (result.passed) {
    state.passedCount++;
    state.stability = Math.min(100, state.stability + (result.confidenceVote ? 2 : 5));
    // Soddisfa eventuali promesse di coalizione su questa materia
    state.deals = state.deals.filter((d) => d.topic !== result.topic);
  } else {
    state.failedCount++;
    state.stability = Math.max(0, state.stability - (result.govCrisis ? 60 : 14));
  }

  if (result.confidenceVote) {
    state.tension = Math.min(100, state.tension + 15);
  } else {
    state.tension = Math.max(0, state.tension - 3);
  }

  if (result.govCrisis || state.stability <= 0) {
    state.govFallen = true;
  }

  // Scadono le promesse non mantenute
  for (const d of state.deals) {
    if (state.turn >= d.expiresTurn) {
      state.stability = Math.max(0, state.stability - 8);
    }
  }
  state.deals = state.deals.filter((d) => state.turn < d.expiresTurn);

  state.history.unshift({
    turn: state.turn,
    title: result.actTitle,
    type: result.actType,
    fav: result.fav,
    con: result.con,
    ast: result.ast,
    passed: result.passed,
    govCrisis: result.govCrisis
  });

  state.turn++;
}
