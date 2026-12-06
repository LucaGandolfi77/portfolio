# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.1] - 2026-12-06

### Changed

- I brawler in partita sono ora più piccoli (scala modello `0.8`) con testa più grande (`HEAD_SCALE = 1.22`) per un look più chibi e cartoonesco.
- Anelli di squadra, ombre e barre vita ridimensionati per seguire i nuovi modelli.
- I proiettili sono il **15% più lenti** (`PROJECTILE_SPEED_SCALE = 0.85`) ma mantengono la gittata originale; anche i lanci ad arco durano il 15% in più.
- Test aggiunto per verificare velocità e gittata dei proiettili.

### Fixed

- Le barre vita non restano più sospese sopra la testa dopo il ridimensionamento.

## [0.2.0] - 2026-12-06

### Added

- Remake 3D in Three.js con camera ortografica, arena, proiettili, FX e barre vita.
- Sei brawler originali: Rocco, Vex, Lumen, Mara, Pip e Nyx.
- Attacco base, super, gadget e star power unici per ogni brawler.
- Gem Grab 3v3, Showdown a sei giocatori e Training con bersagli.
- Bot con ruoli, ritirata, raccolta gemme, casse e uso di super e gadget.
- Power-up di arena e power cube di Showdown.
- Modelli Blender: scheletro condiviso, otto animazioni, arena, props e ritratti.
- Lobby bilingue, HUD, pausa, risultato, audio sintetizzato e PWA offline.

### Changed

- Il gioco non è più un esperimento 2D con armi raccolte da casse: ora è un arena shooter 3v3 con kit dei personaggi.
- Versione portata da `0.1.0` archived a `0.2.0` alpha.

### Fixed

- Rimossa la vecchia mappa 100×100 casuale e la logica degli NPC zombie.
- Cache del service worker aggiornata con moduli, GLB e ritratti.
