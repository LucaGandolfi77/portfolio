# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.2.0] - 2026-12-03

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
- Title/menu theme that starts on the first interaction and returns when leaving Settings or the ending screen.
- Sound Room in Settings with previews for all 18 tracks, plus a Stop button.
- Pause-menu Settings now returns to the pause menu; resuming restores the area, battle or minigame theme.
- Browser smoke test covers the Sound Room track count and theme preview.
- q90 WebP variants of the title and all 13 area backdrops (`blender/optimize_art.sh`), cutting the startup image payload from ~1.5 MB to ~33 KB.
- Area backdrops are lazy-loaded on area entry or battle start instead of all 13 at boot; the service worker precaches the WebP set for offline play.
- Mobile battle UI: a visible timing bar and TAP TO STRIKE button inside the battle panel, plus a MENU button that opens the pause screen.
- The battle panel is right-aligned so both brothers stay visible; the HUD is aligned to the 16:9 canvas on wide screens.
- Compact menu/Settings layouts for short landscape screens, with a 4-column Sound Room.
- `tests/mobile-smoke.mjs` + `npm run test:mobile` covering manifest validity, eager-payload size, lazy backdrops, touch movement, battle layout, timing tap, pause and portrait Settings.

### Changed

- PWA manifest, apple-touch icon and Open Graph/Twitter metadata now use the new art.
- The service worker precaches the title art, PWA icons, the sprite atlas, the tile atlas and the 13 WebP area backdrops.
- Battle enemy shadows sit closer to the enemy; the chest uses a native 32×16 sprite.
- The brothers now idle on frame 0 and only animate the walk cycle while moving (overworld and battle).
- `AudioSystem` uses a Web Audio lookahead sequencer instead of the old fixed 12-note loop.

### Fixed

- Battle status text is drawn on a translucent plate so it stays readable over bright backdrops.
- Mobile battle timing is now tappable, the battle can be paused from the HUD, and both brothers stay visible beside the command panel.
- The HUD, battle panel and battle menu are confined to the 16:9 canvas, and short-screen Settings no longer clip the Stop/Back controls.

## [0.1.0] - 2026-12-03

### Added

- Imported the standalone BROS. SAGA PWA from `LucaGandolfi77/random2` at commit `61c9987`.
- Integrated the game into the portfolio catalog, Vite build and versioned service worker.
- Prima versione pubblica documentata.
