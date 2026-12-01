/*
 * Wrapper ES Module per lo snapshot offline di dati.camera.it.
 * Garantisce compatibilità universale su iPhone Safari e Node --test senza import assertions.
 */
const CAMERA_SNAPSHOT = {
  meta: {
    source: "dati.camera.it",
    license: "CC-BY 4.0 Camera dei Deputati",
    legislature: "XIX (repubblica_19)",
    totalSeats: 400,
    majorityThreshold: 201,
    generatedAt: "2026-12-01"
  },
  groups: [
    {
      id: "fdi",
      abbr: "FDI",
      name: "Fratelli d'Italia",
      seats: 116,
      color: "#0b3b75",
      cohesion: 0.96,
      attendance: 0.89,
      topicVector: { economia: 0.55, lavoro: -0.25, ambiente: -0.35, istituzioni: 0.72, diritti: -0.60 },
      isCustom: false
    },
    {
      id: "pd",
      abbr: "PD",
      name: "Partito Democratico - IDP",
      seats: 70,
      color: "#dc2626",
      cohesion: 0.91,
      attendance: 0.86,
      topicVector: { economia: -0.45, lavoro: 0.72, ambiente: 0.68, istituzioni: -0.22, diritti: 0.78 },
      isCustom: false
    },
    {
      id: "lega",
      abbr: "LEGA",
      name: "Lega - Salvini Premier",
      seats: 65,
      color: "#15803d",
      cohesion: 0.93,
      attendance: 0.85,
      topicVector: { economia: 0.50, lavoro: -0.20, ambiente: -0.45, istituzioni: 0.65, diritti: -0.68 },
      isCustom: false
    },
    {
      id: "m5s",
      abbr: "M5S",
      name: "MoVimento 5 Stelle",
      seats: 50,
      color: "#eab308",
      cohesion: 0.92,
      attendance: 0.87,
      topicVector: { economia: -0.62, lavoro: 0.86, ambiente: 0.74, istituzioni: -0.38, diritti: 0.45 },
      isCustom: false
    },
    {
      id: "fi",
      abbr: "FI-PPE",
      name: "Forza Italia - PPE",
      seats: 48,
      color: "#0284c7",
      cohesion: 0.90,
      attendance: 0.83,
      topicVector: { economia: 0.76, lavoro: -0.10, ambiente: -0.08, istituzioni: 0.48, diritti: -0.15 },
      isCustom: false
    },
    {
      id: "az",
      abbr: "AZ-PER",
      name: "Azione - PER",
      seats: 12,
      color: "#7c3aed",
      cohesion: 0.88,
      attendance: 0.84,
      topicVector: { economia: 0.62, lavoro: 0.15, ambiente: 0.22, istituzioni: 0.52, diritti: 0.38 },
      isCustom: false
    },
    {
      id: "avs",
      abbr: "AVS",
      name: "Alleanza Verdi e Sinistra",
      seats: 12,
      color: "#16a34a",
      cohesion: 0.94,
      attendance: 0.88,
      topicVector: { economia: -0.78, lavoro: 0.88, ambiente: 0.94, istituzioni: -0.45, diritti: 0.90 },
      isCustom: false
    },
    {
      id: "nm",
      abbr: "NM",
      name: "Noi Moderati",
      seats: 9,
      color: "#0ea5e9",
      cohesion: 0.91,
      attendance: 0.82,
      topicVector: { economia: 0.58, lavoro: -0.15, ambiente: -0.22, istituzioni: 0.54, diritti: -0.35 },
      isCustom: false
    },
    {
      id: "iv",
      abbr: "IV-RE",
      name: "Italia Viva - Renew Europe",
      seats: 7,
      color: "#ec4899",
      cohesion: 0.87,
      attendance: 0.81,
      topicVector: { economia: 0.64, lavoro: 0.10, ambiente: 0.18, istituzioni: 0.46, diritti: 0.45 },
      isCustom: false
    },
    {
      id: "misto",
      abbr: "MISTO",
      name: "Gruppo Misto",
      seats: 11,
      color: "#64748b",
      cohesion: 0.64,
      attendance: 0.74,
      topicVector: { economia: 0.05, lavoro: 0.15, ambiente: 0.20, istituzioni: 0.05, diritti: 0.30 },
      isCustom: false
    }
  ],
  coVoteMatrix: {
    fdi:   { fdi: 1.00, lega: 0.96, fi: 0.93, nm: 0.95, az: 0.48, iv: 0.46, pd: 0.16, m5s: 0.14, avs: 0.11, misto: 0.44 },
    lega:  { fdi: 0.96, lega: 1.00, fi: 0.91, nm: 0.94, az: 0.44, iv: 0.42, pd: 0.15, m5s: 0.17, avs: 0.10, misto: 0.42 },
    fi:    { fdi: 0.93, lega: 0.91, fi: 1.00, nm: 0.95, az: 0.62, iv: 0.60, pd: 0.24, m5s: 0.16, avs: 0.14, misto: 0.49 },
    nm:    { fdi: 0.95, lega: 0.94, fi: 0.95, nm: 1.00, az: 0.55, iv: 0.52, pd: 0.20, m5s: 0.15, avs: 0.12, misto: 0.47 },
    az:    { fdi: 0.48, lega: 0.44, fi: 0.62, nm: 0.55, az: 1.00, iv: 0.84, pd: 0.52, m5s: 0.31, avs: 0.38, misto: 0.58 },
    iv:    { fdi: 0.46, lega: 0.42, fi: 0.60, nm: 0.52, az: 0.84, iv: 1.00, pd: 0.54, m5s: 0.29, avs: 0.39, misto: 0.57 },
    pd:    { fdi: 0.16, lega: 0.15, fi: 0.24, nm: 0.20, az: 0.52, iv: 0.54, pd: 1.00, m5s: 0.76, avs: 0.89, misto: 0.62 },
    m5s:   { fdi: 0.14, lega: 0.17, fi: 0.16, nm: 0.15, az: 0.31, iv: 0.29, pd: 0.76, m5s: 1.00, avs: 0.82, misto: 0.53 },
    avs:   { fdi: 0.11, lega: 0.10, fi: 0.14, nm: 0.12, az: 0.38, iv: 0.39, pd: 0.89, m5s: 0.82, avs: 1.00, misto: 0.58 },
    misto: { fdi: 0.44, lega: 0.42, fi: 0.49, nm: 0.47, az: 0.58, iv: 0.57, pd: 0.62, m5s: 0.53, avs: 0.58, misto: 1.00 }
  },
  acts: [
    {
      id: "dl-bilancio-2025",
      type: "DDL",
      number: "A.C. 2112",
      title: "Bilancio di previsione dello Stato 2025 e bilancio pluriennale 2025-2027",
      date: "2024-12-20",
      topic: "economia",
      realOutcome: { fav: 203, con: 114, ast: 4, passed: true },
      topicWeights: { economia: 0.85, lavoro: -0.25, ambiente: -0.15, istituzioni: 0.40, diritti: -0.20 }
    },
    {
      id: "dl-pnrr-quater",
      type: "DL",
      number: "A.C. 1752",
      title: "Conversione D.L. 19/2024 — Disposizioni urgenti per l'attuazione del PNRR",
      date: "2024-04-18",
      topic: "economia",
      realOutcome: { fav: 184, con: 107, ast: 7, passed: true },
      topicWeights: { economia: 0.78, lavoro: 0.10, ambiente: 0.15, istituzioni: 0.50, diritti: -0.10 }
    },
    {
      id: "dl-sicurezza",
      type: "DDL",
      number: "A.C. 1660",
      title: "Disposizioni in materia di sicurezza pubblica e tutela del personale in servizio",
      date: "2024-09-18",
      topic: "diritti",
      realOutcome: { fav: 162, con: 91, ast: 3, passed: true },
      topicWeights: { economia: 0.05, lavoro: -0.10, ambiente: -0.10, istituzioni: 0.65, diritti: -0.90 }
    },
    {
      id: "ddl-autonomia",
      type: "DDL",
      number: "A.C. 1665",
      title: "Attuazione dell'autonomia differenziata delle Regioni a statuto ordinario",
      date: "2024-06-19",
      topic: "istituzioni",
      realOutcome: { fav: 172, con: 99, ast: 1, passed: true },
      topicWeights: { economia: 0.35, lavoro: -0.35, ambiente: -0.15, istituzioni: 0.90, diritti: -0.30 }
    },
    {
      id: "dl-lavoro-1maggio",
      type: "DL",
      number: "A.C. 1146",
      title: "Conversione D.L. 48/2023 — Misure urgenti per l'inclusione sociale e il lavoro",
      date: "2023-06-29",
      topic: "lavoro",
      realOutcome: { fav: 164, con: 98, ast: 8, passed: true },
      topicWeights: { economia: 0.45, lavoro: -0.40, ambiente: 0.00, istituzioni: 0.30, diritti: -0.25 }
    },
    {
      id: "dl-energia-ambiente",
      type: "DL",
      number: "A.C. 1606",
      title: "Conversione D.L. 181/2023 — Sicurezza energetica e fonti rinnovabili",
      date: "2024-01-25",
      topic: "ambiente",
      realOutcome: { fav: 159, con: 89, ast: 12, passed: true },
      topicWeights: { economia: 0.35, lavoro: 0.10, ambiente: 0.30, istituzioni: 0.25, diritti: 0.00 }
    },
    {
      id: "ddl-salario-minimo",
      type: "DDL",
      number: "A.C. 1275",
      title: "Disposizioni in materia di giusta retribuzione e salario minimo legale",
      date: "2023-11-28",
      topic: "lavoro",
      realOutcome: { fav: 116, con: 178, ast: 6, passed: false },
      topicWeights: { economia: -0.65, lavoro: 0.95, ambiente: 0.15, istituzioni: -0.20, diritti: 0.55 }
    },
    {
      id: "dl-liste-attesa",
      type: "DL",
      number: "A.C. 1968",
      title: "Conversione D.L. 73/2024 — Riduzione dei tempi delle liste di attesa sanitarie",
      date: "2024-07-25",
      topic: "lavoro",
      realOutcome: { fav: 175, con: 82, ast: 18, passed: true },
      topicWeights: { economia: 0.20, lavoro: 0.40, ambiente: 0.00, istituzioni: 0.35, diritti: 0.15 }
    },
    {
      id: "dl-agricoltura",
      type: "DL",
      number: "A.C. 1934",
      title: "Conversione D.L. 63/2024 — Disposizioni urgenti per imprese agricole e fotovoltaico",
      date: "2024-07-10",
      topic: "ambiente",
      realOutcome: { fav: 154, con: 78, ast: 14, passed: true },
      topicWeights: { economia: 0.40, lavoro: 0.05, ambiente: -0.45, istituzioni: 0.30, diritti: -0.10 }
    },
    {
      id: "ddl-nordio-giustizia",
      type: "DDL",
      number: "A.C. 1718",
      title: "Modifiche al codice penale e all'ordinamento giudiziario (Abuso d'ufficio)",
      date: "2024-07-10",
      topic: "diritti",
      realOutcome: { fav: 199, con: 102, ast: 3, passed: true },
      topicWeights: { economia: 0.35, lavoro: 0.00, ambiente: 0.00, istituzioni: 0.60, diritti: -0.25 }
    },
    {
      id: "dl-infrastrutture-ponte",
      type: "DL",
      number: "A.C. 1938",
      title: "Conversione D.L. 89/2024 — Infrastrutture e investimenti strategici",
      date: "2024-08-01",
      topic: "economia",
      realOutcome: { fav: 168, con: 104, ast: 6, passed: true },
      topicWeights: { economia: 0.65, lavoro: 0.10, ambiente: -0.40, istituzioni: 0.45, diritti: -0.10 }
    },
    {
      id: "ddl-codice-strada",
      type: "DDL",
      number: "A.C. 1435",
      title: "Interventi in materia di sicurezza stradale e revisione del codice della strada",
      date: "2024-03-27",
      topic: "diritti",
      realOutcome: { fav: 163, con: 107, ast: 4, passed: true },
      topicWeights: { economia: 0.10, lavoro: 0.00, ambiente: -0.20, istituzioni: 0.45, diritti: -0.60 }
    },
    {
      id: "dl-carceri",
      type: "DL",
      number: "A.C. 2002",
      title: "Conversione D.L. 92/2024 — Misure urgenti in materia penitenziaria e di giustizia",
      date: "2024-08-07",
      topic: "diritti",
      realOutcome: { fav: 153, con: 89, ast: 10, passed: true },
      topicWeights: { economia: 0.10, lavoro: 0.10, ambiente: 0.00, istituzioni: 0.40, diritti: -0.35 }
    },
    {
      id: "dl-omnibus-fisco",
      type: "DL",
      number: "A.C. 2054",
      title: "Conversione D.L. 113/2024 — Misure urgenti di carattere fiscale e proroghe",
      date: "2024-10-02",
      topic: "economia",
      realOutcome: { fav: 158, con: 92, ast: 11, passed: true },
      topicWeights: { economia: 0.72, lavoro: -0.15, ambiente: -0.05, istituzioni: 0.35, diritti: -0.10 }
    },
    {
      id: "ddl-concorrenza-2024",
      type: "DDL",
      number: "A.C. 2022",
      title: "Legge annuale per il mercato e la concorrenza 2023-2024",
      date: "2024-11-26",
      topic: "economia",
      realOutcome: { fav: 165, con: 88, ast: 14, passed: true },
      topicWeights: { economia: 0.75, lavoro: -0.10, ambiente: 0.10, istituzioni: 0.35, diritti: 0.05 }
    },
    {
      id: "ddl-fine-vita",
      type: "DDL",
      number: "A.C. 1418",
      title: "Disposizioni in materia di morte medicalmente assistita e cure palliative",
      date: "2024-05-15",
      topic: "diritti",
      realOutcome: { fav: 128, con: 149, ast: 21, passed: false },
      topicWeights: { economia: 0.00, lavoro: 0.20, ambiente: 0.00, istituzioni: -0.15, diritti: 0.92 }
    }
  ]
};

export default CAMERA_SNAPSHOT;
