# Spoon River: Voices on the Hill

<!-- versioning:start -->
**Versione:** `1.0.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-05

## Current Version

`1.0.0`

See [CHANGELOG.md](./CHANGELOG.md) for the release history.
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

- `models/walker.glb` — 11-bone rigged 1915 lantern-bearer with `idle`, `walk`, `read`, and `bow` skeletal animations (with a dynamic Three.js point light tracked to the `lantern` bone).
- `models/spirit.glb` — 3-bone rigged spectral wisp with `hover` and `rise` animations.
- `models/raven.glb` — 5-bone rigged Oak Hill raven with `idle` and `caw` animations.
- `models/tombs.glb` — 10 bespoke monument meshes.
- `models/props.glb` — Autumn oaks, whispering pines, weeping willows, cypresses, vintage lamp posts, wrought-iron fences, benches, stonecutter's workbench, wild weeds, and vigil candle offerings.

## Controls
- **Walk**: `W A S D`, Arrow keys, click/tap ground or tombstone, or left-thumb virtual joystick on touch screens.
- **Orbit & Zoom**: Click/touch-drag and scroll wheel.
- **Read Epitaph**: `E`, `Enter`, `Space`, or tap the prompt / monument.
- **Map & Journal**: `M` or HUD button.
- **Atmosphere**: Cycle between **Autumn Dusk**, **Moonlit Night**, and **Misty Dawn**.
