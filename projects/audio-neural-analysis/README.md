# Audio Neural — Genre Analyzer

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Capture your microphone, play an audio file or run a synthetic demo loop: a **tiny neural network** classifies the genre in real time — **rock / classical / jazz / electronic** — while a Blender liquid-glass neural core and its spectral halo react to every sound. Everything runs on-device.

## Features

- **Liquid Glass UI** — aurora backdrop, translucent glass panels with specular rims, glass action buttons, floating dock, glass info sheet and toasts; responsive desktop and mobile layouts, 44px touch targets, `prefers-reduced-motion` and `backdrop-filter` fallbacks, no external fonts.
- **Blender neural core** (`blender/make_neural_core.py` → `models/neural-core.glb`, ~430 KB): glass sphere + emissive core, three orbital rings, 12 spectral feature nodes, 16 hidden neurons on a Fibonacci sphere, 4 genre crystals (rock / classical / jazz / electronic), synapse web and floating dust. Render preview in `blender/preview.png`.
- **Three.js reactive scene** (`js/scene3d.js`): the core pulses with bass/energy, every feature/neuron node lights up with its live activation, genre crystals scale and glow with confidence, the winning genre tints the core and halo; adaptive pixel ratio / downscale on slow frames; graceful 2D fallback if WebGL or the GLB fails.
- **Web Audio pipeline** — microphone (`getUserMedia`), audio file playback or four deterministic synthetic demo loops routed through the same `AnalyserNode` (FFT 512 desktop / 256 mobile); features extracted every ~250 ms.
- **12 spectral features** (`js/features.js`): 5 band energies, spectral centroid, rolloff, relative spectral flux, zero-crossing rate, spread, hi/lo ratio and spectral flatness.
- **Tiny neural network 12→16→4** (`js/neural.js` + `js/neural.worker.js`): tanh hidden layer + softmax, deterministic seed, trained in a Web Worker on 1,000 synthetic profiles for 250 epochs with cross-entropy + SGD momentum; main-thread fallback if workers are unavailable.
- **Live visualizers** (`js/visualizer.js`): 72-bar spectrum halo, 4 genre confidence arcs, 12→16→4 network graph with live activations and 12 feature bars.
- **Genre cards with Blender art** (`examples/genre-*.png`): clicking a card plays that genre's synthetic demo loop and highlights it.
- **PWA offline** — versioned service worker precaching the shell, JS modules, worker, GLB, Three.js vendor, icons and genre art; local manifest icons generated with Blender (`blender/make_icons.py`).
- **Bilingual IT/EN** — language toggle synced with `lang` / `site_lang`, stored in `pf.audio-neural.lang`.

## Honest note

The network is trained in the browser on **synthetic genre profiles** (hand-crafted feature distributions), not on real recordings. On real music it reacts to the actual spectral character (bass-heavy, bright, percussive…) rather than memorized songs — an honest, live demo of the complete browser audio-AI pipeline. No audio leaves the device.

## Structure

```text
projects/audio-neural-analysis/
├─ index.html                 # Liquid Glass shell (welcome + analyzer + modal)
├─ styles.css                 # glass design system and responsive layout
├─ manifest.webmanifest
├─ sw.js                      # versioned offline shell + GLB + worker + vendor
├─ js/
│  ├─ config.js               # strings IT/EN, genres, palette, feature keys
│  ├─ i18n.js                 # language state + site sync
│  ├─ features.js             # 12 spectral features (pure, testable)
│  ├─ neural.js               # deterministic 12→16→4 network + profiles
│  ├─ neural.worker.js        # in-browser training worker
│  ├─ audio.js                # mic / file / synthetic demo loops
│  ├─ visualizer.js           # spectrum halo + network graph
│  ├─ scene3d.js              # Three.js Blender neural core
│  └─ main.js                 # bootstrap, UI, training worker, loop, debug hook
├─ blender/
│  ├─ common.py               # shared Blender helpers
│  ├─ make_neural_core.py     # → models/neural-core.glb + preview + .blend
│  ├─ make_genre_art.py       # → examples/genre-*.png
│  ├─ make_icons.py           # → icons/icon-512.png
│  ├─ preview.png
│  └─ src/neural-core.blend
├─ models/neural-core.glb
├─ icons/                     # icon.svg, 192, 512, maskable, apple-touch
├─ examples/                  # Blender genre tokens (legacy SVG files kept)
├─ test/                      # Node unit tests
├─ README.md
├─ CHANGELOG.md
└─ version.json
```

## Blender pipeline

```bash
blender --background --python projects/audio-neural-analysis/blender/make_neural_core.py
blender --background --python projects/audio-neural-analysis/blender/make_genre_art.py
blender --background --python projects/audio-neural-analysis/blender/make_icons.py
sips -z 192 192 projects/audio-neural-analysis/icons/icon-512.png --out projects/audio-neural-analysis/icons/icon-192.png
sips -z 180 180 projects/audio-neural-analysis/icons/icon-512.png --out projects/audio-neural-analysis/icons/apple-touch-icon.png
cp projects/audio-neural-analysis/icons/icon-512.png projects/audio-neural-analysis/icons/icon-maskable.png
```

## Development & tests

```bash
# static server from repo root
python3 -m http.server 8080
# open http://localhost:8080/projects/audio-neural-analysis/

node --test projects/audio-neural-analysis/test/*.test.mjs
npm --prefix tools/quality test -- e2e/audio-neural-analysis.spec.mjs
node scripts/audit-projects.mjs --baseline=tools/quality/audit-baseline.json
npm run versions:check
```

- `test/features.test.mjs` — bass/air peaks, centroid, flatness, flux and zero-crossing.
- `test/neural.test.mjs` — deterministic model, softmax, held-out accuracy, serialization, demo synth bounds.
- `test/glb.test.mjs` — GLB nodes, materials, triangle/size budget and Blender sources/renders.
- `test/pwa.test.mjs` — HTML accessibility, local manifest/icons, service worker precache, glass CSS.
- `e2e/audio-neural-analysis.spec.mjs` — welcome/3D, four genre loops + HUD, mic/file/error flows, info modal + IT/EN, WebGL fallback, offline reload.

## Debug hook

`window.__audioNeural` exposes `getState()` (training, source, genre/confidence, features, activations, scene state), `injectProfile(genre)`, `injectFeatures(values)` and `stop()` for deterministic previews and tests.
