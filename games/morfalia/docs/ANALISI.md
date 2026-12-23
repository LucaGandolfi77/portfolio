# Morfalia: analisi e proposte

*Revisione del 22–23 dicembre 2026, versione analizzata 0.1.0, consegnata con la 0.2.0.*

## Aggiornamento: cosa è stato fatto nella 0.3.0 (23 dicembre 2026)

Le cinque proposte consigliate al §9 sono state costruite. Il resto del documento descrive il gioco **prima** di questo lavoro (0.1.0 e 0.2.0) e resta come storia delle scelte.

| Proposta | Stato |
|---|---|
| D1 identità | Fatta: Gemma, Orsola, Campanili, innesti, Quaderno dei Canti, 6 Biomini ridisegnati. Gli id interni non cambiano, quindi i salvataggi non vanno migrati. |
| A1, A2, A10 prestazioni | Fatte: oggetti e caselle a gruppi, aggiornati solo quando cambiano. |
| D3 guida nel mondo, D8 movimento | Fatte: campanella e freccia, percorso A*, separazione dai personaggi. |
| D9 interfaccia più leggera | In parte: pulsanti e innesti compaiono quando servono; il dock ha ancora 7 voci a gioco avanzato. |
| D5 arte delle regioni, D10 musica, A9 audio | Fatte, tranne i dislivelli del terreno. L'audio nasce ancora all'avvio della partita. |
| D6 cast in Blender, A5 compressione | Fatte per Gemma, Orsola e i 7 Custodi. I Biomini restano sculture nel codice. |
| D2 Accordi, D4 ritmo, D7 Biomini vivi, D11 storia corale, D12 accessibilità, A3, A4, A6, A7 | Da fare. La regola "ricetta dell'Habitat = creatura" è ancora quella: è la somiglianza più grande che resta. |

![Orsola e i Custodi](img/cast-030.jpg)

![Le cinque regioni, stato arido](img/regioni-030.jpg)

![Telefono: guida e interfaccia che cresce](img/telefono-030.jpg)

| Misura (viewport da telefono sul Mac, non un telefono vero) | Prima | 0.3.0 |
|---|---|---|
| Draw call per frame | 600-635 | 44-55 |
| Triangoli per frame | 69-73 mila | 139-206 mila (più decori e bordi) |
| CPU di `render()`, p50 | 2,0-2,5 ms | 0,4-0,5 ms |
| Modelli dei personaggi | 247 kB (0.2.0) | 185 kB |
| Capitolo 1 | 49 tocchi (giocatore esperto) | 35 tocchi (seguendo solo la guida) |

Musica controllata con un'esportazione fuori linea (picchi e volume medio di ogni regione), non ascoltata.

---

## In breve

Morfalia ha una base tecnica sana e già giocabile. Il ciclo "raccogli, costruisci un Habitat, arriva un Biomino" funziona con il tocco (una risorsa si raccoglie con un solo tocco), i dati sono separati dal codice e c'è un test che simula l'intera campagna.

I problemi principali sono tre:

1. **Originalità.** L'impianto del gioco ricalca da vicino un gioco commerciale del 2026: protagonista che copia i poteri delle creature, professore-pianta, Habitat che attirano una creatura precisa, un "dex" con rarità, il trio iniziale Erba/Acqua/Fuoco. Il test dei nomi vietati (`tests/verify.mjs:42`) mostra che la fonte era nota, ma quel test controlla solo le parole, non la struttura.
2. **Ritmo e profondità.** Con input reali il primo Habitat si ottiene in meno di 30 secondi di gioco. Ogni capitolo ha 3 o 4 missioni, quindi la storia si consuma in fretta, mentre la lunga coda (50 Habitat, 56 Biomini) non ha obiettivi intermedi.
3. **Aspetto.** Per gran parte del gioco il terreno "arido" è una distesa piatta marrone o grigia. Il protagonista era una figura Kenney generica che, dalla telecamera alle spalle, si legge come un cubo scuro.

In questo ramo ho corretto 10 bug piccoli e chiari (tra questi uno che poteva murare Mimo per sempre), e ho creato in Blender un nuovo protagonista originale, protetto da un fallback sicuro. Le proposte più grandi restano da scegliere.

---

## 1. Come ho verificato

| Voce | Valore |
|---|---|
| Hardware | MacBook con Apple M1, 8 GB, macOS (Darwin 27.2) |
| Browser | Chromium headless (Playwright) con WebGL su ANGLE Metal (`ANGLE Metal Renderer: Apple M1`) |
| "Telefono" | viewport 390×844 a densità 3 con user agent iPhone 13. **Non è un telefono vero**: GPU e CPU sono quelle del Mac |
| Server | server statico del repo (`tools/quality/serve.mjs`) sul mio worktree, service worker bloccato per misurare i download reali |

Il gioco è stato verificato in tre modi:

- **Input reali** (clic e tocchi sul canvas e sui pulsanti, nessuna modifica dello stato): apertura, intro, raccolta, menu Crea e Zaino, piazzamento in modalità costruzione, nascita dell'Habitat Focolare con l'arrivo di Bracino, amicizia con Fogliolo con un tocco, riparazione del Santuario del Seme e arrivo dei primi Custodi sulla chiatta solare, apertura di tutti i pannelli del dock. Le azioni chiave del capitolo 1 sono state giocate così in più partite (49 tocchi e circa 36 s per un giocatore efficiente). Due di queste partite hanno fatto emergere i bug 6, 9 e 10 (§5).
- **Scorciatoie di stato** (dichiarate): sblocco e viaggio nelle regioni 2–5, impostazione dell'ora per notte e giorno. Le regioni successive le ho **viste**, non giocate.
- **Lettura del codice** di tutti i file sorgente e dati, più il test di campagna già esistente (`tests/verify.mjs`), che arriva fino al finale.

Script e risultati grezzi (`play.mjs`, `ch1.mjs`, `ab.mjs`, `stall3.mjs`, `before-report.json`, `after-report.json`, `ab.json`) sono salvati fuori dal repo, nella cartella di appunti condivisa delle sessioni (`side-session-notes/…/morfalia-misure/`).

## 2. Misure

| Misura | Desktop 1280×800 | "Telefono" 390×844 |
|---|---|---|
| Byte scaricati al primo avvio (v0.1.0) | 1.297 kB | 1.297 kB |
| di cui `vendor/three.js` | 818 kB (63%) | |
| Byte scaricati (v0.2.0, con `mimo.glb`) | 1.415 kB (+118 kB) | 1.415 kB |
| Dalla pagina al personaggio pronto (locale) | 2,0–2,9 s | 2,0–2,5 s |
| Draw call per frame, Landa | **740–760** | **600–635** |
| Triangoli per frame | 77–82 mila | 69–73 mila |
| Tempo CPU di `render()` nel gioco (p50 / p95) | 2,3–3,2 / 3,8–6,4 ms | 2,0–2,5 / 2,9–5,2 ms |
| 60 render di fila, senza pause (p50 / p95) | 4,5 / 8,4 ms | **24,6 / 49,1 ms** |
| Intervallo tra frame (p50) | 16,7 ms | 16,7 ms |
| Geometrie in memoria dopo il giro delle 5 regioni (v0.1.0) | 943 → **2.529** | 924 → 2.472 |
| Le stesse, dopo la correzione | **584** | 580 |
| Salvataggio | JSON da 184 kB in localStorage ogni 12 s, 2,4 ms per serializzarlo sul M1 | |

Scatti lunghi, spiegati:

- **2,4–3,1 s subito dopo "Inizia Nuova Avventura".** Il profilo CPU li attribuisce a `new AudioContext()` dentro `sound.unlock()` (`src/engine/audio.js:11`). In Chromium headless senza scheda audio l'avvio è lentissimo; su un telefono vero di solito è molto più breve. **Non l'ho verificato su un dispositivo.** Conviene comunque creare l'audio al primo tocco sulla schermata del titolo, non dentro l'avvio della partita (vedi A9).
- **300–1.500 ms durante le prime raccolte.** Sono legati alla prima apparizione di effetti e oggetti nuovi, probabilmente la compilazione degli shader. Non li ho isolati con certezza.

Attenzione al dato "telefono": il tempo di `render()` nel gioco misura solo l'invio dei comandi dal JavaScript, sul M1. Con 60 render di fila senza pause, a 390×844 con densità 3 si sale a 24,6 ms (p50) e 49 ms (p95), contro 4,5 ms su desktop. Non è un tempo GPU misurato: è l'attesa che si crea quando la coda dei comandi si riempie, un indizio che il costo stia nei pixel. `resize()` limita la densità a 2 (`renderer3d.js`, `Math.min(devicePixelRatio, 2)`); abbassarla a 1,5 sugli schermi piccoli è un guadagno rapido da provare su un telefono vero.

Il problema di prestazioni più concreto sono le **draw call**: 600–760 per frame sono troppe per un telefono medio. In pratica sono una per ogni ciuffo d'erba, sasso, albero e oggetto (vedi A1).

---

## 3. Cosa funziona e va tenuto

- **Il tocco.** Un solo tocco su una risorsa porta Mimo fin lì e la raccoglie (`setTapTarget`, `src/engine/simulation.js:275`). La scelta dell'oggetto sotto il dito tramite raycast (`renderer3d.js:277`) fa coincidere il tocco con quello che si vede.
- **Il premio del ripristino.** Il passaggio da arido a rigoglioso è il cuore emotivo del gioco: le caselle cambiano colore e materiale, compaiono erba e fiori, la musica si arricchisce con il livello di Armonia (`audio.js:61`).
- **I dati separati dal codice.** Biomini, Habitat, ricette, missioni e Custodi sono tabelle in `src/data/`, facili da bilanciare e da tradurre.
- **Le sottotrame dei 7 Custodi** (`src/data/visitors.js`): 3 passi ciascuna, con dipendenze tra loro (Nives aspetta la lettera di Marco). È la scrittura migliore del gioco.
- **I 10 diari dei Custodi** come racconto ambientale.
- **Salvataggio esportabile e importabile** come testo (`hud.js:789`), con una piccola migrazione per mappe più grandi (`storage.js`).
- **Il test di campagna** (`tests/verify.mjs`), che porta lo stato dal capitolo 1 al finale e controlla l'integrità dei dati.
- **PWA completa**: manifest, service worker versionato, gioco interamente offline.

## 4. Cosa è debole, area per area

**Ciclo principale e divertimento.** Il ciclo base è chiaro, ma le scelte sono poche. Ogni Habitat è una ricetta fissa ("1 Falò accanto a 1 Panchina") che il diario mostra per intero (`hud`, pannello Habitat): il giocatore esegue, non scopre. Non c'è nessuna tensione, nemmeno leggera: niente meteo che ostacola, niente bisogni dei Biomini che cambiano.

**Ritmo.** Con tocchi reali la prima missione (4 Rami e 3 Pietre) si chiude in circa 4 secondi, il Focolare con Bracino arriva in circa 25 secondi di gioco e il Santuario si ripara in circa 36 secondi (`ch1.mjs`). Ogni capitolo ha 3 o 4 missioni (16 in tutto, `src/data/story.js:104`), quindi un giocatore deciso può vedere tutta la storia in poco tempo. La lunga coda (50 Habitat, 56 Biomini) non ha traguardi intermedi né ricompense che cambino il modo di giocare.

**Progressione.** I poteri si sbloccano parlando una volta con il Biomino che li insegna, e l'energia si ricarica da sola (+1 ogni 3,5 s, `simulation.js:1364`) fino a 100. Dopo il capitolo 2 l'energia non pesa più. I livelli di Armonia (`config.js`, soglie 80/190/340/520) danno soprattutto musica e percentuali.

**Difficoltà.** È assente per scelta, e va bene per un gioco cozy. Però le carezze davano Armonia infinita (bug corretto, vedi §5), e così l'unica economia si poteva aggirare con un solo pulsante.

**Controlli.** Il tocco per camminare non ha ricerca del percorso: Mimo va in linea retta e si ferma contro il primo ostacolo. Il caso peggiore (bloccato per sempre) è corretto, ma girare intorno a uno stagno resta compito del giocatore. Il joystick flottante funziona. La rotazione della telecamera è un pulsante a scatti, senza gesto con due dita.

**Interfaccia.** In tutto ci sono 7 pulsanti nel dock, 9 poteri nella barra e 5 elementi in alto: sul telefono sono molti, e i poteri bloccati occupano la barra fin dal primo minuto. Dopo "Crea" bisogna aprire lo Zaino, trovare l'oggetto e premere "Posiziona" (`hud.js:435`): manca un "Posiziona ora". Due bug visivi corretti: le schede dei pannelli schiacciate e la pillola della regione coperta sul telefono.

**Tutorial.** L'introduzione è un monologo di 4 battute del Professore, poi una missione nel banner in alto e una Guida Rapida testuale. Niente indica nel mondo cosa toccare: nessuna freccia, nessun oggetto evidenziato. Per chi gioca sul telefono, i primi minuti si reggono solo sul testo.

**Storia e scrittura.** Il tono è caldo, l'italiano è curato. Però quasi tutta la trama passa per un solo personaggio che spiega (`story.js`: ogni intro di capitolo è del Prof. Intreccio), con frasi da guida ("Usa Zampillo per…"). I Biomini hanno 2–3 battute generiche ciascuno. Il mistero dei Custodi è buono ma arriva tardi.

**Direzione artistica.** Lo stile low-poly è coerente, ma lo stato "arido", cioè quello in cui il giocatore passa più tempo, è una distesa piatta e uniforme (`prima-telefono.jpg`, Foresta e Isole in particolare). Mancano variazioni di altezza, colore e luce. La Foresta di Nebbia non ha nebbia, e le Isole Sospese sembrano un pavimento grigio con un bordo.

**Personaggi.** I Biomini sono sculture procedurali di sfere e coni (`models3d.js`), simpatiche ma poco distinguibili tra loro alla distanza di gioco. Il protagonista e gli umani erano figure Kenney CC0: corrette sul piano legale, ma generiche e senza legame con il mondo. Dalla telecamera dietro le spalle Mimo si leggeva come un cubo scuro.

**Scene.** I Santuari sono il momento clou di ogni capitolo, ma sono modelli semplici e il prima/dopo è poco teatrale. La Teca del Risveglio, la scena iniziale, è una cupola di vetro su una base.

**Luci.** Ci sono una luce solare con ombre PCF (`renderer3d.js:74`) e una tinta per l'ora del giorno. La notte funziona, con una tinta blu (`dopo-telefono.jpg`). Mancano luci calde locali di notte (falò, lanterne) e la nebbia di regione.

**Animazione.** Le figure Kenney avevano 10 clip condivise; i Biomini ondeggiano e saltellano in modo procedurale. Nessun Biomino reagisce davvero al giocatore o all'Habitat.

**Suono.** La musica è un arpeggio pentatonico di 16 note, una ogni 1,15 s, uguale in tutte le regioni (`audio.js:61`). Dopo pochi minuti è ripetitiva. Gli effetti sono toni sintetici senza variazioni. Non c'è nessun suono d'ambiente: né vento, né mare, né foresta.

**Accessibilità.** Lo zoom è bloccato (`index.html:5`, `user-scalable=no`). Non c'è supporto per `prefers-reduced-motion` né un focus visibile per la tastiera. Molte informazioni sono affidate alle emoji e al colore, e non c'è un'opzione per la dimensione del testo.

**Salvataggi.** Bene l'esportazione. Però c'è un solo slot, il JSON contiene tutte le 5 mappe (184 kB) ed è riscritto ogni 12 secondi, e prima di questa revisione non si salvava alla chiusura dell'app (corretto). La migrazione riguarda solo la dimensione delle mappe, non una versione dello schema.

**Prestazioni.** Vedi §2. Ci sono 600–760 draw call. `render()` scorre tutte le 2.760 caselle a ogni frame (`renderer3d.js:835`). La scelta dell'oggetto toccato confronta ogni colpo del raycast con tutti gli oggetti della regione (`renderer3d.js:277`). La perdita di geometrie è corretta.

**Architettura.** `simulation.js` è una classe di 1.517 righe che fa mondo, poteri, Habitat, missioni, Custodi, tempo, meteo e salvataggio. `hud.js` (850 righe) costruisce l'interfaccia con `innerHTML` (12 punti) e ridisegna ogni 0,45 s. Il renderer e la simulazione comunicano bene tramite callback, ed è una buona base per separare i sistemi.

**Test.** Il test Node è ampio. I test e2e (5, Playwright) coprono personaggi, camminata, tocco sul Santuario e Custodi. Due problemi: la configurazione condivisa riusa qualunque server stia già sulla porta 4173, anche quello di un altro worktree, e allora i test girano sul codice sbagliato. E il test della camminata dipendeva dalla velocità dei frame (corretto).

## 5. Bug

### Corretti in questo ramo (un commit ciascuno, tranne il n. 8)

| # | Bug | Come riprodurlo (v0.1.0) | Commit |
|---|---|---|---|
| 1 | Perdita di memoria: le geometrie rimosse dalla scena non venivano liberate | fai un giro delle 5 regioni: `renderer.info.memory.geometries` passa da 943 a 2.529 | `fix(morfalia): free mesh geometries…` |
| 2 | Le schede dei pannelli (Habitat, Biopedex, Crea…) erano schiacciate a pochi pixel, senza etichette | apri Habitat o Biopedex, su desktop o su telefono | `fix(morfalia): sheet tabs…` |
| 3 | Sul telefono la pillola della regione e dell'Armonia finiva sotto l'orologio | viewport 390 px: nome della regione illeggibile | `fix(morfalia): region pill…` |
| 4 | "Accarezza" dava +4 Armonia all'infinito | tocca un Biomino, scegli Accarezza, ripeti circa 20 volte: la regione sale di livello senza costruire niente | `fix(morfalia): petting gives harmony once a day…` |
| 5 | Nessun salvataggio alla chiusura: si perdevano fino a 12 s | raccogli e chiudi subito l'app | `fix(morfalia): save when the app is hidden…` |
| 6 | Il tocco per camminare restava bloccato per sempre contro un ostacolo | costruisci un Falò, poi tocca la casella subito dietro nella stessa riga in modalità costruzione: Mimo spinge contro il Falò e la Panchina non viene mai piazzata | `fix(morfalia): tap-to-walk no longer stuck…` (con test di regressione) |
| 7 | La descrizione della pagina prometteva 30 Habitat (sono 50) | `index.html:10` | `fix(morfalia): the page description says 50…` |
| 8 | Il test e2e della camminata dipendeva dal frame rate | con la GPU la camminata finiva prima del controllo | nel commit del campione |
| 9 | **Mimo murato per sempre dalle sue costruzioni** (blocca la partita salvata) | fermati vicino al bordo di una casella (per esempio x = 35,87) e piazza un Falò sulla casella accanto (36): il corpo di Mimo (raggio 0,28) ci sporge dentro, e da lì nessun passo è più permesso, né con il tocco né con il joystick. Lo stesso succede scavando uno stagno con Zampillo | `fix(morfalia): Mimo can no longer be walled in…` (con test) |
| 10 | Un Biomino dietro un ostacolo non si poteva raggiungere | Fogliolo fermo dietro il Falò appena costruito: il tocco lo seleziona, Mimo si ferma contro il Falò e non succede niente, quindi la missione "2 amici" si blocca per chi gioca solo con il tocco | `fix(morfalia): talk to a character within reach…` (con test) |

### Aperti (non corretti: sono più grandi o vanno decisi)

- **Mimo attraversa il Professore e i Biomini.** Non c'è collisione con i personaggi: si vede nello screenshot della raccolta, dove Mimo sta dentro il Professore. Serve un raggio di separazione morbido.
- **Nessuna ricerca del percorso** (vedi D8).
- **A volte serve un secondo tocco su un Biomino**: mentre Mimo cammina, il Biomino si sposta e la camminata punta alla posizione vecchia. È successo in 2 partite su 3. Andrebbe seguito durante la camminata.
- **Alcune risorse non si raggiungono con il tocco** (per esempio un Ramo a (35,12) e una Pietra a (39,21) in una partita): stanno dietro l'acqua o altri ostacoli, e senza ricerca del percorso il tocco non arriva.
- **La configurazione e2e condivisa riusa il server di altri worktree** sulla porta 4173 (`tools/quality/playwright.config.mjs`, `reuseExistingServer`).

---

## 6. Originalità

Il copyright non protegge le meccaniche in sé, ma la regola del portfolio chiede giochi originali, e qui **l'insieme** è riconoscibile. Il test `tests/verify.mjs:42` vieta proprio i nomi di quel gioco, del suo protagonista e del suo professore: i nomi sono stati cambiati, la struttura no.

### Somiglianze di impianto (le più importanti)

| Elemento | Dove | Somiglia a | Proposta originale |
|---|---|---|---|
| Protagonista "Mimo" che **copia** i poteri delle creature, nato da una teca | `story.js:10–22`, `config.js` (POWERS), `blender/build_kenney.py` (era `character-alien`, viola) | il protagonista mutaforma del gioco commerciale del 2026 su un mondo da ripopolare | **Gemma**, spirito-germoglio di porcellana (il campione di questo ramo). Non copia nessuno: ogni amicizia lascia un **innesto** (un seme-sigillo) nel suo nucleo, che si illumina del colore del potere. Silhouette con due foglie e un viticcio; avorio, verde acqua e ambra. |
| Mentore "Prof. Intreccio", professore-pianta coperto di foglie | `story.js` (tutte le intro), `renderer3d.js:677` (corona di foglie) | il professore-pianta di quel gioco | **Orsola la Campanaia**: un'anziana automa di ottone e muschio che suonava le campane della valle. La Valle è "Silente" perché le campane tacciono: ogni Santuario diventa un **campanile** da far risuonare. Sagoma alta e stretta a campana, ottone brunito e verde rame. |
| Regola centrale: un Habitat costruito con una ricetta attira una creatura precisa | `src/data/habitats.js` (50 ricette), `simulation.js:804` | la stessa regola del gioco del 2026 | **Accordi**: ogni oggetto emette una nota (acqua, fuoco, vento, legno, vetro) e i Biomini rispondono a un accordo di 3 note in un raggio, più il momento del giorno. Si scopre ascoltando: il diario mostra le note già sentite, non la ricetta. |
| "Biopedex" con rarità a stelle e numero progressivo | `hud.js` (pannello dex), `biomini.js:572` (RARITIES) | il "dex" dei giochi di mostriciattoli | **Quaderno dei Canti**: ogni pagina è uno spartito con il verso del Biomino. Le rarità diventano **timbri**: Sussurro, Voce, Coro, Eco, Leggenda. |
| Trio iniziale Erba/Acqua/Fuoco (Fogliolo, Gocciolino, Bracino) e tabella di elementi | `biomini.js:5–36`, campo `element` | il trio iniziale e i tipi dei giochi di mostriciattoli | Il primo trio diventa **Legno, Vetro e Ottone**, i materiali della valle, ognuno legato a un suono. Gli elementi diventano timbri (Legno, Vetro, Ottone, Pietra, Vento, Spora, Luce). |
| Poteri di campo "Taglio" e "Spacca" per aprire la strada | `config.js` (POWERS: cut, smash) | le mosse da esplorazione dei giochi di mostriciattoli | Gli **innesti** di Gemma prendono il nome dal gesto e dal suono: Ronzio (taglia i rovi facendoli vibrare), Rintocco (spacca la roccia con una nota grave). |

### Creature troppo vicine a modelli noti (archetipo e dettaglio insieme)

| Biomino | Dove | Somiglia a | Proposta |
|---|---|---|---|
| Voltacchio, scoiattolo giallo con la coda a saetta | `biomini.js:118` | il noto scoiattolo elettrico | **Grillotto**: un grillo di ottone che accumula carica sfregando le zampe. Verde bronzo con ali a ventaglio, scintille azzurre. |
| Scintillino, cucciolo elettrico dalle orecchie a punta | `biomini.js:309` | la mascotte elettrica più famosa | **Bobina**: un bruco di filo di rame avvolto a spirale, che si illumina a tratti. Rame e verde ossido. |
| Fornacino, tartaruga con il guscio-fornace | `biomini.js:138` | la testuggine di carbone | **Mattonella**: una lumaca il cui guscio è un piccolo forno di mattoni con lo sportello. Terracotta e fuliggine, una fiammella nello sportello. |
| Ciotolino, pietra tonda con braccia forti | `biomini.js:108` | il sasso con le braccia | **Ciottolaia**: un mucchietto di sassi di fiume impilati che si ricompone quando cade. Grigio-azzurro con muschio, senza braccia: rotola. |
| Astralio, cervo stellare leggendario | `biomini.js:238` | il cervo leggendario dalle corna luminose | **Lanterna Madre**: una grande falena notturna con le ali a vetrata, che appare solo quando tutti i campanili suonano insieme. Blu notte e oro. |
| Nubolino, pecorella di nuvola | `biomini.js:218` | l'uccello-nuvola e la pecora lanosa | **Sbuffo**: una teiera di porcellana viva che sbuffa nuvolette. Bianco e blu cobalto. |

Gli altri Biomini sono archetipi comuni (riccio, granchio, rana, gufo…) e non mi sembrano copie. Il loro problema è l'essere generici, non la somiglianza.

### Altri materiali

- **Figure Kenney** (Professore e Custodi): licenza CC0, accreditate, quindi lecite. Però sono le stesse figure di molti altri giochi: meglio sostituirle (vedi elenco Blender).
- **Musica e suoni**: sono sintetizzati nel codice (`audio.js`), quindi originali.
- **Interfaccia** (dock, foglio dal basso, pillole): uno schema comune per le app mobili, nessun problema.

---

## 7. Proposte di design

Effort: S = meno di un giorno, M = qualche giorno, L = una o più settimane. Priorità: 1 = subito.

1. **Identità originale (premessa e nomi).** *Problema:* l'impianto ricalca un gioco commerciale (§6). *Modifica:* Gemma al posto di Mimo; Orsola la Campanaia al posto del Prof. Intreccio; Quaderno dei Canti al posto del Biopedex; innesti al posto di Morfomimosi; i 6 Biomini della tabella ridisegnati; testi di intro e missioni riscritti sul tema delle campane. Le regole restano per ora quelle attuali. *Beneficio:* il gioco diventa pubblicabile secondo la regola del portfolio e acquista un'identità sua (la Valle Silente trova un senso). *Effort:* M. *Rischio:* medio (i vecchi salvataggi vanno migrati: si fa con una mappa degli id). *Priorità:* 1.
2. **Nuova regola degli Accordi.** *Problema:* le ricette fisse degli Habitat sono il cuore copiato e tolgono la scoperta. *Modifica:* ogni oggetto ha una nota e ogni Biomino risponde a un accordo di 3 note più una condizione (ora, meteo); il diario registra le note sentite. Le 50 ricette diventano 50 accordi nei dati. *Beneficio:* la scoperta diventa vera e il tema sonoro unisce tutto il gioco. *Effort:* L. *Rischio:* alto (va ribilanciato tutto). *Priorità:* 3.
3. **I primi 10 minuti guidati nel mondo.** *Problema:* l'introduzione è solo testo. *Modifica:* evidenziare la prossima cosa da toccare (anello pulsante e freccia sul bordo dello schermo), sbloccare i pulsanti del dock e i poteri uno alla volta, "Posiziona ora" subito dopo "Crea", e un'anteprima della casella valida in modalità costruzione. *Beneficio:* chi gioca sul telefono capisce senza leggere. *Effort:* M. *Rischio:* basso. *Priorità:* 1.
4. **Ritmo dei capitoli.** *Problema:* 3–4 missioni per capitolo; il capitolo 1 si chiude in pochi minuti. *Modifica:* 6–8 obiettivi per capitolo, alternando costruzione, scoperta e racconto; una richiesta di un Biomino al giorno; un traguardo ogni 5 Habitat con una ricompensa che cambia il gioco (un nuovo oggetto, una scorciatoia, un vestito per Gemma). *Beneficio:* la sessione media si allunga senza riempitivi. *Effort:* M. *Rischio:* basso. *Priorità:* 2.
5. **Direzione artistica dello stato arido.** *Problema:* il terreno arido è piatto e uniforme, eppure è la scena più vista. *Modifica:* crepe, ciuffi secchi, sassi e piccoli dislivelli per lo stato arido; nebbia e colori per regione (la Foresta con la nebbia viola, le Isole con il mare di nuvole e i bordi sospesi); il ripristino che si propaga con un'onda di colore. *Beneficio:* il contrasto prima/dopo, che è il premio del gioco, raddoppia. *Effort:* M. *Rischio:* basso (con l'instancing di A1 il costo resta contenuto). *Priorità:* 2.
6. **Un cast unico modellato in Blender.** *Problema:* figure Kenney generiche e Biomini fatti di primitive. *Modifica:* stessa pipeline del campione (script headless, 7 ossa, clip proprie, fallback): mentore, 7 Custodi, poi i Biomini che insegnano i poteri. *Beneficio:* personaggi espressivi e riconoscibili, il punto che ti sta più a cuore. *Effort:* L (a tappe). *Rischio:* medio sul peso, da tenere sotto controllo con gltfpack. *Priorità:* 2.
7. **Biomini che reagiscono.** *Problema:* ondeggiano soltanto. *Modifica:* reazioni al giocatore (saluto, timidezza), attività legate all'Habitat (dormire sulla panchina, nuotare nello stagno), bisogni leggeri (fame, compagnia). *Beneficio:* il villaggio sembra vivo. *Effort:* M. *Rischio:* basso. *Priorità:* 3.
8. **Movimento.** *Problema:* niente percorso intorno agli ostacoli, niente collisione con i personaggi. *Modifica:* A* su griglia 60×46 per il tocco (economico) e separazione morbida da Professore e Biomini. *Beneficio:* meno frustrazione sul telefono. *Effort:* S–M. *Rischio:* basso. *Priorità:* 1.
9. **Interfaccia più leggera sul telefono.** *Problema:* 21 controlli sempre visibili. *Modifica:* barra dei poteri con solo i poteri sbloccati; dock a 5 voci (Storia, Crea+Zaino, Azione, Quaderno, Mappa); orologio ed energia uniti in una sola pillola. *Beneficio:* più mondo visibile, meno errori di tocco. *Effort:* M. *Rischio:* basso. *Priorità:* 2.
10. **Musica e ambiente per regione.** *Problema:* un solo arpeggio in loop. *Modifica:* una scala e uno strumento per regione, strati che entrano con l'Armonia, suoni d'ambiente (vento, mare, foresta di notte), variazioni casuali negli effetti. Con il tema delle campane, ogni campanile restaurato aggiunge un rintocco alla musica. *Beneficio:* atmosfera, il secondo punto che ti piace di più. *Effort:* M. *Rischio:* basso. *Priorità:* 2.
11. **Storia corale.** *Problema:* il mentore spiega tutto. *Modifica:* togliere al mentore le istruzioni (le passa al tutorial nel mondo) e dare la parola ai Biomini e ai Custodi; un diario trovato a metà di ogni capitolo; un piccolo colpo di scena per capitolo. *Beneficio:* la storia si scopre, invece di essere spiegata. *Effort:* M. *Rischio:* basso. *Priorità:* 3.
12. **Accessibilità.** *Problema:* zoom bloccato, niente riduzione del movimento, informazioni affidate al solo colore. *Modifica:* togliere `user-scalable=no`, rispettare `prefers-reduced-motion` (meno particelle e scuotimenti), dimensione del testo regolabile, focus visibile, etichette testuali accanto alle emoji importanti. *Beneficio:* più persone possono giocare. *Effort:* S. *Rischio:* basso. *Priorità:* 1.

## 8. Proposte di architettura

1. **Meno draw call.** *Problema:* 600–760 per frame (§2). *Modifica:* `InstancedMesh` per i decori ripetuti (ciuffi, fiori, sassi, alberi secchi, nodi di risorse) e geometrie fuse per tipo di oggetto statico, ricostruite solo quando la regione cambia. *Beneficio:* meno batteria e meno calore sul telefono, margine per l'arte di D5. Obiettivo: meno di 150. *Effort:* M. *Rischio:* medio (la scelta dell'oggetto toccato va adattata alle istanze). *Priorità:* 1.
2. **Caselle aggiornate solo quando cambiano.** *Problema:* `render()` scorre 2.760 caselle a ogni frame (`renderer3d.js:835`). *Modifica:* la simulazione segnala le caselle modificate e il renderer aggiorna solo quelle. *Beneficio:* CPU libera ogni frame. *Effort:* S. *Rischio:* basso. *Priorità:* 1.
3. **Simulazione divisa in sistemi.** *Problema:* `simulation.js` ha 1.517 righe con tutto dentro. *Modifica:* moduli `world` (caselle e oggetti), `powers`, `habitats`/accordi, `quests`, `visitors`, `clock` (tempo e meteo) e `save`, collegati da un piccolo bus di eventi già in stile callback. Un sistema alla volta, con il test di campagna come rete di sicurezza. *Beneficio:* modifiche più sicure, ed è il prerequisito per D2. *Effort:* M–L. *Rischio:* medio. *Priorità:* 2.
4. **Interfaccia con componenti piccoli.** *Problema:* `innerHTML` in 12 punti e ridisegno ogni 0,45 s. *Modifica:* funzioni che creano gli elementi una volta sola e aggiornano solo i testi e le barre che cambiano; i testi dei dati inseriti con `textContent`. *Beneficio:* meno lavoro per frame e niente rischi se un giorno i testi arrivano da fuori. *Effort:* M. *Rischio:* basso. *Priorità:* 3.
5. **Pipeline dei modelli completa.** *Problema:* `mimo.glb` pesa 114 kB non compresso, mentre i 9 personaggi Kenney insieme pesano 103 kB con gltfpack. *Modifica:* passare `mimo.glb` in `scripts/pack.mjs` (gltfpack 0.25, scaricato al momento da npm con `npx`: **serve il tuo OK per il download**); aggiungere un limite di peso per GLB nel test. *Beneficio:* stimo circa 35–45 kB invece di 114. *Effort:* S. *Rischio:* basso. *Priorità:* 1.
6. **three.js più leggero.** *Problema:* 818 kB, il 63% del download. *Modifica:* una build ridotta con solo i moduli usati (renderer, materiali standard, GLTFLoader, meshopt, SkeletonUtils), generata da uno script e salvata in `vendor/`. *Beneficio:* stimo meno di 450 kB. *Effort:* M. *Rischio:* medio (servono strumenti di build: da chiederti prima di scaricare). *Priorità:* 3.
7. **Salvataggio più piccolo e versionato.** *Problema:* 184 kB riscritti ogni 12 s; la migrazione riguarda solo la dimensione delle mappe. *Modifica:* salvare il seme della mappa più le differenze; un campo `schema` con migrazioni numerate; scrivere solo se qualcosa è cambiato. *Beneficio:* salvataggi istantanei e sicuri tra versioni, cosa necessaria per D1. *Effort:* M. *Rischio:* medio. *Priorità:* 2.
8. **Test più affidabili.** *Problema:* la configurazione condivisa riusa il server sulla porta 4173 anche se è di un altro worktree; non esiste un test di gioco con input reali né un limite di prestazioni. *Modifica:* `reuseExistingServer: false` oppure un controllo della radice servita; il mio `ch1.mjs` diventa un test e2e del capitolo 1 giocato con i tocchi; un test che fallisce se le draw call superano una soglia o se le geometrie crescono dopo un giro delle regioni. *Beneficio:* le regressioni emergono subito. *Effort:* S. *Rischio:* basso. *Priorità:* 1.
9. **Audio creato al primo tocco.** *Problema:* `new AudioContext()` dentro l'avvio della partita (2,4 s in headless). *Modifica:* crearlo al primo tocco sulla schermata del titolo e programmare la musica con un piccolo scheduler sul clock audio invece di `setInterval`, che va fuori tempo quando la pagina rallenta. *Beneficio:* avvio della partita più rapido, musica regolare. *Effort:* S. *Rischio:* basso. *Priorità:* 2.
10. **Scelta del tocco in tempo costante.** *Problema:* `pickObjectAt` confronta ogni colpo del raycast con tutti gli oggetti (`renderer3d.js:277`). *Modifica:* salvare la chiave dell'oggetto in `mesh.userData` e leggerla direttamente. *Beneficio:* tocchi più reattivi nelle regioni piene. *Effort:* S. *Rischio:* basso. *Priorità:* 2.

### Riscrittura o cambiamento graduale?

| | Riscrittura | Cambiamento graduale (consigliato) |
|---|---|---|
| Tempo prima di vedere qualcosa | settimane senza versioni pubblicabili | ogni fase si pubblica da sola |
| Rischio | alto: si perdono i dettagli che già funzionano (tocco, raycast, Custodi) | basso: il test di campagna protegge ogni passo |
| Originalità | permette di ripensare da zero | si ottiene lo stesso cambiando nomi, modelli e testi (D1) e poi la regola (D2) |
| Architettura | pulita da subito | si arriva allo stesso punto dividendo un sistema alla volta (A3) |

Il codice non è in condizioni da buttare: è leggibile, guidato dai dati e testato. Consiglio il cambiamento graduale.

## 9. Le prime cinque, e il piano a fasi

**Le prime cinque che consiglio:**

1. **D1, identità originale.** È la regola del portfolio ed è anche l'occasione per dare un'anima alla Valle Silente.
2. **A1 + A2, draw call e caselle.** Sono la base per tutto il resto dell'arte sul telefono.
3. **D3 + D8, primi 10 minuti e movimento.** È lì che si perde chi gioca sul telefono.
4. **D5 + D10, regioni aride più belle e musica per regione.** Atmosfera.
5. **D6, il cast in Blender.** A partire dalla nuova mentore, con la stessa pipeline del campione.

**Fasi, ognuna pubblicabile da sola:**

| Fase | Versione | Contenuto | Esito per chi gioca |
|---|---|---|---|
| 0 (fatta) | 0.2.0 | 10 bug, Gemma come campione, analisi | gioco più stabile, nuovo protagonista |
| 1 | 0.3.0 | D1 nomi e testi, la mentore in Blender, i 6 Biomini ridisegnati, migrazione dei salvataggi, A5 gltfpack | gioco originale, stessa giocabilità |
| 2 | 0.4.0 | A1, A2, A10, D8, A8 | più fluido e meno batteria, il tocco gira intorno agli ostacoli |
| 3 | 0.5.0 | D3 tutorial nel mondo, D9 interfaccia, D12 accessibilità | i primi minuti si capiscono senza leggere |
| 4 | 0.6.0 | D5 arte delle regioni, D10 musica, A9 audio | atmosfera da gioco finito |
| 5 | 0.7.0 | D4 ritmo dei capitoli, D7 Biomini vivi, D11 storia corale | più cose da fare, mondo vivo |
| 6 | 0.8.0 | A3 sistemi separati, poi D2 regola degli Accordi, A7 salvataggio | la meccanica diventa davvero sua |

---

## 10. Il campione Blender: Gemma

**Perché il protagonista.** È sempre in scena, era la figura meno originale (Kenney `character-alien`, viola come il mutaforma a cui somiglia) e dalla telecamera alle spalle si leggeva come un cubo scuro.

**Design.** È uno spirito-germoglio: grande testa di porcellana avorio, due foglie verdi e un viticcio arricciato (la sagoma si riconosce anche da dietro e dall'alto), corpicino a ghianda con una fascia intrecciata verde acqua, nucleo ambra sul petto, mani a foglia e piedi bruni. I poteri ora **accendono il nucleo** del loro colore invece di tingere tutto il corpo.

**Pipeline.** `blender/build_mimo.py` è riproducibile senza interfaccia e parte da una scena vuota, quindi non tocca nessun file aperto:

    blender -b --factory-startup --python games/morfalia/blender/build_mimo.py

- Le parti sono primitive rifinite, con skinning rigido sulle stesse 7 ossa dei personaggi Kenney (`root`, `torso`, `head`, `arm-left`, `arm-right`, `leg-left`, `leg-right`).
- Sei clip proprie: `idle`, `walk`, `sprint`, `interact-right`, `pick-up`, `emote-yes`.
- Un materiale a colori per vertice (`corpo`) e uno emissivo (`nucleo`): 2 draw call.
- La ricostruzione dà lo stesso file per dimensione e contenuto visivo, ma non identico byte per byte (Blender scrive piccole differenze numeriche).

**Fallback.** `src/engine/characters.js` carica `models/mimo.glb` come file facoltativo. Se il caricamento fallisce (provato con una risposta 404 simulata), oppure con `?mimo=kenney` nell'indirizzo, il gioco usa il Mimo Kenney come prima. I test e2e coprono entrambi i casi.

**Prima e dopo** (stessa telecamera, stesso posto; `docs/img/confronto-mimo.jpg`: Kenney, Gemma, Gemma con un potere attivo):

![Confronto](img/confronto-mimo.jpg)

![Gemma in Blender](img/mimo-blender.jpg)

| Misura (3 prove per caso, 8 s fermo + 8 s di camminata) | Kenney | Gemma |
|---|---|---|
| Triangoli del personaggio (con l'alone) | 1.462 | 2.624 |
| Triangoli in scena, desktop | 77–79 mila | 81 mila (+3%) |
| Draw call, desktop / telefono | 738–754 / 603–635 | 753 / 620 |
| CPU di `render()` p50, desktop | 2,5–3,2 ms | 2,3–2,6 ms |
| CPU di `render()` p50, telefono | 2,2–2,5 ms | 2,0–2,2 ms |
| Peso del file | parte di `personaggi.glb` (103 kB per 9 personaggi, compresso) | `mimo.glb` 114 kB **non compresso** |

In sintesi: nessun costo misurabile per frame. Il costo vero è il peso (+114 kB, il 9% del download), che gltfpack ridurrebbe a circa un terzo (A5, in attesa del tuo OK per il download).

**Limiti del campione.** Lo skinning è rigido: le parti ruotano senza piegarsi. Le clip sono fatte a mano con pochi fotogrammi chiave. Nel gioco il personaggio si chiama ancora "Mimo": il cambio di nome rientra in D1.

### Altri personaggi e scene che farei (scegli tu da quale partire)

1. **Orsola la Campanaia**, la nuova mentore al posto del Prof. Intreccio (D1): automa a campana di ottone e muschio, con clip per parlare e indicare.
2. **Il campanile-Santuario della Landa**, prima e dopo il restauro: la scena premio del capitolo 1, con l'animazione del rintocco.
3. **I tre Biomini insegnanti del capitolo 1**, ridisegnati sul trio Legno, Vetro e Ottone.
4. **I 6 Biomini troppo vicini a modelli noti** (§6): Grillotto, Bobina, Mattonella, Ciottolaia, Lanterna Madre, Sbuffo.
5. **I 7 Custodi** come cast umano coerente, al posto delle figure Kenney.
6. **La Teca del Risveglio**, la scena d'apertura con il risveglio di Gemma.
7. **Un kit di oggetti per la Landa arida e rigogliosa** (alberi secchi e fioriti, crepe, ciuffi), pronto per l'instancing di A1.

## 11. Cosa non ho verificato

- Un **telefono vero** (GPU mobile, Safari/WebKit, iOS): tutte le misure "telefono" vengono dal Mac.
- La **durata reale dell'avvio audio** su un dispositivo (2,4 s solo in headless).
- I **suoni ascoltati**: ho letto il codice, non li ho sentiti.
- Le **regioni 2–5 e il finale con input reali**: le ho viste con scorciatoie di stato; la campagna completa è coperta solo dal test Node.
- L'**installazione come PWA** e il gioco offline su un dispositivo.
- I **lettori di schermo** e le diverse forme di daltonismo.
- Il **bilanciamento della lunga coda** (50 Habitat, 56 Biomini) in una partita lunga.
