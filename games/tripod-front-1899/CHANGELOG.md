# Changelog

All notable changes to **Tripod Front 1899: Pocket Siege 3D** will be documented in this file.

## [0.1.0] - 2026-12-04

### Added
- Initial release of *Tripod Front 1899: Pocket Siege 3D* (`games/tripod-front-1899/`).
- Deterministic 20 Hz fixed-step RTS engine (`src/sim/`) with 20 cards, 2 Hero Commanders, destructible Thames bridges, Tripod river-wading, Relay Island capture, Crimson Eclipse 2× overdrive, Sudden Death overtime, and reactive Utility AI.
- 3D Brass War-Table (`src/render/`), procedural 3-leg IK (`tripod-ik.ts`), Heat-Ray/Tesla/Black Smoke VFX, 1-thumb 3D deploy reticle, and headless Blender kit (`blender/build_tripod_assets.py`).
- Procedural WebAudio synthesizer (`src/audio/war-audio.ts`) and 1899 *London Evening Gazette* PNG exporter (`src/ui/gazette-report.ts`).
- 5-tab portrait mobile UI (`War Map`, `Skirmish`, `Armory`, `Survival`, `Dispatch`), EN/IT localization, Capacitor bridge (`src/platform/native-bridge.ts`), and Vitest test suites.
