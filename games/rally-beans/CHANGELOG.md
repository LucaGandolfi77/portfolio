# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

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
