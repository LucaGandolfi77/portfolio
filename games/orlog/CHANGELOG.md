# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.2.0] - 2026-12-05

### Added

- Cozy Longhouse Edition: warm wood/parchment UI, firelight palette and a 3D longhouse diorama.
- Blender pipeline with `build_longhouse.py`, `build_bosses.py`, `render_portraits.py` and shared helpers.
- `longhouse.glb`, 10 animated boss GLBs and 10 transparent Blender portraits.
- Three.js scene with warm lighting, fireplace flicker, embers, snow, camera moves and per-boss pose animations.
- Boss dialogue bubbles with intro, taunt, hit, victory and defeat lines.
- Two new favors: Frigg's Hearth (heal + tokens) and Njord's Tide (block ranged).
- Complete English/Italian localization with in-game language toggle and synced site language.
- Cozy UI copy, mode descriptions, favor/relic/talent text, tutorial, lore, result card and share text.
- Campaign `lastBoss` progression for advancing through the ten guests.
- Portrait avatars in the fighter panel and lore overlay.
- New i18n key-parity and dialogue tests.

### Changed

- The interface is now warm longhouse styling instead of cold liquid glass.
- Bosses are chosen for Classic/Chaos and every boss uses its configured HP/tokens.
- Log entries are localized, grammatically correct and use the right CSS colors for damage/tokens/blocks.
- Share card and text correctly report victory or defeat.
- README, manifest and PWA cache now describe the cozy 3D edition.

### Fixed

- 9 vs 11 favors mismatch (registry now contains 11 real favors).
- Boss tokens are passed into the match.
- Log `entry.dmg`/`entry.token` class mismatch.
- `RElicIndex` naming and relic unlock threshold logic.
- Tutorial no longer mixes English and Italian in one paragraph.
- Three.js asset loading has a static fallback when WebGL is unavailable.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
