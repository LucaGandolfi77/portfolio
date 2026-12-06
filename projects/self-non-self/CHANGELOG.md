# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [1.1.0] - 2026-12-06

### Added

- **Undici tavole anatomiche Blender** (`heartland`, `capillary`, `lymph`, `marrow`, `gut`, `barrier`, `empty_city`, `surface`, `apoptosis`, `garden`, `poster`) con materiali organici, volumetri, luci calde e compositing glare.
- **Sprite Blender** per globuli rossi, batteri, linfociti T, anticorpi, piastrine e cellula dendritica, usati come bokeh in primo piano e come seconda anatomia della locandina.
- **Nuovi dialoghi** tra messaggero e residente: la prima storia, i nomi prima della paura, "Then speak to us", "Then let me stand beside you", la cosa lasciata sul vetro, "We are here" e il "Thank you" finale.
- **Galleria delle tavole** accessibile dalla locandina e dalla schermata finale, con note bilingui e salto al capitolo della tavola.
- **Transizioni cinematografiche**: apertura dal nero a ogni capitolo, flash caldo su alcune cesure, dust, light leak, gate flicker e bordi cromatici.
- **Animazione dei sottotitoli**: parole rivelate in sequenza e linea di avanzamento della cue.
- **Test** per la copertura delle tavole, l'esistenza dei file, i nuovi dialoghi e la voce in ogni capitolo.

### Changed

- Import nel portfolio come app Vite con `portfolio` build, `publishAt: projects/self-non-self`, versioning `1.1.0` e service worker versionato.
- `paintBackdrop` usa la tavola Blender attiva come stanza, con fallback al gradiente procedurale finché l'immagine non è pronta.
- La locandina usa la tavola `heartland` dietro la cellula procedurale; la schermata finale usa `garden`.
- Il service worker precarica le undici tavole e i sette sprite nella cache `self-non-self-v2`.
- README, manifest, metadati e testi bilingui aggiornati con la pipeline Blender.

### Fixed

- Le cue restano dentro i capitoli e senza sovrapposizioni dopo l'aggiunta dei nuovi dialoghi.
- Il fallback procedurale resta completo quando le tavole non sono ancora caricate o la rete è assente.

## [1.0.0] - 2026-12-05

### Added

- Prima versione del film procedurale: 13 minuti, 10 capitoli, Canvas 2D, score Web Audio, inglese e italiano, PWA offline.
