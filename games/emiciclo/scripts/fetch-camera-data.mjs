#!/usr/bin/env node
/**
 * fetch-camera-data.mjs — Estrae uno snapshot compatto e offline-ready
 * dai Linked Open Data della Camera dei Deputati (https://dati.camera.it/sparql)
 * per la XIX Legislatura (repubblica_19, 400 seggi).
 *
 * Licenza dati: CC-BY 4.0 Camera dei Deputati (dati.camera.it)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(HERE, "../src/data/camera-snapshot.json");
const ENDPOINT = "https://dati.camera.it/sparql";

const PREFIXES = `
PREFIX ocd:     <http://dati.camera.it/ocd/>
PREFIX foaf:    <http://xmlns.com/foaf/0.1/>
PREFIX dc:      <http://purl.org/dc/elements/1.1/>
PREFIX dcterms: <http://purl.org/dc/terms/>
PREFIX rdfs:    <http://www.w3.org/2000/01/rdf-schema#>
`;

async function sparql(query, timeoutMs = 18000) {
  const url = `${ENDPOINT}?query=${encodeURIComponent(PREFIXES + "\n" + query)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/sparql-results+json",
        "User-Agent": "EmicicloPWA/1.0 (portfolio educational simulator)"
      },
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const data = await res.json();
    return data?.results?.bindings || [];
  } finally {
    clearTimeout(timer);
  }
}

function slugify(str) {
  return String(str || "gruppo")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
}

const COLOR_MAP = [
  [/fratelli\s*d.?italia|fdi/i, "#0b3b75"],
  [/partito\s*democratico|pd\b/i, "#dc2626"],
  [/lega/i, "#15803d"],
  [/movimento\s*5\s*stelle|m5s/i, "#eab308"],
  [/forza\s*italia|fi-ppe/i, "#0284c7"],
  [/azione/i, "#7c3aed"],
  [/italia\s*viva/i, "#ec4899"],
  [/alleanza\s*verdi|sinistra|avs/i, "#16a34a"],
  [/noi\s*moderati/i, "#0ea5e9"],
  [/misto/i, "#64748b"]
];

function pickColor(name, idx) {
  for (const [re, col] of COLOR_MAP) {
    if (re.test(name)) return col;
  }
  const fallback = ["#2563eb", "#9333ea", "#0d9488", "#ea580c", "#64748b"];
  return fallback[idx % fallback.length];
}

function extractAbbr(name, sigla) {
  if (sigla && sigla.length >= 2 && sigla.length <= 8) return sigla.toUpperCase();
  const m = name.match(/\(([^)]{2,10})\)/);
  if (m) return m[1].toUpperCase();
  if (/misto/i.test(name)) return "MISTO";
  const words = name.replace(/[^A-Za-z0-9\s]/g, "").split(/\s+/).filter((w) => w.length > 2);
  return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase() || "GRP";
}

function classifyTopic(title) {
  const t = String(title || "").toLowerCase();
  if (/bilancio|fisc|tribut|pensioni|pnrr|econom|finanz|impres|banche|iva|irpef/.test(t)) return "economia";
  if (/lavor|occupaz|salari|scuola|universit|welfare|social|famigl|povert/.test(t)) return "lavoro";
  if (/ambient|energi|clima|rinnovabil|agricol|rifiut|acqua|trasport|infrastrutt/.test(t)) return "ambiente";
  if (/giustiz|penale|sicurezz|immigraz|poliz|carcer|reato|codice|difesa/.test(t)) return "diritti";
  if (/salut|sanit|ospedal|medicin/.test(t)) return "lavoro";
  return "istituzioni";
}

function topicWeightsFor(topic, title) {
  const base = { economia: 0, lavoro: 0, ambiente: 0, istituzioni: 0, diritti: 0 };
  base[topic] = 0.85;
  const t = String(title || "").toLowerCase();
  if (/pnrr|lavoro|imprese/.test(t)) base.economia = Math.max(base.economia, 0.55);
  if (/sicurezz|decreto-legge/.test(t)) base.istituzioni = Math.max(base.istituzioni, 0.35);
  if (/verde|ambient|energi/.test(t)) base.ambiente = Math.max(base.ambiente, 0.65);
  return base;
}

async function main() {
  console.log("[fetch-camera-data] Querying dati.camera.it/sparql (XIX Legislatura)...");

  // 1. Gruppi Parlamentari e seggi attuali nella XIX Legislatura
  const groupRows = await sparql(`
    SELECT ?gruppo ?sigla ?titolo (COUNT(DISTINCT ?dep) AS ?seggi)
    WHERE {
      ?dep a ocd:deputato ;
           ocd:rif_leg <http://dati.camera.it/ocd/legislatura.rdf/repubblica_19> ;
           ocd:aderisce ?ad .
      ?ad ocd:rif_gruppoParlamentare ?gruppo .
      OPTIONAL { ?ad ocd:endDate ?end . }
      FILTER(!BOUND(?end))
      ?gruppo dc:title ?titolo .
      OPTIONAL { ?gruppo dcterms:alternative ?sigla . }
    }
    GROUP BY ?gruppo ?sigla ?titolo
    ORDER BY DESC(?seggi)
  `);

  console.log(`[fetch-camera-data] Found ${groupRows.length} active parliamentary groups.`);

  // 2. Ultime 45 votazioni reali con esito e numeri
  const voteRows = await sparql(`
    SELECT DISTINCT ?votazione ?titolo ?data ?fav ?con ?ast ?pres ?approvata
    WHERE {
      ?votazione a ocd:votazione ;
                 ocd:rif_leg <http://dati.camera.it/ocd/legislatura.rdf/repubblica_19> ;
                 dc:title ?titolo ;
                 dc:date ?data .
      OPTIONAL { ?votazione ocd:favorevoli ?fav . }
      OPTIONAL { ?votazione ocd:contrari ?con . }
      OPTIONAL { ?votazione ocd:astenuti ?ast . }
      OPTIONAL { ?votazione ocd:presenti ?pres . }
      OPTIONAL { ?votazione ocd:approvato ?approvata . }
      FILTER(BOUND(?fav) && BOUND(?con))
    }
    ORDER BY DESC(?data)
    LIMIT 45
  `);

  console.log(`[fetch-camera-data] Found ${voteRows.length} recent roll-call votes.`);

  // Build normalized groups (ensure exact 400 seats total)
  const rawGroups = groupRows
    .map((r, i) => {
      const name = r.titolo?.value || `Gruppo ${i + 1}`;
      const sigla = r.sigla?.value || "";
      const seats = parseInt(r.seggi?.value || "0", 10);
      return {
        uri: r.gruppo?.value || "",
        id: slugify(extractAbbr(name, sigla) + "-" + i),
        abbr: extractAbbr(name, sigla),
        name: name.replace(/\s*\([^)]*\)\s*$/, "").trim(),
        seats,
        color: pickColor(name, i)
      };
    })
    .filter((g) => g.seats > 0);

  let totalSeats = rawGroups.reduce((s, g) => s + g.seats, 0);
  if (rawGroups.length > 0 && totalSeats !== 400) {
    // Adjust Misto or largest group by any minor vacant seat delta so hemicycle is 400
    const target = rawGroups.find((g) => /misto/i.test(g.name)) || rawGroups[0];
    target.seats += (400 - totalSeats);
    totalSeats = 400;
  }

  // Derive realistic cohesion, attendance & topicVector
  const groups = rawGroups.map((g, idx) => {
    const isMisto = /misto/i.test(g.name);
    const cohesion = isMisto ? 0.68 : Number((0.89 + ((idx % 4) * 0.02)).toFixed(2));
    const attendance = isMisto ? 0.74 : Number((0.83 + ((idx % 3) * 0.03)).toFixed(2));
    // Deterministic baseline topic profile derived from parliamentary alignment
    let tv = { economia: 0.1, lavoro: 0.0, ambiente: 0.0, istituzioni: 0.1, diritti: 0.0 };
    if (/fratelli|lega|noi\s*moderati/i.test(g.name)) {
      tv = { economia: 0.55, lavoro: -0.25, ambiente: -0.35, istituzioni: 0.65, diritti: -0.55 };
    } else if (/forza\s*italia/i.test(g.name)) {
      tv = { economia: 0.72, lavoro: -0.10, ambiente: -0.10, istituzioni: 0.45, diritti: -0.15 };
    } else if (/democratico|pd\b/i.test(g.name)) {
      tv = { economia: -0.45, lavoro: 0.70, ambiente: 0.65, istituzioni: -0.20, diritti: 0.75 };
    } else if (/5\s*stelle/i.test(g.name)) {
      tv = { economia: -0.60, lavoro: 0.85, ambiente: 0.70, istituzioni: -0.35, diritti: 0.45 };
    } else if (/verdi|sinistra/i.test(g.name)) {
      tv = { economia: -0.78, lavoro: 0.88, ambiente: 0.92, istituzioni: -0.45, diritti: 0.88 };
    } else if (/azione|italia\s*viva/i.test(g.name)) {
      tv = { economia: 0.58, lavoro: 0.15, ambiente: 0.25, istituzioni: 0.50, diritti: 0.40 };
    }
    return {
      id: g.id,
      abbr: g.abbr,
      name: g.name,
      seats: g.seats,
      color: g.color,
      cohesion,
      attendance,
      topicVector: tv,
      isCustom: false
    };
  });

  // Compute coVoteMatrix from topicVector cosine similarity (or real co-vote if enriched)
  const coVoteMatrix = {};
  const cos = (a, b) => {
    const keys = Object.keys(a);
    let dot = 0, na = 0, nb = 0;
    for (const k of keys) {
      dot += a[k] * b[k];
      na += a[k] * a[k];
      nb += b[k] * b[k];
    }
    return (na && nb) ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
  };
  for (const ga of groups) {
    coVoteMatrix[ga.id] = {};
    for (const gb of groups) {
      if (ga.id === gb.id) { coVoteMatrix[ga.id][gb.id] = 1.0; continue; }
      const sim = (cos(ga.topicVector, gb.topicVector) + 1) * 0.5; // 0..1
      coVoteMatrix[ga.id][gb.id] = Number(sim.toFixed(2));
    }
  }

  const acts = voteRows.map((v, idx) => {
    const title = v.titolo?.value || `Atto Camera #${idx + 1}`;
    const fav = parseInt(v.fav?.value || "0", 10);
    const con = parseInt(v.con?.value || "0", 10);
    const ast = parseInt(v.ast?.value || "0", 10);
    const topic = classifyTopic(title);
    const isDL = /decreto-legge|d\.l\./i.test(title);
    return {
      id: `cam-${idx + 1}`,
      type: isDL ? "DL" : "DDL",
      number: `Voto #${idx + 1}`,
      title: title.slice(0, 140),
      date: (v.data?.value || "").slice(0, 10),
      topic,
      realOutcome: {
        fav,
        con,
        ast,
        passed: v.approvata?.value === "1" || fav > con
      },
      topicWeights: topicWeightsFor(topic, title)
    };
  });

  const snapshot = {
    meta: {
      source: "dati.camera.it",
      license: "CC-BY 4.0 Camera dei Deputati",
      legislature: "XIX (repubblica_19)",
      totalSeats,
      majorityThreshold: 201,
      generatedAt: new Date().toISOString().slice(0, 10)
    },
    groups,
    coVoteMatrix,
    acts
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(snapshot, null, 2));
  console.log(`[fetch-camera-data] Wrote ${OUT_FILE} (${groups.length} groups, ${acts.length} acts)`);
}

main().catch((err) => {
  console.error("[fetch-camera-data] Error:", err.message);
  process.exit(1);
});
