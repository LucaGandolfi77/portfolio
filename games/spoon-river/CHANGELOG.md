# Changelog

All notable changes to **Spoon River: Voices on the Hill** are documented in this file.

## [Unreleased]

### Added
- **Baked PBR textures.** Monuments, landmarks and props are sculpted in high poly and baked in Cycles onto light meshes: colour without shadows, normals, occlusion, roughness and metal. All maps are made by the scripts in `blender/`.
- **Contact shadows, bloom and a linear film pipeline** with multisampled anti-aliasing. High uses all of them, Medium drops the SSAO, Low draws straight to the screen.
- Real turf and gravel that crumble into each other, soil worn around the stones, denser grass with goldenrod and asters, stone grain up close.
- Lighter stand-ins for distant monuments, lamps and fences.

### Changed
- All 12 monuments and 18 props rebuilt: feathered angels, ashlar masonry, slate roofs, braided Celtic crosses, fluted columns, weathering, moss and lichen.
- Oaks, pines, willows and cypresses have leaves and bark instead of spheres and cones, and stir in the wind. The woods on the horizon have uneven crowns.
- Tobias Crane, Mrs. Wren and Pip are resculpted at the level of the Chronicler, with their own faces, clothes and belongings. The raven has feathers.
- **The spirits are people now.** A veiled woman, a man in a frock coat with a hand on his heart, and a hooded shade replace the wisps of light. Each grave has the figure that suits its voice; they face the reader, dissolve towards the ground and lift their heads when their poem is opened.
- `scripts/build-models.mjs` finds Blender on Windows, can build a single part and checks the textures.

### Fixed
- Grass and flowers no longer change kind, colour and height around the Chronicler while walking: each plant now belongs to its place on the hill.

## [1.4.0] - 2026-12-22

### Changed
- **The Chronicler, resculpted in Blender.** Continuous rounded surfaces replace the stacked cones and spheres: a sculpted face with real eyes, combed hair under a pinched felt fedora with a jay's feather, a tailored double-breasted overcoat with lapels, folds and a rust lining, a wrapped scarf, fingerless gloves, laced boots, a buckled satchel, a pocket notebook and a detailed brass lantern.
- **Knees, ankles and cloth.** Five new bones, blended weights and five re-made animations. The coat follows the stride and the long end of the scarf trails behind.
- A soft edge light keeps the dark coat readable at night.
- Leather has its own, slightly glossy material.

### Fixed
- On a bench the Chronicler now sits with bent knees. Before, both legs stuck straight out.

## [1.3.0] - 2026-12-22

### Added
- **Voices on the hill**: near a stone you have not read, its opening line drifts by with a soft whisper. No name is shown.
- **Epitaphs carved in 3D**: name and inscription are engraved on every nearby stone, legible by lantern light.
- **Living hours**: a continuous day of 24 hours (45 seconds each) beside the fixed dusk, night and dawn. Town windows go dark around midnight and the chapel bell strikes the hour.
- **Living river**: moonlight on moving water, river mist, a lamp-lit barge and a distant rowboat.
- **Weather**: changing, clear, windy, rain with puddles, or snow that settles on stone and grass.
- **Story threads**: a relationship map in the journal, and strands of light between the graves of linked souls.
- **Townspeople**: Tobias Crane the sexton, Mrs. Adela Wren and Pip, three original characters (new Blender models, new text) with short talks that guide the walk.
- **Bench views and photo mode**: cinematic views while seated, and a camera with sepia, silver plate, autochrome and cyanotype films that saves a PNG.
- **Spatial soundscape**: crickets, wind, river, rain and bell, placed and mixed from where you stand. All synthesized.
- **English and Italian interface**. The poems stay in Masters' original English.
- **Shared vigil**: candles you leave stay lit, and others join them as you read, so the hill brightens.
- **Settings panel** for time, weather, graphics, sound, whispers, light threads, reading aloud and language.
- End-to-end tests for reading a grave, changing settings and language, talking, and taking a photograph.

### Changed
- Sound and graphics moved from the HUD into the settings panel.
- The Celtic cross has a name tablet.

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
