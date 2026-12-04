# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [1.0.0] - 2026-12-04

### Added

- Due giocatori (milestone M11): partita in locale con la metà alta dello schermo per il secondo giocatore (swipe con un proprio rilevatore), anello
  di tempismo anche per lui, nomi P1/P2 e risultato senza rating. La camera con due corpi non è inclusa.
- Modalità party: Hot Ball (palla più veloce a ogni colpo), potenziamenti per scambio (racchetta gigante, rallentatore, palle turbo, palla fantasma),
  gravità a sorpresa tra un punto e l'altro e Caos con tutto insieme; valide anche contro l'avversario del computer.
- Il gioco passa allo stato stabile (1.0.0).
- Test: partita a due, lati speculari, Hot Ball, potenziamenti, gravità, traduzioni degli annunci; e2e per partita a due.

## [0.9.0] - 2026-12-04

### Added

- Guardaroba (milestone M10): scheda Bean con otto colori, sei cappelli e tre racchette modellati in Blender (`models/gear.glb`), anteprima rotante e
  look salvato che si vede in partita.
- 21 traguardi con notifica; quasi tutti sbloccano un oggetto del guardaroba, e ogni oggetto si può ottenere.
- Test: coerenza dei traguardi e dei premi, sblocchi da ace, perfetti, allenamenti, Bean battuti e Tour, struttura di `gear.glb`; e2e del guardaroba.

## [0.8.0] - 2026-12-04

### Added

- Tutorial guidato (milestone M9) in cinque passi, proposto ai nuovi giocatori e sempre riaprendibile da Training, saltabile.
- Difficoltà Facile / Normale / Difficile: finestre di timing e forza dell'avversario; in Facile il Tour dà al massimo 2 stelle.
- Pannello `?dev` con slider per latenza, finestre di timing ed errore dell'avversario.
- Test: scala della difficoltà, limite delle stelle, macchina a stati del tutorial; e2e per difficoltà e tutorial.

## [0.7.0] - 2026-12-04

### Added

- Audio (milestone M8): suoni sintetizzati con WebAudio (racchetta diversa per topspin, slice e smash, rimbalzo diverso per superficie, rete,
  muro, applausi che crescono con lo scambio, jingle di punto e di partita) e arbitro che dice le chiamate in italiano o inglese con la sintesi
  vocale del browser. Pulsanti per audio e voce, salvati nei progressi.
- Test: voci dei suoni, arbitro, nessun suono prima del primo tocco o con il mute.

## [0.6.0] - 2026-12-04

### Added

- Italiano e inglese (milestone M7): tutti i testi in `js/strings.js`, pulsante di cambio lingua, annunci della partita tradotti, nomi di
  avversari, campi, tappe del tour e regole del giorno nelle due lingue; un test verifica che le lingue abbiano le stesse chiavi.
- Accessibilità: Spazio o Invio colpiscono la palla (anche senza camera o puntatore), anello di focus condiviso, risultati annunciati
  agli screen reader, niente scossa di camera né ola con "riduci movimento".
- Registrazione nel catalogo del portfolio (`data/catalog.json`) e cache offline estesa (CSS di accessibilità e nuovi moduli).
- Nuovi test: parità delle traduzioni, coerenza catalogo/versione/cache, e2e per lingua, tastiera e avvio offline.

## [0.5.0] - 2026-12-03

### Added

- Contenuti (milestone M6): World Tour (6 campi x 2 avversari + finale contro The Boss, stelle e sblocchi), sei avversari con
  personalità (The Wall, Turbo Tito, Nonna Pina, Captain Spin, The Mirror, The Boss) che si stancano nei scambi lunghi.
- Quattro nuovi campi Blender con fisica propria: Beach (sabbia e vento), Neon Night, Snowy Chalet (neve) e Moon Base (gravità ridotta);
  superficie, vento e gravità arrivano dagli extras del GLB.
- Allenamenti (Wall Marathon, Target Rally, Serve Lab) e Daily Challenge con regola del giorno e serie di giorni.
- Progressi salvati (rating ELO, XP, stelle, record), replay dell'ultimo scambio e ola del pubblico.
- Nuovi test unitari (fisica con vento e gravità, personalità, tour, daily, progressi, allenamenti) ed e2e (hub, tour, daily, allenamenti, campi).

### Changed

- Il menu diventa un hub con quattro schede (World Tour, Quick Match, Training, Daily); la cache offline include campi e moduli nuovi.

## [0.4.0] - 2026-12-03

### Added

- Modelli Blender (milestone M5): il Bean (con shape key squash/stretch) e due campi (Rooftop in cemento al tramonto e Piazza in
  terra battuta), generati da script Python headless in `blender/` ed esportati in GLB (circa 0,2 MB e 3k triangoli per campo).
- Il campo scelto cambia la fisica (cemento o terra battuta); i dati (superficie, cielo, punti di partenza, ruoli di rete e muro)
  sono letti dagli extras del GLB e confrontati con le regole del gioco.
- Caricatore GLTF condiviso in `games/_vendor/three-addons`, fallback procedurale se i modelli non si caricano.
- 11 nuovi test unitari (budget, struttura dei GLB, coerenza dati/codice, peso del primo caricamento) e 4 e2e.

## [0.3.0] - 2026-12-03

### Added

- Partita completa (milestone M4): punteggio reale (15-30-40, parità, vantaggio, set a 1, 3 o 6 game con tiebreak),
  servizio con lancio e doppio fallo, scambio con rete e linee decise dalla fisica, due avversari (The Wall e Turbo Tito),
  tabellone, menu con scelta di avversario e durata, rete e avversario nel campo 3D.
- Risolutore di atterraggio con distanza dalla rete; 22 nuovi test unitari e 4 e2e.

## [0.2.0] - 2026-12-03

### Added

- Rally Core (milestone M3): fisica della palla (gravità, resistenza, effetto Magnus, rimbalzo con attrito su
  cemento/terra/erba, rete, muro), risolutore del tiro, campo 3D procedurale con Three.js e modalità
  **Wall Marathon** giocabile con camera o con swipe (timing = mira, tempo crescente, modalità seduta più permissiva).
- 24 nuovi test unitari (fisica e logica del palleggio) e 3 e2e sulla partita.

## [0.1.0] - 2026-12-03

### Added

- Prototipo del tracciamento (milestone M1 + M2): camera, Pose Landmarker, scelta della mano alzandola,
  calibrazione con swing di prova, classificatore dei colpi (diritto/rovescio, topspin/slice/piatto,
  smash, pallonetto, smorzata) e modalità senza camera con swipe.
