# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

### Added

- Art in Blender: natura morta del frontespizio (`assets/hero-book.webp`) e otto emblemi a sigillo per i capitoli (`tools/blender/vite_carrere_assets.py`).
- Suite di test Node per motore, migrazione salvataggi, obiettivi, dati bilingui e asset (`tests/engine.test.mjs`).
- Feedback visivo nel minigioco swipe e nel “spot the difference”.
- Indicatore del cursore della macchina da scrivere che scompare a testo completato.

### Changed

- Il pulsante “Continua” completa prima il testo in corso e solo al secondo tocco avanza.
- Aggiornati i titoli inglesi delle opere (`My Life as a Russian Novel`, `I Am Alive and You Are Dead`, `Lives Other Than My Own`, `V13: Chronicle of a Trial`).
- Testi corretti: Juliette e Étienne nel capitolo 6, Prévessin-Moëns nel capitolo 4, incipit di Luca nel capitolo 5, refusi e grammatica in IT/EN.
- Il service worker precarica anche `data.en.js`, `i18n.js` e tutti gli asset.
- La Privacy Policy è stata corretta nell'italiano.

### Fixed

- L'app non si avviava: `Engine.init()` e `UI.init()` non venivano mai chiamati.
- Crash del minigioco swipe (`querySelector('#swipe-text')` su un elemento inesistente).
- Il puzzle si bloccava: la casella inizialmente vuota non aveva listener.
- Lo “spot the difference” avanzava anche con tocchi sbagliati e non era realmente un gioco delle differenze.
- Timer e animazioni dei minigiochi continuavano dopo aver lasciato il capitolo.
- Istruzioni e pulsanti dei minigiochi erano in italiano anche in modalità EN.
- Il salvataggio non veniva migrato: un vecchio save poteva rompere le statistiche.
- Gli obiettivi del puzzle e dello swipe contavano risultati sbagliati; l'obiettivo del finale non veniva mai assegnato.
- Il pulsante “Ricomincia” lasciava la schermata del titolo in stato “leaving” (invisibile).

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
