# Changelog

## [Unreleased]

## [0.1.2] - 2026-12-09

### Added
- Altitude: pressing the opposite button during a climb or dive levels the ship off at its current height (it flies parallel to the clouds);
  the next press heads for the next tier in that direction. Works for the touch buttons and R/F / arrow keys.

### Fixed
- iOS (Safari and Chrome): a long press on the touch controls no longer selects text or opens the callout / magnifier.
- Ship ids now restart with every match, so one seed always plays out identically (they used to depend on earlier matches in the session).

## [0.1.1] - 2026-12-09

### Added
- Shell camera: keep the fire button held and the view rides the last salvo until it lands (or splashes); let go and the camera swings back.
  Mouse-look is ignored while the shell flies; the followed shell is drawn larger with its tracer.

### Changed
- Airships rebuilt with far more detail: rounded hull with tumblehome and sheer, planked deck, bulwark and brass rail, riveted iron belt,
  portholes, a lathe-built envelope with brass bands, cradle straps and tail fins, rigging, sponsons with flared chimneys, tiered bridges,
  barbettes, lifeboats and shrouded propeller pods (about 10-14k triangles per ship, up from 2-4k).
- Model budgets (ships and turrets) raised accordingly (`scripts/budgets.mjs`); iron is a little lighter so it no longer reads as black.

## [0.1.0] - 2026-12-09

First playable build.

### Added
- Headless simulation (`src/sim`): six-step telegraph, gradual rudder with heel, three altitude tiers, shell ballistics with armour angling,
  ricochets and Aether Core citadel hits, HE fires, boiler leaks, Tesla Arc chains, Sky-Torpedoes, boiler pressure (Redline, valve blowout, venting),
  damage control, detection and smoke, AI captains with personalities, seeded RNG, Node tests.
- Modes: Sky Domination 5v5 and Zeppelin Convoy Raid (escort / intercept).
- Three.js renderer: GLSL cloud sea and sunset/stormy sky, floating islands with waterfalls, beacons, particles, third-person and spyglass cameras.
- Blender pipeline (`blender/`): three airships, five turrets/coils, three islands, PWA icons; budgets checked by `scripts/build-models.mjs`.
- `AssetManager` with hot-swappable glb files and procedural fallbacks.
- Brass-and-parchment HUD, 3D-aware minimap, ribbons, drydock with persistence, Web Audio synthesis, touch controls, automatic quality scaling.
- Offline-first PWA.
