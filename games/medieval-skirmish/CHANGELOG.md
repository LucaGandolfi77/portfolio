# Changelog

All notable changes to **Medieval Skirmish** are documented here. The format is
based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-10

First playable, offline-capable prototype.

### Added

- Shared strict-TypeScript contracts in `src/core/`: entity/command/event types,
  game constants, seeded RNG, math helpers, a typed event bus and the
  `ISimulation` interface that decouples simulation, renderer, AI and UI.
- **Simulation engine at a fixed 20 Hz**: deterministic 96×96 symmetric skirmish
  map, four resources, population, gathering/carry/drop-off (including farms),
  construction with diminishing-return builders, training queues, research, three
  Ages, garrison, rally points, stances and victory/defeat.
- **Combat system** for five units with the classic counter multipliers, ranged
  parabolic arrows with accuracy checks, Town Center defensive fire while
  garrisoned, and attack-move.
- **Pathfinding worker**: 8-way A* with a binary heap, corner checks and a 20k
  expansion cap, plus an identical synchronous fallback. Spatial hashing drives
  separation and target acquisition.
- **Three.js renderer**: 40°/45° orthographic camera, instanced units, buildings
  and resources (≈20–25 draw calls), transform interpolation from the 20 Hz sim,
  low-poly procedural fallback meshes, team-color `onBeforeCompile` masking,
  construction-stage scaling, pooled selection rings/health bars/blobs/arrows/
  bursts, and a terrain shader sampling a filtered Fog of War `DataTexture`.
- **Three-state Fog of War**: hidden, explored/shrouded and visible; explored
  buildings and resource nodes remain as dim silhouettes, enemy units disappear
  out of sight, and the minimap mirrors the same state.
- **Stateful skirmish AI**: food/wood-priority economy, house pacing, lumber and
  mining camps, farms, barracks/archery range, Feudal/Castle timing, mixed army
  training, defensive recalls, garrisoning and escalating attack-move raid waves.
- **Mobile-first HUD and Pointer Events input**: safe-area landscape layout,
  one-finger pan with inertia, pinch zoom, tap/double-tap selection, marquee mode,
  contextual tap commands, attack-move, minimap jump, rally points, one-tap
  garrison, build placement ghost (green/red, two-tap confirm), production queue
  progress and an AoE-style post-match summary.
- **Procedural Web Audio SFX** (chop, mine, hammer, bow, sword, horn, age-up,
  alerts, acknowledgements) with global/per-sound rate limits, plus guarded
  haptics and mute/quality settings persisted in local storage.
- **PWA**: `vite-plugin-pwa` manifest (`standalone`, `landscape`), generated
  192/512/maskable icons, Service Worker precache of the app shell and
  pathfinding worker, CacheFirst model caching, autosave/resume, and an HTTPS
  development server via `@vitejs/plugin-basic-ssl`.
- **Asset pipeline**: `blender/generate_assets.py` builds/exports the starter pack
  (Town Center, House, Barracks, Villager, Militia, Archer, Tree, Gold) with
  low-poly budgets, ground-center pivots, a team-mask vertex color, construction
  collections, humanoid rigs/actions and Draco/WebP glTF export; the runtime falls
  back to procedural meshes when GLBs are absent.
- Documentation: `docs/BLENDER_PIPELINE.md`, `docs/MOBILE_TESTING.md`, the
  architecture/controls/performance README, icon generators and portfolio metadata.

### Fixed during integration

- Flat `[x,z,...]` paths were reversed by a naive `Array.reverse()`, which swapped
  every coordinate pair and sent units along transposed routes; both the worker
  and fallback now reverse in pairs.
- Farm gathering was rejected because only resource entities could be gather
  targets; farms are now permanent food sources and food drop-offs.
- The AI could deadlock before Feudal by spending wood on farms/mining camps before
  the barracks; build order and saving rules now reserve wood for the barracks,
  lower the house cost, and stop unit spending once Feudal is reachable.
- Autosave-on-unload could overwrite a fresh start; `?new=1` now clears the save
  before loading and the summary "New Match" uses it.
- Last-seen enemy buildings/resources now stay visible (dimmed) in explored fog
  instead of popping out of existence.
- Pause now freezes the simulation loop, not only the HUD overlay.
- Empty-ground taps no longer snap to the nearest resource across the map; the
  proximity fallback is limited to a few tiles, restoring reliable move orders.
- Instance colors were written but not uploaded, so only the first team's colors
  reached the GPU; every instanced mesh now marks `instanceColor` dirty each frame.
- Save/restore now preserves researched techs, garrisoned unit types/HP, explored
  fog memory and in-progress move orders, and no longer re-finalizes restored
  buildings (which previously inflated population capacity).
- The pathfinding worker and fallback now reverse flat waypoint arrays in pairs,
  fixing units walking to the transposed destination.
- The HUD persists quality/mute/haptics and states Age prerequisites explicitly;
  build buttons respect Age requirements; the Garrison button works with a
  villager-only selection.
- Added a pooled animated green move chevron (orange for attack-move) and a
  rate-limited "Under attack!" alert.
- Builders stopped ~0.9 units short of foundations and fell just outside build
  range. Construction now approaches a quantised perimeter point, arrival is
  precise (0.3 units), buildings cannot be placed over units, and a watchdog
  re-paths or frees any unit trapped in a blocked footprint.
- Each side now starts with the requested Scout alongside three villagers, and
  foundations begin at 10% HP.
