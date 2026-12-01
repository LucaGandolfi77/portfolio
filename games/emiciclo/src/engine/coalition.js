/*
 * EMICICLO · Motore Alleanze, Coalizioni e Stabilità del Governo
 * ----------------------------------------------------------------
 * Calcola affinità tra gruppi usando la matrice di co-voto reale di dati.camera.it
 * (70%) + similarità tematica sugli assi (30%), verifica soglia 201 e gestisce trattative.
 */
import { MAJORITY_THRESHOLD, cosineSim } from "./model.js";

/**
 * Restituisce l'affinità (0..100%) tra due gruppi parlamentari.
 */
export function groupAffinity(state, groupIdA, groupIdB) {
  if (groupIdA === groupIdB) return 100;
  const gA = state.groups.find((g) => g.id === groupIdA);
  const gB = state.groups.find((g) => g.id === groupIdB);
  if (!gA || !gB) return 50;

  const coVote = state.coVoteMatrix?.[groupIdA]?.[groupIdB];
  const topicSim = (cosineSim(gA.topicVector, gB.topicVector) + 1) * 0.5; // 0..1

  const blended = typeof coVote === "number"
    ? 0.70 * coVote + 0.30 * topicSim
    : topicSim;

  return Math.max(0, Math.min(100, Math.round(blended * 100)));
}

/**
 * Somma i seggi di Governo ("gov"), Appoggio Esterno ("ext") e Opposizione ("opp").
 */
export function getCoalitionSummary(state) {
  let govSeats = 0;
  let extSeats = 0;
  let oppSeats = 0;
  const govGroups = [];
  const extGroups = [];
  const oppGroups = [];

  for (const g of state.groups) {
    const role = state.coalition[g.id] || "opp";
    if (role === "gov") {
      govSeats += g.seats;
      govGroups.push(g);
    } else if (role === "ext") {
      extSeats += g.seats;
      extGroups.push(g);
    } else {
      oppSeats += g.seats;
      oppGroups.push(g);
    }
  }

  // Coesione interna della coalizione di governo (media ponderata delle affinità a coppie)
  let pairSum = 0;
  let pairWeight = 0;
  for (let i = 0; i < govGroups.length; i++) {
    for (let j = i + 1; j < govGroups.length; j++) {
      const w = govGroups[i].seats + govGroups[j].seats;
      pairSum += groupAffinity(state, govGroups[i].id, govGroups[j].id) * w;
      pairWeight += w;
    }
  }
  const internalHarmony = pairWeight > 0 ? Math.round(pairSum / pairWeight) : (govGroups.length ? 92 : 0);

  return {
    govSeats,
    extSeats,
    oppSeats,
    effectiveMajoritySeats: govSeats + extSeats,
    hasAbsoluteMajority: govSeats >= MAJORITY_THRESHOLD,
    hasEffectiveMajority: (govSeats + extSeats) >= MAJORITY_THRESHOLD,
    internalHarmony,
    govGroups,
    extGroups,
    oppGroups
  };
}

/**
 * Cambia il ruolo di un gruppo ("gov" | "ext" | "opp") verificando la compatibilità.
 * In modalità legislatura, un gruppo con affinità < 32% verso i partner di governo
 * richiede una trattativa ("deal") per entrare in maggioranza.
 */
export function setGroupRole(state, groupId, targetRole, forceDeal = false) {
  const target = state.groups.find((g) => g.id === groupId);
  if (!target) return { ok: false, reason: "Gruppo non trovato" };

  if (targetRole === "gov" && state.mode === "legislatura") {
    const { govGroups } = getCoalitionSummary(state);
    const others = govGroups.filter((g) => g.id !== groupId);
    if (others.length > 0) {
      let minAff = 100;
      for (const o of others) {
        const aff = groupAffinity(state, groupId, o.id);
        if (aff < minAff) minAff = aff;
      }
      if (minAff < 28 && !forceDeal) {
        return {
          ok: false,
          needsDeal: true,
          minAffinity: minAff,
          reason: `${target.abbr} ha bassa affinità (${minAff}%) con la maggioranza attuale: offri un accordo programmatico!`
        };
      }
    }
  }

  state.coalition[groupId] = targetRole;
  return { ok: true, role: targetRole };
}

/**
 * Offre una promessa programmatica su una materia per portare un gruppo in maggioranza.
 */
export function makeCoalitionDeal(state, groupId, topic) {
  state.coalition[groupId] = "gov";
  state.deals = state.deals.filter((d) => d.groupId !== groupId);
  state.deals.push({
    groupId,
    topic,
    expiresTurn: state.turn + 3
  });
  state.stability = Math.max(20, state.stability - 4);
  return { ok: true };
}
