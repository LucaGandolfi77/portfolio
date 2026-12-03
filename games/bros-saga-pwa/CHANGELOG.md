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
- Blender tile pipeline (`blender/build_tiles.py`): 4 ground and 2 wall variants for all 13 areas, a themed exit arch and a hooded quest NPC per area, packed into `public/art/tiles/atlas.png` + `atlas.json`.
- Tile atlas loader with the original procedural tiles as a fallback; the overworld camera is snapped to whole pixels and chests now use their native 32×16 sprite.
- Per-area ambient particle layers (pollen, fireflies, embers, snow, rain, sand, bubbles, gold motes and more) with camera parallax and reduced-motion support.
- Exit arches pulse their accent gem and quest NPCs idle-bob.
- Runtime chiptune score (`src/data/music.ts` + `src/systems/AudioSystem.ts`): one theme per area plus battle, boss, final-boss and minigame tracks, with square/triangle/saw leads, noise drums and echoes.
- Theme switching follows area changes and battle starts; a victory fanfare plays over a stopped loop.

### Changed

- PWA manifest, apple-touch icon and Open Graph/Twitter metadata now use the new art.
- The service worker precaches the title art, PWA icons, the sprite atlas and the tile atlas.
- Battle enemy shadows sit closer to the enemy; the chest uses a native 32×16 sprite.
- The brothers now idle on frame 0 and only animate the walk cycle while moving (overworld and battle).
- `AudioSystem` uses a Web Audio lookahead sequencer instead of the old fixed 12-note loop.

### Fixed

- Battle status text is drawn on a translucent plate so it stays readable over bright backdrops.

## [0.1.0] - 2026-12-03

### Added

- Imported the standalone BROS. SAGA PWA from `LucaGandolfi77/random2` at commit `61c9987`.
- Integrated the game into the portfolio catalog, Vite build and versioned service worker.
- Prima versione pubblica documentata.
