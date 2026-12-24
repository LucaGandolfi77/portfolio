# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [1.0.0] - 2026-12-22

### Changed

- Gioco rifatto da zero come *Aetherstorm: La Tessitrice di Tempeste*: difesa
  originale basata sulla rete di fulmini (parafulmini, fili, Gabbie, Tuono,
  Colpo, Sovraccarico, Calma del Faro).
- Rimossi nomi, fazioni e regole derivati da *Dawn of War* / Warhammer 40k
  (Kaurava, Orks, Necron, Space Marine, Sync-Kill, Requisition…).
- Architettura senza build: ES module, simulazione pura con seed separata dal
  rendering, contenuti in dati; Three.js dal vendor del repository.
- Il gioco ora si apre da `games/aetherstorm-dominion/index.html`; `site/`
  contiene solo un reindirizzamento e un service worker che ritira la cache
  della versione precedente.

### Added

- Campagna di 12 notti, 7 nemici, 3 boss, 13 Glifi, Bottega, 4 difficoltà,
  Notte Lunga, Burrasca del giorno, tutorial, diario e finale.
- 15 modelli low-poly generati da `blender/build_models.py`.
- Musica procedurale e suoni sintetizzati originali.
- Italiano e inglese, impostazioni grafiche, movimento ridotto, vibrazione.
- Migrazione del salvataggio 0.1.0 in Scintille di benvenuto.
- Test `node --test` e bot che gioca tutta la campagna.

## [0.1.0] - 2026-12-03

### Added

- Import iniziale di Aetherstorm: Dominion, RTS tattico 3D PWA.
