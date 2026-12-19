# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [1.1.0] - 2026-12-19

### Added

- Direzione artistica **Alpenglow Edition**: cupola di cielo con gradiente e sole/luna, stelle, aurora, tre strati di montagne low-poly, neve che cade e nuovi preset di luce (Noon, Sunset, Night Park) con esposizione dedicata.
- Linee colorate sui bordi pista (arancio/ambra/ciano), bandierine arancio su kicker e rail, pendii aperti che lasciano visibile lo skyline e shader neve con luccichii a puntini.
- Tutorial interattivo in tre passi al primo avvio, riaperto da **HOW TO PLAY**, con focus trap e ritorno del focus.
- Colonna sonora procedurale a strati (pad, arpeggio, basso) che reagisce a velocità e boost.
- Pulsante **RESET PROGRESS** con doppia conferma, icona PNG 192/512/maskable, manifest `standalone` e shortcut di versione nell'hub.
- Test unitari `test/*.test.ts` (19 test: storage, trick engine, terreno e fisica) e test e2e Playwright `tools/quality/e2e/alpine-shred.spec.mjs`.
- Scheda in `assets/js/catalog-data.js`, blocco `versioning` in `package.json`, voce in `data/catalog.json`, README e `package-lock.json`.

### Changed

- Menu compatto in landscape (844×390): **DROP IN** e **HOW TO PLAY** sempre visibili senza scorrere; HUD, touch control e modali ristilizzati nella palette calda alpina.
- Pausa e uscita registrano solo run valide: medaglie solo a slopestyle concluso, record endless quando si mette in pausa o si lascia la run, run slopestyle abbandonate ignorate.
- Salvataggi sanitizzati in lettura (`loadSaveData`) e render sospeso durante pausa/risultati; pool riutilizzabile per gli ostacoli del park.
- Camera chase con FOV dinamico e look-ahead, contatto neve più leggibile e audio aggiornato.

### Fixed

- Corretto il winding delle facce del terreno: la neve veniva scartata dal back-face culling e si vedevano solo alberi e ostacoli sospesi.
- Eliminato il warning Three.js `toNonIndexed(): BufferGeometry is already non-indexed`.
- Corretti i luccichii della neve che apparivano come tasselli bianchi piatti.

## [1.0.0] - 2026-12-11

### Added

- Prima versione: discesa 3D Three.js con carving, kicker/tabletop/quarterpipe, rail a spline, spin/flip, grab, boost e combo; modalità Slopestyle e Endless, quattro kit sbloccabili, tre preset di luce e tre livelli grafici.
- Asset pack Blender (9 GLB Draco + atlante PBR), PWA offline, audio WebAudio procedurale e controlli dual-thumb + tastiera.
