# Spoon River: Voices on the Hill

<!-- versioning:start -->
**Versione:** `1.4.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-22

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`1.4.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

An atmospheric 3D Progressive Web App (PWA) inspired by and faithful to **Edgar Lee Masters' *Spoon River Anthology* (1915)** (public domain).

Walk with a glowing brass lantern through Oak Hill Cemetery overlooking the Spoon River valley, approach 23 Blender-sculpted monuments, read the authentic English poems, uncover interwoven stories across the village, and leave vigil candles and prairie wildflowers at each grave.

## Literary Fidelity
- **23 Authentic 1915 Monuments** across four hillside districts (*The Hill Gate & Old Row*, *Lovers' & Dreamers' Grove*, *The Marble Terrace*, and *The River Crest*).
- **True-to-Text Architecture**: George Gray's marble boat with a furled sail, Knowlt Hoheimer's winged marble figure on a granite pedestal (*"Pro Patria"*), Chase Henry's marble block topped by an urn with a flowering weed right beside Judge Somers' unmarked sunken stone, Doc Hill beneath the oak tree, Petit the Poet beneath the whispering pines, Anne Rutledge beneath the prairie weeds, Fiddler Jones's carved fiddle stone, and Richard Bone's stonecutter workbench.
- **False Chronicles vs. True Voices**: Each tomb displays the polite inscription chiseled on the stone before revealing the soul's unvarnished epitaph beneath the hill.
- **7 Interwoven Narrative Threads**: Follow glowing spirit motes between connected residents (Ollie & Fletcher McGee, Minerva Jones & the Meyerses, Hamilton Greene & Elsa Wertman, Trainor & the Pantiers, Chase Henry & Judge Somers, and more).

## Blender 3D Pipeline
All 3D models and skeletal animations are generated reproducibly using headless **Blender**:

```bash
node games/spoon-river/scripts/build-models.mjs
```

- `models/walker.glb` — 16-bone 1915 lantern-bearer, sculpted from continuous lofted surfaces in `blender/build_walker.py`, with `idle`, `walk`, `read`, `bow` and `sit` animations (with a dynamic Three.js point light tracked to the `lantern` bone).
- `models/sexton.glb`, `models/widow.glb`, `models/boy.glb` — the three townspeople.
- `models/spirit.glb` — 3-bone rigged spectral wisp with `hover` and `rise` animations.
- `models/raven.glb` — 5-bone rigged Oak Hill raven with `idle` and `caw` animations.
- `models/tombs.glb` — 10 bespoke monument meshes.
- `models/props.glb` — Autumn oaks, whispering pines, weeping willows, cypresses, vintage lamp posts, wrought-iron fences, benches, stonecutter's workbench, wild weeds, and vigil candle offerings.

## Graphics & Depth (1.2.0)
All of this is procedural in `src/render/atmosphere.js`, with no extra downloads:
- Gradient sky dome with afterglow, moon or rising sun, stars and shooting stars; a baked sky environment light per atmosphere.
- Layered distance with its own aerial perspective: far ridges, a treeline ring, and an original prairie town across the river with lit windows.
- Low ground mist, wind-swayed grass tufts, turf grain, glow halos on lamps and candles, a camera-side fill light, bird flocks.
- Static meshes are merged per material and chunk at load to cut draw calls.
- **Quality**: the settings panel offers Auto / High / Medium / Low. Auto picks a tier from the device and adapts the resolution to the frame rate.
- `prefers-reduced-motion` calms flicker, wind, mist, camera easing and sky events.
- Append `?debug` to the URL to expose `window.__spoonRiver.getRenderInfo()` (draw calls, triangles, tier) for testing.

## The Living Hill (1.3.0)
- `src/world/clock.js`, `weather.js` and `vigil.js` hold the rules for hours, weather and candles, free of rendering and covered by `test/world.test.mjs`.
- `src/render/river.js`, `weather-fx.js`, `epitaphs.js` and `lights.js` draw the river, the rain and snow, the engraved plates and the candles and story threads. Each scales with the quality tier.
- `src/audio/soundscape.js` synthesizes the ambience. No audio files are shipped.
- `src/data/villagers.js` holds the three original townspeople. Their models come from `blender/build_villagers.py`.
- `src/ui/i18n.js` holds the English and Italian interface. The poems are only ever shown in the 1915/1916 English text.

## Controls
- **Walk**: `W A S D`, Arrow keys, click/tap ground or tombstone, or left-thumb virtual joystick on touch screens.
- **Orbit & Zoom**: Click/touch-drag and scroll wheel.
- **Read Epitaph**: `E`, `Enter`, `Space`, or tap the prompt / monument.
- **Map & Journal**: `M` or HUD button.
- **Atmosphere**: Cycle between **Autumn Dusk**, **Moonlit Night**, and **Misty Dawn**.
- **Talk or sit**: `E` near a townsperson or a bench.
- **Photo mode**: `P` or HUD button.
- **Settings**: `⚙` HUD button (time, weather, graphics, sound, whispers, threads, language).
