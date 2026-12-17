# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.3.0] - 2026-12-17

### Added

- **Rebrand to TWINSPARK SAGA — The Clockstar Letter**: new original duo **Nib & Tock**, two cogmice of the Clockwork Wards (round forge-mouse with brass goggles, ember scarf, spring tail and hammer gauntlet; tall storm-rat with long ears, monocle, striped scarf, coil pack and magnetic glove). No caps, moustaches or overalls.
- **Multi-enemy battles (up to 3)**: enemy formations scale with area encounters, bosses bring escorts (up to 2), enemy HP cards are clickable to pick a target, `TARGET` button/Q cycles, `SWAP` button/Tab chooses the next cogmouse, per-enemy statuses and attack queues.
- **A/B cue engine**: data-driven cue sequences (`CueSpec`) with `tap` and `hold` (press & release) kinds, per-cue speed/window scaling, white perfect core, wrong-button and miss handling, partial chain damage.
- **New move sets**: JUMP is a two-bounce A chain; HAMMER is a timed B swing that stuns; Cinder Hand/Arc Hand; Twin Arts **Cog Combo** (A,B), **Gearstorm** (A,B,A, all enemies), **Clockstar Rush** (A,B,B, hold-release A, all enemies); Spark techniques **Spring Storm**, **Anvil Drop** (A + hold-release B, all), **Forge Rush**, **Arc Tether** (hold-release B, all, shock), **Link Guard** (timed B counter shield) and the **Spark Burst** finisher unlocked by the new **Spark meter** (0–100).
- **Defence patterns**: jump-telegraph low attacks use A, hammer-telegraph heavy attacks use B parry, blasts use a tighter A dodge; bosses chain multiple cues (Starling A→B, Clockwork Duo B→A, Sky Tyrant A→B, Storm Herald A→B, Night Emperor A→B→A).
- **Overworld updates**: hammer-smashable **spark caches** for coins, jump vs hammer pre-emptive openings, renamed field powers and dialogues.
- **Settings**: Timing Assist (wider good/perfect windows) and Haptics toggles persisted in `bros-saga:settings`; the pause-settings flow restores the previous scene.
- **Blender art refresh**: Nib & Tock sprite poses in `sprites/atlas.png` and procedurally rendered title/key art, OG image, app icons and `icon.svg` featuring the cogmice and golden Clockstar gear.
- **Save v4 migration**: v1–v3 saves with `pip`/`pop` are normalised to `nib`/`tock` with stat/level clamping; legacy IDs keep working.
- Terminological cleanup: Ember Bun / Spark Root / Second Wind items, Twin Heart badge, Helpful Cogmice achievement, Warm Paws quest, Inbox/UI copy rewritten for Nib & Tock.

### Changed

- BattleSystem rewritten around a turn-order queue: player action → all living enemies act in order (status ticks, stun skips, Link Guard counters) → next cogmouse, with proper return to command phase.
- UI battle HUD rebuilt for multi-enemy cards, target/swap buttons, Spark gauge, A/B cue buttons with pointerdown/up hold handling, panel-top message line and mobile layout.
- Renderer draws up to three enemies with target marker, per-enemy status badges, jump/parry pose motion and a canvas cue ring (A/B with label).
- Menu, intro, ending, How to Play, settings, manifest, metadata and docs rebranded to TWINSPARK SAGA.
- Smoke tests rewritten for cross-platform Chrome detection, new branding, spark caches, multi-enemy flow, B/hold cues, Timing Assist and boss escorts; logic suite expanded to 30 tests.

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
