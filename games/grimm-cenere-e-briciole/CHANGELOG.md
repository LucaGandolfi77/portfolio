# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-06

Prima versione del progetto nel portfolio, ricostruita dal prototipo single-file.

### Added

- Action-RPG Soulslike 2D con radura, corridoio dei rovi, arena del boss e Capanna di Marzapane.
- Combattimento: combo leggera, attacco pesante, schivata con invincibilità, parata con finestra di deflessione, fiale di miele.
- Boss a due fasi (IL GRANDE LUPO NERO) con balzi, morso, ululato ad area e scatti d'ombra.
- Tre tipi di nemici con pattern distinti: segugio d'ombra, marionetta di legno, corvo delle spine.
- Lanterna di Cenere con riposo, potenziamento delle statistiche e lore da raccogliere.
- Briciole come moneta e recupero delle briciole perse alla morte.
- Salvataggio e ripresa in `localStorage` con normalizzazione dei dati.
- Service worker versionato, manifest PWA e precache completo.
- Sprite top-down, illustrazione del titolo e icone renderizzati in Blender (`tools/blender/grimm_assets.py`).
- HUD, barra boss, banner in stile Souls, controlli touch e menu della Lanterna.
- Schermata di vittoria con epilogo.
- Test Node della logica pura (`tests/core.test.mjs`).

### Changed

- UI portata da Tailwind CDN e Google Fonts a CSS locale compilato e font self-hosted.
- Canvas ad alta densità (DPR) per un rendering nitido.
- Alberi ordinati per profondità rispetto al giocatore.
- Assist di mira su touch: l'attacco si orienta verso il nemico più vicino.
- Le collisioni e i limiti del mondo sono nel modulo puro `js/core.js`.

### Fixed

- Il giocatore restava intrappolato nell'arena dopo aver sconfitto il boss.
- Le briciole perse alla morte non venivano salvate e sparivano al reload.
- Il pulsante "Ripara segmenti" selezionava l'ultimo segmento invece di quello rotto o più danneggiato.
- Non c'era modo di selezionare un segmento toccandolo.
- La simulazione continuava dietro i modali (titolo, pausa, Lanterna).
- Il boss HUD non veniva resettato alla riapertura dell'arena.
- Il mute non era persistente.
- Rimossi il manifest inline e le dipendenze CDN: ora ci sono manifest e service worker veri.
