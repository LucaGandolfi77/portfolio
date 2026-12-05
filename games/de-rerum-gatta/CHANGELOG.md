# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-05

### Added

- **Il Giardino che Respira**: diorama 3D cozy per menu e giardino con albero, panchina, serra, stagno, fontana, cancello, lanterne, quattro aiuole, fiori bud/bloom, particelle stagionali, cielo giorno/notte, stelle, lucciole e modalità lettura 2D.
- **18 gatti Blender**: un rig condiviso, palette, markings e accessori unici; caricamento lazy e comparsa nel giardino alla fioritura. La Gatta Filosofa ha `stretch`, `walk`, `wave` e `reading` in più.
- **Ritratto 3D nel dialogo**: nicchia cozy con finestra, cuscino, tè e lanterna; la gatta/felino recita le battute con clip `idle`, `purr`, `blink`, `happy`, `curious`, `sleep`, `sit`, `reading`.
- **Pipeline Blender riproducibile**: `blender/common.py`, `cat_common.py`, `build_gatta.py`, `build_cats.py`, `build_garden.py`, `build_flowers.py`, `build_props.py`, `scripts/build-models.mjs`, `scripts/sync-www.mjs`.
- **Audio cozy**: pioggia, vento, uccellini, tè, carta, carillon, fioritura e miagolii per gatto, tutto in WebAudio.
- **Test**: `data.test.mjs`, `text.test.mjs`, `models.test.mjs`; verifica GLB con budget e clip; bridge 3D e fallback.

### Changed

- **Revisione editoriale completa**: 18 storie in battute con voce e umore per ogni gatto; sei lettere e finale riscritti; P.S. chiarito (le lettere sono di Lui, la Gatta le ha custodite); aggiunta la “Nota sulle citazioni”.
- **Citazioni corrette**: sostituiti il verso apocrifo di Dickinson e l'aforisma di Einstein; Novalis, Keplero, Lorenz, Galileo e Leibniz/Linneo ora dichiarati come verificati, attribuiti o parafrasi.
- **Nomi**: “L'Iris di Maxwell”, “Il Fiore del Solstizio d'Estate/Inverno”; README, STORE_LISTING e DEPLOYMENT allineati a 18 fiori, 18 gatti, 7 costellazioni e 18 minigiochi.
- **Menu ridisegnato** in sezioni (primarie, “Il libro del giardino”, utility) per stare comodamente su mobile; card con blur sul diorama.
- **Service worker**: cache dei core 3D, fallback solo per navigazione, versione 0.2.0; `www/` sincronizzato per Capacitor.

### Fixed

- Formula dei tips di Fibonacci nel minigioco dei petali.
- Guardia `walkEntry()` per fiori mancanti.
- Ritorno alla FAQ dal minigioco (non perde più la partita).
- Toggle notte duplicato e `theme-color` aggiornato.
- Damping eccessivo del pendolo.
- Blocco della scatola di Schrödinger dopo la sconfitta.
- Viewport accessibile (`user-scalable` rimosso).
- Doppio caricamento `cats/cats/<id>.glb` nel ritratto 3D.
- Catalogo e README che dichiaravano 8 minigiochi / 12 gatti.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
