# Changelog

All notable changes to **Tripod Front 1899: Pocket Siege 3D** will be documented in this file.

## [0.2.1] - 2026-12-31

### Added
- On iPhone, a button in the menu asks for motion access so the table can tilt with the phone, as it already did elsewhere.

### Fixed
- The Clockwork Hounds' description no longer promises an effect on tripod legs that never existed.
- Devices without a motion sensor no longer leave the table slightly tilted.

## [0.2.0] - 2026-12-31

### Added
- Interactive tutorial on the first sector: six steps that advance as you play, with the enemy held back until two cards are on the table. It can be skipped, and replayed from the sector brief.
- Mission objectives: *hold the line* (sectors 2 and 7) and *own the Telegraph Relay* (sectors 4 and 10) next to the classic siege. The goal is shown in the sector brief and during battle.
- Scripted garrisons and reinforcements, dedicated Martian decks and longer bridge rebuilds, so sectors play the way their briefs describe.
- Exit confirmation that pauses the battle.
- Tap-to-select cards, battle notices, forward bridgeheads after a Bastion falls, MVP unit and a shortcut to the next sector.
- Tests for mission objectives, tutorial, AI decisions and difficulty, faction balance, saves, interpolation and 3D cleanup.

### Changed
- Rebuilt the Blender kit with more detailed miniatures, bridges and scenery on a textured war-table, and extended the synthesized audio.
- Rewrote the enemy AI: it saves for heavy cards, defends with suitable units and times its strikes. Difficulty levels now differ by the quality of decisions, with no hidden resources.
- Rebalanced factions, commanders and the campaign. Default decks now include HMS Thunder Child and the Apex Tripod.
- Units move smoothly between the 20 Hz simulation steps, and pausing also freezes animations and effects.
- Larger, readable cards on phones, with touch-specific hints.
- Each miniature and all static scenery are merged into single meshes: 63 draw calls instead of 202 at the start of a battle.

### Fixed
- GPU memory was not released during and after battles.
- An incomplete save could block battles and the Armory; it is now repaired and keeps its stars.
- The Coalition AI cast its healing ability near enemies instead of on its own troops.
- The page now declares the language actually in use.

## [0.1.0] - 2026-12-04

### Added
- Initial release of *Tripod Front 1899: Pocket Siege 3D* (`games/tripod-front-1899/`).
- Deterministic 20 Hz fixed-step RTS engine (`src/sim/`) with 20 cards, 2 Hero Commanders, destructible Thames bridges, Tripod river-wading, Relay Island capture, Crimson Eclipse 2× overdrive, Sudden Death overtime, and reactive Utility AI.
- 3D Brass War-Table (`src/render/`), procedural 3-leg IK (`tripod-ik.ts`), Heat-Ray/Tesla/Black Smoke VFX, 1-thumb 3D deploy reticle, and headless Blender kit (`blender/build_tripod_assets.py`).
- Procedural WebAudio synthesizer (`src/audio/war-audio.ts`) and 1899 *London Evening Gazette* PNG exporter (`src/ui/gazette-report.ts`).
- 5-tab portrait mobile UI (`War Map`, `Skirmish`, `Armory`, `Survival`, `Dispatch`), EN/IT localization, Capacitor bridge (`src/platform/native-bridge.ts`), and Vitest test suites.
