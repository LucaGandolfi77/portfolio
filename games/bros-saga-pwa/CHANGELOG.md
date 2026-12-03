# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

- Blender art pipeline (`blender/build_art.py`) with one deterministic 480×270 diorama for each of the 13 areas.
- Pre-rendered title/key art and 1200×630 social image, plus 192/512/maskable PWA icons.
- Area-aware battle backdrops with a procedural fallback while art loads.
- Key-art hero panel on the main menu.
- Blender sprite pipeline (`blender/build_sprites.py`): both brothers (walk + action poses), all 25 enemies (idle frames) and the treasure chest, packed into `public/art/sprites/atlas.png` + `atlas.json`.
- Sprite atlas loader with the original procedural sprites as a fallback.

### Changed

- PWA manifest, apple-touch icon and Open Graph/Twitter metadata now use the new art.
- The service worker precaches the title art, PWA icons and the sprite atlas.
- Battle enemy shadows sit closer to the enemy; the chest uses a native 32×16 sprite.

### Fixed

- Battle status text is drawn on a translucent plate so it stays readable over bright backdrops.

## [0.1.0] - 2026-12-03

### Added

- Imported the standalone BROS. SAGA PWA from `LucaGandolfi77/random2` at commit `61c9987`.
- Integrated the game into the portfolio catalog, Vite build and versioned service worker.
- Prima versione pubblica documentata.
