# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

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
