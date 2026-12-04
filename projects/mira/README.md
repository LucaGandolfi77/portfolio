# MIRA — One camera, every lens

<!-- versioning:start -->
**Versione:** `0.4.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.4.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

MIRA is the camera hub of the portfolio: **one private viewfinder, stackable lenses, WebGL looks, on-device style analysis and a mouth-controlled mini-game**. It merges the ideas of FACE//LAB, RAVE, Camera Tracker, Vision Lab, Smile Detection, Armochromy, Fruit Eater and Hand Tracker into one shell instead of nine overlapping demos.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/mira/>

## What you can do

- **30 face lenses** from FACE//LAB: classic warps, animals, monsters, psychedelic, reactive and retro, plus **15 draggable stickers**.
- **HANDS lenses**: **Air Draw** from Air Canvas (index-finger drawing, pinch-to-lift, six colours, brush size, undo and clear), **Nail Art AR** (six presets, back-of-hand detector and the original nail renderer) and **Puppet** from Virtual Puppeteer (12 characters, pinch to talk, peace to switch). They share the same lazy-loaded 7.5 MB hand model; Air Draw strokes, nail art and puppets are part of the captured frame.
- **PORTRAIT lenses** from Aura Camera: **Aura** paints an aurora halo outside the person, **Soft Focus** blurs the background while keeping the subject sharp. Both use the local 244 KB selfie segmenter; person and background are composited on-device.
- **20 full-frame looks** from RAVE and Camera Tracker: Van Gogh, Picasso, Monet, Hokusai, Warhol, Klimt, Matisse, pencil sketch, cyberpunk, watercolour, mono, sepia, punch, vignette, thermal, colour splash, negative, dream and noir.
- **Lens stacking**: choose a face lens and an art look at the same time. The look is a WebGL pass, the lens is a 2D AR overlay, and the shutter captures the composite.
- **Share a stack**: the current lens, look, intensity and stickers are encoded in the URL. Send the link; the receiver gets the same stack.
- **Scan mode**: live 478-point face telemetry (blink, smile, brow, jaw, pose, emotion), a playful smile score, and a seasonal palette sampled from skin and hair (Armochromy's idea, on-device).
- **Style card**: download a 1080×1350 palette card with the season, swatches, smile score and timestamp. No photo leaves the device.
- **Snack Attack**: the Fruit Eater / Hand Tracker merge is now real. Fruit falls; catch it with your mouth or switch to Hand mode and pinch. Combos multiply the score, three misses end the run.
- **Studio**: mirror, flip camera, 3-second timer, composition grid, JPEG capture, local gallery, download and delete. A live shot-quality line reports the last JPEG size and the camera resolution (Camera Compression's idea).
- **Privacy receipt**: frames scanned, local captures and uploads (always zero) in Studio and About.

## Merge status (0.1.0)

**Merged into MIRA:** FACE//LAB (lenses, stickers, reactions, telemetry), RAVE (art shaders), Camera Tracker (camera shell, colour grades, grid, timer, capture, gallery), Vision Lab (face mesh and expression telemetry), Smile Detection (smile score), Armochromy (seasonal palette), Fruit Eater / Hand Tracker (one Snack Attack game), Camera Compression (shot-size readout), Air Canvas (Air Draw), Nail Art AR (nail presets and renderer), Virtual Puppeteer (character rig and renderer) and Aura Camera (selfie segmentation and halo idea).

**Kept separate by design:** CAM//LAB (privacy diagnostics), Face Compare (biometrics), Rally Beans, Kinetic, SINIBBIO and Vola (games), Pixel Studio (full editor), Text Lab and QR Studio (scanner utilities).

The portfolio catalogue now shows a **“Now in MIRA”** link under each merged demo. The original builds and URLs stay online and unchanged.

**Phase 2:** Neural Style as an optional model pack, plus the shared `vision-kit` extraction. Air Draw landed in 0.2.0; Nail Art, Puppet and the hand game in 0.3.0; the Portrait lenses in 0.4.0.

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
│  ├─ looks.js         # 20-look registry (RAVE + Camera Tracker)
│  ├─ shaders.js       # GLSL sources
│  ├─ look-engine.js   # WebGL pass, crossfade, intensity, before/after
│  ├─ scan.js          # pure palette + smile logic (Vision Lab / Armochromy)
│  ├─ game.js          # pure Snack Attack simulation
│  └─ stack.js         # recipe URL encode/decode
├─ tests/              # pure Node tests
├─ model + vendor      # reuses projects/vision-lab (no duplication)
├─ manifest.webmanifest / icon.svg / sw.js
```

The shared hand kit lives in `projects/_vision/hands/`: `hands.js` (geometry, pinch, strokes), Nail Art (`nail-design.js`, `nail-geometry.js`, `nail-renderer.js`) and Puppet (`puppet-config.js`, `puppet-rig.js`, `puppet-render.js`). All three map 21 screen landmarks per hand. The camera stream is opened once. Every mode reads the same face or hand result and the same frame:

1. `LookEngine` renders the selected art/colour pass into `lookCanvas`.
2. The 2D overlay copies that frame into an offscreen canvas, applies the face lens warp/overlays, stickers, reactions, scan mesh and game fruit.
3. Capture composites both layers, adds a watermark, stores a JPEG thumbnail in `localStorage` and downloads the full-size shot.

MediaPipe Tasks Vision, its WASM and the face model are **vendorized in `projects/vision-lab`** and reused by MIRA, Aura Camera, Camera Tracker, Smile Detection, Face Compare, Virtual Puppeteer and Rally Beans. The hand kit is now extracted in `projects/_vision/hands/`; the face model and WASM remain shared from `projects/vision-lab`, and the hand model is reused from `projects/tracker/model/`.

## Model packs

MIRA loads model packs only when a lens needs them:

| Pack | Model | Size | Source |
|---|---|---:|---|
| Face | `face_landmarker.task` | 3.6 MB | `projects/vision-lab/model/` |
| Hands | `hand_landmarker.task` | 7.5 MB | `projects/tracker/model/` |
| Portrait | `selfie_segmenter.tflite` | 244 KB | `projects/mira/model/` |

The face model is loaded at startup. The shared hand model is loaded the first time a HANDS lens (Air Draw, Nail Art or Puppet) or Hand game mode is selected; the portrait model loads on the first PORTRAIT lens. Both are cached by the service worker. No pack is uploaded; the service worker keeps them on this device.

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
