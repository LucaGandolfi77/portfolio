# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [3.0.0] - 2026-12-19

### Added

- Quattro minigiochi originali del «dopocena», con logica di punteggio pura e testata in `games/scoring.js`:
  - **BRINDISI**: versa tenendo premuto e fermati sulla linea dorata. Otto flûte; la schiuma sale ancora dopo il rilascio; serie di perfetti con moltiplicatore.
  - **SCAMBIO DI REGALI**: memory con due round, 80 s, serie, bonus tempo e controllo da tastiera.
  - **FOTO DI GRUPPO**: sei scatti a cinque commensali con stati d'animo che cambiano, polaroid dello scatto congelato e bonus per la foto perfetta.
  - **TORTELLI AL VOLO**: prendi i piatti col vassoio, servi un tavolo ogni 8 piatti, il caffè rallenta il tempo, 3 vite.
- Script Blender `tools/blender/cdd_extras.py`: sfondi Red Curtain `bar/gifts/photo/kitchen` e sprite `flute/tray/camera/gift_*`, resi in modalità headless come WebP RGBA.
- Schede «come si gioca» al primo avvio di ogni gioco: obiettivo, comandi, punteggio e illustrazione. Si riaprono dalla pausa.
- Pannello impostazioni (⚙): volume di musica ed effetti separati, vibrazione e movimento (auto/ridotto/pieno). Salvato in `cdd.settings.v1`.
- Effetti sonori nuovi: versata, tintinnio, carta girata, presa al volo. La vibrazione accompagna gli effetti.
- Audit del progetto e piano 3.0 in `docs/AUDIT.md`.
- Test unitari `scoring.test.mjs` e test di stato per giochi del dopocena, sblocchi, how-to e migrazione del salvataggio.
- Test e2e per i nuovi giochi, le impostazioni, l'how-to, la pausa durante il fine partita e il layout orizzontale (18 test per progetto).

### Changed

- Registro unico dei giochi (`GAMES` in `state.js` + `games/index.js`). Hub, controlli, Pagella, conteggi e sblocchi ne derivano invece di elenchi duplicati.
- Hub costruito dal registro, diviso in «LA CENA» e «DOPOCENA», con badge NUOVO.
- La sfida della serata vale per 5 giochi diversi qualsiasi. Pagella e rango della serata restano sulle cinque portate. La card PNG della Pagella usa due colonne.
- Telefono in orizzontale: hero compatto, griglia a due colonne, controlli del runner ai lati e pulsante d'azione a destra.

### Fixed

- Le fini partita usavano `setTimeout` e scattavano anche in pausa. Ora passano da `api.finish()` nel loop di gioco.
- Un input tenuto premuto (versata, direzione del vassoio) viene rilasciato quando il gioco va in pausa.
- Un pulsante tenuto premuto non viene più scambiato per un clic da tastiera, che lo rilasciava dopo 260 ms.
- Telefono in orizzontale: il vassoio di TORTELLI AL VOLO è limitato dall'altezza dello schermo; i rulli della RIFFA salgono sotto l'HUD, così suggerimento e fumetto non li coprono più.

## [2.2.0] - 2026-12-19

### Added

- Biglietti condivisibili: risultati e Pagella esportano una card PNG 4:5 (1080×1350) in stile Red Curtain con punteggio, medaglia, statistiche, serie e `@cena_della_ditta`; condivisione nativa via Web Share quando disponibile, altrimenti download (`share.js`, pulsante `📸 CONDIVIDI`).
- Sfida della serata: obiettivo giornaliero «gioca tutti e 5 i minigiochi» con avanzamento nell'hub (`SFIDA n/5`), badge nella schermata risultati, serie di giorni consecutivi (🔥) e record serie nella Pagella; salvataggio retrocompatibile in `cdd.save.v2`.
- Info della cena arricchite con Via Michele Leoni 12 · Fidenza e link a `@cena_della_ditta`.
- Test unitari `games/cdd/test/state.test.mjs` (9 test) per punteggi, medaglie, soglie, sblocco DJ SET, ranghi, outfit, sfida giornaliera, serie, reset e persistenza.
- Test e2e per sfida della serata ed esportazione PNG di risultati e Pagella (12 test per progetto, 24 totali tra chromium e mobile-chromium).

### Changed

- `Save.record()` accetta una data opzionale per testare la serie giornaliera; la Pagella mostra serie corrente e record serie.
- Card risultati: punteggio più arioso, badge sfida e pulsante di condivisione; il service worker precachea anche `share.js`.
- README aggiornato con sfida della serata, condivisione e test unitari.

## [2.1.0] - 2026-12-18

### Added

- Dialoghi accessibili: focus iniziale sul pannello con `aria-labelledby`, focus trap su Tab/Shift+Tab, ripristino del focus alla chiusura, focus sul canvas all'avvio di un gioco e ritorno sulla scheda giocata nell'hub.
- Regione live `#srLive` per annunciare avvio partita, ripresa e risultati; etichette ARIA localizzate IT/EN (`data-i18n-aria`) e pulsante audio con etichetta dinamica.
- Test e2e per gestione del focus/annunci/label localizzate e per la riapertura offline del teatro 3D via service worker.

### Changed

- Canvas dei minigiochi in palette Red Curtain: pannelli scuro/oro, testi crema/giallo zolfo, RIFFA con tamburo illuminato e indicatore `MATCH 3?!` localizzato, MIGLIOR OUTFIT e runner con biglietti e badge coerenti.
- GLB del teatro alleggerito da 3,5 MB a 529 KB (~19k triangoli contro ~74k): bevel a un segmento, sfere a basso poligono, testo 3D dell'insegna a risoluzione ridotta e sottotitolo disegnato come texture nitida in `stage3d.js`; rimossi gli UV inutilizzati.
- Service worker: il teatro 3D (GLB + Three.js) non viene più precaricato all'install; viene messo in cache on demand e riscaldato in background dopo l'avvio dell'hub (`cdd:warm`), evitando download duplicati.
- Throttle del render 3D su rasterizzatori software portato a 500 ms per non bloccare l'interazione.

### Fixed

- `TRIS?!` non più intraducibile in modalità inglese (ora `MATCH 3?!`).
- Il focus torna sul canvas dopo la ripresa dalla pausa e sulla scheda del minigioco appena giocato tornando all'hub.

## [2.0.0] - 2026-12-18

### Added

- Palcoscenico 3D in tempo reale (`stage3d.js`, Three.js r160 locale): teatro di velluto rosso con proscenio, colonne, arco di Fidenza, sipari, insegna luminosa `FIDENZA '26`, tavoli apparecchiati, luci di scena e palla da discoteca rotante; polvere luminosa, parallasse al puntatore e impulso luminoso al ritorno in scena.
- Modello architettonico `assets/models/cdd-theatre.glb` generato in Blender 5.3 da `tools/blender/cdd_stage.py` (7 mesh aggregate, ~47.8k triangoli, materiali `CDD_*`).
- Nuova identità Red Curtain ispirata a `@cena_della_ditta`: titolo marquee a tre livelli (contorno bianco adesivo, contorno inchiostro, riempimento giallo zolfo), tagline «Non voglio mica la luna…», nastro REGOLA #1 giallo, biglietti scuro/oro, pannelli, HUD e controlli a tema.
- Sfondi 2D rigenerati in Blender e icone PWA `CDD '26` nella nuova palette; fallback automatico allo sfondo 2D quando WebGL o il GLB non sono disponibili (`html[data-cdd-stage]`).
- Nuova copy IT/EN (Fidenza, 19 dicembre 2026, «Posto nuovo, stessa ricetta», «New venue, same recipe»), titolo del documento localizzato, meta Open Graph, viewport senza blocco dello zoom e target touch da 44px.
- Test e2e per boot 3D e metadati, fallback senza GLB (con canvas 2D nuovamente dipinto) oltre ai flussi esistenti.

### Changed

- Architettura del client: il canvas 3D vive dietro il canvas 2D (`#stage3d`, z-index 0); nell'hub in modalità 3D il canvas 2D resta trasparente, mentre durante minigiochi e overlay il render 3D viene sospeso per risparmiare GPU e batteria.
- Service worker 2.0.0: in cache anche `stage3d.js`, il GLB e i moduli Three.js/GLTFLoader locali; MIME `model/gltf-binary` aggiunto al server di qualità.
- Palette CSS, pannelli (info, pausa, risultati, outfit, pagella) e gerarchia tipografica riscritti in chiave teatro, con hub desktop compatto e layout mobile senza eccessi di scroll.

### Fixed

- L'avvio non resta mai bloccato dal palco 3D: se il GLB manca o WebGL non è disponibile l'hub parte in 2D senza errori.
- Il lucchetto del DJ SET mostra `BLOCCATO · 0/4` in overlay leggibile anche sui biglietti scuri.

## [1.1.0] - 2026-12-05

### Added

- Pulsante contestuale per lanciare i piatti di carta nel runner mobile/desktop e barre timer dei power-up attivi.
- Traiettoria parabolica balistica con anteprima di mira, lancio a tocco diretto, ondate con cameriere bonus e selezione bersaglio da tastiera in USA & GETTA.
- Rulli scorrevoli con tempismo, modalità suspense sul terzo rullo e premi nominali della trattoria in RIFFA.
- Ospiti dedicati per ogni scenario (`zia`, `photographer`, `colleague`, `waiter`, `boss`, `host`, `dj`), palette voto animate e bonus serie in MIGLIOR OUTFIT.
- Pattern ritmici a 120 BPM, giudizi `PERFECT`/`GOOD`/`OK`, pista che si riempie con i colleghi danzanti, casse a ritmo e modalità Fever in DJ SET.
- Riepilogo medaglie e sblocco DJ SET (`0/4`) nell'hub, anteprima avatar outfit, soglia della prossima medaglia nei risultati, titolo della cena nella Pagella e azzeramento progressi con conferma.

### Changed

- Audio WebAudio riscritto con fanfare intonate, musica differenziata e clock beat sincronizzato; aggiunti coriandoli, onde d'urto e testi con contorno in `effects.js`.
- Controlli touch/pulsanti passati a `pointerdown` a bassa latenza con pausa automatica al cambio scheda.

### Fixed

- Corretti i controlli swipe nel runner (`pointerUp(x, y, dx, dy)`) e applicato il bonus magnete dell'outfit Brutto Maglione.
- Corretto l'allineamento verticale degli sprite sui bersagli di USA & GETTA e la responsività al ridimensionamento.
- Corretti la pausa da tastiera (`KeyP`), il blocco su `Escape` dalla schermata risultati, la riattivazione indesiderata dell'audio in pausa e lo sfarfallio della neve nell'hub.

## [1.0.0] - 2026-12-03

### Added

- Cinque minigiochi: NON SALTARE SUI TAVOLI, USA & GETTA, RIFFA, MIGLIOR OUTFIT, DJ SET.
- Asset pack 3D generato con Blender: 6 sfondi, 13 personaggi, 6 oggetti, 4 collezionabili, 4 power-up e icone PWA.
- Interfaccia bilingue IT/EN, schermata outfit, pagella della cena e regolamento.
- Service worker versionato con cache offline e pulizia delle cache precedenti.
- Test Playwright dedicato.

### Changed

- Riscritto il vecchio CDD RUN in un hub di minigiochi a tema Cena della Ditta 2026.
- Nuova identità visiva da trattoria natalizia (crema, rosso, verde, oro).
- Catalogo aggiornato al nuovo nome e alla nuova descrizione.

### Fixed

- Corretto il link legacy `cdd.html` nel catalogo di Miraggio Pass.
- Rimossi i vecchi moduli del runner non più utilizzati.
