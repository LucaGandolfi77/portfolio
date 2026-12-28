# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [1.6.0] - 2026-12-27

Unione delle due linee di lavoro nate dalla 1.3.0: la regia, i modelli e la fluidità (1.4.0 di regia, 1.5.0, 1.5.1) e la 1.4.0 pubblicata su main (offline, inglese, dietro le quinte). Dalla 1.5.1 restano copione, tempi, inquadrature, luce, suono, modelli scolpiti e riscaldamento degli shader. Da main restano PWA offline, caricamento per atto, interfaccia e sottotitoli inglesi, pannelli Atti e Copione, galleria, visualizzatore dei modelli, colonna sonora, end card, condivisione, Wake Lock e «Riduci effetti».

### Changed

- **Sottotitoli inglesi ritradotti** sul copione rivisto: 176 battute su 218 erano cambiate; le 42 rimaste uguali tengono la traduzione di main. Ogni traduzione porta il testo italiano da cui viene (`source`): se il copione cambia, `npm run captions` si ferma e il test fallisce.
- **Voci in inglese**: con l'inglese attivo la voce sintetica legge la traduzione; prima leggeva il testo italiano con una voce inglese.
- **Caricamento per atto e riscaldamento degli shader**: ogni luogo viene messo in coda per la compilazione appena è costruito; lo stage del menu è pronto prima che il menu compaia.
- **Ducking**: resta quello della 1.4.0 di regia, che segue il copione; il temporizzatore della 1.4.0 di main è stato tolto per non abbassare la musica due volte.
- **Modelli**: restano i GLB della 1.5.1 compressi senza perdite (15,7 MB). Il budget del test sale da 8 a 17 MB.
- Durata indicata in pagina, manifest e dati strutturati: 14 minuti (`PT14M6S`), non più 13.
- Still della galleria, screenshot del manifest e poster rifatti con i modelli nuovi.

### Removed

- `scripts/optimize-models.mjs` e le dipendenze `@gltf-transform/*`: ricomprimeva i modelli con quantizzazione a 14 bit, con perdita; lo sostituisce `scripts/compress-models.mjs`.

### Fixed
- Voci di sistema: invece della prima voce in ordine alfabetico (su macOS, in inglese, la voce buffa «Albert») si sceglie una voce naturale, prima quelle migliorate; le voci scherzose e robotiche sono escluse.
- Offline, un atto i cui modelli non sono in cache non viene più costruito a metà: la proiezione si ferma con «Questo atto non è ancora disponibile senza rete» e un tocco riprova quando la rete torna. Vale anche quando il film ci arriva da solo, invece di restare sul luogo precedente.
- Saltando a un atto o a un punto lontano, gli shader del luogo si compilano dietro la schermata di caricamento invece che nel primo fotogramma.

- Il Fiume delle Cose Perse nel cielo dell'Atto II non caricava i suoi oggetti (lanterna, scaffale, chiave, bottiglia, libro, ombrello, orologio, lettera). Un test confronta ora i modelli usati dal codice di ogni luogo con quelli che il luogo carica.
- Accenti corrotti in CHANGELOG e README.

## [1.5.1] - 2026-12-22

Fluidità e peso. L'immagine è la stessa della 1.5.0.

### Added

- `src/scene/StageWarmup.ts`: gli shader di ogni luogo sono compilati e provati in piccole porzioni, prima che il film ci arrivi.
- `scripts/compress-models.mjs` (`npm run compress`, chiamato anche da `npm run blender`): compressione meshopt senza perdite dei GLB.

### Changed

- Modelli da 29,7 a 15,7 MB; avvio in locale da 4,8 a circa 1,7 secondi.
- In produzione non si leggono più i log degli shader, che bloccavano il browser in attesa del driver.

### Fixed

- Blocco di circa due secondi a 2:43 e a ogni primo ingresso in un luogo: era la compilazione degli shader al primo disegno.
- Luce dei volti e lanterna del carro non cambiano più il numero di luci della scena, cosa che faceva ricompilare tutti i materiali.

## [1.5.0] - 2026-12-22

Modelli e resa: tutti i 32 GLB sono rigenerati e il motore li veste con materiali nuovi. Copione, regia, tempi, inquadrature e suono restano quelli della 1.4.0.

### Added

- **Strumenti di scultura** in `blender/common.py`: fusione di più volumi in un'unica superficie (`fuse`), tubi rastremati (`tube`), vesti a pieghe (`drape`), mantelli (`cape`), pannelli (`sheet`), fogliame (`foliate`), ciuffi d'erba (`tufts`), roccia erosa (`rough`), etichette avvolte sul vetro (`wrap`).
- **Occlusione ambientale incisa** nei colori dei vertici; braccia, ali, zampe e mantelli sono ombreggiati per conto proprio, così non restano macchie scure quando si muovono.
- **Superfici** (`src/scene/surfaces.ts`): grana procedurale per legno, metallo, velluto, stoffa, pelle, pietra, carta, cuoio, fibra e fogliame; velluto e pelle con luce radente, vetro lucido. Nessuna immagine scaricata.
- **Luce d'ambiente** per ogni luogo (`src/scene/ambience.ts`): ottoni, vetri e occhi riflettono il posto in cui si trovano.

### Changed

- **Personaggi**: volti modellati in un pezzo solo, mani con dita che impugnano davvero scopa, bastone e vincastro, barbe e capelli a ciocche, vesti con pieghe, mantelli di stoffa. Orlando ha una nuova spada spezzata, il Dimenticatore un corpo continuo, l'ippogrifo becco e ali aperte, il cavallo cometa zampe attaccate al corpo.
- **Oggetti**: barca con fasciame e remi interi, carro con prua a slitta, giostra a spicchi con cavalli intagliati; rifatti falena, ombrello, chiave, lettera, pesce luna e manico della sveglia.
- **Ambienti**: alberi con foglie, nuvole a cumulo, pini a palchi, stendardi e vele che cadono come stoffa, rocce erose, terreni più fitti e senza trama ripetuta.
- **Esportazione**: scrittura GLB propria con coordinate quantizzate e parti statiche unite per materiale; molte meno chiamate di disegno (archivio da 1306 a 51).

### Fixed

- Occhi di ippogrifo, cavallo cometa e Dimenticatore sepolti nella testa.
- Ali dell'ippogrifo incrociate sopra la groppa.
- Brandelli del mantello di Orlando sospesi sopra la testa; barbe di Giovanni, Orlando e Pastore nascoste dai vestiti.
- La spada di Orlando copriva il volto di Astolfo nei primi piani dell'alba.
- Le iridi di Astolfo ora seguono lo sguardo e l'ammiccamento.

## [1.4.0] - 2026-12-22 (linea di regia)

Revisione di regia: copione, recitazione, luce, inquadrature e mix. Trama, personaggi, temi e finale restano quelli della 1.3.0; il confronto delle battute chiave è in [docs/script-revision-1.4.md](./docs/script-revision-1.4.md), l'analisi di partenza in [docs/audit-1.4.md](./docs/audit-1.4.md).

### Added

- **Montaggio dentro le scene**: i beat ora possono tagliare su più inquadrature (`cuts` nella sceneggiatura), agganciate alle battute. Il film passa da 57 inquadrature fisse a 150 inquadrature montate, con campo e controcampo sullo stesso lato dell'asse.
- **Shot list** (`docs/storyboard.md`): per ogni inquadratura timecode, taglio (EWS…CU, OTS, INSERT), obiettivo in mm equivalenti, movimento e motivazione.
- **Volti che recitano**: palpebre e ammiccamenti deterministici, sguardi con piccole saccadi, sopracciglia e bocca che seguono l'emozione e le sillabe; aggiunte palpebre a Giovanni, Indice, Orlando e Pastore e una bocca a Giovanni.
- **Gesti con anticipo e assestamento**, spostamento del peso a riposo, accenti sul parlato, mantello con inerzia.
- **Luce del volto**: una luce morbida segue la camera sui primi piani (intensità per taglio, ridotta nel carnevale). Ri-illuminati la valle (chiave lunare fredda da dietro le rovine, controluce caldo), il carro (luce di bordo e aloni delle lanterne ridotti) e la barca (lanterna di prua più piccola); archivio, porto, carnevale e alba mantengono le luci della 1.3.0, con l'intenzione scritta in `docs/art-direction.md`.
- **Inserti e dettagli**: l'ampolla di Astolfo nell'archivio, il fiore che sboccia dall'ampolla piantata all'alba.
- **Foley dei remi** generato dalla fase dell'animazione dei remi.
- **Mix**: musica e ambienti si abbassano sotto le voci (−7 dB e −4 dB, con taglio di presenza a 2,3 kHz), riverbero diverso per ogni luogo, limiter finale.

### Changed

- **Copione**: voci distinte per ogni personaggio, meno spiegazioni, una sola rivelazione («l'ha speso»), la balena si chiama Lume, chiusa nuova all'alba.
- **Tempi delle voci** tarati sulla voce italiana di sistema: nessuna battuta viene più troncata dalla successiva. Durata 13:37 → 14:06.
- **Messa in scena**: Indice e Giovanni parlano ad Astolfo da quattro metri invece che da dieci; Astolfo canta verso il pubblico; il ricongiungimento con Orlando è di profilo invece che di spalle.
- **Tempesta di lettere** più calma sotto i dialoghi e con un «occhio» attorno a chi parla; le lettere e le falene-etichetta si ritirano davanti all'obiettivo.
- **Lenti in verticale**: su schermi stretti l'angolo di campo si allarga per tenere i personaggi in quadro.
- Spallaccio di Astolfo ridotto; bagliori dei materiali dorati e lanterne contenuti sui primi piani.

### Fixed

- Il faraglione che copriva Astolfo nel momento della scoperta è stato spostato fuori rotta.
- Il primo piano di Astolfo nell'archivio lo riprendeva di spalle.
- Nove telecamere non usate rimosse da `camera-cues.json`.

## [1.4.0] - 2026-12-21 (linea parallela pubblicata su main)

Questa 1.4.0 è nata in parallelo alla 1.4.0 qui sotto, sullo stesso film ma sul copione della 1.3.0. La 1.6.0 unisce le due linee.

### Added

- **PWA offline**: `manifest.webmanifest` (icone 192/512/maskable, screenshot reali 1280×720, shortcut), service worker generato in build con precache della shell, fallback di navigazione offline e cache runtime per GLB e still; registrazione in `src/main.ts`.
- **Sottotitoli e interfaccia inglesi**: 218 sottotitoli EN (`src/subtitles/captions.en.json`, `public/assets/captions.en.srt`), modulo `src/i18n.ts` con dizionario IT/EN completo, switch lingua da menu e impostazioni persistito, voci sintetiche con voce italiana/inglese, export `.srt` per lingua, copione bilingue.
- **Dietro le quinte**: pannello con Galleria (8 still WebP 1280×720), viewer 3D interattivo dei 32 modelli (meshopt, drag/zoom, render solo quando visibile) e Colonna sonora (estratto di 22 secondi per atto sintetizzato in Web Audio).
- **Pannello Atti** con salto diretto ai sei atti, **pannello Copione** accessibile con trascrizione completa, **end card** ampliata con crediti, link agli altri film del portfolio, download poster e copione.
- **Social**: poster Open Graph 1200×630 (`og-poster.jpg`), meta OG/Twitter, JSON-LD `Movie`, pulsante Condividi con Web Share API e fallback appunti, download poster, icone PWA e screenshot manifest.
- **Accessibilità e comfort**: Wake Lock durante la proiezione, impostazione «Riduci effetti visivi», avviso fotosensibilità, suggerimento di rotazione in portrait, doppio tap ±5 secondi su touch/mouse, `role="dialog"`/`aria-modal` su pannelli ed end card, focus trap.

### Changed

- **Prestazioni**: 32 modelli GLB compressi con glTF-Transform (weld + quantize + `EXT_meshopt_compression`, 14,55 MB → 6,00 MB, −59%), nuovo script `npm run optimize:models` e `MeshoptDecoder` in `ModelLoader`.
- **Caricamento progressivo per atto**: il menu costruisce solo lo stage dell'Archivio, l'Atto I viene precaricato in background, ogni atto carica i propri modelli con barra di avanzamento e il successivo viene precaricato durante la proiezione; gli stage vengono costruiti solo quando necessari.
- **Audio**: ducking dinamico di musica e ambiente mentre parla la voce sintetica; lingua delle voci allineata all'interfaccia.
- Test: 36 test Vitest (nuovi `tests/i18n.test.ts`, copertura EN in captions/srt, storage lingua ed effetti ridotti) e asset test aggiornato.

## [1.3.0] - 2026-12-15

Passata di rifinitura dei modelli Blender (personaggi, creature e props) per i primi piani e i dettagli ravvicinati.

### Added

- **Mani e volti**: dita e nocche articolate su Astolfo, Giovanni, Orlando, Pastore e tutte e sei le mani di Madama Indice; palpebre, lentiggini, orecchini, cicatrici, trecce e perline aggiuntive.
- **Astolfo**: tasselli d'anca con stelle, ali dorate sull'elmo, piume interne del cimiero, gemme su cintura e spallaccio, rivetti, fiocco e setole extra sulla scopa.
- **Giovanni**: ricami e stelle sul saio, seconda balza dorata, pergamena e fiala luminescente alla cintura, catenella e stella sulla lanterna, fiocco sullo staff, righe di pagina e gemma sul registro, perle sul fermaglio.
- **Madama Indice**: crateri e stelle incise sulla mezzaluna, naso e stella frontale, ciglia, secondo pendente con perla e stella, quattro carte orbitanti in più, ornamenti sugli anelli, stelle sulle sopravvesti, perline sull'orlo e ciondoli alla cintura.
- **Orlando**: gorget con borchie, graffi sulla corazza, catena con medaglione alla cintura, piastre e borchie sugli spallacci, brandelli extra sul mantello, cicatrice, perline nella barba, orecchini, gemme sul diadema e dettagli su pomolo, guardia e lama della spada.
- **Pastore**: bisaccia con cinturini, erbe e fiorellini, toppe e impunture sul mantello, bottoni in legno, balze sulla mantellina, fiori e perline sul cappello, nastri e campanello sul vincastro, perline nella barba, punte e fasce sugli stivali.
- **Dimenticatore**: doppia fila di fanoni, bagliore della gola, costellazioni luminose su dorso e fianco, pinne pettorali e ventrali, barbigli con punte ciano, cresta dorsale aggiuntiva, ciglia e riflessi nello sguardo, macchie e membrane sulla coda.
- **Ippogrifo**: quarta fila di penne terziarie e gemme sulle spalle alari, bisacce e staffe, redini e fibbie sulle guance, stella sulla fronte, ciuffi e fasce dorate alle zampe, sonagli e nappe, perline e penne extra sulla coda.
- **Cavallo cometa**: briglie e fibbie, piastre e rosette, gualdrappa turchese con stelle, costellazioni specchiate sui fianchi, ciuffi di fiamma agli zoccoli, criniera e coda più ricche, scintille e riflessi negli occhi.
- **Rondine**: copritrici e marcature color oro/teal sulle ali, riflessi negli occhi, lunghe guide della coda con perline, macchia e stella sul petto.
- **Props**: cuscini, poggiapiedi, gradini di poppa, ali di prua, nappe e frange sul Carro di Elia; liquido, bolle, riflessi, bordi, sigillo in ceralacca e ciondoli su ampolla e barattolo; catenella, fiamma interna, cristalli e stella sulla lanterna; rosette, stelle, pennacchi e campanelli sui cavalli, nappe e alone sulla giostra; salvagente, galleggianti, alone sulla polena, pergamena, pozione, tazza e stella sulla barca; dettagli su chiave, bottiglia, libro, ombrello, orologio, lettera, pesce-luna e falena.

### Changed

- Metadati, README, documentazione e versione aggiornati a `1.3.0`.
- Smoke test: l'attesa per l'auto-hide dei controlli in modalità cinema ora usa un polling con timeout ampio, robusto ai tempi frame dello SwiftShader con i modelli più ricchi.

## [1.2.0] - 2026-12-15

Nuova ondata di elementi autorati in Blender 5.3 nei sei diorami, con animazioni dedicate e inquadrature verificate.

### Added

- **Valle**: orrery lunare semisepolto con anelli, rune e mezzaluna sulla collina ovest; quattro stendardi di guerra lacerati con lanterne lungo il crinale; reliquie del paladino (scudo con stella, lance spezzate con pennoni, elmo) accanto all'anello di pietra.
- **Ascesa**: isola dell'osservatorio con cupola, telescopio e annesso; acquedotto sospeso con arco, piloni e lanterne tra le isole F e B; anelli e corona stellare attorno alla luna piena; costellazione del Carro; quattro isolette fluttuanti (albero, lanterna, cristalli, rovina).
- **Archivio**: due civette guardiane di pietra con occhi ciano su plinti di libri ai lati del portale; grande schedario con cassetti, etichette, maniglie, cassetto aperto e scaletta; globo celeste armillare su piedistallo.
- **Porto e Mare**: statua del Guardiano del Porto con lanterna, ancora e mezzaluna; boa campanaria a fasce; chiatta ormeggiata con lanterna; catasta di casse, barili, pergamene e lanterna; relitto di caravella fantasma con alberi, vele strappate, sartie e lanterne; torri d'archivio sommerse all'orizzonte.
- **Carnevale**: ruota panoramica con otto cabine colorate, razze, strisce luminose e stendardo (in rotazione); carro-calliope con canne d'organo, tamburo, piatti, campana, ruote e lanterne; tre carte da gioco giganti a ventaglio con semi stellati; corde, picchetti e bandierine attorno al tendone.
- **Alba**: mulino a vento con torre, galleria, cappello, timone e pale girevoli; spaventapasseri con orto di cavoli e zucche; stendibiancheria con panni colorati; carro del fieno con forcone.

### Changed

- Animazioni Three.js per `Carnival_FerrisWheel` (rotazione della ruota panoramica) e `Dawn_Windmill` (pale del mulino).
- Spostata la lanterna dell'Archivio che oscurava `archive_walk` e ridimensionata l'etichetta del baracchino del senno per una lettura più pulita.

### Fixed

- Corretti i semi delle carte del Carnevale (ora solidali al gruppo carte) e la visibilità del carro-calliope nella plaza.

## [1.1.0] - 2026-12-15

Edizione rifinita di **L'INVENTARIO DELLA LUNA**: modelli Blender v2 e aggiornamento grafico completo, senza modifiche a storia, dialoghi e montaggio.

### Added

- Modelli Blender v2 per tutti i 32 GLB: personaggi e creature più ricchi e leggibili (armature, volti, occhi, mantelli, ali a strati, lanterne e strumenti), props dettagliati (Carro di Elia, giostra con cavalli, barca-scaffale, scaffali, ampolla e barattolo etichettati) e diorami ampliati per i sette ambienti (torre diroccata, pietre runiche, scala sospesa, biblioteca a torri, faro a righe, casa del guardiano, relitto, tendone, portale-maschera, cottage, pozzo, altalena, frutteto e giardino fiorito).
- Post-processing: pass **FXAA** dopo l'OutputPass, bloom ricalibrato per atto, ombre **PCFSoft** e ombre di contatto morbide sotto gli attori.
- Cieli procedurali con **nebulose**, **dithering** anti-banding, sole con alone sull'alba e campo stellare shader con sfarfallio.
- Arricchimenti scenografici in Three.js: prospetto astrologico e anelli armillari attorno alla Terra, libri e carte fluttuanti, targhette catalogo e etichetta del barattolo nell'Archivio; scintille di scia del carro e aloni nel cielo dell'Ascesa; luna crescente, nebbie marine, anelli d'acqua attorno al Dimenticatore e banchi di pesci-luna più fitti; festoni luminosi, palloncini e fasci di luce al Carnevale; raggi solari, nuvole dipinte e lanterna del senno all'Alba; lucciole e cielo nebuloso nella Valle.

### Changed

- Ricalibrata l'esposizione emissiva di personaggi e props (tetti per modello) per conservare dettagli su lanterne, cavalli-cometa e carro anche nei primi piani.
- Riviste le inquadrature di `valley_astolfo_cu`, `ascent_front`, `ascent_sky`, `archive_indice_cu`, `carnival_indice`, `sea_realization` e `dawn_cam_orlando_cu`; spostati l'isola e i resti fluttuanti dell'Ascesa, l'ippogrifo all'Alba e la targa del senno nuovo per liberare la vista dai blocchi e dare respiro ai volti.
- Documentazione e metadati aggiornati a `1.1.0`.

### Fixed

- Corretti gli artefatti di sovraesposizione in `ascent_front` e l'inquadratura ostruita dall'isola in `ascent_sky`.
- Eliminati i blocchi di scena di Pastore e scaffale della barca in `valley_astolfo_cu` e `sea_realization`; centrato il volto di Madama Indice nei primi piani.
- Corrette le tinte dei bagliori canvas (alone coerente con il colore richiesto) e la leggibilità della maschera del Carnevale.

## [1.0.0] - 2026-12-15

Prima versione completa del cortometraggio.

### Added

- **L'INVENTARIO DELLA LUNA**, cortometraggio animato 3D originale in sei atti (13′37″), con 218 sottotitoli in italiano.
- Sceneggiatura originale su Astolfo sulla Luna: Orlando folle nella valle, il Carro di Elia con Messer Giovanni, il Fiume delle Cose Perse, l'Archivio lunare di Madama Indice, il Mare dell'Oblio con il Gran Dimenticatore, il Carnevale dei Perduti e il ritorno all'alba.
- Infrastruttura di visualizzazione e sottotitoli derivata da *L'ultimo bagno* (player, timeline deterministica, camera director, HUD, impostazioni, modalità cinema, persistenza, SRT), con skin e identità visiva nuove.
- 32 modelli GLB creati proceduralmente con Blender 5.3: 9 personaggi/creature, 17 props e 6 diorami (`blender/build_characters.py`, `blender/build_props.py`, `blender/build_environments.py`).
- Motore visivo Three.js con post-processing (bloom, vignettatura, grana, aberrazione cromatica, color grading per atto), tempesta di lettere, fiume di oggetti persi, mare dell'Oblio con shader dedicato, cielo, polvere, lucciole, falene, coriandoli, rondini e particellari deterministiche.
- Colonna sonora originale procedurale (tema di Astolfo, minuetto dell'inventario, canto del Dimenticatore, carnevale, alba), 40 effetti sonori sintetizzati e profili voce distinti per i sette speaker.
- Sottotitoli generati dal copione (`npm run captions`), file SRT statico e download dalla UI.
- Test Vitest (24 test) su timeline, sceneggiatura, sottotitoli, SRT, storage e asset; smoke test Playwright in Chrome headless (36 verifiche) e script di sweep visivo per inquadratura.
- Documentazione: sceneggiatura, storyboard, art direction, sound design, QA, README.

