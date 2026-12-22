# Changelog

All notable changes to **Spoon River: Voices on the Hill** are documented in this file.

## [Unreleased]

## [1.2.0] - 2026-12-22

### Added
- **Gradient sky dome** that follows the camera, with an afterglow band, a moon (dusk, night) or a low rising sun (dawn), 520 seeded stars and rare shooting stars.
- **Layered distance**: far ridges, a treeline ring, woods and riverbank willows, and an original 1910s prairie town across the river (frame houses, church steeple, grain elevator, water tower) whose windows light up and go dark through the evening. Each layer has its own aerial perspective and valley haze.
- **Ground mist** sheets drifting low around the player, thickest at dawn.
- **Wind-swayed grass tufts** rebuilt in cells around the player, kept off the gravel avenues, the fountain plaza and the graves.
- **Turf and gravel grain** texture over the terrain's vertex colours.
- **Glow halos** on every lamp head, the chapel, the fountain, the lantern and vigil candles (cheap fake bloom).
- **Baked sky environment light** per atmosphere, so brass, marble and the river pick up the sky.
- Camera-side **fill light** so the lantern-bearer and stone faces no longer read as flat black.
- Distant **bird flocks** at dusk and dawn.
- **Graphics quality** button in the HUD (Auto, High, Medium, Low). Auto picks a tier from the device and adapts the render resolution to keep motion smooth. The setting is saved with your progress.
- Fine **film grain** and a vignette tinted by the time of day.

### Changed
- The three atmospheres are now clearly different: amber-violet dusk, deep blue moonlit night, pink misty dawn with long raking shadows from the rising sun.
- **Phone portrait camera** keeps a usable horizontal field of view (it was a 24° keyhole showing mostly ground), and the camera sits a little lower so the horizon and sky are in frame.
- The camera pulls in before passing through the gate pillars, the chapel, the mausoleum and big trees.
- The Pilgrimage clue card starts folded on narrow screens and the HUD is more compact there.
- Static monuments and props are merged per material and 24 m chunk at load: about 470 meshes become under 90 batches, so far fewer draw calls on phones.
- `prefers-reduced-motion` calms the lantern and lamp flicker, grass wind, mist drift and camera easing, and turns off shooting stars, birds and grain animation.

### Fixed
- The moon, stars, river valley and far hills were cut off by the camera's 118 m far plane and fully hidden by fog. They are now visible.
- The r186 warning about `PCFSoftShadowMap` (now `PCFShadowMap` with normal bias).
- The lantern and candle halos were grey spheres; they are now soft glow sprites.

## [1.1.0] - 2026-12-05

### Added
- Complete public-domain **Spoon River Anthology (1915/1916)** — all **246 entries** (*The Hill*, all 243 epitaphs, *The Spooniad*, and *Epilogue*) placed as real 3D monuments across six districts of an expanded Oak Hill Cemetery.
- **Sit on Cemetery Benches**: new Blender skeletal `sit` animation on `walker.glb` and 8 interactive stone benches with serene contemplation views and direct Book reading while seated.
- **Complete Book Edition Journal**: browse all 246 pages in book order with search and filters; unvisited poems remain sealed until discovered on the hill.
- **Sequential Pilgrimage Mission**: read all 246 poems in exact book order using only environmental landmark & tombstone suggestions (with Pure Clue Mode and progressive hints).
- **10 New Blender Landmarks & Monuments**: tiered stone fountain, hillside chapel with glowing stained glass, brass sundial, monumental weeping angel statue, classical family mausoleum, Celtic cross knoll, river pavilion gazebo, arched stone footbridge, Celtic cross headstone, and sculpted open stone book monument.

## [1.0.0] - 2026-12-05

### Added
- Initial release of **Spoon River: Voices on the Hill** offline 3D PWA.
- Built rigged Blender 3D characters (`walker.glb`, `spirit.glb`, `raven.glb`) with skeletal animations (`idle`, `walk`, `read`, `bow`, `hover`, `rise`, `caw`) and 20 bespoke cemetery monuments & props (`tombs.glb`, `props.glb`).
- Included 23 faithful public-domain English poems from Edgar Lee Masters' *Spoon River Anthology* (1915) with 7 interwoven narrative threads, interactive cemetery map, spirit-mote lantern guide, vigil candle offerings, procedural Web Audio soundscape, optional Web Speech recital, and three time-of-day atmospheres (Dusk, Night, Dawn).
