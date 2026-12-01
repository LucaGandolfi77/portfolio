/*
 * EMICICLO · Modello della Camera dei Deputati (400 seggi invarianti)
 * -------------------------------------------------------------------
 * Gestisce stato partita, creazione nuovi partiti, scissioni, fusioni
 * e ripartizione elettorale D'Hondt con soglia di sbarramento.
 */
import CAMERA_SNAPSHOT from "../data/snapshot.js";

export const TOTAL_SEATS = 400;
export const MAJORITY_THRESHOLD = 201;
export const TOPICS = ["economia", "lavoro", "ambiente", "istituzioni", "diritti"];

export const TOPIC_LABELS = {
  economia: "Economia & Fisco",
  lavoro: "Lavoro & Welfare",
  ambiente: "Ambiente & Energia",
  istituzioni: "Istituzioni & Riforme",
  diritti: "Diritti & Sicurezza"
};

function cloneGroup(g) {
  return {
    ...g,
    topicVector: { ...g.topicVector }
  };
}

export function createInitialGameState(opts = {}) {
  const mode = opts.mode || "legislatura"; // "legislatura" | "sandbox" | "storico"
  const groups = CAMERA_SNAPSHOT.groups.map(cloneGroup);

  // Default XIX Legislatura government coalition (FDI + LEGA + FI + NM = 238 seggi)
  const defaultGov = new Set(["fdi", "lega", "fi", "nm"]);
  const coalition = {};
  groups.forEach((g) => {
    coalition[g.id] = mode === "sandbox" ? "opp" : (defaultGov.has(g.id) ? "gov" : "opp");
  });

  return {
    mode,
    turn: 1,
    maxTurns: mode === "legislatura" ? 10 : 99,
    stability: 78,
    tension: 18,
    passedCount: 0,
    failedCount: 0,
    govFallen: false,
    groups,
    coalition,       // map groupId -> "gov" | "ext" | "opp"
    deals: [],       // active coalition promises: { groupId, topic, expiresTurn }
    acts: CAMERA_SNAPSHOT.acts.map((a) => ({ ...a, topicWeights: { ...a.topicWeights } })),
    coVoteMatrix: JSON.parse(JSON.stringify(CAMERA_SNAPSHOT.coVoteMatrix)),
    history: [],     // past roll-call results
    meta: { ...CAMERA_SNAPSHOT.meta }
  };
}

export function totalSeats(groups) {
  return groups.reduce((acc, g) => acc + g.seats, 0);
}

/**
 * Crea un nuovo partito tramite scissione da uno o più gruppi esistenti,
 * mantenendo invariato il totale di 400 seggi.
 */
export function createPartySplit(state, spec) {
  const abbr = String(spec.abbr || "NEW").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 6) || "NEW";
  const name = String(spec.name || "Nuovo Movimento").trim().slice(0, 48) || "Nuovo Movimento";
  const color = spec.color || "#f97316";
  const requestedSeats = Math.max(2, Math.min(80, Math.round(Number(spec.seats) || 15)));
  const sourceIds = Array.isArray(spec.sourceGroupIds) && spec.sourceGroupIds.length
    ? spec.sourceGroupIds
    : [state.groups.slice().sort((a, b) => b.seats - a.seats)[0].id];

  // Calcola quanti seggi possiamo prelevare senza azzerare i gruppi d'origine (min 1 seggio)
  let remaining = requestedSeats;
  const sources = state.groups.filter((g) => sourceIds.includes(g.id));
  if (!sources.length) throw new Error("Nessun gruppo di origine valido");

  const available = sources.reduce((s, g) => s + Math.max(0, g.seats - 1), 0);
  const actualSeats = Math.min(requestedSeats, available);
  if (actualSeats < 1) throw new Error("Seggi insufficienti nei gruppi selezionati");

  remaining = actualSeats;
  // Preleva proporzionalmente dai gruppi selezionati
  let safety = 0;
  while (remaining > 0 && safety < 500) {
    safety++;
    for (const src of sources) {
      if (remaining <= 0) break;
      if (src.seats > 1) {
        src.seats -= 1;
        remaining -= 1;
      }
    }
  }

  const id = `custom-${abbr.toLowerCase()}-${Date.now().toString(36).slice(-4)}`;
  const tv = {};
  for (const t of TOPICS) {
    const raw = Number(spec.topicVector?.[t] ?? 0);
    tv[t] = Math.max(-1, Math.min(1, Number((raw / (Math.abs(raw) > 1 ? 100 : 1)).toFixed(2))));
  }

  const newGroup = {
    id,
    abbr,
    name,
    seats: actualSeats,
    color,
    cohesion: Number((spec.cohesion ?? 0.90).toFixed(2)),
    attendance: Number((spec.attendance ?? 0.88).toFixed(2)),
    topicVector: tv,
    isCustom: true
  };

  state.groups.push(newGroup);
  state.coalition[id] = spec.role || "gov";
  state.coVoteMatrix[id] = {};
  for (const g of state.groups) {
    if (g.id === id) {
      state.coVoteMatrix[id][g.id] = 1.0;
    } else {
      const sim = (cosineSim(newGroup.topicVector, g.topicVector) + 1) * 0.5;
      const val = Number(sim.toFixed(2));
      state.coVoteMatrix[id][g.id] = val;
      if (!state.coVoteMatrix[g.id]) state.coVoteMatrix[g.id] = {};
      state.coVoteMatrix[g.id][id] = val;
    }
  }

  return newGroup;
}

/**
 * Unisce due gruppi parlamentari in un singolo gruppo (somma i seggi).
 */
export function mergeGroups(state, groupIdA, groupIdB, newName) {
  if (groupIdA === groupIdB) return null;
  const a = state.groups.find((g) => g.id === groupIdA);
  const b = state.groups.find((g) => g.id === groupIdB);
  if (!a || !b) return null;

  const total = a.seats + b.seats;
  const wA = a.seats / total;
  const wB = b.seats / total;

  a.seats = total;
  if (newName) a.name = newName.trim().slice(0, 48);
  a.cohesion = Number((a.cohesion * wA + b.cohesion * wB * 0.95).toFixed(2));
  a.attendance = Number((a.attendance * wA + b.attendance * wB).toFixed(2));
  for (const t of TOPICS) {
    a.topicVector[t] = Number((a.topicVector[t] * wA + b.topicVector[t] * wB).toFixed(2));
  }

  state.groups = state.groups.filter((g) => g.id !== b.id);
  delete state.coalition[b.id];
  return a;
}

/**
 * Ricalcola i 400 seggi con metodo proporzionale D'Hondt e soglia di sbarramento.
 * @param {object} state
 * @param {Record<string, number>} voteShares - percentuali (somma > 0) per groupId
 * @param {number} thresholdPct - es. 3 (%)
 */
export function runElectionDHondt(state, voteShares, thresholdPct = 3) {
  const sum = Object.values(voteShares).reduce((a, b) => a + Math.max(0, Number(b) || 0), 0) || 1;
  const qualified = state.groups.filter((g) => {
    const pct = ((Number(voteShares[g.id]) || 0) / sum) * 100;
    return pct >= thresholdPct;
  });

  if (!qualified.length) return state.groups;

  const allocated = new Map(qualified.map((g) => [g.id, 0]));
  for (let seat = 0; seat < TOTAL_SEATS; seat++) {
    let bestId = qualified[0].id;
    let bestQuot = -1;
    for (const g of qualified) {
      const votes = Math.max(0, Number(voteShares[g.id]) || 0);
      const q = votes / (allocated.get(g.id) + 1);
      if (q > bestQuot) {
        bestQuot = q;
        bestId = g.id;
      }
    }
    allocated.set(bestId, allocated.get(bestId) + 1);
  }

  state.groups.forEach((g) => {
    g.seats = allocated.get(g.id) || 0;
  });
  state.groups = state.groups.filter((g) => g.seats > 0);
  return state.groups;
}

export function cosineSim(vecA, vecB) {
  let dot = 0, na = 0, nb = 0;
  for (const t of TOPICS) {
    const a = vecA[t] || 0;
    const b = vecB[t] || 0;
    dot += a * b;
    na += a * a;
    nb += b * b;
  }
  return (na && nb) ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}
