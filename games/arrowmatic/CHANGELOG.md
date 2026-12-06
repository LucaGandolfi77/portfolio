# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-07

### Added

- In modalità automatica il draft del level-up si risolve da solo: tra le tre proposte sceglie sempre quella più rara (leggendaria > epica > rara > comune), con un banner di conferma. In modalità manuale la schermata di scelta resta invariata.
- In modalità automatica, quando non ci sono nemici a portata di tiro, l'eroe va a raccogliere gemme di esperienza o monete; se non ce ne sono, torna al centro della mappa.
- `rarestPick()` in `js/auto.js`, coperta dai test.

### Changed

- Il draft è diviso in `openDraft()` (offerta) e `applyDraft()` (applicazione), condivisi tra scelta manuale e automatica.
- `computeAutoMove()` riceve dalla partita la gittata reale dell'arma: la soglia "nemico a portata" non è più una costante indipendente dall'equipaggiamento.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
