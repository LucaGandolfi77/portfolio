# MIRA — One camera, every lens

<!-- versioning:start -->
**Versione:** `0.7.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-07

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.7.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

MIRA is the camera hub of the portfolio: **one private viewfinder, one effect at a time (face lenses, 3D props, colour filters, stickers, scenes, hand effects), on-device style analysis and a mouth-controlled mini-game**. It merges the ideas of FACE//LAB, RAVE, Camera Tracker, Vision Lab, Smile Detection, Armochromy, Fruit Eater and Hand Tracker into one shell instead of nine overlapping demos.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/mira/>

## What you can do

- **One effect at a time** (0.7.0): lenses, colour filters and stickers live in one carousel and one browser. Picking an effect removes everything the previous one left on screen (colour pass, CSS filter, particles, trails, 3D pose, drawings, rigs, game, scan result, portrait mask). Face overlays follow the head: they move, rotate and scale with it and are mirrored only on the front camera.
- **Camera first** (0.6.0): full-screen viewfinder, effect carousel around a centred shutter, flip / flash / timer / grid rail, capture preview with save and Web Share, quick gestures (swipe for the next effect, swipe up for the browser, double tap to flip, pinch to zoom) and a liquid-glass UI with light, dark and auto themes.
- **3D props** built by `blender/build_props.py` (headless Blender): Party Cone, Hex Shades, Astro Helmet, Quack (bill opens with your mouth) and Orbit Gems, drawn by a small WebGL renderer that follows head rotation.
- **Expression and comic effects**: Bloom, Bubble, Wink, Storm Mood, Snow Cap, Bobblehead, Big Nose and Jelly Face.
- **Scenes**: Deep Space, Comic Pop, Ghost Echo, Aura and Soft Focus (person segmentation).

- **30 face lenses** from FACE//LAB: classic warps, animals, monsters, psychedelic, reactive and retro, plus **15 draggable stickers** (each sticker is an effect of its own since 0.7.0).
- **HANDS lenses**: **Air Draw** from Air Canvas (index-finger drawing, pinch-to-lift, six colours, brush size, undo and clear), **Nail Art AR** (six presets, back-of-hand detector and the original nail renderer) and **Puppet** from Virtual Puppeteer (12 characters, pinch to talk, peace to switch). They share the same lazy-loaded 7.5 MB hand model; Air Draw strokes, nail art and puppets are part of the captured frame.
- **PORTRAIT lenses** from Aura Camera: **Aura** paints an aurora halo outside the person, **Soft Focus** blurs the background while keeping the subject sharp. Both use the local 244 KB selfie segmenter; person and background are composited on-device.
- **24 colour filters** (full-frame WebGL looks from RAVE and Camera Tracker plus five new ones), each an effect in the FILTERS category: Van Gogh, Picasso, Monet, Hokusai, Warhol, Klimt, Matisse, pencil sketch, cyberpunk, watercolour, mono, sepia, punch, vignette, thermal, colour splash, negative, dream, Sorbet, Lagoon, Duo Pop, Night Scope, Prism and noir.
- **Share an effect**: the current effect, filter intensity and mirror setting are encoded in the URL. Links from 0.6.0 that stacked a lens, a look and stickers still open, as one effect: the lens wins, then the look, then the first sticker.
- **Scan mode**: live 478-point face telemetry (blink, smile, brow, jaw, pose, emotion), a playful smile score, and a seasonal palette sampled from skin and hair (Armochromy's idea, on-device).
- **Style card**: download a 1080×1350 palette card with the season, swatches, smile score and timestamp. No photo leaves the device.
- **Snack Attack**: the Fruit Eater / Hand Tracker merge is now real. Fruit falls; catch it with your mouth or switch to Hand mode and pinch. Combos multiply the score, three misses end the run.
- **Studio**: mirror, flip camera, 3-second timer, composition grid, JPEG capture, local gallery, download and delete. A live shot-quality line reports the last JPEG size and the camera resolution (Camera Compression's idea).
- **Neural render** from Neural Style Studio: an optional Studio pack with five ONNX styles (Candy, Mosaic, Rain Princess, Udnie, Pointillism). It downloads a ~6.6 MB model only on first use, runs on-device and saves a 320×320 PNG.
- **Privacy receipt**: frames scanned, local captures and uploads (always zero) in Studio and About.

## Merge status (0.1.0)

**Merged into MIRA:** FACE//LAB (lenses, stickers, reactions, telemetry), RAVE (art shaders), Camera Tracker (camera shell, colour grades, grid, timer, capture, gallery), Vision Lab (face mesh and expression telemetry), Smile Detection (smile score), Armochromy (seasonal palette), Fruit Eater / Hand Tracker (one Snack Attack game), Camera Compression (shot-size readout), Air Canvas (Air Draw), Nail Art AR (nail presets and renderer), Virtual Puppeteer (character rig and renderer), Aura Camera (selfie segmentation and halo idea) and Neural Style Studio (optional ONNX render pack).

**Kept separate by design:** CAM//LAB (privacy diagnostics), Face Compare (biometrics), Rally Beans, Kinetic, SINIBBIO and Vola (games), Pixel Studio (full editor), Text Lab and QR Studio (scanner utilities).

The portfolio catalogue now shows a **“Now in MIRA”** link under each merged demo. The original builds and URLs stay online and unchanged.

**Phase 2:** the shared face kit extraction. Air Draw landed in 0.2.0; Nail Art, Puppet and the hand game in 0.3.0; the Portrait lenses in 0.4.0; Neural render in 0.5.0.

## Architecture

```text
projects/mira/
├─ index.html
├─ css/app.css
├─ js/
│  ├─ main.js           # camera, detection loop, UI, capture
│  ├─ metrics.js       # pure 68-point map, pose, blink, emotion (from FACE//LAB)
│  ├─ lenses.js        # face/hand/portrait lens + sticker registry
│  ├─ effects.js       # pixel warps and vector overlays (from FACE//LAB)
│  ├─ props.js         # landmark-anchored stickers (from FACE//LAB)
│  ├─ reactions.js     # confetti, sparkles, fire (from FACE//LAB)
│  ├─ looks.js         # colour filter passes (RAVE + Camera Tracker)
│  ├─ shaders.js       # GLSL sources
│  ├─ look-engine.js   # WebGL pass, crossfade, intensity, before/after
│  ├─ scan.js          # pure palette + smile logic (Vision Lab / Armochromy)
│  ├─ game.js          # pure Snack Attack simulation
│  ├─ stack.js         # effect link encode/decode (reads 0.6.0 stacks)
│  ├─ models.js        # on-demand model packs: download, progress, cancel, cache
│  ├─ vision.js        # MediaPipe detectors built from cached bytes
│  ├─ mesh3d.js        # WebGL renderer for the 3D props
│  ├─ fun.js           # expression, comic and scene effects
│  └─ gestures.js      # swipe, tap, double tap, pinch
├─ blender/build_props.py  # headless Blender: props3d.json + thumbnails
├─ assets/             # props3d.json, thumbs/
├─ tests/              # pure Node tests
├─ shared kit          # projects/_vision (mediapipe, models, hands, neural)
├─ manifest.webmanifest / icon.svg / sw.js
```

The shared hand kit lives in `projects/_vision/hands/`: `hands.js` (geometry, pinch, strokes), Nail Art (`nail-design.js`, `nail-geometry.js`, `nail-renderer.js`) and Puppet (`puppet-config.js`, `puppet-rig.js`, `puppet-render.js`). The optional neural pack lives in `projects/_vision/neural/`. All hand lenses map 21 screen landmarks per hand. The camera stream is opened once. Every mode reads the same face or hand result and the same frame:

1. When the effect is a colour filter, `LookEngine` renders its pass into `lookCanvas`.
2. Otherwise the 2D overlay draws the one active effect (warp, overlay, sticker, reaction, 3D prop, scene, scan mesh or game) in a face frame built from smoothed landmarks, so it follows the head's position, roll and size.
3. Capture composites both layers, adds a watermark, stores a JPEG thumbnail in `localStorage` and downloads the full-size shot.

MediaPipe Tasks Vision, its WASM, the face model and the hand/pose/object models now live in **`projects/_vision`** and are reused by MIRA, Aura Camera, Camera Tracker, Smile Detection, Face Compare, Virtual Puppeteer and Rally Beans. The hand kit is `projects/_vision/hands/`, the neural pack is `projects/_vision/neural/`.

## Model packs

Nothing heavy downloads when MIRA opens or the camera starts. Each effect declares the packs it needs (`lenses.js → packsFor`) and `js/models.js` downloads a pack only when such an effect is selected:

| Pack | Files | Size | Used by |
|---|---|---:|---|
| AI engine | MediaPipe Tasks Vision bundle + WASM (SIMD or plain) | ~9.7 MB | every tracked effect |
| Face | `face_landmarker.task` | 3.6 MB | face lenses, 3D props, expressions, comic, scan, game |
| Hands | `hand_landmarker.task` | 7.5 MB | Air Draw, Nail Art, Puppet, Hand game |
| Portrait | `selfie_segmenter.tflite` | 244 KB | Aura, Soft Focus, Deep Space, Comic Pop, Ghost Echo |
| 3D props | `assets/props3d.json` | 118 KB | the five 3D props |
| Neural (optional) | five fast-neural-style `.onnx` | ~6.6 MB each | Studio neural render |

The download shows a progress ring with Cancel (cancelling keeps files another effect still needs). Packs are cached in the `mira-models-v1` Cache Storage bucket, reused by every effect that shares them and available offline; Studio lists them and can delete them. A restored or shared effect whose packs are missing asks before downloading. No pack is uploaded.

## 3D props

```bash
blender -b --factory-startup -P projects/mira/blender/build_props.py
```

The script models the props and a head occluder from primitives, writes `assets/props3d.json` (quantised vertices and indices) and renders `assets/thumbs/*.png`. Bump the `?v=` of the props file in `js/models.js` whenever it changes.

## Privacy

- No uploads, no account, no analytics.
- Face landmarks and blendshapes exist only in the current tab.
- No face template or embedding is stored.
- Snapshots and style cards are stored in this browser; wipe them from About.
- The palette analysis is a playful estimate, not a colour-science diagnosis or a medical tool.

## Development

```bash
python3 -m http.server 8080
node --test projects/mira/tests/*.test.mjs
node scripts/audit-projects.mjs --baseline=tools/quality/audit-baseline.json
```

Open `http://localhost:8080/projects/mira/` (camera and modules need HTTP, not `file://`).
