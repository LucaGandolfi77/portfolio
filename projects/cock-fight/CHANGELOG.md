# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [2.0.0] - 2026-12-23

Rifacimento totale: da simulatore a turni con scommesse a picchiaduro cartoon in tempo reale.

### Added

- Combattimento in tempo reale con simulazione deterministica a 60 tick: diretto, pesante, guardia, schivata con Contro!, provocazione e una speciale diversa per ognuno degli otto galli.
- CPU con tre livelli di difficoltà, bilanciamento verificato per simulazione (`tools/balance.mjs`).
- Campionato in cinque incontri con storia, rivali con battute, tre arene, finale e titoli di coda.
- Cinque minigiochi di allenamento, negozio di equipaggiamento che cambia il gioco, tutorial interattivo, sfida del giorno, esibizione e allenamento libero.
- Grafica 3D da script Blender headless: galli riggati con 19 animazioni, arene, ritratti, icone e illustrazioni, compressi con meshoptimizer.
- Musica ed effetti sintetizzati, modalità mancina, movimento ridotto, qualità automatica, riserva procedurale e 2D.
- Test di simulazione e di gioco, partita completa automatica con Playwright, controllo dei budget.

### Changed

- Le scommesse con quote sono state tolte: resta solo una puntata facoltativa di Granelli sui propri obiettivi, spenta di default.
- Salvataggio v2 (`pf.cockpit.save.v2`) con migrazione dal v1.

### Fixed

- La versione 0.1.0 mostrava un'arena nera ed errori JavaScript all'avvio.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
