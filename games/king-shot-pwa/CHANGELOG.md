# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

- **Mondo interamente in 3D**: re, arco, frecce, mura, portone, castello, guardie, orda, Warlord, massi, potenziamenti ed effetti sono modelli generati da script Blender (`blender/`), con animazioni, normal map e occlusione cotte in Cycles. Si ricostruiscono con `npm run models`.
- Scenario dedicato per ciascuno dei quattro temi: collina, accampamento, vegetazione, montagne e luna.
- Scena Three.js in tempo reale con ombre, luce ambientale, bloom e tre livelli di qualità che si adattano al dispositivo (`?quality=low|medium|high` per fissarne uno).
- Avviso e ritorno al disegno 2D sui browser senza WebGL 2.

### Changed

- Schermata del titolo con il re davanti al castello; HUD e scritte più leggibili sulla scena illuminata.
- Icone, copertina social e screenshot resi dai nuovi modelli (`npm run art`).
- Il service worker salva anche modelli, texture e motore 3D. Regole, punteggi e salvataggi restano invariati.

### Fixed

- L'impostazione "Screen shake" ora disattiva davvero lo scuotimento.

### Removed

- `icons/icon.svg`, `scripts/og.html` e `scripts/gen-icons.mjs`, sostituiti dalle icone 3D.

## [0.1.0] - 2026-12-03

### Added

- Imported the standalone KING SHOT PWA from `LucaGandolfi77/random2` at commit `61c9987`.
- Integrated the shared `arcade.js` helper, catalog card and versioned service worker.
- Prima versione pubblica documentata.
