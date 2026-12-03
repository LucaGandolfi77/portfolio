# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [1.0.0] - 2026-12-03

### Added

- Import nel portfolio come gioco autonomo in `games/la-pittura-mai-finita`, con catalogo, versioning, PWA e service worker allineati al portfolio.
- Pipeline Blender `blender/build_art.py` + `blender/export_art.sh`: cover portrait/wide, icone PWA e immagine Open Graph.
- Cover illustrata (natura morta con tavolozza, pennelli e tela incompiuta) e metadati Open Graph/Twitter.

### Changed

- `manifest.webmanifest`: `id` reso relativo per il deploy sotto `/portfolio/games/la-pittura-mai-finita/`.
- Service worker allineato al versioning del portfolio (`__VERSIONED_CACHE_NAME`, cleanup delle cache legacy `lpmf-`).
- Nuovi asset aggiunti alla cache offline.

### Fixed

- Nessuna modifica alla logica o alle tele di gioco: i 161 test restano verdi.
