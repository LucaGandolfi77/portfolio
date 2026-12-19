# Changelog

## [0.2.0] - 2026-12-19

### Added

- Vitest suite (51 tests) for pathfinding, map generation, simulation, AI, saves, control groups, tutorial and campaign (`npm test`).
- Control groups 1–9 (Shift/Ctrl/Cmd+digit assigns, Alt+digit adds, digit recalls, double-press centres) with touch chips (tap / long-press), stored in the autosave.
- More hotkeys: `E` and `Ctrl/Cmd+A` select the army.
- Three AI difficulty levels (Squire, Knight, Marshal) chosen on the main menu and kept in settings and saves.
- Interactive tutorial, "The Steward's Lesson", with a mission card and step hints.
- Four-mission campaign (Timber and Toll, The Border Watch, Banner Raid, The Iron Banner) with objectives, bonuses, time limit, best times and mission-aware victory screens.

### Changed

- Ages and research renamed to original names: Hamlet / Banner / Keep Age; Weaver's Loom, Hand Cart, Broad Axe, Chain Hauberk, Feathered Shafts. Save data is unaffected (ids unchanged).
- Saves gain optional `controlGroups`, `difficulty`, `scenarioId` and `aiGrace` fields; `version: 1` saves from 0.1.0 still load.
- README no longer names a commercial game.

### Fixed

- Mission objectives already met are kept across save and reload; start units can no longer be boxed in by start buildings; short screens keep the active goal visible.
- Villagers sent to a tree buried inside a forest froze forever; they now switch to another node after 5 seconds (also repairs part of the AI's stalled wood economy).
- `World.restore()` bumped the unit id counter once per restored unit on every save/load cycle.

## [0.1.0] - 2026-12-10

- Initial playable prototype.
- Deterministic symmetric 64×64 skirmish map with forests, berries, gold/stone deposits and contested center.
- Fixed-step 20 Hz simulation with worker A*/flow-field pathfinding, spatial hash neighbours and custom collision.
- Economy, construction, repair, farms, drop-offs, population, three Ages and six technologies.
- Five counter-based unit types, stances, attack-move, projectiles, garrisoning and Town Center arrows.
- Skirmish AI with economy, construction, research, defense, mixed armies and escalating waves.
- GPU fog of war, instanced low-poly renderer, team-color mask shader, minimap and mobile HUD.
- Procedural Web Audio SFX and haptics.
- IndexedDB autosave/resume, persistent settings and match history.
- Complete Blender 5.3 generator for 43 Draco/WebP GLBs with atlas/ORM and rigged unit clips.
- PWA precache (including all assets, manifests and the Draco decoder) verified offline.
