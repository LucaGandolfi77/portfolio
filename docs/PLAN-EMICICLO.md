# EMICICLO — Piano per `games/emiciclo/`

> Simulatore parlamentare data-driven basato sugli Open Data ufficiali della Camera dei Deputati (**`https://dati.camera.it/`**). Fondi nuovi partiti, costruisci alleanze e maggioranze, scrivi decreti ed emendamenti e metti alla prova la tenuta dell'Aula su un emiciclo interattivo da 400 seggi.
>
> **Genere:** strategia politica / simulatore parlamentare, PWA offline-first, mobile-first (iPhone verticale + desktop).
> **Fonte dati:** Linked Open Data della Camera dei Deputati (`dati.camera.it`, Ontologia OCD, licenza **CC-BY 4.0**).

---

## 0. Regole e vincoli del progetto

1. **Neutralità istituzionale e trasparenza dei dati.**
   - Il simulatore non esprime giudizi di valore né classifiche ideologiche su partiti o parlamentari.
   - Affinità tra gruppi, disciplina di voto, tasso di presenza e orientamento per materia derivano **esclusivamente** dai dati statistici reali estratti da `dati.camera.it` (matrice di co-voto, assenze/missioni, votazioni per tipologia di atto).
   - Ogni schermata "Dati Reali" mostra chiaramente la data dello snapshot e l'attribuzione: *«Dati: Camera dei Deputati — dati.camera.it (licenza CC-BY 4.0)»*.
2. **Offline-first con snapshot statico + sync opzionale.**
   - Il gioco **non deve mai rompersi offline** né fallire per errori CORS o downtime dell'endpoint SPARQL.
   - Uno script Node offline (`scripts/fetch-camera-data.mjs`) interroga `dati.camera.it/sparql` e genera `src/data/camera-snapshot.json` (compatto, < 250 KB), tracciato in git e messo in cache dal Service Worker.
   - Opzionalmente, nel pannello *Dati Reali*, un pulsante *"Aggiorna da dati.camera.it"* può interrogare live l'endpoint SPARQL con timeout breve (6s) e fallback silenzioso allo snapshot locale.
3. **Convenzioni del portfolio:**
   - zero dipendenze runtime pesanti (ES modules vanilla + Canvas/SVG per l'emiciclo da 400 seggi);
   - tutti i percorsi relativi (nessun `/...` assoluto);
   - `sw.js` con `CACHE_PREFIX = 'emiciclo-'`, `CACHE_NAME = `${CACHE_PREFIX}__BUILD_ID__`` e cleanup limitato al proprio prefisso;
   - `manifest.json` con `start_url: "./"`, `scope: "./"`, icone SVG/PNG presenti su disco;
   - `package.json` con `"dev": "node scripts/dev.mjs"` e `"test": "node --test tests/logic.test.mjs"` (senza blocco `"portfolio"` Vite, così `build-site.mjs` lo pubblica direttamente come app statica);
   - test unitari in `games/emiciclo/tests/logic.test.mjs`, E2E Playwright in `tools/quality/e2e/emiciclo.spec.mjs`, voce in `assets/js/catalog-data.js`.

---

## 1. Integrazione dati `dati.camera.it` (SPARQL & Ontologia OCD)

### 1.1 Endpoint e Prefissi
- **Endpoint SPARQL:** `https://dati.camera.it/sparql` (supporta `Accept: application/sparql-results+json` via GET/POST).
- **Prefissi principali:**
  ```sparql
  PREFIX ocd:     <http://dati.camera.it/ocd/>
  PREFIX foaf:    <http://xmlns.com/foaf/0.1/>
  PREFIX dc:      <http://purl.org/dc/elements/1.1/>
  PREFIX dcterms: <http://purl.org/dc/terms/>
  ```

### 1.2 Le 4 Query di estrazione (`scripts/fetch-camera-data.mjs`)

1. **Composizione Gruppi Parlamentari (XIX Legislatura — `repubblica_19`, 400 seggi):**
   Estrae i gruppi attivi (`ocd:gruppoParlamentare`), titolo/sigla e conteggio deputati con adesione aperta (`FILTER(!BOUND(?end))`).
   ```sparql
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
   ```

2. **Ultime Votazioni d'Aula (`ocd:votazione`) e Atti Collegati (`ocd:attoCamera`):**
   Estrae un campione rappresentativo (es. ultime 150–250 votazioni finali e di fiducia / conversione decreti-legge) con titolo dell'atto, data, esito (`approvata`/`respinta`), favorevoli, contrari, astenuti, presenti.

3. **Voti per Gruppo / Coesione & Matrice di Co-Voto:**
   Aggrega i voti individuali (`ocd:voto`, `ocd:rif_votazione`, `ocd:rif_deputato`) per gruppo parlamentare per calcolare offline:
   - **`coVoteMatrix[gA][gB]`** (`0.00` – `1.00`): percentuale di votazioni in cui la maggioranza del gruppo `gA` e la maggioranza del gruppo `gB` hanno espresso lo stesso voto. Serve come base oggettiva per la **compatibilità di alleanza**!
   - **`cohesion[g]`** (`0.50` – `0.99`): indice medio di Rice / disciplina interna del gruppo (determina la probabilità di franchi tiratori o dissensi).
   - **`attendance[g]`** (`0.50` – `0.98`): tasso medio di presenza in Aula (determina quanti deputati del gruppo partecipano a una seduta ordinaria vs fiducia).

4. **Catalogo Atti & Decreti-Legge reali:**
   Estrae 40–60 provvedimenti reali (conversioni di decreti-legge `D.L.`, disegni di legge `DDL`, mozioni) classificati automaticamente per macro-area tematica tramite keyword sul titolo (`economia`, `lavoro`, `ambiente`, `giustizia`, `salute`, `esteri`, `istituzioni`), da usare come base per i decreti simulabili in Aula.

### 1.3 Schema di `src/data/camera-snapshot.json`
```json
{
  "meta": {
    "source": "dati.camera.it",
    "license": "CC-BY 4.0 Camera dei Deputati",
    "legislature": "XIX (repubblica_19)",
    "totalSeats": 400,
    "majorityThreshold": 201,
    "generatedAt": "2026-12-01"
  },
  "groups": [
    {
      "id": "g-slug",
      "abbr": "SIGLA",
      "name": "Nome Gruppo Parlamentare",
      "seats": 118,
      "color": "#1d4ed8",
      "cohesion": 0.94,
      "attendance": 0.86,
      "topicVector": { "economia": 0.2, "lavoro": -0.1, "ambiente": -0.3, "istituzioni": 0.4, "diritti": -0.2 },
      "isCustom": false
    }
  ],
  "coVoteMatrix": {
    "g-slug-a": { "g-slug-b": 0.89 }
  },
  "acts": [
    {
      "id": "ac-1234",
      "type": "DL",
      "number": "A.C. 1234",
      "title": "Conversione in legge del decreto-legge ...",
      "date": "2025-10-15",
      "topic": "economia",
      "realOutcome": { "fav": 184, "con": 112, "ast": 14, "passed": true },
      "topicWeights": { "economia": 0.8, "lavoro": 0.3 }
    }
  ]
}
```
> **Nota per l'implementazione:** `topicVector` per i gruppi reali viene calcolato automaticamente da `fetch-camera-data.mjs` tramite proiezione PCA/correlazione sui voti reali per materia (oppure come profilo derivato dalle votazioni reali del dataset), così da restare 100% ancorato ai dati e non arbitrario.

---

## 2. Core Loop e Meccaniche di Gioco

### 2.1 Creazione e Gestione Partiti (Emiciclo Dinamico)
- **Partenza reale:** l'emiciclo parte con i **400 seggi reali** della XIX Legislatura (con opzione per uno scenario storico o "Aula da zero").
- **Fonda un Nuovo Partito:**
  - Scegli nome, sigla (2–5 lettere), colore e icona/simbolo geometrico.
  - Imposta il profilo su **5 assi tematici** (slider `-100` a `+100` su *Economia/Fisco, Lavoro/Welfare, Ambiente/Energia, Istituzioni/Riforme, Diritti/Sicurezza*).
  - **Come ottiene seggi:**
    1. *Scissione parlamentare*: sottrai una quota di seggi (es. 5–30) da uno o più gruppi esistenti (abbassa temporaneamente i rapporti col gruppo d'origine);
    2. *Elezioni / Rimodulazione*: redistribuisci le percentuali di consenso e simula la ripartizione proporzionale/mista dei 400 seggi (con soglia di sbarramento configurabile, es. 3%).
- **Fusione / Federazione:** possibilità di unire due gruppi in un unico gruppo parlamentare (somma seggi, media ponderata di coesione e affinità).

### 2.2 Alleanze, Coalizioni e Formazione del Governo
- **Maggioranza vs Opposizione:** ogni gruppo può essere invitato nella **Coalizione di Governo**, restare **All'Opposizione** o dichiararsi **Appoggio Esterno / Astensione**.
- **Indice di Affinità Alleanza (0–100%):**
  - Tra due gruppi reali: `0.70 * coVoteMatrix[A][B] + 0.30 * cosineSim(topicVector[A], topicVector[B])`.
  - Con un partito creato dal giocatore: `cosineSim(topicVector[custom], topicVector[target])` + bonus/malus dalle trattative.
- **Trattativa di Coalizione:** per convincere un gruppo riluttante (affinità 40–65%), il giocatore può concedere:
  - *Priorità su una materia* (impegno a portare un decreto su quel tema entro 3 turni);
  - *Quota ministeriale* (aumenta stabilità del partner, riduce quella di altri alleati);
  - *Clausola di salvaguardia* (voto libero su un tema sensibile).
- **Soglia di Fiducia:** servono almeno **201 seggi** (o maggioranza relativa dei votanti con astensioni favorevoli) per ottenere la fiducia iniziale e governare.

### 2.3 Scrittura Decreti, Emendamenti e Votazioni in Aula
A ogni turno parlamentare (1 mese / seduta chiave di legislatura):
1. **Scegli o Scrivi un Provvedimento:**
   - **Decreto-Legge (`D.L.`):** urgenza immediata, va convertito entro 2 turni (60 giorni simulati) altrimenti decade! Puoi scegliere un atto reale da `camera-snapshot.json` oppure crearne uno custom (titolo, materia, impatto).
   - **Disegno di Legge (`DDL`):** iter ordinario, accetta fino a 3 **Emendamenti** che spostano i pesi sugli assi tematici per allargare il consenso (es. convincere un gruppo centrista o d'opposizione).
   - **Riforma Costituzionale:** richiede maggioranza assoluta (`>= 201`) o qualificata (`2/3 = 267`) per evitare il referendum.
2. **Scelte Tattiche prima del Voto:**
   - **Voto Palese** (standard) vs **Voto Segreto** (richiesto dall'opposizione su materie sensibili: abbassa la disciplina interna e aumenta i **franchi tiratori**!).
   - **Questione di Fiducia** (solo Governo): azzera gli emendamenti ostruzionistici e porta la presenza della maggioranza al ~96% e la disciplina al ~98%, ma alza la *Tensione Parlamentare* (+15) e **se bocciata fa cadere il Governo**.
   - **Accetta / Respingi Emendamento:** compromesso dell'ultimo minuto con un gruppo alleato o di opposizione.
3. **Motore di Simulazione del Voto (`src/engine/vote-sim.js`):**
   Per ciascuno dei **400 seggi** (deputati raggruppati per gruppo):
   - Calcola se è **Presente** in base a `attendance[group]` (+ boost se fiducia / atto chiave).
   - Calcola l'utilità del provvedimento per il gruppo: `alignment = dot(group.topicVector, act.topicWeights) + coalitionBonus + dealBonus`.
   - Aggiunge varianza individuale inversamente proporzionale a `cohesion[group]` (amplificata in **voto segreto**).
   - Assegna al singolo seggio: **Favorevole**, **Contrario**, **Astenuto** o **Assente**.
   - Verifica il **Numero Legale** (`presenti >= 201`) e la **Maggioranza richiesta** (semplice: `fav > con`; assoluta: `fav >= 201`; qualificata: `fav >= 267`).
4. **Animazione in Aula & Tabellone Montecitorio:**
   - I 400 pallini dell'emiciclo si illuminano a ondate (verde/rosso/giallo/grigio) in ~1.5 secondi (skippabile con tap).
   - Il **Tabellone LED** mostra in tempo reale *Presenti, Votanti, Maggioranza, Favorevoli, Contrari, Astenuti*, evidenziando eventuali **franchi tiratori** e lo scarto rispetto al **voto storico reale** (se l'atto è tratto da `dati.camera.it`!).

### 2.4 Modalità di Gioco
1. **Sfida Legislatura (10 Decreti):** parti da una maggioranza o formane una; approva almeno 7 decreti chiave senza perdere la fiducia né far scendere la stabilità a 0.
2. **Sandbox Montecitorio:** modifica liberamente seggi, crea quanti partiti vuoi, sperimenta alleanze impossibili e testa qualsiasi decreto.
3. **Confronto Storico ("Come andò davvero?"):** vota su atti reali estratti da `dati.camera.it` e confronta il tuo risultato simulato con l'esito reale della Camera!

---

## 3. UI/UX Mobile-First (iPhone Verticale + Desktop)

- **Palette visiva istituzionale:** sfondo noce scuro (`#140d0a`), accenti velluto bordeaux (`#7f1d1d`), ottone/oro (`#d4af37`), pergamena (`#f5f0e6`) e colori LED del tabellone voti (`#22c55e` Favorevole, `#ef4444` Contrario, `#facc15` Astenuto, `#64748b` Assente).
- **Layout verticale iPhone (`100dvh`, safe-area aware):**
  - **Top bar compatta:** Legislatura, Turno, Indicatore Maggioranza (`218 / 400`), Stabilità Governo (`%`), Audio & Menu.
  - **Area centrale:** Emiciclo interattivo SVG/Canvas a 400 seggi (tap su un settore/gruppo apre la scheda rapida con seggi, coesione, presenza e affinità) + pannello contestuale sotto.
  - **Bottom Tab Bar (4 tab thumb-friendly):**
    1. `🏛️ Aula` — emiciclo live, tabellone ultimo voto, stato maggioranza.
    2. `🤝 Alleanze` — lista gruppi, toggle Governo/Opposizione, matrice affinità, pulsante **+ Nuovo Partito** e **Scissione / Elezioni**.
    3. `📜 Decreti` — scegli atto reale o scrivi decreto custom, aggiungi emendamenti, opzioni Fiducia/Voto Segreto e CTA **CHIAMA LA VOTAZIONE**.
    4. `📊 Dati` — statistiche reali da `dati.camera.it`, confronto storico, attribuzione CC-BY 4.0 e pulsante sync live opzionale.

---

## 4. Struttura File (`games/emiciclo/`)

```text
games/emiciclo/
├── index.html
├── styles.css
├── manifest.json
├── sw.js
├── package.json
├── README.md
├── icons/
│   ├── icon-192.svg
│   └── icon-512.svg
├── scripts/
│   ├── fetch-camera-data.mjs   # Estrae snapshot JSON da dati.camera.it/sparql
│   └── dev.mjs                 # Dev server zero-dipendenze (localhost + LAN iPhone)
├── src/
│   ├── data/
│   │   └── camera-snapshot.json # Dataset offline reale (XIX Legislatura + atti + co-voto)
│   ├── engine/
│   │   ├── model.js            # Stato partita, creazione/scissione/fusione partiti, elezioni
│   │   ├── coalition.js        # Calcolo affinità co-voto, trattative, stabilità maggioranza
│   │   ├── vote-sim.js         # Simulazione 400 seggi, quorum, fiducia, voto segreto, franchi tiratori
│   │   └── live-sync.js        # Client SPARQL opzionale con timeout e fallback allo snapshot
│   ├── ui/
│   │   ├── hemicycle.js        # Renderer Canvas/SVG dell'emiciclo a 400 seggi + animazione voto
│   │   └── panels.js           # Rendering tab Alleanze, Creator Partiti, Decreti, Dati Reali
│   ├── audio.js                # WebAudio campanello presidenziale, brusio Aula, esito voto
│   ├── storage.js              # Salvataggio partita & record in localStorage
│   └── main.js                 # Controller principale, navigazione tab, loop UI
└── tests/
    └── logic.test.mjs          # Unit test (node --test) su seggi, alleanze, quorum, voti, fiducia
```

Più integrazione nel portfolio:
- `assets/js/catalog-data.js` (voce `emiciclo` in `games`);
- `tools/quality/e2e/emiciclo.spec.mjs` (Playwright desktop + `mobile-chromium` iPhone 13).

---

## 5. Piano di Implementazione a Fasi (per l'agente esecutore)

### Fase 1 — Pipeline Dati `dati.camera.it`
- Implementare `scripts/fetch-camera-data.mjs` con le query SPARQL OCD sulla XIX Legislatura (`repubblica_19`).
- Generare e salvare `src/data/camera-snapshot.json` (con gruppi reali, somma esatta 400 seggi, matrice di co-voto, coesione, presenza e almeno 30 atti/decreti reali).
- Gestire il caso in cui l'endpoint sia lento/parziale con paginazione e validazione dello schema JSON.

### Fase 2 — Motore di Simulazione Puro (`src/engine/`)
- `model.js`: gestione 400 seggi invariante (la somma dei seggi di tutti i gruppi deve restare sempre 400), creazione partito custom, scissione, fusione, ricalcolo elettorale D'Hondt/proporzionale con soglia.
- `coalition.js`: calcolo compatibilità basato su `coVoteMatrix` + `topicVector`, trattative, stabilità coalizione, verifica maggioranza (`>= 201`).
- `vote-sim.js`: simulazione deterministica/seedabile dei 400 voti individuali, numero legale, maggioranza semplice/assoluta/qualificata, questione di fiducia, voto segreto, conteggio franchi tiratori e confronto con `realOutcome`.
- Scrivere `tests/logic.test.mjs` coprendo tutti gli invarianti (400 seggi, quorum, fiducia persa = crisi, voto segreto aumenta varianza, creazione partito).

### Fase 3 — Emiciclo Interattivo & UI Mobile-First
- `src/ui/hemicycle.js`: generare coordinate polari a semicerchio (8–10 file concentriche) per esattamente 400 seggi ordinati per blocco/gruppo, con animazione LED progressiva durante lo scrutinio e hit-testing al tap.
- `index.html`, `styles.css`, `src/ui/panels.js`, `src/main.js`: implementare le 4 tab, il modale *Nuovo Partito*, il compositore *Decreto + Emendamenti*, il tabellone luminoso Montecitorio e `src/audio.js` (campanello della Presidenza).

### Fase 4 — PWA, Catalogo, Dev Server e Verifiche Portfolio
- Aggiungere `manifest.json`, `sw.js` (prefisso `emiciclo-` + `__BUILD_ID__`), `icons/icon-192.svg`, `icons/icon-512.svg`, `package.json`, `scripts/dev.mjs`.
- Registrare `emiciclo` in `assets/js/catalog-data.js`.
- Scrivere `tools/quality/e2e/emiciclo.spec.mjs` verificando su `chromium` e `mobile-chromium` (iPhone 13 verticale): caricamento senza errori/404, zero overflow orizzontale, creazione di un nuovo partito, formazione di un'alleanza e simulazione completa di un decreto fino al tabellone finale.
- Eseguire e far passare:
  1. `node scripts/check-syntax.mjs`
  2. `node scripts/run-tests.mjs games/emiciclo`
  3. `node scripts/audit-projects.mjs --baseline=tools/quality/audit-baseline.json`
  4. `node scripts/audit-pages.mjs`
  5. `cd tools/quality && npx playwright test e2e/emiciclo.spec.mjs --project=mobile-chromium --project=chromium`
