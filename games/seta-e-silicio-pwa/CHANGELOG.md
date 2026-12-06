# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [1.1.0] - 2026-12-06

### Added

- **Tre nuovi finali**: *Il ponte di seta*, *Il giardino dei fili* e *Il silicio che sogna*, con scelte finali, epiloghi, indizi e requisiti di memoria dedicati.
- **Galleria dei finali** accessibile dal titolo e dal menu, con progressione persistente `seta.endings.v1`, card sbloccate/bloccate e contatore `n/6`.
- **Tre props Blender originali** (`silk_loom.glb`, `lantern_gate.glb`, `memory_tree.glb`) con materiali PBR, emissioni, clearcoat e animazioni leggere.
- Nuove luci calde e di giada, lanterne oscillanti e bozzoli di seta animati nelle scene del telaio, del ponte e del giardino.
- Nuove voci di diario per il ponte, il gelso dei fili e il diritto di sognare.
- Test per i tre nuovi finali, la completezza della galleria, i salvataggi e la localizzazione.

### Changed

- Import nel portfolio come app Vite con `portfolio` build, `publishAt: games/seta-e-silicio-pwa`, versioning `1.1.0` e service worker versionato.
- Titolo, descrizione, manifest e README aggiornati con i sei finali e i props Blender.
- Il service worker precarica anche i tre modelli e usa una cache scoped con build id.
- Le scelte finali mostrano fino a sei opzioni, con hint per i fili ancora non tessuti.

### Fixed

- Validazione dei salvataggi estesa ai nuovi identificativi di finale.
- Pulizia della cache limitata all'app e fallback offline più robusto.
- Layout del dialogo finale reso scrollabile quando sono presenti molte scelte.

## [1.0.0] - 2026-12-03

### Added

- Versione originale importata da `random2/seta-e-silicio-pwa`: cinque episodi, riavvolgimento, esplorazione 3D low-poly, audio procedurale, tre finali e PWA bilingue IT/EN.
