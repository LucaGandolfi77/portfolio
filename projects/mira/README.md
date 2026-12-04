# MIRA — One camera, every lens

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

MIRA is the camera hub of the portfolio: **one private viewfinder, stackable lenses, WebGL looks, on-device style analysis and a mouth-controlled mini-game**. It merges the ideas of FACE//LAB, RAVE, Camera Tracker, Vision Lab, Smile Detection, Armochromy, Fruit Eater and Hand Tracker into one shell instead of nine overlapping demos.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/mira/>

## What you can do

- **30 face lenses** from FACE//LAB: classic warps, animals, monsters, psychedelic, reactive and retro, plus **15 draggable stickers**.
- **20 full-frame looks** from RAVE and Camera Tracker: Van Gogh, Picasso, Monet, Hokusai, Warhol, Klimt, Matisse, pencil sketch, cyberpunk, watercolour, mono, sepia, punch, vignette, thermal, colour splash, negative, dream and noir.
- **Lens stacking**: choose a face lens and an art look at the same time. The look is a WebGL pass, the lens is a 2D AR overlay, and the shutter captures the composite.
- **Share a stack**: the current lens, look, intensity and stickers are encoded in the URL. Send the link; the receiver gets the same stack.
- **Scan mode**: live 478-point face telemetry (blink, smile, brow, jaw, pose, emotion), a playful smile score, and a seasonal palette sampled from skin and hair (Armochromy's idea, on-device).
- **Style card**: download a 1080×1350 palette card with the season, swatches, smile score and timestamp. No photo leaves the device.
- **Snack Attack**: the Fruit Eater / Hand Tracker mechanic merged into one game. Fruit falls; open your mouth under it to catch it. Combos multiply the score, three misses end the run.
- **Studio**: mirror, flip camera, 3-second timer, composition grid, JPEG capture, local gallery, download and delete. A live shot-quality line reports the last JPEG size and the camera resolution (Camera Compression's idea).
- **Privacy receipt**: frames scanned, local captures and uploads (always zero) in Studio and About.

## Merge status (0.1.0)

**Merged into MIRA:** FACE//LAB (lenses, stickers, reactions, telemetry), RAVE (art shaders), Camera Tracker (camera shell, colour grades, grid, timer, capture, gallery), Vision Lab (face mesh and expression telemetry), Smile Detection (smile score), Armochromy (seasonal palette), Fruit Eater / Hand Tracker (one Snack Attack game) and Camera Compression (shot-size readout).

**Kept separate by design:** CAM//LAB (privacy diagnostics), Face Compare (biometrics), Rally Beans, Kinetic, SINIBBIO and Vola (games), Pixel Studio (full editor), Text Lab and QR Studio (scanner utilities).

The portfolio catalogue now shows a **“Now in MIRA”** link under each merged demo. The original builds and URLs stay online and unchanged.

**Phase 2:** Aura Camera segmentation as a portrait lens, Nail Art AR and Air Canvas on a lazy-loaded hand model, Virtual Puppeteer as a stage mode, and Neural Style as an optional model pack. These need the shared `vision-kit` extraction first, so 0.1.0 does not pretend they are already merged.

## Architecture

```text
projects/mira/
├─ index.html
├─ css/app.css
├─ js/
│  ├─ main.js           # camera, detection loop, UI, capture
│  ├─ metrics.js       # pure 68-point map, pose, blink, emotion (from FACE//LAB)
│  ├─ lenses.js        # 30-lens + sticker registry (from FACE//LAB)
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

The camera stream is opened once. Every mode reads the same `FaceLandmarker` result and the same frame:

1. `LookEngine` renders the selected art/colour pass into `lookCanvas`.
2. The 2D overlay copies that frame into an offscreen canvas, applies the face lens warp/overlays, stickers, reactions, scan mesh and game fruit.
3. Capture composites both layers, adds a watermark, stores a JPEG thumbnail in `localStorage` and downloads the full-size shot.

MediaPipe Tasks Vision, its WASM and the face model are **vendorized in `projects/vision-lab`** and reused by MIRA, Aura Camera, Camera Tracker, Smile Detection, Face Compare, Virtual Puppeteer and Rally Beans. This is the first step toward a shared `vision-kit`: the app no longer downloads a second copy of the same model.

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
